import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { readAudioClipRange, type StoryScene } from '@world-studio/story-core';
import type { SceneRangePreview } from '@world-studio/player-shell';
import { inspectDirectiveArguments, SCENE_CAMERA_MAX_TIME, type P0BatchOperation } from '@world-studio/story-language';
import { compileProject } from '@world-studio/project-compiler';
import type { AssetLibraryReader } from './asset-library-card';
import { PerformanceCueFields, performanceLabel, performanceStarter } from './PerformanceCueFields';
import type { PerformanceCommand, PerformanceCue } from './performance-arrangement';
import { PlayerSkinPreview } from './player-skin-preview';
import { SceneVoiceFields } from './SceneVoiceFields';
import { SceneFixedCameraTrack } from './SceneFixedCameraTrack';
import { prepareSceneFixedCameras, readSceneFixedCameras } from './scene-fixed-cameras';
import { buildSceneRangePreview } from './scene-preview-range';
import { SceneTimelineComparison, type SceneComparisonSource } from './SceneTimelineComparison';
import { useSceneTimelinePlayback } from './scene-timeline-playback';
import { SceneFragmentWorkspace } from './SceneFragmentWorkspace';
import { SceneTimelineAlignment, useSceneMarquee } from './SceneTimelineAlignment';
import { SceneTimelineBatchDialog } from './SceneTimelineBatchDialog';
import { SceneAudioTrimWorkspace } from './SceneAudioTrimWorkspace';
import { takeSceneFragment, type FragmentTimeline } from './scene-performance-fragments';
import { prepareSceneVoices, readSceneVoiceClips, sceneVoiceAssets, sceneVoiceSuccessors, type SceneVoiceClip } from './scene-voice-edit';
import {
  moveSceneTimelineCue, prepareSceneTimeline, reviseSceneTimeline, sceneTimelineBlocks, sceneTimelineEstimate, sceneTimelineLane,
  sceneTimelineCueDuration, sceneTimelineRail, sceneTimelineTiming, SCENE_TIMELINE_MAX_CLIPS, SCENE_TIMELINE_MAX_TIME, SCENE_TIMELINE_SNAP,
  type SceneTimelineBlock, type SceneTimelineLane, type SceneTimelineTiming,
} from './scene-timeline-arrangement';
import { formatStageTimelineTime } from './stage-timeline';
import { WorkspaceDialog } from './WorkspaceDialog';
import { LayeredPortraitDialog, type LayeredPortraitSave } from './LayeredPortraitDialog';
import { dialogueCast, dialoguePortraits } from './scene-dialogue-cast';
import { DialogueDirectorDialog } from './DialogueDirectorDialog';
import './styles/scene-timeline-workspace.css';

const lanes: Readonly<Record<SceneTimelineLane,string>>={background:'背景',show:'人物',camera:'镜头',audio:'声音',stage:'舞台与文字'};
const actionOptions: readonly { value: PerformanceCommand|'effect'; label: string }[]=[
  {value:'background',label:'背景'},{value:'show',label:'人物'},{value:'camera',label:'镜头'},
  {value:'audio',label:'声音'},{value:'effect',label:'舞台效果'},{value:'textbox',label:'文字动效'},
];
const WINDOW=6;
type Pane='timeline'|'edit'|'preview';
type TimingMode='line'|'fixed';
type EditRevision=FragmentTimeline;
interface ComparisonSnapshot {
  readonly from: number;
  readonly through: number;
  readonly summary: string;
  readonly sources: { readonly original: SceneComparisonSource; readonly draft: SceneComparisonSource };
}
interface Props {
  readonly project:CanonicalProject;
  readonly scene:StoryScene;
  readonly protectedIds:ReadonlySet<string>;
  readonly initialId:string;
  readonly reader:AssetLibraryReader|null;
  readonly createId:(prefix:string)=>string;
  readonly onApply:(operations:readonly P0BatchOperation[],selectedId:string)=>void;
  readonly onLibraryChange?:((project:CanonicalProject)=>void)|undefined;
  readonly onReading?: ((trigger: HTMLButtonElement, textId: string, text: string) => void) | undefined;
  readonly onLocate:(id:string)=>void;
  readonly onSavePortrait?: ((value: LayeredPortraitSave) => Promise<string>) | undefined;
  readonly onImportPortrait?: ((file: File) => Promise<string>) | undefined;
  readonly onClose:()=>void;
}
interface DragGesture {
  readonly pointer:number;
  readonly x:number;
  readonly scale:number;
  readonly block:SceneTimelineBlock;
  readonly cue:PerformanceCue;
  at:number;
}

function SceneTimeField({name,label,value,minimum=0,maximum=SCENE_TIMELINE_MAX_TIME,onCommit,onError}:{name:string;label:string;value:number;minimum?:number;maximum?:number;onCommit:(value:number)=>void;onError:(message:string)=>void}) {
  return <label>{label}<input key={value} aria-label={name} type="number" min={minimum} max={maximum}
    defaultValue={value} onBlur={event=>{
      const field=event.currentTarget,next=field.valueAsNumber;
      if(!Number.isSafeInteger(next)||next<minimum||next>maximum){
        field.value=String(value);
        onError(`${label}请输入 ${minimum} 至 ${maximum} 的整数。`);
        return;
      }
      if(next!==value)onCommit(next);
    }} onKeyDown={event=>{
      if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}
      if(event.key==='Escape'){event.stopPropagation();event.preventDefault();event.currentTarget.value=String(value);event.currentTarget.blur();}
    }}/></label>;
}

