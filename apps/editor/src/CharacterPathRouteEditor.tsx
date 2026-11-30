import { CharacterPathTimingSettings,type CharacterPathTiming } from "./CharacterPathTimingSettings";
import { CharacterPathTangentSettings } from "./CharacterPathTangentSettings";
import { editCharacterPathPatch } from "./character-path-tangents";
import type { ExitPathPoint } from "./character-exit-path";
import { useContext, useId, useLayoutEffect, useRef } from "react";
import { MotionEditingViewContext, useMotionViewState } from "./motion-editing-view";
import { STORY_PATH_SEGMENT_LIMIT,storyMotionPathSegments,type StoryMotionExitPath,type StoryMotionShape } from "@world-studio/story-language";
import { CharacterPathCanvas } from "./CharacterPathCanvas";
import { insertCharacterPathNode,removeCharacterPathNode } from "./character-path-route";
export function CharacterPathRouteEditor({path,unit,prefix="",originLabel="起点",endLabel="终点",endName="路径终点",reverse=false,strength=1,timing,onChange}:{path:StoryMotionExitPath;unit:StoryMotionShape["unit"];prefix?:string;originLabel?:string;endLabel?:string;endName?:string;reverse?:boolean;strength?:number;timing?:CharacterPathTiming;onChange:(path:StoryMotionExitPath)=>void}) {
  const [selection,setSelection]=useMotionViewState(`${prefix}/path-selection`,0),parts=storyMotionPathSegments(path),index=Math.min(selection,parts.length-1),selected=parts[index]!,last=index === parts.length-1;
  const [point,setPoint]=useMotionViewState<ExitPathPoint>(`${prefix}/path-point`,"end"),limit=(unit ?? "px") === "px"?240:100;
  const context=useContext(MotionEditingViewContext),owner=useId(),latest=useRef({onChange,setSelection,setPoint});latest.current={onChange,setSelection,setPoint};
  const pathKey=JSON.stringify(path),bindPath=context?.bindPath;
  useLayoutEffect(()=>{bindPath?.({owner,path,index,unit,strength,point,onSelectPoint:value=>latest.current.setPoint(value),label:`${context?.label ?? "剧情实例"} · ${prefix || "退场"} · 第${index+1}段`,reverse,onChange:value=>latest.current.onChange(value),onSelect:value=>latest.current.setSelection(value)},owner);},[owner,pathKey,index,point,unit,strength,prefix,reverse,bindPath,context?.label]);
  useLayoutEffect(()=>()=>bindPath?.(null,owner),[bindPath,owner]);
  const percent=(share:number)=>Number.isFinite(share)?`${Number((share*100).toFixed(1))}%`:"待填写";
  return <section className="character-path-route" aria-label={`${prefix}路径编排`}>
    <header><strong>路径 · {parts.length}段</strong><small>{reverse?"入场从末端沿节点逆向回到站位":"按节点顺序连接；往返时沿原路返回"}</small></header>
    {parts.length>1 && <nav className="path-route-list" aria-label={`${prefix}路径段列表`}>{parts.map((p,i)=><button type="button" key={i} aria-label={`${prefix}编辑第${i+1}段路径`} aria-pressed={i === index} onClick={()=>setSelection(i)}><strong>{i+1} · {i === parts.length-1?endLabel:`节点${i+1}`}</strong><small>移动{percent(p.end-p.start)}{p.hold>0?` · 停留${percent(p.holdEnd-p.end)}`:""}</small></button>)}</nav>}
    <div className="path-route-tools"><button type="button" disabled={parts.length>=STORY_PATH_SEGMENT_LIMIT || !Number.isFinite(selected.time) || selected.time<.02} onClick={()=>{onChange(insertCharacterPathNode(path,index));setSelection(index);}}>在本段中间加节点</button><button type="button" disabled={last} onClick={()=>{onChange(removeCharacterPathNode(path,index));setSelection(Math.max(0,index-1));}}>删除当前中间节点</button></div>
    <CharacterPathTimingSettings path={path} index={index} prefix={prefix} timing={timing} onChange={onChange} onSelect={setSelection}/>
    <CharacterPathTangentSettings path={path} index={index} point={point} onPoint={setPoint} limit={limit} prefix={prefix} onChange={onChange}/>
    <CharacterPathCanvas key={index} prefix={prefix} activePoint={point} onActivePoint={setPoint} route={{path,index,onChange}} path={{x:selected.x,y:selected.y,control1X:selected.control1X,control1Y:selected.control1Y,control2X:selected.control2X,control2Y:selected.control2Y}} unit={unit} start={{x:selected.fromX,y:selected.fromY}} context={parts} originLabel={index === 0?originLabel:`节点${index}`} endLabel={last?endLabel:`节点${index+1}`} endName={last?endName:`路径节点${index+1}`} onChange={patch=>onChange(editCharacterPathPatch(path,index,patch,limit))}/>
    <small>最多{STORY_PATH_SEGMENT_LIMIT}段。加节点按曲线中点分割，坐标保留两位小数，本段缓动改为线性；删除中间节点后直接接向下一节点，按剩余份数分配用时。</small>
  </section>;
}
