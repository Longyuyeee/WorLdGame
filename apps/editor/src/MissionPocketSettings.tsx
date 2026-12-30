import { useState,useMemo } from "react";
import {pocketSources,samePocketLink,type PocketUse,type CanonicalProject,type ActivityBoard,type MissionPocket,type SharedItem} from "@world-studio/project-domain";

export function JournalPocketSettings({project,board,onChange}:{
  project:CanonicalProject;board:ActivityBoard;onChange:(board:ActivityBoard)=>void;
}) {
  const sources=useMemo(()=>pocketSources(project),[project]);
  if(!sources.length && !board.pocketLink)return null;
  return <label>背包快捷操作<select value={sources.findIndex(option=>samePocketLink(option.link,board.pocketLink))}
    onChange={event=>{
      const {pocketLink,...rest}=board;
      const selected=sources[Number(event.target.value)];
      onChange(selected ? {...rest,pocketLink:selected.link} : rest);
    }}>
    <option value={-1}>不显示快捷操作</option>
    {sources.map(({title,action},i)=><option key={i} value={i}>{title} › {action.item.name} · {action.rule.label}</option>)}
  </select><small>引用地图背包的消耗与属性设置。使用后留在这份手记。</small></label>;
}

export function MissionPocketSettings({board, numbers,items, places, onChange}: {
  numbers:readonly {id:string;name:string}[];
  board: ActivityBoard; items: readonly SharedItem[]; places: readonly {id:string;label:string}[];
  onChange: (board:ActivityBoard)=>void;
}) {
  const pocket = board.missionPocket;
  const [selected, setSelected] = useState("");
  const item = items.find(entry=>entry.id===selected) ?? items[0];
  const row = pocket?.items.find(entry=>entry.id===item?.id);
  function update(value: MissionPocket | undefined) {
    const {missionPocket, ...rest} = board;
    onChange(value ? {...rest, missionPocket:value} : rest);
  }
  const attributes=numbers.filter(v=>!items.some(good=>good.stock===v.id));
  const use=row?.use;
  function setUse(value:PocketUse|undefined){
    if(!row || !pocket)return;
    const {use,...plain}=row;
    update({...pocket,items:pocket.items.map(entry=>entry!==row ? entry : value ? {...plain,use:value} : plain)});
  }
  return <details><summary>任务页与背包</summary><fieldset className="activity-shift-settings pocket-settings"><legend>任务页导航</legend>
    <label><input type="checkbox" checked={!!board.missionBrief} onChange={e=>{
      const {missionBrief,...rest}=board;onChange(e.target.checked ? {...rest,missionBrief:true} : rest);
    }}/>委托详情显示班次、办理消耗与到场携带清单</label>
    <label><input type="checkbox" checked={!!board.readyMissionsFirst} onChange={event=>{
      const {readyMissionsFirst,...rest}=board;
      onChange(event.target.checked ? {...rest,readyMissionsFirst:true} : rest);
    }}/>可办委托优先，允许玩家只看现在可办的委托</label>
    <label>页首当前目标<input value={board.missionHint ?? ""} placeholder="例如 {当前目标变量}"
      onChange={event=>onChange({...board,missionHint:event.target.value})}/></label>
    <label><input type="checkbox" checked={!!pocket} disabled={!pocket && !items.length}
      onChange={event=>update(event.target.checked ? {title:"随身物品",includeMissing:false,items:items.map(item=>({id:item.id,source:""}))} : undefined)}/>
      从委托页查看随身物品</label>
    {!items.length && <small>先在共享道具中添加物品，即可在这里选用。</small>}
    {pocket && <>
      <label>背包名称<input value={pocket.title} onChange={event=>update({...pocket,title:event.target.value})}/></label>
      <label><input type="checkbox" checked={pocket.includeMissing} onChange={event=>update({...pocket,includeMissing:event.target.checked})}/>展示数量为零的物品及获取地点</label>
      {item && <>
        <label>配置道具<select aria-label="配置道具" value={item.id} onChange={event=>setSelected(event.target.value)}>
          {items.map(choice=><option key={choice.id} value={choice.id}>{choice.name}</option>)}</select></label>
        <label><input type="checkbox" checked={!!row} onChange={event=>update({...pocket,items:event.target.checked
          ? [...pocket.items,{id:item.id,source:""}] : pocket.items.filter(entry=>entry.id!==item.id)})}/>在此背包显示「{item.name}」</label>
        {row && <label>获取地点<select aria-label={item.name+"的获取地点"} value={row.source} onChange={event=>update({...pocket,
          items:pocket.items.map(entry=>entry===row ? {...entry,source:event.target.value} : entry)})}>
          <option value="">不设置来源地点</option>{places.map(place=><option key={place.id} value={place.id}>{place.label}</option>)}</select></label>}
        {row && !item.caseKey && <>
          <label><input type="checkbox" checked={!!use} disabled={!use && !attributes.length}
            onChange={e=>setUse(e.target.checked ? {label:("使用"+item.name).slice(0,16),cost:1,variable:"",gain:1,limit:10} : undefined)}/>
            允许使用「{item.name}」提升属性</label>
          {use && <fieldset className="pocket-effect"><legend>使用效果</legend>
            <label>按钮名称<input maxLength={16} value={use.label} onChange={e=>setUse({...use,label:e.target.value})}/></label>
            <label>提升属性<select value={use.variable} onChange={e=>setUse({...use,variable:e.target.value})}>
              <option value="">选择数值变量</option>
              {attributes.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
            </select></label>
            {([["cost","每次消耗"],["gain","增加量"],["limit","属性上限"]] as const).map(([key,label])=>
              <label key={key}>{label}<input type="number" min={1} step={1} value={use[key] || ""}
                onChange={e=>setUse({...use,[key]:Number(e.target.value)})}/></label>)}
            <small>确认后扣除 {use.cost} 份，最多增加 {use.gain}，已达上限时不消耗。手机与委托背包同步生效。</small>
          </fieldset>}
          {!attributes.length && <small>请先创建一个独立的数值变量作为人物属性。</small>}
        </>}
      </>}
      {pocket.items.filter(row=>!items.some(item=>item.id===row.id)).map(row=><button type="button" key={row.id}
        onClick={()=>update({...pocket,items:pocket.items.filter(entry=>entry.id!==row.id)})}>移除失效道具 {row.id}</button>)}
    </>}
  </fieldset></details>;
}
