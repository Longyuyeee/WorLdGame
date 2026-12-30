import type { PlayerCoreEffectSnapshotV1, PlayerCoreSnapshotV1 } from "@world-studio/player-core";
import type { NativeAtlasSource } from "./native-atlas";
import { cameraTransform as transformCamera } from "./camera-transform";
import { readAudioClipRange, readBackgroundEffect, readSceneVoiceMarkers, readStoryMotion, type AudioClipRange, type BackgroundAppearance, type SceneVoiceMarker, type StoryMotion } from "@world-studio/story-core";
import type { PlayerBackgroundCue } from "./PlayerBackground";
import { readStageEffect,validStageEffect,stageEffectTextureIds,stageEffectRenderedTextureIds,type StageEffectCue } from "@world-studio/story-core";

export interface PlayerMediaAssetSourceV1 {
  readonly canvasSampling?: boolean | undefined;
  readonly atlas?: NativeAtlasSource | undefined;
  readonly assetId: string;
  readonly displayName: string;
  readonly mimeType: string;
  readonly url: string;
}

export interface PlayerStageImageV1 {
  readonly appearance?: BackgroundAppearance | undefined;
  readonly canvasSampling?: boolean | undefined;
  readonly atlas?: NativeAtlasSource | undefined;
  readonly assetId: string;
  readonly displayName: string;
  readonly url: string;
  readonly transition: string;
  readonly durationMilliseconds: number;
  readonly easing: "linear" | "ease-in" | "ease-out" | "ease-in-out";
}

export interface PlayerStageDefaultPolicyV1 {
  readonly defaultDurationMilliseconds: number;
  readonly defaultEasing: "linear" | "ease-in" | "ease-out" | "ease-in-out";
}

export interface PlayerUiDefaultPolicyV1 {
  readonly defaultTextboxTemplate: "adv" | "nvl" | "bubble";
}

export interface PlayerStageCharacterV1 extends PlayerStageImageV1 {
  readonly visualAssetId?: string;
  readonly motion?: StoryMotion;
  readonly motionKey?: string;
  readonly motionIdleKey?: string;
  readonly motionReactionKey?: string;
  readonly motionExitKey?: string;
  readonly exitStartDelay?: number;
  readonly idleStartDelay?: number;
  readonly entranceStartDelay?: number;
  readonly exitSyncPhase?: "entrance" | "idle" | "reaction";
  readonly exitSyncOrigin?: string;
  readonly reactionStartDelay?: number;
  readonly portraitFade?: number;
  readonly slot: string;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotation: number;
  readonly mirrored?: true;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly z: number;
}

export interface PlayerStageAudioV1 {
  readonly assetId: string;
  readonly displayName: string;
  readonly url: string;
  readonly bus: string;
  readonly gainBus?: "ui" | "sfx";
  readonly fadeInMs?: number;
  readonly loop: boolean;
  readonly volume: number;
  readonly status: "playing" | "paused";
  readonly clip?: AudioClipRange & { readonly owner: string };
  readonly sceneVoice?: { readonly effectId: string; readonly end: number; readonly markers: readonly SceneVoiceMarker[] };
}

export interface PlayerStageVideoV1 {
  readonly assetId: string;
  readonly displayName: string;
  readonly url: string;
  readonly effectId: string;
  readonly awaited: boolean;
  readonly status: "playing" | "ended";
}

export interface PlayerStagePresentationV1 {
  readonly stageEffects:readonly StageEffectCue[];
  readonly textMotion?: StoryMotion;
  readonly background: PlayerStageImageV1 | null;
  readonly backgroundCue: PlayerBackgroundCue | null;
  readonly characters: readonly PlayerStageCharacterV1[];
  readonly audio: readonly PlayerStageAudioV1[];
  readonly video: PlayerStageVideoV1 | null;
  readonly cameraTransform: string;
  readonly cameraDurationMilliseconds: number;
  readonly cameraEasing: PlayerStageImageV1["easing"];
  readonly textboxTemplate: "adv" | "nvl" | "bubble";
  readonly sceneDescription: string | null;
  readonly missingAssetIds: readonly string[];
  readonly pendingDurationMilliseconds: number;
}

