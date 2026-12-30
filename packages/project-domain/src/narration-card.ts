import {readStageQuestionLayout} from "./stage-question";
import type { CanonicalProject, JsonObject, JsonValue } from "./types";

export interface NarrationCard {
  backdrop: "black" | "scene";
  placement: "band" | "center" | "headline" | "phone";
  phoneSource?: {sceneId:string; choiceId:string};
  ink: string;
  subject?: string;
  subjectInk?: string;
  rulingDelayMs?: number;
  advanceOnBackdrop?: boolean;
}
export const defaultNarrationCard: NarrationCard = { backdrop: "black", placement: "band", ink: "#a4ed84" };
export const defaultHeadlineCard: NarrationCard = { backdrop: "scene", placement: "headline", ink: "#15568d", subjectInk: "#ff9283" };
const record = (value: JsonValue | undefined): JsonObject | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;
function parseCard(value: JsonObject | undefined): NarrationCard | undefined {
  if (!value) return;
  const { backdrop, placement, ink } = value;
  if ((backdrop !== "black" && backdrop !== "scene") || typeof ink !== "string" || !/^#[0-9a-f]{6}$/i.test(ink)) return;
  if (placement === "band" || placement === "center") {
    if (value.advanceOnBackdrop !== undefined && typeof value.advanceOnBackdrop !== "boolean") return;
    return { backdrop, placement, ink, ...(value.advanceOnBackdrop ? {advanceOnBackdrop:true} : {}) };
  }
  if (placement==="phone") {
    const source=record(value.phoneSource);
    if(typeof source?.sceneId!=="string" || typeof source.choiceId!=="string") return;
    return {backdrop:"scene",placement,ink,phoneSource:{sceneId:source.sceneId,choiceId:source.choiceId}};
  }
  if (placement !== "headline") return;
  const { subject, subjectInk } = value;
  if (subject !== undefined && (typeof subject !== "string" || subject.length > 80)) return;
  if (subjectInk !== undefined && (typeof subjectInk !== "string" || !/^#[0-9a-f]{6}$/i.test(subjectInk))) return;
  const delay = value.rulingDelayMs;
  if (delay !== undefined && (typeof delay !== "number" || !Number.isInteger(delay) || delay < 0 || delay > 1000)) return;
  return { backdrop, placement, ink, ...(typeof delay === "number" ? {rulingDelayMs:delay} : {}), ...(subject ? { subject } : {}), ...(subjectInk ? { subjectInk } : {}) };
}
export function readNarrationCard(project: CanonicalProject, sceneId: string, textId: string): NarrationCard | undefined {
  const card=parseCard(record(record(project.scripts[sceneId]?.preservedFields?.narrationCards)?.[textId]));
  return card?.phoneSource && !readStageQuestionLayout(project,card.phoneSource)?.call ? undefined : card;
}
export function applyNarrationCard(project: CanonicalProject, sceneId: string, textId: string, card?: NarrationCard): CanonicalProject {
  const script = project.scripts[sceneId];
  if (!script?.statements.some(step => step.kind === "narration" && step.textId === textId)) throw Error("请选择一句旁白。");
  const normalized = card && parseCard({ ...card });
  if(normalized?.phoneSource && !readStageQuestionLayout(project,normalized.phoneSource)?.call) throw Error("请选择有效的来电分支。");
  if (card && !normalized) throw Error("请检查旁白画面的颜色、位置和副标题长度。");
  const { narrationCards, ...rest } = script.preservedFields ?? {};
  const cards = { ...record(narrationCards) };
  if (normalized) cards[textId] = { ...normalized };
  else delete cards[textId];
  return { ...project, scripts: { ...project.scripts, [sceneId]: {
    ...script, preservedFields: Object.keys(cards).length ? { ...rest, narrationCards: cards } : rest,
  } } };
}
