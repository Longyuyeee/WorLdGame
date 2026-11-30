import {isWebSaveButtonScope,WEB_SAVE_BUTTON_ACTIONS,WEB_SAVE_BUTTON_KINDS,type WebSaveButtonScope} from "@world-studio/project-domain";

export function SaveButtonScopeControls({scope,onChange,prefix=""}:{scope:WebSaveButtonScope;onChange:(scope:WebSaveButtonScope)=>void;prefix?:string}){
  const change=(next:WebSaveButtonScope)=>{
    if(isWebSaveButtonScope(next))onChange(next);
    else onChange({...next,action:"all"});
  };
  return <div className="reading-toolbar-grid">
    <label>槽位类型<select aria-label={prefix+"槽位类型"} value={scope.kind} onChange={event=>change({...scope,kind:event.target.value as WebSaveButtonScope["kind"]})}>
      <option value="all">所有槽位</option>{Object.entries(WEB_SAVE_BUTTON_KINDS).map(([id,name])=><option key={id} value={id}>{name}槽位</option>)}
    </select></label>
    <label>按钮操作<select aria-label={prefix+"按钮操作"} value={scope.action} onChange={event=>change({...scope,action:event.target.value as WebSaveButtonScope["action"]})}>
      <option value="all">所有操作</option>{Object.entries(WEB_SAVE_BUTTON_ACTIONS).filter(([action])=>isWebSaveButtonScope({...scope,action:action as WebSaveButtonScope["action"]}))
        .map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>
  </div>;
}
