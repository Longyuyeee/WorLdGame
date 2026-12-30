import { itemFeedbackCueAssets, type ItemFeedbackStage } from "@world-studio/project-domain";
import { readAudioClipRange } from "@world-studio/story-core";
import type { PlayerCoreEffectSnapshotV1 } from "@world-studio/player-core";
import type { RuntimeStateV1 } from "@world-studio/runtime";
import { overlayVisualCue } from "./conditional-stage-presentation";
import type { ReplyPerformance } from "./ItemResultFeedback";
import type { PlayerMediaAssetSourceV1, PlayerStageAudioV1 } from "./player-presentation-adapter";

export function itemResultFadeGain(track: PlayerStageAudioV1, element: HTMLAudioElement) {
  if (!track.fadeInMs) return 1;
  return Math.min(1, Math.max(0, (element.currentTime * 1000 - (track.clip?.from ?? 0)) / track.fadeInMs));
}

export function itemFeedbackStagePresentation(
  base: readonly PlayerCoreEffectSnapshotV1[],
  runtime: RuntimeStateV1 | null,
  due: { id: number; stage: ItemFeedbackStage; elapsed: number; beforeSpeech?: boolean; reply?: ReplyPerformance | undefined } | undefined,
  sources: readonly PlayerMediaAssetSourceV1[],
) {
  const sounds: PlayerStageAudioV1[] = [];
  if (!due || !runtime) return { active: base, sounds };
  const channels = new Map(base.map((effect) => [effect.channel, effect]));
  const assets = new Map(sources.map((asset) => [asset.assetId, asset]));
  let scratch = runtime;
  const cues = due.stage.cues.map((cue, index) => ({ cue, index })).sort((a, b) => a.cue.at - b.cue.at);
  for (const { cue, index } of cues) {
    if (cue.at > due.elapsed) break;
    if (cue.command !== "audio" && (cue.onReply || cue.untilSpeech && !due.beforeSpeech)) continue;
    if (itemFeedbackCueAssets(cue).some(({ id, type }) => !assets.get(id)?.mimeType.startsWith(type + "/"))) continue;
    const identity = `item_feedback_${due.id}_${index}`;
    if (cue.command === "audio") {
      const p = cue.parameters;
      const { assetId, displayName, url } = assets.get(p.asset!)!;
      const clip = readAudioClipRange(p);
      const fadeInMs = p.fade ? Math.min(30000, parseFloat(p.fade) * (p.fade.endsWith("ms") ? 1 : 1000)) : 0;
      sounds.push({
        assetId, displayName, url, bus: identity, gainBus: p.bus === "ui" ? "ui" : "sfx",
        loop: false, volume: Number(p.volume ?? Number(p.volumePermille ?? 1000) / 1000), status: "playing",
        ...(fadeInMs ? { fadeInMs } : {}),
        ...(clip ? { clip: { ...clip, owner: identity } } : {}),
      });
    } else {
      scratch = overlayVisualCue(channels, scratch, cue, identity) ?? scratch;
    }
  }
  if (due.reply) {
    const reply = due.reply;
    const poses = cues.flatMap(({cue,index}) =>
      cue.command !== "audio" && cue.onReply?.line === reply.line ? [{cue,index}] : []);
    const atPhase = (when: "line" | "speaking" | "waiting") =>
      poses.filter(({cue}) => cue.onReply?.when === when);
    const accents = (reply.phraseCues ?? []).flatMap(id => poses.filter(({cue}) => cue.id === id));
    // Apply word cues in reading order. A dedicated resting pose wins once the line is complete.
    for (const {cue, index} of [...atPhase("line"), ...(reply.speaking ? atPhase("speaking") : []),
      ...accents, ...(reply.speaking ? [] : atPhase("waiting"))]) {
      if (itemFeedbackCueAssets(cue).some(({id}) => !assets.get(id)?.mimeType.startsWith("image/"))) continue;
      scratch = overlayVisualCue(channels, scratch, cue, `item_reply_${due.id}_${index}`) ?? scratch;
    }
  }
  return { active: [...channels.values()], sounds };
}
