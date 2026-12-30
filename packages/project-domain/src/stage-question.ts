import type { CanonicalProject, JsonObject, JsonValue } from "./types";

import { sharedItemHolding, readSharedInventory, type SharedItem } from "./shared-items";
import { activityText } from "./activity-board";
import type { WebLayoutVariableValues } from "./web-layout-component-conditions";

export type StageQuestionReference = {
  itemId: string;
  optionId?: string;
  text?: string;
  /** Explicit supply list. Without a requirement, an unowned item is never revealed. */
  required?: number;
};

export function questionReferenceProblem(refs: unknown, items: readonly SharedItem[], optionIds: readonly string[]) {
  if (!Array.isArray(refs) || refs.length > 2) return "随题资料最多两份。";
  for (const row of refs) {
    if (!row || typeof row.itemId !== "string" || !items.some(item=>item.id===row.itemId))
      return "请选择有效的共享道具。";
    if (row.optionId!==undefined && !optionIds.includes(row.optionId)) return "请重新选择资料跟随的选项。";
    if (row.text!==undefined && (typeof row.text!=="string" || row.text.length>48)) return "每条补充说明最多 48 字。";
    if (row.required!==undefined && (!Number.isInteger(row.required) || row.required<1 || row.required>9999))
      return "需要的数量应是 1 至 9999 的整数。";
  }
  return "";
}

// Project only what this particular question can show. Selection and inventory remain untouched.
export function stageQuestionMaterials(refs: readonly StageQuestionReference[] | undefined, items: readonly SharedItem[],
  options: readonly {optionId:string}[], values: WebLayoutVariableValues) {
  return (refs ?? []).flatMap(ref=>{
    if (ref.optionId && !options.some(option=>option.optionId===ref.optionId)) return [];
    const item = items.find(row=>row.id===ref.itemId);
    if (!item) return [];
    const {quantity} = sharedItemHolding(item,values);
    if (!quantity && !ref.required) return [];
    const text = ref.text?.trim() ? activityText(ref.text,values) : "";
    return [{item, text, quantity, required:ref.required}];
  });
}

/** Start a browse command at the requested record, optionally pairing another in the same tab. */
export function questionRecordPair(rows:ReturnType<typeof stageQuestionMaterials>, clicked?:string) {
  const owned=rows.filter(row=>row.quantity>0);
  const first=clicked ? owned.find(row=>row.item.id===clicked) : owned[0];
  if (!first) return;
  const second=owned.find(row=>row.item.id!==first.item.id && !!row.item.profile===!!first.item.profile);
  return {first:first.item.id,other:second?.item.id,view:first.item.profile ? "profiles" as const : "held" as const};
}

function optionKeys(options: JsonValue | undefined) {
  return Array.isArray(options) ? options.flatMap(option=>{
    const id=record(option)?.id;
    return typeof id==="string" ? [id] : [];
  }) : [];
}

type Scope = { sceneId: string; choiceId: string };
export type IncomingCall = {answer:string; decline:string; accent:string; portrait?:string; photoZoom?:number; delayMs?:number; compact?:true; openOnRing?:true; brief?:string; declineOnRead?:true};
export type StageQuestionLayout = {
  speaker: string;
  call?: IncomingCall;
  references?: StageQuestionReference[];
  linkRecords?: true;
  align?: "left" | "right";
  frame?: "subtitle";
  command?: string;
  shortcut?: "Tab" | "r";
};
const record = (value: JsonValue | undefined): JsonObject | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;

function incomingCall(value:JsonObject|undefined, options:JsonValue|undefined):IncomingCall|undefined {
  if (!value || !Array.isArray(options) || options.length!==2) return;
  const {answer,decline,accent,portrait,photoZoom,delayMs,compact,openOnRing,brief,declineOnRead}=value;
  if (compact!==undefined && compact!==true) return;
  if (openOnRing!==undefined && (!compact || openOnRing!==true)) return;
  if (brief!==undefined && (!compact || typeof brief!=="string" || !brief.trim() || brief.length>48 || /[\r\n]/.test(brief))) return;
  if (declineOnRead!==undefined && declineOnRead!==true) return;
  if(typeof answer!=="string" || typeof decline!=="string" || answer===decline ||
     ![answer,decline].every(id=>options.some(o=>record(o)?.id===id)) ||
     typeof accent!=="string" || !/^#[0-9a-f]{6}$/i.test(accent) ||
     (photoZoom!==undefined && (typeof photoZoom!=="number" || !Number.isFinite(photoZoom) || photoZoom<1 || photoZoom>3)) ||
     (delayMs!==undefined && (typeof delayMs!=="number" || !Number.isInteger(delayMs) || delayMs<0 || delayMs>10000)) ||
     (portrait!==undefined && typeof portrait!=="string")) return;
  return {answer,decline,accent,...(compact ? {compact} : {}),
    ...(openOnRing ? {openOnRing} : {}),...(brief ? {brief} : {}),...(declineOnRead ? {declineOnRead} : {}),...(portrait?{portrait}:{}),...(photoZoom!==undefined?{photoZoom}:{}),...(delayMs!==undefined?{delayMs}:{})};
}

