import {useContext,useLayoutEffect,useRef,useState} from 'react';
import {characterMotionComposition,type StoryMotion,type StoryMotionPhase} from '@world-studio/story-language';
import {CharacterMotionComposition,type CharacterPhaseDirectTask} from './CharacterMotionComposition';
import {MotionEditingViewContext,MotionViewScope,useMotionViewState,useMotionTaskScroll} from './motion-editing-view';
import {CharacterPhaseStartsPanel} from './CharacterPhaseStartsPanel';
import {CharacterPhaseTempoWorkspace} from './CharacterPhaseTempoWorkspace';
import {StudioIcon,type StudioIconName} from './studio-icon';
import {CHARACTER_PHASE_LABELS,beginCharacterPhaseEditing,characterPhaseSource,copyCharacterPhase,hasCharacterPhase} from './character-motion-phases';
import {actionStudioPhasePreview,actionStudioPhaseSignature,writeActionStudioPhase} from './character-action-studio';
import {ReactionFragmentLibraryContext,type ReactionDraftPreview} from './ReactionFragmentLibraryContext';
import {applyCharacterMotionFragment,extractCharacterMotionFragment,type CharacterFragmentContent} from './character-motion-fragments';

/** Numeric and stage edits remain a local candidate until the creator adopts the phase. */
export function ActionStudioPhaseEditor({motion,previous,phase,onChange,onPreview}:{motion:StoryMotion;previous:StoryMotion|undefined;phase:Exclude<StoryMotionPhase,'reaction'>;onChange:(motion:StoryMotion)=>void;onPreview?:ReactionDraftPreview|undefined}){
 const [tempoPending,setTempoPending]=useState(false),view=useContext(MotionEditingViewContext);
 const section=useRef<HTMLElement>(null),[tool,setTool]=useMotionViewState<CharacterPhaseDirectTask|'starts'|'tempo'>('phase-direct-tool','play');
 useMotionTaskScroll(section,`phase-direct-scroll/${tool}`);
 const signature=actionStudioPhaseSignature(motion,phase),[basis,setBasis]=useMotionViewState('candidate-basis',signature),[candidate,setCandidate]=useMotionViewState('candidate',()=>characterMotionComposition(motion)),[notice,setNotice]=useState('');
 useLayoutEffect(()=>{if(basis!==signature){setCandidate(characterMotionComposition(motion));setBasis(signature);setNotice('');}},[signature]);
 // A parked exit candidate must see the current loop/phase references, rather than stale siblings.
 const shown=hasCharacterPhase(candidate,phase)?copyCharacterPhase(motion,candidate,phase):candidate;
 let next:StoryMotion|undefined,error='';try{next=writeActionStudioPhase(motion,phase,candidate,previous);}catch(e){error=(e as Error).message;}
 const changed=!!next&&actionStudioPhaseSignature(next,phase)!==signature;
 const update=(value:StoryMotion)=>{setCandidate(value);onPreview?.(null);setNotice('');};
 const tools:readonly {id:CharacterPhaseDirectTask|'starts'|'tempo';label:string;icon:StudioIconName}[]=[{id:'starts',label:'动作起点',icon:'sparkles'},{id:'play',label:phase==='exit'?'外观与方向':'播放与节奏',icon:'meter'},{id:'tempo',label:'时间与停留',icon:'meter'},...(phase==='exit'?[]:[{id:'shape' as const,label:'方向与幅度',icon:'characters' as const}]),{id:'path',label:'移动路径',icon:'route'},{id:'pivot',label:'动作中心',icon:'settings'},...(phase==='exit'?[{id:'timing' as const,label:'开始时间',icon:'meter' as const}]:[])];
 return <section ref={section} className='action-studio-phase-editor' aria-label={`${CHARACTER_PHASE_LABELS[phase]}工作台候选`}>
  <nav className='action-studio-phase-tools' aria-label={`${CHARACTER_PHASE_LABELS[phase]}直接编辑工具`}>{tools.map(t=><button key={t.id} type='button' aria-pressed={tool===t.id} onClick={()=>{if(tool===t.id)return;setTool(t.id);setNotice('');onPreview?.(null);}}><StudioIcon name={t.icon}/>{t.label}</button>)}<button type='button' onClick={()=>{view?.values.set(`${view.scope}/phase-tempo/tool`,'multi');setTool('tempo');setNotice('');onPreview?.(null);}}><StudioIcon name='characters'/>多维动作</button></nav>
  {tool==='starts'?<CharacterPhaseStartsPanel key={phase} candidate={shown} previous={previous} phase={phase} onCandidate={update} onAdopt={value=>{const merged=writeActionStudioPhase(motion,phase,value,previous);onChange(merged);setCandidate(characterMotionComposition(merged));onPreview?.(null);}} onPreview={onPreview} onEdit={()=>setTool(phase==='exit'?'path':'shape')}/>:tool==='tempo'?<CharacterPhaseTempoWorkspace key={phase} motion={shown} phase={phase} onChange={update} onPending={setTempoPending} onEditPath={()=>setTool('path')} onEditAppearance={()=>setTool(phase==='exit'?'play':'shape')}/>:<CharacterMotionComposition directTask={tool} motion={{...shown,composition:shown.composition??{sequence:'together',idleDelay:0,reactionDelay:0}}} previous={previous} onlyPhase={phase} onChange={update}/>}
  <div className='action-studio-phase-adopt'>{tool!=='starts'&&<>{tool!=='tempo'&&<button type='button' disabled={!!error||!next} onClick={()=>{try{onPreview?.(actionStudioPhasePreview(next!,phase,previous),`${CHARACTER_PHASE_LABELS[phase]}候选 · 单次静音试看`);}catch(e){setNotice((e as Error).message);}}}>静音试看本阶段候选</button>}<button type='button' disabled={!changed||tool==='tempo'&&tempoPending} onClick={()=>{if(next){onChange(next);onPreview?.(null);setNotice(`已采用${CHARACTER_PHASE_LABELS[phase]}，其他阶段保持各自设置。`);}}}>采用本阶段设置</button></>}<button type='button' onClick={()=>{setCandidate(characterMotionComposition(motion));setBasis(signature);onPreview?.(null);setNotice('候选已恢复到当前效果草稿。');}}>还原本阶段候选</button></div>
  {error&&<p role='alert'>{error}；当前效果草稿保持，修正后再采用。</p>}{notice&&<p role='status'>{notice}</p>}
  <small>切换阶段或工具可继续候选。保存方案、保存片段和应用剧情使用已采用的效果草稿。</small>
 </section>;
}

