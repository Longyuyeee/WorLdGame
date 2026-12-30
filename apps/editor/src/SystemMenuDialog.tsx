import { useState } from "react";
import { defaultSystemMenu, isSystemMenu, systemLabels, webPlayerCoverAssets,
  type CanonicalProject, type JsonObject, type SystemAction, type SystemMenuConfig } from "@world-studio/project-domain";
import { SystemCard } from "../../player-shell/src/SystemMenu";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import "./styles/reading-frame-dialog.css";
import "./styles/system-menu-dialog.css";

export function SystemMenuDialog({initial,project,reader,onApply,onClose}:{
  initial:SystemMenuConfig|undefined;project:CanonicalProject;reader:AssetLibraryReader|null;
  onApply:(config:SystemMenuConfig|undefined)=>void;onClose:()=>void;
}) {
  const [menu,setMenu]=useState(initial??defaultSystemMenu);
  const [selected,select]=useState<SystemAction>(menu.entries[0]!.action);
  const [past,setPast]=useState<SystemMenuConfig[]>([]);
  const [future,setFuture]=useState<SystemMenuConfig[]>([]);
  const index=menu.entries.findIndex(e=>e.action===selected);
  const valid=isSystemMenu(menu);
  const art=webPlayerCoverAssets(project).find(a=>a.kind==="background");
  const background=useWipeArtwork(art?.source as JsonObject|undefined,reader);
  function edit(changes:Partial<SystemMenuConfig>){
    setPast([...past.slice(-49),menu]);setFuture([]);
    setMenu({...menu,...changes} as SystemMenuConfig);
  }
  function move(delta:number){
    const rows=[...menu.entries];
    const [entry]=rows.splice(index,1);
    rows.splice(index+delta,0,entry!);
    edit({entries:rows});
  }
  return <WorkspaceDialog title="布置系统菜单" location="阅读时打开菜单" initialFocusLabel={"选择入口 · "+systemLabels[menu.entries[0]!.action]}
    className="rf-dialog sys-editor" onClose={onClose}
    footer={<footer>
      {initial && <button type="button" onClick={()=>onApply(undefined)}>还原原菜单</button>}
      <small>使用菜单后，记得应用玩家外观并保存工程。</small>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!valid} onClick={()=>onApply(menu)}>使用菜单</button>
    </footer>}>
    <div className="rf-editor">
      <aside>
        <strong>入口顺序</strong>
        {menu.entries.map(({action,label})=><button key={action} type="button"
          aria-label={"选择入口 · "+systemLabels[action]} aria-pressed={action===selected}
          onClick={()=>select(action)}>{label||systemLabels[action]}</button>)}
        <div className="rf-pairs">
          <button type="button" disabled={index===0} onClick={()=>move(-1)}>上移</button>
          <button type="button" disabled={index===menu.entries.length-1} onClick={()=>move(1)}>下移</button>
        </div>
      </aside>
      <section>
        <div className="rf-tools">
          <strong>横屏预览</strong>
          <button type="button" disabled={!past.length} onClick={()=>{
            setFuture([menu,...future]);setMenu(past.at(-1)!);setPast(past.slice(0,-1));
          }}>撤销</button>
          <button type="button" disabled={!future.length} onClick={()=>{
            setPast([...past,menu]);setMenu(future[0]!);setFuture(future.slice(1));
          }}>重做</button>
        </div>
        <div className="rf-preview" style={{backgroundImage:background?"url("+background+")":undefined}}>
          <div className="sys-sample"><SystemCard config={menu} current="当前场景　 /　 说话人　　此处显示正在阅读的段落。"
            selected={selected} onPick={select}/></div>
        </div>
        <small>点预览中的入口来编辑。更多操作保留原阅读菜单。选用道具等专用入口仍按原设置打开。</small>
      </section>
      <fieldset>
        <strong>当前动作 · {systemLabels[selected]}</strong>
        <label>入口文字<input maxLength={12} value={menu.entries[index]!.label}
          onChange={e=>edit({entries:menu.entries.map(row=>row.action===selected?{...row,label:e.target.value}:row)})}/></label>
        <label>菜单标题<input maxLength={12} value={menu.heading} onChange={e=>edit({heading:e.target.value})}/></label>
        <label>返回按钮<input maxLength={12} value={menu.resume} onChange={e=>edit({resume:e.target.value})}/></label>
        <div className="rf-pairs">
          <label>停靠位置<select aria-label="停靠位置" value={menu.anchor} onChange={e=>edit({anchor:e.target.value as SystemMenuConfig["anchor"]})}>
            <option value="left">靠左</option><option value="center">居中</option><option value="right">靠右</option>
          </select></label>
          <label>每行入口<select aria-label="每行入口" value={menu.columns} onChange={e=>edit({columns:e.target.value==="2"?2:3})}>
            <option value="2">2 项</option><option value="3">3 项</option>
          </select></label>
          <label>菜单底色<input type="color" value={menu.panel} onChange={e=>edit({panel:e.target.value})}/></label>
          <label>强调色<input type="color" value={menu.accent} onChange={e=>edit({accent:e.target.value})}/></label>
        </div>
        <label className="rf-check"><input type="checkbox" checked={menu.excerpt} onChange={e=>edit({excerpt:e.target.checked})}/>显示当前段落</label>
        {!valid && <small role="alert" className="rf-warning">文字不能留空，按钮名称不能重复。</small>}
        <button type="button" onClick={()=>edit(defaultSystemMenu)}>恢复默认设置</button>
      </fieldset>
    </div>
  </WorkspaceDialog>;
}
