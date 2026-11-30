import { isWebLayoutInteractionPresets, WEB_LAYOUT_INTERACTION_PRESET_LIMIT, WEB_LAYOUT_SURFACE_LABELS, readWebPlayerAppearance, type CanonicalProject, type JsonObject, type WebLayoutComponent, type WebLayoutConditionTarget, type WebLayoutInteractionPreset, type WebLayoutSurface } from "@world-studio/project-domain";
import { LAYOUT_CONDITION_TARGETS, layoutVariableReferences, layoutVariableMappingError, prepareLayoutInteractionReuse, type LayoutVariableMapping } from "./layout-interaction-reuse";
import { componentLabel } from "./layout-component-authoring";

export const INTERACTION_PRESET_LABELS = { condition: "条件组", actions: "动作组" } as const;
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const normalized = (value: string) => value.trim().toLocaleLowerCase();
export function interactionPresetComponent(preset: WebLayoutInteractionPreset): WebLayoutComponent {
  const base: WebLayoutComponent = { id: "layout_1", kind: "button", name: preset.name, text: "试验按钮", action: "preferences", assetId: "", fit: "contain", desktop: { anchor: "middle-left", x: 0, y: 0, width: 24, height: 16 }, mobile: null };
  return preset.kind === "condition" ? { ...base, conditions: { visible: preset.group } } : { ...base, interaction: preset.interaction };
}
export function interactionPresetError(preset: WebLayoutInteractionPreset, variables: readonly JsonObject[]): string {
  if (!isWebLayoutInteractionPresets([{ ...preset, id: "interaction_check" }])) return "请先修正名称和规则／操作参数，再保存或套用。";
  try { const refs = layoutVariableReferences(interactionPresetComponent(preset), variables); return layoutVariableMappingError(refs, variables, Object.fromEntries(refs.map(row => [row.id, row.id]))); }
  catch (error) { return (error as Error).message; }
}
export function saveInteractionPreset(library: readonly WebLayoutInteractionPreset[], source: WebLayoutInteractionPreset, name: string, mode: "copy" | "replace", replaceId?: string) {
  name = name.trim(); if (!name || name.length > 60) throw Error("组名称请输入1–60个字。");
  const named = library.find(row => normalized(row.name) === normalized(name)), identified = mode === "replace" && replaceId ? library.find(row => row.id === replaceId) : undefined;
  if (identified && named && identified.id !== named.id) throw Error("已有另一组使用此名称，请换一个名称或另存副本。");
  const existing = identified ?? named;
  if (existing && existing.kind !== source.kind && mode === "replace") throw Error("同名内容属于另一种组，请另取名称或另存副本。");
  if ((!existing || mode !== "replace") && library.length >= WEB_LAYOUT_INTERACTION_PRESET_LIMIT) throw Error(`工程最多保存${WEB_LAYOUT_INTERACTION_PRESET_LIMIT}组，请覆盖同名或移除不用的组。`);
  if (existing && mode === "copy") {
    const base = name;
    for (let n = 1; n <= WEB_LAYOUT_INTERACTION_PRESET_LIMIT + 1; n++) {
      const suffix = n === 1 ? " · 副本" : ` · 副本 ${n}`; name = base.slice(0, 60 - suffix.length) + suffix;
      if (!library.some(row => normalized(row.name) === normalized(name))) break;
    }
  }
  const id = existing && mode === "replace" ? existing.id : Array.from({ length: WEB_LAYOUT_INTERACTION_PRESET_LIMIT + 1 }, (_, n) => `interaction_${n + 1}`).find(id => !library.some(row => row.id === id))!;
  const preset = { ...clone(source), id, name } as WebLayoutInteractionPreset;
  const next = existing && mode === "replace" ? library.map(row => row.id === existing.id ? preset : row) : [...library, preset];
  if (!isWebLayoutInteractionPresets(next)) throw Error("请先修正条件或动作参数，库尚未改变。");
  return { preset, library: next };
}
export function captureInteractionPreset(component: WebLayoutComponent, kind: WebLayoutInteractionPreset["kind"], target: WebLayoutConditionTarget): WebLayoutInteractionPreset {
  if (kind === "condition") {
    const group = component.conditions?.[target]; if (!group) throw Error("所选组件没有这一用途的条件，请先设置或换一个用途。");
    return { id: "interaction_draft", name: `${componentLabel(component)} · 条件`.slice(0, 60), kind, group: clone(group) };
  }
  if (!component.interaction) throw Error("所选按钮尚未设置点击变量操作。");
  return { id: "interaction_draft", name: `${componentLabel(component)} · 动作`.slice(0, 60), kind, interaction: clone(component.interaction) };
}
export function applyInteractionPreset(preset: WebLayoutInteractionPreset, target: WebLayoutComponent, surface: WebLayoutSurface, variables: readonly JsonObject[], mapping: LayoutVariableMapping, purpose: WebLayoutConditionTarget, mode: "replace" | "append", then: "none" | "action"): WebLayoutComponent {
  if (!isWebLayoutInteractionPresets([{ ...preset, id: "interaction_check" }])) throw Error("条件组或动作组参数无效，请先修正。");
  let source = interactionPresetComponent(preset);
  if (preset.kind === "condition") source = { ...source, conditions: { [purpose]: preset.group } };
  return prepareLayoutInteractionReuse(source, target, surface, variables, { conditions: preset.kind === "condition" ? [purpose] : [], actions: preset.kind === "actions", actionMode: mode, then }, mapping);
}
export function interactionPresetStarters(variables: readonly JsonObject[]): readonly WebLayoutInteractionPreset[] {
  const number = variables.find(row => row.type === "number"), boolean = variables.find(row => row.type === "boolean"), text = variables.find(row => row.type === "string");
  const rows: WebLayoutInteractionPreset[] = [];
  if (number) {
    rows.push({ id: "interaction_builtin_threshold", name: "达到数值门槛", kind: "condition", group: { match: "all", rules: [{ variableId: String(number.id), operator: "gte", value: 50 }] } });
    rows.push({ id: "interaction_builtin_add", name: "增加数值", kind: "actions", interaction: { then: "none", operations: [{ variableId: String(number.id), operation: "add", value: 10 }] } });
    rows.push({ id: "interaction_builtin_reset", name: "重置数值", kind: "actions", interaction: { then: "none", operations: [{ variableId: String(number.id), operation: "set", value: 0 }] } });
  }
  if (boolean) {
    rows.push({ id: "interaction_builtin_unlock", name: "开关开启时", kind: "condition", group: { match: "all", rules: [{ variableId: String(boolean.id), operator: "eq", value: true }] } });
    rows.push({ id: "interaction_builtin_toggle", name: "切换开关", kind: "actions", interaction: { then: "none", operations: [{ variableId: String(boolean.id), operation: "toggle" }] } });
    rows.push({ id: "interaction_builtin_set", name: number ? "获得线索并增加数值" : "获得线索", kind: "actions", interaction: { then: "none", operations: [...(number ? [{ variableId: String(number.id), operation: "add" as const, value: 10 }] : []), { variableId: String(boolean.id), operation: "set", value: true }] } });
  }
  if (text) rows.push({ id: "interaction_builtin_route", name: "进入指定路线", kind: "condition", group: { match: "all", rules: [{ variableId: String(text.id), operator: "eq", value: String(text.defaultValue ?? "路线A").slice(0, 200) }] } });
  return rows;
}
const signature = (value: unknown): string => JSON.stringify(value, (_key, item: unknown) => item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
export interface InteractionPresetUsage { readonly key: string; readonly label: string; readonly surface: WebLayoutSurface; readonly componentId?: string; readonly templateId?: string; readonly purpose?: WebLayoutConditionTarget; }
/** These are content matches, not live links. Editing a preset never silently updates an instance. */
export function interactionPresetUsages(project: CanonicalProject, preset: WebLayoutInteractionPreset): readonly InteractionPresetUsage[] {
  const skin = readWebPlayerAppearance(project)?.skin, rows: InteractionPresetUsage[] = [];
  const add = (component: WebLayoutComponent, surface: WebLayoutSurface, prefix: string, templateId?: string) => {
    const purposes = preset.kind === "condition" ? LAYOUT_CONDITION_TARGETS.filter(purpose => component.conditions?.[purpose] && signature(component.conditions[purpose]) === signature(preset.group)) : component.interaction && signature(component.interaction) === signature(preset.interaction) ? [undefined] : [];
    for (const purpose of purposes) rows.push({ key: `${templateId ?? surface}:${component.id}:${purpose ?? "actions"}`, label: `${prefix} · ${componentLabel(component)}`, surface, ...(templateId ? { templateId } : { componentId: component.id }), ...(purpose ? { purpose } : {}) });
  };
  for (const surface of Object.keys(WEB_LAYOUT_SURFACE_LABELS) as WebLayoutSurface[]) for (const component of skin?.layout?.[surface]?.components ?? []) add(component, surface, WEB_LAYOUT_SURFACE_LABELS[surface]);
  for (const template of skin?.componentTemplates ?? []) add(template.component, template.surface, `模板：${template.name}`, template.id);
  return rows;
}
