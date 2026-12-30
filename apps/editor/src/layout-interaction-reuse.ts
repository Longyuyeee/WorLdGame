import { isWebLayoutComponent, WEB_LAYOUT_CONDITION_LABELS, webLayoutInteractionConditions, webLayoutInteractionOperations, type JsonObject, type WebLayoutComponent, type WebLayoutConditionTarget, type WebLayoutSurface } from "@world-studio/project-domain";

export type LayoutVariableType = "number" | "boolean" | "string";
export interface LayoutVariableReference { readonly id: string; readonly name: string; readonly type: LayoutVariableType; }
export type LayoutVariableMapping = Readonly<Record<string, string>>;
export const LAYOUT_VARIABLE_TYPE_LABELS = { number: "数值", boolean: "开关", string: "文本" } as const;
export const LAYOUT_CONDITION_TARGETS = Object.keys(WEB_LAYOUT_CONDITION_LABELS) as WebLayoutConditionTarget[];
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Only the selected references travel; definitions, defaults and story values stay in their project. */
export function layoutVariableReferences(component: Pick<WebLayoutComponent, "conditions" | "interaction" | "textBinding" | "meter" | "imageStates" | "appearanceStates">, variables: readonly JsonObject[] = []): LayoutVariableReference[] {
  const found = new Map<string, LayoutVariableType>();
  const add = (id: string, type: LayoutVariableType) => {
    if (found.has(id) && found.get(id) !== type) throw Error(`变量“${id}”被用于不同类型，请先修正来源条件、点击动作或变量文字。`);
    found.set(id, type);
  };
  for (const target of LAYOUT_CONDITION_TARGETS) for (const rule of component.conditions?.[target]?.rules ?? []) add(rule.variableId, typeof rule.value as LayoutVariableType);
  for (const rule of webLayoutInteractionConditions(component.interaction)) add(rule.variableId, typeof rule.value as LayoutVariableType);
  for (const row of webLayoutInteractionOperations(component.interaction)) add(row.variableId, row.operation === "toggle" ? "boolean" : row.operation === "set" ? typeof row.value as LayoutVariableType : "number");
  if (component.textBinding) add(component.textBinding.variableId, component.textBinding.type);
  if (component.meter?.variableId) add(component.meter.variableId, "number");
  for (const state of component.imageStates?.rules ?? []) for (const rule of state.when.rules) add(rule.variableId, typeof rule.value as LayoutVariableType);
  for (const state of component.appearanceStates?.rules ?? []) for (const rule of state.when.rules) add(rule.variableId, typeof rule.value as LayoutVariableType);
  return [...found].map(([id, type]) => ({ id, type, name: String(variables.find(row => row.id === id)?.name ?? id).slice(0, 200) || id }));
}
export function suggestLayoutVariableMapping(references: readonly LayoutVariableReference[], variables: readonly JsonObject[]): LayoutVariableMapping {
  return Object.fromEntries(references.map(reference => {
    const compatible = variables.filter(row => row.type === reference.type && typeof row.id === "string");
    const sameId = compatible.find(row => row.id === reference.id), sameName = compatible.filter(row => row.name === reference.name);
    return [reference.id, String(sameId?.id ?? (sameName.length === 1 ? sameName[0]!.id : ""))];
  }));
}
export function layoutVariableMappingError(references: readonly LayoutVariableReference[], variables: readonly JsonObject[], mapping: LayoutVariableMapping): string {
  const used = new Set<string>();
  for (const reference of references) {
    const id = Object.hasOwn(mapping, reference.id) ? mapping[reference.id] : "", variable = variables.find(row => row.id === id);
    if (!variable || variable.type !== reference.type) return `请为“${reference.name}”选择当前作品的${LAYOUT_VARIABLE_TYPE_LABELS[reference.type]}变量。`;
    if (used.has(id!)) return "不同来源变量需要分别对应，不能合并到同一个变量。";
    used.add(id!);
  }
  return "";
}
export function mapVariableActions(interaction: NonNullable<WebLayoutComponent["interaction"]>, mapping: LayoutVariableMapping) {
  const remap = <T extends { readonly variableId: string }>(row: T) => ({ ...row, variableId: mapping[row.variableId]! });
  const { event } = interaction;
  return { ...interaction, operations: interaction.operations.map(remap),
    ...(event ? { event: { ...event, groups: event.groups.map(group => ({ ...group, rules: group.rules.map(remap) })),
      otherwise: { ...event.otherwise, operations: event.otherwise.operations.map(remap) } } } : {}) };
}
export function remapLayoutInteraction(component: WebLayoutComponent, references: readonly LayoutVariableReference[], variables: readonly JsonObject[], mapping: LayoutVariableMapping): WebLayoutComponent {
  const error = layoutVariableMappingError(references, variables, mapping); if (error) throw Error(error);
  const next = { ...clone(component) };
  if (next.conditions) next.conditions = Object.fromEntries(LAYOUT_CONDITION_TARGETS.flatMap(target => {
    const group = next.conditions?.[target]; return group ? [[target, { ...group, rules: group.rules.map(row => ({ ...row, variableId: mapping[row.variableId]! })) }]] : [];
  }));
  if (next.interaction) next.interaction = mapVariableActions(next.interaction, mapping);
  if (next.textBinding) next.textBinding = { ...next.textBinding, variableId: mapping[next.textBinding.variableId]! };
  if (next.meter?.variableId) next.meter = { ...next.meter, variableId: mapping[next.meter.variableId]! };
  if (next.imageStates) next.imageStates = { ...next.imageStates, rules: next.imageStates.rules.map(row => ({ ...row, when: { ...row.when, rules: row.when.rules.map(rule => ({ ...rule, variableId: mapping[rule.variableId]! })) } })) };
  if (next.appearanceStates) next.appearanceStates = { rules: next.appearanceStates.rules.map(row => ({ ...row, when: { ...row.when, rules: row.when.rules.map(rule => ({ ...rule, variableId: mapping[rule.variableId]! })) } })) };
  return next;
}
export function withoutLayoutInteraction(component: WebLayoutComponent): WebLayoutComponent {
  const next = { ...clone(component) }; delete next.conditions; delete next.interaction; delete next.textBinding; delete next.imageStates; delete next.appearanceStates; if (next.meter) next.meter = { ...next.meter, variableId: "" };
  if (next.motion?.emphasis?.trigger === "condition") { const motion = { ...next.motion }; delete motion.emphasis; if (Object.keys(motion).length) next.motion = motion; else delete next.motion; }
  return next;
}
export interface LayoutInteractionReuseOptions {
  readonly conditions: readonly WebLayoutConditionTarget[];
  readonly actions: boolean;
  readonly actionMode: "replace" | "append";
  readonly then: "none" | "action";
}
export function layoutInteractionSelection(source: WebLayoutComponent, options: LayoutInteractionReuseOptions): WebLayoutComponent {
  const next = { ...clone(source) }; delete next.conditions; delete next.interaction; delete next.textBinding; delete next.imageStates; delete next.appearanceStates; if (next.meter) next.meter = { ...next.meter, variableId: "" };
  const conditions = Object.fromEntries(options.conditions.flatMap(target => source.conditions?.[target] ? [[target, source.conditions[target]]] : []));
  if (Object.keys(conditions).length) next.conditions = conditions;
  if (options.actions && source.interaction) next.interaction = clone(source.interaction);
  return next;
}
export function prepareLayoutInteractionReuse(source: WebLayoutComponent, target: WebLayoutComponent, surface: WebLayoutSurface, variables: readonly JsonObject[], options: LayoutInteractionReuseOptions, mapping: LayoutVariableMapping): WebLayoutComponent {
  if (!options.conditions.length && !options.actions) throw Error("请选择要复用的条件或点击动作。");
  for (const purpose of options.conditions) {
    if (!source.conditions?.[purpose]) throw Error("来源模板没有这组条件。");
    if (purpose !== "visible" && target.kind !== "button") throw Error("可用与选中条件只能套用到功能按钮。");
  }
  if (options.actions && (target.kind !== "button" || !source.interaction)) throw Error("请选择带有点击变量动作的来源和目标按钮。");
  const selection = layoutInteractionSelection(source, options), references = layoutVariableReferences(selection), mapped = remapLayoutInteraction(selection, references, variables, mapping), next = { ...clone(target) };
  if (mapped.conditions) next.conditions = { ...next.conditions, ...mapped.conditions };
  if (mapped.interaction) {
    if (options.actionMode === "append" && (mapped.interaction.event || target.interaction?.event)) {
      throw Error("按钮事件包含两条分支，请选择整条替换。");
    }
    const operations = [...(options.actionMode === "append" ? target.interaction?.operations ?? [] : []), ...mapped.interaction.operations];
    if (operations.length > 8) throw Error("合并后超过 8 项点击操作，请改为替换或先精简动作。");
    next.interaction = { ...mapped.interaction, then: options.then, operations };
  }
  if (!isWebLayoutComponent(next, surface)) throw Error("套用后的组件参数不受支持，当前组件未改变。");
  return next;
}
