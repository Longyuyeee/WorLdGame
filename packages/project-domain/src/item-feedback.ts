import type { JsonObject } from "./types";
import { isItemFeedbackStage, type ItemFeedbackStage } from "./item-feedback-stage";

export const itemFeedbackTones = ["neutral", "success", "reject", "notice"] as const;
export const itemFeedbackMotions = ["none", "fade", "rise", "pop"] as const;
export const itemFeedbackPositions = ["top", "center", "bottom"] as const;
export interface ItemReplyLine extends JsonObject { speaker: string; text: string; }
export interface ItemFeedbackDialogue extends JsonObject {
  speaker: string;
  replies: readonly ItemReplyLine[];
  /** Omitted for an immediate reply, or a custom rate in graphemes per second. */
  pace?: "project" | number;
  leadInMs?: number;
  advanceOnStage?: boolean;
  meterAtLastReply?: true;
  meterTrailMs?: number;
  showDismissLabel?: true;
  frame?: "subtitle";
}
export const maxItemReplyLines = 7;
export interface ItemReplyShot extends JsonObject {
  motion: "cut" | "pan-left" | "pan-right" | "fade" | "track-left" | "track-right";
  durationMs: number;
}
function isReplyShot(value: unknown): value is ItemReplyShot {
  return object(value) && Object.keys(value).every(key => key === "motion" || key === "durationMs") &&
    (value.motion === "cut" ? value.durationMs === 0 :
      (["pan-left", "pan-right", "fade", "track-left", "track-right"] as readonly unknown[]).includes(value.motion) &&
      typeof value.durationMs === "number" && Number.isInteger(value.durationMs) && value.durationMs >= 160 && value.durationMs <= 2000);
}
export interface ItemFeedbackLook extends JsonObject {
  tone: (typeof itemFeedbackTones)[number];
  motion: (typeof itemFeedbackMotions)[number];
  position: (typeof itemFeedbackPositions)[number];
  durationMs: number;
  title?: string;
  accent?: string;
  acknowledgement?: true;
  dismissLabel?: string;
  interjection?: string;
  interjectionMs?: number;
  dialogue?: ItemFeedbackDialogue;
  replyShot?: ItemReplyShot;
  /** True uses the full receipt. Corner exhibits keep the actor and line visible. */
  showItemCard?: true | "top-left" | "top-right";
}
export const defaultItemFeedbackLook: ItemFeedbackLook = {
  tone: "neutral",
  motion: "fade",
  position: "top",
  durationMs: 0,
};
export interface ItemFeedbackCue {
  message: string;
  look?: ItemFeedbackLook | undefined;
  stage?: ItemFeedbackStage | undefined;
}
export interface ItemSceneFeedback extends JsonObject {
  sceneId: string;
  message: string;
  look?: ItemFeedbackLook;
  stage?: ItemFeedbackStage;
}
export interface StoredItemFeedbackCue extends JsonObject {
  message: string;
  look?: ItemFeedbackLook;
  stage?: ItemFeedbackStage;
}
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const speakerName = (value: unknown) => typeof value === "string" && !!value.trim() && value.length <= 32 && !/[\r\n\u0000]/u.test(value);
export function isItemFeedbackDialogue(value: unknown): value is ItemFeedbackDialogue {
  return object(value) && Object.keys(value).every(key => ["speaker", "replies", "pace", "leadInMs", "advanceOnStage", "meterAtLastReply", "meterTrailMs", "showDismissLabel", "frame"].includes(key)) && speakerName(value.speaker) &&
    (value.frame === undefined || value.frame === "subtitle") &&
    (value.showDismissLabel === undefined || value.showDismissLabel === true) &&
    (value.meterTrailMs === undefined || typeof value.meterTrailMs === "number" && Number.isInteger(value.meterTrailMs) && value.meterTrailMs >= 200 && value.meterTrailMs <= 3000) &&
    (value.meterAtLastReply === undefined || value.meterAtLastReply === true) &&
    (value.advanceOnStage === undefined || typeof value.advanceOnStage === "boolean") &&
    (value.leadInMs === undefined || typeof value.leadInMs === "number" && Number.isInteger(value.leadInMs) && value.leadInMs >= 100 && value.leadInMs <= 5000) &&
    (value.pace === undefined || value.pace === "project" || typeof value.pace === "number" && Number.isInteger(value.pace) && value.pace >= 1 && value.pace <= 120) &&
    Array.isArray(value.replies) && value.replies.length <= maxItemReplyLines && value.replies.every(row =>
      object(row) && Object.keys(row).length === 2 && speakerName(row.speaker) && typeof row.text === "string" && !!row.text.trim() && row.text.length <= 220);
}
export function isItemFeedbackLook(value: unknown): value is ItemFeedbackLook {
  return (
    object(value) &&
    Object.keys(value).every((key) =>
      ["tone", "motion", "position", "durationMs", "title", "accent", "acknowledgement", "dismissLabel", "interjection", "interjectionMs", "dialogue", "showItemCard", "replyShot"].includes(key),
    ) &&
    itemFeedbackTones.some((tone) => tone === value.tone) &&
    itemFeedbackMotions.some((motion) => motion === value.motion) &&
    itemFeedbackPositions.some((position) => position === value.position) &&
    typeof value.durationMs === "number" &&
    Number.isSafeInteger(value.durationMs) &&
    (value.durationMs === 0 || (value.durationMs >= 1000 && value.durationMs <= 8000)) &&
    (value.acknowledgement === undefined || value.acknowledgement === true && value.durationMs === 0) &&
    (value.dialogue === undefined || value.acknowledgement === true && isItemFeedbackDialogue(value.dialogue)) &&
    (value.replyShot === undefined || value.dialogue !== undefined && isReplyShot(value.replyShot)) &&
    (value.showItemCard === undefined || value.dialogue !== undefined && (value.showItemCard === true || value.showItemCard === "top-left" || value.showItemCard === "top-right")) &&
    (value.interjection === undefined || value.acknowledgement === true && typeof value.interjection === "string" &&
      !!value.interjection.trim() && value.interjection.length <= 16 && !/[\r\n\u0000]/u.test(value.interjection)) &&
    (value.interjectionMs === undefined || value.interjection !== undefined && typeof value.interjectionMs === "number" &&
      Number.isInteger(value.interjectionMs) && value.interjectionMs >= 400 && value.interjectionMs <= 3000) &&
    (value.dismissLabel === undefined || typeof value.dismissLabel === "string" &&
      !!value.dismissLabel.trim() && value.dismissLabel.length <= 32 && !/[\r\n\u0000]/u.test(value.dismissLabel)) &&
    (value.title === undefined || (typeof value.title === "string" && value.title.length <= 60)) &&
    (value.accent === undefined || (typeof value.accent === "string" && /^#[0-9a-f]{6}$/iu.test(value.accent)))
  );
}
export function hasItemFeedback(cue: ItemFeedbackCue | null | undefined) {
  return hasItemFeedbackText(cue) || !!cue?.stage?.cues.length;
}
export function hasItemFeedbackText(cue: ItemFeedbackCue | null | undefined) {
  return !!(cue?.message.trim() || cue?.look?.title?.trim() || cue?.look?.interjection?.trim());
}
export function replyPosesFitDialogue(stage?: ItemFeedbackStage, look?: ItemFeedbackLook) {
  const count = look?.dialogue ? look.dialogue.replies.length + 1 : 0;
  return !stage?.cues.some(cue => cue.command !== "audio" && cue.onReply && cue.onReply.line > count);
}
export function isStoredItemFeedbackCue(value: unknown): value is StoredItemFeedbackCue {
  return object(value) && Object.keys(value).every(key => ["message", "look", "stage"].includes(key)) &&
    typeof value.message === "string" && value.message.length <= 220 &&
    (value.look === undefined || isItemFeedbackLook(value.look)) &&
    (value.stage === undefined || isItemFeedbackStage(value.stage) && replyPosesFitDialogue(value.stage, value.look)) && hasItemFeedback(value as unknown as ItemFeedbackCue);
}
export function isItemSceneFeedback(value: unknown): value is ItemSceneFeedback {
  return (
    object(value) &&
    typeof value.sceneId === "string" &&
    /^[a-z][a-z0-9_.-]{0,127}$/iu.test(value.sceneId) &&
    typeof value.message === "string" &&
    value.message.length <= 220 &&
    (value.look === undefined || isItemFeedbackLook(value.look)) &&
    (value.stage === undefined || isItemFeedbackStage(value.stage)) &&
    replyPosesFitDialogue(value.stage, value.look) &&
    hasItemFeedback(value as unknown as ItemFeedbackCue)
  );
}
export function feedbackAfterItemUse(
  outcome: ItemFeedbackCue | undefined,
  responses: readonly ItemSceneFeedback[] | undefined,
  arrivedSceneId?: string,
): ItemFeedbackCue | null {
  if (outcome && hasItemFeedback(outcome)) return outcome;
  const response = arrivedSceneId ? responses?.find((row) => row.sceneId === arrivedSceneId) : undefined;
  return response && hasItemFeedback(response) ? response : null;
}
