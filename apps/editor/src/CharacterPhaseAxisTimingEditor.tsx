import {useLayoutEffect,useState} from 'react';
import {type StoryMotion,type StoryMotionTimedAxis,type StoryMotionAxisWindow} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {useMotionViewState} from './motion-editing-view';
import {characterPhaseAxisPreset,characterPhaseAxisTiming,PHASE_AXIS_LABELS,setCharacterPhaseAxisWindow} from './character-phase-axis-timing';
import {CharacterPhaseAxisTimeline} from './CharacterPhaseAxisTimeline';
import {CharacterPhaseAxisPointsEditor} from './CharacterPhaseAxisPointsEditor';
import './styles/character-phase-axis-timing.css';

const ms=(v:number)=>String(Number(v.toFixed(2))),numeric=(v:string)=>v.trim()===''?NaN:Number(v),easings={'linear':'匀速','ease-in':'缓入','ease-out':'缓出','ease-in-out':'缓入缓出'} as const;
interface Props {motion:StoryMotion;phase:EditableCharacterPhase;sourceKey:string;head:number;disabled:boolean;onChange:(m:StoryMotion)=>void;onSeek:(time:number)=>void;onError:(message:string)=>void;onPending:(pending:boolean)=>void;onEditAppearance:()=>void;onPreview?:((m:StoryMotion|null,label?:string)=>void)|undefined;}
interface Draft {signature:string;enabled:boolean;start:string;end:string;easing:StoryMotionAxisWindow['easing'];}
export function CharacterPhaseAxisTimingEditor(props:Props){
 const {motion,phase,disabled,onChange,onError,onPending}=props,{spec,timing,axes:allAxes}=characterPhaseAxisTiming(motion,phase),axes=allAxes.filter(axis=>phase!=='exit'||axis!=='scale'||spec.clip.kind==='shrink-out');
 const [storedAxis,setAxis]=useMotionViewState<StoryMotionTimedAxis>('phase-axis/selected','rotation'),axis=axes.includes(storedAxis)?storedAxis:axes[0]!,[pending,setPending]=useState(false),[dragging,setDragging]=useState(false),busy=pending||dragging;
 const [tool,setTool]=useMotionViewState<'window'|'points'>('phase-axis/tool','window');
 useLayoutEffect(()=>onPending(busy),[busy,onPending]);useLayoutEffect(()=>()=>onPending(false),[onPending]);
 const select=(next:StoryMotionTimedAxis)=>{if(pending){onError('请先更新或放弃本维输入，再切换维度。');return;}setAxis(next);};
 const preset=(kind:'together'|'stagger'|'settle')=>{try{onChange(characterPhaseAxisPreset(motion,phase,kind));}catch(e){onError((e as Error).message);}};
 return <section className='phase-axis-editor' aria-label='阶段分维独立时点'>
  <header><strong>位移照常，其他表现各有时点</strong><small>路径与分段停留继续由“路径时间”控制；这里单独安排旋转、缩放和淡变。</small></header>
  <nav className='phase-axis-presets' aria-label='分维时点起点'>
   <button type='button' disabled={disabled||busy} onClick={()=>preset('stagger')}>{phase==='entrance'?'先显现再转身':phase==='idle'?'大小先变，转动跟随':spec.clip.kind==='shrink-out'?'先缩小再淡出':'晚些淡出'}</button>
   <button type='button' disabled={disabled||busy} onClick={()=>preset('settle')}>{phase==='exit'?'留到最后再淡出':'提前完成并停稳'}</button>
   <button type='button' disabled={disabled||busy} onClick={()=>preset('together')}>全部跟随阶段</button>
  </nav>
  <nav className='phase-tempo-task-nav' aria-label='分维编辑任务'><button type='button' aria-pressed={tool==='window'} disabled={disabled||busy} onClick={()=>setTool('window')}>时点窗口</button><button type='button' aria-pressed={tool==='points'} disabled={disabled||busy} onClick={()=>setTool('points')}>多段变化</button></nav>
  {tool==='points'?<><nav className='phase-axis-presets' aria-label='多段变化维度'>{axes.map(a=><button type='button' key={a} aria-label={`选择${PHASE_AXIS_LABELS[a]}变化点`} aria-pressed={a===axis} disabled={disabled||busy} onClick={()=>select(a)}>{PHASE_AXIS_LABELS[a]}</button>)}</nav><CharacterPhaseAxisPointsEditor key={axis} {...props} axis={axis} onPending={setPending}/></>:<>
  <CharacterPhaseAxisTimeline motion={motion} phase={phase} sourceKey={props.sourceKey} activeAxis={axis} head={props.head} disabled={disabled||pending} onSelect={select} onChange={onChange} onSeek={props.onSeek} onError={onError} onGesture={setDragging}/>
  {phase==='idle'&&<small>开始／完成按首次单向经过计时；返回和摇摆镜像的每次经过按同一比例安排；切换“完整周期”可查看这些经过。完成后保持该维姿态，直至下次经过开始。</small>}
  {phase==='exit'&&spec.clip.kind!=='shrink-out'&&timing?.scale&&<small>已保存的缩放时点保留，切换为“缩小离开”后生效。</small>}
  <PhaseAxisFields key={axis} {...props} disabled={disabled||dragging} axis={axis} onPending={setPending}/>
  </>}
  <small>独立时点只替换本维的节奏；未自定的维度仍用阶段整体缓动。时间以阶段长度的比例保存，修改时长或调配速度后同步适配。</small>
 </section>;
}
function PhaseAxisFields({motion,phase,sourceKey,axis,disabled,onChange,onSeek,onError,onPending,onEditAppearance}:Props&{axis:StoryMotionTimedAxis}){
 const {spec,timing}=characterPhaseAxisTiming(motion,phase),budget=spec.clip.duration*spec.fraction,current=timing?.[axis],make=():Draft=>({signature:sourceKey,enabled:!!current,start:ms((current?.start??0)/100*budget),end:ms((current?.end??100)/100*budget),easing:current?.easing??spec.clip.easing});
 const [stored,setDraft]=useMotionViewState<Draft>(`phase-axis/${axis}/draft`,make),draft=stored.signature===sourceKey?stored:make(),initial=make(),pending=JSON.stringify(draft)!==JSON.stringify(initial),label=PHASE_AXIS_LABELS[axis];
 useLayoutEffect(()=>{if(stored.signature!==sourceKey)setDraft(make());},[sourceKey]);
 useLayoutEffect(()=>onPending(pending),[pending,onPending]);useLayoutEffect(()=>()=>onPending(false),[onPending]);
 const edit=(patch:Partial<Draft>)=>setDraft({...draft,...patch}),run=(fn:()=>StoryMotion,time?:number)=>{try{const next=fn();onChange(next);if(next===motion)setDraft(make());if(time!==undefined)onSeek(time);}catch(e){onError((e as Error).message);}};
 const window=():StoryMotionAxisWindow=>{const start=numeric(draft.start),end=numeric(draft.end);if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>budget||end<=start)throw Error(`开始与完成需在0–${ms(budget)}ms内，完成晚于开始。`);return {...current,start:Number((start/budget*100).toFixed(2)),end:Number((end/budget*100).toFixed(2)),easing:draft.easing};};
 const value=spec.clip as StoryMotion,zero=axis==='rotation'?value.shape?.rotation===0:axis==='scale'?(phase==='exit'?spec.motion.composition!.exit!.scale===1:value.shape?.scale===1):false;
 return <fieldset className='phase-axis-fields' disabled={disabled}><legend>{label} · {phase==='idle'?'首次单向经过':phase==='entrance'?'回到原站姿':'离开原站姿'}</legend>
  <label className='phase-axis-toggle'><input type='checkbox' aria-label={`独立设置${label}时点`} checked={draft.enabled} onChange={e=>edit({enabled:e.target.checked})}/>独立设置{label}时点</label>
  <div className='phase-axis-field-grid'><label>开始（ms）<input aria-label={`${label}独立开始毫秒`} type='number' min={0} max={budget} step={1} disabled={!draft.enabled} value={draft.start} onChange={e=>edit({start:e.target.value})}/></label><label>完成（ms）<input aria-label={`${label}独立完成毫秒`} type='number' min={0} max={budget} step={1} disabled={!draft.enabled} value={draft.end} onChange={e=>edit({end:e.target.value})}/></label><label>{current?.points?'首段缓动':'本维缓动'}<select aria-label={`${label}独立缓动`} disabled={!draft.enabled} value={draft.easing} onChange={e=>edit({easing:e.target.value as Draft['easing']})}>{!Object.hasOwn(easings,draft.easing)&&<option value={draft.easing}>自定义曲线</option>}{Object.entries(easings).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>
  <small>{draft.enabled?`开始前保持起始${axis==='opacity'?'可见度':'姿态'}；完成后保持目标${axis==='opacity'?'可见度':'姿态'}。`:'当前跟随阶段缓动。勾选后可单独修改时点。'}{phase==='idle'?` 首程${ms(budget)}ms；更长的返回经过会按比例适配。`:` 阶段${spec.clip.duration}ms。`}</small>
  <div className='phase-axis-actions'><button type='button' onClick={()=>run(()=>setCharacterPhaseAxisWindow(motion,phase,axis,draft.enabled?window():undefined),draft.enabled?numeric(draft.end):0)}>更新本维时点</button><button type='button' disabled={!pending} onClick={()=>{setDraft(make());onError('');}}>放弃本维输入</button><button type='button' disabled={pending||!current} onClick={()=>run(()=>setCharacterPhaseAxisWindow(motion,phase,axis,undefined))}>本维跟随阶段</button></div>
  <div className='phase-axis-actions'><button type='button' disabled={pending} onClick={()=>onSeek((current?.start??0)/100*budget)}>定位本维开始</button><button type='button' disabled={pending} onClick={()=>onSeek((current?.end??100)/100*budget)}>定位本维完成</button><button type='button' disabled={pending} onClick={onEditAppearance}>编辑本阶段幅度</button></div>
  {pending&&<p role='status'>本维输入尚未更新，先更新或放弃，再采用或保存候选。</p>}
  {zero&&<small>当前{label}幅度没有变化，可到“编辑本阶段幅度”设置不同的转角或大小，再查看错峰效果。</small>}
 </fieldset>;
}
