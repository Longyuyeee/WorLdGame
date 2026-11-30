import {
  resolveWebChoiceOptionLook, resolveWebChoiceOptionMotion, resolveWebReadingPerformanceSkin, WEB_CHOICE_BUTTON_EFFECT_STATES,
  readWebPlayerAppearance, WEB_LAYOUT_MOTION_PHASE_LABELS, WEB_LAYOUT_VISUAL_STATES, WEB_READING_OBJECT_LABELS, webChoiceOptionScopeKey, webReadingLineKey, webReadingLinePerformance,
  type CanonicalProject, type WebChoiceOptionScope, type WebLayoutComponentAppearance, type WebLayoutComponentStyle,
  type WebPlayerSkin, type WebReadingLineScope, type WebReadingLineValue, type WebReadingLookTarget, type WebReadingObject, type WebReadingObjectPreset,
} from "@world-studio/project-domain";
import { hasChoiceOption, choiceSelectionKey, type ChoiceObjectSelection } from "./choice-customization";
import { applyChoiceCombination, defaultChoiceCombinationParts } from "./choice-option-combinations";
import { LAYOUT_BATCH_STYLE_LABELS } from "./layout-batch-plan";
import { visualMotionCue } from "./layout-motion-presets";
import { READING_LINE_PARTS, readingLinePartValue, sameReadingPart, setReadingLineValue, writeReadingPart } from "./reading-line-performance";
import { readingSelectionFieldText } from "./reading-selection-presets";
import type { SkinBundle } from "./player-skin-bundle";
import type { SkinLayerSelection } from "./skin-layer-transfer";
import { aliasSkinTransferSource, currentSkinAppearance, finishSkinTransfer, type SkinTransferContext } from "./skin-page-transfer";
import { takeStateStyles } from "./skin-transfer-style";

type LineObject = { readonly target: WebReadingLookTarget; readonly label: string };
type ChoiceObject = ChoiceObjectSelection & { readonly label: string };
export type SkinReadingTarget =
  | { readonly type: "line"; readonly scope: WebReadingLineScope; readonly objects: readonly LineObject[] }
  | { readonly type: "choice"; readonly objects: readonly ChoiceObject[] };

export function skinReadingTargetKey(target: SkinReadingTarget) {
  return target.type === "line"
    ? JSON.stringify(["line", webReadingLineKey(target.scope), target.objects.map(row => row.target).sort()])
    : JSON.stringify(["choice", target.objects.map(choiceSelectionKey).sort()]);
}
export function skinReadingRows(target: SkinReadingTarget) {
  return target.type === "line" ? target.objects.map(row => ({ ...row, id: row.target }))
    : target.objects.map(row => ({ ...row, id: choiceSelectionKey(row) }));
}
export const defaultReadingTake: SkinLayerSelection = { sourceId: "", keep: false, excluded: [], device: "both" };
const choiceParts = {
  number: "编号样式", typography: "描边与阴影", states: "交互状态动效",
} as const;
type ReadingRole = LineObject["target"] | ChoiceObject["target"];
const findLine = (project: CanonicalProject, scope: WebReadingLineScope) => project.scripts[scope.sceneId]?.statements
  .find(row => (row.kind === "dialogue" || row.kind === "narration") && row.textId === scope.textId);
const speaker = (statement: ReturnType<typeof findLine>) => statement?.kind === "dialogue" && typeof statement.speakerId === "string" ? statement.speakerId : null;

export function readingTakeSources(skin: WebPlayerSkin, target: ReadingRole) {
  return (skin.readingObjectPresets ?? []).filter(preset => preset.target === target);
}

function readingTakeSource(skin: WebPlayerSkin, target: ReadingRole, sourceId: string) {
  const preset = readingTakeSources(skin, target).find(row => row.id === sourceId);
  return { preset, skin: preset ? { ...skin, readingObjects: { ...skin.readingObjects, [target]: preset.object } } : skin };
}

