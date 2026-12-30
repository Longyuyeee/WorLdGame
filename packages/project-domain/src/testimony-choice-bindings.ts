import { gameplayButtons, type TestimonyAction } from "./web-gameplay-layout";
import type { CanonicalProject, JsonObject, JsonValue } from "./types";

type ChoiceScope = { readonly sceneId: string; readonly choiceId: string };
export type TestimonyChoiceBindings = Readonly<Partial<Record<TestimonyAction, string>>>;
export interface TestimonyChoiceMeter extends JsonObject {
  readonly variableId: string;
  readonly maximum: number;
  readonly label: string;
}
export interface TestimonyReading extends JsonObject {
  readonly speed: "project" | number;
  readonly pause?: number;
  readonly advanceOnText?: true;
  readonly directTurn?: true;
  readonly instantReread?: true;
  readonly completeOnRecord?: true;
}
export interface TestimonyNote extends JsonObject {
  readonly label: string;
  readonly original?: string;
  readonly text: string;
  readonly unlock?: string;
}
export interface TestimonyChoiceDisplay extends JsonObject {
  readonly note?: TestimonyNote;
  readonly reading?: TestimonyReading;
  readonly speaker: string;
  readonly line: number;
  readonly total: number;
  readonly revised?: true;
  readonly reviewGroup?: string;
  readonly reviewAtEnd?: true;
  readonly reviewByLine?: true;
  readonly showNavigation?: true;
  readonly commandBar?: true;
  readonly suggestedAction?: TestimonyAction | "none";
  readonly meter?: TestimonyChoiceMeter;
  readonly instruction?: string;
}
export const TESTIMONY_INSTRUCTION_LIMIT = 120;

const actions = Object.keys(gameplayButtons.testimony) as TestimonyAction[];
const record = (value: JsonValue | undefined): JsonObject | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;

function optionIds(project: CanonicalProject, scope: ChoiceScope) {
  const choice = project.scripts[scope.sceneId]?.statements.find(row => row.id === scope.choiceId && row.kind === "choice");
  if (!choice || !Array.isArray(choice.options)) return;
  return new Set(choice.options.flatMap(option => {
    const id = record(option)?.id;
    return typeof id === "string" ? [id] : [];
  }));
}

const shortLabel = (value: JsonValue | undefined): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= 48 && !/[\r\n\u0000]/u.test(value);
const positiveInteger = (value: JsonValue | undefined): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

function readMeter(project: CanonicalProject, value: JsonValue | undefined): TestimonyChoiceMeter | undefined {
  const meter = record(value);
  if (!meter || typeof meter.variableId !== "string" || !positiveInteger(meter.maximum) || !shortLabel(meter.label) ||
    !project.variables.variables.some(variable => variable.id === meter.variableId && variable.type === "number")) return;
  return { variableId: meter.variableId, maximum: meter.maximum, label: meter.label.trim() };
}

function readReading(value: JsonValue | undefined): TestimonyReading | undefined {
  const reading = record(value);
  if (!reading) return;
  const { speed, pause } = reading;
  if (speed !== "project" && (typeof speed !== "number" || !Number.isInteger(speed) || speed < 1 || speed > 120)) return;
  if (pause !== undefined && (typeof pause !== "number" || !Number.isInteger(pause) || pause < 0 || pause > 2000)) return;
  return { speed, ...(pause !== undefined ? { pause } : {}),
    ...(reading.advanceOnText === true ? { advanceOnText: true } : {}),
    ...(reading.advanceOnText === true && reading.directTurn === true ? { directTurn: true } : {}),
    ...(reading.completeOnRecord === true ? { completeOnRecord: true } : {}),
    ...(reading.instantReread === true ? { instantReread: true } : {}) };
}

function readNote(project: CanonicalProject, value: JsonValue | undefined): TestimonyNote | undefined {
  const note = record(value);
  const line = (v:unknown, limit:number):v is string =>
    typeof v === "string" && !!v.trim() && v.length <= limit && !/[\r\n\u0000]/u.test(v);
  if (!note || !line(note.label, 12) || !line(note.text, 120) ||
      note.original !== undefined && !line(note.original, 120)) return;
  // A dangling unlock flag must never turn private hints into unconditional text.
  if (note.unlock !== undefined && (typeof note.unlock !== "string" || !note.unlock ||
    !project.variables.variables.some(v=>v.type==="boolean" && v.id===note.unlock))) return;
  return {label:note.label.trim(), text:note.text.trim(),
    ...(note.original ? {original:note.original.trim()} : {}), ...(note.unlock ? {unlock:note.unlock} : {})};
}

export function visibleTestimonyNote(note: TestimonyNote | undefined, values: Readonly<Record<string,unknown>>) {
  if (!note || note.unlock && (!Object.hasOwn(values,note.unlock) || values[note.unlock] !== true)) return;
  return note;
}

