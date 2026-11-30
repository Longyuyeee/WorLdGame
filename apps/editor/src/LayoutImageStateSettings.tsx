import { useState } from "react";
import { resolveWebLayoutImage, webLayoutVariableValues, WEB_LAYOUT_IMAGE_STATE_LIMIT, type CanonicalProject, type WebLayoutComponent, type WebLayoutImageState, type WebLayoutImageStates } from "@world-studio/project-domain";
import { ImageSelect } from "./PlayerSkinImageSettings";
import { LayoutComponentConditionSettings } from "./LayoutComponentConditionSettings";
import "./styles/layout-image-states.css";

export function LayoutImageStateSettings({ component, project, onChange, showBase = false }: { component: WebLayoutComponent; project: CanonicalProject; onChange: (component: WebLayoutComponent) => void; showBase?: boolean }) {
  const states = component.imageStates, variables = project.variables.variables.filter(row => ["number", "boolean", "string"].includes(String(row.type)));
  const [selection, setSelection] = useState("");
  const selected = states?.rules.find(row => row.id === selection) ?? states?.rules[0], index = states?.rules.findIndex(row => row.id === selected?.id) ?? -1;
  const setStates = (next: WebLayoutImageStates | undefined) => { const row = { ...component }; if (next) row.imageStates = next; else delete row.imageStates; onChange(row); };
  const fresh = (type?: string): WebLayoutImageState | null => {
    const variable = type ? variables.find(row => row.type === type) : variables.find(row => row.type === "boolean") ?? variables[0]; if (!variable) return null;
    const name = variable.type === "boolean" ? "已解锁" : variable.type === "number" ? "达到门槛" : "指定路线";
    const id = Array.from({ length: WEB_LAYOUT_IMAGE_STATE_LIMIT + 1 }, (_, i) => `image_${i + 1}`).find(id => !states?.rules.some(row => row.id === id))!;
    return { id, name, assetId: component.assetId, text: name, when: { match: "all", rules: [{ variableId: String(variable.id), operator: variable.type === "number" ? "gte" : "eq", value: variable.type === "boolean" ? true : variable.type === "number" ? 50 : String(variable.defaultValue ?? "") }] } };
  };
  const add = (type?: string) => { const row = fresh(type); if (!row) return; setStates({ effect: states?.effect ?? "fade", durationMs: states?.durationMs ?? 240, rules: [...(states?.rules ?? []), row] }); setSelection(row.id); };
  const edit = (patch: Partial<Pick<WebLayoutImageState, "name" | "text" | "assetId" | "when">>) => states && selected && setStates({ ...states, rules: states.rules.map(row => row.id === selected.id ? { ...row, ...patch } : row) });
  const move = (delta: -1 | 1) => { if (!states || index + delta < 0 || index + delta >= states.rules.length) return; const rules = [...states.rules]; [rules[index], rules[index + delta]] = [rules[index + delta]!, rules[index]!]; setStates({ ...states, rules }); };
  const result = resolveWebLayoutImage(component, webLayoutVariableValues(project.variables.variables));
  return <section className="layout-image-states" aria-label="图片状态设置">
    {showBase && <><label>回退图片说明<textarea aria-label="模板组件文字" maxLength={200} value={component.text} onChange={event => onChange({ ...component, text: event.target.value })} /></label><ImageSelect project={project} label="模板图片" value={component.assetId} emptyLabel="不使用图片，仅显示回退说明" onChange={assetId => onChange({ ...component, assetId })} /><label>图片适配<select aria-label="模板图片适配" value={component.fit} onChange={event => onChange({ ...component, fit: event.target.value as "contain" | "cover" })}><option value="contain">完整显示</option><option value="cover">填满区域</option></select></label></>}
    <label className="layout-image-state-switch"><input type="checkbox" aria-label="按变量切换图片" checked={!!states} disabled={!states && !variables.length} onChange={event => event.target.checked ? add() : setStates(undefined)} />按变量切换图片／图标</label>
    {!variables.length && <p>先在“章节与角色→变量”添加开关、数值或文本变量。现在仍可使用静态图片，已有状态也可关闭。</p>}
    {states && <><p>从上到下使用第一个满足的状态；没有匹配或遇到缺失／类型不符的变量时，使用回退图片。状态图片缺失时显示该状态说明。</p>
      <ol className="layout-image-state-list" aria-label="图片状态优先顺序">{states.rules.map((row, i) => <li key={row.id}><button type="button" aria-label={`编辑图片状态${i + 1}：${row.name}`} aria-pressed={row.id === selected?.id} onClick={() => setSelection(row.id)}><span>◈ {i + 1}</span><strong>{row.name}</strong><small>{row.when.rules.length}条条件{result.stateId === row.id ? " · 初始匹配" : ""}</small></button></li>)}</ol>
      <div className="layout-image-state-starts" aria-label="图片状态起点">{([["boolean", "开关开启后"], ["number", "达到数值门槛"], ["string", "进入指定路线"]] as const).map(([type, label]) => <button key={type} type="button" disabled={states.rules.length >= WEB_LAYOUT_IMAGE_STATE_LIMIT || !variables.some(row => row.type === type)} onClick={() => add(type)}>添加{label}</button>)}</div>
      {selected && <section className="layout-image-state-detail" aria-label="所选图片状态"><label>状态名称<input aria-label="图片状态名称" maxLength={60} value={selected.name} onChange={event => edit({ name: event.target.value })} /></label><ImageSelect project={project} label="状态图片" value={selected.assetId} emptyLabel="不使用图片，仅显示状态说明" onChange={assetId => edit({ assetId })} /><label>状态说明<input aria-label="图片状态说明" maxLength={200} value={selected.text} onChange={event => edit({ text: event.target.value })} /></label>
        {(!selected.name.trim() || !selected.text.trim()) && <p role="alert">请填写状态名称和说明；图片未选择或加载失败时需要这段说明。</p>}
        <details><summary>匹配条件 · {selected.when.rules.length}条</summary><LayoutComponentConditionSettings groupOnly groupDescription="编辑这个图片状态的匹配条件，可组合多个变量。多个状态同时满足时，列表中靠前的优先。" component={{ ...component, conditions: { visible: selected.when } }} project={project} onChange={conditions => { if (conditions?.visible) edit({ when: conditions.visible }); }} /></details>
        <div className="layout-image-state-actions"><button type="button" disabled={index === 0} onClick={() => move(-1)}>上移图片状态</button><button type="button" disabled={index === states.rules.length - 1} onClick={() => move(1)}>下移图片状态</button><button type="button" disabled={states.rules.length >= WEB_LAYOUT_IMAGE_STATE_LIMIT} onClick={() => { const id = Array.from({ length: WEB_LAYOUT_IMAGE_STATE_LIMIT + 1 }, (_, i) => `image_${i + 1}`).find(id => !states.rules.some(row => row.id === id)); if (id) { const copy = { ...JSON.parse(JSON.stringify(selected)) as WebLayoutImageState, id, name: `${selected.name.slice(0, 55)} · 副本` }; setStates({ ...states, rules: [...states.rules, copy] }); setSelection(copy.id); } }}>复制图片状态</button><button type="button" onClick={() => { const rules = states.rules.filter(row => row.id !== selected.id); setStates(rules.length ? { ...states, rules } : undefined); setSelection(rules[Math.max(0, index - 1)]?.id ?? ""); }}>删除图片状态</button></div>
      </section>}
      <details><summary>切换效果</summary><div className="layout-image-state-effect"><label>图片变化<select aria-label="图片切换效果" value={states.effect} onChange={event => setStates({ ...states, effect: event.target.value as "none" | "fade" })}><option value="none">立即切换</option><option value="fade">切换时淡入</option></select></label><label>淡入时长毫秒<input aria-label="图片切换时长" type="number" min={0} max={2000} step={1} value={Number.isFinite(states.durationMs) ? states.durationMs : ""} onChange={event => setStates({ ...states, durationMs: event.target.value === "" ? NaN : Number(event.target.value) })} /></label></div><small>0为立即切换；遵守玩家／系统减少动效设置。使用组件的图片适配、字体与外观。</small></details>
      {(!Number.isInteger(states.durationMs) || states.durationMs < 0 || states.durationMs > 2000) && <p role="alert">淡入时长请输入0–2000的整数毫秒。</p>}
      <p role="status" className="layout-image-state-result">按作品初始值：{result.name}{result.invalid ? "（变量待修复）" : ""} · {result.text}。在“状态试验”切换变量看真实图片。</p><small>最多{WEB_LAYOUT_IMAGE_STATE_LIMIT}个状态，每状态最多8条条件；回退内容保持独立。模板和组件包携带这些内容，源变量初始值不随组件复制。</small>
    </>}
  </section>;
}
