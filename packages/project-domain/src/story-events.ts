import type { CanonicalProject, JsonObject } from "./types";
import { readActivityCalendar } from "./activity-board";
import { itemCommandRoutesForTarget } from "./item-commands";
import { readSharedInventory } from "./shared-items";
import { webLayoutVariableValues } from "./web-layout-component-conditions";
import {
  isWebLayoutInteraction, planWebLayoutInteraction, webLayoutInteractionConditions, webLayoutInteractionOperations, type WebLayoutInteraction,
} from "./web-layout-variable-actions";

export const STORY_EVENT_TRIGGERS = {
  line: "对白与旁白", speaker: "角色发言", button: "选项按钮", hotspot: "调查热点", item: "使用物品", arrival: "到达地点", day: "新一天",
} as const;
export type StoryTrigger = keyof typeof STORY_EVENT_TRIGGERS;
export interface StoryBinding extends JsonObject {
  readonly trigger: StoryTrigger;
  readonly sceneId: string;
  readonly targetId: string;
  readonly optionId: string;
}
export interface StoryEvent extends StoryBinding {
  readonly id: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly once?: boolean;
  readonly exclusive?: string;
  readonly followUp?: string;
  readonly interaction: WebLayoutInteraction;
}
export interface StorySource {
  binding: StoryBinding;
  label: string;
  destination: string;
}

export function storyBindingKey({trigger, sceneId, targetId, optionId}: StoryBinding) {
  return JSON.stringify([trigger,sceneId,targetId,optionId]);
}