export function ActionStudioPhaseLibrary({motion,previous,phase,onChange,onPreview}:{motion:StoryMotion;previous:StoryMotion|undefined;phase:StoryMotionPhase;onChange:(motion:StoryMotion)=>void;onPreview?:ReactionDraftPreview|undefined}){
 const library=useContext(ReactionFragmentLibraryContext),[name,setName]=useMotionViewState(`phase-library/${phase}/name`,`${CHARACTER_PHASE_LABELS[phase]} · 我的动作`),[selected,setSelected]=useMotionViewState(`phase-library/${phase}/selected`,''),[content,setContent]=useMotionViewState<CharacterFragmentContent>(`phase-library/${phase}/content`,'all'),[notice,setNotice]=useState('');
 const items=library?.items.filter(f=>f.phase===phase)??[],item=items.find(f=>f.name===selected),run=(fn:()=>void)=>{try{fn();}catch(e){setNotice((e as Error).message);}};
 return <MotionViewScope name={`phase-library/${phase}`}><section className='action-studio-phase-library' aria-label='工作台阶段片段库'>
  <fieldset><legend>保存已采用的{CHARACTER_PHASE_LABELS[phase]}</legend><label>片段名称<input aria-label='工作台阶段片段名称' value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label><button type='button' disabled={!library||!!library.error} onClick={()=>run(()=>{const source=characterPhaseSource(motion,previous,phase);if(!source)throw Error('当前阶段已取消，没有动作可保存。');library!.save(extractCharacterMotionFragment(source,phase,name));setNotice('阶段片段已存入工程，保存工程后可在其他人物和剧情中继续复用。');})}>保存本阶段片段</button></fieldset>
  <fieldset><legend>选用{CHARACTER_PHASE_LABELS[phase]}片段</legend><label>工程片段<select aria-label='工作台工程阶段片段' value={selected} onChange={e=>{setSelected(e.target.value);onPreview?.(null);setNotice('');}}><option value=''>选择本阶段片段</option>{items.map(f=><option key={f.name}>{f.name}</option>)}</select></label><label>取用内容<select aria-label='工作台阶段片段取用内容' value={content} onChange={e=>setContent(e.target.value as CharacterFragmentContent)}><option value='all'>全部参数</option><option value='shape'>仅姿态与路径</option><option value='rhythm'>仅时长与播放节奏</option><option value='path-timing'>仅路径用时与缓动</option></select></label><div className='action-studio-phase-adopt'><button type='button' disabled={!item} onClick={()=>run(()=>onPreview?.(actionStudioPhasePreview(item!.motion,phase),`来源片段 · ${item!.name}`))}>静音试看阶段片段</button><button type='button' disabled={!item} onClick={()=>run(()=>{onChange(applyCharacterMotionFragment(beginCharacterPhaseEditing(motion),item!,content,'replace',previous));onPreview?.(null);setNotice('已将片段取用到当前阶段，可撤销；其他阶段保持各自设置。');})}>取用片段到本阶段</button></div>{!items.length&&<small>还没有本阶段片段，可以先保存自己的动作。</small>}</fieldset>
  {library?.error&&<p role='alert'>{library.error}</p>}{notice&&<p role='status'>{notice}</p>}
 </section></MotionViewScope>;
}
