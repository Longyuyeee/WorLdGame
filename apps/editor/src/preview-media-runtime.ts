import { BACKGROUND_MOTION_PARAMETERS, BACKGROUND_APPEARANCE_PARAMETERS, backgroundEffectError, readBackgroundEffect, type BackgroundEffect, type StoryStatement } from "@world-studio/story-core";
import type { NativeAtlasSource } from "@world-studio/player-shell/native-atlas";
import {readStageEffect,stageEffectError,stageEffectRenderedTextureIds,type StageEffectCue} from "@world-studio/story-core";
import type { AssetIndex, AssetIndexEntry, BlobDigest } from "@world-studio/project-persistence";
import {
  CAMERA_GEOMETRY_PARAMETERS,
  DIRECTIVE_PARAMETERS,
  MAX_CAMERA_OFFSET,
  MAX_CAMERA_ROTATION,
  MAX_CAMERA_ZOOM,
  MIN_CAMERA_OFFSET,
  MIN_CAMERA_ROTATION,
  MIN_CAMERA_ZOOM,
  MAX_STAGE_Z,
  MAX_STAGE_ANCHOR,
  MAX_STAGE_PERCENT,
  MAX_STAGE_ROTATION,
  MAX_STAGE_SCALE,
  MIN_STAGE_Z,
  MIN_STAGE_ANCHOR,
  MIN_STAGE_PERCENT,
  MIN_STAGE_ROTATION,
  MIN_STAGE_SCALE,
  SAFE_STAGE_SLOT,
  STAGE_MOVE_GEOMETRY_PARAMETERS,
  STAGE_BEZIER_PARAMETERS,
  isStageEasing,
  isStageMotionCurve,
  isStageTransition,
  isDialogueTemplate,
  type DialogueTemplate,
  type StageEasing,
  type StageMotionCurve,
  type StageTransition,
  directiveActionParameters,
  directiveActionRequiresAsset,
  inspectDirectiveArguments,
  resolveDirectiveAction
} from "@world-studio/story-language";

export interface PreviewVisualLayerPlan {
  readonly backgroundEffect?: BackgroundEffect;
  readonly atlas?: NativeAtlasSource | undefined;
  readonly statementId: string;
  readonly assetId: string;
  readonly transition?: StageTransition;
  readonly duration?: string;
  readonly easing?: StageEasing;
  readonly expression?: string;
  readonly position?: string;
  readonly slot?: string;
  readonly z?: number;
  readonly x?: number;
  readonly y?: number;
  readonly scale?: number;
  readonly rotation?: number;
  readonly mirrored?: boolean;
  readonly anchorX?: number;
  readonly anchorY?: number;
  readonly curve?: StageMotionCurve;
  readonly control1X?: number;
  readonly control1Y?: number;
  readonly control2X?: number;
  readonly control2Y?: number;
  readonly movementFrom?: PreviewCharacterGeometry;
  readonly entering?: boolean;
  readonly exiting?: boolean;
}

export interface PreviewAudioLayerPlan {
  readonly statementId: string;
  readonly assetId: string;
  readonly bus: "voice" | "bgm" | "sfx" | "ambient";
  readonly loop: boolean;
  readonly volume: number;
  readonly fade?: string;
  readonly playback: "playing" | "paused";
}

export interface PreviewStagePlan {
  readonly stageEffects?:readonly StageEffectCue[];
  readonly key: string;
  readonly resourceKey: string;
  readonly background?: PreviewVisualLayerPlan;
  readonly previousBackground?: PreviewVisualLayerPlan;
  readonly characters: readonly PreviewVisualLayerPlan[];
  readonly camera?: PreviewCameraPlan;
  readonly audio: readonly PreviewAudioLayerPlan[];
  readonly dialogueTemplate: DialogueTemplate;
  readonly diagnostics: readonly string[];
}

