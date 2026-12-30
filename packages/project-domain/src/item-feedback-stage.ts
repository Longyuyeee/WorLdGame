import { readAudioClipRange } from "@world-studio/story-core";
import type { CanonicalProject, JsonObject } from "./types";
import { isWebReadingEventStage, readingEventCueReferences, type WebReadingEventStageCue } from "./web-reading-event-stage";

export type ReplyPoseTiming = { readonly line: number; readonly when: "line" | "speaking" | "waiting" }
  | { readonly line: number; readonly when: "phrase"; readonly phrase: string };
export type ItemFeedbackStageCue =
  | (WebReadingEventStageCue & { readonly untilSpeech?: true; readonly onReply?: ReplyPoseTiming })
  | { readonly id: string; readonly command: "audio"; readonly at: number; readonly parameters: Readonly<Record<string, string>> };
export interface ItemFeedbackStage extends JsonObject {
  readonly name: string;
  readonly cues: readonly ItemFeedbackStageCue[];
  readonly endOnDismiss?: true;
}
const stable = /^[a-z][a-z0-9_.-]{0,127}$/iu;
const time = /^(?:\d+(?:\.\d+)?)(?:ms|s)$/u;

export function isItemFeedbackStageCue(value: unknown): value is ItemFeedbackStageCue {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as ItemFeedbackStageCue;
  if (typeof row.id !== "string" || !stable.test(row.id)) return false;
  // Use the same detached visual cue contract as conditional stage performances.
  const { untilSpeech, onReply, ...visualCue } = row as WebReadingEventStageCue & { untilSpeech?: unknown; onReply?: ReplyPoseTiming };
  if (onReply !== undefined && (!onReply || typeof onReply !== "object" ||
    (onReply.when === "phrase" ? Object.keys(onReply).length !== 3 || typeof onReply.phrase !== "string" ||
      !onReply.phrase.trim() || onReply.phrase.length > 64 : Object.keys(onReply).length !== 2 || !["line","speaking","waiting"].includes(onReply.when)) ||
    !Number.isInteger(onReply.line) || onReply.line < 1 || onReply.line > 8 ||
    row.at !== 0 || untilSpeech !== undefined ||
    !(row.command === "show" && (row.parameters?.action ?? "show") === "show" ||
      row.command === "camera" && (row.parameters?.action ?? "move") === "move" && onReply.when === "line"))) return false;
  if (untilSpeech !== undefined && (untilSpeech !== true || row.command !== "show" || row.parameters?.action !== "show" && row.parameters?.action !== undefined)) return false;
  const visual = row.command === "audio" ? { ...visualCue, command: "show" } : visualCue;
  if (!isWebReadingEventStage({ name: "反馈动作", cues: [visual], readingAt: 0, takeReading: false })) return false;
  if (row.command !== "audio") return true;
  const p = row.parameters;
  const fields = new Set(["action", "asset", "bus", "loop", "volume", "volumePermille", "fade", "clipFrom", "clipTo", "awaitMode", "effectPolicy"]);
  return Object.keys(p).every((key) => fields.has(key)) && (p.action ?? "play") === "play" && (p.bus === "sfx" || p.bus === "ui") &&
    typeof p.asset === "string" && stable.test(p.asset) && (p.loop === undefined || p.loop === "false") &&
    (p.volume === undefined || /^(?:0(?:\.\d+)?|1(?:\.0+)?)$/u.test(p.volume)) &&
    (p.volumePermille === undefined || /^\d{1,4}$/u.test(p.volumePermille) && Number(p.volumePermille) <= 1000) &&
    (p.fade === undefined || time.test(p.fade)) &&
    (p.clipFrom === undefined && p.clipTo === undefined || !!readAudioClipRange(p));
}

export function isItemFeedbackStage(value: unknown): value is ItemFeedbackStage {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const stage = value as ItemFeedbackStage;
  return Object.keys(stage).every(key => ["cues", "name", "endOnDismiss"].includes(key)) &&
    (stage.endOnDismiss === undefined || stage.endOnDismiss === true) && typeof stage.name === "string" &&
    !!stage.name.trim() && stage.name.length <= 60 && Array.isArray(stage.cues) && stage.cues.length > 0 &&
    stage.cues.length <= 24 && Array.from(stage.cues).every(isItemFeedbackStageCue) &&
    new Set(stage.cues.map((row) => row.id)).size === stage.cues.length && JSON.stringify(stage).length <= 512000;
}

export function itemFeedbackCueAssets(cue: ItemFeedbackStageCue): readonly { id: string; type: "audio" | "image" }[] {
  return cue.command === "audio"
    ? [{ id: cue.parameters.asset!, type: "audio" as const }]
    : readingEventCueReferences(cue).map((id) => ({ id, type: "image" as const }));
}

export function itemFeedbackStageAssetOptions(project: CanonicalProject, type: "image" | "audio") {
  return project.assets.assets.filter((asset) => {
    const mime = (asset.source as JsonObject | undefined)?.mimeType ?? asset.mimeType;
    return typeof mime === "string" ? mime.startsWith(type + "/") :
      type === "audio" ? asset.kind === "audio" : ["character", "background", "cg", "image"].includes(String(asset.kind));
  });
}
