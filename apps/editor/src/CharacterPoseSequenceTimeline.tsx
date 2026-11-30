import {useLayoutEffect,useRef,useState,type PointerEvent} from 'react';
import {characterPoseSequenceTimes,poseSequenceStepAxes,sequenceRound,validateCharacterPoseSequence,type CharacterPoseSequence} from './character-pose-sequence';
import {editPoseSequenceTime,poseSequenceHandleTime,snapPoseSequenceTime,nudgePoseSequenceTime,type PoseSequenceTimeHandle} from './character-pose-sequence-timing';

interface Props {prefix:string;value:CharacterPoseSequence;duration:number;unit:'ms'|'percent';selected:number;sourceKey:string;onFocus:(handle:PoseSequenceTimeHandle)=>void;onChange:(value:CharacterPoseSequence,handle:PoseSequenceTimeHandle)=>void;validate:(value:CharacterPoseSequence)=>void;onError:(text:string)=>void;}
interface Gesture {pointer:number;element:SVGGElement;base:CharacterPoseSequence;handle:PoseSequenceTimeHandle;start:number;time:number;follow:boolean;value:CharacterPoseSequence;error:string;}
export function CharacterPoseSequenceTimeline({prefix,value,duration,unit,selected,sourceKey,onFocus,onChange,validate,onError}:Props){
 const svg=useRef<SVGSVGElement>(null),drag=useRef<Gesture|null>(null),[ghost,setGhost]=useState<Gesture|null>(null),[follow,setFollow]=useState(true),[snap,setSnap]=useState(false);
 const cancel=()=>{const g=drag.current;drag.current=null;setGhost(null);if(g?.element.hasPointerCapture?.(g.pointer))g.element.releasePointerCapture(g.pointer);};
 useLayoutEffect(()=>{cancel();},[JSON.stringify(value),sourceKey,follow,snap,unit]);
 useLayoutEffect(()=>()=>{const g=drag.current;drag.current=null;if(g?.element.hasPointerCapture?.(g.pointer))g.element.releasePointerCapture(g.pointer);},[]);
 if(!validateCharacterPoseSequence(value))return <p role='note'>先修正接力参数，再拖动时间条。</p>;
 const shown=ghost?.value ?? value,times=characterPoseSequenceTimes(shown),height=104+shown.steps.length*43,x=(at:number)=>110+at*5,display=(at:number)=>unit==='ms'?sequenceRound(at*duration/100):at,format=(at:number)=>`${display(at)}${unit==='ms'?'ms':'%'}`;
 const position=(e:PointerEvent<SVGGElement>)=>{const el=svg.current,m=el?.getScreenCTM();if(!el || !m)return null;const p=el.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return (p.matrixTransform(m.inverse()).x-110)/5;};
 const finish=(e:PointerEvent<SVGGElement>,aborted=false)=>{const g=drag.current;if(!g || g.pointer!==e.pointerId)return;cancel();if(aborted)return;if(g.error){onError(g.error);return;}if(g.value!==g.base)onChange(g.value,g.handle);};
 const handle=(h:PoseSequenceTimeHandle,y:number,label:string,whole=false)=>{
  const at=poseSequenceHandleTime(shown,h),baseTime=poseSequenceHandleTime(value,h);
  return <g key={label} role='slider' tabIndex={0} aria-label={`${prefix}${label}`} aria-valuemin={0} aria-valuemax={unit==='ms'?duration:100} aria-valuenow={display(at)} aria-valuetext={format(at)} transform={whole?undefined:`translate(${x(at)} ${y})`} className={`pose-sequence-time-handle${whole?' pose-sequence-time-whole':''}`} onFocus={()=>onFocus(h)} onClick={e=>{if(e.detail===0)onFocus(h);}}
   onPointerDown={e=>{if(e.button!==0)return;const p=position(e);if(p===null)return;e.preventDefault();e.stopPropagation();e.currentTarget.focus();e.currentTarget.setPointerCapture?.(e.pointerId);const g:Gesture={pointer:e.pointerId,element:e.currentTarget,base:value,handle:h,start:p,time:baseTime,follow:whole || follow,value,error:''};drag.current=g;setGhost(g);}}
   onPointerMove={e=>{const g=drag.current,p=position(e);if(!g || p===null || g.pointer!==e.pointerId)return;try{const at=snapPoseSequenceTime(g.time+p-g.start,duration,unit,snap,e.altKey),next=editPoseSequenceTime(g.base,g.handle,at,g.follow);validate(next);const nextGesture={...g,value:next,error:''};drag.current=nextGesture;setGhost(nextGesture);}catch(error){const next={...g,error:(error as Error).message};drag.current=next;setGhost(next);}}}
   onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} onKeyDown={e=>{
    if(e.key==='Escape' && drag.current){e.preventDefault();e.stopPropagation();cancel();return;}
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();
    try{const at=nudgePoseSequenceTime(baseTime,duration,unit,['ArrowLeft','ArrowDown'].includes(e.key)?-1:1,e.shiftKey,e.altKey,snap),next=editPoseSequenceTime(value,h,at,whole || follow);validate(next);if(next!==value)onChange(next,h);}catch(error){onError((error as Error).message);}
   }}>{whole?<><rect x={x(shown.start)} y={y-8} width={Math.max(2,(times.to-shown.start)*5)} height={16} rx={5}/><text x={(x(shown.start)+x(times.to))/2} y={y+4} textAnchor='middle'>整体平移</text></>:<><circle r={12} className='pose-sequence-time-hit'/>{h.kind==='arrival'?<path d='M0 -7L7 0L0 7L-7 0Z'/>:<circle r={5}/>}</>}<title>{label} · {format(at)}</title></g>;
 };
 return <section className='pose-sequence-timeline' aria-label={`${prefix}可视接力时间编排`}>
  <div className='pose-sequence-time-options'><label><input aria-label={`${prefix}接力后续跟随`} type='checkbox' checked={follow} onChange={e=>setFollow(e.target.checked)}/>后续跟随</label><label><input aria-label={`${prefix}接力时间吸附`} type='checkbox' checked={snap} onChange={e=>setSnap(e.target.checked)}/>吸附{unit==='ms'?'25ms':'5%'}</label></div>
  <svg ref={svg} viewBox={`0 0 640 ${height}`} aria-label={`${prefix}姿态接力时间条`} data-timing-gesture={!!ghost} onKeyDown={e=>{if(e.key==='Escape' && drag.current){e.preventDefault();e.stopPropagation();cancel();}}}>
   {[0,25,50,75,100].map(at=><g key={at}><path className='pose-sequence-time-grid' d={`M${x(at)} 22V${height-20}`}/><text x={x(at)} y={14} textAnchor='middle'>{format(at)}</text></g>)}
   {handle({kind:'start'},35,'整体平移接力',true)}{handle({kind:'start'},35,'调整接力开始边界')}
   {shown.steps.map((s,i)=>{const t=times.steps[i]!,y=76+i*43;return <g key={i} data-sequence-time-selected={selected===i} data-sequence-time-inactive={!poseSequenceStepAxes(shown,s).length} className={`pose-sequence-time-row pose-sequence-time-row-${i}`}><g role='button' tabIndex={0} aria-label={`时间条选择姿态${i+1}：${s.name}`} onClick={()=>onFocus({kind:'arrival',index:i})} onKeyDown={e=>{if(e.key==='Enter' || e.key===' '){e.preventDefault();onFocus({kind:'arrival',index:i});}}}><rect x={0} y={y-15} width={625} height={30} fill='transparent' pointerEvents='all'/><text x={5} y={y+4}>{i+1} · {s.name.slice(0,5)}</text><text className='pose-sequence-row-axes' x={5} y={y+20}>{s.axes===undefined?'随整段':poseSequenceStepAxes(shown,s).map(a=>({x:'横',y:'纵',rotation:'转',scale:'缩'}[a])).join('·')||'仅计时'}</text><rect className='pose-sequence-transition' x={x(t.from)} y={y-9} width={Math.max(1,(t.at-t.from)*5)} height={18} rx={3}/><rect className='pose-sequence-hold' x={x(t.at)} y={y-9} width={Math.max(2,(t.end-t.at)*5)} height={18} rx={3}/></g>{handle({kind:'arrival',index:i},y,`姿态${i+1}到达边界`)}{handle({kind:'hold',index:i},y,`姿态${i+1}保持结束边界`)}</g>;})}
   <path className='pose-sequence-time-return' d={`M${x(times.steps.at(-1)!.end)} ${height-24}H${x(times.to)}`}/><text x={5} y={height-20}>接回原动作</text>{handle({kind:'return'},height-24,'调整接力接回边界')}
  </svg>
  {ghost && <p role='status' data-invalid={!!ghost.error}>{ghost.error || '候选时间已显示，松开后更新舞台；Esc取消。'}</p>}
  <small>菱形为到达，圆点为保持结束。松开写入接力草稿，仍需整段采用。← →微调，Shift加大，Alt精调并暂时关闭吸附。</small>
  {!follow && <small>固定后续时间：改到达会借用本姿态的保持；改保持会借用下一过渡或接回。</small>}
 </section>;
}
