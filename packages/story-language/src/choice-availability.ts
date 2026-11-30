import type { ChoiceOption } from "@world-studio/story-core";

export const CHOICE_AVAILABILITY_FIELDS = ["visibleWhen", "enabledWhen", "disabledReason"] as const;
export type ChoiceAvailability = Pick<ChoiceOption, typeof CHOICE_AVAILABILITY_FIELDS[number]>;

export function choiceAvailabilityProblem(value: unknown): string | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return "选项条件格式不正确。";
  const fields = value as Record<string, unknown>;
  for (const name of CHOICE_AVAILABILITY_FIELDS) {
    const text = fields[name];
    if (text !== undefined && (typeof text !== "string" || !text.trim() || text.length > (name === "disabledReason" ? 500 : 2000) || /[\r\n\u0000]/.test(text))) return name === "disabledReason" ? "不可选原因须为 1–500 字的单行文字。" : "条件须为 1–2000 字的单行布尔表达式。";
  }
  return null;
}

export function choiceAvailabilityMetadata(value: ChoiceAvailability): string {
  const fields = Object.fromEntries(CHOICE_AVAILABILITY_FIELDS.flatMap(name => value[name] === undefined ? [] : [[name, value[name]]]));
  return Object.keys(fields).length ? ` @availability(${JSON.stringify(fields)})` : "";
}

/** Extract before @id parsing, so a quoted reason cannot masquerade as source metadata. */
export function parseChoiceAvailability(tail: string): { tail: string; fields: ChoiceAvailability; problem?: string } {
  const match = /(?:^|\s)@availability\(/.exec(tail);
  if (!match) return { tail, fields: {} };
  const start = match.index + match[0].indexOf("@"), content = start + "@availability(".length;
  let quoted = false, escaped = false, end = content;
  for (; end < tail.length; end++) {
    const character = tail[end];
    if (escaped) { escaped = false; continue; }
    if (quoted && character === "\\") { escaped = true; continue; }
    if (character === '"') quoted = !quoted;
    if (!quoted && character === ")") break;
  }
  try {
    if (end === tail.length) throw Error("条件标记缺少右括号。");
    const fields: unknown = JSON.parse(tail.slice(content, end));
    const problem = choiceAvailabilityProblem(fields);
    if (problem) throw Error(problem);
    if (Object.keys(fields as object).some(name => !CHOICE_AVAILABILITY_FIELDS.includes(name as typeof CHOICE_AVAILABILITY_FIELDS[number]))) throw Error("选项条件含有未知属性。");
    const rest = `${tail.slice(0, start)} ${tail.slice(end + 1)}`.trim();
    if (/(?:^|\s)@availability(?:\(|\s|$)/.test(rest)) throw Error("一个选项只能有一份条件。");
    return { tail: rest, fields: fields as ChoiceAvailability };
  } catch (error) { return { tail, fields: {}, problem: error instanceof Error ? error.message : "选项条件格式不正确。" }; }
}
