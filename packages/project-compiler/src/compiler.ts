import { readStoryEvents, storyOnceId, storyEventProblem, type StoryEvent } from "@world-studio/project-domain";
import { itemCommandTargets, itemDurabilityVariableId, readSharedInventory, sharedInventoryHistoryMode, sharedInventoryProblem, sharedItemClockVariables, sharedRewardScripts, sourceCycleReceipt, sourceReceipt } from "@world-studio/project-domain";
import { readWebStoryStarts, semanticHash, sha256, webProjectSourceForRuntime, type CanonicalProject, type JsonObject, type JsonValue, type SceneDocument, type ScriptDocument } from "@world-studio/project-domain";
import { stageParticleBurstTextureIds,stageEffectError, backgroundEffectError, isDialogueTemplate, isStageTransition, parseTypedExpression, validateStageBezierMotionParameters, storyMotionError, readSceneVoiceMarkers, sceneVoiceMarkerAssets, SCENE_VOICE_CHANNEL, SCENE_CAMERA_MAX_TIME, type ExpressionValueType } from "@world-studio/story-language";
import { canonicalJson, compareCanonicalStrings } from "./canonical-json";
import {addActivityCycles,deliveryOf,storyGateOf} from "./activity-cycle-scripts";
import { addContactShiftScripts, addRelationshipScripts, authoredChoiceCondition } from "./contact-shift-scripts";
import { readAudioClipRange } from "@world-studio/story-language";
import { conditionAwareExitDiagnostics } from "./condition-exits";
import { ADDITIONAL_CONTENT_SCREEN_ID, additionalContentCatalogOverrides, type AdditionalContentCatalogKind, type AdditionalContentCatalogOverride } from "./catalog-overrides";
import {
  PROJECT_COMPILER_VERSION, RUNTIME_IR_VERSION,
  type CompileProfile, type CompileProjectResult, type CompilerArtifactsV1, type CompilerDiagnostic,
  type CompilerDiagnosticCode, type CompilerSceneCacheEntryV1, type IncrementalAnalysisOptions, type IncrementalCompileOptions,
  type ProjectAnalysisResult, type ProjectCompilerCacheV1, type RuntimeInstructionV1, type RuntimeOpcodeV1, type RuntimeSceneV1,
  type SourceMapEntryV1, type RuntimeStoryIrV1
} from "./types";

const statementKinds = new Set<RuntimeOpcodeV1>(["dialogue", "narration", "direction", "choice", "label", "jump", "call", "return", "set", "condition", "wait", "checkpoint", "end"]);
const interactiveKinds = new Set(["dialogue", "narration", "direction", "choice", "wait", "end"]);
const allowedActions: Readonly<Record<string, ReadonlySet<string>>> = {
  background: new Set(["set", "clear"]), show: new Set(["show", "move", "hide"]), camera: new Set(["move", "reset", "effect"]), audio: new Set(["play", "stop", "pause", "resume"]), textbox: new Set(["set", "reset", "motion"])
};

interface CompileContext {
  readonly sceneIds: ReadonlySet<string>;
  readonly characterIds: ReadonlySet<string>;
  readonly assetIds: ReadonlySet<string>;
  readonly variableTypes: Readonly<Record<string, ExpressionValueType>>;
}

function stringField(value: JsonObject, field: string): string | undefined { return typeof value[field] === "string" ? value[field] : undefined; }
function diagnostic(code: CompilerDiagnosticCode, message: string, context: Partial<CompilerDiagnostic> = {}): CompilerDiagnostic {
  const severity = code === "UNREACHABLE_SCENE" || code === "UNREACHABLE_STATEMENT" || code === "MISSING_CATALOG_COVER" ? "warning" : "error";
  return { severity, code, message, ...context };
}
function sortDiagnostics(values: readonly CompilerDiagnostic[]): readonly CompilerDiagnostic[] {
  return [...values].sort((left, right) => compareCanonicalStrings(left.severity, right.severity) || compareCanonicalStrings(left.code, right.code) ||
    compareCanonicalStrings(left.sceneId ?? "", right.sceneId ?? "") || compareCanonicalStrings(left.statementId ?? "", right.statementId ?? "") || compareCanonicalStrings(left.message, right.message));
}
function uniqueSorted(values: Iterable<string>): readonly string[] { return [...new Set(values)].sort(compareCanonicalStrings); }
function jsonClone<T extends JsonValue>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }

// Build once per analysis; scanning every ending for every scene is quadratic
// in large branching stories. Preserve incoming order and duplicate IDs.
function endingIdsByScene(endings: readonly { readonly sceneId: string; readonly endingId: string }[]): ReadonlyMap<string, readonly string[]> {
  const result = new Map<string, string[]>();
  for (const ending of endings) {
    const ids = result.get(ending.sceneId);
    if (ids === undefined) result.set(ending.sceneId, [ending.endingId]);
    else ids.push(ending.endingId);
  }
  return result;
}
function finalizeCacheEntry(entry: Omit<CompilerSceneCacheEntryV1, "outputHash">): CompilerSceneCacheEntryV1 {
  return { ...entry, outputHash: sha256(canonicalJson(entry as unknown as JsonValue)) };
}
function validCachedEntry(entry: CompilerSceneCacheEntryV1): boolean {
  const { outputHash: _outputHash, ...payload } = entry;
  return entry.outputHash === sha256(canonicalJson(payload as unknown as JsonValue));
}

interface CatalogPresentation {
  readonly title?: string;
  readonly order?: number;
  readonly coverAssetId?: string;
  readonly revealBeforeUnlock?: boolean;
}

function catalogOverrideDiagnostics(project: CanonicalProject, assetIds: ReadonlySet<string>): readonly CompilerDiagnostic[] {
  const screen = project.ui.screens.find((candidate) => candidate.id === ADDITIONAL_CONTENT_SCREEN_ID);
  if (screen === undefined) return [];
  if (screen.kind !== "additional-content-catalog" || !Array.isArray(screen.entries)) {
    return [diagnostic("INVALID_CATALOG_OVERRIDE", "Additional-content presentation settings are malformed", { entityId: ADDITIONAL_CONTENT_SCREEN_ID })];
  }
  const diagnostics: CompilerDiagnostic[] = [];
  const seen = new Set<string>();
  for (const value of screen.entries) {
    if (value === null || Array.isArray(value) || typeof value !== "object") {
      diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", "Additional-content override must be an object", { entityId: ADDITIONAL_CONTENT_SCREEN_ID }));
      continue;
    }
    const catalog = value.catalog;
    const entryId = value.entryId;
    if ((catalog !== "gallery" && catalog !== "music" && catalog !== "replay" && catalog !== "ending") || typeof entryId !== "string" || entryId.trim() === "") {
      diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", "Additional-content override requires a valid catalog and entryId", { entityId: typeof entryId === "string" ? entryId : ADDITIONAL_CONTENT_SCREEN_ID }));
      continue;
    }
    const key = `${catalog}:${entryId}`;
    if (seen.has(key)) diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Additional-content override is duplicated: ${key}`, { entityId: entryId }));
    seen.add(key);
    if (value.title !== undefined && (typeof value.title !== "string" || value.title.trim() === "" || value.title.length > 256)) diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Catalog title override is invalid: ${key}`, { entityId: entryId }));
    if (value.order !== undefined && (typeof value.order !== "number" || !Number.isSafeInteger(value.order) || value.order < -10_000 || value.order > 10_000)) diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Catalog order must be an integer from -10000 to 10000: ${key}`, { entityId: entryId }));
    if (value.revealBeforeUnlock !== undefined && typeof value.revealBeforeUnlock !== "boolean") diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Catalog spoiler setting must be boolean: ${key}`, { entityId: entryId }));
    if (value.coverAssetId !== undefined) {
      if (typeof value.coverAssetId !== "string" || value.coverAssetId.trim() === "") diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Catalog cover reference is invalid: ${key}`, { entityId: entryId }));
      else if (!assetIds.has(value.coverAssetId)) diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Catalog cover references unknown asset: ${value.coverAssetId}`, { entityId: value.coverAssetId }));
    }
  }
  return diagnostics;
}

function catalogOverrideMap(project: CanonicalProject): ReadonlyMap<string, AdditionalContentCatalogOverride> {
  return new Map(additionalContentCatalogOverrides(project).map((entry) => [`${entry.catalog}:${entry.entryId}`, entry]));
}

