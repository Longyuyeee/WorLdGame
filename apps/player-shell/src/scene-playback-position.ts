import { advancePlayerCore, type PlayerCoreState } from '@world-studio/player-core';

export interface SceneCameraPosition {
  readonly elapsed: number;
  readonly recentCueId: string | null;
  readonly active: boolean;
}

export interface SceneVoicePosition {
  readonly assetId: string;
  readonly effectId?: string;
  readonly elapsed: number;
  readonly ended: boolean;
}

export interface ScenePlaybackPosition {
  readonly sceneId: string;
  readonly camera?: SceneCameraPosition;
  readonly voice?: SceneVoicePosition;
  readonly sfx?: { readonly owner:string; readonly assetId:string; readonly elapsed:number; readonly ended:boolean };
}

export interface SceneRangePreview {
  readonly sceneId: string;
  readonly startTextId: string;
  readonly endTextId: string;
  readonly position: ScenePlaybackPosition;
}

function record(value: unknown): value is Record<string,unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const key = (value: unknown) => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/u.test(value);
const ms = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 86_400_000;

export function isSavedScenePlaybackPosition(value: unknown): value is ScenePlaybackPosition {
  if (!record(value) || !key(value.sceneId) || Object.keys(value).some(field=>!['sceneId','camera','voice','sfx'].includes(field))) return false;
  const {camera, voice, sfx} = value;
  const validCamera = !Object.hasOwn(value,'camera') || record(camera) && Object.keys(camera).length === 3
    && ms(camera.elapsed) && (camera.recentCueId === null || key(camera.recentCueId))
    && typeof camera.active === 'boolean' && (!camera.active || camera.recentCueId !== null);
  const validVoice = !Object.hasOwn(value,'voice') || record(voice) && Object.keys(voice).length === 4
    && key(voice.assetId) && key(voice.effectId) && ms(voice.elapsed) && typeof voice.ended === 'boolean';
  const validSfx = !Object.hasOwn(value,'sfx') || record(sfx) && Object.keys(sfx).length === 4
    && key(sfx.assetId) && key(sfx.owner)
    && ms(sfx.elapsed) && typeof sfx.ended === 'boolean';
  return (camera !== undefined || voice !== undefined || sfx !== undefined) && validCamera && validVoice && validSfx;
}

/** Rebuild the real route prefix without starting native media or accepting a choice. */
export function seekScenePreviewStart(initial: PlayerCoreState, range: SceneRangePreview) {
  let state = initial;
  const instructions = state.artifacts?.story.scenes.find(scene=>scene.sceneId===range.sceneId)?.instructions.length ?? 0;
  for (let step=0; step<=instructions; step++) {
    const event = state.currentEvent;
    if (state.runtimeState?.cursor.sceneId !== range.sceneId) break;
    if ((event?.kind==='dialogue'||event?.kind==='narration') && event.textId===range.startTextId) return {state,blocked:false};
    if (state.status!=='presenting') break;
    const next = advancePlayerCore(state);
    if (next===state) break;
    state=next;
  }
  return {state,blocked:true};
}
