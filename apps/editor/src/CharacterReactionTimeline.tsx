import {useEffect,useId,useRef,useState,type KeyboardEvent,type PointerEvent} from "react";
import type {StoryMotion} from "@world-studio/story-language";
import {editReactionTimeline,reactionTimelineError,reactionTimelineKey,reactionTimelineSchedule} from "./character-reaction-timeline";

const names:Record<string,string>={nod:"点头",shake:"轻颤",pulse:"强调"},colors=["#a37bd7","#269c91","#ce8a3d","#d36c96","#648bd2","#85a347"];
interface Gesture {pointer:number;x:number;width:number;axis:number;index:number;kind:"start"|"duration";initial:number;before:StoryMotion;key:string;follow:boolean;last?:number;}
export function CharacterReactionTimeline({motion,selected,onSelect,onChange,onEdit}:{motion:StoryMotion;selected:number;onSelect:(index:number)=>void;onChange:(motion:StoryMotion)=>void;onEdit:(index:number)=>void}) {
 const schedule=reactionTimelineSchedule(motion),valid=!reactionTimelineError(motion),extent=Math.max(1000,...schedule.map(s=>Number.isFinite(s.end)?s.end+200:0));
 const [axis,setAxis]=useState(()=>Math.ceil(extent/500)*500),[follow,setFollow]=useState(true),[candidate,setCandidate]=useState<StoryMotion|null>(null),[active,setActive]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const gesture=useRef<Gesture|null>(null),key=reactionTimelineKey(motion),latest=useRef({motion,onChange});latest.current={motion,onChange};
 const railSpan=Math.max(axis,extent),help=useId(),display=reactionTimelineSchedule(candidate ?? motion);
 const cancel=(message="已取消拖动，反应草稿保持原样。")=>{gesture.current=null;setCandidate(null);setActive(false);setError("");setNotice(message);};
 useEffect(()=>{if(gesture.current && gesture.current.key!==key)cancel("来源已变化，已取消这次拖动。");},[key]);
 useEffect(()=>{if(!gesture.current)setAxis(v=>Math.max(v,Math.ceil(extent/500)*500));},[extent,active]);
 const start=(event:PointerEvent<HTMLButtonElement>,index:number,kind:Gesture["kind"])=>{
  if(event.button!==0 || !valid || gesture.current)return;const rail=event.currentTarget.closest(".reaction-timeline-rail"),width=rail?.getBoundingClientRect().width,part=schedule[index];if(!width || !part)return;
  event.preventDefault();event.stopPropagation();event.currentTarget.focus({preventScroll:true});event.currentTarget.setPointerCapture(event.pointerId);
  gesture.current={pointer:event.pointerId,x:event.clientX,width,axis:railSpan,index,kind,initial:kind==="start"?part.start:part.end-part.start,before:motion,key,follow};
  onSelect(index);setActive(true);setError("");setNotice("拖动中；松开更新静音播放器，Esc取消。Alt精调1ms。");
 };
 const drag=(event:PointerEvent<HTMLButtonElement>,finish=false)=>{
  const g=gesture.current;if(!g || g.pointer!==event.pointerId)return;event.preventDefault();event.stopPropagation();
  const step=event.altKey?1:25,requested=g.initial+Math.round((event.clientX-g.x)/g.width*g.axis/step)*step;
  if(!finish && requested===g.last)return;g.last=requested;
  try{
   const result=editReactionTimeline(g.before,g.index,g.kind,requested,g.follow);setCandidate(result.motion);setError("");setNotice(`${g.kind==="start"?"起点":"段总时长"}${result.actual}ms${result.actual!==requested?`（请求${requested}ms，按重复次数取最近整数周期）`:""}，尚未应用到剧情。`);
   if(finish){gesture.current=null;setCandidate(null);setActive(false);if(reactionTimelineKey(result.motion)!==g.key)latest.current.onChange(result.motion);}
  }catch(e){setError((e as Error).message);if(finish){gesture.current=null;setCandidate(null);setActive(false);setNotice("终点无效，已放弃这次拖动，原草稿保持。");}}
 };
 const keyboard=(event:KeyboardEvent<HTMLButtonElement>,index:number,kind:Gesture["kind"])=>{
  if(event.key==="Escape" && gesture.current){event.preventDefault();event.stopPropagation();cancel();return;}
  if(gesture.current || !valid || !["ArrowLeft","ArrowRight"].includes(event.key))return;
  event.preventDefault();event.stopPropagation();onSelect(index);const part=schedule[index]!;
  const requested=(kind==="start"?part.start:part.end-part.start)+(event.key==="ArrowLeft"?-1:1)*(event.altKey?(kind==="duration"?part.clip.repeat:1):event.shiftKey?100:25);
  try{const result=editReactionTimeline(motion,index,kind,requested,follow);onChange(result.motion);setError("");setNotice(`已调整第${index+1}段${kind==="start"?"起点":"总时长"}为${result.actual}ms，尚未应用到剧情。`);}catch(e){setError((e as Error).message);}
 };
 return <section className="reaction-timeline" aria-label="连续反应时间轨道">
  <label className="reaction-timeline-follow"><input type="checkbox" aria-label="调整时让后续反应段一起跟随" checked={follow} disabled={active} onChange={e=>setFollow(e.target.checked)}/>后续反应段一起跟随</label>
  <div className="reaction-timeline-tools"><button type="button" disabled={active || !valid} onClick={()=>setAxis(Math.ceil(extent/500)*500)}>适合全部反应</button><button type="button" disabled={active || !valid} onClick={()=>setAxis(v=>Math.max(1000,Math.ceil(v/1000)*500))}>放大时间轨道</button><button type="button" disabled={active || axis>=180000} onClick={()=>setAxis(v=>Math.min(180000,v*2))}>缩小时间轨道</button></div>
  <div className="reaction-timeline-ruler" aria-hidden="true"><span>0</span><span>{Math.round(axis/2)}ms</span><span>{axis}ms</span></div>
  {display.map((part,index)=><div className="reaction-timeline-row" data-selected={selected===index} key={index}>
   <button type="button" className="reaction-timeline-name" aria-label={`编辑第${index+1}段反应：${names[part.clip.kind]}`} aria-pressed={selected===index} disabled={active} onClick={()=>onEdit(index)}><span style={{background:colors[index]}}>{index+1}</span><strong>{names[part.clip.kind]}</strong><small>{Number.isFinite(part.start)?`${part.start}–${part.end}ms · ${part.clip.repeat}次`:"修正段落参数"}</small></button>
   <div className="reaction-timeline-scroll"><div className="reaction-timeline-rail" style={{minWidth:Math.max(100,railSpan/axis*100)+"%"}}><div className="reaction-timeline-clip" style={{left:`${Number.isFinite(part.start)?part.start/railSpan*100:0}%`,width:`${Number.isFinite(part.end)?(part.end-part.start)/railSpan*100:0}%`,background:colors[index]}}>
    {(["start","duration"] as const).map(kind=><button type="button" key={kind} role="slider" className={kind==="start"?"reaction-timeline-move":"reaction-timeline-resize"} disabled={!valid} aria-label={`${kind==="start"?"移动":"调整"}第${index+1}段反应${kind==="start"?"起点":"总时长"}`} aria-valuemin={kind==="start"?0:100*part.clip.repeat} aria-valuemax={kind==="start"?Math.max(axis,part.start):5000*part.clip.repeat} aria-valuenow={Number.isFinite(part.end)?kind==="start"?part.start:part.end-part.start:undefined} aria-describedby={help} onFocus={()=>onSelect(index)} onPointerDown={e=>start(e,index,kind)} onPointerMove={e=>drag(e)} onPointerUp={e=>drag(e,true)} onPointerCancel={()=>cancel()} onLostPointerCapture={()=>{if(gesture.current)cancel();}} onKeyDown={e=>keyboard(e,index,kind)}>{kind==="start"?"↔":"Ⅱ"}</button>)}
   </div></div></div>
  </div>)}
  <p id={help}>拖中间移动起点，拖右边缘调整整段时长（含重复次数）。← →微调25ms，Shift为100ms；Alt精调起点1ms、长度一个整数周期。松开更新播放器；Esc取消。关闭跟随后需有足够间隔，顺序段不能重叠。</p>
  {!valid && <p role="note">{reactionTimelineError(motion)}仍可到段落参数修正。</p>}{error && <p role="alert">{error}</p>}<p role="status">{notice || "点段落标题编辑动作、方向、路径和中心；拖动按25ms吸附。"}</p>
 </section>;
}
