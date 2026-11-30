import {useLayoutEffect,useRef,useState,type PointerEvent,type CSSProperties} from 'react';
import type {StoryPoseAxis} from '@world-studio/story-language';
import {characterPoseSequenceAxisTimes,characterPoseSequenceTimes,sequenceRound,validateCharacterPoseSequence,validateCharacterPoseSequenceParameters,type CharacterPoseSequence,type PoseSequenceAxisTiming} from './character-pose-sequence';
import {editPoseSequenceTime,nudgePoseSequenceTime,poseSequenceHandleTime,snapPoseSequenceTime,type PoseSequenceTimeHandle} from './character-pose-sequence-timing';
import {POSE_TRACK_NAMES} from './character-pose-tracks';

interface Props {
 prefix:string;value:CharacterPoseSequence;selected:number;axes:readonly StoryPoseAxis[];selectedAxis:StoryPoseAxis|null;
 duration:number;unit:'ms'|'percent';sourceKey:string;
 onFocus:(handle:PoseSequenceTimeHandle)=>void;onChange:(value:CharacterPoseSequence,handle:PoseSequenceTimeHandle)=>void;
 validate:(value:CharacterPoseSequence)=>void;onError:(text:string)=>void;
}
interface Gesture {pointer:number;element:SVGGElement;base:CharacterPoseSequence;handle:PoseSequenceTimeHandle;start:number;time:number;value:CharacterPoseSequence;error:string;}
const easings=[['linear','匀速'],['ease-in','缓入'],['ease-out','缓出'],['ease-in-out','缓入缓出']] as const;
const colors={x:'#6b8fce',y:'#2b9c98',rotation:'#bd77ad',scale:'#c79245'};

