import {LayoutTemplateEditor} from './LayoutTemplateEditor';
import {LayoutComponentGroupDialog} from './LayoutComponentGroupDialog';
import {layoutLibraryPreviewProject} from './layout-template-editing';
import type {ObjectEditingTaskId} from './ObjectEditingTaskBar';
import type {LayoutGroupScope} from './layout-component-groups';
import type {WebLayoutComponentGroup,WebLayoutViewportSize,WebPageLayout} from '@world-studio/project-domain';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { defaultWebPageLayout, WEB_LAYOUT_ACTION_LABELS, WEB_LAYOUT_SURFACE_LABELS, WEB_LAYOUT_TEMPLATE_LIMIT, webLayoutActions, webPlayerCoverAssets, type CanonicalProject, type WebLayoutAction, type WebLayoutComponent, type WebLayoutComponentTemplate, type WebLayoutSurface, type WebLayoutVisualState } from "@world-studio/project-domain";
import { BUILTIN_LAYOUT_TEMPLATES, renameLayoutTemplate, saveLayoutTemplate } from "./layout-component-templates";
import { componentLabel } from "./layout-component-authoring";
import { LAYOUT_STATE_LABELS } from "./LayoutComponentStyleSettings";
import { LayoutTemplatePreview } from "./LayoutTemplatePreview";
import { LayoutInteractionReuse } from "./LayoutInteractionReuse";
import type { AssetLibraryReader } from "./asset-library-card";
import "./styles/layout-template-library.css";

import type { WebLayoutMotionTemplate } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";