function sourceAppearance(skin: WebPlayerSkin, target: ReadingRole, includeDefaults: boolean): WebLayoutComponentAppearance | undefined {
  const appearance = skin.readingObjects?.[target]?.appearance;
  if (!includeDefaults) return appearance;
  const font = target === "text" ? skin.fonts.body : target === "name" ? skin.fonts.name :
    target === "choice" || target === "choiceNumber" ? skin.fonts.ui : "inherit";
  const defaults: WebLayoutComponentStyle =
    target === "text" ? { fontSize: skin.reading.fontSize } : target === "name" ? { fontSize: skin.reading.nameSize } :
    target === "dialogue" && skin.reading.radius <= 48 ? { radius: skin.reading.radius } :
    target === "choice" && skin.reading.choiceRadius <= 48 ? { radius: skin.reading.choiceRadius } : {};
  const normal = { ...defaults, ...(font !== "inherit" ? { font } : {}), ...appearance?.normal };
  return Object.keys(normal).length ? { ...appearance, normal } : appearance;
}

export function readingTakeFields(source: WebPlayerSkin, target: ReadingRole, sourceId = "") {
  const { skin, preset } = readingTakeSource(source, target, sourceId);
  const appearance = sourceAppearance(skin, target, !preset);
  const style = [...new Set(WEB_LAYOUT_VISUAL_STATES.flatMap(state => Object.keys(appearance?.[state] ?? {})))].map(key => ({
    key: `style.${key}`, label: LAYOUT_BATCH_STYLE_LABELS[key as keyof typeof LAYOUT_BATCH_STYLE_LABELS] ?? key,
  }));
  if (target !== "choice" && target !== "choiceNumber") {
    return [...style, ...READING_LINE_PARTS.filter(part => part.target === target && part.field !== "appearance" && readingLinePartValue(skin, part) !== undefined)
      .map(part => ({ key: part.id, label: part.label }))];
  }
  const object = skin.readingObjects?.[target], parts = defaultChoiceCombinationParts(target);
  const motion = resolveWebChoiceOptionMotion(object, target, undefined, skin.motion.duration);
  return [
    ...style, ...parts.phases.filter(phase => preset?.choiceStages ? Object.hasOwn(preset.choiceStages, phase) : !!motion[phase])
      .map(phase => ({ key: phase, label: `${WEB_LAYOUT_MOTION_PHASE_LABELS[phase]}动效` })),
    ...Object.entries(choiceParts).filter(([key]) => key === "states" ? !!object?.choiceButtonStateMotion : !!object?.[key])
      .map(([key, label]) => ({ key, label })),
  ];
}

function takeLine(skin: WebPlayerSkin, source: WebPlayerSkin, target: Extract<SkinReadingTarget, { type: "line" }>,
  selections: Readonly<Record<string, SkinLayerSelection>>, speakerId: string | null) {
  const effective = resolveWebReadingPerformanceSkin(skin, target.scope, speakerId);
  let value = webReadingLinePerformance(skin, target.scope)?.value ?? {};
  for (const row of target.objects) {
    const selection = selections[row.target] ?? defaultReadingTake;
    if (selection.keep) continue;
    const { skin: origin, preset } = readingTakeSource(source, row.target, selection.sourceId);
    const allowed = readingTakeFields(source, row.target, selection.sourceId).filter(field => !selection.excluded.includes(field.key));
    for (const part of READING_LINE_PARTS.filter(part => part.target === row.target)) {
      const previous = readingLinePartValue(effective, part);
      if (part.field === "appearance") {
        if (!allowed.some(field => field.key.startsWith("style."))) continue;
        const next = takeStateStyles(effective.readingObjects?.[row.target]?.appearance, sourceAppearance(origin, row.target, !preset), true, true,
          selection.excluded.filter(key => key.startsWith("style.")).map(key => key.slice(6)));
        if (!sameReadingPart(previous, next)) value = writeReadingPart(value, part, next);
      } else if (allowed.some(field => field.key === part.id)) {
        const next = readingLinePartValue(origin, part);
        if (!sameReadingPart(previous, next)) value = writeReadingPart(value, part, next);
      }
    }
  }
  if (sameReadingPart(value, webReadingLinePerformance(skin, target.scope)?.value ?? {})) return skin;
  return setReadingLineValue(skin, target.scope, Object.keys(value).length ? value : undefined);
}