function readDisplay(project: CanonicalProject, value: JsonValue | undefined): TestimonyChoiceDisplay | undefined {
  const display = record(value);
  if (!display || !shortLabel(display.speaker) || !positiveInteger(display.line) ||
    !positiveInteger(display.total) || display.line > display.total) return;
  const meter = readMeter(project, display.meter);
  const instruction = typeof display.instruction === "string" && display.instruction.length <= TESTIMONY_INSTRUCTION_LIMIT &&
    !/[\r\n\u0000]/u.test(display.instruction) ? display.instruction.trim() : "";
  const reading = readReading(display.reading);
  const note = readNote(project, display.note);
  const reviewGroup=typeof display.reviewGroup==="string" && display.reviewGroup.length<=24 &&
    !/[\r\n\u0000]/u.test(display.reviewGroup) ? display.reviewGroup.trim() : "";
  return { speaker: display.speaker.trim(), line: display.line, total: display.total,
    ...(reading ? { reading } : {}), ...(note ? { note } : {}),
    ...(reviewGroup ? {reviewGroup} : {}),
    ...(reviewGroup && display.line===display.total && display.reviewAtEnd===true
      ? {reviewAtEnd:true,...(display.reviewByLine===true ? {reviewByLine:true} : {})} : {}),
    ...(display.showNavigation === true ? { showNavigation: true } : {}),
    ...(display.commandBar === true ? { commandBar: true } : {}),
    ...(display.commandBar===true && typeof display.suggestedAction==="string" &&
      (display.suggestedAction==="none" || Object.hasOwn(gameplayButtons.testimony,display.suggestedAction))
      ? {suggestedAction:display.suggestedAction as TestimonyAction | "none"} : {}),
    ...(display.revised === true ? { revised: true } : {}), ...(meter ? { meter } : {}),
    ...(instruction ? { instruction } : {}) };
}

export function readTestimonyChoiceDisplay(project: CanonicalProject, scope: ChoiceScope): TestimonyChoiceDisplay | undefined {
  const saved = record(project.scripts[scope.sceneId]?.preservedFields?.testimonyChoiceDisplays)?.[scope.choiceId];
  if (saved && optionIds(project, scope)) return readDisplay(project, saved);
}

export function applyTestimonyChoiceDisplay(project: CanonicalProject, scope: ChoiceScope, value: TestimonyChoiceDisplay | undefined): CanonicalProject {
  const script = project.scripts[scope.sceneId];
  if (!script || !optionIds(project, scope)) throw Error("找不到这个剧情分支。");
  const display = readDisplay(project, value);
  if (value && (!display || value.meter && !display.meter))
    throw Error("请填写证人、有效的句序，并给剩余量选择数值变量、上限和名称。");
  if (value?.suggestedAction!==undefined && !display?.suggestedAction) throw Error("请选择证人席的重点操作。");
  if (value?.reviewGroup!==undefined && !display?.reviewGroup) throw Error("证词组名需为 1 至 24 字的单行文字。");
  if (value?.reviewAtEnd!==undefined && !display?.reviewAtEnd) throw Error("只有同组末句可启用翻页回顾。");
  if (value?.reviewByLine!==undefined && !display?.reviewByLine) throw Error("按句操作需先开启末句回顾。");
  if (value?.note !== undefined && !display?.note)
    throw Error("请检查笔记的显示条件、按钮名称（1 至 12 字）和笔记内容（1 至 120 字）。原话可留空。");
  if (value?.reading !== undefined && !display?.reading)
    throw Error("证词速度须为每秒 1 至 120 字，标点停顿须为 0 至 2000 毫秒。");
  if (value?.instruction !== undefined && !display?.instruction)
    throw Error("本句操作提示须为 1 至 120 字的单行文字。");
  const { testimonyChoiceDisplays, ...preserved } = script.preservedFields ?? {};
  const next = { ...record(testimonyChoiceDisplays) };
  if (display) next[scope.choiceId] = display;
  else delete next[scope.choiceId];
  return { ...project, scripts: { ...project.scripts, [scope.sceneId]: {
    ...script, preservedFields: { ...preserved, ...(Object.keys(next).length ? { testimonyChoiceDisplays: next } : {}) },
  } } };
}

export function readTestimonyChoiceBindings(project: CanonicalProject, scope: ChoiceScope): TestimonyChoiceBindings {
  const saved = record(record(project.scripts[scope.sceneId]?.preservedFields?.testimonyChoiceBindings)?.[scope.choiceId]);
  if (!saved) return {};
  const available = optionIds(project, scope);
  if (!available) return {};
  const used = new Set<string>();
  const bindings: Partial<Record<TestimonyAction, string>> = {};
  for (const action of actions) {
    const option = saved[action];
    if (typeof option !== "string" || !available.has(option) || used.has(option)) continue;
    used.add(option);
    bindings[action] = option;
  }
  return bindings;
}

export function applyTestimonyChoiceBindings(project: CanonicalProject, scope: ChoiceScope, bindings: TestimonyChoiceBindings): CanonicalProject {
  const script = project.scripts[scope.sceneId];
  const available = optionIds(project, scope);
  if (!script || !available) throw Error("找不到这个剧情分支。");
  const used = new Set<string>();
  for (const [action, option] of Object.entries(bindings)) {
    if (!Object.hasOwn(gameplayButtons.testimony, action) || typeof option !== "string" || !available.has(option))
      throw Error("请为盘问操作选择当前分支中的选项。");
    if (used.has(option)) throw Error("同一个选项只能绑定一项盘问操作。");
    used.add(option);
  }
  const { testimonyChoiceBindings, ...preserved } = script.preservedFields ?? {};
  const next = { ...record(testimonyChoiceBindings) };
  if (used.size) next[scope.choiceId] = bindings;
  else delete next[scope.choiceId];
  return { ...project, scripts: { ...project.scripts, [scope.sceneId]: {
    ...script, preservedFields: { ...preserved, ...(Object.keys(next).length ? { testimonyChoiceBindings: next } : {}) },
  } } };
}
