import { useState } from "react";
import { resolveWebLayoutAppearanceState, webLayoutVariableValues, WEB_LAYOUT_APPEARANCE_STATE_LIMIT, type CanonicalProject, type WebLayoutAppearanceState, type WebLayoutComponent, type WebLayoutComponentAppearance, type WebLayoutMeterStyle, type WebLayoutVisualState } from "@world-studio/project-domain";
import { LayoutComponentConditionSettings } from "./LayoutComponentConditionSettings";
import { LayoutComponentStyleSettings } from "./LayoutComponentStyleSettings";
import { withLayoutComponentAppearance } from "./layout-component-style";
import "./styles/layout-appearance-states.css";

export function LayoutAppearanceEditor({ component, state, onState, project, onChange, onOpenAssets, showStateNav = true }: {
  component: WebLayoutComponent; state: WebLayoutVisualState; onState: (state: WebLayoutVisualState) => void; project: CanonicalProject;
  onChange: (component: WebLayoutComponent) => void; onOpenAssets?: (() => void) | undefined; showStateNav?: boolean;
}) {
  const [mode, setMode] = useState("base");
  return <section className="layout-appearance-editor"><nav className="layout-appearance-tabs" aria-label="外观编辑方式"><button type="button" aria-pressed={mode === "base"} onClick={() => setMode("base")}>默认外观</button><button type="button" aria-pressed={mode === "rules"} onClick={() => { setMode("rules"); onState("normal"); }}>条件外观{component.appearanceStates ? ` · ${component.appearanceStates.rules.length}` : ""}</button></nav>
    {mode === "base" ? <LayoutComponentStyleSettings component={component} state={state} onState={onState} project={project} onOpenAssets={onOpenAssets} showStateNav={showStateNav} onChange={appearance => onChange(withLayoutComponentAppearance(component, appearance))} /> : <LayoutAppearanceStateSettings component={component} state={state} onState={onState} project={project} onChange={onChange} onOpenAssets={onOpenAssets} showStateNav={showStateNav} />}
  </section>;
}
function LayoutAppearanceStateSettings({ component, state, onState, project, onChange, onOpenAssets, showStateNav }: Parameters<typeof LayoutAppearanceEditor>[0]) {
  const states = component.appearanceStates, variables = project.variables.variables.filter(row => ["number", "boolean", "string"].includes(String(row.type)));
  const [selection, setSelection] = useState(""), [task, setTask] = useState("look");
  const selected = states?.rules.find(row => row.id === selection) ?? states?.rules[0], index = states?.rules.findIndex(row => row.id === selected?.id) ?? -1;
  const update = (rules: readonly WebLayoutAppearanceState[]) => { const next = { ...component }; if (rules.length) next.appearanceStates = { rules }; else delete next.appearanceStates; onChange(next); };
  const nextId = () => Array.from({ length: WEB_LAYOUT_APPEARANCE_STATE_LIMIT + 1 }, (_, i) => `style_${i + 1}`).find(id => !states?.rules.some(row => row.id === id))!;
  const edit = (patch: { [K in "name" | "when" | "appearance" | "meterStyle"]?: WebLayoutAppearanceState[K] | undefined }) => selected && update(states!.rules.map(row => row.id === selected.id ? Object.fromEntries(Object.entries({ ...row, ...patch }).filter(([, value]) => value !== undefined)) as unknown as WebLayoutAppearanceState : row));
  const add = (type: string) => {
    const variable = variables.find(row => row.type === type); if (!variable || (states?.rules.length ?? 0) >= WEB_LAYOUT_APPEARANCE_STATE_LIMIT) return;
    const name = type === "boolean" ? "线索解锁" : type === "number" ? "心意升温" : "路线配色", id = nextId();
    const appearance: WebLayoutComponentAppearance = { normal: { ...(component.kind !== "image" ? { color: type === "number" ? "#ffe0ef" : type === "boolean" ? "#c9fff2" : "#e2dcff", fontWeight: "bold" as const } : {}), background: type === "number" ? "#673248" : type === "boolean" ? "#244f49" : "#44365f", borderColor: type === "number" ? "#ef9ac0" : type === "boolean" ? "#65dcc0" : "#ad98ef", borderWidth: 2, radius: 14 } };
    const row: WebLayoutAppearanceState = { id, name, when: { match: "all", rules: [{ variableId: String(variable.id), operator: type === "number" ? "gte" : "eq", value: type === "number" ? 50 : type === "boolean" ? true : String(variable.defaultValue ?? "") }] }, appearance,
      ...(component.kind === "meter" ? { meterStyle: { fill: type === "number" ? "#ffb66f" : type === "boolean" ? "#65dcc0" : "#ad98ef" } } : {}) };
    update([...(states?.rules ?? []), row]); setSelection(id); setTask("look"); onState("normal");
  };
  const move = (delta: -1 | 1) => { if (!states || index + delta < 0 || index + delta >= states.rules.length) return; const rules = [...states.rules]; [rules[index], rules[index + delta]] = [rules[index + delta]!, rules[index]!]; update(rules); };
  const result = resolveWebLayoutAppearanceState(component, webLayoutVariableValues(project.variables.variables));
  return <section className="layout-appearance-states" aria-label="条件外观设置"><p>变量满足条件时改变配色、字体、边框等外观。只使用从上到下第一个匹配的外观；未匹配或变量不可用时恢复默认。</p>
    <div className="layout-appearance-starts" aria-label="条件外观起点">{([["boolean", "线索解锁外观"], ["number", "数值门槛外观"], ["string", "路线专属外观"]] as const).map(([type, label]) => <button type="button" key={type} disabled={(states?.rules.length ?? 0) >= WEB_LAYOUT_APPEARANCE_STATE_LIMIT || !variables.some(row => row.type === type)} onClick={() => add(type)}>＋{label}</button>)}</div>
    {!variables.length && <p>先在“章节与角色→变量”添加开关、数值或文本变量。已有条件外观可继续编辑或移除。</p>}
    {!!states && <><ol className="layout-appearance-state-list" aria-label="条件外观优先顺序">{states.rules.map((row, i) => <li key={row.id}><button type="button" aria-label={`编辑条件外观${i + 1}：${row.name}`} aria-pressed={row.id === selected?.id} onClick={() => { setSelection(row.id); onState("normal"); }}><span className="layout-appearance-swatch" style={{ background: row.appearance.normal?.background ?? row.meterStyle?.fill ?? "#8470a5" }} /><strong>{i + 1}. {row.name}</strong><small>{result.state?.id === row.id ? "初始匹配" : `${row.when.rules.length}条条件`}</small></button></li>)}</ol>
      {selected && <section aria-label="所选条件外观" className="layout-appearance-detail"><label>外观名称<input aria-label="条件外观名称" maxLength={60} value={selected.name} onChange={event => edit({ name: event.target.value })} /></label>{!selected.name.trim() && <p role="alert">请为这个条件外观填写名称。</p>}
        <nav className="layout-appearance-tabs" aria-label="条件外观编辑任务"><button type="button" aria-pressed={task === "look"} onClick={() => setTask("look")}>调外观</button><button type="button" aria-pressed={task === "when"} onClick={() => setTask("when")}>匹配条件</button></nav>
        {task === "when" ? <LayoutComponentConditionSettings key={selected.id} groupOnly groupDescription="设置这个外观的匹配条件。多个外观同时满足时，列表中靠前的优先。" component={{ ...component, conditions: { visible: selected.when } }} project={project} onChange={conditions => { if (conditions?.visible) edit({ when: conditions.visible }); }} /> : <>
          <p className="layout-appearance-preview-note">作品初始值匹配：<strong>{result.name}</strong>{result.invalid ? "（变量待修复）" : ""}。在右侧“状态试验”设置匹配值后调参，真实画面会同步变化。</p>
          {component.meter && <details><summary>进度条轨道与填充配色</summary><MeterAppearanceStyle value={selected.meterStyle ?? {}} base={component.meter} onChange={meterStyle => edit({ meterStyle: Object.keys(meterStyle).length ? meterStyle : undefined })} /></details>}
          <LayoutComponentStyleSettings key={`${selected.id}:${component.id}`} component={withLayoutComponentAppearance(component, selected.appearance)} baseAppearance={component.appearance ?? {}} state={state} onState={onState} project={project} onOpenAssets={onOpenAssets} showStateNav={showStateNav} onChange={appearance => edit({ appearance: appearance ?? {} })} />
        </>}
        <details><summary>排序、复制与移除</summary><div className="layout-appearance-actions"><button type="button" disabled={index === 0} onClick={() => move(-1)}>上移条件外观</button><button type="button" disabled={index === states.rules.length - 1} onClick={() => move(1)}>下移条件外观</button><button type="button" disabled={states.rules.length >= WEB_LAYOUT_APPEARANCE_STATE_LIMIT} onClick={() => { const row = { ...JSON.parse(JSON.stringify(selected)) as WebLayoutAppearanceState, id: nextId(), name: `${selected.name.slice(0, 55)} · 副本` }; update([...states.rules, row]); setSelection(row.id); }}>复制条件外观</button><button type="button" onClick={() => { const rules = states.rules.filter(row => row.id !== selected.id); update(rules); setSelection(rules[Math.max(0, index - 1)]?.id ?? ""); }}>删除条件外观</button></div></details>
      </section>}
      <small>最多{WEB_LAYOUT_APPEARANCE_STATE_LIMIT}组，每组最多8条条件。保存组件模板可复用整套规则；模板与页面各自独立。仅套用静态样式会保留目标规则。</small>
    </>}
  </section>;
}
function MeterAppearanceStyle({ value, base, onChange }: { value: WebLayoutMeterStyle; base: NonNullable<WebLayoutComponent["meter"]>; onChange: (value: WebLayoutMeterStyle) => void }) {
  const edit = (key: keyof WebLayoutMeterStyle, next: string | number | undefined) => onChange(Object.fromEntries(Object.entries({ ...value, [key]: next }).filter(([, v]) => v !== undefined)));
  return <div className="layout-appearance-meter">{([["fill", "填充颜色"], ["track", "轨道颜色"], ["borderColor", "轨道边框颜色"]] as const).map(([key, label]) => <div key={key}><label className="layout-appearance-check"><input type="checkbox" aria-label={`覆盖${label}`} checked={value[key] !== undefined} onChange={event => edit(key, event.target.checked ? base[key] : undefined)} />覆盖{label}</label><div className="layout-style-color"><input type="color" aria-label={`条件${label}`} disabled={value[key] === undefined} value={/^#[a-f\d]{6}$/iu.test(value[key] ?? "") ? value[key] : base[key]} onChange={event => edit(key, event.target.value)} /><input type="text" aria-label={`条件${label}HEX`} maxLength={7} spellCheck={false} placeholder="继承默认外观" disabled={value[key] === undefined} value={value[key] ?? ""} onChange={event => edit(key, event.target.value)} /></div></div>)}{([["borderWidth", "轨道边框宽度", 8], ["radius", "轨道圆角", 60]] as const).map(([key, label, max]) => <div key={key}><label className="layout-appearance-check"><input type="checkbox" aria-label={`覆盖${label}`} checked={value[key] !== undefined} onChange={event => edit(key, event.target.checked ? base[key] : undefined)} />覆盖{label}</label><input type="number" aria-label={`条件${label}`} min={0} max={max} step={1} disabled={value[key] === undefined} value={Number.isFinite(value[key]) ? value[key] : ""} onChange={event => edit(key, event.target.value === "" ? NaN : Number(event.target.value))} /></div>)}</div>;
}