function catalogPresentation(overrides: ReadonlyMap<string, AdditionalContentCatalogOverride>, catalog: AdditionalContentCatalogKind, entryId: string): CatalogPresentation {
  return overrides.get(`${catalog}:${entryId}`) ?? {};
}

function catalogOrder(left: { readonly id: string; readonly order: number | undefined }, right: { readonly id: string; readonly order: number | undefined }): number {
  return (left.order ?? 0) - (right.order ?? 0) || compareCanonicalStrings(left.id, right.id);
}

function parseWaitMilliseconds(value: string): number | undefined {
  const match = value.match(/^(\d+(?:\.\d+)?)(ms|s)$/u);
  if (match === null) return undefined;
  const milliseconds = Number(match[1]) * (match[2] === "s" ? 1000 : 1);
  return Number.isSafeInteger(milliseconds) && milliseconds >= 0 && milliseconds <= 86_400_000 ? milliseconds : undefined;
}

function parseDirectiveParameters(summary: string): JsonObject | undefined {
  const parameters: Record<string, string> = {};
  for (const token of summary.split(/\s+/u).filter(Boolean)) {
    const separator = token.indexOf("=");
    if (separator < 1 || separator === token.length - 1) return undefined;
    const key = token.slice(0, separator);
    if (!/^[A-Za-z][A-Za-z0-9]*$/u.test(key) || parameters[key] !== undefined) return undefined;
    parameters[key] = token.slice(separator + 1);
  }
  return parameters;
}

function normalizeAudioRuntimeParameters(parameters: JsonObject): { readonly parameters: JsonObject; readonly error: string | null } {
  const normalized: Record<string, JsonValue> = { ...parameters };
  if (parameters.loop !== undefined) {
    if (parameters.loop !== "true" && parameters.loop !== "false") return { parameters, error: "loop must be true or false" };
    normalized.loop = parameters.loop === "true";
  }
  if (parameters.volume !== undefined) {
    if (typeof parameters.volume !== "string" || !/^(?:0(?:\.\d{1,3})?|1(?:\.0{1,3})?)$/u.test(parameters.volume)) {
      return { parameters, error: "volume must be a number from 0 to 1 with at most three decimal places" };
    }
    const volumePermille = Number(parameters.volume) * 1000;
    if (!Number.isSafeInteger(volumePermille)) return { parameters, error: "volume cannot be represented as permille" };
    delete normalized.volume;
    normalized.volumePermille = volumePermille;
  }
  return { parameters: normalized, error: null };
}

function sceneVoiceBounds(statements: readonly JsonObject[], cueIndex: number, from: unknown, through: unknown) {
  let first = cueIndex + 1;
  while (statements[first]?.kind === "direction" || statements[first]?.kind === "wait") first++;
  const start = statements[first];
  if (!start || start.id !== from || (start.kind !== "dialogue" && start.kind !== "narration")) return null;
  for (let index = first + 1; index < statements.length; index++) {
    const row = statements[index]!;
    if (row.kind === "dialogue" || row.kind === "narration") {
      if (row.id === through) return { start: first + 1, end: index + 1 };
    } else if (row.kind !== "direction" && row.kind !== "wait") return null;
  }
  return null;
}

function controlFlowEdges(statements: readonly JsonObject[], labels: ReadonlyMap<string, number>): readonly ReadonlySet<number>[] {
  return statements.map((statement, index) => {
    const edges = new Set<number>();
    const next = index + 1 < statements.length ? index + 1 : undefined;
    const kind = stringField(statement, "kind");
    const target = labels.get(stringField(statement, "targetLabel") ?? "");
    if (kind === "jump") { if (target !== undefined) edges.add(target); }
    else if (kind === "condition" || kind === "call") { if (target !== undefined) edges.add(target); if (next !== undefined) edges.add(next); }
    else if (kind !== "choice" && kind !== "return" && kind !== "end" && next !== undefined) edges.add(next);
    return edges;
  });
}

function reachableIndexes(edges: readonly ReadonlySet<number>[]): ReadonlySet<number> {
  const reached = new Set<number>(); const queue = edges.length === 0 ? [] : [0];
  for (let cursor = 0; cursor < queue.length; cursor += 1) { const index = queue[cursor]!; if (reached.has(index)) continue; reached.add(index); for (const target of edges[index] ?? []) if (!reached.has(target)) queue.push(target); }
  return reached;
}
function projectEntryReachability(project: CanonicalProject, graph: ReadonlyMap<string, ReadonlySet<string>>) {
  const roots = [...new Set([project.manifest.entrySceneId, ...readWebStoryStarts(project).map(row => row.sceneId)])]
    .filter(id => graph.has(id));
  const reachable = new Set<string>();
  const queue = [...roots];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const id = queue[cursor]!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const target of graph.get(id) ?? []) if (!reachable.has(target)) queue.push(target);
  }
  return { roots, reachable };
}

function stronglyConnectedComponents(edges: readonly ReadonlySet<number>[], reachable: ReadonlySet<number>): readonly (readonly number[])[] {
  let nextIndex = 0; const indexes = new Map<number, number>(); const lowLinks = new Map<number, number>();
  const stack: number[] = []; const onStack = new Set<number>(); const components: number[][] = [];
  const visit = (node: number): void => {
    indexes.set(node, nextIndex); lowLinks.set(node, nextIndex); nextIndex += 1; stack.push(node); onStack.add(node);
    for (const target of edges[node] ?? []) {
      if (!reachable.has(target)) continue;
      if (!indexes.has(target)) { visit(target); lowLinks.set(node, Math.min(lowLinks.get(node)!, lowLinks.get(target)!)); }
      else if (onStack.has(target)) lowLinks.set(node, Math.min(lowLinks.get(node)!, indexes.get(target)!));
    }
    if (lowLinks.get(node) !== indexes.get(node)) return;
    const component: number[] = [];
    while (stack.length > 0) { const member = stack.pop()!; onStack.delete(member); component.push(member); if (member === node) break; }
    components.push(component.sort((left, right) => left - right));
  };
  for (const node of [...reachable].sort((left, right) => left - right)) if (!indexes.has(node)) visit(node);
  return components;
}

function sceneDependencyHash(scene: SceneDocument, script: ScriptDocument | undefined, context: CompileContext): string {
  const statements = script?.statements ?? [];
  const speakerIds = uniqueSorted(statements.flatMap((statement) => stringField(statement, "speakerId") ?? []));
  const targetSceneIds = uniqueSorted(statements.flatMap((statement) => [
    ...(["jump", "call", "condition"].includes(String(statement.kind)) ? [stringField(statement, "targetLabel") ?? ""] : []),
    ...(Array.isArray(statement.options) ? statement.options.flatMap((option) => option !== null && !Array.isArray(option) && typeof option === "object" ? stringField(option, "targetSceneId") ?? [] : []) : [])
  ]));
  const assetIds = uniqueSorted(statements.flatMap((statement) => {
    const summary = stringField(statement, "summary"); const parameters = summary === undefined ? undefined : parseDirectiveParameters(summary);
    return parameters === undefined ? [] : [parameters.asset, parameters.transitionAsset, parameters.effectTextureAssetId,...stageParticleBurstTextureIds(parameters.effectParticleBursts),...sceneVoiceMarkerAssets(parameters.voiceMarkers)].filter((value): value is string => typeof value === "string");
  }));
  const dependencies: JsonObject = {
    compilerVersion: PROJECT_COMPILER_VERSION, irVersion: RUNTIME_IR_VERSION, controlTargetResolution: "local-label-then-scene-v1",
    scene: scene as unknown as JsonValue, script: script === undefined ? null : script as unknown as JsonValue,
    speakers: speakerIds.map((id) => ({ id, exists: context.characterIds.has(id) })),
    targets: targetSceneIds.map((id) => ({ id, exists: context.sceneIds.has(id) })),
    assets: assetIds.map((id) => ({ id, exists: context.assetIds.has(id) })), variableTypes: context.variableTypes as unknown as JsonValue
  };
  return sha256(canonicalJson(dependencies));
}

