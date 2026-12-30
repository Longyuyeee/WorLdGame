import { useEffect, useState } from "react";
import { WEB_LAYOUT_CONDITION_LABELS, WEB_LAYOUT_CONDITION_OPERATORS, evaluateWebLayoutCondition, webLayoutVariableValues, type CanonicalProject, type WebLayoutComponent, type WebLayoutComponentConditions, type WebLayoutConditionGroup, type WebLayoutConditionRule, type WebLayoutConditionTarget } from "@world-studio/project-domain";
import { variableOptionLabels } from "./variable-option-labels";
import "./styles/layout-conditions.css";

export function LayoutComponentConditionSettings({ component, project, onChange, onEditSelected, initialTarget, groupOnly = false, groupDescription, previewHint = '在真实预览的“状态试验”中切换测试值。' }: {
  component: WebLayoutComponent | Pick<WebLayoutComponent,"id"|"kind"|"conditions">; project: CanonicalProject; onChange: (conditions: WebLayoutComponentConditions | undefined) => void; onEditSelected?: (() => void) | undefined; initialTarget?: WebLayoutConditionTarget | undefined;
  groupOnly?: boolean; groupDescription?: string; previewHint?: string;
}) {
  const [target, setTarget] = useState<WebLayoutConditionTarget>(initialTarget ?? "visible");
  useEffect(() => { setTarget(initialTarget ?? "visible"); }, [component.id, initialTarget]);
  const active = component.kind === "button" ? target : "visible", conditions = component.conditions ?? {}, group = conditions[active];
  const variables = project.variables.variables.filter(row => ["number", "boolean", "string"].includes(String(row.type))), labels = variableOptionLabels(variables);
  const values = webLayoutVariableValues(variables), initial = (id?: string): WebLayoutConditionRule => {
    const variable = variables.find(row => row.id === id) ?? variables[0];
    return { variableId: String(variable?.id ?? ""), operator: "eq", value: values[String(variable?.id)] ?? (variable?.type === "boolean" ? false : variable?.type === "number" ? 0 : "") };
  };
  const change = (next: WebLayoutConditionGroup | undefined) => { const result = { ...conditions }; if (next) result[active] = next; else delete result[active]; onChange(Object.keys(result).length ? result : undefined); };
  const edit = (index: number, patch: Partial<Pick<WebLayoutConditionRule, "variableId" | "operator" | "value">>) => group && change({ ...group, rules: group.rules.map((rule, i) => i === index ? { ...rule, ...patch } : rule) });
  const result = group ? evaluateWebLayoutCondition(group, values) : active !== "selected";
  return <section className="layout-conditions" aria-label="所选组件状态条件">
    <p>{groupOnly ? groupDescription ?? "编辑这一组判断规则。套用时再选择控制显示、可用或选中。" : "让界面响应剧情变量。这里控制显示、可用与选中；不会修改变量或替换按钮原动作。"}</p>
    {!groupOnly && <nav aria-label="条件用途" className="layout-condition-targets">{Object.entries(WEB_LAYOUT_CONDITION_LABELS).filter(([id]) => component.kind === "button" || id === "visible").map(([id, label], i) => <button key={id} type="button" aria-label={label} aria-pressed={active === id} onClick={() => setTarget(id as WebLayoutConditionTarget)}><span aria-hidden="true">{["◉", "↗", "✓"][i]}</span>{label}<small>{conditions[id as WebLayoutConditionTarget] ? "已设条件" : id === "selected" ? "默认不选中" : "始终"}</small></button>)}</nav>}
    {!groupOnly && <label className="layout-condition-switch"><input type="checkbox" aria-label="按条件控制当前用途" checked={!!group} disabled={!group && !variables.length} onChange={event => change(event.target.checked ? { match: "all", rules: [initial()] } : undefined)} />{WEB_LAYOUT_CONDITION_LABELS[active]}：按条件控制</label>}
    {!variables.length && <p role="status">还没有可用变量。先从作品名称菜单进入“章节与角色→变量”，添加数值、开关或文本变量，再回这里选择。已有缺失条件仍可关闭。</p>}
    {group && <>
      <label>匹配方式<select aria-label="条件匹配方式" value={group.match} onChange={event => change({ ...group, match: event.target.value as "all" | "any" })}><option value="all">全部满足（并且）</option><option value="any">任一满足（或者）</option></select></label>
      <ol className="layout-condition-rules" aria-label="当前用途条件列表">{group.rules.map((rule, index) => {
        const variable = variables.find(row => row.id === rule.variableId), invalid = !variable || variable.type !== typeof rule.value;
        return <li key={index}><strong>条件 {index + 1}</strong><label>剧情变量<select aria-label={`条件${index + 1}变量`} value={rule.variableId} onChange={event => edit(index, initial(event.target.value))}>{!variable && <option value={rule.variableId}>缺失变量：{rule.variableId}</option>}{variables.map(row => <option key={String(row.id)} value={String(row.id)}>{labels[String(row.id)]}</option>)}</select></label>
          <div className="layout-condition-comparison"><label>比较<select aria-label={`条件${index + 1}比较`} value={rule.operator} onChange={event => edit(index, { operator: event.target.value as WebLayoutConditionRule["operator"] })}>{Object.entries(WEB_LAYOUT_CONDITION_OPERATORS).filter(([id]) => ["eq", "ne"].includes(id) || typeof rule.value === "number").map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label>比较值{typeof rule.value === "boolean" ? <select aria-label={`条件${index + 1}比较值`} value={String(rule.value)} onChange={event => edit(index, { value: event.target.value === "true" })}><option value="true">开启（true）</option><option value="false">关闭（false）</option></select> : <input aria-label={`条件${index + 1}比较值`} type={typeof rule.value === "number" ? "number" : "text"} step="any" maxLength={200} value={typeof rule.value === "number" && !Number.isFinite(rule.value) ? "" : rule.value} onChange={event => edit(index, { value: typeof rule.value === "number" ? event.target.value === "" ? NaN : Number(event.target.value) : event.target.value })} />}</label></div>
          {invalid && <p role="alert">变量缺失或类型已改变。请重新选择变量；修复前此用途不生效。</p>}
          <div className="layout-condition-row-actions"><button type="button" disabled={group.rules.length >= 8} onClick={() => change({ ...group, rules: [...group.rules, { ...rule }] })}>复制条件{index + 1}</button><button type="button" disabled={group.rules.length === 1} onClick={() => change({ ...group, rules: group.rules.filter((_, i) => i !== index) })}>删除条件{index + 1}</button>{groupOnly && <><button type="button" disabled={index === 0} onClick={() => { const rules = [...group.rules]; [rules[index - 1], rules[index]] = [rules[index]!, rules[index - 1]!]; change({ ...group, rules }); }}>上移条件{index + 1}</button><button type="button" disabled={index === group.rules.length - 1} onClick={() => { const rules = [...group.rules]; [rules[index + 1], rules[index]] = [rules[index]!, rules[index + 1]!]; change({ ...group, rules }); }}>下移条件{index + 1}</button></>}</div>
        </li>;
      })}</ol>
      <button type="button" disabled={!variables.length || group.rules.length >= 8} onClick={() => change({ ...group, rules: [...group.rules, initial()] })}>添加条件 · {group.rules.length}/8</button>
    </>}
    <p className="layout-condition-result" role="status">按作品初始值：{result === null ? "变量缺失或类型不符，请修复" : groupOnly ? result ? "满足" : "不满足" : active === "visible" ? result ? "显示" : "隐藏" : active === "enabled" ? result ? "可用" : "禁用" : result ? "选中" : "未选中"}。{previewHint}</p>
    {active === "selected" && onEditSelected && <button type="button" onClick={onEditSelected}>编辑选中状态外观</button>}
    {!groupOnly && <small>显示条件仍受图层隐藏和设备限制；可用条件不能开启当前页面不支持的动作。选中只改变表现，不会自动切换变量。无选中覆盖时继承普通外观。</small>}
  </section>;
}
