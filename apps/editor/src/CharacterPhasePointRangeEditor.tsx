import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {StoryMotion,StoryMotionTimedAxis} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {fitPhasePointRange,phasePointSelectionRange,scalePhasePointRange,type PhasePointRangeAnchor} from './character-phase-point-range';
import {useMotionViewState} from './motion-editing-view';
const show=(v:number)=>String(Number(v.toFixed(2))),numeric=(v:string)=>v.trim()===''?NaN:Number(v);
interface Props {motion:StoryMotion;phase:EditableCharacterPhase;axis:StoryMotionTimedAxis;indices:readonly number[];disabled:boolean;onChange:(m:StoryMotion)=>void;onError:(v:string)=>void;onPending:(v:boolean)=>void;onPreview?:((m:StoryMotion|null,label?:string)=>void)|undefined;}
export function CharacterPhasePointRangeEditor(props:Props){
 const {motion,phase,axis,indices,disabled,onPending}=props,signature=JSON.stringify([motion,phase,axis,indices]);let range:ReturnType<typeof phasePointSelectionRange>|null=null;try{range=phasePointSelectionRange(motion,phase,axis,indices);}catch{/* Need at least two internal points. */}
 const make=()=>({signature,start:range?show(range.start):'',end:range?show(range.end):''}),[stored,setDraft]=useMotionViewState('phase-point/range-draft',make),draft=stored.signature===signature?stored:make(),pending=draft.start!==make().start||draft.end!==make().end;
 const [percent,setPercent]=useMotionViewState('phase-point/range-percent','125'),[anchor,setAnchor]=useMotionViewState<PhasePointRangeAnchor>('phase-point/range-anchor','start'),[review,setReview]=useState(false),previewActive=useRef(false),latest=useRef(props);latest.current=props;
 const stop=()=>{setReview(false);if(previewActive.current){previewActive.current=false;latest.current.onPreview?.(null);}};
 useLayoutEffect(()=>{setDraft(make());stop();},[signature,disabled]);useLayoutEffect(()=>onPending(pending||review),[pending,review,onPending]);useLayoutEffect(()=>()=>{if(previewActive.current)latest.current.onPreview?.(null);latest.current.onPending(false);},[]);
 const result=useMemo(()=>{if(!range)return {motion:null,error:''};try{return {motion:fitPhasePointRange(motion,phase,axis,indices,numeric(draft.start),numeric(draft.end)),error:''};}catch(e){return {motion:null,error:(e as Error).message};}},[signature,draft.start,draft.end]);
 const edit=(patch:Partial<typeof draft>)=>{stop();setDraft({...draft,...patch});latest.current.onError('');};
 return <fieldset className='phase-axis-fields phase-point-range-editor' disabled={disabled||!range}><legend>选区时间拉伸</legend>{!range?<small>至少选中两个内部点，可直接拖动图上的选区两端，也可精确设置时间。</small>:<>
  <div className='phase-axis-field-grid'><label>选区开始（ms）<input aria-label='变化点选区开始毫秒' type='number' step={.01} value={draft.start} onChange={e=>edit({start:e.target.value})}/></label><label>选区结束（ms）<input aria-label='变化点选区结束毫秒' type='number' step={.01} value={draft.end} onChange={e=>edit({end:e.target.value})}/></label></div>
  <div className='phase-axis-field-grid'><label>时间倍率（%）<input aria-label='变化点选区时间倍率' type='number' min={.01} max={10000} value={percent} onChange={e=>{stop();setPercent(e.target.value);}}/></label><label>固定点<select aria-label='变化点选区拉伸固定点' value={anchor} onChange={e=>{stop();setAnchor(e.target.value as PhasePointRangeAnchor);}}><option value='start'>选区开始</option><option value='end'>选区结束</option><option value='center'>选区中心</option></select></label><button type='button' onClick={()=>{try{const next=scalePhasePointRange(motion,phase,axis,indices,numeric(percent),anchor),r=phasePointSelectionRange(next,phase,axis,indices);edit({start:show(r.start),end:show(r.end)});}catch(e){latest.current.onError((e as Error).message);}}}>生成拉伸候选</button></div>
  <small>当前跨度{show(range.end-range.start)}ms。只重排已选点时间，比例、缓动、窗口及未选点保持；不能越过未选点。时间按窗口内0.01%保存。</small>
  {result.error&&<p role='note'>{result.error}</p>}<div className='phase-axis-actions'>{props.onPreview&&<button type='button' disabled={!result.motion||!pending} onClick={()=>{previewActive.current=true;setReview(true);latest.current.onPreview?.(result.motion!,'选区时间拉伸 · 候选');}}>静音试看选区拉伸</button>}<button type='button' disabled={!result.motion||!pending} onClick={()=>{stop();latest.current.onChange(result.motion!);if(result.motion===motion)setDraft(make());}}>应用选区时间范围</button><button type='button' disabled={!pending&&!review} onClick={()=>{stop();setDraft(make());latest.current.onError('');}}>放弃选区时间输入</button></div>
  {(pending||review)&&<p role='status'>正在编辑选区时间草稿，先应用或放弃，再切换、采用或保存。</p>}
 </>}</fieldset>;
}