export interface PreviewCharacterGeometry {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotation: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

export interface PreviewCameraGeometry {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
  readonly rotation: number;
}

export interface PreviewCameraPlan extends PreviewCameraGeometry {
  readonly statementId: string;
  readonly duration?: string;
  readonly easing?: StageEasing;
  readonly movementFrom?: PreviewCameraGeometry;
}

export interface LoadedPreviewMedia {
  readonly stageEffects?:readonly StageEffectCue[];
  readonly planKey: string;
  readonly background?: PreviewVisualLayerPlan & { readonly url: string };
  readonly previousBackground?: PreviewVisualLayerPlan & { readonly url: string };
  readonly backgroundMask?: { readonly assetId: string; readonly url: string };
  readonly characters: readonly (PreviewVisualLayerPlan & { readonly url: string })[];
  readonly camera?: PreviewCameraPlan;
  readonly audio: readonly (PreviewAudioLayerPlan & { readonly url: string })[];
  readonly errors: readonly string[];
  readonly objectUrls: readonly string[];
}

export interface PreviewAssetReader {
  read(digest: BlobDigest): Promise<Uint8Array | null>;
}

export interface PreviewUrlFactory {
  create(bytes: Uint8Array, mimeType: string): string;
  revoke(url: string): void;
}

const AUDIO_BUSES = new Set(["voice", "bgm", "sfx", "ambient"]);

function optional(parameters: Readonly<Record<string, string>>, key: string): string | undefined {
  const value = parameters[key];
  return value === undefined || value.length === 0 ? undefined : value;
}

interface MutableStageState {
  stageEffects?:Map<number,StageEffectCue>;
  background?: PreviewVisualLayerPlan;
  previousBackground?: PreviewVisualLayerPlan;
  readonly characters: Map<string, PreviewVisualLayerPlan>;
  camera?: PreviewCameraPlan;
  readonly exitingCharacters: Map<string, PreviewVisualLayerPlan>;
  readonly audio: Map<PreviewAudioLayerPlan["bus"], PreviewAudioLayerPlan>;
  dialogueTemplate: DialogueTemplate;
  readonly defaultDialogueTemplate: DialogueTemplate;
  readonly diagnostics: string[];
}

function addDiagnostic(state: MutableStageState, message: string): void {
  if (state.diagnostics.length < 100) state.diagnostics.push(message);
  else if (state.diagnostics.length === 100) state.diagnostics.push("Additional Preview diagnostics were capped at 100");
}

function optionalBoundedNumber(
  parameters: Readonly<Record<string, string>>,
  key: string,
  minimum: number,
  maximum: number
): number | undefined | "invalid" {
  const source = optional(parameters, key);
  if (source === undefined) return undefined;
  if (!/^-?\d+(?:\.\d+)?$/.test(source)) return "invalid";
  const value = Number(source);
  return value >= minimum && value <= maximum ? value : "invalid";
}

function applyDirection(statement: StoryStatement, state: MutableStageState): boolean {
    if (statement.kind !== "direction") return false;
    const inspected = inspectDirectiveArguments(statement.summary);
    if (statement.command === "camera" && inspected.parameters.sceneAt !== undefined) return false;
    if (inspected.positional.length > 0) {
      addDiagnostic(state, `${statement.id}: legacy positional direction is not executed`);
      return true;
    }
    if (inspected.duplicateKeys.length > 0) {
      addDiagnostic(state, `${statement.id}: duplicate parameters are not executed`);
      return true;
    }
    const action = resolveDirectiveAction(statement.command, inspected.parameters.action);
    if (action === undefined) {
      addDiagnostic(state, `${statement.id}: action is invalid for @${statement.command}`);
      return true;
    }
    const standardParameters = new Set(DIRECTIVE_PARAMETERS[statement.command]);
    const actionParameters = new Set(directiveActionParameters(statement.command, action));
    const invalidActionParameters = Object.keys(inspected.parameters)
      .filter((key) => standardParameters.has(key) && !actionParameters.has(key));
    if (invalidActionParameters.length > 0) {
      addDiagnostic(state, `${statement.id}: action=${action} does not accept ${invalidActionParameters.join(", ")}`);
      return true;
    }
    const transition = optional(inspected.parameters, "transition");
    if (statement.command === "background" && backgroundEffectError(inspected.parameters)) { addDiagnostic(state, `${statement.id}: ${backgroundEffectError(inspected.parameters)}`); return true; }
    if (statement.command !== "background" && transition !== undefined && !isStageTransition(transition)) {
      addDiagnostic(state, `${statement.id}: transition must be fade, dissolve, or slide`);
      return true;
    }
    const assetId = inspected.parameters.asset;
    if (directiveActionRequiresAsset(statement.command, action) && assetId === undefined) {
      addDiagnostic(state, `${statement.id}: asset is required for action=${action}`);
      return true;
    }
    if (statement.command === "background") {
      const backgroundEffect = ["easing", "transitionDirection", "transitionColor", "transitionDistance", "transitionAsset", "transitionMaskSoftness", "transitionMaskInvert", ...Object.values(BACKGROUND_APPEARANCE_PARAMETERS), ...BACKGROUND_MOTION_PARAMETERS].some(key => inspected.parameters[key] !== undefined) || transition === "wipe" || transition === "iris" || transition === "mask" ? readBackgroundEffect(inspected.parameters, { duration: 360, easing: "linear" }) : undefined;
      if (action === "clear") {
        if (transition !== undefined && state.background !== undefined) {
          const { backgroundEffect: _oldEffect, transition: _oldTransition, duration: _oldDuration, easing: _oldEasing, ...prior } = state.background;
          state.previousBackground = {
            ...prior,
            statementId: statement.id,
            ...(isStageTransition(transition) ? { transition } : {}),
            ...(backgroundEffect ? { backgroundEffect } : {}),
            ...(optional(inspected.parameters, "duration") === undefined ? {} : { duration: inspected.parameters.duration })
          };
        } else delete state.previousBackground;
        delete state.background;
        return true;
      }
      if (transition !== undefined && state.background !== undefined) state.previousBackground = state.background;
      else delete state.previousBackground;
      state.background = {
        statementId: statement.id,
        assetId: assetId!,
        ...(transition !== undefined && isStageTransition(transition) ? { transition } : {}),
        ...(backgroundEffect ? { backgroundEffect } : {}),
        ...(optional(inspected.parameters, "duration") === undefined ? {} : { duration: inspected.parameters.duration })
      };
    } else if (statement.command === "show") {
      const transition = isStageTransition(inspected.parameters.transition ?? "") ? inspected.parameters.transition as StageTransition : undefined;
      const facing = inspected.parameters.facing;
      if (facing !== undefined && (action === "hide" || (facing !== "original" && facing !== "mirror"))) {
        addDiagnostic(state, `${statement.id}: invalid portrait orientation`);
        return true;
      }
      const slot = inspected.parameters.slot ?? "primary";
      if (!SAFE_STAGE_SLOT.test(slot)) {
        addDiagnostic(state, `${statement.id}: slot must be a stable identifier`);
        return true;
      }
      if (action === "hide") {
        const current = state.characters.get(slot);
        if (current === undefined) {
          addDiagnostic(state, `${statement.id}: hide requires an active ${slot} slot`);
          return true;
        }
        state.characters.delete(slot);
        state.exitingCharacters.set(slot, {
          ...current,
          statementId: statement.id,
          exiting: true,
          transition: transition ?? "fade",
          ...(optional(inspected.parameters, "duration") === undefined ? {} : { duration: inspected.parameters.duration })
        });
        return true;
      }
      const current = state.characters.get(slot);
      if (action === "move" && current === undefined) {
        addDiagnostic(state, `${statement.id}: move requires an active ${slot} slot`);
        return true;
      }
      if (action === "move" && !STAGE_MOVE_GEOMETRY_PARAMETERS.some((key) => inspected.parameters[key] !== undefined)) {
        addDiagnostic(state, `${statement.id}: move requires at least one Stage geometry parameter`);
        return true;
      }
      const easing = optional(inspected.parameters, "easing");
      if (action === "move" && easing !== undefined && !isStageEasing(easing)) {
        addDiagnostic(state, `${statement.id}: easing must be linear, ease-in, ease-out, or ease-in-out`);
        return true;
      }
      const curve = optional(inspected.parameters, "curve");
      const presentControls = STAGE_BEZIER_PARAMETERS.filter((key) => inspected.parameters[key] !== undefined);
      if (action === "move" && curve === undefined && presentControls.length > 0) {
        addDiagnostic(state, `${statement.id}: Bezier control points require curve=bezier`);
        return true;
      }
      if (action === "move" && curve !== undefined && !isStageMotionCurve(curve)) {
        addDiagnostic(state, `${statement.id}: curve must be bezier`);
        return true;
      }
      const zSource = inspected.parameters.z;
      const z = zSource === undefined ? (action === "move" ? current?.z ?? 0 : 0) : Number(zSource);
      if (!Number.isInteger(z) || z < MIN_STAGE_Z || z > MAX_STAGE_Z) {
        addDiagnostic(state, `${statement.id}: z must be an integer from ${MIN_STAGE_Z} to ${MAX_STAGE_Z}`);
        return true;
      }
      const geometry = {
        x: optionalBoundedNumber(inspected.parameters, "x", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT),
        y: optionalBoundedNumber(inspected.parameters, "y", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT),
        scale: optionalBoundedNumber(inspected.parameters, "scale", MIN_STAGE_SCALE, MAX_STAGE_SCALE),
        rotation: optionalBoundedNumber(inspected.parameters, "rotation", MIN_STAGE_ROTATION, MAX_STAGE_ROTATION),
        anchorX: optionalBoundedNumber(inspected.parameters, "anchorX", MIN_STAGE_ANCHOR, MAX_STAGE_ANCHOR),
        anchorY: optionalBoundedNumber(inspected.parameters, "anchorY", MIN_STAGE_ANCHOR, MAX_STAGE_ANCHOR)
      } as const;
      const invalidGeometry = Object.entries(geometry).find(([, value]) => value === "invalid");
      if (invalidGeometry !== undefined) {
        addDiagnostic(state, `${statement.id}: ${invalidGeometry[0]} is outside the frozen Stage geometry range`);
        return true;
      }
      const bezier = {
        control1X: optionalBoundedNumber(inspected.parameters, "control1X", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT),
        control1Y: optionalBoundedNumber(inspected.parameters, "control1Y", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT),
        control2X: optionalBoundedNumber(inspected.parameters, "control2X", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT),
        control2Y: optionalBoundedNumber(inspected.parameters, "control2Y", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT)
      } as const;
      if (action === "move" && curve === "bezier") {
        const invalidControl = Object.entries(bezier).find(([, value]) => value === undefined || value === "invalid");
        if (geometry.x === undefined || geometry.y === undefined || invalidControl !== undefined) {
          addDiagnostic(state, `${statement.id}: curve=bezier requires bounded x, y, and four control point coordinates`);
          return true;
        }
      }
      if (action === "move") {
        state.characters.set(slot, {
          ...current!,
          statementId: statement.id,
          z,
          movementFrom: resolvePreviewCharacterGeometry(current!),
          ...(facing !== undefined ? { mirrored: facing === "mirror" } : {}),
          transition: transition ?? "slide",
          ...(easing === undefined ? {} : { easing: easing as StageEasing }),
          ...(optional(inspected.parameters, "duration") === undefined ? {} : { duration: inspected.parameters.duration }),
          ...(optional(inspected.parameters, "position") === undefined ? {} : { position: inspected.parameters.position }),
          ...(typeof geometry.x === "number" ? { x: geometry.x } : {}),
          ...(typeof geometry.y === "number" ? { y: geometry.y } : {}),
          ...(typeof geometry.scale === "number" ? { scale: geometry.scale } : {}),
          ...(typeof geometry.rotation === "number" ? { rotation: geometry.rotation } : {}),
          ...(typeof geometry.anchorX === "number" ? { anchorX: geometry.anchorX } : {}),
          ...(typeof geometry.anchorY === "number" ? { anchorY: geometry.anchorY } : {}),
          ...(curve === "bezier" ? {
            curve: curve as StageMotionCurve,
            control1X: bezier.control1X as number, control1Y: bezier.control1Y as number,
            control2X: bezier.control2X as number, control2Y: bezier.control2Y as number
          } : {})
        });
        return true;
      }
      state.characters.set(slot, {
        statementId: statement.id,
        assetId: assetId!,
        slot,
        z,
        ...(transition === undefined ? {} : { entering: true }),
        ...(facing === "mirror" ? { mirrored: true } : {}),
        ...(typeof geometry.x === "number" ? { x: geometry.x } : {}),
        ...(typeof geometry.y === "number" ? { y: geometry.y } : {}),
        ...(typeof geometry.scale === "number" ? { scale: geometry.scale } : {}),
        ...(typeof geometry.rotation === "number" ? { rotation: geometry.rotation } : {}),
        ...(typeof geometry.anchorX === "number" ? { anchorX: geometry.anchorX } : {}),
        ...(typeof geometry.anchorY === "number" ? { anchorY: geometry.anchorY } : {}),
        ...(transition === undefined ? {} : { transition }),
        ...(optional(inspected.parameters, "duration") === undefined ? {} : { duration: inspected.parameters.duration }),
        ...(optional(inspected.parameters, "expression") === undefined ? {} : { expression: inspected.parameters.expression }),
        ...(optional(inspected.parameters, "position") === undefined ? {} : { position: inspected.parameters.position })
      });
    } else if (statement.command === "camera") {
      if(action==="effect"){const error=stageEffectError(inspected.parameters);if(error){addDiagnostic(state,`${statement.id}: ${error}`);return true;}const settings=readStageEffect(inspected.parameters);state.stageEffects??=new Map();state.stageEffects.set(settings.layer,{key:statement.id,settings});return true;}
      const easing = optional(inspected.parameters, "easing");
      if (easing !== undefined && !isStageEasing(easing)) {
        addDiagnostic(state, `${statement.id}: camera easing is invalid`);
        return true;
      }
      const current = resolvePreviewCameraGeometry(state.camera);
      const target = action === "reset" ? { x: 0, y: 0, zoom: 1, rotation: 0 } : {
        x: optionalBoundedNumber(inspected.parameters, "x", MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET),
        y: optionalBoundedNumber(inspected.parameters, "y", MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET),
        zoom: optionalBoundedNumber(inspected.parameters, "zoom", MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM),
        rotation: optionalBoundedNumber(inspected.parameters, "rotation", MIN_CAMERA_ROTATION, MAX_CAMERA_ROTATION)
      };
      if (action === "move" && !CAMERA_GEOMETRY_PARAMETERS.some((key) => inspected.parameters[key] !== undefined)) {
        addDiagnostic(state, `${statement.id}: camera move requires at least one geometry parameter`);
        return true;
      }
      if (Object.values(target).some((value) => value === "invalid")) {
        addDiagnostic(state, `${statement.id}: camera geometry is outside the frozen range`);
        return true;
      }
      state.camera = {
        statementId: statement.id,
        x: typeof target.x === "number" ? target.x : current.x,
        y: typeof target.y === "number" ? target.y : current.y,
        zoom: typeof target.zoom === "number" ? target.zoom : current.zoom,
        rotation: typeof target.rotation === "number" ? target.rotation : current.rotation,
        movementFrom: current,
        ...(easing === undefined ? {} : { easing: easing as StageEasing }),
        ...(optional(inspected.parameters, "duration") === undefined ? {} : { duration: inspected.parameters.duration })
      };
    } else if (statement.command === "textbox") {
      if (action === "motion") return true; // Formal Player preview renders the portable text cue; layout is unchanged.
      if (action === "reset") {
        state.dialogueTemplate = state.defaultDialogueTemplate;
        return true;
      }
      const template = inspected.parameters.template;
      if (action !== "set" || template === undefined || !isDialogueTemplate(template)) {
        addDiagnostic(state, `${statement.id}: textbox set requires adv, nvl, or bubble`);
        return true;
      }
      state.dialogueTemplate = template;
    } else {
      // Scoped recordings belong to the formal player's script cursor. A
      // static stage snapshot must not replace or carry its ordinary voice.
      if (inspected.parameters.voiceFrom !== undefined) return false;
      const bus = inspected.parameters.bus;
      if (bus === undefined || !AUDIO_BUSES.has(bus)) {
        addDiagnostic(state, `${statement.id}: a valid audio bus is required`);
        return true;
      }
      if (action === "stop") {
        state.audio.delete(bus as PreviewAudioLayerPlan["bus"]);
        return true;
      }
      if (action === "pause" || action === "resume") {
        const current = state.audio.get(bus as PreviewAudioLayerPlan["bus"]);
        if (current === undefined) {
          addDiagnostic(state, `${statement.id}: ${action} requires an active ${bus} layer`);
          return true;
        }
        state.audio.set(bus as PreviewAudioLayerPlan["bus"], {
          ...current,
          playback: action === "pause" ? "paused" : "playing"
        });
        return true;
      }
      const volumeSource = inspected.parameters.volume;
      const volume = volumeSource === undefined ? 1 : Number(volumeSource);
      if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
        addDiagnostic(state, `${statement.id}: volume must be between 0 and 1`);
        return true;
      }
      state.audio.set(bus as PreviewAudioLayerPlan["bus"], {
        statementId: statement.id,
        assetId: assetId!,
        bus: bus as PreviewAudioLayerPlan["bus"],
        loop: inspected.parameters.loop === "true",
        volume,
        playback: "playing",
        ...(optional(inspected.parameters, "fade") === undefined ? {} : { fade: inspected.parameters.fade })
      });
    }
    return true;
}

