import {useState} from "react";
import {applyReadingStatus,consecutiveReadingLines,readReadingStatus,type CanonicalProject,type ReadingStatus} from "@world-studio/project-domain";
import {WorkspaceDialog} from "./WorkspaceDialog";

export function ReadingStatusSettings({project,sceneId,textId,disabled,onApply}:{
  project:CanonicalProject;sceneId:string;textId:string;disabled:boolean;onApply:(next:CanonicalProject)=>void;
}){
  const [open,setOpen]=useState(false);
  const [enabled,setEnabled]=useState(false);
  const [draft,setDraft]=useState<ReadingStatus>({label:"",accent:"#207655",side:"left"});
  const [group,setGroup]=useState(false);
  const current=readReadingStatus(project,sceneId,textId);
  const lines=open ? consecutiveReadingLines(project,sceneId,textId) : [];
  return <><button type="button" disabled={disabled} aria-haspopup="dialog" onClick={()=>{
    setDraft(current ?? {label:"",accent:"#207655",side:"left"});setEnabled(!!current);setGroup(false);setOpen(true);
  }}>{current ? "阅读状态 · "+current.label : "阅读状态"}</button>
  {open && <WorkspaceDialog title="阅读状态" onClose={()=>setOpen(false)} footer={<footer>
    <button type="button" onClick={()=>setOpen(false)}>取消</button><button type="button" className="studio-primary" disabled={enabled && !draft.label.trim()}
      onClick={()=>{onApply(applyReadingStatus(project,sceneId,textId,enabled?draft:undefined,group));setOpen(false);}}>应用</button></footer>}>
    <div className="stage-question-settings">
      <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>在舞台角落显示状态</label>
      {enabled && <><label>状态文字<input maxLength={24} value={draft.label} placeholder="例如：证言中" onChange={e=>setDraft({...draft,label:e.target.value})}/></label>
        <label>底色<input type="color" value={draft.accent} onChange={e=>setDraft({...draft,accent:e.target.value})}/></label>
        <label>位置<select aria-label="状态位置" value={draft.side} onChange={e=>setDraft({...draft,side:e.target.value==="right"?"right":"left"})}>
          <option value="left">左上</option><option value="right">右上</option></select></label></>}
      {lines.length>1 && <label><input type="checkbox" checked={group} onChange={e=>setGroup(e.target.checked)}/>应用到连续的 {lines.length} 句同一人台词或旁白</label>}
    </div></WorkspaceDialog>}</>;
}