export function LayoutTemplateDialog({ library, source, surface, project, page, initialViewport, customPageId, boundActionIds=[], onAdoptPage, previewProject, reader = null, initialSave, initialId, initialState, initialEdit = false, full, onChange, onInsert, onStyle, onMotion, onReuse, onExport, onClose, motionPresets = [], onMotionPresetsChange }: {
  motionPresets?: readonly WebLayoutMotionTemplate[]; onMotionPresetsChange?: ((rows: readonly WebLayoutMotionTemplate[]) => void) | undefined;
  page?:WebPageLayout|undefined;initialViewport?:WebLayoutViewportSize|undefined;customPageId?:string|undefined;boundActionIds?:readonly string[];onAdoptPage?:((page:WebPageLayout,ids:readonly string[])=>void)|undefined;
  library: readonly WebLayoutComponentTemplate[]; source: WebLayoutComponent | undefined; surface: WebLayoutSurface; project: CanonicalProject;
  initialSave: boolean; initialId?: string | undefined; full: boolean;
  initialState?: WebLayoutVisualState | undefined; initialEdit?: boolean;
  previewProject?: CanonicalProject | null | undefined; reader?: AssetLibraryReader | null;
  onChange: (value: readonly WebLayoutComponentTemplate[]) => void;
  onInsert: (template: WebLayoutComponentTemplate, action: WebLayoutAction | undefined) => void;
  onStyle: (template: WebLayoutComponentTemplate) => void; onClose: (savedTemplate?: boolean) => void;
  onMotion?: ((template: WebLayoutComponentTemplate) => void) | undefined;
  onReuse?: ((component: WebLayoutComponent) => void) | undefined;
  onExport?: ((template: WebLayoutComponentTemplate) => void) | undefined;
}) {
  const dialog = useRef<HTMLDialogElement>(null), savedTemplate = useRef(false);
  const closeLibrary = () => onClose(savedTemplate.current);
  const projectEntries = library, builtins = BUILTIN_LAYOUT_TEMPLATES;
  const [mode, setMode] = useState(initialSave ? "save" : "browse"), [collection, setCollection] = useState(initialId || initialSave || projectEntries.length ? "project" : "builtins");
  const [selection, setSelection] = useState(initialId ?? projectEntries[0]?.id ?? builtins[0]?.id ?? ""), [search, setSearch] = useState(""), [kind, setKind] = useState("all");
  const [name, setName] = useState(source ? componentLabel(source) : ""), [sameName, setSameName] = useState<"copy" | "replace">("copy"), [rename, setRename] = useState("");
  const [message, setMessage] = useState(""), [action, setAction] = useState<WebLayoutAction | "">(""), [state, setVisualState] = useState<WebLayoutVisualState>("normal"), [exitPreview, setExitPreview] = useState<number | undefined>(), [emphasisPreview, setEmphasisPreview] = useState<number | undefined>(), [triggerTest, setTriggerTest] = useState(false);
  const [motionPreview, setMotionPreview] = useState<LayoutMotionPreview | undefined>();
  const setState = (state: WebLayoutVisualState) => { setVisualState(state); setMotionPreview(undefined); setExitPreview(undefined); setEmphasisPreview(undefined); setTriggerTest(false); };
  const [task, setTask] = useState<"preview" | "content" | "style" | "motion" | "conditions" | "actions" | "reuse" | "manage">(initialId && (initialState || initialEdit) ? "style" : "preview");
  const [editorRequest,setEditorRequest]=useState<{task:ObjectEditingTaskId;state:WebLayoutVisualState}|null>(initialId&&(initialState||initialEdit)?{task:!initialState&&library.find(row=>row.id===initialId)?.component.kind==='image'?'content':'style',state:initialState??'normal'}:null),editorEntry=useRef<HTMLElement|null>(null);
  const [take,setTake]=useState<{group:WebLayoutComponentGroup;project:CanonicalProject;scopes:readonly LayoutGroupScope[]}|null>(null);
  const nested=!!editorRequest||!!take;
  const closeEditor=()=>{setEditorRequest(null);requestAnimationFrame(()=>editorEntry.current?.isConnected&&editorEntry.current.focus({preventScroll:true}));};
  const openEditor=(task:ObjectEditingTaskId)=>{editorEntry.current=document.activeElement as HTMLElement;setEditorRequest({task,state:task==='style'?state:'normal'});setTask('preview');};
  const openTake=(scopes:readonly LayoutGroupScope[])=>{if(!selected||!page||!onAdoptPage)return;try{if(previewProject===null)throw Error('请先修正当前页面参数，再打开模板取用。');const context=layoutLibraryPreviewProject(previewProject??project,page,surface,customPageId);editorEntry.current=document.activeElement as HTMLElement;setTake({group:{id:'component_group_template_take',name:selected.name,surface:selected.surface,components:[selected.component]},project:context,scopes});}catch(error){setMessage((error as Error).message);}};
  const entries = collection === "project" ? projectEntries : builtins;
  const allowed = webLayoutActions(surface);
  const filtered = entries.filter(row => (kind === "all" || row.component.kind === kind) && `${row.name} ${row.component.text}`.toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()));
  const selected = filtered.find(row => row.id === selection);
  const duplicate = library.some(row => row.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());
  useLayoutEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => { if (panel?.open) panel.close(); };
  }, []);
  useEffect(() => { setAction(selected && allowed.includes(selected.component.action) ? selected.component.action : ""); setRename(selected?.name ?? ""); setState(selected?.id === initialId ? initialState ?? "normal" : "normal"); setTask(selected?.id === initialId && (initialState || initialEdit) ? "style" : "preview"); }, [selection, collection, surface, initialId, initialState, initialEdit]);
  useEffect(() => { setRename(selected?.name ?? ""); }, [selected?.name]);
  const run = (operation: () => void) => { try { operation(); } catch (error) { setMessage((error as Error).message); } };
  const save = () => run(() => {
    if (!source) return;
    const result = saveLayoutTemplate(library, surface, source, name, sameName);
    savedTemplate.current = true;
    onChange(result.library); setCollection("project"); setSelection(result.template.id); setSearch(""); setKind("all"); setMode("browse");
    setMessage(`“${result.template.name}”已存入外观草稿。应用外观并保存工程后保留；已有组件不会随模板变化。`);
  });
  const chooseCollection = (next: string) => { setCollection(next); setSelection((next === "project" ? projectEntries : builtins)[0]?.id ?? ""); setSearch(""); setMessage(""); };
  const showTask = (next: typeof task) => { if(collection==='project'&&['content','style','motion','conditions','actions'].includes(next)){openEditor(next==='actions'?'content':next as ObjectEditingTaskId);return;} setTask(next); setMotionPreview(undefined); setExitPreview(undefined); setEmphasisPreview(undefined); setTriggerTest(false); if (next === "motion" || next === "conditions" || next === "actions") setState("normal"); requestAnimationFrame(() => dialog.current?.querySelector<HTMLElement>(".layout-template-stage")?.scrollIntoView?.({ block: "start" })); };
  const asset = selected?.component.assetId, imageAvailable = !asset || webPlayerCoverAssets(project).some(row => String(row.assetId ?? row.id) === asset);
  return <dialog ref={dialog} className="layout-template-dialog" aria-label="组件模板库" onCancel={event => { event.preventDefault(); closeLibrary(); }}>
    <header aria-hidden={nested||undefined} inert={nested}><div><span>COMPONENT LIBRARY</span><h2>{mode === "save" ? "把所选组件存为模板" : "让好用的组件继续用起来"}</h2><p>当前页面：{WEB_LAYOUT_SURFACE_LABELS[surface]} · 工程模板 {library.length}/{WEB_LAYOUT_TEMPLATE_LIMIT}</p></div>{mode === "browse" && selected && onExport && <button type="button" onClick={() => onExport(selected)}>导出这个模板包</button>}<button type="button" onClick={closeLibrary}>关闭组件库</button></header>
    <div className="layout-template-body" aria-hidden={nested||undefined} inert={nested}>
      {mode === "save" ? <section className="layout-template-save"><h3>{source ? componentLabel(source) : "请先选择一个自定义组件"}</h3><p>保存内容、动作、桌面／手机位置及全部状态样式、动效、变量文字、条件外观、显示条件与点击动作。再次插入时创建独立组件，默认显示并解锁。</p>
        <label>模板名称<input aria-label="组件模板名称" maxLength={60} value={name} autoFocus onChange={event => setName(event.target.value)} /></label>
        {duplicate && <label>已有同名模板<select aria-label="组件模板同名处理" value={sameName} onChange={event => setSameName(event.target.value as "copy" | "replace")}><option value="copy">另存副本</option><option value="replace">覆盖同名模板，保留已插入组件</option></select></label>}
        {source && <TemplateSample component={source} state="normal" />}
      </section> : <div className="layout-template-browser"><aside>
        <nav aria-label="组件模板来源"><button type="button" aria-pressed={collection === "builtins"} onClick={() => chooseCollection("builtins")}>内置起点</button><button type="button" aria-pressed={collection === "project"} onClick={() => chooseCollection("project")}>我的工程 · {projectEntries.length}</button></nav>
        <label>搜索模板<input type="search" aria-label="搜索组件模板" placeholder="名称或文字" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>组件类型<select aria-label="组件模板类型" value={kind} onChange={event => setKind(event.target.value)}><option value="all">全部类型</option><option value="button">功能按钮</option><option value="text">文字</option><option value="image">图片</option><option value="meter">数值进度条</option></select></label>
        <ul aria-label="组件模板列表">{filtered.map(row => <li key={row.id}><button type="button" aria-label={`选择模板：${row.name}`} aria-pressed={selected?.id === row.id} onClick={() => { setSelection(row.id); setMessage(""); }}><span className="layout-template-chip" style={{ background: row.component.appearance?.normal?.background === "transparent" ? "#493c62" : row.component.appearance?.normal?.background ?? "#493c62", borderColor: row.component.appearance?.normal?.borderColor ?? "#b39bd1" }}>{row.component.kind === "button" ? "↗" : row.component.kind === "image" ? "▧" : row.component.kind === "meter" ? "▰" : "Aa"}</span><span><strong>{row.name}</strong><small>{row.component.kind === "button" ? "功能按钮" : row.component.kind === "image" ? "图片组件" : row.component.kind === "meter" ? "数值进度条" : "文字组件"}</small></span></button></li>)}</ul>
        {!filtered.length && <p>{entries.length ? "没有符合条件的模板。" : "选中自己调好的组件，保存第一个模板。"}</p>}
      </aside><section className="layout-template-detail" aria-label="所选组件模板">
        {selected ? <><h3>{selected.name}</h3><p>{collection === "builtins" ? "内置起点，插入后按作品风格继续调整。" : `来自${WEB_LAYOUT_SURFACE_LABELS[selected.surface]}页面 · 独立快照`}</p>
          <p className="layout-template-editing-scope">{task === "reuse" ? "正在为当前页面组件选择复用内容。先检查套用后的目标，再应用到外观草稿。" : collection === "project" ? "参数任务在独立工作台中编辑，明确保存模板后再进入外观草稿。页面取用另外确认。" : "内置模板仅供预览，插入或另存到工程后可以继续修改。"}</p>
          {collection==='project'&&<button type='button' className='layout-template-edit-primary' onClick={()=>openEditor('layout')}>编辑库内模板</button>}
          <nav className="layout-template-tasks" aria-label="模板编辑任务">{([["preview", "真实预览"], ...(collection === "project" ? [["content", selected.component.kind === "image" ? "图片与状态" : selected.component.kind === "meter" ? "数值与进度条" : "内容与变量文字"], ["style", "外观与状态"], ["motion", "动效与触发"], ["conditions", "状态与条件"], ...(selected.component.kind === "button" ? [["actions", "点击动作"]] : []), ["manage", "名称与管理"]] : []), ...(source && onReuse ? [["reuse", "条件与动作复用"]] : [])] as const).map(([id, label]) => <button type="button" key={id} aria-pressed={task === id} onClick={() => showTask(id as typeof task)}>{label}</button>)}</nav>
          {task !== "reuse" && selected.component.kind === "button" && <nav aria-label="模板状态示意">{Object.entries(LAYOUT_STATE_LABELS).map(([id, label]) => <button type="button" key={id} aria-pressed={state === id} onClick={() => setState(id as WebLayoutVisualState)}>{label}</button>)}</nav>}
          <div className={`layout-template-stage${task !== "preview" && task !== "reuse" ? " has-inspector" : ""}`}>
            {task === "reuse" && source && onReuse ? <LayoutInteractionReuse key={`${selected.id}:${source.id}`} template={selected} target={source} surface={surface} project={project} previewProject={previewProject === undefined ? project : previewProject} reader={reader} onApply={onReuse} /> : <>
            {collection==='project'&&task==='manage'&&<section className='layout-template-inspector' aria-label='模板管理'><h4>管理这个模板</h4><label>模板新名称<input aria-label='重命名组件模板' maxLength={60} value={rename} onChange={event=>setRename(event.target.value)}/></label><button type='button' onClick={()=>run(()=>{onChange(renameLayoutTemplate(library,selected.id,rename));setMessage('模板已改名，已有组件保持。');})}>保存模板名称</button><button type='button' onClick={()=>{onChange(library.filter(row=>row.id!==selected.id));setSelection('');setMessage('模板已从草稿移除，已有组件保持。关闭组件库后可撤销。');}}>移除这个模板</button></section>}
            <LayoutTemplatePreview key={`${collection}:${selected.id}`} project={previewProject === undefined ? project : previewProject} template={selected} source={source} surface={surface} state={state} exitPreview={exitPreview} emphasisPreview={emphasisPreview} triggerTest={triggerTest} motionPreview={motionPreview} onEndPreview={() => setState("normal")} action={action || undefined} reader={reader} />
          </>} </div>
          {task !== "reuse" && !imageAvailable && <p role="alert">模板图片缺失或不受支持，请进入外观与状态重新选择，或移除模板图片。</p>}
        </> : <p>选择一个模板查看内容。保存自己的组件后，它会出现在“我的工程”。</p>}
      </section></div>}
    </div>
    {message && <p className="layout-template-feedback" role="status" aria-hidden={nested||undefined}>{message}</p>}
    <footer aria-hidden={nested||undefined} inert={nested}>{mode === "browse" && task !== "reuse" && selected?.component.kind === "button" && <div className="layout-template-target-action"><small>原动作：{WEB_LAYOUT_ACTION_LABELS[selected.component.action]}</small><label>插入到{WEB_LAYOUT_SURFACE_LABELS[surface]}页时使用<select aria-label="模板插入按钮动作" value={action} onChange={event => setAction(event.target.value as WebLayoutAction)}><option value="" disabled>请为当前页面选择动作</option>{allowed.map(value => <option key={value} value={value}>{surface === "ending" && value === "resume" ? "回到标题／原剧情" : WEB_LAYOUT_ACTION_LABELS[value]}</option>)}</select></label>{!action && <small>原动作不适用于本页，请明确重选后插入，并确认文案。</small>}</div>}{mode === "save" ? <><button type="button" onClick={() => setMode("browse")}>返回模板库</button><button type="button" disabled={!source || !name.trim()} onClick={save}>保存为工程模板</button></> : task === "reuse" ? <button type="button" onClick={() => showTask("preview")}>返回模板预览</button> : <><button type="button" disabled={!source} onClick={() => { setMode("save"); setMessage(""); }}>保存所选组件</button><button type="button" disabled={!selected || !source || source.kind !== selected.component.kind} onClick={() => run(() => { if(selected){if(page&&onAdoptPage)openTake(['appearance']);else onStyle(selected);} })}>仅将样式套用到所选组件</button><button type="button" disabled={!onMotion || !selected || !source || source.kind !== selected.component.kind} onClick={() => run(() => { if(selected){if(page&&onAdoptPage)openTake(['motion']);else onMotion?.(selected);} })}>仅套用动效</button>{page&&onAdoptPage&&<button type='button' disabled={!selected||!source||source.kind!==selected.component.kind} onClick={()=>openTake(['appearance','motion'])}>选择类别取用到所选组件</button>}<button type="button" disabled={!selected || full || !imageAvailable || selected.component.kind === "button" && !action} onClick={() => run(() => { if (selected) onInsert(selected, action || undefined); })}>插入到当前页面</button></>}
      <small>{task === "reuse" ? "只应用已勾选的条件组与变量操作；确认前目标组件保持原设置。" : full ? "本页组件已满；仍可向同类型组件套用样式。" : "先比较取用范围再采用，未勾选参数保留；插入会创建独立组件。"}</small>
    </footer>
    {editorRequest&&selected&&collection==='project'&&<LayoutTemplateEditor initialViewport={initialViewport} template={selected} library={library} project={previewProject??project} reader={reader} page={page??{...defaultWebPageLayout(surface),components:source?[source]:[]}} surface={surface} customPageId={customPageId} source={source} initialTask={editorRequest.task} initialState={editorRequest.state} motionPresets={motionPresets} onMotionPresetsChange={onMotionPresetsChange} onSave={(rows,saved)=>{onChange(rows);setSelection(saved.id);setSearch('');setKind('all');setMode('browse');setMessage(`“${saved.name}”已保存到模板库草稿；页面尚未改变，应用外观后保存工程。`);closeEditor();}} onClose={closeEditor}/>}
    {take&&page&&<LayoutComponentGroupDialog initialViewport={initialViewport} reuseOnly singleTarget reuseNoun='页面' initialTarget={source?.id} initialScopes={take.scopes} page={page} surface={surface} customPageId={customPageId} project={take.project} reader={reader} library={[take.group]} initialIds={[]} boundActionIds={boundActionIds} onLibrary={()=>{}} onApply={(next,ids)=>{setTake(null);onAdoptPage?.(next,ids);}} onClose={()=>{setTake(null);requestAnimationFrame(()=>editorEntry.current?.isConnected&&editorEntry.current.focus({preventScroll:true}));}}/>}
  </dialog>;
}
function TemplateSample({ component, state }: { component: WebLayoutComponent; state: WebLayoutVisualState }) {
  const style = { ...component.appearance?.normal, ...(state === "normal" ? {} : component.appearance?.[state]) };
  const opacity = state === "disabled" && component.appearance?.disabled?.opacity === undefined ? (component.appearance?.normal?.opacity ?? 100) * .5 : style.opacity ?? 100;
  const button = component.kind === "button";
  const sample: CSSProperties = { color: style.color, background: style.background, borderColor: style.borderColor ?? "#686080", borderWidth: style.borderWidth ?? (button ? 1 : 0), borderStyle: "solid", borderRadius: style.radius ?? (button ? 12 : 0), padding: style.padding ?? (button ? "8px 12px" : 0), minHeight: button ? 44 : undefined, fontSize: style.fontSize ?? 18, fontWeight: style.fontWeight, textAlign: style.align ?? "center", opacity: opacity / 100 };
  return <div className="layout-template-sample" aria-label="组件样式缩略"><div style={sample}>{component.kind === "image" ? "▧ 图片区域" : component.kind === "meter" ? "▰ 数值进度条 · 真实预览见模板" : component.text}</div></div>;
}
