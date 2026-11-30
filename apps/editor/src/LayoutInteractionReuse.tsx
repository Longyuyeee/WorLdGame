import { useMemo, useState } from "react";
import { WEB_LAYOUT_ACTION_LABELS, WEB_LAYOUT_CONDITION_LABELS, WEB_LAYOUT_CONDITION_OPERATORS, WEB_LAYOUT_VARIABLE_ACTION_LABELS, type CanonicalProject, type WebLayoutComponent, type WebLayoutComponentTemplate, type WebLayoutConditionTarget, type WebLayoutSurface } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { componentLabel } from "./layout-component-authoring";
import { LAYOUT_CONDITION_TARGETS, layoutInteractionSelection, layoutVariableReferences, prepareLayoutInteractionReuse, suggestLayoutVariableMapping, type LayoutInteractionReuseOptions } from "./layout-interaction-reuse";
import { LayoutVariableMappingFields } from "./LayoutVariableMapping";
import { layoutComponentPreviewProject } from "./layout-component-preview";
import { PlayerSkinPreview } from "./player-skin-preview";

export function LayoutInteractionReuse({ template, target, surface, project, previewProject, reader, onApply }: {
  template: WebLayoutComponentTemplate; target: WebLayoutComponent; surface: WebLayoutSurface; project: CanonicalProject; previewProject: CanonicalProject | null; reader: AssetLibraryReader | null;
  onApply: (component: WebLayoutComponent) => void;
}) {
  const available = LAYOUT_CONDITION_TARGETS.filter(purpose => template.component.conditions?.[purpose] && (purpose === "visible" || target.kind === "button"));
  const actionsAvailable = target.kind === "button" && !!template.component.interaction;
  const [options, setOptions] = useState<LayoutInteractionReuseOptions>({ conditions: [], actions: false, actionMode: "replace", then: template.component.interaction?.then ?? "none" });
  const [mapping, setMapping] = useState(() => { try { return suggestLayoutVariableMapping(layoutVariableReferences(template.component, project.variables.variables), project.variables.variables); } catch { return {}; } });
  const [comparison, setComparison] = useState("after"), [message, setMessage] = useState("");
  const result = useMemo(() => {
    try {
      const references = layoutVariableReferences(layoutInteractionSelection(template.component, options), project.variables.variables);
      let component: WebLayoutComponent | undefined, error = "";
      try { component = prepareLayoutInteractionReuse(template.component, target, surface, project.variables.variables, options, mapping); } catch (e) { error = (e as Error).message; }
      let preview: CanonicalProject | null = null;
      if (previewProject && (component || comparison === "before")) preview = layoutComponentPreviewProject(previewProject, { ...template, name: componentLabel(target), surface, component: comparison === "before" ? target : component! }, surface, target.action);
      return { references, component, preview, error };
    } catch (e) { return { references: [], component: undefined, preview: null, error: (e as Error).message }; }
  }, [template, target, surface, project, previewProject, options, mapping, comparison]);
  const edit = (patch: Partial<LayoutInteractionReuseOptions>) => { setOptions(previous => ({ ...previous, ...patch })); setMessage(""); };
  const variableName = (id: string) => String(project.variables.variables.find(row => row.id === id)?.name ?? id);
  return <section className="layout-interaction-reuse" aria-label="条件与动作局部复用"><div className="layout-template-inspector">
    <h4>把规则用到“{componentLabel(target)}”</h4><p>选择需要的部分，右侧查看套用结果；目标的文字、位置、外观和动效保留。</p>
    <fieldset><legend>复用哪些条件</legend>{available.map(purpose => <div className="layout-reuse-rule" key={purpose}><label className="layout-reuse-check" key={purpose}><input type="checkbox" aria-label={`复用条件：${WEB_LAYOUT_CONDITION_LABELS[purpose]}`} checked={options.conditions.includes(purpose)} onChange={event => edit({ conditions: event.target.checked ? [...options.conditions, purpose] : options.conditions.filter(row => row !== purpose) })} />{WEB_LAYOUT_CONDITION_LABELS[purpose]} · {template.component.conditions![purpose]!.rules.length} 条{target.conditions?.[purpose] ? "，替换目标这一组" : "，添加这一组"}</label><small>{template.component.conditions![purpose]!.match === "all" ? "全部满足：" : "任一满足："}{template.component.conditions![purpose]!.rules.map(row => `${variableName(row.variableId)} ${WEB_LAYOUT_CONDITION_OPERATORS[row.operator]} ${JSON.stringify(row.value)}`).join("；")}</small></div>)}{!available.length && <p>此模板没有可用于目标的条件。</p>}</fieldset>
    <fieldset><legend>复用点击变量操作</legend>{actionsAvailable ? <><label className="layout-reuse-check"><input type="checkbox" aria-label="复用点击变量操作" checked={options.actions} onChange={event => edit({ actions: event.target.checked })} />{template.component.interaction!.operations.length} 项操作</label><ol className="layout-reuse-operations">{template.component.interaction!.operations.map((row, index) => <li key={index}>{variableName(row.variableId)} · {WEB_LAYOUT_VARIABLE_ACTION_LABELS[row.operation]}{"value" in row ? ` ${JSON.stringify(row.value)}` : ""}</li>)}</ol>{options.actions && <><label>套用方式<select aria-label="点击操作套用方式" value={options.actionMode} onChange={event => edit({ actionMode: event.target.value as "replace" | "append" })}><option value="replace">替换目标的变量操作</option><option value="append">接在目标现有操作后面</option></select></label><label>全部操作完成后<select aria-label="复用操作完成后" value={options.then} onChange={event => edit({ then: event.target.value as "none" | "action" })}><option value="none">留在当前页面</option><option value="action">执行目标原动作：{WEB_LAYOUT_ACTION_LABELS[target.action]}</option></select></label><small>目标现有 {target.interaction?.operations.length ?? 0} 项；来源 {template.component.interaction!.operations.length} 项，最多合计 8 项。</small></>}</> : <p>此模板或所选组件没有可复用的按钮变量操作。</p>}</fieldset>
    <LayoutVariableMappingFields references={result.references} variables={project.variables.variables} mapping={mapping} onChange={next => { setMapping(next); setMessage(""); }} />
    {target.motion?.emphasis?.trigger === "condition" && options.conditions.includes(target.motion.emphasis.condition!.target as WebLayoutConditionTarget) && <p>目标强调动效使用这组条件，套用后会按新规则触发。</p>}
    {result.error && <p role="status">{result.error}</p>}{message && <p role="alert">{message}</p>}
    <button type="button" disabled={!result.component} onClick={() => { if (result.component) { try { onApply(result.component); } catch (e) { setMessage((e as Error).message); } } }}>应用所选条件与动作</button><small>应用到外观草稿，可撤销；再应用外观并保存工程。</small>
  </div><section className="layout-template-real-preview" aria-label="局部复用真实预览"><label>预览对照<select aria-label="局部复用预览对照" value={comparison} onChange={event => setComparison(event.target.value)}><option value="after">套用后的目标组件</option><option value="before">套用前的目标组件</option></select></label><p>预览内可试点按钮与改变变量值，确认条件和操作；变量试值只用于预览。</p><PlayerSkinPreview project={result.preview} reader={reader} surface={surface} setSurface={() => {}} fixedSurface allowStop /></section></section>;
}