// An empty speaker ID represents an unvoiced question. An absent entry uses the ordinary choice layout.
export function readStageQuestion(project: CanonicalProject, scope: Scope): string | undefined {
  return readStageQuestionLayout(project, scope)?.speaker;
}

export function readStageQuestionLayout(project: CanonicalProject, scope: Scope): StageQuestionLayout | undefined {
  const script = project.scripts[scope.sceneId];
  const saved = record(script?.preservedFields?.stageQuestions)?.[scope.choiceId];
  const row = record(saved);
  const speaker = typeof saved === "string" ? saved : row?.speaker;
  if (typeof speaker !== "string") return;
  const step = script?.statements.find(st => st.id === scope.choiceId && st.kind === "choice");
  const options = step?.options;
  const command = row?.command;
  const hasCommand = typeof command === "string" && Array.isArray(options) && options.length > 1 &&
    options.some(option => record(option)?.id === command);
  const call=incomingCall(record(row?.call),options);
  if(row?.call && !call) return;
  const refs = !call && row?.references;
  const references = Array.isArray(refs) && refs.length &&
    !questionReferenceProblem(refs,readSharedInventory(project).items,optionKeys(options))
    ? refs as StageQuestionReference[] : undefined;
  return {
    ...(call ? {call} : {}),
    ...(references ? {references,...(hasCommand && row?.linkRecords===true ? {linkRecords:true} : {})} : {}),
    speaker:project.characters.characters.some(character => character.id === speaker) ? speaker : "",
    ...(row?.align === "left" || row?.align === "right" ? {align:row.align} : {}),
    ...(row?.frame === "subtitle" ? {frame:row.frame} : {}),
    ...(hasCommand ? {command} : {}),
    ...(hasCommand && (row?.shortcut === "Tab" || row?.shortcut === "r") ? {shortcut:row.shortcut} : {}),
  };
}

export function applyStageQuestion(project: CanonicalProject, scope: Scope, speaker: string | undefined,
  layout = readStageQuestionLayout(project, scope)): CanonicalProject {
  const script = project.scripts[scope.sceneId];
  if (!script?.statements.some(step => step.id === scope.choiceId && step.kind === "choice")) throw Error("请选择一个剧情分支。");
  if (speaker && !project.characters.characters.some(character => character.id === speaker)) throw Error("请选择工程中的提问人。");
  const { stageQuestions, ...other } = script.preservedFields ?? {};
  const next = { ...record(stageQuestions) };
  if (speaker === undefined) delete next[scope.choiceId];
  else {
    const options = script.statements.find(step => step.id === scope.choiceId)?.options;
    if (layout?.command && (!Array.isArray(options) || options.length < 2 || !options.some(option => record(option)?.id === layout.command)))
      throw Error("请选择当前分支中的底部指令，并至少保留一个答案。");
    if(layout?.call && !incomingCall(layout.call,options)) throw Error("请选择两个不同的接听和挂断分支，并设置机身颜色。");
    if (!layout?.call && layout?.references!==undefined) {
      const problem=questionReferenceProblem(layout.references,readSharedInventory(project).items,optionKeys(options));
      if (problem) throw Error(problem);
    }
    next[scope.choiceId] = layout?.call ? {speaker,call:{...layout.call}} : layout?.command || layout?.align || layout?.frame || layout?.references?.length ? {speaker,
      ...(layout.linkRecords && layout.command && layout.references?.length ? {linkRecords:true} : {}),
      ...(layout.references?.length ? {references:layout.references.map(ref=>({...ref}))} : {}),
      ...(layout.align ? {align:layout.align} : {}),
      ...(layout.frame ? {frame:layout.frame} : {}),
      ...(layout.command ? {command:layout.command, ...(layout.shortcut ? {shortcut:layout.shortcut} : {})} : {}),
    } : speaker;
  }
  return { ...project, scripts: { ...project.scripts, [scope.sceneId]: {
    ...script, preservedFields: { ...other, ...(Object.keys(next).length ? { stageQuestions: next } : {}) },
  } } };
}