function compileScene(scene: SceneDocument, script: ScriptDocument | undefined, context: CompileContext, inputHash: string): CompilerSceneCacheEntryV1 {
  const diagnostics: CompilerDiagnostic[] = [];
  if (script === undefined) return finalizeCacheEntry({ inputHash, scene: { sceneId: scene.id, instructions: [] }, sourceEntries: [], diagnostics: [diagnostic("MISSING_SCRIPT", `Scene ${scene.id} has no script document`, { sceneId: scene.id })], targetSceneIds: [], endings: [], galleryAssetIds: [], musicAssetIds: [] });
  const labelsByName = new Map<string, string>(); const labelIndexes = new Map<string, number>();
  script.statements.forEach((statement, index) => {
    if (statement.kind !== "label") return;
    const name = stringField(statement, "name"); const id = stringField(statement, "id"); if (name === undefined || id === undefined) return;
    if (labelsByName.has(name)) diagnostics.push(diagnostic("DUPLICATE_LABEL", `Label is duplicated in scene ${scene.id}: ${name}`, { sceneId: scene.id, statementId: id }));
    else { labelsByName.set(name, id); labelIndexes.set(name, index); }
  });

  const instructions: RuntimeInstructionV1[] = []; const sourceEntries: SourceMapEntryV1[] = [];
  const galleryCandidates: Array<{ readonly assetId: string; readonly statementIndex: number }> = [];
  const musicCandidates: Array<{ readonly assetId: string; readonly statementIndex: number }> = [];
  script.statements.forEach((statement, statementIndex) => {
    const id = stringField(statement, "id"); const kind = stringField(statement, "kind") as RuntimeOpcodeV1 | undefined;
    if (id === undefined || kind === undefined || !statementKinds.has(kind)) { diagnostics.push(diagnostic("INVALID_STATEMENT", `Scene ${scene.id} contains an unsupported or malformed statement`, { sceneId: scene.id, ...(id === undefined ? {} : { statementId: id }) })); return; }
    const ctx: Partial<CompilerDiagnostic> = { sceneId: scene.id, statementId: id }; let operands: JsonObject | undefined;
    if (kind === "dialogue") {
      const speakerId = stringField(statement, "speakerId"); const textId = stringField(statement, "textId"); const text = stringField(statement, "text");
      if (speakerId === undefined || textId === undefined || text === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Dialogue ${id} is malformed`, ctx));
      else { if (!context.characterIds.has(speakerId)) diagnostics.push(diagnostic("MISSING_SPEAKER", `Dialogue references unknown character: ${speakerId}`, { ...ctx, entityId: speakerId })); operands = { speakerId, textId, text }; }
    } else if (kind === "narration") {
      const textId = stringField(statement, "textId"); const text = stringField(statement, "text"); if (textId === undefined || text === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Narration ${id} is malformed`, ctx)); else operands = { textId, text };
    } else if (kind === "direction") {
      const command = stringField(statement, "command"); const summary = stringField(statement, "summary");
      if (command === undefined || summary === undefined || allowedActions[command] === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} is malformed`, ctx));
      else {
        const parameters = parseDirectiveParameters(summary);
        if (parameters === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} has malformed key=value parameters`, ctx));
        else {
          let runtimeParameters = parameters;
          let sceneAtMilliseconds: number | undefined;
          const action = typeof parameters.action === "string" ? parameters.action : command === "background" || command === "textbox" ? "set" : command === "show" ? "show" : command === "camera" ? "move" : "play";
          if (!allowedActions[command]!.has(action)) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} has invalid ${command} action: ${action}`, ctx));
          if (parameters.sceneAt !== undefined) {
            const { sceneAt, ...camera } = parameters;
            const parsed = typeof sceneAt === "string" && /^\d+ms$/u.test(sceneAt) ? parseWaitMilliseconds(sceneAt) : undefined;
            if (command !== "camera" || (action !== "move" && action !== "reset") || parsed === undefined || parsed > SCENE_CAMERA_MAX_TIME
              || Object.keys(camera).some(key => !["action","x","y","zoom","rotation","duration","easing"].includes(key))) {
              diagnostics.push(diagnostic("INVALID_STATEMENT", `固定镜头需要 0 至 ${SCENE_CAMERA_MAX_TIME} 毫秒的场景时点，并使用移动或恢复镜头参数（${id}）。`, ctx));
            } else {
              sceneAtMilliseconds = parsed;
              runtimeParameters = { ...camera, action };
            }
          }
          const backgroundError = command === "background" ? backgroundEffectError(parameters) : undefined;
          if (backgroundError) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id}: ${backgroundError}`, ctx));
          if (command !== "background" && parameters.transition !== undefined && (typeof parameters.transition !== "string" || !isStageTransition(parameters.transition))) {
            diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} has invalid Stage transition: ${String(parameters.transition)}`, ctx));
          }
          if (command === "camera") {
            if(action==="effect"){const error=stageEffectError(parameters);if(error)diagnostics.push(diagnostic("INVALID_STATEMENT",`Direction ${id}: ${error}`,ctx));}
            const cameraBounds: Readonly<Record<string, readonly [number, number]>> = {
              x: [-100, 100], y: [-100, 100], zoom: [0.5, 3], rotation: [-30, 30]
            };
            const geometry = Object.keys(cameraBounds).filter((key) => parameters[key] !== undefined);
            if (action === "move" && geometry.length === 0) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} camera move requires geometry`, ctx));
            if (action === "reset" && geometry.length > 0) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} camera reset cannot retain geometry`, ctx));
            for (const key of geometry) {
              const source = parameters[key]; const range = cameraBounds[key]!;
              if (typeof source !== "string" || !/^-?\d+(?:\.\d+)?$/u.test(source) || Number(source) < range[0] || Number(source) > range[1]) {
                diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} has invalid camera ${key}`, ctx));
              }
            }
            if (parameters.easing !== undefined && (typeof parameters.easing !== "string" || !["linear", "ease-in", "ease-out", "ease-in-out"].includes(parameters.easing))) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} has invalid camera easing`, ctx));
            if (parameters.duration !== undefined && (typeof parameters.duration !== "string" || !/^\d+(?:\.\d+)?(?:ms|s)$/u.test(parameters.duration))) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} has invalid camera duration`, ctx));
          }
          const motionError = storyMotionError(command, action, parameters);
          if (motionError) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} ${motionError}`, ctx));
          if (command === "show" && action === "move") {
            const bezierError = validateStageBezierMotionParameters(parameters as Readonly<Record<string, string>>);
            if (bezierError !== undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} ${bezierError}`, ctx));
          }
          if (command === "show" && action !== "move" && ["curve", "control1X", "control1Y", "control2X", "control2Y"].some((key) => parameters[key] !== undefined)) {
            diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} ${action} cannot retain Bezier path parameters`, ctx));
          }
          if (command === "textbox") {
            if (action === "set" && (typeof parameters.template !== "string" || !isDialogueTemplate(parameters.template))) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} textbox set requires an ADV, NVL, or bubble template`, ctx));
            if (action === "reset" && parameters.template !== undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} textbox reset cannot retain a template`, ctx));
          }
          if (command === "audio") {
            const normalized = normalizeAudioRuntimeParameters(parameters);
            runtimeParameters = normalized.parameters;
            if (normalized.error !== null) diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} audio ${normalized.error}`, ctx));
            const scopedVoice = parameters.voiceFrom !== undefined || parameters.voiceThrough !== undefined || parameters.voiceMarkers !== undefined;
            if ((parameters.clipFrom !== undefined || parameters.clipTo !== undefined)
              && (action !== "play" || scopedVoice || parameters.awaitMode === "awaited" || !readAudioClipRange(parameters))) {
              diagnostics.push(diagnostic("INVALID_STATEMENT", `声音裁剪需要有效的播放区间，起点应早于终点（${id}）。`, ctx));
            }
            if (scopedVoice) {
              if (action !== "play" || parameters.bus !== "voice" || parameters.loop === "true" || parameters.awaitMode === "awaited"
                || (parameters.effectPolicy !== undefined && parameters.effectPolicy !== "pure") || readSceneVoiceMarkers(parameters.voiceMarkers) === null) {
                diagnostics.push(diagnostic("INVALID_STATEMENT", `Direction ${id} has invalid scene voice parameters`, ctx));
              }
              const bounds = sceneVoiceBounds(script.statements, statementIndex, parameters.voiceFrom, parameters.voiceThrough);
              if (!bounds) diagnostics.push(diagnostic("INVALID_STATEMENT", `跨句配音范围已改变，请在场景时间轴中重新选择首句和末句（${id}）。`, { ...ctx, severity: "warning" }));
              runtimeParameters = { ...runtimeParameters, channel: SCENE_VOICE_CHANNEL, voiceScene: scene.id, voiceStart: bounds?.start ?? -1, voiceEnd: bounds?.end ?? -1 };
            }
          }
          const requiresAsset = (command === "background" && action === "set") || (command === "show" && (action === "show" || parameters.motion === "fade-out")) || (command === "audio" && action === "play");
          const referenced = [requiresAsset ? parameters.asset : undefined, parameters.transitionAsset, parameters.effectTextureAssetId,...stageParticleBurstTextureIds(parameters.effectParticleBursts),...sceneVoiceMarkerAssets(parameters.voiceMarkers)].filter((value): value is string => typeof value === "string");
          if (requiresAsset && typeof parameters.asset !== "string") diagnostics.push(diagnostic("MISSING_ASSET", `Direction ${id} requires an asset reference`, ctx));
          for (const assetId of referenced) if (!context.assetIds.has(assetId)) diagnostics.push(diagnostic("MISSING_ASSET", `Direction references unknown asset: ${assetId}`, { ...ctx, entityId: assetId }));
          if (requiresAsset && typeof parameters.asset === "string") {
            if (command === "audio" && parameters.bus === "bgm") musicCandidates.push({ assetId: parameters.asset, statementIndex });
            if (command === "background" || command === "show") galleryCandidates.push({ assetId: parameters.asset, statementIndex });
          }
          operands = { command, parameters: runtimeParameters, ...(sceneAtMilliseconds === undefined ? {} : { sceneAtMilliseconds }) };
        }
      }
    } else if (kind === "choice") {
      const prompt = stringField(statement, "prompt"); const options = statement.options;
      if (prompt === undefined || !Array.isArray(options) || options.length < 1) diagnostics.push(diagnostic("INVALID_STATEMENT", `Choice ${id} is malformed`, ctx));
      else {
        const compiledOptions: JsonObject[] = [];
        for (const option of options) {
          if (option === null || Array.isArray(option) || typeof option !== "object") { diagnostics.push(diagnostic("INVALID_STATEMENT", `Choice ${id} contains a malformed option`, ctx)); continue; }
          const optionId = stringField(option, "id"); const label = stringField(option, "label"); const targetSceneId = stringField(option, "targetSceneId");
          if (optionId === undefined || label === undefined || targetSceneId === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Choice ${id} contains a malformed option`, ctx));
          else {
            if (!context.sceneIds.has(targetSceneId)) diagnostics.push(diagnostic("MISSING_TARGET_SCENE", `Choice option references unknown scene: ${targetSceneId}`, { ...ctx, entityId: targetSceneId }));
            const compiled: Record<string,JsonValue> = { optionId, label, targetSceneId };
            const gate=storyGateOf(statement,targetSceneId);
            if(gate)compiled.storyGate=gate;
            if (option.activityCosts) compiled.activityCosts=option.activityCosts;
            if (option.activityWeek) compiled.activityWeek=option.activityWeek;
            for (const field of ["visibleWhen", "enabledWhen"] as const) {
              if (!Object.hasOwn(option, field)) continue;
              const expression = option[field];
              const authored = authoredChoiceCondition(option, field);
              if (typeof expression !== "string" || typeof authored !== "string" || !authored.trim() || authored.length > 2000 || /[\r\n\u0000]/.test(authored)) { diagnostics.push(diagnostic("INVALID_EXPRESSION", `Choice ${optionId}: invalid ${field}`, ctx)); continue; }
              const parsed = parseTypedExpression(expression, context.variableTypes);
              for (const issue of parsed.issues) diagnostics.push(diagnostic(issue.code === "TYPE_MISMATCH" ? "TYPE_MISMATCH" : issue.code === "UNKNOWN_VARIABLE" ? "MISSING_VARIABLE" : "INVALID_EXPRESSION", issue.message, { ...ctx, entityId: optionId }));
              if (parsed.valueType !== "unknown" && parsed.valueType !== "boolean") diagnostics.push(diagnostic("TYPE_MISMATCH", `Choice ${optionId}: ${field} must be boolean`, ctx));
              compiled[`${field}Ast`] = parsed.root === null ? null : jsonClone(parsed.root as unknown as JsonValue);
            }
            if (Object.hasOwn(option,"disabledReason")) {
              if (typeof option.disabledReason !== "string" || !option.disabledReason.trim() || option.disabledReason.length > 500 || /[\r\n\u0000]/.test(option.disabledReason)) diagnostics.push(diagnostic("INVALID_STATEMENT", `Choice ${optionId}: invalid disabled reason`, ctx));
              else compiled.disabledReason = option.disabledReason;
            }
            compiledOptions.push(compiled);
          }
        }
        operands = { prompt, options: compiledOptions };
      }
    } else if (kind === "label") { const name = stringField(statement, "name"); if (name === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `Label ${id} is malformed`, ctx)); else operands = { name }; }
    else if (kind === "jump" || kind === "call") { const targetLabel = stringField(statement, "targetLabel"); if (targetLabel === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `${kind} ${id} is malformed`, ctx)); else { if (!labelsByName.has(targetLabel) && !context.sceneIds.has(targetLabel)) diagnostics.push(diagnostic("MISSING_LABEL", `${kind} references unknown label or scene: ${targetLabel}`, { ...ctx, entityId: targetLabel })); operands = labelsByName.has(targetLabel) ? { targetLabel } : context.sceneIds.has(targetLabel) ? { targetSceneId: targetLabel } : { targetLabel }; } }
    else if (kind === "return") operands = {};
    else if (kind === "set" || kind === "condition") {
      const expression = stringField(statement, "expression"); const variableId = kind === "set" ? stringField(statement, "variable") : undefined; const targetLabel = kind === "condition" ? stringField(statement, "targetLabel") : undefined;
      if (expression === undefined || (kind === "set" && variableId === undefined) || (kind === "condition" && targetLabel === undefined)) diagnostics.push(diagnostic("INVALID_STATEMENT", `${kind} ${id} is malformed`, ctx));
      else {
        if (variableId !== undefined && context.variableTypes[variableId] === undefined) diagnostics.push(diagnostic("MISSING_VARIABLE", `Set references unknown variable: ${variableId}`, { ...ctx, entityId: variableId }));
        if (targetLabel !== undefined && !labelsByName.has(targetLabel) && !context.sceneIds.has(targetLabel)) diagnostics.push(diagnostic("MISSING_LABEL", `Condition references unknown label or scene: ${targetLabel}`, { ...ctx, entityId: targetLabel }));
        const parsed = parseTypedExpression(expression, context.variableTypes);
        for (const issue of parsed.issues) diagnostics.push(diagnostic(issue.code === "TYPE_MISMATCH" ? "TYPE_MISMATCH" : issue.code === "UNKNOWN_VARIABLE" ? "MISSING_VARIABLE" : "INVALID_EXPRESSION", issue.message, ctx));
        if (kind === "set" && variableId !== undefined && parsed.valueType !== "unknown" && context.variableTypes[variableId] !== undefined && context.variableTypes[variableId] !== parsed.valueType) diagnostics.push(diagnostic("TYPE_MISMATCH", `Set expression type ${parsed.valueType} does not match ${context.variableTypes[variableId]}`, ctx));
        if (kind === "condition" && parsed.valueType !== "unknown" && parsed.valueType !== "boolean") diagnostics.push(diagnostic("TYPE_MISMATCH", "Condition expression must be boolean", ctx));
        const expressionAst = parsed.root === null ? null : jsonClone(parsed.root as unknown as JsonValue); operands = kind === "set" ? { variableId: variableId!, expressionAst } : !labelsByName.has(targetLabel!) && context.sceneIds.has(targetLabel!) ? { targetSceneId: targetLabel!, expressionAst } : { targetLabel: targetLabel!, expressionAst };
      }
    } else if (kind === "wait") { const duration = stringField(statement, "duration"); const durationMilliseconds = duration === undefined ? undefined : parseWaitMilliseconds(duration); if (durationMilliseconds === undefined) diagnostics.push(diagnostic("INVALID_WAIT_DURATION", `Wait ${id} has invalid duration: ${duration ?? "missing"}`, ctx)); else operands = { durationMilliseconds }; }
    else if (kind === "checkpoint") operands = { stepId: id };
    else { const endingName = stringField(statement, "endingName"); if (endingName === undefined) diagnostics.push(diagnostic("INVALID_STATEMENT", `End ${id} is malformed`, ctx)); else operands = { endingId: id, name: endingName }; }
    if(operands && ["choice","dialogue","narration"].includes(kind) && statement.itemCommands)operands={...operands,itemCommands:statement.itemCommands};
    if (operands !== undefined && statement.sharedItemEntryRewards) operands = {...operands, sharedItemEntryRewards: statement.sharedItemEntryRewards};
    if (operands !== undefined && statement.sharedItemRewards) operands = {...operands, sharedItemRewards: statement.sharedItemRewards};
    const supply=deliveryOf(statement);
    if(operands && supply)operands={...operands,activityDelivery:supply};
    if (operands !== undefined && statement.sharedItemSeed === true) operands = {...operands, sharedItemSeed: true};
    if (operands !== undefined) { instructions.push({ instructionId: id, opcode: kind, operands }); sourceEntries.push({ instructionId: id, sceneId: scene.id, statementId: id, statementIndex }); }
  });

  const edges = controlFlowEdges(script.statements, labelIndexes); const reachable = reachableIndexes(edges);
  script.statements.forEach((statement, index) => { if (!reachable.has(index)) { const statementId = stringField(statement, "id"); diagnostics.push(diagnostic("UNREACHABLE_STATEMENT", `Statement is unreachable in scene ${scene.id}`, { sceneId: scene.id, ...(statementId === undefined ? {} : { statementId }) })); } });
  const sceneTarget = (statement: JsonObject): string | undefined => {
    const target = stringField(statement, "targetLabel");
    return ["jump", "call", "condition"].includes(String(statement.kind)) && target !== undefined && !labelsByName.has(target) && context.sceneIds.has(target) ? target : undefined;
  };
  const exits = [...reachable].filter((index) => ["choice", "return", "end"].includes(stringField(script.statements[index]!, "kind") ?? "") || sceneTarget(script.statements[index]!) !== undefined);
  if (exits.length === 0) diagnostics.push(diagnostic("SCENE_NO_EXIT", `Scene ${scene.id} has no reachable choice, return, or ending`, { sceneId: scene.id }));
  for (const component of stronglyConnectedComponents(edges, reachable)) {
    const members = new Set(component); const cycle = component.length > 1 || (component.length === 1 && edges[component[0]!]!.has(component[0]!));
    const closed = component.every((index) => sceneTarget(script.statements[index]!) === undefined && [...edges[index]!].every((target) => members.has(target))); const nonInteractive = component.every((index) => !interactiveKinds.has(stringField(script.statements[index]!, "kind") ?? ""));
    if (cycle && closed && nonInteractive) { const statementId = stringField(script.statements[component[0]!]!, "id"); diagnostics.push(diagnostic("NON_INTERACTIVE_LOOP", `Scene ${scene.id} contains a closed loop with no interaction or ending`, { sceneId: scene.id, ...(statementId === undefined ? {} : { statementId }) })); }
  }
  const targetSceneIds = uniqueSorted([...reachable].flatMap(index=>{
    const statement=script.statements[index]!,target=sceneTarget(statement);
    if(target!==undefined)return [target];
    if (statement.kind === "dialogue" || statement.kind === "narration") return (itemCommandTargets(statement.itemCommands, "") ?? []).filter(id => context.sceneIds.has(id));
    if(statement.kind!=="choice"||!Array.isArray(statement.options))return [];
    return statement.options.flatMap(option=>{
      if(!option||Array.isArray(option)||typeof option!=="object"||typeof option.targetSceneId!=="string")return [];
      const original=option.targetSceneId, routes=itemCommandTargets(statement.itemCommands,String(option.id));
      return (routes===undefined?[original]:routes.map(id=>id||original)).filter(id=>context.sceneIds.has(id));
    });
  }));
  const endings = [...reachable].flatMap((index) => { const statement = script.statements[index]!; const endingId = stringField(statement, "id"); const name = stringField(statement, "endingName"); return statement.kind === "end" && endingId !== undefined && name !== undefined ? [{ endingId, name, sceneId: scene.id }] : []; });
  return finalizeCacheEntry({
    inputHash, scene: { sceneId: scene.id, instructions }, sourceEntries, diagnostics: sortDiagnostics(diagnostics), targetSceneIds,
    endings: endings.sort((left, right) => compareCanonicalStrings(left.endingId, right.endingId)),
    galleryAssetIds: uniqueSorted(galleryCandidates.filter((item) => reachable.has(item.statementIndex)).map((item) => item.assetId)),
    musicAssetIds: uniqueSorted(musicCandidates.filter((item) => reachable.has(item.statementIndex)).map((item) => item.assetId))
  });
}

function gameplayScripts(project: CanonicalProject, diagnostics: CompilerDiagnostic[]) {
  try {
    const config = readSharedInventory(project);
    let scripts=new Map<string, ScriptDocument>();
    if (config.items.length || config.sources.length || config.commands?.length) {
      const problem = sharedInventoryProblem(project, config);
      if (problem) throw Error(problem);
      scripts=sharedRewardScripts(project, config);
    }
    addContactShiftScripts(project,scripts);
    addRelationshipScripts(project,scripts);
    addActivityCycles(project,scripts);
    return scripts;
  } catch (error) {
    diagnostics.push(diagnostic("INVALID_STATEMENT", error instanceof Error ? error.message : "共享道具配置无效。"));
    return new Map<string, ScriptDocument>();
  }
}

export function compileProjectIncremental(project: CanonicalProject, options: IncrementalCompileOptions = {}): CompileProjectResult {
  const profile: CompileProfile = options.profile ?? "debug"; const diagnostics: CompilerDiagnostic[] = []; const sceneIds = new Set(project.scenes.map((scene) => scene.id));
  const characterIds = new Set(project.characters.characters.flatMap((value) => typeof value.id === "string" ? [value.id] : [])); const variableTypes: Record<string, ExpressionValueType> = {};
  for (const value of project.variables.variables) if (typeof value.id === "string" && ["boolean", "number", "string"].includes(String(value.type))) variableTypes[value.id] = value.type as ExpressionValueType;
  let storyEvents: readonly StoryEvent[] = [];
  try {
    const rows = readStoryEvents(project);
    const issue = storyEventProblem(project, rows);
    if (issue) throw Error(issue);
    storyEvents = rows.filter(row => row.enabled);
  } catch (error) {
    diagnostics.push(diagnostic("INVALID_STATEMENT", (error as Error).message));
  }
  const seenAssetIds = new Set<string>();
  const assets = project.assets.assets.map((asset) => {
    const assetId = typeof asset.assetId === "string" ? asset.assetId : typeof asset.id === "string" ? asset.id : undefined;
    if (assetId === undefined || !/^[A-Za-z][A-Za-z0-9._-]{0,127}$/u.test(assetId)) diagnostics.push(diagnostic("INVALID_ASSET", "Asset entry is missing a valid stable string ID"));
    else if (seenAssetIds.has(assetId)) diagnostics.push(diagnostic("INVALID_ASSET", `Asset ID is duplicated: ${assetId}`, { entityId: assetId })); else seenAssetIds.add(assetId);
    return Object.fromEntries(Object.entries(jsonClone(asset)).filter(([key]) => key !== "base64")) as JsonObject;
  }).sort((left, right) => compareCanonicalStrings(String(left.assetId ?? left.id), String(right.assetId ?? right.id)));
  const itemScripts = gameplayScripts(project, diagnostics);
  const context: CompileContext = { sceneIds, characterIds, assetIds: seenAssetIds, variableTypes };
  if (!sceneIds.has(project.manifest.entrySceneId)) diagnostics.push(diagnostic("MISSING_ENTRY_SCENE", `Entry scene does not exist: ${project.manifest.entrySceneId}`, { entityId: project.manifest.entrySceneId }));
  const previous = options.previousCache?.schemaVersion === 1 && options.previousCache.compilerVersion === PROJECT_COMPILER_VERSION && options.previousCache.irVersion === RUNTIME_IR_VERSION ? options.previousCache : undefined;
  const sceneCache: Record<string, CompilerSceneCacheEntryV1> = {}; const compiledSceneIds: string[] = []; const reusedSceneIds: string[] = [];
  for (const scene of project.scenes) { const script = itemScripts.get(scene.id) ?? project.scripts[scene.id]; const inputHash = sceneDependencyHash(scene, script, context); const cached = previous?.scenes[scene.id]; if (cached?.inputHash === inputHash && validCachedEntry(cached)) { sceneCache[scene.id] = cached; reusedSceneIds.push(scene.id); } else { sceneCache[scene.id] = compileScene(scene, script, context, inputHash); compiledSceneIds.push(scene.id); } }
  const additionalContentScreen = project.ui.screens.find((candidate) => candidate.id === ADDITIONAL_CONTENT_SCREEN_ID) ?? null;
  const removedSceneIds = uniqueSorted(Object.keys(previous?.scenes ?? {}).filter((sceneId) => !sceneIds.has(sceneId))); const catalogInputHash = sha256(canonicalJson({ assets: assets as unknown as JsonValue, localization: project.localization as unknown as JsonValue, additionalContentScreen: additionalContentScreen as unknown as JsonValue }));
  const cache: ProjectCompilerCacheV1 = { schemaVersion: 1, compilerVersion: PROJECT_COMPILER_VERSION, irVersion: RUNTIME_IR_VERSION, catalogInputHash, scenes: sceneCache };
  const stats = { compiledSceneIds: uniqueSorted(compiledSceneIds), reusedSceneIds: uniqueSorted(reusedSceneIds), removedSceneIds, resourceCatalogChanged: previous === undefined || previous.catalogInputHash !== catalogInputHash };
  for (const entry of Object.values(sceneCache)) diagnostics.push(...entry.diagnostics);
  const graph = new Map(project.scenes.map((scene) => [scene.id, new Set(sceneCache[scene.id]?.targetSceneIds ?? [])]));
  const { roots, reachable: reachableScenes } = projectEntryReachability(project, graph);
  for (const scene of project.scenes) if (!reachableScenes.has(scene.id)) diagnostics.push(diagnostic("UNREACHABLE_SCENE", `Scene is unreachable from entry: ${scene.id}`, { sceneId: scene.id }));
  diagnostics.push(...conditionAwareExitDiagnostics(sceneCache, graph, reachableScenes, new Map(project.scenes.map((scene) => [scene.id, scene.title])), roots));
  const endings = Object.values(sceneCache).flatMap((entry) => entry.endings).filter((ending) => reachableScenes.has(ending.sceneId)).sort((left, right) => compareCanonicalStrings(left.endingId, right.endingId));
  if (endings.length === 0) diagnostics.push(diagnostic("NO_REACHABLE_ENDING", "No ending is reachable from the project entry scene"));
  const galleryIds = uniqueSorted(Object.values(sceneCache).flatMap((entry) => entry.galleryAssetIds)); const musicIds = uniqueSorted(Object.values(sceneCache).flatMap((entry) => entry.musicAssetIds));
  const endingsByScene = endingIdsByScene(endings);
  const replayIds = project.scenes.flatMap((scene) => endingsByScene.has(scene.id) ? [scene.id] : []);
  const validCatalogEntries = new Set([
    ...galleryIds.map((id) => `gallery:${id}`), ...musicIds.map((id) => `music:${id}`),
    ...replayIds.map((id) => `replay:${id}`), ...endings.map((entry) => `ending:${entry.endingId}`)
  ]);
  diagnostics.push(...catalogOverrideDiagnostics(project, seenAssetIds));
  for (const override of additionalContentCatalogOverrides(project)) {
    if (!validCatalogEntries.has(`${override.catalog}:${override.entryId}`)) diagnostics.push(diagnostic("MISSING_CATALOG_ENTRY", `Catalog override references content that is not generated: ${override.catalog}:${override.entryId}`, { entityId: override.entryId }));
    if (override.coverAssetId !== undefined) {
      const asset = assets.find((candidate) => candidate.assetId === override.coverAssetId || candidate.id === override.coverAssetId);
      const source = asset?.source !== null && !Array.isArray(asset?.source) && typeof asset?.source === "object" ? asset.source as JsonObject : undefined;
      const mimeType = typeof asset?.mimeType === "string" ? asset.mimeType : typeof source?.mimeType === "string" ? source.mimeType : "";
      if (asset !== undefined && !mimeType.startsWith("image/")) diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Catalog cover must reference an image asset: ${override.coverAssetId}`, { entityId: override.coverAssetId }));
    }
  }
  const overrideLookup = catalogOverrideMap(project);
  const missingCover = (catalog: AdditionalContentCatalogKind, entryId: string, defaultCoverAssetId?: string): void => {
    if (overrideLookup.get(`${catalog}:${entryId}`)?.coverAssetId !== undefined) return;
    if (defaultCoverAssetId !== undefined) {
      const asset = assets.find((candidate) => candidate.assetId === defaultCoverAssetId || candidate.id === defaultCoverAssetId);
      const source = asset?.source !== null && !Array.isArray(asset?.source) && typeof asset?.source === "object" ? asset.source as JsonObject : undefined;
      const mimeType = typeof asset?.mimeType === "string" ? asset.mimeType : typeof source?.mimeType === "string" ? source.mimeType : "";
      if (mimeType.startsWith("image/")) return;
    }
    diagnostics.push(diagnostic("MISSING_CATALOG_COVER", `Catalog entry has no usable thumbnail: ${catalog}:${entryId}`, { entityId: entryId }));
  };
  if (additionalContentScreen !== null && !diagnostics.some((item) => item.severity === "error")) {
    galleryIds.forEach((id) => missingCover("gallery", id, id)); musicIds.forEach((id) => missingCover("music", id)); replayIds.forEach((id) => missingCover("replay", id)); endings.forEach((entry) => missingCover("ending", entry.endingId));
  }
  const sortedDiagnostics = sortDiagnostics(diagnostics); if (sortedDiagnostics.some((item) => item.severity === "error")) return { ok: false, diagnostics: sortedDiagnostics, cache, stats };

  const runtimeScenes: RuntimeSceneV1[] = project.scenes.map((scene) => sceneCache[scene.id]!.scene); const sourceEntries = project.scenes.flatMap((scene) => sceneCache[scene.id]!.sourceEntries);
  let sceneOffset = 0;
  const chapterByScene = Object.fromEntries(project.chapters.flatMap((chapter) => {
    const scenes = project.scenes.slice(sceneOffset, sceneOffset + chapter.scenePaths.length);
    sceneOffset += chapter.scenePaths.length;
    return scenes.map((scene) => [scene.id, chapter.id]);
  }));
  const variables: NonNullable<RuntimeStoryIrV1["variableLifecycle"]>["variables"] = project.variables.variables.flatMap((variable) => {
    if (typeof variable.id !== "string") return [];
    const value = variable.defaultValue ?? variable.initialValue ?? variable.value ?? (variable.type === "boolean" ? false : variable.type === "number" ? 0 : "");
    if (typeof value !== "boolean" && typeof value !== "number" && typeof value !== "string") return [];
    const scope = variable.scope === "scene" || variable.scope === "chapter" || variable.scope === "meta" ? variable.scope : "story";
    return [{ id: variable.id, scope, defaultValue: value }];
  });
  const inventory = readSharedInventory(project);
  const sharedItems = inventory.items;
  const archiveMode = sharedInventoryHistoryMode(inventory);
  const itemArchiveHistory = Object.fromEntries(sharedItems.flatMap((item) =>
    archiveMode !== "off" && item.archiveHistoryId && !item.archive?.hidden && item.archive?.history !== false
      ? [[item.stock, { variableId: item.archiveHistoryId, caseState: !!item.caseKey, keepUses: archiveMode === "all" }]] : []));
  const itemDiscoveries = Object.fromEntries(sharedItems.flatMap(item => item.discoveryId ? [[item.stock,item.discoveryId]] : []));
  const itemVerifications = Object.fromEntries(sharedItems.flatMap(item => item.archivedVerificationId ? [[item.stock,item.archivedVerificationId]] : []));
  const itemArchiveClockId = inventory.archiveClockId && sharedItemClockVariables(project, inventory).some((row) => row.id === inventory.archiveClockId)
    ? inventory.archiveClockId : undefined;
  const itemDurability = Object.fromEntries(sharedItems.flatMap((item) => item.durability ? [[item.stock, {
    variableId: itemDurabilityVariableId(item.stock), maximum: item.durability.maximum,
    initial: item.durability.initial, resetOnAcquire: item.durability.resetOnAcquire,
  }]] : []));
  const carried = new Set(sharedItems.filter(item => item.carryAcrossRoutes).map(item => item.id));
  const itemRouteCarryVariables = [...new Set([
    ...sharedItems.filter(item => carried.has(item.id)).flatMap(item => [
      item.stock, item.discoveryId, item.archivedVerificationId, item.archiveHistoryId,
      item.durability ? itemDurabilityVariableId(item.stock) : undefined,
    ]),
    ...inventory.sources.filter(source => carried.has(source.item)).flatMap(source => [
      source.once ? sourceReceipt(source) : undefined,
      source.rules?.cycleVariableId ? sourceCycleReceipt(source) : undefined,
    ]),
  ])].filter((id): id is string => id !== undefined).sort();
  const story: RuntimeStoryIrV1 = { schemaVersion: 1, irVersion: RUNTIME_IR_VERSION, projectId: project.manifest.projectId,
    entrySceneId: project.manifest.entrySceneId, scenes: runtimeScenes,
    variableLifecycle: { variables: [...variables,...storyEvents.filter(row=>row.once).map(row=>({
      id:storyOnceId(row),scope:"story" as const,defaultValue:false,
    }))], chapterByScene, ...(storyEvents.length ? {storyEvents} : {}), ...(Object.keys(itemDiscoveries).length ? {itemDiscoveries} : {}),
      ...(Object.keys(itemVerifications).length ? {itemVerifications} : {}),
      ...(Object.keys(itemDurability).length ? { itemDurability } : {}),
      ...(itemRouteCarryVariables.length ? { itemRouteCarryVariables } : {}),
      ...(Object.keys(itemArchiveHistory).length ? { itemArchiveHistory, ...(itemArchiveClockId ? { itemArchiveClockId } : {}) } : {}) } };
  const sourceMap = { schemaVersion: 1 as const, irVersion: RUNTIME_IR_VERSION, entries: sourceEntries }; const assetManifest = { schemaVersion: 1 as const, assets };
  const assetsById = new Map(assets.flatMap((asset) => { const assetId = typeof asset.assetId === "string" ? asset.assetId : typeof asset.id === "string" ? asset.id : undefined; return assetId === undefined ? [] : [[assetId, asset] as const]; }));
  const overrides = overrideLookup;
  const endingCatalog = endings.map((entry) => { const override = catalogPresentation(overrides, "ending", entry.endingId); return { ...entry, name: override.title ?? entry.name, coverAssetId: override.coverAssetId ?? null, revealBeforeUnlock: override.revealBeforeUnlock ?? false, order: override.order, id: entry.endingId }; }).sort(catalogOrder).map(({ order: _order, id: _id, ...entry }) => entry);
  const galleryCatalog = galleryIds.map((assetId) => { const asset = assetsById.get(assetId); const override = catalogPresentation(overrides, "gallery", assetId); return { assetId, displayName: override.title ?? String(asset?.displayName ?? assetId), kind: String(asset?.kind ?? "unknown"), coverAssetId: override.coverAssetId ?? assetId, revealBeforeUnlock: override.revealBeforeUnlock ?? false, order: override.order, id: assetId }; }).sort(catalogOrder).map(({ order: _order, id: _id, ...entry }) => entry);
  const musicCatalog = musicIds.map((assetId) => { const asset = assetsById.get(assetId); const override = catalogPresentation(overrides, "music", assetId); return { assetId, displayName: override.title ?? String(asset?.displayName ?? assetId), coverAssetId: override.coverAssetId ?? null, revealBeforeUnlock: override.revealBeforeUnlock ?? false, order: override.order, id: assetId }; }).sort(catalogOrder).map(({ order: _order, id: _id, ...entry }) => entry);
  const replayCatalog = project.scenes.flatMap((scene) => { const endingIds = endingsByScene.get(scene.id); if (endingIds === undefined) return []; const override = catalogPresentation(overrides, "replay", scene.id); return [{ replayId: scene.id, title: override.title ?? scene.title, sceneId: scene.id, endingIds, coverAssetId: override.coverAssetId ?? null, revealBeforeUnlock: override.revealBeforeUnlock ?? false, order: override.order, id: scene.id }]; }).sort(catalogOrder).map(({ order: _order, id: _id, ...entry }) => entry);
  const catalogs = {
    schemaVersion: 1 as const, endings: endingCatalog,
    gallery: galleryCatalog,
    music: musicCatalog,
    replay: replayCatalog,
    localization: project.localization.locales.map(jsonClone).sort((left, right) => compareCanonicalStrings(String(left.id ?? left.locale ?? ""), String(right.id ?? right.locale ?? "")))
  };
  const releaseInputs = {
    schemaVersion: 1 as const,
    components: [{ name: "@world-studio/project-compiler", version: PROJECT_COMPILER_VERSION, role: "compiler" }, { name: "@world-studio/project-domain", version: "0.4.0-n13", role: "project-schema" }, { name: "@world-studio/story-language", version: "0.1.0-n20", role: "source-language" }],
    assetLicenses: [...assetsById.entries()].map(([assetId, asset]) => ({ assetId, license: typeof asset.spdxLicense === "string" ? asset.spdxLicense : typeof asset.license === "string" ? asset.license : null, attribution: typeof asset.attribution === "string" ? asset.attribution : null })).sort((left, right) => compareCanonicalStrings(left.assetId, right.assetId))
  };
  const stopInstructionIds = uniqueSorted(project.scenes.flatMap((scene) => project.scripts[scene.id]?.statements.flatMap((statement) => statement.playerStopPoint === true && typeof statement.id === "string" ? [statement.id] : []) ?? []));
  const playerPlaybackPolicy = { schemaVersion: 1 as const, policyVersion: 1 as const, stopInstructionIds };
  const artifactValues: Record<string, JsonValue> = { "story.ir.json": story as unknown as JsonValue, ...(profile === "debug" ? { "source-map.json": sourceMap as unknown as JsonValue } : {}), "asset-manifest.json": assetManifest as unknown as JsonValue, "catalogs.json": catalogs as unknown as JsonValue, "release-inputs.json": releaseInputs as unknown as JsonValue, ...(stopInstructionIds.length === 0 ? {} : { "player-playback-policy.json": playerPlaybackPolicy as unknown as JsonValue }) };
  const artifactFiles = Object.fromEntries(Object.entries(artifactValues).map(([path, value]) => [path, `${canonicalJson(value)}\n`]));
  const artifactHashes = Object.fromEntries(Object.entries(artifactFiles).map(([path, value]) => [path, sha256(value)] as const).sort((left, right) => compareCanonicalStrings(left[0], right[0])));
  const sourceHash = semanticHash(webProjectSourceForRuntime(project)); const buildId = compilerBuildIdForSource(project.manifest.projectId, sourceHash, artifactHashes, profile);
  const manifest = { schemaVersion: 1 as const, compilerVersion: PROJECT_COMPILER_VERSION, irVersion: RUNTIME_IR_VERSION, profile, projectId: project.manifest.projectId, sourceHash, buildId, entrySceneId: project.manifest.entrySceneId, debugSymbols: profile === "debug", artifacts: artifactHashes };
  const files = { "manifest.json": `${canonicalJson(manifest as unknown as JsonValue)}\n`, ...artifactFiles }; const artifacts: CompilerArtifactsV1 = { manifest, story, sourceMap, assetManifest, catalogs, releaseInputs, playerPlaybackPolicy, files };
  return { ok: true, diagnostics: sortedDiagnostics, artifacts, cache, stats };
}

