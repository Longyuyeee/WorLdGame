import {useEffect,useId,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import type {CanonicalProject} from '@world-studio/project-domain';
import {performanceDuration,performanceEnd,type PerformanceArrangement} from './performance-arrangement';
import {performanceLabel} from './PerformanceCueFields';
import {copyPerformanceSelection,dragPerformanceSelection,editPerformanceTiming,performanceSelectionBounds,removePerformanceSelection} from './performance-timing-edit';
import {performanceHandoffs,type PerformanceHandoff} from './performance-handoffs';
import './styles/performance-timing.css';

const X=118,ROW=44,TOP=32;
const format=(n:number)=>Number.isFinite(n)?`${n}ms`:'待填';
interface Point{x:number;y:number;}
type Gesture={kind:'move';pointer:number;x:number;before:PerformanceArrangement;ids:readonly string[];anchor:string;scale:number;next:PerformanceArrangement;delta:number;snapped:number|null;clamped:boolean}|{kind:'box';pointer:number;from:Point;to:Point;before:readonly string[];mode:'replace'|'add'|'subtract'};
export function PerformanceTimingTimeline({arrangement,project,activeId,selection,onSelection,onChange,createId,onUndo,onRedo,original}:{arrangement:PerformanceArrangement;project:CanonicalProject;activeId:string;selection:readonly string[];onSelection:(ids:readonly string[],active:string)=>void;onChange:(a:PerformanceArrangement)=>void;createId?:()=>string;onUndo:()=>void;onRedo:()=>void;original?:PerformanceArrangement}){
 const svg=useRef<SVGSVGElement>(null),gesture=useRef<Gesture|null>(null),[ghost,setGhost]=useState<Gesture|null>(null),[manual,setManual]=useState<{start:number;span:number}|null>(null),[boxMode,setBoxMode]=useState(false),[snap,setSnap]=useState('25'),[magnetic,setMagnetic]=useState(true),[offset,setOffset]=useState(250),[gap,setGap]=useState(100),[message,setMessage]=useState(''),[error,setError]=useState('');
 const canvas=useRef<HTMLDivElement>(null),[canvasWidth,setCanvasWidth]=useState(720);
 const width=original?canvasWidth:720,W=width-X-16;
 useEffect(()=>{
  const viewport=canvas.current;
  if(!original||!viewport||typeof ResizeObserver==='undefined')return;
  const resize=()=>setCanvasWidth(Math.max(280,Math.min(720,viewport.clientWidth)));
  const observer=new ResizeObserver(resize);
  resize();
  observer.observe(viewport);
  return ()=>observer.disconnect();
 },[original]);
 const helpId=useId(),ordered=[...arrangement.cues].sort((a,b)=>a.at-b.at);
 const originalCues=new Map(original?.cues.map(cue=>[cue.id,cue]));
 const editable=ordered.filter(cue=>!originalCues.has(cue.id)).map(cue=>cue.id);
 const ids=selection.filter(id=>editable.includes(id));
 const end=performanceEnd(arrangement);
 const comparisonEnd=original?Math.max(0,...[...original.cues,...arrangement.cues].map(cue=>cue.at+performanceDuration(cue)).filter(Number.isFinite)):0;
 const extent=Math.min(120000,Math.max(1000,Math.ceil((Math.max(Number.isFinite(end)?end:750,comparisonEnd)+250)/500)*500));
 const start=manual?.start??0,span=manual?.span??extent,display=ghost?.kind==='move'?ghost.next:arrangement;
 const rows=ordered.map(c=>display.cues.find(v=>v.id===c.id)!),busy=!!ghost,key=JSON.stringify(arrangement);
 const handoffs=original?performanceHandoffs(display.cues,new Set(originalCues.keys())):[];
 const handoffByCue=new Map(handoffs.map(handoff=>[handoff.next.id,handoff]));
 const handoffSummary=useRef<HTMLElement>(null);
 const ticks=width<430?[0,.5,1]:[0,.25,.5,.75,1];
 const cancel=()=>{if(!gesture.current)return;gesture.current=null;setGhost(null);setError('');setMessage('已取消这次操作，保留操作前的时间与选择。');};
 useEffect(()=>{if(gesture.current)cancel();},[key]);
 useEffect(()=>{const blur=()=>cancel();window.addEventListener('blur',blur);return()=>{gesture.current=null;window.removeEventListener('blur',blur);};},[]);
 const run=(action:()=>void)=>{try{action();setError('');}catch(e){setError((e as Error).message);setMessage('本次操作未采用，原时间和内容保留。');}};
 const change=(a:PerformanceArrangement,note:string)=>{if(JSON.stringify(a)!==key)onChange(a);setMessage(note);};
 const choose=(id:string,event:{shiftKey:boolean;ctrlKey:boolean;metaKey:boolean},keep=false)=>{
  let next:readonly string[];
  if(event.shiftKey&&editable.includes(activeId)){const a=editable.indexOf(activeId),b=editable.indexOf(id),range=editable.slice(Math.min(a,b),Math.max(a,b)+1);next=event.ctrlKey||event.metaKey?[...new Set([...ids,...range])]:range;}
  else if(event.ctrlKey||event.metaKey)next=ids.includes(id)?ids.filter(v=>v!==id):[...ids,id];else next=keep&&ids.includes(id)?ids:[id];
  onSelection(next,id);return next;
 };
 const point=(event:PointerEvent<SVGElement>)=>{const rect=svg.current?.getBoundingClientRect();return rect&&rect.width>0?{x:(event.clientX-rect.left)/rect.width*width,y:(event.clientY-rect.top)/rect.height*(TOP+ordered.length*ROW+6)}:null;};
 const clip=(at:number,duration:number)=>{const left=X+(at-start)/span*W,right=X+(at+duration-start)/span*W;return {left:Math.max(X,left),right:Math.min(X+W,Math.max(left+8,right)),visible:left<=X+W&&right>=X};};
 const boxIds=(g:Extract<Gesture,{kind:'box'}>)=>{const left=Math.min(g.from.x,g.to.x),right=Math.max(g.from.x,g.to.x),top=Math.min(g.from.y,g.to.y),bottom=Math.max(g.from.y,g.to.y),hit=ordered.filter((c,i)=>{const b=clip(c.at,performanceDuration(c));return editable.includes(c.id)&&b.visible&&b.right>=left&&b.left<=right&&TOP+i*ROW+32>=top&&TOP+i*ROW+8<=bottom;}).map(c=>c.id);return g.mode==='add'?[...new Set([...g.before,...hit])]:g.mode==='subtract'?g.before.filter(id=>!hit.includes(id)):hit;};
 const shownIds=ghost?.kind==='box'?boxIds(ghost):ids;
 const begin=(event:PointerEvent<SVGGElement>,id:string)=>{
  if(boxMode||event.button!==0||event.isPrimary===false||gesture.current)return;event.preventDefault();event.stopPropagation();event.currentTarget.focus({preventScroll:true});
  const chosen=choose(id,event,true);if(event.ctrlKey||event.metaKey||event.shiftKey)return;
  const rect=svg.current?.getBoundingClientRect();if(!rect?.width)return;svg.current?.setPointerCapture?.(event.pointerId);
  const g:Gesture={kind:'move',pointer:event.pointerId,x:event.clientX,before:arrangement,ids:chosen,anchor:id,scale:span/(rect.width*W/width),next:arrangement,delta:0,snapped:null,clamped:false};gesture.current=g;setGhost(g);setError('');
 };
 const move=(event:PointerEvent<SVGSVGElement>,finish=false)=>{
  const g=gesture.current;if(!g||g.pointer!==event.pointerId)return;event.preventDefault();event.stopPropagation();
  if(g.kind==='box'){const p=point(event);if(!p)return;const next={...g,to:p};if(finish){const chosen=boxIds(next);gesture.current=null;setGhost(null);onSelection(chosen,chosen.includes(activeId)?activeId:chosen[0]??activeId);setMessage(`已框选${chosen.length}个动作。`);}else {gesture.current=next;setGhost(next);}return;}
  run(()=>{const requested=Math.abs(event.clientX-g.x)<3?0:(event.clientX-g.x)*g.scale,result=dragPerformanceSelection(g.before,g.ids,requested,{step:event.altKey?1:Number(snap),magnet:event.altKey||!magnetic||requested===0?0:g.scale*7,anchorId:g.anchor}),next={...g,next:result.arrangement,delta:result.delta,snapped:result.snapped,clamped:result.clamped};
   if(finish){gesture.current=null;setGhost(null);change(next.next,`已移动${g.ids.length}个动作 ${result.delta>=0?'+':''}${result.delta}ms${result.clamped?'，已到时间边界':''}；一次撤销可恢复整组。`);}else{gesture.current=next;setGhost(next);}
  });
  if(finish&&gesture.current){gesture.current=null;setGhost(null);}
 };
 const batch=(mode:'shift'|'start'|'end'|'sequence'|'zero')=>run(()=>change(editPerformanceTiming(arrangement,ids,mode,mode==='shift'?offset:mode==='sequence'?gap:0,activeId),'所选动作的时间已统一调整；外观和动效参数保留。'));
 const copy=()=>{if(createId)run(()=>{const next=copyPerformanceSelection(arrangement,ids,offset,createId);change(next.arrangement,`已复制${next.ids.length}个独立动作，可继续调整对象与效果。`);onSelection(next.ids,next.ids[0]!);});};
 const remove=()=>run(()=>{const next=removePerformanceSelection(arrangement,ids);change(next,`已移除${ids.length}个动作，可用本段撤销恢复。`);onSelection([],next.cues[0]?.id??'');});
 const keyboard=(event:KeyboardEvent<SVGGElement>,id:string)=>{
  if(gesture.current)return;if(!['ArrowLeft','ArrowRight','Enter',' '].includes(event.key))return;event.preventDefault();event.stopPropagation();
  if(event.key==='Enter'||event.key===' '){choose(id,{shiftKey:false,ctrlKey:true,metaKey:false});return;}
  const chosen=ids.includes(id)?ids:[id];onSelection(chosen,id);run(()=>{const result=dragPerformanceSelection(arrangement,chosen,(event.key==='ArrowLeft'?-1:1)*(event.altKey?1:event.shiftKey?100:Number(snap)),{step:1});change(result.arrangement,`已微调${chosen.length}个动作 ${result.delta}ms${result.clamped?'，已到时间边界':''}。`);});
 };
 const view=(nextStart:number,nextSpan:number)=>{const s=Math.max(250,Math.min(120000,Math.round(nextSpan)));setManual({span:s,start:Math.max(0,Math.min(120000-s,Math.round(nextStart)))});};
 const zoom=(factor:number)=>{const next=Math.max(250,Math.min(120000,Math.round(span*factor))),active=arrangement.cues.find(c=>c.id===activeId),focus=active&&active.at>=start&&active.at<=start+span?active.at:start+span/2;view(focus-(focus-start)/span*next,next);};
 const selectAll=()=>onSelection(editable,editable.includes(activeId)?activeId:editable[0]??'');
 const alignHandoff=({next,previousEnd}:PerformanceHandoff)=>run(()=>{
  const nextArrangement=editPerformanceTiming(arrangement,[next.id],'shift',previousEnd-next.at,next.id);
  change(nextArrangement,`新增动作从 ${format(previousEnd)} 开始，可继续调整或撤销。`);
  onSelection([next.id],next.id);
  handoffSummary.current?.focus({preventScroll:true});
 });
 const Panel=original?'div':'details';
 return <Panel className='performance-timing' open={original?undefined:true}>
  {!original&&<summary>时间编排 · {format(end)} · 已选{ids.length}项</summary>}
  <section aria-label='演出时间编排工作台' onKeyDown={e=>{
   if(e.key==='Escape'&&gesture.current){e.preventDefault();e.stopPropagation();cancel();return;}
   if((e.target as HTMLElement).matches('input,select,textarea')||gesture.current)return;
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();e.stopPropagation();selectAll();}
   else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.stopPropagation();e.shiftKey?onRedo():onUndo();}
   else if(!original&&['Delete','Backspace'].includes(e.key)&&ids.length){e.preventDefault();e.stopPropagation();remove();}
  }}>
  <div className='performance-timing-toolbar'><div><button type='button' aria-pressed={boxMode} disabled={busy} onClick={()=>setBoxMode(!boxMode)}>▧ 框选</button><button type='button' disabled={busy||!editable.length} onClick={selectAll}>{original?'全选新增':'全选'}</button><button type='button' disabled={busy||!ids.length} onClick={()=>onSelection([],activeId)}>清除选择</button></div><div><button type='button' aria-label='放大演出时间轴' disabled={busy||span<=250} onClick={()=>zoom(.5)}>＋</button><button type='button' aria-label='缩小演出时间轴' disabled={busy||span>=120000} onClick={()=>zoom(2)}>−</button><button type='button' disabled={busy} onClick={()=>setManual(null)}>适合整段</button><button type='button' disabled={busy||!ids.length} onClick={()=>run(()=>{const b=performanceSelectionBounds(arrangement,ids),s=Math.max(500,b.end-b.start+300);view(b.start-150,s);})}>定位所选</button></div></div>
  <div className='performance-timing-options'><label>吸附<select aria-label='演出时间吸附间隔' value={snap} disabled={busy} onChange={e=>setSnap(e.target.value)}><option value='1'>1ms</option><option value='10'>10ms</option><option value='25'>25ms</option><option value='50'>50ms</option><option value='100'>100ms</option></select></label><label><input type='checkbox' aria-label='吸附其他动作起止点' checked={magnetic} disabled={busy} onChange={e=>setMagnetic(e.target.checked)}/>吸附动作边缘</label><span>{start}–{start+span}ms</span></div>
  <div className='performance-timing-canvas' ref={canvas}><svg ref={svg} viewBox={`0 0 ${width} ${TOP+rows.length*ROW+6}`} height={TOP+rows.length*ROW+6} width='100%' preserveAspectRatio='none' role='group' aria-label='可直接拖动的演出时间轴' data-box-mode={boxMode} aria-describedby={helpId} tabIndex={0} onPointerDown={e=>{if(!boxMode||e.button!==0||gesture.current)return;const p=point(e);if(!p)return;e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture?.(e.pointerId);const g:Gesture={kind:'box',pointer:e.pointerId,from:p,to:p,before:ids,mode:e.altKey?'subtract':e.shiftKey||e.ctrlKey||e.metaKey?'add':'replace'};gesture.current=g;setGhost(g);setError('');}} onPointerMove={e=>move(e)} onPointerUp={e=>move(e,true)} onPointerCancel={()=>cancel()} onLostPointerCapture={()=>cancel()}>
   <defs><clipPath id={`${helpId}-clip`}><rect x={X} y={0} width={W} height={TOP+rows.length*ROW+6}/></clipPath></defs>
   <text x={8} y={21} className='performance-timing-axis-label'>动作 / 开始 → 结束</text>{ticks.map(tick=>{
    const x=X+tick*W;
    return <g key={tick} aria-hidden='true'><line x1={x} x2={x} y1={TOP-8} y2={TOP+rows.length*ROW}/>
     <text x={x} y={18} textAnchor={tick===1?'end':tick===0?'start':'middle'}>{Math.round(start+span*tick)}ms</text>
    </g>;
   })}
   {rows.map((c,i)=>{
    const duration=performanceDuration(c),b=clip(c.at,duration),chosen=shownIds.includes(c.id),label=performanceLabel(c,project);
    const before=originalCues.get(c.id),previousDuration=before?performanceDuration(before):0;
    const changed=before&&JSON.stringify(c.parameters)!==JSON.stringify(before.parameters);
    const previousBar=before&&previousDuration!==duration?clip(before.at,previousDuration):null;
    const rowStatus=before?(changed?'参数已调整':'保留'):'新增';
    const handoff=handoffByCue.get(c.id), markerX=X+(c.at-start)/span*W;
    const color=c.command==='background'?'#419c9b':c.command==='show'?'#8d6bc3':c.command==='camera'&&c.parameters.action==='effect'?'#d4913f':c.command==='camera'?'#597fc4':c.command==='textbox'?'#ba6399':'#648f58';
    return <g key={c.id} transform={`translate(0 ${TOP+i*ROW})`}><rect className={chosen?'performance-timing-row is-marked':'performance-timing-row'} x={1} y={1} width={width-2} height={ROW-3} rx={6}/>
    {!before&&<g role='checkbox' aria-checked={chosen} aria-label={`多选时间条：${c.id}`} tabIndex={busy?-1:0} className='performance-timing-check' onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();choose(c.id,{shiftKey:e.shiftKey,ctrlKey:true,metaKey:false});}} onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();choose(c.id,{shiftKey:e.shiftKey,ctrlKey:true,metaKey:false});}}}><rect x={8} y={10} width={15} height={15} rx={3}/>{chosen&&<text x={10} y={22}>✓</text>}</g>}
    <text x={29} y={16} className='performance-timing-name'><title>{label}</title>{label.length>10?label.slice(0,9)+'…':label}</text><text x={29} y={31} className='performance-timing-duration'>{c.at} → {c.at+duration}</text>
    <g clipPath={`url(#${helpId}-clip)`}>
     {previousBar?.visible&&<rect className='performance-timing-original' x={previousBar.left} y={5} width={Math.max(6,previousBar.right-previousBar.left)} height={31} rx={6}/>}
     {b.visible&&(before
      ? <g role='img' aria-label={`${rowStatus} · ${label} · ${format(c.at)}至${format(c.at+duration)}${previousBar?`，原时长${format(previousDuration)}`:''}`} className='performance-timing-reference'>
       <title>{rowStatus} · {label}{previousBar?` · 原时长 ${format(previousDuration)}`:''}</title>
       <rect x={b.left} y={8} width={Math.max(6,b.right-b.left)} height={25} rx={5} fill={color}/>
       <text x={b.left+7} y={25}>{rowStatus}</text>
      </g>
      : <g role='slider' aria-label={`移动演出时间条：${c.id}`} aria-valuemin={0} aria-valuemax={120000} aria-valuenow={Number.isFinite(c.at)?c.at:0} aria-valuetext={`${label}，${format(c.at)}开始，${format(duration)}一轮${chosen?'，已选中':''}`} aria-describedby={helpId} tabIndex={busy?-1:0} className={`performance-timing-bar${chosen?' is-marked':''}${activeId===c.id?' is-active':''}`} onPointerDown={e=>begin(e,c.id)} onKeyDown={e=>keyboard(e,c.id)}><title>{label} · {format(c.at)} → {format(c.at+duration)}；拖动移动{chosen&&ids.length>1?'整组选中动作':''}</title><rect x={b.left} y={8} width={Math.max(6,b.right-b.left)} height={25} rx={5} fill={color}/><text x={b.left+6} y={25} fill='white' aria-hidden='true'>{original?'↔ 新增':'↔'}</text></g>)}
     {handoff&&markerX>=X&&markerX<=X+W&&<path aria-hidden='true' className={`performance-timing-handoff-marker${c.at<handoff.previousEnd&&!handoff.preservesMotion?' is-early':''}`}
      d={`M ${markerX} 1 l 5 5 l -5 5 l -5 -5 z`}/>}
    </g>
   </g>;})}
   {ghost?.kind==='move'&&ghost.snapped!==null&&<line className='performance-timing-magnet' x1={X+(ghost.snapped-start)/span*W} x2={X+(ghost.snapped-start)/span*W} y1={TOP} y2={TOP+rows.length*ROW}/>}
   {ghost?.kind==='box'&&<rect className='performance-timing-marquee' x={Math.min(ghost.from.x,ghost.to.x)} y={Math.min(ghost.from.y,ghost.to.y)} width={Math.abs(ghost.to.x-ghost.from.x)} height={Math.abs(ghost.to.y-ghost.from.y)}/>}
  </svg></div>
  {manual&&<label className='performance-timing-pan'>查看时间起点<input type='range' aria-label='演出时间轴查看起点' min={0} max={120000-span} step={25} value={start} disabled={busy} onChange={e=>view(Number(e.target.value),span)}/></label>}
  {original&&<details className='performance-timing-handoffs'>
   <summary ref={handoffSummary}>同目标接替 · {handoffs.length} 处</summary>
   {handoffs.length?<ul aria-label='同一目标的动作顺序'>{handoffs.map(handoff=>{
    const {previous,next,target,previousEnd,sameTime,preservesMotion}=handoff;
    const early=next.at<previousEnd;
    const fits=previousEnd<=120000-arrangement.hold-(arrangement.waitForEnd?performanceDuration(next):0);
    const hint=preservesMotion?'按人物阶段设置承接':early?`比上一动作的标注结束早 ${format(previousEnd-next.at)}`
     :next.at===previousEnd?'接在上一动作的标注结束点':'在上一动作的标注结束后开始';
    return <li key={next.id}>
     <div><strong>{target}</strong><span>{format(next.at)} 接替{sameTime?' · 同刻按下列顺序':''}</span></div>
     <p>{performanceLabel(previous,project)}（{format(previous.at)} → {format(previousEnd)}）<span aria-hidden='true'> → </span>
      {performanceLabel(next,project)}（{format(next.at)} 开始）</p>
     <small className={early&&!preservesMotion?'is-early':undefined}>{hint}</small>
     {early&&!preservesMotion&&editable.includes(next.id)&&(fits?<button type='button' disabled={busy}
      onClick={()=>alignHandoff(handoff)}>将新增动作移到 {format(previousEnd)}</button>:<p>移到前一动作之后会超过本段的时间上限。</p>)}
    </li>;
   })}</ul>:<p>新增动作没有与本段其他动作共用同一演出目标。</p>}
  </details>}
  <details className='performance-timing-batch'><summary>批量调整 · {ids.length}个动作</summary><fieldset disabled={busy||!ids.length}><div className='performance-timing-batch-actions'><button type='button' onClick={()=>batch('zero')}>整组从0开始</button><button type='button' disabled={ids.length<2} onClick={()=>batch('start')}>起点对齐到当前动作</button><button type='button' disabled={ids.length<2} onClick={()=>batch('end')}>终点对齐到当前动作</button></div><label>{original?'整体平移（ms）':'整体平移／复制偏移（ms）'}<input type='number' aria-label='所选演出整体偏移' step={25} value={Number.isFinite(offset)?offset:''} onChange={e=>setOffset(e.target.value===''?NaN:Number(e.target.value))}/></label><div className='performance-timing-batch-actions'><button type='button' onClick={()=>batch('shift')}>平移所选动作</button>{createId&&<button type='button' onClick={copy}>复制所选动作</button>}</div><label>相邻动作结束后的间隔（ms）<input type='number' aria-label='所选演出顺排间隔' min={0} max={120000} step={25} value={Number.isFinite(gap)?gap:''} onChange={e=>setGap(e.target.value===''?NaN:Number(e.target.value))}/></label><div className='performance-timing-batch-actions'><button type='button' disabled={ids.length<2} onClick={()=>batch('sequence')}>按间隔顺排所选动作</button>{!original&&<button type='button' onClick={remove}>删除所选动作</button>}</div><small>{original?'对齐以当前新增动作为参考，顺排按调整前的时间和顺序进行。':'对齐以右侧正在编辑的当前动作为参考；顺排按操作前的时间与同起点顺序。复制会使用同一人物位置／图层，可到对象选择改为独立角色。'}</small></fieldset></details>
  <p id={helpId} className='performance-timing-help'>拖动色条移动；勾选多项后整组拖动。Ctrl／⌘点击切换，Shift连续选择。Alt关闭吸附精调1ms；← →微调，Shift为100ms。Esc取消当前拖动，松手只记一次历史。</p>
  {error&&<p role='alert' className='performance-error'>{error}</p>}<p role='status' className='performance-timing-status'>{ghost?.kind==='move'?`移动草稿：${ghost.ids.length}项 ${ghost.delta>=0?'+':''}${ghost.delta}ms${ghost.snapped!==null?' · 已吸附动作边缘':''}${ghost.clamped?' · 已到时间边界':''}，松手采用，Esc取消。`:message||'框选只改变选择；拖动和批量调整只改变开始时间，效果时长与内容保留。'}</p>
 </section></Panel>;
}