function record(value: unknown): value is JsonObject {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function storyEventSources(project: CanonicalProject): StorySource[] {
  const sources: StorySource[] = [];
  const scenes = new Map(project.scenes.map(scene => [scene.id,scene.title]));
  for (const { sceneId, statements, preservedFields } of Object.values(project.scripts)) {
    const scene = scenes.get(sceneId) || sceneId;
    sources.push({binding:{trigger:"arrival", sceneId, targetId:"", optionId:""}, label:scene, destination:"进入「" + scene + "」"});
    const investigations = preservedFields?.branchInvestigations;
    statements.forEach((step, i) => {
      const targetId = step.id;
      if (typeof targetId !== "string") return;
      const prefix = scene + " / 第 " + (i + 1) + " 步 · ";
      if (step.kind === "dialogue" || step.kind === "narration") {
        sources.push({binding:{trigger:"line",sceneId,targetId,optionId:""}, label:prefix + String(step.text ?? "").slice(0,60),destination:"显示本句，按剧情继续"});
      }
      if (step.kind !== "choice" || !Array.isArray(step.options)) return;
      const investigation = record(investigations) && investigations[targetId];
      const points = record(investigation) && investigation.points;
      for (const option of step.options) {
        if (!record(option) || typeof option.id !== "string") continue;
        const trigger = record(points) && Object.hasOwn(points, option.id) ? "hotspot" : "button";
        const next = String(option.targetSceneId ?? "");
        sources.push({ binding:{trigger, sceneId, targetId, optionId:option.id}, label:prefix + String(option.label ?? option.id),
          destination:scenes.has(next) ? "前往「" + scenes.get(next) + "」" : "按原选项去向继续" });
      }
    });
  }
  for (const actor of project.characters.characters) if (typeof actor.id === "string") sources.push({
    binding:{trigger:"speaker",sceneId:"",targetId:actor.id,optionId:""},
    label:String(actor.displayName || actor.name || actor.id),destination:"该角色发言时执行，按剧情继续",
  });
  const inventory = readSharedInventory(project);
  const usable = new Set(inventory.commands?.flatMap(command => {
    if (command.mode !== "submit") return [];
    const targets = command.targets?.length ? command.targets.map(target => target.id) : [undefined];
    return targets.flatMap(id => [...itemCommandRoutesForTarget(command, inventory.items, id).keys()]);
  }));
  for (const item of inventory.items) if (usable.has(item.id)) sources.push({
    binding:{trigger:"item",sceneId:"",targetId:item.id,optionId:""},label:item.name,destination:"按物品命令的结果继续",
  });
  const calendar = readActivityCalendar(project);
  if (calendar) sources.push({
    binding:{trigger:"day",sceneId:"",targetId:calendar.day,optionId:""},label:"作品日历 · " + calendar.startDate,destination:"按日历继续新一天",
  });
  return sources;
}

// Bind to stable IDs. Keep orphaned events editable so authors can rebind after deleting a scene.
export function readStoryEvents(project: CanonicalProject): readonly StoryEvent[] {
  const rows = project.variables.preservedFields?.storyEvents;
  if (rows === undefined) return [];
  if (!Array.isArray(rows) || !rows.every(row => record(row) && typeof row.id === "string" && row.id.trim()
      && typeof row.name === "string" && typeof row.enabled === "boolean" && typeof row.trigger === "string"
      && Object.hasOwn(STORY_EVENT_TRIGGERS,row.trigger) && typeof row.sceneId === "string" && typeof row.targetId === "string"
      && (row.once === undefined || typeof row.once === "boolean")
      && (row.exclusive === undefined || typeof row.exclusive === "string")
      && (row.followUp === undefined || typeof row.followUp === "string")
      && typeof row.optionId === "string" && isWebLayoutInteraction(row.interaction))) throw Error("玩法事件格式无效，请检查工程中的事件配置。");
  return rows as readonly StoryEvent[];
}

export type StoryEventDraft = StoryBinding & {
  id: string; name: string; enabled: boolean; interaction?: WebLayoutInteraction;
  once?: boolean; exclusive?: string; followUp?: string;
};
export type StoryEventIssue = { id: string; field: "name" | "source" | "rule" | "followUp"; message: string };
export const storyOnceId = (row: {id:string}) => "event_once_" + row.id;

// One outgoing edge per rule. Visit each path once, including disconnected cycles.
function cycles(rows: readonly StoryEventDraft[], enabled: Map<string, StoryEventDraft>, issues: StoryEventIssue[]) {
  const seen = new Set<string>();
  for (const root of rows) {
    const path = new Map<string, number>();
    let cursor: StoryEventDraft | undefined = root;
    while (cursor?.enabled && !seen.has(cursor.id)) {
      seen.add(cursor.id);
      path.set(cursor.id, path.size);
      cursor = cursor.followUp ? enabled.get(cursor.followUp) : undefined;
    }
    if (!cursor || !path.has(cursor.id)) continue;
    const loop = [...path.keys()].slice(path.get(cursor.id));
    const message = "循环触发 · " + [...loop, cursor.id].map(id => enabled.get(id)!.name).join(" → ");
    for (const id of loop) issues.push({id, field:"followUp", message});
  }
}

export function storyEventIssues(project: CanonicalProject, rows: readonly StoryEventDraft[]): StoryEventIssue[] {
  if (!rows.length) return [];
  const sources = new Set(storyEventSources(project).map(source => storyBindingKey(source.binding)));
  const variables = webLayoutVariableValues(project.variables.variables);
  const ids = new Set<string>();
  const day = readActivityCalendar(project)?.day;
  const enabled = new Map(rows.filter(r=>r.enabled).map(r=>[r.id,r]));
  const issues: StoryEventIssue[] = [];
  for (const row of rows) {
    const add = (field: StoryEventIssue["field"], message: string) => issues.push({id:row.id, field, message});
    if (ids.has(row.id)) add("name","标识重复，请复制后删除重复项。");
    ids.add(row.id);
    if (!row.name.trim()) add("name","请填写事件名称。");
    if (!row.interaction) add("rule","请设置变量动作。");
    if (!(row.sceneId || row.targetId)) add("source","请选择关联对象。");
    else if (row.enabled && !sources.has(storyBindingKey(row))) add("source","找不到关联对象，请重新选择或停用。");
    if (!row.enabled) continue;
    if (row.once && (!/^[A-Za-z][A-Za-z0-9._:-]{0,127}$/.test(storyOnceId(row)) ||
        project.variables.variables.some(v=>v.id===storyOnceId(row)))) add("name","一次性标记不可用，请复制事件并移除原事件。");
    if (row.followUp && !enabled.has(row.followUp)) add("followUp","追加事件已停用或被删除，请重新选择。");
    if (!row.interaction) continue;
    const actions = webLayoutInteractionOperations(row.interaction);
    if (!actions.length || row.interaction.then !== "none" || row.interaction.event?.otherwise.then === "action")
      add("rule","需要配置变量动作并保留原剧情去向。");
    if (webLayoutInteractionConditions(row.interaction).some(rule=>typeof variables[rule.variableId] !== typeof rule.value))
      add("rule","判断变量缺失或类型改变，请重新选择。");
    if (day && actions.some(op=>day === op.variableId)) add("rule","不能改写日历天数，请通过日程推进日期。");
    if (actions.some(op=>typeof variables[op.variableId] !== (op.operation === "toggle" ? "boolean" : typeof op.value)))
      add("rule","结果变量缺失或类型改变，请重新选择。");
  }
  cycles(rows, enabled, issues);
  return issues;
}

export function storyEventProblem(project: CanonicalProject, rows: readonly StoryEvent[]): string | undefined {
  const issue = storyEventIssues(project,rows)[0];
  if (issue) return "玩法事件「" + rows.find(r=>r.id===issue.id)?.name + "」" + issue.message;
}

export interface StoryEventStep {row: StoryEvent; label: string; detail: string; linked: boolean}
type Update = {readonly variableId: string; readonly value: string | number | boolean};

// A follow-up bypasses only the physical trigger. A rule reached through several
// paths is evaluated once per input. Returning null discards the whole draft.
export function runStoryEvents<T extends Readonly<Record<string,unknown>>>(
  rows: readonly StoryEvent[], matches: (row:StoryEvent)=>boolean, variables: readonly JsonObject[],
  initial: T, apply: (previous:T, updates:readonly Update[])=>T, trace?: (step:StoryEventStep)=>void,
): T | null {
  const enabled = new Map(rows.filter(row=>row.enabled).map(row=>[row.id,row]));
  const visited = new Set<string>(), groups = new Map<string,string>();
  let result = initial;
  for (const root of enabled.values()) {
    if (!matches(root)) continue;
    const path = new Set<string>();
    let cursor: StoryEvent | undefined = root;
    while (cursor) {
      const row: StoryEvent = cursor;
      const linked = row !== root;
      const report = (label:string, detail:string) => trace?.({row, linked, label, detail});
      if (path.has(row.id)) return null;
      if (visited.has(row.id)) {
        report("跳过","本次操作已处理");
        break;
      }
      path.add(row.id);
      visited.add(row.id);
      const group = row.exclusive?.trim();
      if (row.once && result[storyOnceId(row)] === true) {
        report("跳过","本局已命中过");
        break;
      }
      if (group && groups.has(group)) {
        report("跳过","同组「" + groups.get(group) + "」已命中");
        break;
      }
      const plan = planWebLayoutInteraction(row.interaction, variables, result);
      if (!plan.ok) {
        report("失败",plan.message);
        return null;
      }
      const hit = plan.branch === "matched";
      const updates = hit && row.once ? [...plan.updates,{variableId:storyOnceId(row),value:true}] : plan.updates;
      if (updates.length) result = apply(result,updates);
      if (trace) {
        const format = (v:unknown)=>v===true ? "是" : v===false ? "否" : String(v);
        const detail = plan.actions.map(({operation,before,after})=>{
          const name = variables.find(v=>v.id===operation.variableId)?.name ?? operation.variableId;
          return name + "：" + format(before) + " → " + format(after);
        }).join("，");
        report(hit ? "命中" : "未满足", detail || "保持原值");
      }
      if (!hit) break;
      if (group) groups.set(group,row.name);
      if (!row.followUp) break;
      cursor = enabled.get(row.followUp);
      if (!cursor) return null;
    }
  }
  return result;
}