function settleCharacterTransitions(state: MutableStageState): boolean {
  let changed = false;
  for (const [slot, layer] of state.characters) {
    if (layer.entering !== true && layer.movementFrom === undefined) continue;
    const {
      entering: _entering, movementFrom: _movementFrom, curve: _curve,
      control1X: _control1X, control1Y: _control1Y, control2X: _control2X, control2Y: _control2Y,
      ...settled
    } = layer;
    state.characters.set(slot, settled);
    changed = true;
  }
  return changed;
}

function settleCameraTransition(state: MutableStageState): boolean {
  if (state.camera?.movementFrom === undefined) return false;
  const { movementFrom: _movementFrom, ...settled } = state.camera;
  state.camera = settled;
  return true;
}

function settleBackgroundTransition(state: MutableStageState): boolean {
  if (state.previousBackground === undefined) return false;
  delete state.previousBackground;
  return true;
}

function snapshotStageState(state: MutableStageState): PreviewStagePlan {
  const characters = [...state.characters.values(), ...state.exitingCharacters.values()].sort((left, right) =>
    (left.z ?? 0) - (right.z ?? 0) || (left.slot ?? "").localeCompare(right.slot ?? "")
  );
  const audioLayers = [...state.audio.values()].sort((left, right) => left.bus.localeCompare(right.bus));
  const identity = {
    stageEffects:[...(state.stageEffects?.values()??[])],
    background: state.background ?? null,
    previousBackground: state.previousBackground ?? null,
    characters,
    camera: state.camera ?? null,
    audio: audioLayers,
    dialogueTemplate: state.dialogueTemplate,
    diagnostics: state.diagnostics
  };
  const resourceIdentity = {
    stageEffects:[...(state.stageEffects?.values()??[])],
    background: state.background ?? null,
    previousBackground: state.previousBackground ?? null,
    characters,
    camera: state.camera ?? null,
    audio: audioLayers.map(({ playback: _playback, ...layer }) => layer),
    diagnostics: state.diagnostics
  };
  return {
    key: JSON.stringify(identity),
    ...(state.stageEffects?{stageEffects:[...state.stageEffects.values()]}:{}),
    resourceKey: JSON.stringify(resourceIdentity),
    ...(state.background === undefined ? {} : { background: state.background }),
    ...(state.previousBackground === undefined ? {} : { previousBackground: state.previousBackground }),
    characters,
    ...(state.camera === undefined ? {} : { camera: state.camera }),
    audio: audioLayers,
    dialogueTemplate: state.dialogueTemplate,
    diagnostics: [...state.diagnostics]
  };
}