function takeChoice(skin: WebPlayerSkin, source: WebPlayerSkin, row: ChoiceObject, selection: SkinLayerSelection) {
  if (selection.keep) return skin;
  const { skin: origin, preset: saved } = readingTakeSource(source, row.target, selection.sourceId);
  const object = origin.readingObjects?.[row.target];
  const available = new Set(readingTakeFields(source, row.target, selection.sourceId).filter(field => !selection.excluded.includes(field.key)).map(field => field.key));
  if (!available.size) return skin;
  const appearance = takeStateStyles(undefined, sourceAppearance(origin, row.target, !saved), true, true,
    selection.excluded.filter(key => key.startsWith("style.")).map(key => key.slice(6)));
  const phases = defaultChoiceCombinationParts(row.target).phases.filter(phase => available.has(phase));
  const motion = resolveWebChoiceOptionMotion(object, row.target, undefined, origin.motion.duration);
  const preset: WebReadingObjectPreset = {
    id: "reading_skin_pack", name: "风格包选项", target: row.target,
    object: {
      ...(appearance ? { appearance } : {}), ...(available.has("typography") && object?.typography ? { typography: object.typography } : {}),
      ...(available.has("number") && object?.number ? { number: object.number } : {}),
      ...(available.has("states") && object?.choiceButtonStateMotion ? { choiceButtonStateMotion: object.choiceButtonStateMotion } : {}),
    },
    choiceStages: Object.fromEntries(phases.map(phase => {
      const cue = saved?.choiceStages ? saved.choiceStages[phase] : motion[phase];
      return [phase, cue ? visualMotionCue(cue) : null];
    })),
  };
  return applyChoiceCombination(skin, row.target, row.scope, preset, {
    ...defaultChoiceCombinationParts(row.target), look: !!appearance || available.has("typography"), phases,
    number: available.has("number"), states: available.has("states"), stateMode: true, statePriority: true,
    stateKeys: Object.keys(WEB_CHOICE_BUTTON_EFFECT_STATES) as ReturnType<typeof defaultChoiceCombinationParts>["stateKeys"],
  });
}

const optionFields = ["choiceOptionLooks", "choiceOptionMotions", "choiceOptionButtonStates"] as const;
type OptionSnapshot = Partial<{ [K in typeof optionFields[number]]: NonNullable<WebReadingObject[K]>[number] }>;
function readChoice(skin: WebPlayerSkin, row: ChoiceObject): OptionSnapshot {
  const key = webChoiceOptionScopeKey(row.scope);
  const object = skin.readingObjects?.[row.target];
  const find = <T extends WebChoiceOptionScope>(items: readonly T[] | undefined) => items?.find(item => webChoiceOptionScopeKey(item) === key);
  return { choiceOptionLooks: find(object?.choiceOptionLooks), choiceOptionMotions: find(object?.choiceOptionMotions),
    choiceOptionButtonStates: find(object?.choiceOptionButtonStates) } as OptionSnapshot;
}
function writeChoice(skin: WebPlayerSkin, row: ChoiceObject, snapshot: OptionSnapshot) {
  const key = webChoiceOptionScopeKey(row.scope);
  const object = { ...skin.readingObjects?.[row.target] };
  const changes = Object.fromEntries(optionFields.flatMap(field => {
    const rows = object[field]?.filter(item => webChoiceOptionScopeKey(item) !== key) ?? [];
    const original = snapshot[field];
    delete object[field];
    return original || rows.length ? [[field, original ? [...rows, original] : rows]] : [];
  }));
  const { readingObjects: existing, ...rest } = skin;
  const readingObjects = { ...existing };
  const next = { ...object, ...changes };
  if (Object.keys(next).length) readingObjects[row.target] = next;
  else delete readingObjects[row.target];
  return Object.keys(readingObjects).length ? { ...rest, readingObjects } : rest;
}

type ReadingEdit =
  | { type: "line"; scope: WebReadingLineScope; before: WebReadingLineValue | undefined; after: WebReadingLineValue | undefined }
  | { type: "choice"; row: ChoiceObject; before: OptionSnapshot; after: OptionSnapshot };