/** One focused dimension, with all participating lanes visible for comparison. */
export function CharacterPoseSequenceAxisTiming({prefix,value,selected,axes,selectedAxis,duration,unit,sourceKey,onFocus,onChange,validate,onError}:Props){
 const svg=useRef<SVGSVGElement>(null),drag=useRef<Gesture|null>(null),[ghost,setGhost]=useState<Gesture|null>(null),[snap,setSnap]=useState(false);
 const axis=selectedAxis&&axes.includes(selectedAxis)?selectedAxis:axes[0],cancel=()=>{const g=drag.current;drag.current=null;setGhost(null);if(g?.element.hasPointerCapture?.(g.pointer))g.element.releasePointerCapture(g.pointer);};
 useLayoutEffect(()=>{cancel();},[JSON.stringify(value),selected,sourceKey,unit,snap]);
 useLayoutEffect(()=>()=>{const g=drag.current;drag.current=null;if(g?.element.hasPointerCapture?.(g.pointer))g.element.releasePointerCapture(g.pointer);},[]);
 const clocksValid=Boolean(validateCharacterPoseSequence(value));
 if(!axis)return <p role='note'>启用本姿态的参与维度后，可以分别编排节奏。</p>;
 if(!validateCharacterPoseSequenceParameters(value))return <p role='note'>先修正接力参数，再调整分维节奏。</p>;
 const shown=ghost?.value??value,step=value.steps[selected]!,own=step.axisTiming?.[axis],shared=characterPoseSequenceTimes(value),clock=characterPoseSequenceAxisTimes(value,axis),t=clock.steps.find(s=>s.index===selected)!,height=45+axes.length*56,x=(n:number)=>110+n*5;
 const display=(n:number)=>unit==='ms'?sequenceRound(n*duration/100):n,parse=(n:string)=>n===''?NaN:sequenceRound(Number(n)*(unit==='ms'?100/duration:1)),format=(n:number)=>`${display(n)}${unit==='ms'?'ms':'%'}`;
 const commit=(next:CharacterPoseSequence,h:PoseSequenceTimeHandle)=>{try{if(!validateCharacterPoseSequence(next))throw Error('分维边界不能越过同维度的相邻姿态、开始或接回；保持可为0。');validate(next);if(JSON.stringify(next)!==JSON.stringify(value))onChange(next,h);else onFocus(h);}catch(e){onError((e as Error).message);}};
 const edit=(h:PoseSequenceTimeHandle,n:number)=>{try{commit(editPoseSequenceTime(value,h,n),h);}catch(e){onError((e as Error).message);}};
 const patch=(timing:PoseSequenceAxisTiming|null)=>{const next={...step,axisTiming:{...step.axisTiming}};if(timing===null){delete next.axisTiming[axis];if(!Object.keys(next.axisTiming).length)delete (next as {axisTiming?:unknown}).axisTiming;}else next.axisTiming[axis]=timing;commit({...value,steps:value.steps.map((s,i)=>i===selected?next:s)},{kind:'arrival',index:selected,axis});};
 const patchReturn=(easing:typeof value.leaveEasing|null)=>{const returns={...value.axisReturns};if(easing===null)delete returns[axis];else returns[axis]={offset:value.axisReturns?.[axis]?.offset??0,easing};const next={...value,axisReturns:returns};if(!Object.keys(returns).length)delete (next as {axisReturns?:unknown}).axisReturns;commit(next,{kind:'return',axis});};
 const pos=(e:PointerEvent<SVGGElement>)=>{const el=svg.current,m=el?.getScreenCTM();if(!el||!m)return null;const p=el.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return (p.matrixTransform(m.inverse()).x-110)/5;};
 const finish=(e:PointerEvent<SVGGElement>,aborted=false)=>{const g=drag.current;if(!g||g.pointer!==e.pointerId)return;cancel();if(aborted)return;if(g.error){onError(g.error);return;}if(g.value!==g.base)onChange(g.value,g.handle);};
 const handle=(a:StoryPoseAxis,h:PoseSequenceTimeHandle,y:number,label:string)=>{
  const at=poseSequenceHandleTime(shown,h),base=poseSequenceHandleTime(value,h);
  return <g key={label} role='slider' tabIndex={0} className='pose-sequence-time-handle' style={{fill:colors[a]}} transform={`translate(${x(at)} ${y})`} aria-label={`${prefix}分维${POSE_TRACK_NAMES[a]}${label}`} aria-valuemin={0} aria-valuemax={unit==='ms'?duration:100} aria-valuenow={display(at)} aria-valuetext={format(at)} onFocus={()=>onFocus(h)} onClick={e=>{if(e.detail===0)onFocus(h);}}
   onPointerDown={e=>{if(e.button!==0)return;const p=pos(e);if(p===null)return;e.preventDefault();e.stopPropagation();e.currentTarget.focus();e.currentTarget.setPointerCapture?.(e.pointerId);const g:Gesture={pointer:e.pointerId,element:e.currentTarget,base:value,handle:h,start:p,time:base,value,error:''};drag.current=g;setGhost(g);}}
   onPointerMove={e=>{const g=drag.current,p=pos(e);if(!g||p===null||g.pointer!==e.pointerId)return;try{const next=editPoseSequenceTime(g.base,g.handle,snapPoseSequenceTime(g.time+p-g.start,duration,unit,snap,e.altKey));validate(next);const n={...g,value:next,error:''};drag.current=n;setGhost(n);}catch(error){const n={...g,error:(error as Error).message};drag.current=n;setGhost(n);}}}
   onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} onKeyDown={e=>{if(e.key==='Escape'&&drag.current){e.preventDefault();e.stopPropagation();cancel();return;}if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();edit(h,nudgePoseSequenceTime(base,duration,unit,['ArrowLeft','ArrowDown'].includes(e.key)?-1:1,e.shiftKey,e.altKey,snap));}}>
   <circle r={12} className='pose-sequence-time-hit'/>{h.kind==='arrival'?<path d='M0 -7L7 0L0 7L-7 0Z'/>:h.kind==='return'?<path d='M-6 -6H6V6H-6Z'/>:<circle r={5}/>}<title>{POSE_TRACK_NAMES[a]} · {label} · {format(at)}</title>
  </g>;
 };
 return <section className='pose-sequence-axis-timing' aria-label={`${prefix}分维节奏编辑`}>
  {!clocksValid&&<div role='note'><p>分维时间与相邻姿态发生重叠，可在这里修正到达、保持或接回，也可恢复共用节奏。</p><button type='button' onClick={()=>{const next={...value,steps:value.steps.map(s=>{const {axisTiming:_timing,...rest}=s;return rest;})};delete (next as {axisReturns?:unknown}).axisReturns;commit(next,{kind:'arrival',index:selected});}}>整段分维节奏全部恢复共用</button></div>}
  <p>移动、旋转和缩放可以错峰到达、分别停留和接回。拖动只改所在维度，其他姿态时间保持。</p>
  <div className='pose-sequence-axis-tabs'>{axes.map(a=><button type='button' key={a} aria-label={`编排${POSE_TRACK_NAMES[a]}节奏`} aria-pressed={axis===a} style={{borderColor:colors[a]}} onClick={()=>onFocus({kind:'arrival',index:selected,axis:a})}>{POSE_TRACK_NAMES[a]}{step.axisTiming?.[a]?' · 独立':' · 共用'}</button>)}</div>
  <label className='pose-sequence-check'><input type='checkbox' aria-label={`${prefix}分维时间吸附`} checked={snap} onChange={e=>setSnap(e.target.checked)}/>吸附{unit==='ms'?'25ms':'5%'}</label>
  <svg ref={svg} viewBox={`0 0 640 ${height}`} aria-label={`${prefix}分维节奏时间条`} data-axis-timing-gesture={!!ghost}>
   {[0,25,50,75,100].map(at=><g key={at}><path className='pose-sequence-time-grid' d={`M${x(at)} 22V${height-5}`}/><text x={x(at)} y={14} textAnchor='middle'>{format(at)}</text></g>)}
   {axes.map((a,i)=>{const c=characterPoseSequenceAxisTimes(shown,a),p=c.steps.find(s=>s.index===selected)!,y=43+i*56,last=c.steps.at(-1)!;return <g key={a} className='pose-sequence-axis-lane' data-axis-selected={axis===a} style={{'--sequence-row':colors[a]} as CSSProperties}>
    <g role='button' tabIndex={0} aria-label={`时间条选择${POSE_TRACK_NAMES[a]}节奏`} onClick={()=>onFocus({kind:'arrival',index:selected,axis:a})} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onFocus({kind:'arrival',index:selected,axis:a});}}}><rect x={0} y={y-15} width={630} height={46} fill='transparent' pointerEvents='all'/><text x={4} y={y+4}>{POSE_TRACK_NAMES[a].slice(0,4)}</text><path className='pose-sequence-axis-shared' d={`M${x(shared.steps[selected]!.at)} ${y-14}V${y+13}`}/><rect className='pose-sequence-transition' x={x(p.from)} y={y-7} width={Math.max(1,(p.at-p.from)*5)} height={14} rx={3}/><rect className='pose-sequence-hold' x={x(p.at)} y={y-7} width={Math.max(2,(p.end-p.at)*5)} height={14} rx={3}/><path className='pose-sequence-time-return' d={`M${x(last.end)} ${y+20}H${x(c.to)}`}/></g>
    {handle(a,{kind:'arrival',index:selected,axis:a},y,'到达边界')}{handle(a,{kind:'hold',index:selected,axis:a},y,'保持结束边界')}{handle(a,{kind:'return',axis:a},y+20,'接回边界')}
   </g>;})}
  </svg>
  {ghost&&<p role='status' data-invalid={!!ghost.error}>{ghost.error||'正在调整单个维度，松开更新舞台；Esc取消。'}</p>}
  <small>菱形到达、圆点保持结束、方块最终接回；虚线标记共用到达时间。← →微调，Shift加大，Alt精调。接回作用于整条维度轨道。</small>
  <div className='pose-sequence-axis-clock-header'><strong>{POSE_TRACK_NAMES[axis]} · 姿态{selected+1}</strong><button type='button' disabled={!own} onClick={()=>patch(null)}>本姿态此维度恢复共用节奏</button></div>
  <div className='track-pose-fields'>
   <label>到达位置（{unit==='ms'?'ms':'%'}）<input type='number' step={unit==='ms'?1:.01} aria-label={`${prefix}分维到达位置`} value={display(t.at)} onChange={e=>edit({kind:'arrival',index:selected,axis},parse(e.target.value))}/></label>
   <label>保持时长（{unit==='ms'?'ms':'%'}）<input type='number' min={0} step={unit==='ms'?1:.01} aria-label={`${prefix}分维保持时长`} value={display(t.end-t.at)} onChange={e=>edit({kind:'hold',index:selected,axis},sequenceRound(t.at+parse(e.target.value)))}/></label>
   <label>到达缓动<select aria-label={`${prefix}分维到达缓动`} value={own?.easing??step.easing} onChange={e=>patch({offset:own?.offset??0,hold:own?.hold??step.hold,easing:e.target.value as PoseSequenceAxisTiming['easing']})}>{easings.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
  </div>
  <details><summary>此维度的最终接回</summary><div className='track-pose-fields'><label>接回位置（{unit==='ms'?'ms':'%'}）<input type='number' step={unit==='ms'?1:.01} aria-label={`${prefix}分维接回位置`} value={display(clock.to)} onChange={e=>edit({kind:'return',axis},parse(e.target.value))}/></label><label>接回缓动<select aria-label={`${prefix}分维接回缓动`} value={clock.easing} onChange={e=>patchReturn(e.target.value as typeof value.leaveEasing)}>{easings.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label></div><button type='button' disabled={!value.axisReturns?.[axis]} onClick={()=>patchReturn(null)}>此维度恢复共用接回</button></details>
  <small>独立到达保存为相对共用时刻的偏移；整体调整时一起移动。关闭参与维度会保留设置，重新启用后继续使用。</small>
 </section>;
}