export function resolvePreviewCharacterGeometry(layer: PreviewVisualLayerPlan): PreviewCharacterGeometry {
  const defaultX = layer.position === "left" ? 20 : layer.position === "right" ? 80 : 50;
  return {
    x: layer.x ?? defaultX,
    y: layer.y ?? 100,
    scale: layer.scale ?? 1,
    rotation: layer.rotation ?? 0,
    anchorX: layer.anchorX ?? 0.5,
    anchorY: layer.anchorY ?? 1
  };
}

export function resolvePreviewCameraGeometry(layer: PreviewCameraPlan | undefined): PreviewCameraGeometry {
  return { x: layer?.x ?? 0, y: layer?.y ?? 0, zoom: layer?.zoom ?? 1, rotation: layer?.rotation ?? 0 };
}

export function compilePreviewStageTimeline(
  statements: readonly StoryStatement[],
  defaultDialogueTemplate: DialogueTemplate = "adv"
): readonly PreviewStagePlan[] {
  const state: MutableStageState = { characters: new Map(), exitingCharacters: new Map(), audio: new Map(), dialogueTemplate: defaultDialogueTemplate, defaultDialogueTemplate, diagnostics: [] };
  const timeline: PreviewStagePlan[] = [];
  let previous: PreviewStagePlan | undefined;
  for (const statement of statements) {
    const settledCharacterTransition = settleCharacterTransitions(state);
    const settledCamera = settleCameraTransition(state);
    const settledBackground = settleBackgroundTransition(state);
    const clearedExit = state.exitingCharacters.size > 0;
    state.exitingCharacters.clear();
    const changed = applyDirection(statement, state);
    if (!changed && !settledCharacterTransition && !settledCamera && !settledBackground && !clearedExit && previous !== undefined) {
      timeline.push(previous);
      continue;
    }
    const candidate = snapshotStageState(state);
    const plan = previous?.key === candidate.key ? previous : candidate;
    timeline.push(plan);
    previous = plan;
  }
  return timeline;
}

