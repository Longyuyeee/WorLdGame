import { useState } from "react";
import { WEB_LAYOUT_COMPONENT_LIMIT, webLayoutRegionNames, type WebLayoutComponent, type WebPageLayout, type WebLayoutSurface } from "@world-studio/project-domain";
import { componentLabel, updateLayoutComponent } from "./layout-component-authoring";
import { containerTreeRows } from "./layout-container-editing";
import { StudioIcon } from "./studio-icon";
import "./styles/layout-layer-browser.css";
const kinds = { text: "文字", image: "图片／图标", button: "功能按钮", meter: "数值进度条" } as const;

export function LayoutLayerList({ page, surface, selection, onSelect, onChange, onTakePreset, onTitleRegionPreset, onTakeBatchPreset, onTakeButtonStyles, onOpenContainer, onTakeContainerBatch, batchSelection, onBatchSelection,customPage=false }: {
  customPage?:boolean;page: WebPageLayout; surface: WebLayoutSurface; selection: string; onSelect: (id: string) => void; onChange: (page: WebPageLayout) => void;
  batchSelection?: readonly string[] | undefined; onBatchSelection?: ((ids: readonly string[] | undefined) => void) | undefined;
  onTakeContainerBatch?: ((ids:readonly string[],trigger:HTMLButtonElement)=>void)|undefined;
  onOpenContainer?: ((id:string, trigger:HTMLButtonElement, preset?:boolean)=>void)|undefined;
  onTakeBatchPreset?: ((trigger:HTMLButtonElement)=>void)|undefined;
  onTakePreset?: ((id: string, trigger: HTMLButtonElement) => void) | undefined;
  onTitleRegionPreset?: ((id: "primary" | "secondary", trigger: HTMLButtonElement) => void) | undefined;
  onTakeButtonStyles?: ((ids: readonly string[]) => void) | undefined;
}) {
  const [query, setQuery] = useState(""), [kind, setKind] = useState("all"), [view, setView] = useState("order"), [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [containerIds,setContainerIds]=useState<readonly string[]>();
  const selectedContainers=(containerIds??[]).filter(id=>page.containers?.some(row=>row.id===id));
  const names = webLayoutRegionNames(surface), search = query.trim().toLocaleLowerCase();
  const rows = page.components.filter(row => (kind === "all" || kind === row.kind) && `${componentLabel(row)} ${row.text}`.toLocaleLowerCase().includes(search));
  const current = page.components.find(row => row.id === selection), selectedHidden = current && (!rows.includes(current) || view === "type" && collapsed[current.kind]);
  const reveal = () => { setQuery(""); setKind("all"); if (current) setCollapsed(previous => ({ ...previous, [current.kind]: false })); };
  const multi = batchSelection !== undefined, selectedIds = batchSelection ?? [], selectedCount = page.components.filter(row => selectedIds.includes(row.id)).length;
  const buttonIds = page.components.filter(row => row.kind === "button" && (multi ? selectedIds.includes(row.id) : selection === row.id)).map(row => row.id);
  const toggle = (id: string) => onBatchSelection?.(selectedIds.includes(id) ? selectedIds.filter(value => value !== id) : [...selectedIds, id]);
  const preset = (component: WebLayoutComponent) => !multi && selection === component.id && onTakePreset &&
    <button type="button" className="layout-layer-toggle" data-layer-preset={component.id} aria-label={`图层取用预设：${componentLabel(component)}`}
      onClick={event => onTakePreset(component.id, event.currentTarget)}>预设</button>;
  const render = (component: WebLayoutComponent) => <li key={component.id} data-hidden={component.hidden} data-locked={component.locked} data-batch-selected={multi && selectedIds.includes(component.id) || undefined}>
      {multi && <label className="layout-layer-multi-check"><input type="checkbox" aria-label={`多选对象：${componentLabel(component)}`} checked={selectedIds.includes(component.id)} onChange={() => toggle(component.id)} /></label>}
      <button type="button" className="layout-layer-select" aria-label={`选择组件：${componentLabel(component)}`} aria-pressed={!multi && selection === component.id} onClick={() => onSelect(component.id)}><small>{String(page.components.indexOf(component) + 1).padStart(2, "0")}</small><StudioIcon name={component.kind === "meter" ? "meter" : component.kind === "image" ? "assets" : component.kind === "text" ? "write" : "plus"} /><span>{componentLabel(component)}</span>{component.imageStates && <small>{component.imageStates.rules.length}状态</small>}</button>
      <button type="button" className="layout-layer-toggle" aria-label={`${component.hidden ? "显示" : "隐藏"}组件：${componentLabel(component)}`} aria-pressed={!!component.hidden} onClick={() => onChange(updateLayoutComponent(page, component.id, { hidden: !component.hidden }))}>{component.hidden ? "显示" : "隐藏"}</button>
      <button type="button" className="layout-layer-toggle" aria-label={`${component.locked ? "解锁" : "锁定"}组件：${componentLabel(component)}`} aria-pressed={!!component.locked} onClick={() => onChange(updateLayoutComponent(page, component.id, { locked: !component.locked }))}>{component.locked ? "解锁" : "锁定"}</button>
      {preset(component)}
    </li>;
  return <section className="layout-layer-list" aria-label="页面图层"><div className="layout-layer-heading"><strong>页面图层</strong><small>{page.components.length} / {WEB_LAYOUT_COMPONENT_LIMIT} 个自定义组件</small></div>
    {!customPage&&<ul aria-label="系统区域图层">{(["primary", "secondary"] as const).map(id => <li key={id}><button type="button" className="layout-layer-select" aria-label={`选择组件：${names[id]}`} aria-pressed={selection === id} onClick={() => onSelect(id)}><StudioIcon name="appearance" /><span>{names[id]}</span><small>系统区</small></button>
      {surface === "title" && !multi && selection === id && onTitleRegionPreset && <button type="button" className="layout-layer-toggle"
        data-title-region-preset aria-label={`页面图层取用标题布局：${names[id]}`} onClick={event=>onTitleRegionPreset(id,event.currentTarget)}>预设</button>}
    </li>)}</ul>}
    {onOpenContainer && !!page.containers?.length && <details>
      <summary>容器图层 · {page.containers.length}</summary>
      {onTakeContainerBatch&&page.containers.length>1&&<div className="layout-layer-tools">
        <button type="button" aria-pressed={containerIds!==undefined} onClick={()=>setContainerIds(containerIds===undefined?[]:undefined)}>
          {containerIds===undefined?'多选容器':`结束容器多选 · ${selectedContainers.length}`}
        </button>
        {containerIds!==undefined&&<button type="button" disabled={selectedContainers.length<2}
          aria-label="图层为容器选区取用预设" onClick={event=>onTakeContainerBatch(selectedContainers,event.currentTarget)}>为容器选区取用预设</button>}
      </div>}
      <ul aria-label="容器图层">{containerTreeRows(page).map(({container,ancestors})=><li key={container.id} style={{paddingInlineStart:Math.min(ancestors.length,4)*10}}>
        {containerIds!==undefined&&<label className="layout-layer-multi-check">
          <input type="checkbox" aria-label={`多选容器：${container.name}`} checked={selectedContainers.includes(container.id)}
            onChange={event=>setContainerIds(event.target.checked?[...selectedContainers,container.id]:selectedContainers.filter(id=>id!==container.id))}/>
        </label>}
        <button type="button" className="layout-layer-select" aria-label={`选择容器：${container.name}`} onClick={event=>onOpenContainer(container.id,event.currentTarget)}>
          <StudioIcon name="folder"/><span>{container.name}</span>
        </button>
        {containerIds===undefined&&<button type="button" className="layout-layer-toggle" data-layer-container-preset={container.id} aria-label={`图层取用容器预设：${container.name}`} onClick={event=>onOpenContainer(container.id,event.currentTarget,true)}>预设</button>}
      </li>)}</ul>
    </details>}
    <div className="layout-layer-tools">{onBatchSelection && <><button type="button" aria-pressed={multi} disabled={!page.components.length} onClick={() => onBatchSelection(multi ? undefined : current ? [current.id] : [])}>多选图层{multi ? ` · ${selectedCount}` : ""}</button>{multi && <><div><button type="button" disabled={!rows.length} onClick={() => onBatchSelection([...new Set([...selectedIds, ...rows.map(row => row.id)])])}>加入筛选结果</button><button type="button" disabled={!selectedCount} onClick={() => onBatchSelection([])}>清空多选</button></div>{onTakeBatchPreset&&selectedCount>1&&<button type="button" data-layer-batch-preset
        aria-label="图层为选区取用预设" onClick={event=>onTakeBatchPreset(event.currentTarget)}>为选区取用预设</button>}<small>已选{selectedCount}个，当前列表外{page.components.filter(row => selectedIds.includes(row.id) && (!rows.includes(row) || view === "type" && collapsed[row.kind])).length}个。筛选保留选区。点击组件名称直接编辑单项，勾选框增减选区。</small></>}</>}<input type="search" aria-label="搜索页面图层" placeholder="搜索名称或说明" value={query} onChange={event => setQuery(event.target.value)} /><div><select aria-label="筛选图层类型" value={kind} onChange={event => setKind(event.target.value)}><option value="all">所有类型</option>{Object.entries(kinds).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select><select aria-label="图层显示方式" value={view} onChange={event => setView(event.target.value)}><option value="order">按页面顺序</option><option value="type">按类型收纳</option></select></div>
      {selectedHidden && <p>当前选中“{componentLabel(current)}”已被筛选或折叠。<button type="button" onClick={reveal}>显示所选图层</button>{preset(current)}</p>}
      {(search || kind !== "all") && <small>找到{rows.length}个对象 <button type="button" onClick={() => { setQuery(""); setKind("all"); }}>清除图层筛选</button></small>}
    </div>
    {onTakeButtonStyles && !!buttonIds.length && <div className="layout-layer-tools"><button type="button" aria-label="从图层取用按钮样式"
      onClick={() => onTakeButtonStyles(buttonIds)}>取用按钮样式{multi ? ` · ${buttonIds.length} 个按钮` : ""}</button></div>}
    {view === "order" ? <ul aria-label="自定义组件图层">{rows.map(render)}</ul> : <div className="layout-layer-groups">{Object.entries(kinds).map(([id, label]) => {
      const group = rows.filter(row => row.kind === id); return group.length > 0 && <div key={id}><button type="button" className="layout-layer-group-toggle" aria-expanded={!collapsed[id]} aria-label={`${collapsed[id] ? "展开" : "折叠"}${label}图层`} onClick={() => setCollapsed(previous => ({ ...previous, [id]: !previous[id] }))}>{collapsed[id] ? "▸" : "▾"} {label} · {group.length}</button><ul aria-label={`${label}图层`} hidden={!!collapsed[id]}>{group.map(render)}</ul></div>;
    })}<small>分组只用于查找；编号仍是页面顺序，未改动游戏叠放。</small></div>}
    {!rows.length && <p className="layout-layer-empty">{page.components.length ? "没有匹配的自定义对象，系统区域仍可选择。" : "添加文字、图片、按钮或进度条，开始组合界面。"}</p>}
  </section>;
}
