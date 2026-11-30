import { resolveWebLayoutAppearanceState, webLayoutAppearanceStateVariableIds, resolveWebLayoutImage, webLayoutImageStateVariableIds, resolveWebLayoutMeter, resolveWebLayoutText, evaluateWebLayoutCondition, webLayoutConditionVariableIds, webLayoutVariableActionIds, webLayoutVariableValues, type CanonicalProject, type WebLayoutComponent, type WebLayoutVariableValues } from "@world-studio/project-domain";
import { variableOptionLabels } from "./variable-option-labels";
import { useEffect, useRef, useState } from "react";
import "./styles/layout-conditions.css";

export function LayoutStateExperiment({ components, project, overrides, onChange, summaryInDialog = false }: {
  components: readonly WebLayoutComponent[]; project: CanonicalProject; overrides: WebLayoutVariableValues; onChange: (values: WebLayoutVariableValues) => void;
  summaryInDialog?: boolean;
}) {
  const [open, setOpen] = useState(false), [draft, setDraft] = useState<WebLayoutVariableValues>({});
  const dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const references = (row: WebLayoutComponent) => [...webLayoutConditionVariableIds(row.conditions), ...webLayoutVariableActionIds(row.interaction), ...(row.textBinding ? [row.textBinding.variableId] : []), ...(row.meter?.variableId ? [row.meter.variableId] : []), ...webLayoutImageStateVariableIds(row.imageStates), ...webLayoutAppearanceStateVariableIds(row.appearanceStates)];
  const rows = components.filter(row => references(row).length), ids = [...new Set(rows.flatMap(references))];
  if (!ids.length) return null;
  const variables = project.variables.variables.filter(row => ids.includes(String(row.id))), labels = variableOptionLabels(variables), defaults = webLayoutVariableValues(project.variables.variables), values = webLayoutVariableValues(project.variables.variables, { ...defaults, ...(open ? draft : overrides) });
  const missing = ids.filter(id => !variables.some(row => row.id === id));
  const setValue = (id: string, value: string | number | boolean) => setDraft(current => ({ ...current, [id]: value }));
  const close = () => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true })); };
  const results = (context: string) => <ul className="layout-state-results" aria-label={context}>{rows.map(row => <li key={row.id}><strong>{row.name ?? row.text}</strong>：{status(row, "visible", "显示", "隐藏")}{row.hidden ? "（图层已隐藏）" : row.visibility && row.visibility !== "all" ? "（受设备限制）" : ""}{row.kind === "button" ? ` · ${status(row, "enabled", "可用", "禁用")} · ${status(row, "selected", "选中", "未选中")}` : ""}{row.appearanceStates && <> · 外观：{resolveWebLayoutAppearanceState(row, values).name}{resolveWebLayoutAppearanceState(row, values).invalid ? "（变量待修复）" : ""}</>}{row.imageStates && <> · 图片：{resolveWebLayoutImage(row, values).name}{resolveWebLayoutImage(row, values).invalid ? "（变量待修复）" : ""}</>}{row.meter && <> · 进度：{resolveWebLayoutMeter(row.meter, row.text, values).text} · {Math.round(resolveWebLayoutMeter(row.meter, row.text, values).ratio * 100)}%</>}{row.textBinding && <> · 文字：{resolveWebLayoutText(row, values) || "（空文字）"}</>}</li>)}</ul>;
  const status = (row: WebLayoutComponent, target: "visible" | "enabled" | "selected", yes: string, no: string) => {
    const result = row.conditions?.[target] ? evaluateWebLayoutCondition(row.conditions[target], values) : target !== "selected";
    return result === null ? `${no}（变量待修复）` : result ? yes : no;
  };
  return <section className="layout-state-experiment" data-summary-in-dialog={summaryInDialog} aria-label="界面状态试验入口"><header><button ref={trigger} type="button" aria-haspopup="dialog" aria-label="状态试验 · 切换变量看界面" onClick={() => { setDraft({ ...overrides }); setOpen(true); }}>{summaryInDialog ? "状态试验" : "状态试验 · 切换变量看界面"}</button>{!summaryInDialog && <><small>{Object.keys(overrides).length ? "使用临时测试值" : "使用作品初始值"}</small>{Object.keys(overrides).length > 0 && <button type="button" onClick={() => onChange({})}>恢复全部初始测试值</button>}</>}</header>
    {!open && !summaryInDialog && <details className="layout-state-summary"><summary>查看文字与条件结果 · {rows.length} 个组件</summary>{results("界面条件试验结果")}</details>}
    {open && <dialog ref={dialog} className="layout-state-experiment-dialog" aria-label="界面状态试验" onCancel={event => { event.preventDefault(); close(); }}><header><h3>切换状态，看看界面如何响应</h3><button type="button" onClick={close}>取消试验修改</button></header>
    <p>只影响界面预览，不修改剧情初始值、游戏变量或存档。调整后“应用测试值并查看”，返回静音画面。正式标题使用初始值，阅读界面使用当前剧情值。</p>
    <div className="layout-state-test-values">{variables.map(variable => {
      const id = String(variable.id), value = Object.hasOwn(draft, id) ? draft[id] : defaults[id], name = String(variable.name ?? id);
      return <label key={id}>{labels[id]}{variable.type === "boolean" ? <select aria-label={`测试变量：${name}`} value={String(value)} onChange={event => setValue(id, event.target.value === "true")}><option value="true">开启（true）</option><option value="false">关闭（false）</option></select> : <input aria-label={`测试变量：${name}`} type={variable.type === "number" ? "number" : "text"} step="any" value={typeof value === "number" && !Number.isFinite(value) ? "" : String(value ?? "")} onChange={event => setValue(id, variable.type === "number" ? event.target.value === "" ? NaN : Number(event.target.value) : event.target.value)} />}<small>作品初始值：{String(defaults[id] ?? "不可用")}{Object.hasOwn(draft, id) ? " · 使用测试值" : ""}</small>{typeof value === "number" && !Number.isFinite(value) && <small role="alert">请输入有限数值。</small>}</label>;
    })}</div>
    {missing.length > 0 && <p role="alert">引用的变量已缺失：{missing.join("、")}。请到组件的变量文字、状态与条件或点击动作重新选择；修复前文字使用回退内容，对应用途或动作不生效。</p>}
    {results("待应用条件试验结果")}
    <footer><button type="button" onClick={() => setDraft({})}>重置本次试验值</button><button type="button" disabled={Object.values(draft).some(value => typeof value === "number" && !Number.isFinite(value))} onClick={() => { onChange(draft); close(); }}>应用测试值并查看</button></footer></dialog>}
  </section>;
}
