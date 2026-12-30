import { useId, useState } from "react";
import { nextActivityGoalVariable, webLayoutVariableValues, type ActivityRouteHint, type CanonicalProject } from "@world-studio/project-domain";
import { LayoutComponentConditionSettings } from "./LayoutComponentConditionSettings";
import "./styles/activity-route.css";

export function ActivityRouteSettings({focusClock,preference, setPreference, project, places, hints, problem, change, canTravel, shelf=false, journal=false}: {
  focusClock?: string | undefined;
  journal?: boolean;
  shelf?: boolean;
  preference: string | undefined;
  setPreference: (key:string) => void;
  canTravel: (optionId:string)=>boolean;
  project: CanonicalProject;
  places: readonly {id:string; label:string}[];
  hints: ActivityRouteHint[];
  problem: string;
  change: (hints: ActivityRouteHint[]) => void;
}) {
  const [selected, select] = useState(0);
  const index = Math.min(selected, hints.length - 1);
  const hint = hints[index];
  const values = webLayoutVariableValues(project.variables.variables);
  const variable = Object.keys(values)[0];
  const update = (next: ActivityRouteHint) => change(hints.map((item, i) => i === index ? next : item));
  function move(to:number) {
    const next = [...hints];
    next.splice(to, 0, ...next.splice(index, 1));
    change(next);
    select(to);
  }
  const names=useId();
  const newVariable=nextActivityGoalVariable(project);
  const keys=project.variables.variables.flatMap(v=>v.type==="string" && typeof v.id==="string"
    ? [{id:v.id,name:typeof v.name==="string" ? v.name : ""}] : []);
  const target = journal ? "行动" : shelf ? "商品" : "地点";
  return <>
    <details className="activity-route-settings">
      <summary>{journal ? "手记行动引导" : shelf ? "采购引导" : "地图行动引导"} · {hints.length} 条</summary>
      <p>{journal ? "从上往下匹配第一条可用行动，替换手记说明并标记下一步。未匹配时显示原说明。底栏行动也可选。" : shelf ? "按顺序提示第一件符合条件的商品。点击提示会翻到相应货架，缺货或钱不够时也能看原因。用背包数量或任务进度控制何时收起提示。" :
        "从上往下选第一条条件满足且可用的行动。点击提示可定位或切换目标，不会扣款或推进时间。"}</p>
      {!shelf && !journal && <label><input type="checkbox" checked={!!preference}
        onChange={e=>setPreference(e.target.checked ? newVariable : "")}/>允许玩家切换目标</label>}
      {(shelf || preference) && <label>{shelf ? "跟随地图选中的目标" : "跟踪目标保存到"}<select value={preference ?? ""} onChange={e=>setPreference(e.target.value)}>
          {shelf && <option value="">不跟随</option>}
          {!shelf && <option value={newVariable}>新建专用文本变量</option>}
          {keys.map(v=><option key={v.id} value={v.id}>{v.name || v.id} · {v.id}</option>)}
        </select></label>}
      {preference && <>
        <small>{shelf ? "选择地图使用的同一变量，目标名称也要一致。" : "切换只改指引。每个目标取第一条可办的路线，暂不可办时改用自动指引。请选择专用变量，玩家切换时会改写它。"}</small>
        <datalist id={names}>{[...new Set(hints.map(h=>h.goal?.trim()).filter(Boolean))].map(name=><option key={name} value={name}/>)}</datalist>
      </>}
      <div className="stage-question-settings-grid">
        <label>编辑引导<select value={index} disabled={!hint} onChange={e=>select(Number(e.target.value))}>
          {!hint && <option value={-1}>尚未设置</option>}
          {hints.map((row,i)=><option key={i} value={i}>{i+1} · {preference && row.goal ? row.goal+" · " : ""}{places.find(p=>p.id===row.optionId)?.label ?? "请选择"+target} · {row.text}</option>)}
        </select></label>
        <div className="activity-route-order">
          <button type="button" disabled={!places.length} onClick={()=>{
            select(hints.length);
            change([...hints,{optionId:places[0]!.id,text:""}]);
          }}>新增引导</button>
          <button type="button" disabled={index<=0} onClick={()=>move(index-1)}>上移</button>
          <button type="button" disabled={index>=hints.length-1} onClick={()=>move(index+1)}>下移</button>
          <button type="button" disabled={!hint} onClick={()=>change(hints.filter((_,i)=>i!==index))}>删除引导</button>
        </div>
      </div>
      {hint && <>
        <div className="stage-question-settings-grid">
          {preference && <label>目标名称<input list={names} maxLength={12} value={hint.goal ?? ""} placeholder="同名接续，留空按默认路线"
            onChange={e=>{
              const {goal,...rest}=hint;
              update(e.target.value.trim() ? {...rest,goal:e.target.value} : rest);
            }}/></label>}
          <label>{journal ? "推荐行动" : shelf ? "目标商品" : "引导到哪个地点或操作"}<select value={hint.optionId} onChange={e=>update({...hint,optionId:e.target.value})}>
            {!places.some(p=>p.id===hint.optionId) && <option value={hint.optionId}>重新选择{target}</option>}
            {places.map(place=><option key={place.id} value={place.id}>{place.label}</option>)}
          </select></label>
          {!shelf && !journal && (canTravel(hint.optionId) || focusClock===hint.optionId) &&
            <label>{focusClock===hint.optionId ? "时间按钮文字" : "前往按钮文字"}<input maxLength={hint.travelLabel?.includes("{") || focusClock===hint.optionId ? 48 : 12} value={hint.travelLabel ?? ""} placeholder={focusClock===hint.optionId ? "例如，等到 {开班时间}:00" : "留空只定位，例如填「去商店」"}
            onChange={e=>{
              const {travelLabel,...rest}=hint;
              update(e.target.value ? {...rest,travelLabel:e.target.value} : rest);
            }}/></label>}
          <label>玩家看到的提示<input maxLength={64} value={hint.text} placeholder="例如，买一卷票纸留给明天" onChange={e=>update({...hint,text:e.target.value})}/></label>
        </div>
        {!shelf && !journal && <small>{focusClock===hint.optionId
          ? "当前目标为等待时，时间按钮会移到提示旁。可用花括号引用变量 ID。只改按钮文字，实际推进时间仍取决于原剧情分支。"
          : canTravel(hint.optionId)
          ? "填写后会单独显示前往按钮，和直接点击目标地点一样。只想让玩家找路时留空。"
          : "时间操作、需确认或有消耗的地点只支持定位。"}</small>}
        <label><input type="checkbox" checked={!!hint.when} disabled={!variable && !hint.when} onChange={e=>{
          const {when,...rest}=hint;
          update(e.target.checked && variable ? {...rest,when:{match:"all",rules:[{variableId:variable,operator:"eq",value:values[variable]!}]}} : rest);
        }}/>按条件启用这条引导</label>
        {hint.when && <LayoutComponentConditionSettings groupOnly groupDescription="用日期、道具数量或剧情进度切换目标。" previewHint={shelf ? "隐藏的商品不会成为目标。" : "实际显示还取决于地点是否可用。"}
          project={project} component={{id:"map_route_"+index,kind:"text",conditions:{visible:hint.when}}}
          onChange={value=>{if(value?.visible) update({...hint,when:value.visible});}}/>}
      </>}
    </details>
    {problem && <p role="alert">{problem}</p>}
  </>;
}