export function compileProject(project: CanonicalProject, profile: CompileProfile = "debug"): CompileProjectResult { return compileProjectIncremental(project, { profile }); }

export function compilerBuildIdForSource(projectId: string, sourceHash: string, artifacts: Readonly<Record<string, string>>, profile: CompileProfile): string {
  return sha256(canonicalJson({ compilerVersion: PROJECT_COMPILER_VERSION, irVersion: RUNTIME_IR_VERSION, profile, projectId, sourceHash, artifacts }));
}

/** Runs the compiler's authoritative semantic analysis without emitting release artifacts. */
export function analyzeProjectIncremental(project: CanonicalProject, options: IncrementalAnalysisOptions = {}): ProjectAnalysisResult {
  const diagnostics: CompilerDiagnostic[] = [];
  const sceneIds = new Set(project.scenes.map((scene) => scene.id));
  const characterIds = new Set(project.characters.characters.flatMap((value) => typeof value.id === "string" ? [value.id] : []));
  const variableTypes: Record<string, ExpressionValueType> = {};
  for (const value of project.variables.variables) if (typeof value.id === "string" && ["boolean", "number", "string"].includes(String(value.type))) variableTypes[value.id] = value.type as ExpressionValueType;
  const seenAssetIds = new Set<string>();
  const assets = project.assets.assets.map((asset) => {
    const assetId = typeof asset.assetId === "string" ? asset.assetId : typeof asset.id === "string" ? asset.id : undefined;
    if (assetId === undefined || !/^[A-Za-z][A-Za-z0-9._-]{0,127}$/u.test(assetId)) diagnostics.push(diagnostic("INVALID_ASSET", "Asset entry is missing a valid stable string ID"));
    else if (seenAssetIds.has(assetId)) diagnostics.push(diagnostic("INVALID_ASSET", `Asset ID is duplicated: ${assetId}`, { entityId: assetId })); else seenAssetIds.add(assetId);
    return Object.fromEntries(Object.entries(jsonClone(asset)).filter(([key]) => key !== "base64")) as JsonObject;
  }).sort((left, right) => compareCanonicalStrings(String(left.assetId ?? left.id), String(right.assetId ?? right.id)));
  const itemScripts = gameplayScripts(project, diagnostics);
  const context: CompileContext = { sceneIds, characterIds, assetIds: seenAssetIds, variableTypes };
  if (!sceneIds.has(project.manifest.entrySceneId)) diagnostics.push(diagnostic("MISSING_ENTRY_SCENE", `Entry scene does not exist: ${project.manifest.entrySceneId}`, { entityId: project.manifest.entrySceneId }));
  const previous = options.previousCache?.schemaVersion === 1 && options.previousCache.compilerVersion === PROJECT_COMPILER_VERSION && options.previousCache.irVersion === RUNTIME_IR_VERSION ? options.previousCache : undefined;
  const cacheSceneIds = Object.keys(previous?.scenes ?? {}).sort(compareCanonicalStrings);
  const currentSceneIds = project.scenes.map((scene) => scene.id).sort(compareCanonicalStrings);
  const trustedChangedSceneIds = options.trustedChangedSceneIds === undefined || previous === undefined || cacheSceneIds.length !== currentSceneIds.length || cacheSceneIds.some((sceneId, index) => sceneId !== currentSceneIds[index])
    ? undefined
    : new Set(options.trustedChangedSceneIds);
  const sceneCache: Record<string, CompilerSceneCacheEntryV1> = {};
  const compiledSceneIds: string[] = [];
  const reusedSceneIds: string[] = [];
  for (const scene of project.scenes) {
    const script = itemScripts.get(scene.id) ?? project.scripts[scene.id];
    const trustedCached = trustedChangedSceneIds?.has(scene.id) === false ? previous?.scenes[scene.id] : undefined;
    if (trustedCached !== undefined && !itemScripts.has(scene.id) && !trustedCached.scene.instructions.some(i => i.operands.activityDelivery || i.instructionId.startsWith("world_story_step_") || i.operands.sharedItemRewards || i.operands.sharedItemEntryRewards || i.operands.sharedItemSeed || i.operands.itemCommands || (Array.isArray(i.operands.options) && i.operands.options.some(o=>o && typeof o==="object" && ("activityCosts" in o || "activityWeek" in o || "storyGate" in o))))) { sceneCache[scene.id] = trustedCached; reusedSceneIds.push(scene.id); continue; }
    const inputHash = sceneDependencyHash(scene, script, context);
    const cached = previous?.scenes[scene.id];
    if (cached?.inputHash === inputHash && validCachedEntry(cached)) { sceneCache[scene.id] = cached; reusedSceneIds.push(scene.id); }
    else { sceneCache[scene.id] = compileScene(scene, script, context, inputHash); compiledSceneIds.push(scene.id); }
  }
  const removedSceneIds = uniqueSorted(Object.keys(previous?.scenes ?? {}).filter((sceneId) => !sceneIds.has(sceneId)));
  const additionalContentScreen = project.ui.screens.find((candidate) => candidate.id === ADDITIONAL_CONTENT_SCREEN_ID) ?? null;
  const catalogInputHash = sha256(canonicalJson({ assets: assets as unknown as JsonValue, localization: project.localization as unknown as JsonValue, additionalContentScreen: additionalContentScreen as unknown as JsonValue }));
  const cache: ProjectCompilerCacheV1 = { schemaVersion: 1, compilerVersion: PROJECT_COMPILER_VERSION, irVersion: RUNTIME_IR_VERSION, catalogInputHash, scenes: sceneCache };
  const stats = { compiledSceneIds: uniqueSorted(compiledSceneIds), reusedSceneIds: uniqueSorted(reusedSceneIds), removedSceneIds, resourceCatalogChanged: previous === undefined || previous.catalogInputHash !== catalogInputHash };
  for (const entry of Object.values(sceneCache)) diagnostics.push(...entry.diagnostics);
  const graph = new Map(project.scenes.map((scene) => [scene.id, new Set(sceneCache[scene.id]?.targetSceneIds ?? [])]));
  const { roots, reachable: reachableScenes } = projectEntryReachability(project, graph);
  for (const scene of project.scenes) if (!reachableScenes.has(scene.id)) diagnostics.push(diagnostic("UNREACHABLE_SCENE", `Scene is unreachable from entry: ${scene.id}`, { sceneId: scene.id }));
  diagnostics.push(...conditionAwareExitDiagnostics(sceneCache, graph, reachableScenes, new Map(project.scenes.map((scene) => [scene.id, scene.title])), roots));
  const endings = Object.values(sceneCache).flatMap((entry) => entry.endings).filter((ending) => reachableScenes.has(ending.sceneId));
  const endingsByScene = endingIdsByScene(endings);
  if (endings.length === 0) diagnostics.push(diagnostic("NO_REACHABLE_ENDING", "No ending is reachable from the project entry scene"));
  diagnostics.push(...catalogOverrideDiagnostics(project, seenAssetIds));
  const validCatalogEntries = new Set([
    ...Object.values(sceneCache).flatMap((entry) => entry.galleryAssetIds.map((id) => `gallery:${id}`)),
    ...Object.values(sceneCache).flatMap((entry) => entry.musicAssetIds.map((id) => `music:${id}`)),
    ...project.scenes.flatMap((scene) => endingsByScene.has(scene.id) ? [`replay:${scene.id}`] : []),
    ...endings.map((entry) => `ending:${entry.endingId}`)
  ]);
  for (const override of additionalContentCatalogOverrides(project)) {
    if (!validCatalogEntries.has(`${override.catalog}:${override.entryId}`)) diagnostics.push(diagnostic("MISSING_CATALOG_ENTRY", `Catalog override references content that is not generated: ${override.catalog}:${override.entryId}`, { entityId: override.entryId }));
    if (override.coverAssetId !== undefined) {
      const asset = assets.find((candidate) => candidate.assetId === override.coverAssetId || candidate.id === override.coverAssetId);
      const source = asset?.source !== null && !Array.isArray(asset?.source) && typeof asset?.source === "object" ? asset.source as JsonObject : undefined;
      const mimeType = typeof asset?.mimeType === "string" ? asset.mimeType : typeof source?.mimeType === "string" ? source.mimeType : "";
      if (asset !== undefined && !mimeType.startsWith("image/")) diagnostics.push(diagnostic("INVALID_CATALOG_OVERRIDE", `Catalog cover must reference an image asset: ${override.coverAssetId}`, { entityId: override.coverAssetId }));
    }
  }
  const overrideLookup = catalogOverrideMap(project);
  const missingCover = (catalog: AdditionalContentCatalogKind, entryId: string, defaultCoverAssetId?: string): void => {
    if (overrideLookup.get(`${catalog}:${entryId}`)?.coverAssetId !== undefined) return;
    if (defaultCoverAssetId !== undefined) {
      const asset = assets.find((candidate) => candidate.assetId === defaultCoverAssetId || candidate.id === defaultCoverAssetId);
      const source = asset?.source !== null && !Array.isArray(asset?.source) && typeof asset?.source === "object" ? asset.source as JsonObject : undefined;
      const mimeType = typeof asset?.mimeType === "string" ? asset.mimeType : typeof source?.mimeType === "string" ? source.mimeType : "";
      if (mimeType.startsWith("image/")) return;
    }
    diagnostics.push(diagnostic("MISSING_CATALOG_COVER", `Catalog entry has no usable thumbnail: ${catalog}:${entryId}`, { entityId: entryId }));
  };
  if (additionalContentScreen !== null && !diagnostics.some((item) => item.severity === "error")) {
    Object.values(sceneCache).flatMap((entry) => entry.galleryAssetIds).forEach((id) => missingCover("gallery", id, id));
    Object.values(sceneCache).flatMap((entry) => entry.musicAssetIds).forEach((id) => missingCover("music", id));
    project.scenes.filter((scene) => endingsByScene.has(scene.id)).forEach((scene) => missingCover("replay", scene.id));
    endings.forEach((entry) => missingCover("ending", entry.endingId));
  }
  const sortedDiagnostics = sortDiagnostics(diagnostics);
  return { ok: !sortedDiagnostics.some((item) => item.severity === "error"), diagnostics: sortedDiagnostics, cache, stats };
}
