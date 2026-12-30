import { createContext, useContext, useMemo, useState, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { listWindow, type ListKind, type VariableLayouts, type VariableListLayout } from "@world-studio/project-domain";
import "./variable-lists.css";

type Cursor = {id:string; index:number};
const ListContext = createContext<{layouts:VariableLayouts|undefined; positions:Map<string,Cursor>} | null>(null);

export function ListProvider({layouts, projectId, children}:{
  layouts:VariableLayouts|undefined; projectId:string; children:ReactNode;
}) {
  const positions = useMemo(() => new Map<string,Cursor>(), [projectId]);
  const context = useMemo(() => ({layouts, positions}), [layouts, positions]);
  return <ListContext.Provider value={context}>{children}</ListContext.Provider>;
}
export function useListPositions() {
  return useContext(ListContext)?.positions;
}
export function useListLayout(kind:ListKind) {
  return useContext(ListContext)?.layouts?.[kind];
}
export function listStyle(layout:VariableListLayout) {
  return { "--vl-width":layout.width+"%", "--vl-left":layout.align==="start"?"0":"auto",
    "--vl-right":layout.align==="end"?"0":"auto", "--vl-gap":layout.gap+"px",
    "--vl-cols":layout.columns, "--vl-rows":layout.rows,
    "--vl-selected":layout.selected, "--vl-disabled":layout.disabled } as CSSProperties;
}

export type VariableEntry = {
  id:string; title:string; meta:string; unavailable?:boolean | undefined; icon?:ReactNode;
  detail?:ReactNode;
};
export function VariableList({layout, name, scope, entries, initialId, emptyAction, preview=false, onActivate, adjacent}:{
  layout:VariableListLayout; name:string; scope:string; entries:readonly VariableEntry[];
  initialId?:string|undefined; emptyAction?:ReactNode; preview?:boolean;
  onActivate?:(id:string)=>void; adjacent?:"records"|"shelf"|undefined;
}) {
  const saved=useListPositions();
  const node=useRef<HTMLDivElement>(null);
  const [cursor,setCursor]=useState<Cursor|undefined>(()=>initialId ? {id:initialId,index:0} : saved?.get(scope));
  const [opened,setOpened]=useState<string>();
  const focusNext=useRef<"tile"|"back"|null>(null);
  const {page,index,start,capacity,pages}=listWindow(entries.map(row=>row.id),layout,cursor);
  const current=entries[index];
  const detail=opened && opened===current?.id ? current : undefined;
  const focusTile=()=>node.current?.querySelector<HTMLButtonElement>("[data-vl-current]")?.focus({preventScroll:true});
  function choose(i:number, focus:boolean) {
    const row=entries[i];
    if (!row) return;
    if (i===index && cursor?.id===row.id) { if(focus)focusTile();return; }
    if (focus) focusNext.current="tile";
    setCursor({id:row.id,index:i});
  }
  useLayoutEffect(()=>{
    if (opened && !detail) {
      setOpened(undefined);
      focusNext.current="tile";
    }
    if (current) {
      const next={id:current.id,index};
      if (current.id!==cursor?.id || index!==cursor.index) setCursor(next);
      if (!preview) saved?.set(scope,next);
    }
    if (focusNext.current==="back") node.current?.querySelector<HTMLButtonElement>("[data-vl-back]")?.focus({preventScroll:true});
    if (focusNext.current==="tile") focusTile();
    focusNext.current=null;
  },[current?.id,index,opened,detail?.id,scope,saved,preview,cursor]);
  function close() {
    focusNext.current="tile";
    setOpened(undefined);
  }
  function keys(e:KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
    if (detail) {
      if (e.key==="Escape" && (e.target as Element).closest("dialog")===node.current?.closest("dialog")) {
        e.stopPropagation(); e.preventDefault();
        if (!e.repeat) close();
      }
      return;
    }
    if (!current) return;
    const move: Record<string,number> = {ArrowLeft:index-1,ArrowRight:index+1,ArrowDown:index+layout.columns,
      ArrowUp:index-layout.columns, Home:0,End:entries.length-1,
      PageUp:page ? index-capacity : index,PageDown:page+1<pages ? index+capacity : index};
    const to=move[e.key];
    if(typeof to!=="number")return;
    e.stopPropagation();e.preventDefault();
    choose(Math.min(entries.length-1,Math.max(0,to)),true);
  }
  const panel=<div className="vl-panel" data-vl={scope} ref={node} data-columns={layout.columns} data-rows={layout.rows} style={listStyle(layout)} onKeyDown={keys} role="group" aria-label={name}>
    {!current ? <div className="vl-empty"><p role="status">{layout.empty}</p>{emptyAction}</div> :
      detail ? <div className="vl-open">
        <button type="button" data-vl-back="" onClick={close}>‹ 返回列表</button>
        <div className="vl-scroll" tabIndex={0} key={detail.id}>
          <strong>{detail.title}</strong><small>{detail.meta}</small>
          {detail.detail}
        </div>
      </div> : <>
      <div className="vl-grid">
        {entries.slice(start,start+capacity).map((row,i)=>
          <button type="button" key={row.id} className="vl-tile" data-vl-id={row.id} data-vl-current={index===i+start||undefined}
            aria-current={index===i+start ? "true" : undefined} data-unavailable={row.unavailable||undefined} title={row.title} aria-label={row.title} aria-description={row.meta}
            onFocus={()=>choose(start+i,false)}
            onClick={()=>{
              choose(start+i,false);
              if(onActivate)onActivate(row.id);
              else if(!adjacent){focusNext.current="back";setOpened(row.id);}
            }}>
            {row.icon}<span><b>{row.title}</b><small>{row.meta}</small></span>
          </button>)}
      </div>
      <div className="vl-pages">
        <button type="button" aria-label="上一页" disabled={!page} onClick={()=>choose(start-capacity,true)}>‹</button>
        <span aria-live="polite">{page+1} / {pages}　·　共 {entries.length} 项</span>
        <button type="button" aria-label="下一页" disabled={page+1===pages} onClick={()=>choose(start+capacity,true)}>›</button>
      </div>
    </>}
  </div>;
  if (!adjacent) return panel;
  return <div className="vl-split" data-preview={adjacent}>
    <div aria-live="polite" className="vl-adjacent">
      {current && <><strong>{current.title}</strong><small>{current.meta}</small></>}
    </div>
    <div>{panel}</div>
  </div>;
}
