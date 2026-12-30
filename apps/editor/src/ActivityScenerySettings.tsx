import "../../player-shell/src/shift-acting.css";
import { useMemo, useState, type CSSProperties } from "react";
import { activityWeekLabels, activityTime, webLayoutVariableValues, webPlayerCoverAssets, readActivityBoard,
  type ActivityBoard, type ActivityScenery, type CanonicalProject, type JsonObject } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { useWipeArtwork } from "./WipeRegionDialog";
import { LayoutComponentConditionSettings } from "./LayoutComponentConditionSettings";
import "./styles/activity-scenery.css";

export function ActivityScenerySettings({project,reader,board,problem,onChange}:{
  project:CanonicalProject;reader:AssetLibraryReader|null;board:ActivityBoard;problem:string;
  onChange:(rules:ActivityScenery[])=>void;
}) {
  const [replay,restart]=useState(0);
  const rules=board.scenery ?? [];
  const map=board.layout==="map";
  const [selected,select]=useState(0);
  const index=Math.min(selected,rules.length-1);
  const row=rules[index];
  const images=webPlayerCoverAssets(project);
  const image=(id?:string)=>images.find(a=>(a.assetId ?? a.id)===id)?.source as JsonObject|undefined;
  const background=useWipeArtwork(image(row?.background || (map ? board.mapImage : undefined)),reader);
  const actor=useWipeArtwork(image(row?.portrait),reader);
  const values=webLayoutVariableValues(project.variables.variables);
  const variable=Object.keys(values)[0];
  const [expanded,setExpanded]=useState(false);
  const sources=useMemo(()=>expanded ? Object.entries(project.scripts).flatMap(([sceneId,script])=>
    script.statements.flatMap(s=>{
      if (s.kind!=="choice" || typeof s.id!=="string" || !script.preservedFields?.activityBoards) return [];
      const source=readActivityBoard(project,{sceneId,choiceId:s.id});
      if (!source?.scenery?.length || map && source.scenery.some(rule=>rule.portrait)) return [];
      const title=project.scenes.find(item=>item.id===sceneId)?.title ?? sceneId;
      return [{name:title+" · "+(String(s.prompt ?? "").split("\n")[0] || s.id),rules:source.scenery}];
    })) : [],[expanded,project,map]);
  const update=(value:ActivityScenery)=>onChange(rules.map((r,i)=>i===index ? value : r));
  const insert=(rows:ActivityScenery[])=>{select(rules.length);onChange([...rules,...structuredClone(rows)]);};
  const move=(to:number)=>{
    if (!row) return;
    const next=[...rules];next.splice(index,1);next.splice(to,0,row);onChange(next);select(to);
  };
  const x=row?.x ?? (board.scenePanel==="left"?72:board.scenePanel==="right"?28:50);
  const hours=Array.from({length:25},(_,i)=><option value={i} key={i}>{i===24 ? "24:00" : activityTime(i)}</option>);
  const assets=images.map(a=><option key={String(a.assetId ?? a.id)} value={String(a.assetId ?? a.id)}>{String(a.displayName ?? a.assetId ?? a.id)}</option>);
  return <>
    <details className="activity-scenery-settings" onToggle={e=>{
      const section=e.currentTarget;
      setExpanded(section.open);
      if (section.open) requestAnimationFrame(()=>{
        if (section.open && section.isConnected) section.scrollIntoView({block:"nearest"});
      });
    }}>
      <summary>时段画面 · {rules.length} 条</summary>
      <small>按顺序采用第一条满足时间和剧情条件的画面。其余时间沿用原背景。{map ? "换图时请保持地点位置一致。" : board.pageSize ? "选中有插画的商品时优先显示商品。" : ""}</small>
      <div className="scenery-order">
        <button type="button" disabled={rules.length>=16} onClick={()=>insert([{name:"新时段",start:6,end:18}])}>新增时段</button>
        <button type="button" disabled={!row || rules.length>=16} onClick={()=>row && insert([{...row,name:row.name.slice(0,20)+" 副本"}])}>复制</button>
        <button type="button" disabled={index<=0} onClick={()=>move(index-1)}>上移</button>
        <button type="button" disabled={index>=rules.length-1} onClick={()=>move(index+1)}>下移</button>
        <button type="button" disabled={!row} onClick={()=>onChange(rules.filter((_,i)=>i!==index))}>移除</button>
        {sources.length>0 && <select aria-label="从分支追加整组画面" value="" onChange={e=>{
          const source=sources[Number(e.target.value)];if(source)insert(source.rules);
        }}><option value="" disabled>从分支追加整组画面…</option>
          {sources.map((source,i)=><option key={i} value={i} disabled={rules.length+source.rules.length>16}>{source.name} · {source.rules.length} 条</option>)}
        </select>}
      </div>
      {row && <>
        <div className="stage-question-settings-grid">
          <label>编辑时段<select value={index} onChange={e=>select(Number(e.target.value))}>{rules.map((r,i)=>
            <option key={i} value={i}>{i+1} · {r.name} · {r.start} 至 {r.end} 时</option>)}</select></label>
          <label>时段名称<input maxLength={24} value={row.name} onChange={e=>update({...row,name:e.target.value})}/></label>
          <label>开始<select value={row.start} onChange={e=>update({...row,start:Number(e.target.value)})}>{hours.slice(0,24)}</select></label>
          <label>结束{row.end<row.start?"（次日）":""}<select value={row.end} onChange={e=>update({...row,end:Number(e.target.value)})}>{hours}</select></label>
        </div>
        <div className="scenery-order" role="group" aria-label="每周生效日">
          <button type="button" aria-pressed={!row.weekdays} onClick={()=>{const {weekdays,...rest}=row;update(rest);}}>每天</button>
          {activityWeekLabels.map((day,i)=>{
            const days=row.weekdays ?? [];
            const on=days.includes(i+1);
            return <button type="button" key={day} aria-pressed={on} onClick={()=>{
              const next=on ? days.filter(d=>d!==i+1) : [...days,i+1];
              const {weekdays,...rest}=row;
              update(next.length && next.length<7 ? {...rest,weekdays:next} : rest);
            }}>周{day}</button>;
          })}
        </div>
        <div className="scenery-edit">
          <div className="scenery-shot" data-shift-light={row.light} aria-label="本条画面预览">
            {background && <img alt="" src={background}/>}
            {actor && <img alt="" className="scenery-character" key={index+"-"+replay} data-shift-entry={row.entrance}
              src={actor} style={{"--shift-duration":(row.duration ?? 520)+"ms","--shift-delay":(row.delay ?? 0)+"ms",left:x+"%",height:(row.height ?? 96)+"%", transform:"translateX(-50%)"+(row.mirror ? " scaleX(-1)" : "")} as CSSProperties}/>}
            {board.scenePanel && <span data-side={board.scenePanel}>行动区</span>}
          </div>
          <div>
            <label>时段背景<select value={row.background ?? ""} onChange={e=>{
              const {background,...rest}=row;update(e.target.value ? {...rest,background:e.target.value} : rest);
            }}><option value="">沿用原背景</option>{assets}</select></label>
            {(!map || row.portrait) && <label>出场立绘<select value={row.portrait ?? ""} onChange={e=>{
              const {portrait,entrance,delay,duration,...rest}=row;update(e.target.value ? {...rest,portrait:e.target.value} : rest);
            }}><option value="">不出场</option>{!map && assets}</select></label>}
            {row.portrait && <>
              <label>水平位置　{x}%<input type="range" min={0} max={100} value={x} onChange={e=>update({...row,x:Number(e.target.value)})}/></label>
              <label>立绘高度　{row.height ?? 96}%<input type="range" min={25} max={160} value={row.height ?? 96} onChange={e=>update({...row,height:Number(e.target.value)})}/></label>
              <label><input type="checkbox" checked={!!row.mirror} onChange={e=>{const {mirror,...rest}=row;update(e.target.checked ? {...rest,mirror:true} : rest);}}/>水平翻转</label>
            </>}
          </div>
        </div>
        <fieldset className="cycle-config"><legend>场景演出</legend>
          <div className="cycle-line">
            <label>背景光色<select value={row.light ?? ""} onChange={e=>{
              const {light,...rest}=row;
              update(e.target.value ? {...row,light:e.target.value as NonNullable<ActivityScenery["light"]>} : rest);
            }}><option value="">原图</option><option value="warm">暖光</option><option value="cool">冷调</option><option value="dusk">暮色</option></select></label>
            {row.portrait && <label>立绘入场<select value={row.entrance ?? ""} onChange={e=>{
              const {entrance,duration,delay,...rest}=row;
              update(e.target.value ? {...row,entrance:e.target.value as NonNullable<ActivityScenery["entrance"]>} : rest);
              restart(n=>n+1);
            }}><option value="">立即显示</option><option value="fade">淡入</option><option value="right">从右入场</option>
              <option value="left">从左入场</option><option value="rise">上浮</option></select></label>}
          </div>
          {row.portrait && row.entrance && <div className="cycle-line">
            <label>时长（毫秒）<input type="number" min={100} max={3000} value={row.duration ?? 520} onChange={e=>update({...row,duration:Number(e.target.value)})}/></label>
            <label>延迟（毫秒）<input type="number" min={0} max={2000} value={row.delay ?? 0} onChange={e=>update({...row,delay:Number(e.target.value)})}/></label>
            <button type="button" onClick={()=>restart(n=>n+1)}>重播</button>
          </div>}
        </fieldset>
        <small>预览只显示所选规则。结束时刻即换班，跨午夜按开始当天的星期判断。</small>
        <label><input type="checkbox" checked={!!row.when} disabled={!variable && !row.when} onChange={e=>{
          const {when,...rest}=row;update(e.target.checked && variable ? {...rest,when:{match:"all",rules:[{variableId:variable,operator:"eq",value:values[variable]!}]}} : rest);
        }}/>额外限定剧情条件</label>
        {row.when && <LayoutComponentConditionSettings groupOnly groupDescription="可根据角色状态、任务进度或已过天数切换画面。" previewHint="时间与星期也需要同时符合。"
          project={project} component={{id:"scenery_"+index,kind:"text",conditions:{visible:row.when}}}
          onChange={v=>{if(v?.visible) update({...row,when:v.visible});}}/>}
      </>}
    </details>
    {problem && <p role="alert">{problem}</p>}
  </>;
}
