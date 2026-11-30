import {phaseAxisPoseData} from './character-phase-axis-values';
import {useId,useLayoutEffect,useMemo,useRef,useState,type PointerEvent,type KeyboardEvent} from 'react';
import {storyMotionAxisFrames,sampleStoryMotionAxisFrames,type StoryMotion,type StoryMotionTimedAxis} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {useMotionViewState} from './motion-editing-view';
import {PHASE_AXIS_LABELS} from './character-phase-axis-timing';
import {alignPhaseAxisWindows,editPhaseAxisWindows,phaseAxisEditLimits,phaseAxisTimeData,phaseAxisViewport,type PhaseAxisEdge,type PhaseAxisViewport} from './character-phase-axis-time-edit';
import {nudgePhaseBoundaryTime,snapPhaseBoundaryTime} from './character-phase-boundaries';

interface Props {motion:StoryMotion;phase:EditableCharacterPhase;sourceKey:string;activeAxis:StoryMotionTimedAxis;head:number;disabled:boolean;onSelect:(axis:StoryMotionTimedAxis)=>void;onChange:(m:StoryMotion)=>void;onSeek:(time:number)=>void;onError:(text:string)=>void;onGesture:(active:boolean)=>void;}
interface Gesture {pointer:number;element:SVGGElement;base:StoryMotion;axes:StoryMotionTimedAxis[];axis:StoryMotionTimedAxis;edge:PhaseAxisEdge;pointerStart:number;time:number;target:number;value:StoryMotion;error:string;snapped:boolean;}
const show=(v:number)=>Number(v.toFixed(2)),edgeLabel=(edge:PhaseAxisEdge)=>edge==='start'?'开始边界':edge==='end'?'完成边界':'时点区间';
export function CharacterPhaseAxisTimeline(props:Props){
 const {motion,phase,sourceKey,activeAxis,head,disabled,onSelect}=props,source=phaseAxisTimeData(motion,phase),{budget,spec,axes}=source;
 const svg=useRef<SVGSVGElement>(null),drag=useRef<Gesture|null>(null),[ghost,setGhost]=useState<Gesture|null>(null),clipId=useId().replace(/:/g,'');
 const latest=useRef(props);latest.current=props;
 const [storedSelection,setSelection]=useMotionViewState<StoryMotionTimedAxis[]>('phase-axis/timeline-selection',['rotation']);
 const selection=axes.filter(a=>storedSelection.includes(a));
 const [view,setView]=useMotionViewState<PhaseAxisViewport>('phase-axis/time-view',{mode:'first',zoom:1,start:0});
 const [snap,setSnap]=useMotionViewState('phase-axis/time-snap',true),[grid,setGrid]=useMotionViewState('phase-axis/time-grid',25);
 const viewport=phaseAxisViewport(view,budget,spec.clip.duration),{span,start,end,domain}=viewport,height=45+axes.length*76,x=(time:number)=>90+(time-start)/span*520;
 const release=(g:Gesture|null)=>{if(g?.element.hasPointerCapture?.(g.pointer))g.element.releasePointerCapture(g.pointer);};
 const cancel=()=>{const g=drag.current;drag.current=null;setGhost(null);latest.current.onGesture(false);release(g);};
 useLayoutEffect(()=>{cancel();},[sourceKey,phase,disabled,view.mode,view.zoom,view.start,snap,grid]);
 useLayoutEffect(()=>()=>{const g=drag.current;drag.current=null;latest.current.onGesture(false);release(g);},[]);
 const displayed=ghost?.value??motion,data=phaseAxisTimeData(displayed,phase);
 const curves=useMemo(()=>Object.fromEntries(axes.map(a=>{const independent=data.window(a).points?.some(p=>p.pose!==undefined),poses=phaseAxisPoseData(displayed,phase,a),frames=independent?poses.frames:storyMotionAxisFrames(phase,spec.clip.kind,data.window(a)),min=Math.min(...frames.map(f=>f.value)),max=Math.max(...frames.map(f=>f.value));return [a,Array.from({length:257},(_,i)=>{const at=i/256*100,p=sampleStoryMotionAxisFrames(frames,at),value=independent?(p-min)/(max-min||1):a==='opacity'?1-p:p;return `${x(at/100*spec.clip.duration)},${9-value*15}`;}).join(' ')];})),[displayed,phase,span,start]);
 const choose=(axis:StoryMotionTimedAxis,add:boolean)=>{if(disabled){latest.current.onError('请先更新或放弃本维输入，再切换维度。');return;}if(drag.current)return;if(add){setSelection(selection.includes(axis)?selection.filter(a=>a!==axis):[...selection,axis]);}else setSelection([axis]);onSelect(axis);};
 const pointerTime=(e:PointerEvent<SVGElement>)=>{const el=svg.current,matrix=el?.getScreenCTM();if(!el||!matrix)return null;const p=el.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return start+(p.matrixTransform(matrix.inverse()).x-90)/520*span;};
 const commit=(next:StoryMotion,axis:StoryMotionTimedAxis,edge:PhaseAxisEdge)=>{latest.current.onError('');if(next!==motion)latest.current.onChange(next);const w=phaseAxisTimeData(next,phase).window(axis);latest.current.onSeek((edge==='end'?w.end:w.start)/100*budget);};
 const finish=(e:PointerEvent<SVGGElement>,abort=false)=>{const g=drag.current;if(!g||g.pointer!==e.pointerId)return;cancel();if(abort)return;if(g.error){latest.current.onError(g.error);return;}commit(g.value,g.axis,g.edge);};
 const keyboard=(e:KeyboardEvent<SVGGElement>,axis:StoryMotionTimedAxis,edge:PhaseAxisEdge)=>{
  if(e.key==='Escape'&&drag.current){e.preventDefault();e.stopPropagation();cancel();return;}if(disabled||drag.current)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();choose(axis,e.shiftKey||e.ctrlKey||e.metaKey);return;}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();
  const items=selection.includes(axis)?selection:[axis],w=source.window(axis),time=(edge==='end'?w.end:w.start)/100*budget,limit=phaseAxisEditLimits(motion,phase,items,edge);
  const delta=e.key==='Home'?limit.min:e.key==='End'?limit.max:nudgePhaseBoundaryTime(time,['ArrowLeft','ArrowDown'].includes(e.key)?-1:1,{enabled:snap,grid},e.shiftKey,e.altKey)-time;
  setSelection(items);onSelect(axis);try{commit(editPhaseAxisWindows(motion,phase,items,edge,delta),axis,edge);}catch(error){latest.current.onError((error as Error).message);}
 };
 const handle=(axis:StoryMotionTimedAxis,edge:PhaseAxisEdge,y:number)=>{
  const w=data.window(axis),base=source.window(axis),s=w.start/100*budget,t=(edge==='end'?w.end:w.start)/100*budget,baseTime=(edge==='end'?base.end:base.start)/100*budget,items=selection.includes(axis)?selection:[axis],limit=phaseAxisEditLimits(motion,phase,items,edge),visible=edge==='move'?w.end/100*budget>=start&&s<=end:t>=start&&t<=end;
  return <g key={edge} role='slider' aria-label={`${PHASE_AXIS_LABELS[axis]}独立${edgeLabel(edge)}`} aria-disabled={disabled||!visible} aria-valuemin={show(baseTime+limit.min)} aria-valuemax={show(baseTime+limit.max)} aria-valuenow={show(t)} aria-valuetext={edge==='move'?`${show(s)}–${show(w.end/100*budget)}ms · ${items.length}维一起平移`:`${show(t)}ms · ${items.length}维一起调整`} tabIndex={disabled||!visible?-1:0} className={`phase-axis-time-handle phase-axis-${axis}`} data-edge={edge} data-picked={selection.includes(axis)} data-visible={visible}
   onFocus={()=>{if(!disabled&&!drag.current)latest.current.onSeek(baseTime);}}
   onKeyDown={e=>keyboard(e,axis,edge)}
   onPointerDown={e=>{e.stopPropagation();if(disabled||!visible||e.button!==0||drag.current)return;const at=pointerTime(e);if(at===null)return;e.preventDefault();e.currentTarget.focus();if(e.shiftKey||e.ctrlKey||e.metaKey){choose(axis,true);return;}setSelection(items);onSelect(axis);e.currentTarget.setPointerCapture?.(e.pointerId);const g:Gesture={pointer:e.pointerId,element:e.currentTarget,base:motion,axes:items,axis,edge,pointerStart:at,time:baseTime,target:baseTime,value:motion,error:'',snapped:false};drag.current=g;setGhost(g);latest.current.onGesture(true);}}
   onPointerMove={e=>{const g=drag.current,at=pointerTime(e);if(!g||g.pointer!==e.pointerId||at===null)return;const raw=g.time+at-g.pointerStart,marks=[0,budget,...axes.filter(a=>!g.axes.includes(a)).flatMap(a=>{const w=source.window(a);return [w.start/100*budget,w.end/100*budget];}),...(head>=0&&head<=budget&&Math.abs(head-g.time)>1?[head]:[])],width=svg.current!.getBoundingClientRect().width,tolerance=span*8/Math.max(1,width*520/640);try{const target=snapPhaseBoundaryTime(raw,{enabled:snap,grid},marks,tolerance,e.altKey),value=editPhaseAxisWindows(g.base,phase,g.axes,g.edge,target-g.time),next={...g,target,value,error:'',snapped:snap&&!e.altKey&&Math.abs(target-raw)>.01};drag.current=next;setGhost(next);}catch(error){const next={...g,target:raw,error:(error as Error).message,snapped:false};drag.current=next;setGhost(next);}}}
   onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
   {edge==='move'?<rect x={Math.max(90,x(s))} y={y+19} width={Math.max(1,Math.min(610,x(w.end/100*budget))-Math.max(90,x(s)))} height={12} rx={4}/>:<g transform={`translate(${x(t)} ${y+25})`}><rect className='phase-axis-time-hit' x={-9} y={-12} width={18} height={24}/><path d={edge==='start'?'M3 -9H-3V9H3':'M-3 -9H3V9H-3'}/></g>}
   <title>{PHASE_AXIS_LABELS[axis]}{edgeLabel(edge)} · 拖动或方向键调整{items.length>1?`整组${items.length}维`:''}</title>
  </g>;
 };
 const busy=disabled||!!ghost,changeView=(patch:Partial<PhaseAxisViewport>)=>setView({...view,...patch}),align=(kind:'start'|'end'|'copy')=>{try{commit(alignPhaseAxisWindows(motion,phase,selection,activeAxis,kind),activeAxis,kind==='end'?'end':'start');}catch(error){latest.current.onError((error as Error).message);}};
 return <section className='phase-axis-timeline' aria-label='可拖动分维时点'>
  <div className='phase-axis-time-toolbar'><label>视窗<select aria-label='分维时间范围' disabled={busy} value={view.mode} onChange={e=>changeView({mode:e.target.value as PhaseAxisViewport['mode'],start:0,zoom:1})}><option value='first'>首程精调</option><option value='cycle'>完整周期</option></select></label><label>放大<select aria-label='分维时间缩放' disabled={busy} value={viewport.zoom} onChange={e=>{const zoom=Number(e.target.value),nextSpan=domain/zoom;changeView({zoom,start:Math.max(0,Math.min(domain-nextSpan,start+span/2-nextSpan/2))});}}>{[1,2,4,8].map(z=><option key={z} value={z}>{z}×</option>)}</select></label><label className='phase-axis-time-check'><input type='checkbox' aria-label='分维时间吸附' disabled={busy} checked={snap} onChange={e=>setSnap(e.target.checked)}/>吸附</label><label>网格<select aria-label='分维时间吸附网格' value={grid} disabled={busy||!snap} onChange={e=>setGrid(Number(e.target.value))}>{[1,5,10,25,50,100].map(v=><option key={v} value={v}>{v}ms</option>)}</select></label></div>
  <div className='phase-axis-actions'><button type='button' disabled={busy||start===0} onClick={()=>changeView({start:Math.max(0,start-span/2)})}>时间窗向前</button><button type='button' disabled={busy||end>=domain} onClick={()=>changeView({start:Math.min(domain-span,start+span/2)})}>时间窗向后</button><button type='button' disabled={busy} onClick={()=>{const w=source.window(activeAxis),width=(w.end-w.start)/100*budget,z=[8,4,2,1].find(v=>budget/v>=width*1.2)??1;changeView({mode:'first',zoom:z,start:Math.max(0,Math.min(budget-budget/z,(w.start+w.end)/200*budget-budget/z/2))});}}>聚焦当前区间</button><button type='button' disabled={busy} onClick={()=>changeView({start:Math.max(0,Math.min(domain-span,head-span/2))})}>播放头居中</button><button type='button' disabled={busy} onClick={()=>changeView({zoom:1,start:0})}>适合时间范围</button></div>
  {viewport.zoom>1&&<label className='phase-axis-pan'>平移时间窗<input type='range' aria-label='分维时间窗起点' min={0} max={domain-span} step={.1} disabled={busy} value={start} onChange={e=>changeView({start:Number(e.target.value)})}/><small>{show(start)}–{show(end)}ms</small></label>}
  <div className='phase-axis-actions'><button type='button' disabled={busy} onClick={()=>setSelection(axes)}>全选表现维度</button><button type='button' disabled={busy||!selection.length} onClick={()=>setSelection([])}>清空表现选区</button><span aria-live='polite'>已选{selection.length}维{selection.length?` · ${selection.map(a=>PHASE_AXIS_LABELS[a]).join('、')}`:''}</span></div>
  <svg ref={svg} viewBox={`0 0 640 ${height}`} aria-label='分维时点时间图' data-axis-gesture={!!ghost}>
   <defs><clipPath id={clipId}><rect x={88} y={24} width={524} height={height-24}/></clipPath></defs>
   {[0,.25,.5,.75,1].map(p=><g key={p}><path className='phase-axis-grid' d={`M${90+p*520} 22V${height-6}`}/><text x={90+p*520} y={14} textAnchor='middle'>{show(start+p*span)}ms</text></g>)}
   {axes.map((a,i)=>{const y=49+i*76;return <g key={a} data-axis-picked={a===activeAxis} data-axis-selected={selection.includes(a)}>
    <g role='button' tabIndex={busy?-1:0} aria-disabled={busy} aria-label={`选择${PHASE_AXIS_LABELS[a]}独立时点`} aria-pressed={a===activeAxis} onClick={e=>choose(a,e.shiftKey||e.ctrlKey||e.metaKey)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(a,e.shiftKey||e.ctrlKey||e.metaKey);}}}><rect className='phase-axis-row' x={0} y={y-24} width={632} height={71} rx={6}/><text x={6} y={y-5}>{PHASE_AXIS_LABELS[a]}</text><text className='phase-axis-hint' x={6} y={y+13}>{data.timing?.[a]?'独立时点':'跟随阶段'}</text><text className='phase-axis-hint' x={6} y={y+30}>{selection.includes(a)?'✓ 已选':''}</text></g>
    <g clipPath={`url(#${clipId})`}><polyline className={`phase-axis-line phase-axis-${a}`} transform={`translate(0 ${y-4})`} points={curves[a]}/>{handle(a,'move',y)}{handle(a,'start',y)}{handle(a,'end',y)}</g>
   </g>;})}
   {head>=start&&head<=end&&<path className='phase-axis-head' d={`M${x(head)} 22V${height-6}`}/>}
   {ghost&&ghost.target>=start&&ghost.target<=end&&<path className='phase-axis-time-guide' data-invalid={!!ghost.error} d={`M${x(ghost.target)} 22V${height-6}`}/>}
  </svg>
  {ghost&&<p role='status' data-invalid={!!ghost.error}>{ghost.error||`${ghost.snapped?'吸附至':'候选时点'}${show(ghost.target)}ms · ${ghost.axes.length}维；松开更新舞台，Esc取消。`}</p>}
  {head<start||head>end?<small>播放头{show(head)}ms在视窗外，可用“播放头居中”定位。</small>:null}
  <details><summary>多维对齐与复制</summary><div className='phase-axis-actions'><button type='button' disabled={busy||selection.length<2||!selection.includes(activeAxis)} onClick={()=>align('start')}>开始对齐当前维度</button><button type='button' disabled={busy||selection.length<2||!selection.includes(activeAxis)} onClick={()=>align('end')}>完成对齐当前维度</button><button type='button' disabled={busy||selection.length<2||!selection.includes(activeAxis)} onClick={()=>align('copy')}>复制当前时点</button></div><small>以当前{PHASE_AXIS_LABELS[activeAxis]}为参照，对齐只改对应边界，复制包含缓动；参照跟随阶段时，复制会让其他选中维也跟随阶段。每次操作记一步历史。</small></details>
  <small>拖动两端改开始／完成，拖动中间色条平移区间。Shift／Ctrl／⌘点行或边界多选；修饰键＋Enter／空格也可多选。选中维度一起调整，方向键微调，Shift加大10倍，Alt按1ms并跳过吸附，Home／End到整组可用边界。缩放和平移只改变视窗。</small>
 </section>;
}
