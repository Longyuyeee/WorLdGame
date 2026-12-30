import type { CanonicalProject, JsonObject, JsonValue } from "./types";

/** A brief, skippable stage graphic before a chosen option performs its normal action. */
export interface ChoiceInterjection extends JsonObject {
  text: string;
  durationMs: number;
  accent: string;
}
type Scope = { sceneId: string; choiceId: string; optionId: string };
const record = (value: JsonValue | undefined): JsonObject | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;

function valid(value: JsonObject | undefined): value is ChoiceInterjection {
  return !!value && typeof value.text === "string" && !!value.text.trim() && [...value.text].length <= 16 &&
    !/[\r\n\u0000]/u.test(value.text) && typeof value.durationMs === "number" && Number.isInteger(value.durationMs) &&
    value.durationMs >= 400 && value.durationMs <= 3000 && typeof value.accent === "string" && /^#[\da-f]{6}$/iu.test(value.accent);
}

export function readChoiceInterjection(project: CanonicalProject, scope: Scope): ChoiceInterjection | undefined {
  const choices = record(project.scripts[scope.sceneId]?.preservedFields?.choiceInterjections);
  const cue = record(record(choices?.[scope.choiceId])?.[scope.optionId]);
  return valid(cue) ? cue : undefined;
}

export function applyChoiceInterjection(project: CanonicalProject, scope: Scope, cue?: ChoiceInterjection): CanonicalProject {
  const script = project.scripts[scope.sceneId];
  const statement = script?.statements.find(row => row.id === scope.choiceId && row.kind === "choice");
  if (!script || !Array.isArray(statement?.options) || !statement.options.some(option => record(option)?.id === scope.optionId))
    throw Error("找不到要设置演出的分支选项。");
  if (cue && !valid(cue)) throw Error("请输入 1 至 16 个字、有效的颜色和 400 至 3000 毫秒的停留时间。");
  const {choiceInterjections, ...other} = script.preservedFields ?? {};
  const choices = {...record(choiceInterjections)};
  const options = {...record(choices[scope.choiceId])};
  if (cue) options[scope.optionId] = {text:cue.text.trim(), durationMs:cue.durationMs, accent:cue.accent};
  else delete options[scope.optionId];
  if (Object.keys(options).length) choices[scope.choiceId] = options;
  else delete choices[scope.choiceId];
  return {...project, scripts:{...project.scripts, [scope.sceneId]:{...script,
    preservedFields:{...other, ...(Object.keys(choices).length ? {choiceInterjections:choices} : {})}}}};
}