function text(effect: PlayerCoreEffectSnapshotV1, key: string): string | undefined {
  const value = effect.payload[key];
  return typeof value === "string" ? value : undefined;
}

function number(effect: PlayerCoreEffectSnapshotV1, key: string, fallback: number): number {
  const value = effect.payload[key];
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function boolean(effect: PlayerCoreEffectSnapshotV1, key: string): boolean {
  return effect.payload[key] === true;
}

function action(effect: PlayerCoreEffectSnapshotV1): string {
  return text(effect, "action") ?? effect.kind.split(".").at(-1) ?? "set";
}

function duration(effect: PlayerCoreEffectSnapshotV1, fallback: number, minimum = 1): number {
  const source = text(effect, "duration") ?? text(effect, "fade");
  if (source === undefined) return fallback;
  const matched = /^(\d+(?:\.\d+)?)(ms|s)$/u.exec(source);
  if (matched === null) return fallback;
  const value = Number(matched[1]) * (matched[2] === "s" ? 1000 : 1);
  return Math.max(minimum, Math.min(10_000, value));
}

function easing(effect: PlayerCoreEffectSnapshotV1, fallback: PlayerStageImageV1["easing"]): PlayerStageImageV1["easing"] {
  const value = text(effect, "easing");
  return value === "linear" || value === "ease-in" || value === "ease-out" || value === "ease-in-out" ? value : fallback;
}

export function derivePlayerStagePresentationV1(
  snapshot: PlayerCoreSnapshotV1,
  sources: readonly PlayerMediaAssetSourceV1[] = [],
  policy: PlayerStageDefaultPolicyV1 = { defaultDurationMilliseconds: 360, defaultEasing: "linear" },
  uiPolicy: PlayerUiDefaultPolicyV1 = { defaultTextboxTemplate: "adv" },
  portraitDefaults: ReadonlyMap<string, string> = new Map(),
): PlayerStagePresentationV1 {
  const assets = new Map(sources.map((source) => [source.assetId, source]));
  const missing = new Set<string>();
  let background: PlayerStageImageV1 | null = null;
  let backgroundCue: PlayerBackgroundCue | null = null;
  const characters: PlayerStageCharacterV1[] = [];
  const audio: PlayerStageAudioV1[] = [];
  let video: PlayerStageVideoV1 | null = null;
  let cameraTransform = "translate(0%, 0%) scale(1) rotate(0deg)";
  let cameraDurationMilliseconds = 600;
  let cameraEasing: PlayerStageImageV1["easing"] = "ease-in-out";
  let textboxTemplate: PlayerStagePresentationV1["textboxTemplate"] = uiPolicy.defaultTextboxTemplate;
  let sceneDescription: string | null = null;
  let textMotion: StoryMotion | undefined;
  const stageEffects:StageEffectCue[]=[];
  let legacyTextMotion: StoryMotion | undefined;

  for (const effect of snapshot.effects.active) {
    const currentAction = action(effect);
    const description = text(effect, "description");
    if (effect.kind.startsWith("background.")) {
      backgroundCue = { key: effect.effectId, effect: readBackgroundEffect(effect.payload, { duration: policy.defaultDurationMilliseconds, easing: policy.defaultEasing }) };
      if (backgroundCue.effect.kind === "mask" && backgroundCue.effect.maskAssetId) {
        const mask = assets.get(backgroundCue.effect.maskAssetId);
        if (!mask || !mask.mimeType.startsWith("image/")) missing.add(backgroundCue.effect.maskAssetId);
        else backgroundCue = { ...backgroundCue, mask };
      }
      sceneDescription = description ?? sceneDescription;
      const assetId = text(effect, "asset");
      if (currentAction === "clear" || assetId === undefined) {
        background = null;
      } else {
        const asset = assets.get(assetId);
        if (asset === undefined || (!asset.mimeType.startsWith("image/") && !asset.mimeType.startsWith("video/"))) missing.add(assetId);
        else if (asset.mimeType.startsWith("video/")) video = { assetId, displayName: asset.displayName, url: asset.url, effectId: effect.effectId, awaited: false, status: "ended" };
        else background = { assetId, displayName: asset.displayName, url: asset.url, atlas: asset.atlas, canvasSampling: asset.canvasSampling, ...(backgroundCue.effect.appearance ? { appearance: backgroundCue.effect.appearance } : {}), transition: text(effect, "transition") ?? "none", durationMilliseconds: duration(effect, policy.defaultDurationMilliseconds), easing: easing(effect, policy.defaultEasing) };
      }
    } else if (effect.kind.startsWith("show.") && (currentAction !== "hide" || readStoryMotion("show", currentAction, effect.payload)?.kind === "fade-out")) {
      const assetId = text(effect, "asset");
      if (assetId === undefined) continue;
      const original = assets.get(assetId);
      const defaultId = portraitDefaults.get(assetId);
      const composed = defaultId ? assets.get(defaultId) : undefined;
      const asset = composed?.mimeType.startsWith("image/") ? composed : original;
      if (asset === undefined || !asset.mimeType.startsWith("image/")) missing.add(assetId);
      else characters.push({
        atlas: asset.atlas,
        canvasSampling: asset.canvasSampling,
        assetId,
        ...(asset.assetId !== assetId ? { visualAssetId: asset.assetId } : {}),
        displayName: original?.displayName ?? asset.displayName,
        url: asset.url,
        slot: text(effect, "slot") ?? effect.channel,
        x: number(effect, "x", text(effect, "position") === "left" ? 20 : text(effect, "position") === "right" ? 80 : 50),
        y: number(effect, "y", 100),
        scale: number(effect, "scale", 1),
        rotation: number(effect, "rotation", 0),
        ...(text(effect, "facing") === "mirror" ? { mirrored: true as const } : {}),
        anchorX: number(effect, "anchorX", 0.5),
        anchorY: number(effect, "anchorY", 1),
        z: number(effect, "z", 0),
        transition: text(effect, "transition") ?? "none",
        durationMilliseconds: duration(effect, policy.defaultDurationMilliseconds),
        easing: easing(effect, policy.defaultEasing),
        ...(readStoryMotion("show", currentAction, effect.payload) ? { motion: readStoryMotion("show", currentAction, effect.payload)!, motionKey: text(effect,"motionOrigin") ?? effect.effectId, motionIdleKey:text(effect,"motionIdleOrigin") ?? effect.effectId, motionReactionKey:text(effect,"motionReactionOrigin") ?? effect.effectId, motionExitKey:text(effect,"motionExitOrigin") ?? effect.effectId } : {}),
        ...(typeof effect.payload.motionReactionStartDelay === "number" ? {reactionStartDelay:effect.payload.motionReactionStartDelay}:{}),
        ...(typeof effect.payload.motionExitStartDelay === "number" ? {exitStartDelay:effect.payload.motionExitStartDelay}:{}),
        ...(typeof effect.payload.motionEnterStartDelay === "number" ? {entranceStartDelay:effect.payload.motionEnterStartDelay}:{}),
        ...(typeof effect.payload.motionIdleStartDelay === "number" ? {idleStartDelay:effect.payload.motionIdleStartDelay}:{}),
        ...(["entrance","idle","reaction"].includes(String(effect.payload.motionExitSyncPhase)) && typeof effect.payload.motionExitSyncOrigin === "string"?{exitSyncPhase:effect.payload.motionExitSyncPhase as "entrance"|"idle"|"reaction",exitSyncOrigin:effect.payload.motionExitSyncOrigin}:{}),
        ...(typeof effect.payload.portraitFade === "string" ? {portraitFade:Number(effect.payload.portraitFade.slice(0,-2))}:{})
      });
    } else if (effect.kind.startsWith("audio.") && currentAction !== "stop") {
      const assetId = text(effect, "asset");
      const clip = readAudioClipRange(effect.payload);
      if (assetId === undefined) continue;
      const asset = assets.get(assetId);
      if (asset === undefined || !asset.mimeType.startsWith("audio/")) missing.add(assetId);
      else audio.push({
        assetId,
        displayName: asset.displayName,
        url: asset.url,
        bus: text(effect, "bus") ?? effect.channel,
        loop: boolean(effect, "loop"),
        volume: Math.max(0, Math.min(1, number(effect, "volume", number(effect, "volumePermille", 1000) / 1000))),
        status: currentAction === "pause" ? "paused" : "playing",
        ...(clip ? { clip: { ...clip, owner: String(effect.payload.clipOwner ?? effect.effectId) } } : {}),
        ...(typeof effect.payload.voiceScene === "string" && typeof effect.payload.voiceEnd === "number" ? {
          sceneVoice: { effectId: effect.effectId, end: effect.payload.voiceEnd, markers: readSceneVoiceMarkers(effect.payload.voiceMarkers) ?? [] }
        } : {})
      });
    } else if(effect.kind==="camera.effect"){
      const settings=readStageEffect(effect.payload);if(validStageEffect(settings)){const texture=settings.textureAssetId?assets.get(settings.textureAssetId):undefined,textureRows=stageEffectTextureIds(settings).flatMap(id=>{const a=assets.get(id);return a?.mimeType.startsWith("image/")?[{assetId:id,url:a.url}]:[];});if(settings.enabled)for(const id of stageEffectRenderedTextureIds(settings))if(!assets.get(id)?.mimeType.startsWith("image/"))missing.add(id);stageEffects.push({key:effect.effectId,settings,...(textureRows.length?{textures:textureRows}:{}),...(texture?.mimeType.startsWith("image/")?{texture:{assetId:texture.assetId,url:texture.url}}:{})});}
    } else if (effect.kind.startsWith("camera.")) {
      cameraTransform = transformCamera({ x: number(effect, "x", 0), y: number(effect, "y", 0), zoom: number(effect, "zoom", 1), rotation: number(effect, "rotation", 0) });
      cameraDurationMilliseconds = duration(effect, 600, 0);
      cameraEasing = easing(effect, "ease-in-out");
    } else if (effect.kind.startsWith("textbox.")) {
      if (currentAction === "motion") textMotion = readStoryMotion("textbox", currentAction, effect.payload);
      else legacyTextMotion = currentAction === "reset" ? undefined : readStoryMotion("textbox", currentAction, effect.payload);
      if (currentAction === "reset") textboxTemplate = uiPolicy.defaultTextboxTemplate;
      else if (currentAction === "set") {
        const template = text(effect, "template");
        if (template === "adv" || template === "nvl" || template === "bubble") textboxTemplate = template;
      }
    }
  }

  const pending = snapshot.effects.pending;
  if (pending !== null && pending.kind.startsWith("background.")) {
    const assetId = text(pending, "asset");
    if (assetId !== undefined) {
      const asset = assets.get(assetId);
      if (asset === undefined || !asset.mimeType.startsWith("video/")) missing.add(assetId);
      else video = { assetId, displayName: asset.displayName, url: asset.url, effectId: pending.effectId, awaited: true, status: "playing" };
    }
  }

  return {
    stageEffects,
    ...(textMotion ?? legacyTextMotion ? { textMotion: (textMotion ?? legacyTextMotion)! } : {}),
    background,
    characters: characters.sort((left, right) => left.z - right.z || left.slot.localeCompare(right.slot)),
    audio,
    video,
    cameraTransform,
    backgroundCue,
    cameraDurationMilliseconds,
    cameraEasing,
    textboxTemplate,
    sceneDescription,
    missingAssetIds: [...missing].sort(),
    pendingDurationMilliseconds: snapshot.effects.pending === null ? 0 : duration(snapshot.effects.pending, policy.defaultDurationMilliseconds)
  };
}