export function derivePreviewStagePlan(
  statements: readonly StoryStatement[],
  inclusiveIndex: number,
  defaultDialogueTemplate: DialogueTemplate = "adv"
): PreviewStagePlan {
  if (statements.length === 0) return snapshotStageState({ characters: new Map(), exitingCharacters: new Map(), audio: new Map(), dialogueTemplate: defaultDialogueTemplate, defaultDialogueTemplate, diagnostics: [] });
  const index = Math.min(Math.max(inclusiveIndex, 0), statements.length - 1);
  return compilePreviewStageTimeline(statements, defaultDialogueTemplate)[index] ?? snapshotStageState({ characters: new Map(), exitingCharacters: new Map(), audio: new Map(), dialogueTemplate: defaultDialogueTemplate, defaultDialogueTemplate, diagnostics: [] });
}

function compatible(entry: AssetIndexEntry, role: "background" | "character" | "audio"): boolean {
  if (role === "background") return entry.kind === "background" || entry.kind === "cg";
  return entry.kind === role;
}

function abortError(): DOMException {
  return new DOMException("Preview media transition was cancelled", "AbortError");
}

export async function loadPreviewMedia(
  plan: PreviewStagePlan,
  index: AssetIndex,
  reader: PreviewAssetReader,
  urls: PreviewUrlFactory,
  signal: AbortSignal
): Promise<LoadedPreviewMedia> {
  const createdUrls: string[] = [];
  const loadedUrls = new Map<string, string>();
  const errors = [...plan.diagnostics];
  const load = async (
    layer: { readonly assetId: string; readonly statementId: string },
    role: "background" | "character" | "audio" | "mask" | "texture"
  ): Promise<string | undefined> => {
    if (signal.aborted) throw abortError();
    const entry = index.assets.find((candidate) => candidate.assetId === layer.assetId);
    if (entry === undefined) {
      errors.push(`${layer.statementId}: Asset Index is missing ${layer.assetId}`);
      return undefined;
    }
    if (role === "mask" || role === "texture" ? !entry.source.mimeType.startsWith("image/") : !compatible(entry, role)) {
      errors.push(`${layer.statementId}: ${entry.kind} is incompatible with ${role}`);
      return undefined;
    }
    const existingUrl = loadedUrls.get(entry.assetId);
    if (existingUrl !== undefined) return existingUrl;
    const bytes = await reader.read(entry.source.digest);
    if (signal.aborted) throw abortError();
    if (bytes === null) {
      errors.push(`${layer.statementId}: verified Blob is missing for ${layer.assetId}`);
      return undefined;
    }
    const url = urls.create(bytes, entry.source.mimeType);
    createdUrls.push(url);
    loadedUrls.set(entry.assetId, url);
    return url;
  };

  try {
    const backgroundUrl = plan.background === undefined ? undefined : await load(plan.background, "background");
    const previousBackgroundUrl = plan.previousBackground === undefined ? undefined : await load(plan.previousBackground, "background");
    const maskLayer = plan.background?.backgroundEffect?.kind === "mask" ? plan.background : !plan.background && plan.previousBackground?.backgroundEffect?.kind === "mask" ? plan.previousBackground : undefined;
    const maskAssetId = maskLayer?.backgroundEffect?.maskAssetId;
    const maskUrl = maskAssetId && maskLayer ? await load({ assetId: maskAssetId, statementId: maskLayer.statementId }, "mask") : undefined;
    const characters: Array<PreviewVisualLayerPlan & { readonly url: string }> = [];
    for (const layer of plan.characters) {
      const url = await load(layer, "character");
      if (url !== undefined) characters.push({ ...layer, url });
    }
    const audio: Array<PreviewAudioLayerPlan & { readonly url: string }> = [];
    for (const layer of plan.audio) {
      const url = await load(layer, "audio");
      if (url !== undefined) audio.push({ ...layer, url });
    }
    const stageEffects: StageEffectCue[] = [];
    for (const cue of plan.stageEffects ?? []) {
      const textures=[];if(cue.settings.enabled)for(const assetId of stageEffectRenderedTextureIds(cue.settings)){const url=await load({assetId,statementId:cue.key},"texture");if(url)textures.push({assetId,url});}const texture=textures.find(t=>t.assetId===cue.settings.textureAssetId);
      stageEffects.push({...cue,...(textures.length?{textures}:{}),...(texture?{texture}:{})});
    }
    if (signal.aborted) throw abortError();
    return {
      planKey: plan.resourceKey,
      ...(plan.stageEffects?{stageEffects}:{}),
      ...(plan.background === undefined || backgroundUrl === undefined ? {} : { background: { ...plan.background, url: backgroundUrl } }),
      ...(plan.previousBackground === undefined || previousBackgroundUrl === undefined ? {} : { previousBackground: { ...plan.previousBackground, url: previousBackgroundUrl } }),
      ...(maskAssetId && maskUrl ? { backgroundMask: { assetId: maskAssetId, url: maskUrl } } : {}),
      characters,
      ...(plan.camera === undefined ? {} : { camera: plan.camera }),
      audio,
      errors,
      objectUrls: createdUrls
    };
  } catch (error) {
    for (const url of createdUrls) urls.revoke(url);
    throw error;
  }
}

export function releasePreviewMedia(media: LoadedPreviewMedia, urls: PreviewUrlFactory): void {
  for (const url of new Set(media.objectUrls)) urls.revoke(url);
}

export function browserPreviewUrlFactory(): PreviewUrlFactory {
  return {
    create: (bytes, mimeType) => URL.createObjectURL(new Blob([bytes.slice().buffer], { type: mimeType })),
    revoke: (url) => URL.revokeObjectURL(url)
  };
}
