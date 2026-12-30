import type { P0BatchOperation } from "@world-studio/story-language";
import type { Character } from "@world-studio/story-core";
export function parseTextBatch(value: string): readonly string[] {
  if (value.length > 32_768) throw new Error("一次最多粘贴 32,768 个字符，请分段添加。");
  const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length === 0 || lines.length > 50) throw new Error("请输入 1–50 行文字；每个非空行会成为一句。");
  if (lines.some(line => line.length > 2000)) throw new Error("单句超过 2,000 字，请换行拆成几句。");
  return lines;
}
export function textBatchOperations(lines: readonly string[], kind: "narration" | "dialogue", speakerId: string,
  afterId: string, createId: (prefix: "stmt" | "txt") => string): readonly P0BatchOperation[] {
  if (kind === "dialogue" && (!speakerId || lines.some(line => /@[A-Za-z_][A-Za-z0-9_.-]*\([^)]*\)/.test(line)))) {
    throw new Error("请选择说话人；对白中的脚本标记请删除或改为旁白，以保留原文。");
  }
  let anchor = afterId;
  return lines.map(text => {
    const statementId = createId("stmt"), textId = createId("txt");
    const operation: P0BatchOperation = { kind: "insert", afterId: anchor, node: kind === "narration"
      ? { kind, statementId, textId, textRaw: JSON.stringify(text), trailingMetadata: "" }
      : { kind, speakerId, statementId, textId, textRaw: text, trailingMetadata: "" } };
    anchor = statementId; return operation;
  });
}

export type ConversationFraming = "keep" | "reverse" | "pair";
export interface SpeakerShot { portrait: string; x: number; scale: number }
export interface ConversationLine { speaker: Character; text: string }

export function parseConversation(lines: readonly string[], characters: readonly Character[]): ConversationLine[] {
  return lines.map((line, index) => {
    const split = line.search(/[:：]/u);
    const label = line.slice(0, split).trim();
    const text = line.slice(split + 1).trim();
    if (split < 1 || !text) throw Error(`第 ${index + 1} 行请填写「角色名：台词」。`);
    const exact = characters.find(character => character.id === label);
    const matches = exact ? [exact] : characters.filter(character => character.displayName === label);
    if (matches.length !== 1) throw Error(matches.length
      ? `第 ${index + 1} 行的「${label}」有重名，请填写角色 ID。`
      : `第 ${index + 1} 行找不到角色「${label}」，请核对工程内的角色名或 ID。`);
    if (/@[A-Za-z_][A-Za-z0-9_.-]*\([^)]*\)/.test(text)) throw Error(`第 ${index + 1} 行包含脚本标记，请改为普通台词。`);
    return {speaker: matches[0]!, text};
  });
}

export function conversationOperations(lines: readonly ConversationLine[], framing: ConversationFraming,
  shotFor: (speaker: Character) => SpeakerShot, afterId: string, createId: (prefix: "stmt" | "txt") => string) {
  const cast = [...new Set(lines.map(line => line.speaker.id))];
  if (framing === "pair" && cast.length !== 2) throw Error("双人同屏需要两位说话人。");
  const operations: P0BatchOperation[] = [];
  let anchor = afterId;
  function direction(argumentsRaw: string) {
    const id = createId("stmt");
    operations.push({kind:"insert", afterId:anchor, node:{kind:"directive", id, command:"show", argumentsRaw}});
    anchor = id;
  }
  function show(speaker: Character, slot: string) {
    const shot = shotFor(speaker);
    if (!shot.portrait) throw Error(`请为「${speaker.displayName}」选择立绘。`);
    direction(`action=show asset=${shot.portrait} slot=${slot} x=${shot.x} y=100 scale=${shot.scale} anchorX=0.5 anchorY=1`);
  }
  if (framing === "reverse") direction("action=hide slot=dialogue_partner");
  if (framing === "pair") {
    for (const [i,id] of cast.entries()) show(lines.find(line => line.speaker.id === id)!.speaker, i ? "dialogue_partner" : "main");
  }
  for (const [i,line] of lines.entries()) {
    if (framing === "reverse" && line.speaker.id !== lines[i - 1]?.speaker.id) show(line.speaker, "main");
    const [operation] = textBatchOperations([line.text], "dialogue", line.speaker.id, anchor, createId);
    if (operation?.kind !== "insert" || operation.node.kind !== "dialogue") throw Error("无法插入对白。");
    operations.push(operation);
    anchor = operation.node.statementId!;
  }
  return operations;
}