export function SceneTimelineDialog({project,scene,protectedIds,initialId,reader,createId,onApply,onLibraryChange,onLocate,onReading,onSavePortrait,onImportPortrait,onClose}:Props) {
  const blocks=useMemo(()=>sceneTimelineBlocks(scene.statements,protectedIds),[scene.statements,protectedIds]);
  const initial=blocks.find(block=>block.line.id===initialId||block.clips.some(cue=>cue.id===initialId))
    ??blocks.find(block=>block.index>=scene.statements.findIndex(row=>row.id===initialId))??blocks.at(-1);
  const [selected,setSelected]=useState({line:initial?.line.id??'',cue:initial?.clips.find(cue=>cue.id===initialId)?.id??''});
  const originalVoices=useMemo(()=>readSceneVoiceClips(scene),[scene]);
  const originalCameras=useMemo(()=>readSceneFixedCameras(scene),[scene]);
  const voiceAssets=useMemo(()=>sceneVoiceAssets(project),[project]);
  const [revision,setRevision]=useState<EditRevision>({timing:{},voices:originalVoices,cameras:originalCameras});
  const {timing:draft,voices,cameras}=revision;
  const initialCamera=originalCameras.find(camera=>camera.id===initialId);
  const [mode,setMode]=useState<TimingMode>(initialCamera?'fixed':'line');
  const [fragmentsOpen,setFragmentsOpen]=useState(false);
  const [trimOpen, setTrimOpen] = useState(false);
  const [boxSelect, setBoxSelect] = useState(false);
  const [batch, setBatch] = useState<ReadonlySet<string>>(new Set());
  const [batchOpen, setBatchOpen] = useState(false);
  const batchTrigger = useRef<HTMLButtonElement>(null);
  const [fragmentFeedback,setFragmentFeedback]=useState('');
  const [portraitChoice, setPortraitChoice] = useState<{ line: string; slot: string }>();
  const [directorOpen, setDirectorOpen] = useState(false);
  const directorTrigger = useRef<HTMLButtonElement>(null);
  const closeDirector = () => {
    setDirectorOpen(false);
    requestAnimationFrame(() => directorTrigger.current?.focus({ preventScroll: true }));
  };
  const [portraitOpen, setPortraitOpen] = useState(false);
  const portraitTrigger = useRef<HTMLButtonElement>(null);
  const fragmentTrigger=useRef<HTMLButtonElement>(null);
  const trimTrigger=useRef<HTMLButtonElement>(null);
  const fragmentScroll=useRef<ScrollToOptions|null>(null);
  const [selectedCameraId,setSelectedCameraId]=useState(initialCamera?.id??'');
  const [past,setPast]=useState<readonly EditRevision[]>([]),[future,setFuture]=useState<readonly EditRevision[]>([]);
  const [selectedVoiceId,setSelectedVoiceId]=useState('');
  const [page,setPage]=useState(Math.floor(Math.max(0,blocks.indexOf(initial!))/WINDOW));
  const [pane,setPane]=useState<Pane>('timeline'),[notice,setNotice]=useState('');
  const [action,setAction]=useState<PerformanceCommand|'effect'>('camera');
  const [document,setDocument]=useState<Document|null>(null);
  const playing = useSceneTimelinePlayback(document);
  const [comparison, setComparison] = useState<ComparisonSnapshot>();
  const comparisonTrigger = useRef<HTMLButtonElement>(null);
  const [preview,setPreview]=useState<{project:CanonicalProject;revision:number;edit:EditRevision;range?:SceneRangePreview;rangeKey:string}|null>(null);
  const [previewScope,setPreviewScope]=useState<'scene'|'lines'>('scene');
  const [rangeStart,setRangeStart]=useState(initial?.line.id??'');
  const [rangeEnd,setRangeEnd]=useState(blocks.at(-1)?.line.id??'');
  const [dragPreview,setDragPreview]=useState<{id:string;at:number}|null>(null);
  const serial=useRef(0),drag=useRef<DragGesture|null>(null),board=useRef<HTMLDivElement>(null);
  const dirty=Object.keys(draft).length>0||JSON.stringify(voices)!==JSON.stringify(originalVoices)||JSON.stringify(cameras)!==JSON.stringify(originalCameras);
  const fixedCamera=cameras.find(camera=>camera.id===selectedCameraId);
  const selectedBlock=blocks.find(block=>block.line.id===selected.line),selectedVoice=voices.find(clip=>clip.id===selectedVoiceId);
  const dialogue = selectedBlock?.line.kind === "dialogue" ? selectedBlock.line : undefined;
  const catalog = useMemo(() => dialoguePortraits(project, scene.id), [project, scene.id]);
  const cast = useMemo(() => dialogueCast(catalog, blocks, draft), [catalog, blocks, draft]);
  const castRow = cast.find(row => row.block === selectedBlock);
  const portraitActors = castRow?.actors ?? [];
  const portraitActor = (portraitChoice?.line === dialogue?.id ? portraitActors.find(row => row.slot === portraitChoice?.slot) : undefined)
    ?? castRow?.matched ?? (portraitActors.length === 1 ? portraitActors[0] : undefined);
  const portraitActorLabel = (id: string) => catalog.looks.get(id)?.label ?? id;
  const closePortrait = () => {
    setPortraitOpen(false);
    requestAnimationFrame(() => portraitTrigger.current?.focus({ preventScroll: true }));
  };
  const active=selectedBlock&&sceneTimelineTiming(selectedBlock,draft);
  const cue=active?.clips.find(clip=>clip.id===selected.cue);
  const trimmable = cue?.command === 'audio' && (cue.parameters.action ?? 'play') === 'play' && !!cue.parameters.asset;
  const cueTrim = trimmable && cue ? readAudioClipRange(cue.parameters) : undefined;
  const visible=blocks.slice(page*WINDOW,(page+1)*WINDOW);
  const multiSelecting = boxSelect || batch.size > 0;
  const selection = useMemo(() => batch.size ? blocks.flatMap((block, index) => sceneTimelineTiming(block, draft).clips
    .filter(clip => batch.has(clip.id)).map(clip => ({ clip, line: index + 1 }))) : [], [blocks, draft, batch]);
  const selectBatch = (ids: readonly string[], append: boolean, toggle: boolean) => {
    setBatch(current => {
      const next = new Set(append ? current : undefined);
      if (append && toggle && !boxSelect && !next.size && selected.cue) next.add(selected.cue);
      for (const id of ids) {
        if (toggle && next.has(id)) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };
  const marquee = useSceneMarquee(boxSelect, selectBatch);
  const estimates=useMemo(()=>sceneTimelineEstimate(scene.statements,blocks,draft),[scene.statements,blocks,draft]);
  const playbackBlock=playing?.scene===scene.id?blocks.find(block=>block.line.textId===playing.line):undefined;
  const lineNumber=(block:SceneTimelineBlock)=>blocks.indexOf(block)+1;
  const lineIndex=useMemo(()=>new Map(blocks.map((block,index)=>[block.line.id,index])),[blocks]);
  const rangeStartIndex=lineIndex.get(rangeStart)??0;
  const rangeEndIndex=lineIndex.get(rangeEnd)??rangeStartIndex;
  const rangeKey=previewScope==='lines'?`${rangeStart}:${rangeEnd}`:'scene';
  const voiceCells=visible.flatMap<{block:SceneTimelineBlock;clip:SceneVoiceClip|undefined;span:number}>((block,index)=>{
    const current=page*WINDOW+index;
    const clip=voices.find(item=>{
      const first=lineIndex.get(item.from)??-1,last=lineIndex.get(item.through)??-1;
      return first>=0&&first<=current&&Math.max(first,last)>=current;
    });
    if(!clip)return [{block,clip:undefined,span:1}];
    const first=lineIndex.get(clip.from)!,last=Math.max(first,lineIndex.get(clip.through)??first);
    if(index!==0&&first!==current)return [];
    return [{block,clip,span:Math.min(last-current+1,visible.length-index)}];
  });
  const orphanedVoices=voices.filter(clip=>!lineIndex.has(clip.from));
  const reveal=(block:SceneTimelineBlock)=>{
    const next=Math.floor(blocks.indexOf(block)/WINDOW);
    if(next!==page){setPage(next);board.current?.scrollTo(0,0);}
  };

  const revise=(next:EditRevision)=>{
    if(JSON.stringify(next)===JSON.stringify(revision))return;
    setPast([...past.slice(-39),revision]);setFuture([]);setRevision(next);setNotice('');
  };
  const commit=(block:SceneTimelineBlock,timing:SceneTimelineTiming)=>revise({...revision,timing:reviseSceneTimeline(draft,block,timing)});
  const choose=(block:SceneTimelineBlock,id='')=>{
    setBatch(new Set());setBoxSelect(false);
    if (selected.line !== block.line.id) setPortraitChoice(undefined);
    setSelectedVoiceId('');setSelected({line:block.line.id,cue:id});setPane('edit');setNotice('');
  };
  const openVoice=(clip:SceneVoiceClip)=>{
    setBatch(new Set());setBoxSelect(false);
    setPortraitChoice(undefined);setSelectedVoiceId(clip.id);setSelected({line:clip.from,cue:''});setPane('edit');setNotice('');
  };
  const addVoice=(block:SceneTimelineBlock)=>{
    const next=sceneVoiceSuccessors(scene,block.line.id)[0];
    if(!next)return;
    const clip={id:`voice_draft_${++serial.current}`,from:block.line.id,through:next.id,asset:'',volume:100,markers:[]};
    revise({...revision,voices:[...voices,clip]});openVoice(clip);
  };
  const editCamera=(id:string)=>{
    setMode('fixed');setSelectedCameraId(id);setPane('edit');setNotice('');
  };
  const changeCamera=(next:PerformanceCue)=>revise({...revision,cameras:cameras.map(camera=>camera.id===next.id?next:camera)});
  const addCamera=(source?:PerformanceCue)=>{
    const id=`scene_camera_draft_${++serial.current}`;
    const at=source&&selectedBlock?Math.min(SCENE_CAMERA_MAX_TIME,(estimates.get(selectedBlock.line.id)?.start??0)+source.at)
      :Math.min(SCENE_CAMERA_MAX_TIME,fixedCamera?fixedCamera.at+1000:0);
    const next=source?{...source,id,at,parameters:Object.fromEntries(Object.entries(source.parameters)
      .filter(([key])=>['action','x','y','zoom','rotation','duration','easing'].includes(key)))}:performanceStarter('camera',project,id,at);
    revise({...revision,cameras:[...cameras,next]});editCamera(id);
  };
  const undo=()=>{
    if(!past.length)return;
    setPortraitChoice(undefined);setFuture([revision,...future]);setRevision(past.at(-1)!);setPast(past.slice(0,-1));setNotice('');
    setFragmentFeedback('');
  };
  const redo=()=>{
    if(!future.length)return;
    setPortraitChoice(undefined);setPast([...past,revision]);setRevision(future[0]!);setFuture(future.slice(1));setNotice('');
    setFragmentFeedback('');
  };
  const run=(task:()=>void)=>{
    try{task();}catch(error){setNotice((error as Error).message);}
  };
  const build=(apply:boolean,editing:EditRevision=revision)=>{
    let serial=0;
    const allocate=apply?createId:(prefix:string)=>`${prefix}_preview_${++serial}`;
    const plan=prepareSceneTimeline(project,scene,blocks,editing.timing,allocate);
    const fixedPlan=prepareSceneFixedCameras(plan.project,{...scene,statements:plan.statements},originalCameras,editing.cameras,allocate);
    const voicePlan=prepareSceneVoices(fixedPlan.project,{...scene,statements:fixedPlan.statements},originalVoices,editing.voices,allocate);
    const candidate=apply?voicePlan.project:{...voicePlan.project,manifest:{...voicePlan.project.manifest,entrySceneId:scene.id}};
    const compiled=compileProject(candidate);
    if(!compiled.ok)throw Error(compiled.diagnostics.filter(row=>row.severity==='error').slice(0,3).map(row=>row.message).join('；'));
    return { operations:[...plan.operations,...fixedPlan.operations,...voicePlan.operations],project:candidate };
  };
  const loadPreview=()=>run(()=>{
    const next=build(false);
    const range=previewScope==='lines'?buildSceneRangePreview(next.project,scene.id,rangeStart,rangeEnd):undefined;
    setDocument(null);setNotice('');
    setPane('preview');setPreview({project:next.project,revision:(preview?.revision??0)+1,edit:revision,rangeKey,...(range?{range}:{})});
  });

  function openComparison() {
    if (!blocks.length) return;
    const selectedIndex = lineIndex.get(selected.line) ?? 0;
    const selectedLines = selection.map(item => item.line - 1);
    const from = selectedLines.length ? Math.min(...selectedLines)
      : selectedVoice ? lineIndex.get(selectedVoice.from) ?? selectedIndex : selectedIndex;
    const through = selectedLines.length ? Math.max(...selectedLines)
      : selectedVoice ? Math.max(from, lineIndex.get(selectedVoice.through) ?? from) : from;
    const target = selectedLines.length || selected.cue ? '选中动作' : selectedVoice ? '选中配音' : '选中台词';
    const source = (editing: EditRevision): SceneComparisonSource => {
      try { return { project: build(false, editing).project }; }
      catch (error) { return { error: error instanceof Error ? error.message : String(error) }; }
    };
    const original = source({ timing: {}, voices: originalVoices, cameras: originalCameras });
    setComparison({ from, through, summary: `已带入${target} · 第 ${from === through ? from + 1 : `${from + 1}–${through + 1}`} 句`,
      sources: { original, draft: dirty ? source(revision) : original } });
  }

  function closeComparison() {
    setComparison(undefined);
    if (comparisonTrigger.current?.getClientRects().length === 0) setPane('timeline');
    requestAnimationFrame(() => comparisonTrigger.current?.focus({ preventScroll: true }));
  }

  function openBatchAdjustment(trigger: HTMLButtonElement) {
    if (selection.length < 2) return;
    batchTrigger.current = trigger;
    setBatchOpen(true);
  }

  function closeBatchAdjustment() {
    setBatchOpen(false);
    requestAnimationFrame(() => {
      const trigger = batchTrigger.current;
      const fallback = Array.from(trigger?.closest('dialog')?.querySelectorAll<HTMLButtonElement>('.scene-batch-trigger') ?? [])
        .find(button => button.getClientRects().length > 0);
      (trigger?.getClientRects().length ? trigger : fallback)?.focus({ preventScroll: true });
    });
  }

  const begin=(event:PointerEvent<HTMLButtonElement>,block:SceneTimelineBlock,clip:PerformanceCue,range:number)=>{
    if(event.button!==0||!event.isPrimary||drag.current)return;
    const width=event.currentTarget.parentElement?.clientWidth??0;
    if(!width)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current={pointer:event.pointerId,x:event.clientX,scale:range/width,block,cue:clip,at:clip.at};
  };
  const dragMove=(event:PointerEvent<HTMLButtonElement>)=>{
    const gesture=drag.current;
    if(!gesture||gesture.pointer!==event.pointerId)return;
    const delta=event.clientX-gesture.x;
    if(Math.abs(delta)<3){
      gesture.at=gesture.cue.at;
      setDragPreview(null);
      return;
    }
    const at=Math.round((gesture.cue.at+delta*gesture.scale)/SCENE_TIMELINE_SNAP)*SCENE_TIMELINE_SNAP;
    gesture.at=Math.min(SCENE_TIMELINE_MAX_TIME,Math.max(0,at));
    setDragPreview({id:gesture.cue.id,at:gesture.at});
  };
  const dragEnd=(event:PointerEvent<HTMLButtonElement>)=>{
    const gesture=drag.current;
    if(!gesture||gesture.pointer!==event.pointerId)return;
    drag.current=null;setDragPreview(null);
    if(gesture.at===gesture.cue.at)return;
    choose(gesture.block,gesture.cue.id);
    run(()=>commit(gesture.block,moveSceneTimelineCue(sceneTimelineTiming(gesture.block,draft),gesture.cue.id,gesture.at)));
  };
  const changeCue=(block:SceneTimelineBlock,clip:PerformanceCue)=>{
    const timing=sceneTimelineTiming(block,draft);
    commit(block,{...timing,clips:timing.clips.map(old=>old.id===clip.id?clip:old)});
  };
  const add=()=>{
    if(!selectedBlock||!active||active.clips.length>=SCENE_TIMELINE_MAX_CLIPS)return;
    const clip=performanceStarter(action,project,`scene_draft_${++serial.current}`,cue?.at??0);
    commit(selectedBlock,{...active,clips:[...active.clips,clip]});
    choose(selectedBlock,clip.id);
  };
  const currentTitle=cue?performanceLabel(cue,project):selectedBlock?`第 ${lineNumber(selectedBlock)} 句`:'选择台词';
  const rememberBoard = () => {
    const scroll=board.current;
    fragmentScroll.current=scroll?{left:scroll.scrollLeft,top:scroll.scrollTop}:null;
  };
  const openFragments=()=>{
    rememberBoard();
    setFragmentsOpen(true);setNotice('');
  };
  const closeFragments=(destination?:string)=>{
    setFragmentsOpen(false);
    requestAnimationFrame(()=>{
      const scroll=board.current;
      if(scroll&&fragmentScroll.current)scroll.scrollTo(fragmentScroll.current);
      if(destination)scroll?.querySelector(`[data-line-id="${CSS.escape(destination)}"]`)?.scrollIntoView({block:'nearest',inline:'nearest'});
      fragmentTrigger.current?.focus({preventScroll:true});
    });
  };
  const openTrim = () => { rememberBoard(); setTrimOpen(true); setNotice(''); };
  const closeTrim = () => {
    setTrimOpen(false);
    requestAnimationFrame(() => {
      if (fragmentScroll.current) board.current?.scrollTo(fragmentScroll.current);
      trimTrigger.current?.focus({ preventScroll: true });
    });
  };
  const trimWorkspace = trimOpen && cue && selectedBlock;
  return <WorkspaceDialog title={trimWorkspace?'场景时间轴 · 裁剪声音':'场景时间轴'} location={`${project.manifest.title} · ${scene.title}`} className="scene-timeline-dialog"
    closeLabel={fragmentsOpen||trimWorkspace?'返回时间轴':dirty?'放弃时间轴草稿':'返回场景'} onClose={trimWorkspace?closeTrim:fragmentsOpen?()=>closeFragments():onClose}>
    {trimWorkspace?<SceneAudioTrimWorkspace cue={cue} line={lineNumber(trimWorkspace)} project={project} reader={reader}
      onApply={next=>{changeCue(trimWorkspace,next);closeTrim();}}/>:fragmentsOpen?<SceneFragmentWorkspace project={project} sceneTitle={scene.title} blocks={blocks}
      selectedLine={selected.line} timeline={revision} estimates={estimates} onLibraryChange={onLibraryChange}
      onTake={(fragment,tracks,mapping)=>{
        const next=takeSceneFragment(project,fragment,tracks,mapping,blocks,estimates,revision,()=>`fragment_draft_${++serial.current}`);
        build(false,next);
        revise(next);setFragmentFeedback(`已将「${fragment.name}」加入时间轴草稿。`);
        const destination=blocks.find(block=>Object.values(mapping.lines).includes(block.line.id));
        if(destination){reveal(destination);choose(destination);}
        setMode(next.timing===draft&&next.voices.length===voices.length?'fixed':'line');
        setPane('timeline');closeFragments(destination?.line.id);
      }}/>:<>
    <nav className="scene-timeline-mobile" aria-label="场景时间轴面板">
      {([['timeline','时间轴'],['edit','参数'],['preview','静音试看']] as const).map(([id,name])=>
        <button key={id} type="button" aria-pressed={pane===id} onClick={()=>setPane(id)}>{name}</button>)}
    </nav>
    <div className="scene-timeline-workspace" data-pane={pane}>
      <section className="scene-timeline-board" aria-label="本场多轨时间轴">
        <div className="scene-timeline-heading">
          <nav className="scene-timeline-tools" aria-label="场景计时方式">
            <button type="button" aria-pressed={mode==='line'} onClick={()=>setMode('line')}>随台词</button>
            <button type="button" aria-pressed={mode==='fixed'} onClick={()=>setMode('fixed')}>场景固定时点</button>
          </nav>
          <div className="scene-timeline-tools">
            {mode === 'line' && cast.length > 0 && <button type="button" ref={directorTrigger} aria-haspopup="dialog" onClick={() => setDirectorOpen(true)}>对白联排</button>}
            {mode === 'line' && <button ref={comparisonTrigger} type="button" aria-haspopup="dialog" disabled={!blocks.length} onClick={openComparison}>对照选中片段</button>}
            <button ref={fragmentTrigger} type="button" onClick={openFragments}>演出片段</button>
            <button type="button" aria-label="撤销时间轴编辑" disabled={!past.length} onClick={undo}>撤销</button>
            <button type="button" aria-label="重做时间轴编辑" disabled={!future.length} onClick={redo}>重做</button>
          </div>
        </div>
        {mode==='fixed'?<SceneFixedCameraTrack cameras={cameras} selected={selectedCameraId} onSelect={editCamera}
          onAdd={()=>addCamera()} lastAt={preview?.edit===revision&&playing?.scene===scene.id?playing.cameraAt:null}/>:<>
        <div className="scene-timeline-heading">
          <div><h3>本场 {blocks.length} 句</h3><small>{boxSelect?'拖出选框或点选动作，按 Shift 可追加。':'按剧本顺序查看。动作起点从句前段落开始计算。'}</small></div>
          <div className="scene-timeline-tools">
            <button type="button" aria-pressed={boxSelect} onClick={()=>{setBoxSelect(!boxSelect);if(!boxSelect)setPane('timeline');}}>框选</button>
            {multiSelecting&&<button type="button" disabled={!selection.length} onClick={()=>setBatch(new Set())}>清除选择</button>}
            {selection.length>=2&&<button type="button" className="scene-batch-trigger" aria-haspopup="dialog"
              onClick={event=>openBatchAdjustment(event.currentTarget)}>批量调整（{selection.length}）</button>}
            <button type="button" aria-label="上一组台词" disabled={!page} onClick={()=>{setPage(page-1);board.current?.scrollTo(0,0);}}>上一组</button>
            <button type="button" aria-label="下一组台词" disabled={(page+1)*WINDOW>=blocks.length} onClick={()=>{setPage(page+1);board.current?.scrollTo(0,0);}}>下一组</button>
          </div>
        </div>
        {visible.length>1&&<small className="scene-timeline-swipe">左右滑动查看同组台词。</small>}
        {visible.length>0?<div ref={board} className="scene-timeline-scroll">
          <div className="scene-timeline-matrix" data-box-select={boxSelect||undefined} style={{'--scene-columns':visible.length} as CSSProperties} {...marquee.handlers}>
            <strong className="scene-timeline-lane">预计起点</strong>
            {visible.map(block=><small key={block.line.id} className="scene-timeline-ruler">
              {formatStageTimelineTime(estimates.get(block.line.id)?.start??0)}
            </small>)}
            <strong className="scene-timeline-lane">台词</strong>
            {visible.map(block=><div key={block.line.id} className="scene-timeline-line" data-line-id={block.line.id} data-playing={block===playbackBlock||undefined}
              data-preview-range={previewScope==='lines'&&lineNumber(block)-1>=rangeStartIndex&&lineNumber(block)-1<=rangeEndIndex||undefined}>
              <button type="button" aria-pressed={!selectedVoice&&selected.line===block.line.id&&!selected.cue} aria-current={block===playbackBlock?'true':undefined} onClick={()=>choose(block)}>
                <span>{lineNumber(block)} · {block.line.text}</span>
              </button>
            </div>)}
            <div className="scene-timeline-row">
              <strong className="scene-timeline-lane" data-lane="voice">跨句配音</strong>
              {voiceCells.map(({block,clip,span})=>{
                const index=lineIndex.get(block.line.id)!;
                const next=blocks[index+1];
                const canAdd=next&&scene.statements.slice(block.index+1,next.index).every(row=>row.kind==='wait'||row.kind==='direction')
                  && !voices.some(voice=>(lineIndex.get(voice.from)??Infinity)<=index+1&&(lineIndex.get(voice.through)??-1)>=index+1);
                const name=voiceAssets.find(asset=>asset.id===clip?.asset)?.name??'选择配音素材';
                return <div key={block.line.id} className="scene-voice-slot" data-occupied={!!clip}
                  style={{gridColumn:`span ${span}`}}>
                  {clip?<button type="button" className="scene-voice-clip" aria-pressed={selectedVoice?.id===clip.id} onClick={()=>openVoice(clip)}>
                    <span aria-hidden="true">♪</span> {name}
                    <small>第 {(lineIndex.get(clip.from)??0)+1}–{(lineIndex.get(clip.through)??0)+1} 句 · {clip.markers.length} 个词标记</small>
                  </button>:canAdd?<button type="button" className="scene-voice-add" aria-label={`从第 ${index+1} 句添加跨句配音`}
                    onClick={()=>addVoice(block)}>＋ 添加配音</button>:null}
                </div>;
              })}
            </div>
            {(Object.entries(lanes) as [SceneTimelineLane,string][]).map(([lane,name])=>
              <div className="scene-timeline-row" key={lane}>
                <strong className="scene-timeline-lane" data-lane={lane}>{name}</strong>
                {visible.map(block=>{
                  const timing=sceneTimelineTiming(block,draft),range=sceneTimelineRail(timing);
                  const clips=timing.clips.filter(clip=>sceneTimelineLane(clip)===lane).sort((a,b)=>a.at-b.at);
                  const locked=block.locked.filter(row=>sceneTimelineLane({command:row.command,parameters:inspectDirectiveArguments(row.summary).parameters})===lane);
                  return <div className="scene-timeline-slot" key={block.line.id}>
                    {locked.map(row=><small key={row.id} className="scene-timeline-locked" title={row.summary}>脚本步骤 · {performanceLabel({id:row.id,command:row.command,parameters:inspectDirectiveArguments(row.summary).parameters,at:0},project)}</small>)}
                    {clips.map(clip=>{
                      const at=dragPreview?.id===clip.id?dragPreview.at:clip.at;
                      const left=Math.min(85,at/range*100);
                      return <div key={clip.id} className="scene-timeline-rail" data-lane={lane}>
                        <button type="button" className="scene-timeline-clip" data-timeline-cue={clip.id} aria-label={`第 ${lineNumber(block)} 句动作：${performanceLabel(clip,project)} · ${at} 毫秒`}
                          aria-pressed={multiSelecting?batch.has(clip.id):selected.cue===clip.id} style={{'--clip-left':left,'--clip-width':Math.max(1,sceneTimelineCueDuration(clip)/range*100)} as CSSProperties}
                          onPointerDown={event=>{if(!boxSelect&&!event.shiftKey&&!event.ctrlKey&&!event.metaKey)begin(event,block,clip,range);}} onPointerMove={dragMove} onPointerUp={dragEnd}
                          onLostPointerCapture={()=>{drag.current=null;setDragPreview(null);}}
                          onClick={event=>{
                            if(boxSelect&&event.detail>0)return;
                            if(boxSelect||event.shiftKey||event.ctrlKey||event.metaKey){selectBatch([clip.id],true,true);return;}
                            choose(block,clip.id);
                          }}
                          onKeyDown={event=>{
                            if(multiSelecting||!event.altKey||!['ArrowLeft','ArrowRight'].includes(event.key))return;
                            event.preventDefault();
                            choose(block,clip.id);
                            run(()=>commit(block,moveSceneTimelineCue(timing,clip.id,Math.min(SCENE_TIMELINE_MAX_TIME,Math.max(0,clip.at+(event.key==='ArrowRight'?1:-1)*SCENE_TIMELINE_SNAP)))));
                          }}>
                          <span>{performanceLabel(clip,project)}</span><small>{at} ms</small>
                        </button>
                      </div>;
                    })}
                  </div>;
                })}
              </div>)}
            {marquee.box&&<div className="scene-timeline-marquee" style={marquee.box} aria-hidden="true"/>}
          </div>
        </div>:<p>先添加对白或旁白，再为台词编排动作。</p>}
        {orphanedVoices.length>0&&<div className="scene-timeline-tools"><small>配音首句已移除。可以重新指定范围。</small>
          {orphanedVoices.map(clip=><button type="button" key={clip.id} onClick={()=>openVoice(clip)}>
            修复配音 · {voiceAssets.find(asset=>asset.id===clip.asset)?.name??clip.asset}
          </button>)}
        </div>}
        </>}
      </section>

      <aside className="scene-timeline-side">
        <nav className="scene-timeline-tools scene-timeline-desktop" aria-label="时间轴设置与试看">
          <button type="button" aria-pressed={pane!=='preview'} onClick={()=>setPane('edit')}>参数</button>
          <button type="button" aria-pressed={pane==='preview'} onClick={()=>setPane('preview')}>静音试看</button>
        </nav>
        <section className="scene-timeline-card" data-timing={mode} hidden={pane==='preview'} aria-label="场景时间轴参数">
          {mode==='fixed'?<><h3>固定镜头</h3>
            {fixedCamera?<>
              <p className="scene-fixed-notice">从进入场景起计时</p>
              <SceneTimeField key={fixedCamera.id} name="固定镜头触发时点" label="触发时点（毫秒）" value={fixedCamera.at}
                maximum={SCENE_CAMERA_MAX_TIME} onCommit={at=>changeCamera({...fixedCamera,at})} onError={setNotice}/>
              <PerformanceCueFields cue={fixedCamera} project={project} onChange={changeCamera}/>
              <div className="scene-timeline-tools"><button type="button" onClick={()=>{
                revise({...revision,cameras:cameras.filter(camera=>camera.id!==fixedCamera.id)});
                setSelectedCameraId('');
              }}>移除固定镜头</button></div>
            </>:<p>点选轨道中的镜头，即可设置触发时间和运镜参数。</p>}
          </>:multiSelecting?<SceneTimelineAlignment selection={selection} project={project} onAdjust={openBatchAdjustment}/>:selectedVoice?<SceneVoiceFields key={selectedVoice.id} scene={scene} clip={selectedVoice} blocks={blocks} assets={voiceAssets} project={project} reader={reader}
            onChange={clip=>revise({...revision,voices:voices.map(row=>row.id===clip.id?clip:row)})}
            onRemove={()=>{
              revise({...revision,voices:voices.filter(row=>row.id!==selectedVoice.id)});
              setSelectedVoiceId('');
            }}/>:<>
          <h3>{currentTitle}</h3>
          {selectedBlock&&active?<><small>第 {lineNumber(selectedBlock)} 句 · {selectedBlock.line.text}</small>
            {cue&&<SceneTimeField key={cue.id} name="场景动作起点" label="动作起点（毫秒）" value={cue.at}
              onCommit={at=>run(()=>commit(selectedBlock,moveSceneTimelineCue(active,cue.id,at)))} onError={setNotice}/>}
            <SceneTimeField key={selectedBlock.line.id} name="场景句前时长" label="句前时长（毫秒）"
              minimum={Math.max(0,...active.clips.map(clip=>clip.at))} value={active.span}
              onCommit={span=>commit(selectedBlock,{...active,span})} onError={setNotice}/>
            {trimmable&&<div className="scene-timeline-tools scene-timeline-trim-action">
              <button type="button" ref={trimTrigger} onClick={openTrim}>裁剪声音</button>
              <small>{cueTrim?`保留 ${cueTrim.from}–${cueTrim.to} ms`:'播放原素材全段'}</small>
            </div>}
            {cue&&<PerformanceCueFields cue={cue} project={project} onChange={next=>changeCue(selectedBlock,next)}/>}
            <div className="scene-timeline-tools">
              <label>动作类型<select aria-label="场景动作类型" value={action} onChange={event=>setAction(event.target.value as typeof action)}>
                {actionOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
              </select></label>
              <button type="button" disabled={active.clips.length>=SCENE_TIMELINE_MAX_CLIPS} onClick={add}>添加动作</button>
            </div>
            <div className="scene-timeline-tools">
              {cue&&<button type="button" onClick={()=>{commit(selectedBlock,{...active,clips:active.clips.filter(clip=>clip.id!==cue.id)});choose(selectedBlock);}}>移除动作</button>}
              {cue?.command==='camera'&&cue.parameters.action!=='effect'&&<button type="button" onClick={()=>addCamera(cue)}>复制到场景固定时点</button>}
              <button type="button" disabled={dirty} title={dirty?'应用或撤销时间轴编辑后可定位':undefined} onClick={()=>onLocate(cue?.id??selectedBlock.line.id)}>在故事中定位</button>
            </div>
            {onReading && <button type="button" aria-haspopup="dialog" disabled={dirty} title={dirty ? '先应用或撤销时间轴编辑' : undefined}
              onClick={event => onReading(event.currentTarget, selectedBlock.line.textId, selectedBlock.line.text)}>本句文字节奏与强调</button>}
            {castRow && <small>{castRow.speaker} · {castRow.status}　{castRow.guidance}</small>}
            {dialogue && portraitActors.length > 0 && onSavePortrait && onImportPortrait && <div className="scene-timeline-tools">
              {portraitActors.length > 1 && <label>表演角色<select aria-label="时间轴表演角色" value={portraitActor?.slot ?? ''}
                onChange={event => setPortraitChoice({ line: dialogue.id, slot: event.target.value })}>
                {!portraitActor && <option disabled value="">请先选择立绘</option>}
                {portraitActors.map(row => <option key={row.slot} value={row.slot}>{row.label} · {row.slot}</option>)}
              </select></label>}
              <button type="button" ref={portraitTrigger} aria-haspopup="dialog" disabled={dirty || !portraitActor} title={dirty ? "应用或撤销时间轴编辑后可设置口型" : undefined}
                onClick={() => setPortraitOpen(true)}>编辑眨眼与口型</button>
            </div>}
            {selectedBlock.locked.length>0&&<small>脚本步骤可在原场景编辑。句前编排保留分支、检查点和需等待完成的步骤。</small>}
          </>:<p>点选台词，再添加或调整它之前的动作。</p>}
          </>}
        </section>
        <section className="scene-timeline-card" hidden={pane!=='preview'} aria-label="场景静音试看">
          <h3>静音试看</h3>
          <label>试看范围<select aria-label="试看范围" value={previewScope} onChange={event=>{setPreviewScope(event.target.value as 'scene'|'lines');setNotice('');}}>
            <option value="scene">从本场开头</option>
            <option value="lines" disabled={!blocks.length}>按台词范围</option>
          </select></label>
          {previewScope==='lines'&&<>
            <label>起始台词<select aria-label="起始台词" value={rangeStart} onChange={event=>{
              const id=event.target.value;setRangeStart(id);setNotice('');
              if((lineIndex.get(id)??0)>rangeEndIndex)setRangeEnd(id);
            }}>{blocks.map(block=><option key={block.line.id} value={block.line.id}>第 {lineNumber(block)} 句 · {block.line.text.slice(0,48)}</option>)}</select></label>
            <label>结束台词<select aria-label="结束台词" value={rangeEnd} onChange={event=>{setRangeEnd(event.target.value);setNotice('');}}>
              {blocks.slice(rangeStartIndex).map(block=><option key={block.line.id} value={block.line.id}>第 {lineNumber(block)} 句 · {block.line.text.slice(0,48)}</option>)}
            </select></label>
            <small>按预计入句时间定位。末句继续时，试看会停在本句。</small>
          </>}
          <button className="scene-range-start" type="button" onClick={loadPreview}>{previewScope==='scene'?'载入静音候选':preview?.rangeKey===rangeKey?'从范围起点重播':'试看所选范围'}</button>
          {preview&&(preview.edit!==revision||preview.rangeKey!==rangeKey)&&<p role="status">设置已变化，重播可试看最新选择。</p>}
          {preview?.range&&playing&&<p className="scene-range-status" role="status">{playing.range==='blocked'?'未到达所选范围。可从本场开头手动选择路线。':playing.range==='complete'?'已停在范围末句':playing.range==='last'?'已到范围末句，继续即可停止':playbackBlock?`正在阅读 · 第 ${lineNumber(playbackBlock)} 句`:'正在进入选定范围'}</p>}
          {preview&&<div className="scene-timeline-live" data-range={!!preview.range||undefined} hidden={playing?.range==='blocked'}><PlayerSkinPreview key={preview.revision} project={preview.project}
            reader={reader} surface="reading" setSurface={()=>{}} storyPreview={preview.project} storyPreviewLabel="场景时间轴"
            sceneRange={preview.range} fixedSurface fitHeight hideStateExperiment respectReadingLineOverrides onFlowDocument={setDocument}/></div>}
          {!preview?.range&&(playbackBlock?<p role="status">正在阅读 · 第 {lineNumber(playbackBlock)} 句</p>:preview&&<small>{playing?.scene&&playing.scene!==scene.id?'已离开本场':'等待台词显示'}</small>)}
          {playing?.scene===scene.id&&playing.voiceMark&&<p className="scene-voice-preview-mark" role="status">词标记 · {playing.voiceMark} · {playing.voiceMarkAt} ms</p>}
          {playing?.scene===scene.id&&playing.cameraAt!==null&&<p className="scene-fixed-notice" role="status">固定镜头 · {playing.cameraAt} ms 已触发</p>}
          {playbackBlock&&<button type="button" onClick={()=>{reveal(playbackBlock);setMode('line');setSelectedVoiceId('');setSelected({line:playbackBlock.line.id,cue:''});setPane('timeline');}}>定位正在阅读的台词</button>}
        </section>
      </aside>
    </div>
    <footer>
      <small role={notice?'alert':fragmentFeedback?'status':undefined}>{notice||fragmentFeedback||(mode==='fixed'?'应用后按各自的时间基准运行。':'应用后按台词顺序和句前等待运行。')}</small>
      <button type="button" className="scene-timeline-primary" disabled={!dirty} onClick={()=>run(()=>{
        const plan=build(true);onApply(plan.operations,selectedVoice?.from&&lineIndex.has(selectedVoice.from)?selectedVoice.from:selectedBlock?.line.id??initialId);
      })}>应用场景时间轴</button>
    </footer>
    {comparison && <SceneTimelineComparison sceneId={scene.id} location={`${project.manifest.title} · ${scene.title}`} blocks={blocks}
      {...comparison} reader={reader} onClose={closeComparison}/>}
    {batchOpen && <SceneTimelineBatchDialog sceneTitle={scene.title} selection={selection} project={project} blocks={blocks} draft={draft} ids={batch}
      onClose={closeBatchAdjustment} onApply={(timing, changed) => {
        revise({ ...revision, timing });
        setFragmentFeedback(`已调整 ${changed} 个动作的起点，可一起撤销。`);
        closeBatchAdjustment();
      }}/>}
    {directorOpen && cast.length > 0 && <DialogueDirectorDialog title={scene.title} blocks={blocks} initial={selected.line}
      catalog={catalog} draft={draft} reader={reader}
      previewProject={timing => build(false, { ...revision, timing }).project}
      allocate={() => 'scene_draft_' + ++serial.current} onCancel={closeDirector}
      onTake={(timing, block, slot) => {
        if (JSON.stringify(timing) !== JSON.stringify(draft)) {
          const next = { ...revision, timing };
          build(false, next);
          revise(next);
          setFragmentFeedback('对白联排已带回，可静音试看或撤销。');
        }
        reveal(block);
        choose(block);
        setPortraitChoice(slot ? { line: block.line.id, slot } : undefined);
        closeDirector();
      }}/>}
    {portraitOpen && portraitActor && dialogue && onSavePortrait && onImportPortrait &&
      <LayeredPortraitDialog project={project} reader={reader} initialAssetId={portraitActor.look?.effective ?? portraitActor.assetId}
        sceneId={scene.id} location={`${portraitActorLabel(portraitActor.assetId)} · ${scene.title}`} lineAvailable={false} initialTask="performance"
        line={{ textId: dialogue.textId, speakerId: dialogue.speakerId, text: dialogue.text }} onImport={onImportPortrait} onClose={closePortrait}
        onSave={async value => { await onSavePortrait(value); setFragmentFeedback("表演已保存，重新载入可静音试看。"); closePortrait(); }}/>}
    </>}
  </WorkspaceDialog>;
}