export type SkinReadingRevision = { readonly target: SkinReadingTarget; readonly edits: readonly ReadingEdit[] };

export function captureSkinReadingRevision(before: WebPlayerSkin, after: WebPlayerSkin, target: SkinReadingTarget): SkinReadingRevision {
  const edits: ReadingEdit[] = [];
  if (target.type === "line") {
    const original = webReadingLinePerformance(before, target.scope)?.value, applied = webReadingLinePerformance(after, target.scope)?.value;
    if (!sameReadingPart(original, applied)) edits.push({ type: "line", scope: target.scope, before: original, after: applied });
  } else for (const row of target.objects) {
    const original = readChoice(before, row), applied = readChoice(after, row);
    if (!sameReadingPart(original, applied)) edits.push({ type: "choice", row, before: original, after: applied });
  }
  return { target, edits };
}
export function restoreSkinReadingRevision(skin: WebPlayerSkin, revision: SkinReadingRevision) {
  let next = skin;
  for (const edit of revision.edits) {
    const current = edit.type === "line" ? webReadingLinePerformance(skin, edit.scope)?.value : readChoice(skin, edit.row);
    if (!sameReadingPart(current, edit.after)) throw Error("本次取用涉及的对白或选项后来已修改，无法直接回改或撤回。");
    next = edit.type === "line" ? setReadingLineValue(next, edit.scope, edit.before) : writeChoice(next, edit.row, edit.before);
  }
  return next;
}

export function buildSkinReadingCandidate(bundle: SkinBundle, project: CanonicalProject, target: SkinReadingTarget,
  selections: Readonly<Record<string, SkinLayerSelection>>, revision?: SkinReadingRevision, context?: SkinTransferContext) {
  const current = context?.current ?? currentSkinAppearance(project);
  const { source, aliases } = context ?? aliasSkinTransferSource(bundle, project, current);
  const baseline = revision ? restoreSkinReadingRevision(current.skin, revision) : current.skin;
  let skin = baseline;
  if (target.type === "line") {
    const line = findLine(project, target.scope);
    if (!line) throw Error("这句对白已变化，请回到试玩重新选择。");
    skin = takeLine(skin, source.skin, target, selections, speaker(line));
  } else {
    for (const row of target.objects) {
      if (!hasChoiceOption(project, row.scope)) throw Error("分支选项已变化，请回到试玩重新选择。");
      skin = takeChoice(skin, source.skin, row, selections[choiceSelectionKey(row)] ?? defaultReadingTake);
    }
  }
  const count = captureSkinReadingRevision(current.skin, skin, target).edits.length;
  if (!count) throw Error("所选设置和当前作品相同。");
  const raw = readWebPlayerAppearance(project);
  const standalone = current.skin.libraryOnly ?? (raw?.skin ? undefined : raw ? "base" : "native");
  return { ...finishSkinTransfer(bundle, { ...current, skin: standalone ? { ...skin, libraryOnly: standalone } : skin },
    aliases, [target.type === "line" ? "当前对白" : "当前分支选项"]), count };
}

export function readingTakeSummary(project: CanonicalProject, skin: WebPlayerSkin, target: SkinReadingTarget, id: string) {
  const row = skinReadingRows(target).find(row => row.id === id);
  if (!row) return "";
  const effective = target.type === "line" ? resolveWebReadingPerformanceSkin(skin, target.scope, speaker(findLine(project, target.scope))).readingObjects?.[row.target]
    : resolveWebChoiceOptionLook(skin.readingObjects?.[row.target], "scope" in row ? row.scope : undefined);
  const style = effective?.appearance?.normal, radius = style?.radius, size = style?.fontSize;
  return [WEB_READING_OBJECT_LABELS[row.target], style?.color, style?.background,
    radius === undefined ? undefined : `圆角 ${radius}`, size === undefined ? undefined : `${size} px`,
    typeof effective?.reveal === "object" ? readingSelectionFieldText(effective.reveal.effect, "effect", new Map()) : undefined,
  ].filter(Boolean).join(" · ");
}
