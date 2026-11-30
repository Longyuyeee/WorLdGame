import { defaultWebLayoutTextBinding, resolveWebLayoutText, webLayoutVariableValues, type CanonicalProject, type WebLayoutComponent, type WebLayoutTextBinding } from "@world-studio/project-domain";
import { variableOptionLabels } from "./variable-option-labels";
import "./styles/layout-text-binding.css";

/** Shared by page instances and templates; only content fields change. */
export function LayoutTextBindingSettings({ component, project, onChange, showText = false }: {
  component: WebLayoutComponent; project: CanonicalProject; onChange: (component: WebLayoutComponent) => void; showText?: boolean;
}) {
  if (component.kind === "image") return null;
  const binding = component.textBinding, variables = project.variables.variables.filter(row => ["number", "boolean", "string"].includes(String(row.type))), labels = variableOptionLabels(variables);
  const variable = binding && variables.find(row => row.id === binding.variableId), invalid = !!binding && (!variable || variable.type !== binding.type);
  const setBinding = (next: WebLayoutTextBinding | undefined) => { const result = { ...component }; if (next) result.textBinding = next; else delete result.textBinding; onChange(result); };
  const choose = (id: string) => {
    const next = variables.find(row => row.id === id); if (!next) return;
    const type = next.type as WebLayoutTextBinding["type"];
    setBinding(binding?.type === type ? { ...binding, variableId: id } : { ...defaultWebLayoutTextBinding(id, type), prefix: binding?.prefix ?? "", suffix: binding?.suffix ?? "" });
  };
  const presets = binding?.type === "number" ? [["score", "好感／积分"], ["count", "线索数量"], ["percent", "完成百分比"]] : binding?.type === "boolean" ? [["clue", "线索状态"], ["unlock", "解锁状态"]] : [["route", "当前路线"], ["name", "玩家姓名"]];
  const preset = (id: string) => {
    if (!binding) return;
    const base = { ...defaultWebLayoutTextBinding(binding.variableId, binding.type) };
    if (base.type === "number") setBinding({ ...base, prefix: id === "score" ? `${String(variable?.name ?? "好感度")}：` : id === "count" ? "线索：" : "完成度：", suffix: id === "count" ? " 条" : "", format: id === "percent" ? "percent" : "decimal" });
    else if (base.type === "boolean") setBinding({ ...base, prefix: id === "clue" ? "线索：" : "", trueText: id === "clue" ? "已获得" : "已解锁", falseText: id === "clue" ? "未获得" : "未解锁" });
    else setBinding({ ...base, prefix: id === "name" ? "你好，" : "当前路线：" });
  };
  return <section className="layout-text-binding" aria-label="变量文字设置">
    {showText && <label>{binding ? "变量不可用时的回退文字" : "组件文字"}<textarea aria-label="模板组件文字" maxLength={component.kind === "button" ? 48 : 200} value={component.text} onChange={event => onChange({ ...component, text: event.target.value })} /></label>}
    <label className="layout-text-binding-switch"><input type="checkbox" aria-label="用变量生成文字" checked={!!binding} disabled={!binding && !variables.length} onChange={event => event.target.checked ? choose(String(variables[0]?.id)) : setBinding(undefined)} />用变量生成{component.kind === "button" ? "按钮文案" : "文字"}</label>
    {!variables.length && <p>先到“章节与角色→变量”添加好感度、路线或线索开关，再选择要显示的内容。</p>}
    {binding && <>
      <label>显示哪个变量<select aria-label="文字绑定变量" value={binding.variableId} onChange={event => choose(event.target.value)}>{!variable && <option value={binding.variableId}>缺失的变量</option>}{variables.map(row => <option key={String(row.id)} value={String(row.id)}>{labels[String(row.id)]}</option>)}</select></label>
      {invalid && <p role="alert">变量已缺失或类型改变，游戏将显示回退文字。请重新选择变量。</p>}
      {invalid && variable && <button type="button" onClick={() => choose(String(variable.id))}>按变量当前类型修复</button>}
      <div className="layout-text-binding-presets" aria-label="变量文字起点">{presets.map(([id, name]) => <button key={id} type="button" onClick={() => preset(id!)}>套用{name}文案</button>)}</div>
      <div className="layout-text-binding-fields"><label>前缀<input aria-label="变量文字前缀" maxLength={80} value={binding.prefix} onChange={event => setBinding({ ...binding, prefix: event.target.value })} /></label><label>后缀<input aria-label="变量文字后缀" maxLength={80} value={binding.suffix} onChange={event => setBinding({ ...binding, suffix: event.target.value })} /></label></div>
      {binding.type === "number" && <><div className="layout-text-binding-fields"><label>数值显示<select aria-label="变量数值格式" value={binding.format} onChange={event => setBinding({ ...binding, format: event.target.value as "decimal" | "percent" })}><option value="decimal">普通数值</option><option value="percent">百分比（0.75 → 75%）</option></select></label><label>小数位数<select aria-label="变量文字小数位数" value={binding.digits} onChange={event => setBinding({ ...binding, digits: Number(event.target.value) })}>{[0, 1, 2, 3].map(value => <option key={value} value={value}>{value} 位</option>)}</select></label></div><label className="layout-text-binding-switch"><input aria-label="变量文字千位分隔" type="checkbox" checked={binding.grouping} onChange={event => setBinding({ ...binding, grouping: event.target.checked })} />千位分隔（1,234）</label></>}
      {binding.type === "boolean" && <div className="layout-text-binding-fields"><label>开启时显示<input aria-label="变量开启文字" maxLength={80} value={binding.trueText} onChange={event => setBinding({ ...binding, trueText: event.target.value })} /></label><label>关闭时显示<input aria-label="变量关闭文字" maxLength={80} value={binding.falseText} onChange={event => setBinding({ ...binding, falseText: event.target.value })} /></label></div>}
      <p className="layout-text-binding-result" role="status">按作品初始值：<strong>{resolveWebLayoutText(component, webLayoutVariableValues(project.variables.variables)) || "（空文字）"}</strong></p>
      <small>上方组件文字作为回退内容；前后缀只加到有效变量值。阅读中随剧情变化；“状态试验”可临时改值看真实画面。起点只调整文案与格式。</small>
    </>}
  </section>;
}
