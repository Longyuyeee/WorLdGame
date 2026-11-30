import {readWebPlayerAppearance} from '@world-studio/project-domain';
import { useEffect, useRef, useState } from "react";
import { WEB_LAYOUT_ACTION_LABELS, WEB_LAYOUT_VARIABLE_ACTION_LABELS, applyWebLayoutVariableActions, webLayoutActions, webLayoutVariableValues, type CanonicalProject, type WebLayoutComponent, type WebLayoutInteraction, type WebLayoutSurface, type WebLayoutVariableAction } from "@world-studio/project-domain";
import { variableOptionLabels } from "./variable-option-labels";
import { ButtonGameplayEventDialog } from "./ButtonGameplayEventDialog";
import { LayoutButtonBinding } from "./LayoutButtonBinding";
import "./styles/layout-conditions.css";

export function LayoutComponentActionSettings({ component, surface, project, onChange, groupOnly = false, resumeLabel,maxOperations=8,eventOrigin,onLinkPerformance, binding }: {maxOperations?:number; component: WebLayoutComponent; surface: WebLayoutSurface; project: CanonicalProject; onChange: (component: WebLayoutComponent) => void; groupOnly?: boolean;resumeLabel?:string;eventOrigin?:string|undefined;onLinkPerformance?:((trigger:HTMLButtonElement)=>void)|undefined; binding?: {customPageLabel?: string | undefined} | undefined }) {
  const variables = project.variables.variables.filter(row => ["boolean", "number", "string"].includes(String(row.type))), labels = variableOptionLabels(variables), defaults = webLayoutVariableValues(variables);
  const pages=readWebPlayerAppearance(project)?.skin?.layout?.pages??[];
  const interaction = component.interaction, operations = interaction?.operations ?? [];
  const [selection, setSelection] = useState(0); useEffect(() => { setSelection(0); }, [component.id]);
  const [eventOpen,setEventOpen]=useState(false),eventTrigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>setEventOpen(false),[component.id]);
  const closeEvent=()=>{setEventOpen(false);requestAnimationFrame(()=>eventTrigger.current?.focus({preventScroll:true}));};
  const index = Math.min(selection, Math.max(0, operations.length - 1)), current = operations[index], variable = variables.find(row => row.id === current?.variableId);
  const initial = (id?: string): WebLayoutVariableAction => { const row = variables.find(row => row.id === id) ?? variables[0]; return { variableId: String(row?.id ?? ""), operation: "set", value: defaults[String(row?.id)] ?? (row?.type === "number" ? 0 : row?.type === "boolean" ? false : "") }; };
  const change = (next: WebLayoutInteraction | undefined) => { const row = { ...component }; if (next) row.interaction = next; else delete row.interaction; onChange(row); };
  const replace = (value: WebLayoutVariableAction) => interaction && change({ ...interaction, operations: operations.map((row, i) => i === index ? value : row) });
  const result = interaction ? applyWebLayoutVariableActions(interaction, variables, defaults) : null;
  const describe = (row: WebLayoutVariableAction) => `${String(variables.find(variable => variable.id === row.variableId)?.name ?? "缺失变量")} · ${WEB_LAYOUT_VARIABLE_ACTION_LABELS[row.operation]}${row.operation === "toggle" ? "" : ` ${String(row.value)}`}`;
  const move = (delta: number) => { if (!interaction) return; const next = [...operations], target = index + delta; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target]!, next[index]!]; change({ ...interaction, operations: next }); setSelection(target); };
  return <section className="layout-conditions layout-variable-actions" aria-label="按钮点击动作">
    {!groupOnly && <>{binding ? <LayoutButtonBinding key={component.id} component={component} surface={surface}
      surfaceLabel={binding.customPageLabel} resumeLabel={resumeLabel} project={project} pages={pages} onChange={onChange}/>
      : <><label>按钮要做什么<select aria-label="按钮动作" value={component.navigation?.kind==='page'?'custom-page':component.navigation?.kind==='back'?'custom-back':component.action} onChange={event=>{const {navigation:_navigation,...rest}=component;if(event.target.value==='custom-page')onChange({...rest,navigation:{kind:'page',pageId:pages[0]!.id}});else if(event.target.value==='custom-back')onChange({...rest,navigation:{kind:'back'}});else onChange({...rest,action:event.target.value as WebLayoutComponent['action']});}}>{webLayoutActions(surface).map(action => <option key={action} value={action}>{action === "resume" && resumeLabel ? resumeLabel : surface === "ending" && action === "resume" ? "回到标题（回想时返回原剧情）" : surface === "additional" && action === "resume" ? "返回原剧情" : WEB_LAYOUT_ACTION_LABELS[action]}</option>)}<option value="custom-page" disabled={!pages.length}>打开自定义页面</option><option value="custom-back">返回自定义页面的上一页</option></select></label>{component.navigation?.kind==='page'&&<label>目标页面<select aria-label="按钮打开的自定义页面" value={component.navigation.pageId} onChange={e=>onChange({...component,navigation:{kind:"page",pageId:e.target.value}})}>{!pages.some(p=>p.id===(component.navigation?.kind==='page'?component.navigation.pageId:''))&&<option value={component.navigation.pageId}>缺失页面，请重新选择</option>}{pages.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}</>}
    {!interaction?.event && <label className="layout-condition-switch"><input type="checkbox" aria-label="点击时修改变量" checked={!!interaction} disabled={!interaction && !variables.length} onChange={event => { setSelection(0); change(event.target.checked ? { then: "none", operations: [initial()] } : undefined); }} />点击时修改变量</label>}</>}
    {(eventOrigin || interaction?.event) && <div className="button-gameplay-launch">
      <span>{interaction?.event ? `已配置按钮事件 · ${interaction.event.groups.length} 组条件` : "按条件执行不同的变量动作或决定是否继续。"}</span>
      <button ref={eventTrigger} type="button" aria-haspopup="dialog" onClick={()=>setEventOpen(true)}>{interaction?.event?"编辑按钮事件":"设置按钮事件"}</button>
    </div>}
    {onLinkPerformance && <button type="button" aria-haspopup="dialog" onClick={event=>onLinkPerformance(event.currentTarget)}>绑定条件演出</button>}
    {eventOpen && <ButtonGameplayEventDialog project={project} component={component} origin={eventOrigin}
      onApply={next=>{change(next);closeEvent();}} onClose={closeEvent}/>}
    {!variables.length && <small>从作品名称菜单进入“章节与角色→变量”添加变量，再回这里选择。</small>}
    {interaction && !interaction.event && <>
      <p>从上到下执行，整组成功后再进行后续操作。数值使用整数；正式游戏需先开始故事，在阅读或选择时使用。标题可在静音预览里模拟。</p>
      <ol className="layout-action-list" aria-label="点击变量动作列表">{operations.map((row, i) => <li key={i}><button type="button" aria-label={`编辑变量动作${i + 1}：${describe(row)}`} aria-pressed={i === index} onClick={() => setSelection(i)}><span>{i + 1}</span>{describe(row)}</button></li>)}</ol>
      <button type="button" disabled={operations.length >= maxOperations || !variables.length} onClick={() => { change({ ...interaction, operations: [...operations, initial()] }); setSelection(operations.length); }}>添加变量动作 · {operations.length}/{maxOperations}</button>
      {current && <fieldset className="layout-action-detail"><legend>变量动作 {index + 1}</legend>
        <label>修改哪个变量<select aria-label="动作目标变量" value={current.variableId} onChange={event => replace(initial(event.target.value))}>{!variable && <option value={current.variableId}>缺失变量：{current.variableId}</option>}{variables.map(row => <option key={String(row.id)} value={String(row.id)}>{labels[String(row.id)]}</option>)}</select></label>
        <label>怎样修改<select aria-label="变量修改方式" value={current.operation} onChange={event => { const operation = event.target.value as WebLayoutVariableAction["operation"]; replace(operation === "toggle" ? { variableId: current.variableId, operation } : operation === "set" ? initial(current.variableId) : { variableId: current.variableId, operation, value: 1 }); }}>{Object.entries(WEB_LAYOUT_VARIABLE_ACTION_LABELS).filter(([id]) => id === "set" || id === "toggle" && variable?.type === "boolean" || ["add", "subtract"].includes(id) && variable?.type === "number").map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {current.operation !== "toggle" && <label>{current.operation === "set" ? "设置值" : "变化量"}{typeof current.value === "boolean" ? <select aria-label="变量动作值" value={String(current.value)} onChange={event => replace({ variableId: current.variableId, operation: "set", value: event.target.value === "true" })}><option value="true">开启（true）</option><option value="false">关闭（false）</option></select> : <input aria-label="变量动作值" type={typeof current.value === "number" ? "number" : "text"} step={1} min={current.operation === "set" ? undefined : 0} maxLength={200} value={typeof current.value === "number" && !Number.isFinite(current.value) ? "" : current.value} onChange={event => replace({ ...current, value: typeof current.value === "number" ? event.target.value === "" ? NaN : Number(event.target.value) : event.target.value } as WebLayoutVariableAction)} />}</label>}
        <div className="layout-condition-row-actions"><button type="button" disabled={operations.length >= maxOperations} onClick={() => { change({ ...interaction, operations: [...operations, { ...current }] }); setSelection(operations.length); }}>复制变量动作</button><button type="button" disabled={groupOnly && operations.length === 1} onClick={() => { const remaining = operations.filter((_, i) => i !== index); change(remaining.length ? { ...interaction, operations: remaining } : undefined); setSelection(Math.max(0, index - 1)); }}>删除变量动作</button><button type="button" disabled={index === 0} onClick={() => move(-1)}>上移变量动作</button><button type="button" disabled={index === operations.length - 1} onClick={() => move(1)}>下移变量动作</button></div>
      </fieldset>}
      {!groupOnly && <label>变量动作完成后<select aria-label="变量动作完成后" value={interaction.then} onChange={event => change({ ...interaction, then: event.target.value as "none" | "action" })}><option value="none">停留当前画面，仅修改变量</option><option value="action">再执行原按钮动作</option></select></label>}
      {result && <p className="layout-condition-result" role={result.ok ? "status" : "alert"}>{result.ok ? `按初始值试算：${result.summary}。可在预览里实际点击，结果只用于试验。` : result.message}</p>}
      <small>任一动作缺失、类型不符或数值溢出时，整组不执行，原按钮动作也不会继续。模板和组件包保留动作；其他作品需重新对应变量。</small>
    </>}
  </section>;
}
