import { useLayoutEffect, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { BranchSceneOptions, useBranchSceneDrafts } from "./branch-scene-drafts";
import { referencedBranchScenes, type BranchSceneDraft, type ChoiceDraft } from "./choice-edit";

export function CreateChoiceDialog({ sceneId, scenes, project, createId, ending, onInsert, onClose }: {
  sceneId: string;
  scenes: readonly { id: string; title: string }[];
  project?: CanonicalProject | undefined;
  createId: (prefix: string) => string;
  ending?: { name: string; placeholder: boolean } | undefined;
  onInsert: (draft: ChoiceDraft, replaceEnding: boolean, newScenes: readonly BranchSceneDraft[]) => void;
  onClose: () => void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const promptInput = useRef<HTMLInputElement>(null);
  const [prompt,setPrompt]=useState("");
  const [options,setOptions]=useState<ChoiceDraft["options"]>([
    {id:"option_1",label:"",targetSceneId:""}, {id:"option_2",label:"",targetSceneId:""},
  ]);
  const [replaceEnding,setReplaceEnding]=useState(ending?.placeholder??false);
  const [error,setError]=useState("");
  const patch=(optionId:string,value:Partial<ChoiceDraft["options"][number]>)=>{
    setOptions(current=>current.map(row=>row.id===optionId?{...row,...value}:row));
    setError("");
  };
  const targets = useBranchSceneDrafts(project, sceneId, createId, (id, targetSceneId) => patch(id, { targetSceneId }));
  const availableScenes = [...scenes, ...targets.scenes];
  const draft = { prompt, options };
  const newScenes = referencedBranchScenes(draft, targets.scenes);
  const dirty=!!prompt || options.some(row=>!!row.label||!!row.targetSceneId) || replaceEnding!==(ending?.placeholder??false);
  const valid=!!prompt.trim() && options.every(row=>row.label.trim()&&availableScenes.some(scene=>scene.id===row.targetSceneId));
  useLayoutEffect(()=>{
    const panel=dialog.current;
    panel?.showModal();
    promptInput.current?.focus({ preventScroll: true });
    return ()=>{if(panel?.open)panel.close();};
  },[]);
  return <dialog ref={dialog} className="entity-edit-dialog choice-create-dialog" aria-label="添加故事分支" onCancel={event=>{
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    if(dirty)setError("分支草稿还未插入。可以继续填写或放弃这次编辑。");
    else onClose();
  }}>
    <form onSubmit={event=>{
      event.preventDefault();
      if(!valid)return;
      try{onInsert(draft,replaceEnding,newScenes);}catch(reason){setError((reason as Error).message);}
    }}>
      <header><h2>添加故事分支</h2></header>
      <div className="choice-create-dialog__content" role="region" aria-label="分支表单" tabIndex={0}>
        <label>选择提示<input ref={promptInput} value={prompt} required onChange={event=>{setPrompt(event.target.value);setError("");}}/></label>
        <div className="choice-create-dialog__options">
          {options.map((row,index)=><fieldset key={row.id}>
            <legend>选项 {index+1}</legend>
            <label>选项文本<input aria-label={`选项 ${index+1} 的文字`} value={row.label} required onChange={event=>patch(row.id,{label:event.target.value})}/></label>
            <div className="branch-scene-field"><label>目标场景<select aria-label={`选项 ${index+1} 的目标场景`} value={row.targetSceneId} required onChange={event=>patch(row.id,{targetSceneId:event.target.value})}>
              <option value="">选择场景</option>
              <BranchSceneOptions scenes={scenes} staged={targets.scenes} originSceneId={sceneId} />
            </select></label>{targets.open && <button type="button" aria-haspopup="dialog" aria-label={`为选项 ${index+1} 新建场景`} onClick={event=>targets.open?.(row.id,event.currentTarget)}>新建场景</button>}</div>
          </fieldset>)}
        </div>
        {ending&&<label className="branch-create-ending"><input type="checkbox" checked={replaceEnding} onChange={event=>setReplaceEnding(event.target.checked)}/>
          <span>用分支替换结尾「{ending.name}」</span>
        </label>}
        {newScenes.length > 0 && <p className="branch-scene-note" role="status">插入分支时会一并创建 {newScenes.length} 个目标场景。</p>}
      </div>
      <footer>
        {error && <p role="alert">{error}</p>}
        <div className="choice-create-dialog__actions">
          <button type="button" onClick={onClose}>{dirty?"放弃分支":"取消"}</button>
          <button type="submit" className="studio-primary" disabled={!valid}>插入分支</button>
        </div>
      </footer>
    </form>
    {targets.dialog}
  </dialog>;
}
