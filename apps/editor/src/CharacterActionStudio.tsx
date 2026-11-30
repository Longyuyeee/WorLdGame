import {useContext,useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {STORY_MOTION_PHASES,STORY_REACTION_MOTIONS,type StoryMotion,type StoryMotionPhase,type StoryMotionPhaseMode,type StoryMotionClip,type StoryPoseAxis} from '@world-studio/story-language';
import {ActionStudioPhaseEditor,ActionStudioPhaseLibrary} from './ActionStudioPhaseEditor';
import {actionStudioPhaseMode,actionStudioSetPhaseMode} from './character-action-studio';
import {CHARACTER_PHASE_LABELS,CHARACTER_PHASE_MODE_LABELS,characterPhaseSource,copyCharacterPhase,hasCharacterPhase} from './character-motion-phases';
import type {ReactionDraftPreview} from './ReactionFragmentLibraryContext';
import {MotionEditingViewContext,MotionViewScope,useMotionViewState,useMotionTaskScroll} from './motion-editing-view';
import {CharacterPoseSequenceWorkspace} from './CharacterPoseSequenceWorkspace';
import {CharacterTrackPoseWorkspace} from './CharacterTrackPoseWorkspace';
import {CharacterTrackSelectionWorkspace} from './CharacterTrackSelectionWorkspace';
import {CharacterPoseTracksEditor} from './CharacterPoseTracksEditor';
import {CharacterTrackRecipePanel} from './CharacterTrackRecipePanel';
import {actionStudioEditable,actionStudioSignature,actionStudioSteps,changeActionStudioStructure,startActionStudioReaction,validateActionStudioMotion,writeActionStudioClip} from './character-action-studio';
import {StudioIcon,type StudioIconName} from './studio-icon';
import './styles/character-action-studio.css';

type Tool='sequence'|'pose'|'timeline'|'nodes'|'recipes'|'parameters';
interface Session {signature:string;ids:string[];next:number;selected:number;}
interface History {before:StoryMotion;after:StoryMotion;beforeSession:Session;afterSession:Session;}
const names:Partial<Record<StoryMotionClip['kind'],string>>={nod:'点头',shake:'轻颤',pulse:'强调'};
const tools:readonly {id:Tool;label:string;icon:StudioIconName;color:string}[]=[{id:'sequence',label:'姿态接力',icon:'route',color:'#8c73c4'},{id:'pose',label:'当前姿态',icon:'characters',color:'#309e98'},{id:'timeline',label:'四轨时间轴',icon:'meter',color:'#648fc6'},{id:'nodes',label:'节点精调',icon:'write',color:'#c580ac'},{id:'recipes',label:'动作灵感',icon:'sparkles',color:'#c7974f'},{id:'parameters',label:'播放参数',icon:'settings',color:'#6c9b82'}];
const initial=(motion:StoryMotion,next=0):Session=>{const steps=actionStudioSteps(motion);return {signature:actionStudioSignature(motion),ids:steps.map((_,i)=>`segment-${next+i}`),next:next+steps.length,selected:0};};

export function CharacterActionStudio({motion,previous,onChange,onPreview,onCandidatePreview,onFullSettings,onSave,onFocusFrame}:{motion:StoryMotion;previous:StoryMotion|undefined;onChange:(motion:StoryMotion)=>void;onPreview:(index:number|null,phase?:StoryMotionPhase)=>void;onCandidatePreview?:ReactionDraftPreview|undefined;onFullSettings:(phase:StoryMotionPhase)=>void;onSave?:(()=>void)|undefined;onFocusFrame?:(()=>void)|undefined}){
 const section=useRef<HTMLElement>(null);
 const view=useContext(MotionEditingViewContext),[session,setSession]=useMotionViewState<Session>('action-studio/session',()=>initial(motion)),[tool,setTool]=useMotionViewState<Tool>('action-studio/tool','sequence');
 const [past,setPast]=useMotionViewState<History[]>('action-studio/past',[]),[future,setFuture]=useMotionViewState<History[]>('action-studio/future',[]),[notice,setNotice]=useState(''),[inspect,setInspect]=useState<{axis:StoryPoseAxis;index:number}|undefined>();
 const [counter,setCounter]=useMotionViewState('action-studio/id-counter',session.next);
 const [phase,setPhase]=useMotionViewState<StoryMotionPhase>('action-studio/phase','reaction'),[libraryOpen,setLibraryOpen]=useMotionViewState('action-studio/library-open',false);
 const mode=actionStudioPhaseMode(motion,phase),phaseSource=characterPhaseSource(motion,previous,phase),present=hasCharacterPhase(motion,phase);
 const signature=actionStudioSignature(motion),synced=signature===session.signature,steps=actionStudioSteps(motion),selected=Math.min(session.selected,Math.max(0,steps.length-1)),step=steps[selected],id=session.ids[selected],editable=phase==='reaction'?actionStudioEditable(motion):mode==='replace';
 useMotionTaskScroll(section,`action-studio/${phase}/${id}/${libraryOpen?'library':tool}/scroll`);
 const callbacks=useRef({onPreview});callbacks.current={onPreview};
 useLayoutEffect(()=>{if(!synced){const next=initial(motion,Math.max(counter,session.next));setSession(next);setCounter(next.next);setPast([]);setFuture([]);setNotice('动作已在其他入口修改，工作台已更新到当前参数；已存配方仍可载入。');}},[signature]);
 useLayoutEffect(()=>{if(synced){if(phase==='reaction'&&editable&&step)callbacks.current.onPreview(selected);else if(hasCharacterPhase(phaseSource,phase))callbacks.current.onPreview(null,phase);else callbacks.current.onPreview(null);}},[id,selected,synced,editable,phase]);
 useLayoutEffect(()=>{if(phase==='reaction'&&!libraryOpen&&synced&&editable&&step&&tool==='nodes')onFocusFrame?.();},[id,tool,synced,editable,phase,libraryOpen]);
 const act=(run:()=>void)=>{try{run();}catch(e){setNotice((e as Error).message);}};
 const commit=(next:StoryMotion,nextSession:Session={...session,signature:actionStudioSignature(next)})=>{
  validateActionStudioMotion(next);const authoredChanged=JSON.stringify(next)!==JSON.stringify(motion);if(!authoredChanged&&JSON.stringify(nextSession)===JSON.stringify(session))return;
  const entry={before:structuredClone(motion),after:structuredClone(next),beforeSession:structuredClone(session),afterSession:structuredClone(nextSession)};
  setPast(v=>[...(v.at(-1)?.after&&JSON.stringify(v.at(-1)!.after)===JSON.stringify(motion)?v:[]),entry].slice(-40));setFuture([]);setSession(nextSession);if(authoredChanged)onChange(next);setNotice(authoredChanged?'动作已更新到效果草稿，可撤销；应用到当前剧情后才写入故事。':'段落工作台顺序已更新，动作参数相同；可撤销这次整理。');
 };
 const structure=(operation:Parameters<typeof changeActionStudioStructure>[2])=>act(()=>{const result=changeActionStudioStructure(motion,selected,operation);let next=Math.max(counter,session.next);const ids=result.order.map(i=>i<0?`segment-${next++}`:session.ids[i]!);
  if(operation==='duplicate'&&view){const from=`${view.scope}/action-studio/${id}/`,to=`${view.scope}/action-studio/${ids[result.index]}/`;for(const [key,value] of [...view.values])if(key.startsWith(from))view.values.set(to+key.slice(from.length),structuredClone(value));}
  setCounter(next);commit(result.motion,{signature:actionStudioSignature(result.motion),ids,next,selected:result.index});});
 const undo=past.at(-1),redo=future.at(-1),canUndo=!!undo&&JSON.stringify(undo.after)===JSON.stringify(motion)&&JSON.stringify(undo.afterSession.ids)===JSON.stringify(session.ids),canRedo=!!redo&&JSON.stringify(redo.before)===JSON.stringify(motion)&&JSON.stringify(redo.beforeSession.ids)===JSON.stringify(session.ids);
 const sourceScope=`${view?.scope}/action-studio/${id}`,locked=(view?.values.get(`${sourceScope}/动作/cross-track-locks`)??[]) as StoryPoseAxis[],playhead=Number(view?.values.get(`${sourceScope}/动作/track-playhead`)??30);
 const select=(index:number)=>{setSession(v=>({...v,selected:index}));setInspect(undefined);setNotice('');};
 const navigate=(tool:Tool)=>{setTool(tool);setInspect(undefined);setNotice('');};
 const write=(clip:StoryMotionClip)=>{try{commit(writeActionStudioClip(motion,selected,clip));return true;}catch(e){setNotice((e as Error).message);return false;}};
 if(!synced)return <p role='status'>正在同步当前动作…</p>;
 return <section ref={section} className='character-action-studio' aria-label='人物动作工作台'>
  <div className='action-studio-commandbar'>
   <nav className='action-studio-phases' aria-label='工作台演出阶段'>{STORY_MOTION_PHASES.map(p=><button type='button' key={p} aria-label={`工作台编辑${CHARACTER_PHASE_LABELS[p]}`} aria-pressed={phase===p} onClick={()=>{setPhase(p);setInspect(undefined);setNotice('');}}><span>{CHARACTER_PHASE_LABELS[p]}</span><small data-phase-mode={actionStudioPhaseMode(motion,p)}>{CHARACTER_PHASE_MODE_LABELS[actionStudioPhaseMode(motion,p)]}</small></button>)}</nav>
   <div className='action-studio-toolbar'>
   {phase==='reaction'&&<label>反应段<select aria-label='工作台反应段' value={selected} disabled={!step} onChange={e=>select(Number(e.target.value))}>{steps.map((s,i)=><option key={session.ids[i]} value={i}>第{i+1}段 · {names[s.clip.kind as keyof typeof names]??'动作'} · {s.clip.duration}ms × {s.clip.repeat}</option>)}</select></label>}
   <div className='action-studio-history'><button type='button' disabled={!canUndo} onClick={()=>{if(undo&&canUndo){setPast(v=>v.slice(0,-1));setFuture(v=>[...v,undo]);setSession(undo.beforeSession);if(JSON.stringify(undo.before)!==JSON.stringify(motion))onChange(undo.before);setNotice('已撤销一次工作台编辑。');}}}>撤销动作编辑</button><button type='button' disabled={!canRedo} onClick={()=>{if(redo&&canRedo){setFuture(v=>v.slice(0,-1));setPast(v=>[...v,redo]);setSession(redo.afterSession);if(JSON.stringify(redo.after)!==JSON.stringify(motion))onChange(redo.after);setNotice('已重做一次工作台编辑。');}}}>重做动作编辑</button></div>
   {phase==='reaction'&&<details className='action-studio-organize'><summary>段落整理</summary><div><button type='button' disabled={!editable||steps.length>=6} onClick={()=>structure('append')}>新增反应段</button><button type='button' disabled={!editable||!step||steps.length>=6} onClick={()=>structure('duplicate')}>复制当前反应段</button><button type='button' disabled={!editable||selected===0} onClick={()=>structure('up')}>前移当前反应段</button><button type='button' disabled={!editable||selected===steps.length-1} onClick={()=>structure('down')}>后移当前反应段</button><button type='button' disabled={!editable||steps.length<=1} onClick={()=>structure('remove')}>移除当前反应段</button></div><small>整理段落保留各位置原有间隔，当前段的工作台草稿随段落移动；复制建立独立草稿。</small></details>}
  </div>
  {phase==='reaction'&&!libraryOpen&&editable&&step&&<nav className='action-studio-tools' aria-label='动作工作台工具'>{tools.map(t=><button key={t.id} type='button' aria-pressed={tool===t.id} style={{'--action-tool-color':t.color} as CSSProperties} onClick={()=>navigate(t.id)}><StudioIcon name={t.icon}/>{t.label}</button>)}</nav>}</div>
  <div className='action-studio-phase-mode'><label>本阶段<select aria-label='工作台阶段处理方式' value={mode} onChange={e=>act(()=>commit(actionStudioSetPhaseMode(motion,phase,e.target.value as StoryMotionPhaseMode,previous)))}><option value='keep'>保留前序，继续原进度</option><option value='replace'>替换，使用本阶段设置</option><option value='cancel'>取消本阶段</option></select></label><button type='button' aria-pressed={libraryOpen} onClick={()=>setLibraryOpen(v=>!v)}>{libraryOpen?'返回阶段编辑':'保存或选用本阶段片段'}</button></div>
  {libraryOpen?<ActionStudioPhaseLibrary motion={motion} previous={previous} phase={phase} onChange={next=>act(()=>commit(validateActionStudioMotion(next)))} onPreview={onCandidatePreview}/>:!editable||!present?<div className='action-studio-empty'><StudioIcon name='characters'/><strong>{!editable?'本阶段当前保留或取消':`还没有${CHARACTER_PHASE_LABELS[phase]}`}</strong><p>{mode==='keep'?(hasCharacterPhase(phaseSource,phase)?'来源：前序人物演出，继续原进度。':'前序没有这一阶段，保留后仍不播放。'):mode==='cancel'?'本阶段不播放；自己的已采用参数保留，可切回替换继续编辑。':'添加本阶段后，可以自由调参、舞台编辑和保存复用。'}</p><button type='button' onClick={()=>act(()=>{const next=phase==='reaction'?startActionStudioReaction(motion,previous):actionStudioSetPhaseMode(motion,phase,'replace',previous),state=phase==='reaction'?initial(next,Math.max(counter,session.next)):{...session,signature:actionStudioSignature(next)};setCounter(state.next);commit(next,state);})}>{!editable?'替换本阶段并开始编排':`添加${CHARACTER_PHASE_LABELS[phase]}并开始编排`}</button>{mode==='keep'&&hasCharacterPhase(previous,phase)&&<button type='button' onClick={()=>act(()=>commit(actionStudioSetPhaseMode(copyCharacterPhase(motion,previous!,phase),phase,'replace',previous)))}>用前序参数替换本阶段</button>}</div>:phase!=='reaction'?<MotionViewScope name={`action-studio/phase-${phase}`}><ActionStudioPhaseEditor motion={motion} previous={previous} phase={phase} onChange={next=>act(()=>commit(next))} onPreview={onCandidatePreview}/></MotionViewScope>:step&&<>
   <div className='action-studio-content' data-action-tool={tool} key={id}>
    <MotionViewScope name={`action-studio/${id}`}>
     {tool==='sequence'&&<CharacterPoseSequenceWorkspace prefix='动作' clip={step.clip} at={playhead} locked={locked} onChange={write}/>}
     {tool==='pose'&&<><label className='action-studio-position'>编辑时刻（ms）<input aria-label='工作台姿态时刻' type='number' min={1} max={step.clip.duration-1} step={1} value={Number((playhead*step.clip.duration/100).toFixed(2))} onChange={e=>{const n=Number(e.target.value);if(n>0&&n<step.clip.duration){view?.values.set(`${sourceScope}/动作/track-playhead`,Number((n/step.clip.duration*100).toFixed(2)));setSession(v=>({...v}));}}}/></label><CharacterTrackPoseWorkspace prefix='动作' clip={step.clip} at={playhead} locked={locked} onChange={write} onSeek={at=>{view?.values.set(`${sourceScope}/动作/track-playhead`,at);setSession(v=>({...v}));}}/></>}
     {tool==='timeline'&&<CharacterTrackSelectionWorkspace prefix='动作' clip={step.clip} poseTools={false} onChange={write} onInspect={(axis,index)=>{setInspect({axis,index});setTool('nodes');}}/>}
     {tool==='nodes'&&<CharacterPoseTracksEditor prefix='动作' clip={step.clip} initialPoint={inspect} onChange={write} onExit={()=>navigate('parameters')}/>}
     {tool==='recipes'&&<CharacterTrackRecipePanel prefix='动作' clip={step.clip} onChange={write} onEdit={()=>navigate('timeline')}/>}
     {tool==='parameters'&&<ActionStudioParameters clip={step.clip} onWrite={write}/>}
    </MotionViewScope>
   </div>
  </>}
  <details className='action-studio-timing'><summary>阶段接续顺序</summary><label>入场与后续阶段<select aria-label='工作台阶段接续顺序' value={motion.composition?.sequence??'together'} onChange={e=>act(()=>{const m=actionStudioSetPhaseMode(motion,phase,mode,previous);commit({...m,composition:{idleDelay:0,reactionDelay:0,...m.composition,sequence:e.target.value as 'together'|'after-entry'}});})}><option value='together'>入场、持续表现与反应同时开始</option><option value='after-entry'>本次入场结束后开始持续表现与反应</option></select></label><small>保留的阶段继续原进度；这里安排本次替换的阶段。退场参考点在退场的“开始时间”中设置。</small></details>
  <div className='action-studio-bottom'><button type='button' disabled={!hasCharacterPhase(phaseSource,phase)} onClick={()=>phase==='reaction'?onPreview(selected):onPreview(null,phase)}>静音试看当前动作</button><button type='button' onClick={()=>onPreview(null)}>静音试看完整编排</button>{onSave&&<button type='button' onClick={onSave}>保存完整动作方案</button>}<button type='button' onClick={()=>onFullSettings(phase)}>完整阶段与接续设置</button></div>
  {notice&&<p role='status'>{notice}</p>}
 </section>;
}

function ActionStudioParameters({clip,onWrite}:{clip:StoryMotionClip;onWrite:(clip:StoryMotionClip)=>boolean}){
 const [duration,setDuration]=useState(String(clip.duration)),[repeat,setRepeat]=useState(String(clip.repeat));
 useEffect(()=>{setDuration(String(clip.duration));setRepeat(String(clip.repeat));},[clip.duration,clip.repeat]);
 const commit=(key:'duration'|'repeat')=>{const raw=key==='duration'?duration:repeat,value=raw.trim()===''?NaN:Number(raw);if(!onWrite({...clip,[key]:value})){if(key==='duration')setDuration(String(clip.duration));else setRepeat(String(clip.repeat));}};
 return <fieldset className='action-studio-parameters'><legend>本段播放</legend><label>反应效果<select aria-label='工作台反应效果' value={clip.kind} onChange={e=>onWrite({...clip,kind:e.target.value as StoryMotionClip['kind']})}>{STORY_REACTION_MOTIONS.map(kind=><option key={kind} value={kind}>{names[kind]}</option>)}</select></label>
  <label>单次时长（ms）<input type='number' aria-label='工作台单次时长' min={100} max={5000} step={1} value={duration} onChange={e=>setDuration(e.target.value)} onBlur={()=>commit('duration')} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commit('duration');}}}/></label>
  <label>重复次数<input type='number' aria-label='工作台重复次数' min={1} max={8} step={1} value={repeat} onChange={e=>setRepeat(e.target.value)} onBlur={()=>commit('repeat')} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commit('repeat');}}}/></label>
  <small>输入后离开字段或按Enter采用，一次字段编辑可整体撤销。改变时长按比例调整已有轨道的实际时间；原关键帧数值与分维比例保持。段前间隔和阶段接续可在完整阶段设置中调整。</small>
 </fieldset>;
}
