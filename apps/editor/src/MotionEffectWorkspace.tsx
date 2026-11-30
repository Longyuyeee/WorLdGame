import {CharacterActionStudio} from './CharacterActionStudio';
import {actionStudioPhasePreview} from './character-action-studio';
import {characterMotionComposition} from '@world-studio/story-language';
import { CharacterReactionEnvelopeEditor } from "./CharacterReactionEnvelopeEditor";
import { STORY_REACTION_MOTIONS } from "@world-studio/story-language";
import {characterReactionLandmarks} from "./character-pose-editing";
import {ReactionFragmentLibraryProvider,type ReactionDraftPreview} from "./ReactionFragmentLibraryContext";
import { CharacterArrangementDialog } from "./CharacterArrangementDialog";
import { CharacterGroupPerformanceDialog } from "./CharacterGroupPerformanceDialog";
import type {CharacterGroupEdit} from "./character-group-editing";
import { MotionEditingViewContext, MotionViewScope, type CharacterPhasePointBinding,type CharacterTrackPoseBinding, type CharacterTrackTimelineBinding, type CharacterStageShapeBinding, type CharacterStagePathBinding, type CharacterStagePivotBinding } from "./motion-editing-view";
import {characterTrackPoseAt} from './character-track-pose';
import { characterPathKey } from "./character-path-route";
import { CharacterPlacementSettings } from "./CharacterPlacementSettings";
import { DEFAULT_CHARACTER_PLACEMENT, validCharacterPlacement, type CharacterPlacement, type PlacementMode } from "./character-placement";
import { resolvePreviewCharacterGeometry } from "./preview-media-runtime";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { externalPortraitOf, layeredPortraitBindings, layeredPortraitDefaults, type CanonicalProject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import type { AssetIndex } from "@world-studio/project-persistence";
import { inspectDirectiveArguments, storyMotionReactionSteps,storyMotionError, STORY_LOOP_MOTIONS, type P0BatchOperation, type StoryMotion, type StoryMotionClip, type StoryMotionPhase } from "@world-studio/story-language";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";
import { StudioIcon } from "./studio-icon";
import { CharacterPortraitPicker } from "./CharacterPortraitPicker";
import { LayeredPortraitDialog, type LayeredPortraitSave } from "./LayeredPortraitDialog";
import { ExternalPortraitDialog, type ExternalPortraitSave } from "./ExternalPortraitDialog";
import { CharacterBundleDialog, type CommitCharacterBundle } from "./CharacterBundleDialog";
import { CharacterMotionComparison, type CharacterMotionSnapshot, type CharacterMotionSummary } from "./CharacterMotionComparison";
import type { CharacterBundlePlan } from "./character-bundle";
import { CharacterMotionComposition } from "./CharacterMotionComposition";
import { CharacterHandoffSettings } from "./CharacterHandoffSettings";
import { CharacterMotionShapeSettings } from "./CharacterMotionShapeSettings";
import { characterReactionPreview } from "./character-reaction-sequence";
import { effectiveCharacterMotion, precedingCharacterMotion } from "./motion-presets";
import { directionStageContext } from "./direction-stage-context";
import { BUILTIN_MOTION_PRESETS, exportMotionPreset, importMotionPreset, lineMotionCue, motionApplication, motionParameters, motionPreviewProject, readMotionPresets, selectedObjectMotion, validateMotionPreset, writeMotionPresets, lineCharacterMotionReset, type CharacterMotionScope, type MotionPreset } from "./motion-presets";
import { MOTION_CATEGORIES, MOTION_DETAILS, copyMotionPresetName, motionObjects, motionObjectPreset, motionPresetMatches, readRecentMotionPresets, rememberMotionPreset, type MotionCategory, type MotionObject } from "./motion-authoring";
import { CharacterPhaseEditor } from "./CharacterPhaseEditor";
import { CharacterMotionFragmentLibrary } from "./CharacterMotionFragmentLibrary";
import { CharacterMotionMixer } from "./CharacterMotionMixer";
import type { CharacterMotionFragment } from "./character-motion-fragments";
import { beginCharacterPhaseEditing, CHARACTER_PHASE_LABELS, CHARACTER_PHASE_MODE_LABELS } from "./character-motion-phases";
import "./styles/motion-workspace.css";
import "./styles/character-phase-fragments.css";

type Task = "choose" | "tune" | "actor" | "reuse" | "author";
type Source = "builtin" | "project" | "recent";
interface Draft {
  readonly preset: MotionPreset;
  readonly name: string;
  readonly motion: StoryMotion;
  readonly duration: string;
  readonly repeat: string;
  readonly dirty: boolean;
  readonly scope: CharacterMotionScope;
  readonly lookAssetId: string;
  readonly geometry?: CharacterPlacement;
}
const toDraft = (preset: MotionPreset, dirty = false): Draft => ({ preset, name: preset.name, motion: { ...preset.motion }, duration: String(preset.motion.duration), repeat: String(preset.motion.repeat), dirty, scope:"hold", lookAssetId:"" });
const clipKey = (clip: StoryMotionClip | undefined) => clip ? [clip.kind, clip.duration, clip.strength, clip.easing, clip.repeat,clip.shape?[clip.shape.x,clip.shape.y,clip.shape.rotation,clip.shape.scale,clip.shape.unit ?? "px",clip.shape.pivotX ?? null,clip.shape.pivotY ?? null,characterPathKey(clip.shape.path),clip.shape.envelope ?? null,clip.shape.tracks ?? null]:null] : null;
const compositionKey = (motion: StoryMotion) => {const c=motion.composition,e=c?.exit;return c?[clipKey(c.entrance),clipKey(c.reaction),c.reactionTail?.map(step=>[clipKey(step.clip),step.delay]) ?? [],c.sequence,c.entranceDelay ?? 0,c.idleDelay,c.reactionDelay,e?[e.kind,e.duration,e.strength,e.easing,e.repeat,e.direction,e.distance,e.scale,e.unit ?? "px",e.pivotX ?? null,e.pivotY ?? null,e.path?[e.path.x,e.path.y,characterPathKey(e.path)]:null,c.exitAfter ?? (c.reaction?"after-reaction":"at-time"),c.exitDelay ?? 0]:null]:null;};
const phaseKey=(motion:StoryMotion)=>motion.phaseModes?[motion.phaseModes.entrance,motion.phaseModes.idle,motion.phaseModes.reaction,motion.phaseModes.exit]:null;
const motionEqual = (a: StoryMotion, b: StoryMotion) => JSON.stringify(clipKey(a)) === JSON.stringify(clipKey(b)) && !!a.loop === !!b.loop && (a.handoff ?? "replace") === (b.handoff ?? "replace") && (a.portraitFade ?? 0) === (b.portraitFade ?? 0) && JSON.stringify(compositionKey(a)) === JSON.stringify(compositionKey(b)) && JSON.stringify(phaseKey(a)) === JSON.stringify(phaseKey(b));

export function MotionPresetDialog({ project, statements, selectedId, sceneId, initialObjectId, reader, assetIndex, createId, onApply, onProjectChange, onClose, onDirtyChange,scopeNotice, onSaveLayeredPortrait, onSaveExternalPortrait, onImportPortraitLayer, onImportCharacterBundle }: {
  readonly project: CanonicalProject;scopeNotice?:string; readonly statements: readonly StoryStatement[]; readonly selectedId: string; readonly sceneId: string;
  readonly initialObjectId?: string | undefined; readonly reader: AssetLibraryReader | null; readonly createId: (prefix: string) => string;
  readonly assetIndex?: AssetIndex | undefined;
  readonly onApply: (operations: readonly P0BatchOperation[],edit?:CharacterGroupEdit) => void; readonly onProjectChange: (project: CanonicalProject) => void;
  readonly onClose: () => void; readonly onDirtyChange: (dirty: boolean) => void;
  readonly onSaveLayeredPortrait?: ((value: LayeredPortraitSave) => Promise<string>) | undefined;
  readonly onSaveExternalPortrait?: ((value: ExternalPortraitSave) => Promise<string>) | undefined;
  readonly onImportPortraitLayer?: ((file: File) => Promise<string>) | undefined;
  readonly onImportCharacterBundle?: CommitCharacterBundle | undefined;
}) {
  const studioFrameRequest=useRef(false);
  const dialog = useRef<HTMLDialogElement>(null), taskBody = useRef<HTMLDivElement>(null), reading = useRef(0);
  const comparisonEntry = useRef<HTMLButtonElement>(null);
  const [comparison, setComparison] = useState<{ original: CharacterMotionSnapshot; draft: CharacterMotionSnapshot }>();
  const [arrangementOpen,setArrangementOpen]=useState(false);
  const [groupPerformanceOpen,setGroupPerformanceOpen]=useState(false);
  const [portraitRigOpen, setPortraitRigOpen] = useState(false);
  const [externalPortraitOpen, setExternalPortraitOpen] = useState(false);
  const [characterBundleOpen, setCharacterBundleOpen] = useState(false);
  const portraitRigEntry = useRef<HTMLButtonElement>(null);
  const externalPortraitEntry = useRef<HTMLButtonElement>(null);
  const characterBundleEntry = useRef<HTMLButtonElement>(null);
  const closePortraitRig = () => {
    setPortraitRigOpen(false);
    requestAnimationFrame(() => portraitRigEntry.current?.focus({ preventScroll: true }));
  };
  const closeExternalPortrait = () => {
    setExternalPortraitOpen(false);
    requestAnimationFrame(() => externalPortraitEntry.current?.focus({ preventScroll: true }));
  };
  const closeCharacterBundle = () => {
    setCharacterBundleOpen(false);
    requestAnimationFrame(() => characterBundleEntry.current?.focus({ preventScroll: true }));
  };
  const objects = useMemo(() => motionObjects(project, statements, selectedId), [project.assets, statements, selectedId]);
  const [objectId, setObjectId] = useState(initialObjectId ?? objects[0]?.id ?? "text");
  const object: MotionObject = objects.find(item => item.id === objectId) ?? objects[0] ?? { id: "text", label: "当前文字", target: "text", slot: "" };
  const viewValues=useRef(new Map<string,unknown>()),scrollPositions=useRef(new Map<string,number>());
  const [stagePath,setStagePath]=useState<CharacterStagePathBinding|null>(null),[stageOwner,setStageOwner]=useState("");
  const [stageShape,setStageShape]=useState<CharacterStageShapeBinding|null>(null);
  const bindShape=useCallback((binding:CharacterStageShapeBinding|null,owner:string)=>setStageShape(current=>binding ?? (current?.owner === owner?null:current)),[]);
  const [stagePivot,setStagePivot]=useState<CharacterStagePivotBinding|null>(null);
  const bindPivot=useCallback((binding:CharacterStagePivotBinding|null,owner:string)=>setStagePivot(current=>binding ?? (current?.owner === owner?null:current)),[]);
  const bindPath=useCallback((binding:CharacterStagePathBinding|null,owner:string)=>setStagePath(current=>binding ?? (current?.owner === owner?null:current)),[]);
  const [trackTimeline,setTrackTimeline]=useState<(CharacterTrackTimelineBinding & {objectId:string;request:number})|null>(null);
  const bindTrackTimeline=useCallback((binding:CharacterTrackTimelineBinding|null,owner:string)=>{if(binding)setStageOwner('');setTrackTimeline(current=>binding?{...binding,objectId:object.id,request:0}:current?.owner===owner?null:current);},[object.id]);
  const seekTrackTimeline=useCallback((time:number,owner:string)=>setTrackTimeline(current=>current?.owner===owner?{...current,time,request:current.request+1}:current),[]);
  const [trackPose,setTrackPose]=useState<(CharacterTrackPoseBinding & {objectId:string})|null>(null);
  const bindTrackPose=useCallback((binding:CharacterTrackPoseBinding|null,owner:string)=>setTrackPose(v=>binding?{...binding,objectId:object.id}:v?.owner===owner?null:v),[object.id]);
  const activeTrackPose=trackPose?.objectId===object.id?trackPose:null;
  const [phasePoint,setPhasePoint]=useState<(CharacterPhasePointBinding & {objectId:string})|null>(null);
  const bindPhasePoint=useCallback((binding:CharacterPhasePointBinding|null,owner:string)=>setPhasePoint(v=>binding?{...binding,objectId:object.id}:v?.owner===owner?null:v),[object.id]);
  const activePhasePoint=phasePoint?.objectId===object.id?phasePoint:null;
  const trackPoseShape:CharacterStageShapeBinding|undefined=activeTrackPose && !activeTrackPose.readOnly?{owner:activeTrackPose.owner,label:activeTrackPose.label,mode:activeTrackPose.mode,...(activeTrackPose.mode==='rotation'?{axis:'rotation' as const}:activeTrackPose.mode==='scale'?{axis:'scale' as const}:activeTrackPose.axes.includes('x') && activeTrackPose.axes.includes('y')?{}:{axis:(activeTrackPose.axes.includes('x')?'x':'y') as 'x'|'y'}),shape:{...activeTrackPose.clip.shape,...characterTrackPoseAt(activeTrackPose.clip,activeTrackPose.at)},frame:{clip:activeTrackPose.clip,index:-1,time:activeTrackPose.at*activeTrackPose.clip.duration/100,label:`${activeTrackPose.at}%共同姿态`},onChange:activeTrackPose.onChange}:undefined;
  const activeTrackTimeline=trackTimeline?.objectId===object.id?trackTimeline:null;
  const viewContext=useMemo(()=>({values:viewValues.current,scope:object.id,poseFrames:true,previewPoseClip:(clip:StoryMotionClip|null,label:string,owner:string,onEnd?:()=>void)=>{setStageOwner("");setReactionPreview(null);setFragmentPreview(v=>clip?{objectId:object.id,owner,label,direct:true,...(onEnd?{onEnd}:{}),motion:{kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1,composition:{reaction:{...clip,repeat:1},sequence:"together",idleDelay:0,reactionDelay:0}}}:v?.owner === owner?null:v);setReactionReplay(v=>v+1);},label:`剧情实例 · ${object.label}`,bindPath,bindPivot,bindShape,bindTrackPose,bindPhasePoint,bindTrackTimeline,seekTrackTimeline}),[object.id,object.label,bindPath,bindPivot,bindShape,bindTrackPose,bindPhasePoint,bindTrackTimeline,seekTrackTimeline]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const initialScope:CharacterMotionScope=object.target === "character" && lineCharacterMotionReset(statements,selectedId,object.slot)?"line":"hold";
  const initialDraft=useMemo(()=>({...toDraft(motionObjectPreset(statements,selectedId,object)),scope:initialScope}),[statements,selectedId,object,initialScope]);
  const current = drafts[object.id] ?? initialDraft;
  const appliedGeometry=useMemo(()=>{const index=statements.findIndex(row=>row.id === selectedId),layer=directionStageContext(statements,index+1).characters.find(row=>row.slot === object.slot) ?? directionStageContext(statements,index).characters.find(row=>row.slot === object.slot);return layer?resolvePreviewCharacterGeometry(layer):DEFAULT_CHARACTER_PLACEMENT;},[statements,selectedId,object.slot]);
  const originalPlacements=useRef(new Map<string,CharacterPlacement>());
  if(!originalPlacements.current.has(object.id))originalPlacements.current.set(object.id,appliedGeometry);
  const placement=current.geometry ?? appliedGeometry;
  const characterAssets = project.assets.assets.filter(asset => asset.kind === "character");
  const [task, setTask] = useState<Task>("choose"), [source, setSource] = useState<Source>("builtin");
  useLayoutEffect(()=>{if(task==='author'&&studioFrameRequest.current&&stageShape?.frame){studioFrameRequest.current=false;setStageOwner(stageShape.owner);}},[task,stageShape]);
  const [chooseMode,setChooseMode]=useState<"library"|"mix">("library");
  const [mixPending,setMixPending]=useState<Record<string,boolean>>({});
  const noteMixPending=useCallback((pending:boolean)=>setMixPending(values=>values[object.id] === pending?values:{...values,[object.id]:pending}),[object.id]);
  const [phaseTasks,setPhaseTasks]=useState<Record<string,StoryMotionPhase>>({}),[reuseTask,setReuseTask]=useState<"whole"|"fragments">("whole");
  const [fragmentDrafts,setFragmentDrafts]=useState<Record<string,Readonly<Record<string,CharacterMotionFragment>>>>({});
  const [fragmentPreview,setFragmentPreview]=useState<{objectId:string;motion:StoryMotion;label:string;direct?:boolean;variant?:boolean;owner?:string;onEnd?:()=>void}|null>(null);
  const fragmentPending=Object.values(fragmentDrafts).reduce((total,drafts)=>total+Object.keys(drafts).length,0);
  const activeFragmentPreview=fragmentPreview?.objectId === object.id?fragmentPreview:null;
  const phase=phaseTasks[object.id] ?? "reaction";
  const previous=useMemo(()=>object.target === "character"?precedingCharacterMotion(statements,selectedId,object.slot):undefined,[statements,selectedId,object.target,object.slot]);
  const selectPhase=(value:StoryMotionPhase)=>{setPhaseTasks(values=>({...values,[object.id]:value}));setReactionPreview(null);};
  const [tuneDetail,setTuneDetail]=useState<"play"|"shape"|"envelope">("play");
  const [reactionReview,setReactionReview]=useState(false);
  const [variantReview,setVariantReview]=useState(false);
  const [reactionPreview,setReactionPreview]=useState<number|null>(null),[reactionReplay,setReactionReplay]=useState(0);
  const [studioPreview,setStudioPreview]=useState<{objectId:string;phase:StoryMotionPhase}|null>(null);
  const studioPreviewPhase=task==='author'&&studioPreview?.objectId===object.id?studioPreview.phase:null;
  const [actorTasks,setActorTasks]=useState<Record<string,"portrait"|"placement"|"handoff"|"scope">>({});
  const actorTask=actorTasks[object.id] ?? "portrait";
  const [placementModes,setPlacementModes]=useState<Record<string,PlacementMode>>({}),[keepPicture,setKeepPicture]=useState(true);
  const placementMode=placementModes[object.id] ?? "position";
  const stagePlacement=object.target === "character" && task === "actor" && actorTask === "placement" && validCharacterPlacement(placement)?{owner:`placement:${object.id}`,label:`剧情实例 · ${object.label} · 站位与大小`,geometry:placement,mode:placementMode,keepPicture,onChange:(geometry:CharacterPlacement)=>edit({geometry})}:null;
  const activeStage=stagePlacement ?? stagePath ?? stagePivot ?? stageShape;
  const stageEditing=!!activeStage && activeStage.owner === stageOwner;
  const [category, setCategory] = useState<MotionCategory>("all"), [query, setQuery] = useState("");
  const [notice, setNotice] = useState(""), [importing, setImporting] = useState(false), [previewRequest, setPreviewRequest] = useState(0);
  const [recents, setRecents] = useState(() => readRecentMotionPresets(project.manifest.projectId));
  const [localLibrary, setLocalLibrary] = useState<{ project: CanonicalProject; presets: readonly MotionPreset[] } | null>(null);
  let library: readonly MotionPreset[] = [], libraryError = "";
  try { library = localLibrary?.project === project ? localLibrary.presets : readMotionPresets(project); } catch (error) { libraryError = (error as Error).message; }
  const preset: MotionPreset = { name: current.name.trim(), target: object.target, motion: current.motion };
  const validMotion = validateMotionPreset({ ...preset, name: "当前效果" }), validPreset = validateMotionPreset(preset);
  const motionError=validMotion?"":storyMotionError(object.target === "text"?"textbox":"show",object.target === "text"?"set":current.motion.kind === "fade-out"?"hide":"show",{...motionParameters(current.motion),asset:"preview_actor"}) ?? "请检查动效参数的数值与范围。";
  const pending = Object.values(drafts).some(item => item.dirty) || fragmentPending>0 || Object.values(mixPending).some(Boolean);
  const selected = statements.find(item => item.id === selectedId);
  const sceneName = project.scenes.find(item => item.id === sceneId)?.title ?? "当前场景";
  const lineLabel = selected?.kind === "dialogue" || selected?.kind === "narration" ? selected.text : "当前演出步骤";
  const existingCue = lineMotionCue(statements, selectedId, object.target, object.slot);
  const currentAssetId = existingCue?.kind === "direction" && existingCue.command === "show" ? inspectDirectiveArguments(existingCue.summary).parameters.asset ?? "" : "";
  const stageAssetId = currentAssetId || directionStageContext(statements, statements.findIndex(row => row.id === selectedId) + (selected?.kind === "direction" ? 1 : 0)).characters.find(row => row.slot === object.slot)?.assetId || "";
  const plan = useMemo(() => {
    try { return { operations: motionApplication(statements, selectedId, { name: "当前效果", target: object.target, motion: current.motion }, object.slot, prefix => `${prefix}_preview`, sceneId, {scope:current.scope,...(current.geometry?{geometry:current.geometry}:{}),...(current.lookAssetId?{assetId:current.lookAssetId}:{})}), error: "" }; }
    catch (error) { return { operations: [] as readonly P0BatchOperation[], error: (error as Error).message }; }
  }, [statements, selectedId, sceneId, object.target, object.slot, current.motion, current.scope, current.lookAssetId,current.geometry]);
  const playbackMotion=task==='author'?characterMotionComposition(current.motion):current.motion;
  const activeReactionPreview=reactionPreview !== null && object.target === "character" && reactionPreview<1+(playbackMotion.composition?.reactionTail?.length ?? 0) && !!playbackMotion.composition?.reaction?reactionPreview:null;
  const selectedLook = current.lookAssetId && characterAssets.find(asset => (asset.assetId ?? asset.id) === current.lookAssetId);
  const previewExternalLook = !!selectedLook && !!externalPortraitOf(selectedLook);
  const frameEditing=stageEditing && !!stageShape?.frame;
  const poseEditing=frameEditing || stageEditing && reactionReview && activeReactionPreview!==null && !stagePlacement && !activeFragmentPreview;
  const preview = useMemo(() => {
    if(frameEditing && stageShape?.frame){
      try{const motion:StoryMotion={kind:"none",duration:700,strength:1,easing:"linear",repeat:1,composition:{reaction:stageShape.frame.clip,sequence:"together",idleDelay:0,reactionDelay:0}};
        const operations=motionApplication(statements,selectedId,{name:"所选姿态帧",target:"character",motion},object.slot,prefix=>`${prefix}_preview`,sceneId,{scope:"hold",...(current.geometry?{geometry:current.geometry}:{}),...(current.lookAssetId?{assetId:current.lookAssetId}:{})});return motionPreviewProject(project,statements,selectedId,operations,"character",object.slot,true,true);
      }catch{return null;}
    }
    if(activeFragmentPreview){
      try{const operations=motionApplication(statements,selectedId,{name:"片段独立试看",target:"character",motion:activeFragmentPreview.motion},object.slot,prefix=>`${prefix}_preview`,sceneId,{scope:"hold",...(current.geometry?{geometry:current.geometry}:{}),...(current.lookAssetId?{assetId:current.lookAssetId}:{})});return motionPreviewProject(project,statements,selectedId,operations,"character",object.slot,!!activeFragmentPreview.direct,!!activeFragmentPreview.owner);}catch{return null;}
    }
    if(activeTrackTimeline){
      try{const motion:StoryMotion=activeTrackTimeline.phaseMotion??{kind:'none',duration:700,strength:1,easing:'linear',repeat:1,composition:{reaction:{...activeTrackTimeline.clip,repeat:1},sequence:'together',idleDelay:0,reactionDelay:0}};
        const operations=motionApplication(statements,selectedId,{name:'共同时间定位',target:'character',motion},object.slot,prefix=>`${prefix}_preview`,sceneId,{scope:'hold',...(current.geometry?{geometry:current.geometry}:{}),...(current.lookAssetId?{assetId:current.lookAssetId}:{})});return motionPreviewProject(project,statements,selectedId,operations,'character',object.slot,true,true);
      }catch{return null;}
    }
    if(studioPreviewPhase){
      try{const motion=actionStudioPhasePreview(current.motion,studioPreviewPhase,previous),operations=motionApplication(statements,selectedId,{name:'工作台阶段独立试看',target:'character',motion},object.slot,prefix=>`${prefix}_preview`,sceneId,{scope:'hold',...(current.geometry?{geometry:current.geometry}:{}),...(current.lookAssetId?{assetId:current.lookAssetId}:{})});return motionPreviewProject(project,statements,selectedId,operations,'character',object.slot,true,true);}catch{return null;}
    }
    if(plan.error)return null;
    if(activeReactionPreview === null)return motionPreviewProject(project,statements,selectedId,plan.operations,object.target,object.slot,reactionReview || variantReview || previewExternalLook);
    try {
      const motion=characterReactionPreview(playbackMotion,activeReactionPreview,current.motion.handoff === "phases"?previous:effectiveCharacterMotion(statements,selectedId,object.slot));
      const operations=motionApplication(statements,selectedId,{name:"单段预览",target:"character",motion},object.slot,prefix=>`${prefix}_preview`,sceneId,{scope:"hold",...(current.geometry?{geometry:current.geometry}:{}),...(current.lookAssetId?{assetId:current.lookAssetId}:{})});
      return motionPreviewProject(project,statements,selectedId,operations,"character",object.slot,false,true);
    }catch{return null;}
  }, [project, statements, selectedId, sceneId,plan, object.target, object.slot, activeReactionPreview,current.motion,current.lookAssetId,current.geometry,previous,activeFragmentPreview,reactionReview,variantReview,frameEditing,stageShape?.frame,activeTrackTimeline?.clip,activeTrackTimeline?.phaseMotion,task,studioPreviewPhase,previewExternalLook]);
  const choices = (source === "builtin" ? BUILTIN_MOTION_PRESETS : source === "project" ? library : recents)
    .filter(item => motionPresetMatches(item, object.target, category, query));
  const modified = !motionEqual(current.motion, current.preset.motion);
  const oneShot = ["fade-in", "rise-in", "fade-out"].includes(current.motion.kind);
  const strengthRelevant = ["rise-in", "pulse", "breathe", "sway", "float", "shake", "nod", "text-ink", "text-rise"].includes(current.motion.kind);
  const conflict = existingCue?.kind === "direction" && existingCue.command === "show" ? inspectDirectiveArguments(existingCue.summary).parameters : null;
  const replacesMovement = conflict && (current.motion.kind !== "none" || !!current.motion.composition || !!current.lookAssetId || !!current.geometry) && ["duration", "transition", "curve", "control1X", "control2X"].some(key => conflict[key] !== undefined);

  useEffect(() => {
    const focus = document.activeElement;
    dialog.current?.showModal(); onDirtyChange(true);
    return () => { reading.current++; onDirtyChange(false); requestAnimationFrame(() => { if (focus instanceof HTMLElement && focus.isConnected) focus.focus(); }); };
  }, []);
  const cancelRead = () => { reading.current++; setImporting(false); };
  const edit = (patch: Partial<Draft>, dirty=true) => {
    cancelRead(); setFragmentPreview(null); setDrafts(values => ({ ...values, [object.id]: { ...current, ...patch, dirty } })); setNotice("");
  };
  const putPortraitInLine = (assetId: string, fadeMs?: number) => {
    const swap = !current.dirty && !existingCue
      ? BUILTIN_MOTION_PRESETS.find(row => row.target === "character" && row.motion.handoff === "keep")
      : undefined;
    const next = swap && fadeMs !== undefined ? { ...swap, motion: { ...swap.motion, portraitFade: fadeMs } } : swap;
    edit({ ...(next ? toDraft(next) : {}), lookAssetId: assetId, scope: "line" });
  };
  const draftFromBundle = ({ assetId, motion, fade }: Pick<CharacterBundlePlan, "assetId" | "motion" | "fade">): Draft => {
    const retained = assetId && !motion && !current.dirty && !existingCue && current.motion.kind === "none" && !current.motion.composition
      ? BUILTIN_MOTION_PRESETS.find(row => row.target === "character" && row.motion.handoff === "keep") : undefined;
    const replacement = motion ?? retained;
    const next = replacement ? toDraft(replacement) : current;
    return { ...current, ...next, dirty: true,
      lookAssetId: assetId ?? current.lookAssetId,
      scope: assetId && !current.dirty && !existingCue && (selected?.kind === "dialogue" || selected?.kind === "narration") ? "line" : current.scope,
      motion: fade === undefined ? next.motion : { ...next.motion, portraitFade: fade },
    };
  };
  const useLayeredExpression = (assetId: string, fadeMs?: number) => {
    putPortraitInLine(assetId, fadeMs);
    setNotice("表情已进入这句的草稿。看过舞台预览后，应用到当前剧情。");
    closePortraitRig();
  };
  const updateMotion = (patch: Partial<StoryMotion>) => edit({ motion: { ...current.motion, ...patch } });
  const switchObject = (id: string) => { cancelRead(); setFragmentPreview(null); setReactionPreview(null);setReactionReview(false);setVariantReview(false);setObjectId(id); if ((task === "actor" || task === "author") && objects.find(item => item.id === id)?.target !== "character") setTask("choose"); setCategory("all"); setQuery(""); setNotice(""); };
  const choose = (value: MotionPreset, destination = object) => {
    cancelRead();setFragmentPreview(null);setReactionPreview(null);setReactionReview(false);setVariantReview(false); setObjectId(destination.id); setDrafts(values => {const prior=values[destination.id] ?? (destination.id === object.id?current:undefined);return { ...values, [destination.id]: {...toDraft(value,true),scope:prior?.scope ?? (lineCharacterMotionReset(statements,selectedId,destination.slot)?"line":"hold"),lookAssetId:prior?.lookAssetId ?? "",...(prior?.geometry?{geometry:prior.geometry}:{})} };}); setNotice("");
  };
  const switchTask = (value: Task) => { setStageOwner("");setFragmentPreview(null);if(task==='author'&&value!=='author'){setReactionPreview(null);setReactionReview(false);}setTask(value); };
  const discardMix=()=>{for(const key of viewValues.current.keys())if(key.startsWith(`${object.id}/mix/`))viewValues.current.delete(key);setMixPending(values=>({...values,[object.id]:false}));setFragmentPreview(null);setChooseMode("library");setNotice("当前试配已放弃，效果草稿保留。");};
  const remember = (value: MotionPreset) => setRecents(rememberMotionPreset(project.manifest.projectId, value));
  const savePreset = (copy: boolean) => {
    if (!validPreset || libraryError || mixPending[object.id]) {if(mixPending[object.id])setNotice("请先采用组合试配，再保存为工程预设。");return;}
    try {
      const value = copy ? { ...preset, name: copyMotionPresetName(preset.name, library) } : preset;
      const values = [...library.filter(item => item.name !== value.name), value];
      const updated = writeMotionPresets(project, values); onProjectChange(updated);
      // Also support a synchronous owner while its canonical project refresh is pending.
      setLocalLibrary({ project, presets: values });
      const applied = selectedObjectMotion(statements, selectedId, object.target, object.slot);
      const appliedAsset = existingCue?.kind === "direction" ? inspectDirectiveArguments(existingCue.summary).parameters.asset : undefined;
      setDrafts(drafts => ({ ...drafts, [object.id]: {...toDraft(value, !applied || !motionEqual(applied, current.motion) || current.scope !== initialScope || !!current.lookAssetId && current.lookAssetId !== appliedAsset || !!current.geometry && JSON.stringify(current.geometry) !== JSON.stringify(appliedGeometry)),scope:current.scope,lookAssetId:current.lookAssetId,...(current.geometry?{geometry:current.geometry}:{})} })); remember(value);
      setNotice(`“${value.name}”已保存为工程预设，保存工程后可长期复用；当前剧情未因此改变。`);
    } catch (error) { setNotice((error as Error).message); }
  };
  const apply = () => {
    if (!validMotion || plan.error || activeFragmentPreview || mixPending[object.id]) return;
    try {
      onApply(motionApplication(statements, selectedId, { ...preset, name: preset.name || "当前效果" }, object.slot, createId, sceneId,{scope:current.scope,...(current.geometry?{geometry:current.geometry}:{}),...(current.lookAssetId?{assetId:current.lookAssetId}:{})}));
      setDrafts(values => ({ ...values, [object.id]: { ...current, dirty: false } }));
      setReactionPreview(null);
      remember({ ...preset, name: preset.name || "当前效果" });
      setNotice(`已应用到${object.label}。可切换对象继续编辑，或返回故事撤销本次修改。`);
    } catch (error) { setNotice((error as Error).message); }
  };
  const canCompare = current.dirty && validMotion && !plan.error && !importing && !activeFragmentPreview
    && !activeTrackTimeline?.reviewing && !mixPending[object.id];
  function compareCharacterMotion() {
    if (object.target !== 'character' || !canCompare) return;
    const original = motionPreviewProject(project, statements, selectedId, [], 'character', object.slot, true, true);
    const draft = motionPreviewProject(project, statements, selectedId, plan.operations, 'character', object.slot, true, true);
    if (!original || !draft) { setNotice('当前步骤暂时无法生成演出对照。'); return; }
    const originalMotion = selectedObjectMotion(statements, selectedId, 'character', object.slot)
      ?? effectiveCharacterMotion(statements, selectedId, object.slot);
    const summarize = (motion: StoryMotion | undefined, name: string, scope: CharacterMotionScope, assetId: string): CharacterMotionSummary => {
      const active = motion && (motion.kind !== 'none' || motion.composition || motion.phaseModes);
      const staged = motion?.composition || motion?.phaseModes;
      const asset = characterAssets.find(row => (row.assetId ?? row.id) === assetId);
      return {
        action: active ? name : '静止',
        duration: !active ? '—' : staged ? '按阶段计时' : `${motion.duration} ms`,
        repeat: !active ? '—' : staged ? '按阶段设置' : `${motion.repeat} 次`,
        scope: scope === 'line' ? '只在这句' : '保持到下次人物演出',
        portrait: String(asset?.displayName ?? (assetId || '未指定')),
      };
    };
    setComparison({
      original: { project: original, summary: summarize(originalMotion, initialDraft.preset.name, initialScope, stageAssetId) },
      draft: { project: draft, summary: summarize(current.motion, current.preset.name, current.scope, current.lookAssetId || stageAssetId) },
    });
  }
  const scrollKey=`${object.id}/${task}/${task === "tune"?phase:task === "reuse"?reuseTask:task === "actor"?actorTask:task === "choose"?chooseMode:""}`;
  useLayoutEffect(()=>{if(taskBody.current)taskBody.current.scrollTop=scrollPositions.current.get(scrollKey) ?? 0;},[scrollKey]);
  const previewReactionTransfer:ReactionDraftPreview=(motion,label)=>{if(!motion&&task==='author'){setFragmentPreview(null);return;}setStageOwner("");setReactionPreview(null);setFragmentPreview(motion?{objectId:object.id,motion,label:label ?? "反应片段候选",direct:true,...(task==='author'?{owner:`studio-candidate:${object.id}`}:{})}:null);setReactionReplay(v=>v+1);};
  const editingPreview=useMemo(()=>{
    if(!stageEditing)return null;
    try{const operations=motionApplication(statements,selectedId,{name:"舞台静态编辑",target:"character",motion:{kind:"none",duration:700,strength:1,easing:"linear",repeat:1}},object.slot,prefix=>`${prefix}_preview`,sceneId,{scope:"hold",geometry:placement,...(current.lookAssetId?{assetId:current.lookAssetId}:{})});return motionPreviewProject(project,statements,selectedId,operations,"character",object.slot);}catch{return null;}
  },[stageEditing,project,statements,selectedId,sceneId,object.slot,current.lookAssetId,placement]);
  return <ReactionFragmentLibraryProvider project={project} onProjectChange={onProjectChange}><MotionEditingViewContext.Provider value={viewContext}><><dialog ref={dialog} className={`entity-edit-dialog motion-preset-dialog motion-workspace${task==='author'?" motion-workspace--action-studio":""}${activeTrackTimeline?" motion-workspace--track-preview":""}${stageEditing || trackPoseShape || activePhasePoint?" motion-workspace--stage-edit":""}${poseEditing || trackPoseShape || activePhasePoint?" motion-workspace--pose-edit":""}`} data-motion-target={object.target} aria-label="剧情动效预设" onCancel={event => {
    if (pending || importing) { event.preventDefault(); setNotice("还有未应用的效果草稿，请应用后返回，或选择放弃草稿并关闭。"); } else onClose();
  }}>
    <header className="motion-workspace-heading"><span className="motion-workspace-icon"><StudioIcon name="sparkles" /></span><div><h2>{task==='author'?'人物动作工作台':'给故事加一点表现力'}</h2><p>{sceneName} · {lineLabel}</p></div>
      {object.target === 'character' ? <button ref={comparisonEntry} className="motion-compare-entry" type="button" aria-haspopup="dialog"
        disabled={!canCompare} title={!current.dirty ? '调整动作草稿后即可对照。' : undefined} onClick={compareCharacterMotion}>对照原演出</button>
        : <span className="motion-muted-badge">静音预览</span>}
    </header>{scopeNotice&&<p className="performance-advanced-notice" role="status">{scopeNotice}</p>}
    <div className="motion-workspace-body">
      {/* Authored data is validated by validMotion and motionApplication. Browser step validity
          must not reject legal imported/dragged precision or unrelated temporary selection fields. */}
      <form id="motion-authoring-form" className="motion-workspace-editor" noValidate onSubmit={event => { event.preventDefault(); apply(); }}>
        <div className="motion-object-bar">{task==='author'&&<button type="button" className="action-studio-back" onClick={()=>switchTask("choose")}><StudioIcon name="back"/>返回效果面板</button>}<label>正在编辑<select aria-label="动效对象" value={object.id} onChange={event => switchObject(event.target.value)}>{objects.map(item => <option key={item.id} value={item.id}>{item.label}{item.target === "character" ? ` · ${item.slot}` : ""}</option>)}</select></label><small>{existingCue ? "已有关联效果，可再次调整" : object.target === "text" ? "只影响这句，下一句恢复原设置" : "从这里作用于此人物，后续演出可替换"}</small></div>
        {object.target==='character'&&task!=='author'&&<button type="button" className="motion-action-entry" onClick={()=>switchTask("author")}><StudioIcon name="director"/><span><strong>动作工作台</strong><small>选段即编排 · 姿态、分维节奏与舞台编辑</small></span><StudioIcon name="arrow"/></button>}
        {(selected?.kind === "dialogue" || selected?.kind === "narration") && objects.filter(o=>o.target === "character").length>1 && <div className="arrangement-entry"><button type="button" disabled={pending} onClick={()=>{setStageOwner("");setArrangementOpen(true);}}>编排多人站位</button><button type="button" disabled={pending} onClick={()=>{setStageOwner("");setGroupPerformanceOpen(true);}}>编排多人演出</button>{pending && <small>先应用当前效果草稿，再进入多人编辑。</small>}</div>}
        <nav className="motion-task-nav" aria-label="效果编辑任务">{([
          ["choose", "选效果", "sparkles"], ["tune", "调参数", "settings"], ["actor", "立绘与范围", "characters"], ["reuse", "保存复用", "folder"]
        ] as const).filter(([id])=>id !== "actor" || object.target === "character").map(([id, label, icon]) => <button key={id} type="button" aria-pressed={task === id} onClick={() => switchTask(id)}><StudioIcon name={icon} />{label}</button>)}</nav>
        <div ref={taskBody} className="motion-task-body" onScroll={event=>scrollPositions.current.set(scrollKey,event.currentTarget.scrollTop)}>
          {task==='author'&&object.target==='character'&&<CharacterActionStudio key={object.id} motion={current.motion} previous={previous} onChange={motion=>edit({motion,duration:String(motion.duration),repeat:String(motion.repeat)},!motionEqual(motion,initialDraft.motion)||current.scope!==initialScope||!!current.lookAssetId&&current.lookAssetId!==stageAssetId||!!current.geometry&&JSON.stringify(current.geometry)!==JSON.stringify(appliedGeometry))} onCandidatePreview={previewReactionTransfer} onPreview={(index,phase)=>{setStageOwner('');setFragmentPreview(null);setStudioPreview(phase?{objectId:object.id,phase}:null);setReactionReview(true);setReactionPreview(index);setReactionReplay(v=>v+1);}} onFullSettings={phase=>{selectPhase(phase);switchTask('tune');}} onSave={()=>{setReuseTask('whole');switchTask('reuse');}} onFocusFrame={()=>{if(stageShape?.frame)setStageOwner(stageShape.owner);else studioFrameRequest.current=true;}}/>}
          {(task === "choose" || task === "actor" && object.target !== "character") && <>
            {object.target === "character" && <nav className="motion-clip-task-nav" aria-label="选择效果方式"><button type="button" aria-pressed={chooseMode === "library"} onClick={()=>{setFragmentPreview(null);setChooseMode("library");}}>效果库</button><button type="button" aria-pressed={chooseMode === "mix"} onClick={()=>{setStageOwner("");setFragmentPreview(null);setChooseMode("mix");}}>组合试配</button></nav>}
            {object.target === "character" && chooseMode === "mix"?<CharacterMotionMixer key={object.id} project={project} presets={library} current={preset} previous={previous} onPending={noteMixPending} onProjectChange={onProjectChange} onPreview={(motion,label)=>{setStageOwner("");setReactionPreview(null);setReactionReview(false);setFragmentPreview(motion?{objectId:object.id,motion,label:label ?? "组合试配",direct:true,variant:true}:null);setReactionReplay(v=>v+1);if(motion && window.innerWidth<=760)setPreviewRequest(v=>v+1);}} onAdopt={value=>{choose(value);setVariantReview(true);}}/>:<>
            <div className="motion-source-nav" role="group" aria-label="效果来源">{([["builtin", "内置"], ["project", "我的工程"], ["recent", "最近使用"]] as const).map(([id, label]) => <button type="button" key={id} aria-pressed={source === id} onClick={() => setSource(id)}>{label}</button>)}</div>
            <label className="motion-search"><StudioIcon name="search" /><input aria-label="搜索效果" placeholder="搜索名称或效果…" value={query} onChange={event => setQuery(event.target.value)} /></label>
            <div className="motion-category-nav" role="group" aria-label="效果分类">{MOTION_CATEGORIES.filter(item => object.target === "character" || ["all", "emphasis", "stop"].includes(item.id)).map(item => <button type="button" key={item.id} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.label}</button>)}</div>
            <div className="motion-effect-grid">{choices.map((item, index) => <button key={`${item.name}:${index}`} className={`motion-effect-card motion-kind-${item.motion.kind}`} type="button" aria-label={item.name} aria-pressed={current.preset.name === item.name && motionEqual(current.motion, item.motion)} onClick={() => choose(item)}>
              <span className="motion-effect-illustration" aria-hidden="true"><span className={item.target === "character" ? "motion-mini-actor" : "motion-mini-text"}>{item.target === "text" ? "明天见" : ""}</span><small>效果示意</small></span>
              <strong>{item.name}</strong><span>{item.motion.handoff === "phases"?"只修改标为替换的阶段，保留阶段沿用前序进度。":item.motion.composition?.reactionTail?.length?"连续人物反应，可调整先后、间隔与每段幅度。":item.motion.composition?.exit?"人物表现与退场组合，可调整离开方式和开始时间。":item.motion.handoff === "keep"?"更换表情时延续正在播放的表现。":item.motion.handoff === "reaction"?"保留持续表现，按这里的参数更新人物反应。":item.motion.composition ? "入场、持续表现与人物反应组合，可分别调参。" : item.motion.shape?"沿用当前节奏，可自定横移、纵移、转角和缩放。":MOTION_DETAILS[item.motion.kind].description}</span><small>{item.motion.handoff === "phases"?"分阶段接续":item.motion.handoff === "keep"?"保留播放进度":item.motion.handoff === "reaction"?"只更新反应":`${item.motion.composition?"组合演出 · ":""}${item.motion.kind === "none"?item.motion.composition?.reactionTail?.length?`${item.motion.composition.reactionTail.length+1}段连续反应`:item.motion.composition?.exit?"退场编排":"静止":`${item.motion.duration} ms${item.motion.loop?" · 持续循环":item.motion.repeat>1?` · ${item.motion.repeat} 次`:""}`}`}{item.motion.shape?" · 自定幅度":""}{item.motion.composition?.exit?" · 退场":""}{item.motion.portraitFade?` · 淡变${item.motion.portraitFade}ms`:""}</small>
            </button>)}</div>
            {choices.length === 0 && <div className="motion-empty"><StudioIcon name="search" /><p>{source === "project" && !library.some(item => item.target === object.target) ? "还没有这个对象的工程预设，调好效果后可到“保存复用”添加。" : source === "recent" && !recents.some(item => item.target === object.target) ? "应用或保存效果后，会在这里保留本浏览器的最近使用。" : "没有匹配的效果，试试其他名称或分类。"}</p><button type="button" onClick={() => { setQuery(""); setCategory("all"); setSource("builtin"); }}>查看内置效果</button></div>}
            </>}
            <button type="button" className="motion-next-task" onClick={() => switchTask("tune")}>调整这个效果的参数 <StudioIcon name="arrow" /></button>
          </>}
          {task === "tune" && <>
            <div className="motion-current-effect"><StudioIcon name="director" /><div><h3>{current.motion.handoff === "phases"?"按阶段局部修改":current.preset.name}</h3><p>{current.motion.handoff === "phases"?"各阶段独立保留、替换或取消；只展开当前阶段的参数。":current.motion.handoff === "keep"?"延续人物已有的表现，表情与淡变可在“立绘与范围”调整。":current.motion.handoff === "reaction"?"可调整本次反应与退场；原入场和持续表现延续播放进度。":current.motion.composition ? "按入场、持续、反应与退场分别调参，再查看完整时序。" : current.motion.shape?.envelope?"已自定动作节奏关键帧；可分别调整幅度和节奏，并在舞台暂停定位。": current.motion.shape?"到“方向与幅度”调整横移、纵移、转角和缩放；播放节奏沿用当前效果。":MOTION_DETAILS[current.motion.kind].description}</p></div>{modified && <small>参数已调整</small>}</div>
            {object.target === "character" && current.motion.handoff !== "phases" && <button type="button" className="motion-next-task" onClick={()=>{setReactionPreview(null);edit({motion:beginCharacterPhaseEditing(current.motion)});}}>按阶段局部修改</button>}
            {current.motion.handoff === "keep" ? <div className="motion-empty"><p>这次延续已有表现，不重播当前草稿。可在“立绘与范围”选择新表情和淡变。</p><button type="button" onClick={()=>switchTask("actor")}>调整表情与接续方式</button></div> : <>
            {object.target === "character" && current.motion.handoff === "phases"?<><CharacterPhaseEditor onCandidatePreview={previewReactionTransfer} motion={current.motion} previous={previous} phase={phase} onPhase={selectPhase} onChange={motion=>{if(reactionPreview!==null && reactionPreview>(motion.composition?.reactionTail?.length ?? 0))setReactionPreview(null);edit({motion});}} onReactionPreview={index=>{setStageOwner("");setFragmentPreview(null);setReactionReview(true);setReactionPreview(index);setReactionReplay(value=>value+1);if(window.innerWidth<=760)setPreviewRequest(value=>value+1);}} onFragments={()=>{setReuseTask("fragments");switchTask("reuse");}}/><button type="button" disabled={!modified} onClick={()=>edit({...toDraft(current.preset),name:current.name,scope:current.scope,lookAssetId:current.lookAssetId,...(current.geometry?{geometry:current.geometry}:{})})}>还原预设参数</button></>:<>
            {!current.motion.composition && object.target === "character" && !["none","fade-out"].includes(current.motion.kind) && <nav className="motion-clip-task-nav" aria-label="人物效果参数任务"><button type="button" aria-pressed={tuneDetail === "play"} onClick={()=>setTuneDetail("play")}>播放与节奏</button><button type="button" aria-pressed={tuneDetail === "shape"} onClick={()=>setTuneDetail("shape")}>方向与幅度</button>{STORY_REACTION_MOTIONS.includes(current.motion.kind) && <button type="button" aria-pressed={tuneDetail === "envelope"} onClick={()=>setTuneDetail("envelope")}>节奏关键帧</button>}</nav>}
            {!current.motion.composition && object.target === "character" && STORY_REACTION_MOTIONS.includes(current.motion.kind) && tuneDetail === "envelope" && <CharacterReactionEnvelopeEditor prefix="动效" clip={current.motion} onChange={clip=>edit({motion:{...current.motion,...clip}})}/>}
            {!current.motion.composition && object.target === "character" && !["none","fade-out"].includes(current.motion.kind) && tuneDetail === "shape" && <CharacterMotionShapeSettings prefix="动效" clip={current.motion} onChange={clip=>{const {shape:_shape,...base}=current.motion;edit({motion:{...base,...clip}});}}/>}
            {!current.motion.composition && (tuneDetail === "play" || tuneDetail === "envelope" && !STORY_REACTION_MOTIONS.includes(current.motion.kind) || object.target !== "character" || ["none","fade-out"].includes(current.motion.kind)) && (current.motion.kind !== "none" ? <fieldset><legend>这次效果怎么播放</legend>
              <label>时长（毫秒）<input aria-label="动效时长" type="number" min={100} max={5000} step={100} value={current.duration} onChange={event => edit({ duration: event.target.value, motion: { ...current.motion, duration: Number(event.target.value) } })} /></label>
              {strengthRelevant && !current.motion.shape && <label>强度<select aria-label="动效强度" value={current.motion.strength} onChange={event => updateMotion({ strength: Number(event.target.value) })}>{[.25,.5,.75,1,1.25,1.5,1.75,2].map(value => <option key={value} value={value}>{value} 倍</option>)}</select></label>}
              {current.motion.shape && <small>已使用自定方向与幅度，可切换任务修改具体数值。</small>}
              <label>缓动<select aria-label="动效缓动" disabled={!!current.motion.shape?.envelope || !!current.motion.shape?.tracks} value={current.motion.easing} onChange={event => updateMotion({ easing: event.target.value as StoryMotion["easing"] })}><option value="linear">匀速</option><option value="ease-in">由慢到快</option><option value="ease-out">由快到慢</option><option value="ease-in-out">轻柔起止</option></select></label>
              {object.target === "character" && STORY_LOOP_MOTIONS.includes(current.motion.kind) && <label className="motion-loop-check"><input type="checkbox" aria-label="人物持续循环" checked={current.motion.loop ?? false} onChange={event=>{const {loop:_loop,...rest}=current.motion;const repeat=Number.isInteger(rest.repeat) && rest.repeat>=1 && rest.repeat<=8?rest.repeat:1;edit({motion:{...rest,repeat,...(event.target.checked?{loop:true}:{})},repeat:String(repeat)});}}/>持续循环，直到替换或停止</label>}
              {!oneShot && !current.motion.loop && <label>重复次数<input aria-label="动效重复次数" type="number" min={1} max={8} value={current.repeat} onChange={event => edit({ repeat: event.target.value, motion: { ...current.motion, repeat: Number(event.target.value) } })} /></label>}
              <small>时长 100–5000 ms；{oneShot ? "入场和退场播放一次。" : current.motion.loop ? "持续循环；作用范围可在“立绘与范围”调整。" : "重复 1–8 次。"}播放时可继续阅读。</small>
              <button type="button" disabled={!modified} onClick={() => edit({ ...toDraft(current.preset), name: current.name,scope:current.scope,lookAssetId:current.lookAssetId,...(current.geometry?{geometry:current.geometry}:{}) })}>还原预设参数</button>
            </fieldset> : <p>此操作停止当前对象的动效，无需设置时长。</p>)}
            {object.target === "character" && <CharacterMotionComposition key={object.id} onCandidatePreview={previewReactionTransfer} motion={current.motion} onReactionPreview={index=>{setReactionPreview(index);setReactionReplay(value=>value+1);if(window.innerWidth<=760)setPreviewRequest(value=>value+1);}} onChange={motion => {if(reactionPreview !== null && (!motion.composition?.reactionTail?.length || reactionPreview>motion.composition.reactionTail.length))setReactionPreview(null);edit({ motion, duration: Number.isFinite(motion.duration) ? String(motion.duration) : "", repeat: Number.isFinite(motion.repeat) ? String(motion.repeat) : "" });}} />}
            {current.motion.composition && <button type="button" disabled={!modified} onClick={() => edit({ ...toDraft(current.preset), name: current.name, scope: current.scope, lookAssetId: current.lookAssetId, ...(current.geometry?{geometry:current.geometry}:{}) })}>还原预设参数</button>}
            </>}
            </>}
            <button type="button" className="motion-next-task" onClick={() => switchTask("reuse")}>把调好的效果存下来 <StudioIcon name="arrow" /></button>
          </>}
          {object.target === "character" && <section className="motion-actor-settings" hidden={task !== "actor"} aria-label="人物立绘与范围">
            <nav className="motion-actor-task-nav" aria-label="人物表情编辑任务">{([["portrait","选表情"],["placement","站位与大小"],["handoff","接续与过渡"],["scope","作用范围"]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={actorTask === id} onClick={()=>{setActorTasks(values=>({...values,[object.id]:id}));taskBody.current?.scrollTo?.({top:0});}}>{label}</button>)}</nav>
            <div className="motion-actor-section" hidden={actorTask !== "portrait"}>
            <h3>✦ 为这次演出选择立绘与表情</h3>
            {onSaveLayeredPortrait && onImportPortraitLayer && <button ref={portraitRigEntry} className="motion-rig-entry" type="button" aria-haspopup="dialog" onClick={() => setPortraitRigOpen(true)}><StudioIcon name="characters"/>编辑分层立绘</button>}
            {onSaveExternalPortrait && reader && <button ref={externalPortraitEntry} className="motion-rig-entry" type="button" aria-haspopup="dialog" onClick={() => setExternalPortraitOpen(true)}><StudioIcon name="sparkles"/>外部动态立绘</button>}
            {onImportCharacterBundle && reader && <button ref={characterBundleEntry} className="motion-rig-entry" type="button" aria-haspopup="dialog" onClick={() => setCharacterBundleOpen(true)}><StudioIcon name="folder"/>角色包</button>}
            <CharacterPortraitPicker key={object.id} project={project} reader={reader} assetIndex={assetIndex} currentAssetId={stageAssetId} value={current.lookAssetId} onChange={lookAssetId => edit({lookAssetId})} onProjectChange={onProjectChange} createId={createId} />
            <p>更换表情保留站位、大小、旋转和锚点；选择这次如何接续人物表现。</p>
            </div>
            <div className="motion-actor-section" hidden={actorTask !== "placement"}><CharacterPlacementSettings key={object.id} project={project} value={placement} original={originalPlacements.current.get(object.id)!} mode={placementMode} onMode={mode=>setPlacementModes(values=>({...values,[object.id]:mode}))} keepPicture={keepPicture} onKeepPicture={setKeepPicture} onChange={geometry=>edit({geometry})} onProjectChange={onProjectChange}/></div>
            <div className="motion-actor-section" hidden={actorTask !== "handoff"}>
            <CharacterHandoffSettings motion={current.motion} onChange={motion=>edit({motion,duration:String(motion.duration),repeat:String(motion.repeat)})}/>
            </div>
            <div className="motion-actor-section" hidden={actorTask !== "scope"}>
            <label>人物效果作用范围<select aria-label="人物效果作用范围" value={current.scope} disabled={selected?.kind !== "dialogue" && selected?.kind !== "narration"} onChange={event=>edit({scope:event.target.value as CharacterMotionScope})}><option value="hold">保持，直到人物再次演出</option><option value="line">只在这句，句后恢复之前人物</option></select></label>
            <p>{current.scope === "line"?"这句结束后恢复原立绘、站位和动效配置。可在预览中继续下一句确认；恢复的动效重新开始播放。":"后续普通台词沿用当前人物配置；下一次人物演出、更换、停止或退场会接替。循环不会阻止继续阅读。"}</p>
            {selected?.kind === "direction" && <small>当前编辑的是独立人物步骤。若要只作用于一句，请从那句台词的人物效果入口进入。</small>}
            <button type="button" onClick={()=>{choose(BUILTIN_MOTION_PRESETS.find(row=>row.target === "character" && row.motion.kind === "none")!);setTask("tune");}}>保持立绘并停止动效</button>
            </div>
            <small>保存为工程动效预设只保存播放参数；立绘、站位和作用范围由每次使用的剧情决定；站位可在“站位与大小”单独保存方案。</small>
          </section>}
          {task === "reuse" && <>
            {object.target === "character" && <nav className="motion-reuse-task-nav" aria-label="效果复用任务"><button type="button" aria-pressed={reuseTask === "whole"} onClick={()=>{setFragmentPreview(null);setReuseTask("whole");}}>整套效果</button><button type="button" aria-pressed={reuseTask === "fragments"} onClick={()=>setReuseTask("fragments")}>动作片段{Object.keys(fragmentDrafts[object.id] ?? {}).length?` · ${Object.keys(fragmentDrafts[object.id]!).length}项待保存`:""}</button></nav>}
            {object.target === "character" && reuseTask === "fragments"?<MotionViewScope name="library"><CharacterMotionFragmentLibrary key={object.id} project={project} motion={current.motion} previous={previous} phase={phase} onPhase={selectPhase} onProjectChange={onProjectChange} drafts={fragmentDrafts[object.id] ?? {}} onDraftsChange={drafts=>setFragmentDrafts(values=>({...values,[object.id]:drafts}))} onPreviewMotion={(motion,label)=>{setReactionPreview(null);setFragmentPreview({objectId:object.id,motion,label});setReactionReplay(value=>value+1);if(window.innerWidth<=760)setPreviewRequest(value=>value+1);}} onDraft={motion=>{setReactionPreview(null);edit({motion});}} onPreview={()=>{setFragmentPreview(null);setReactionPreview(null);setReactionReplay(value=>value+1);if(window.innerWidth<=760)setPreviewRequest(value=>value+1);}}/></MotionViewScope>:<>
            <h3>把自己的效果留在工程里</h3><p>保存参数后，可在其他台词或场景选用；人物与站位由使用时的对象决定。</p>
            <label>预设名称<input aria-label="动效预设名称" maxLength={60} value={current.name} onChange={event => edit({ name: event.target.value })} /></label>
            <div className="motion-save-actions">{library.some(item => item.name === preset.name) ? <><p>已有同名预设。覆盖会更新预设库，已应用的剧情效果保留。</p><button type="button" disabled={!validPreset || !!libraryError} onClick={() => savePreset(true)}>另存副本</button><button type="button" disabled={!validPreset || !!libraryError} onClick={() => savePreset(false)}>覆盖同名工程预设</button></> : <button type="button" disabled={!validPreset || !!libraryError} onClick={() => savePreset(false)}>保存为工程预设</button>}</div>
            {(!validPreset && validMotion) && <p role="alert">请填写 1–60 字的预设名称。</p>}
            <details className="motion-transfer"><summary>带到其他工程：导入／导出配置</summary><p>配置包含效果参数，使用时选择新工程的人物或文字。</p>
              <button type="button" disabled={!validPreset} onClick={() => { const url = URL.createObjectURL(new Blob([exportMotionPreset(preset)], { type: "application/json" })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "story-effect.worldmotion.json"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 0); }}>导出动效配置</button>
              <label>导入动效配置<input aria-label="导入动效配置" type="file" accept=".json,.worldmotion.json,application/json" onChange={event => {
                const file = event.target.files?.[0]; event.target.value = ""; cancelRead(); if (!file) return;
                if (file.size > 65536) { setNotice("动效配置最大 64 KB。"); return; }
                const token = ++reading.current; setImporting(true); setNotice("");
                void file.text().then(text => {
                  if (token !== reading.current) return;
                  const imported = importMotionPreset(text), destination = objects.find(item => item.id === object.id && item.target === imported.target) ?? objects.find(item => item.target === imported.target);
                  if (!destination) throw Error("当前步骤没有配置对应的对象，请先选择一句台词或让人物出场。");
                  choose(imported, destination); setNotice("配置已载入草稿，可调参预览，再应用或保存为工程预设。");
                }).catch(error => { if (token === reading.current) setNotice((error as Error).message); }).finally(() => { if (token === reading.current) setImporting(false); });
              }} /></label>
              {importing && <button type="button" onClick={() => { cancelRead(); setNotice("已停止读取，原草稿保留。"); }}>停止读取配置</button>}
            </details>
            </>}
          </>}
        </div>
      </form>
      <div className="motion-workspace-preview"><div className="motion-application-summary"><strong>{current.motion.handoff === "phases"?"按阶段局部修改":current.preset.name}{modified ? " · 已调整" : ""}</strong><span>{existingCue ? "更新关联的效果步骤" : object.target === "text" ? "在这句前加入效果，句后恢复" : "在这句前加入人物效果"} · {object.label}</span>{object.target === "character" && <small>{current.motion.handoff !== "phases" && current.motion.loop?"持续循环 · ":""}{current.scope === "line"?"只在这句，句后恢复":"保持到后续人物演出"}{current.lookAssetId?` · 更换为${String(characterAssets.find(asset=>(asset.assetId ?? asset.id) === current.lookAssetId)?.displayName ?? current.lookAssetId)}`:""}</small>}{current.motion.phaseModes && <div className="character-phase-summary">{(["entrance","idle","reaction","exit"] as const).map(p=><span key={p}>{CHARACTER_PHASE_LABELS[p]}：{CHARACTER_PHASE_MODE_LABELS[current.motion.phaseModes![p]]}</span>)}</div>}{replacesMovement && <p role="note">这一步已有移动／转场。本次编辑会替换其移动／转场动画，使用当前设置的最终站位；可返回故事撤销。</p>}</div>
        {studioPreviewPhase&&!activeFragmentPreview&&!activeTrackTimeline?.phaseMotion&&<div className="reaction-isolated-notice" role="status"><span>{CHARACTER_PHASE_LABELS[studioPreviewPhase]}独立试看 · 略过等待，持续表现只播放一轮。</span><button type="button" onClick={()=>{setStageOwner("");setStudioPreview(null);setReactionReplay(v=>v+1);}}>返回完整编排预览</button></div>}
        {activeTrackTimeline?.phaseMotion&&<div className="reaction-isolated-notice" role="status"><span>时间与停留候选 · 单周期静音定位，采用后进入效果草稿。切换工具返回阶段预览。</span></div>}{activeFragmentPreview?<div className="reaction-isolated-notice" role="status"><span>{activeFragmentPreview.label} · {activeFragmentPreview.variant?"静音对照，尚未采用到效果草稿。":"独立静音试看，当前剧情草稿保持。"}</span><button type="button" onClick={()=>{activeFragmentPreview.onEnd?.();activeTrackPose?.onEnd?.();setFragmentPreview(null);setTrackPose(null);setReactionReplay(value=>value+1);}}>返回剧情草稿预览</button></div>:activeReactionPreview !== null && <div className="reaction-isolated-notice" role="status"><span>单项预览：第{activeReactionPreview+1}段反应，略过入场、退场和段前等待；应用与保存仍使用完整编排。</span><button type="button" onClick={()=>{setStageOwner("");setReactionPreview(null);setReactionReplay(value=>value+1);}}>返回完整编排预览</button></div>}

        {!arrangementOpen && !groupPerformanceOpen && !externalPortraitOpen && !characterBundleOpen && !comparison && <PlayerSkinPreview characterPlayback={activePhasePoint?{key:`phase-point:${activePhasePoint.owner}:${activePhasePoint.time}`,label:activePhasePoint.label,seek:activePhasePoint.time}:activeTrackPose?{key:`pose:${activeTrackPose.owner}`,label:activeTrackPose.label,seek:activeTrackPose.at*activeTrackPose.clip.duration/100}:activeTrackTimeline && (!activeFragmentPreview || activeFragmentPreview.owner)?{key:`track:${activeTrackTimeline.owner}:${activeTrackTimeline.request}`,label:activeTrackTimeline.label,seek:activeTrackTimeline.time,onStatus:activeFragmentPreview?undefined:activeTrackTimeline.onPlayback}:frameEditing && stageShape?.frame?{key:`frame:${stageShape.owner}:${stageShape.axis ?? "pose"}:${stageShape.frame.index}`,label:stageShape.label,seek:stageShape.frame.time,landmarks:characterReactionLandmarks(stageShape.frame.clip)}:task==='author'&&activeFragmentPreview?{key:`studio-candidate:${object.id}:${reactionReplay}`,label:activeFragmentPreview.label}:studioPreviewPhase&&(!stageEditing||poseEditing)?{key:`studio-phase:${object.id}:${studioPreviewPhase}`,label:`${CHARACTER_PHASE_LABELS[studioPreviewPhase]} · 单次独立试看`}:reactionReview && object.target==="character" && (!stageEditing || poseEditing) && !activeFragmentPreview?{key:`${object.id}:${activeReactionPreview ?? "all"}`,landmarks:characterReactionLandmarks(activeReactionPreview===null?undefined:storyMotionReactionSteps(playbackMotion)[activeReactionPreview]?.clip),label:activeReactionPreview===null?"完整人物编排":`第${activeReactionPreview+1}段反应`}:undefined} storyPathTools={activeStage && <div className="character-stage-path-tools"><button type="button" aria-pressed={stageEditing} onClick={()=>{setFragmentPreview(null);if(!reactionReview || stagePlacement)setReactionPreview(null);setStageOwner(stageEditing?"":activeStage.owner);}}>{stagePlacement?(stageEditing?"结束人物站位编辑":"在舞台上摆放人物"):stagePath?(stageEditing?"结束舞台路径编辑":"在舞台上编辑路径"):stagePivot?(stageEditing?"结束动作中心编辑":"在舞台上编辑动作中心"):(stageEditing?"结束动作幅度编辑":"在舞台上编辑动作幅度")}</button><small>{stageEditing?`${activeStage.label} · 拖动松开写入草稿`:`${activeStage.label} · 可在画面中直接调整`}</small></div>} phasePoint={activePhasePoint?{binding:activePhasePoint,slot:object.slot}:undefined} stageShape={trackPoseShape?{binding:trackPoseShape,slot:object.slot}:stageEditing && stageShape?{binding:stageShape,slot:object.slot}:undefined} stagePlacement={stageEditing && stagePlacement?{binding:stagePlacement,slot:object.slot}:undefined} stagePivot={stageEditing && stagePivot?{binding:stagePivot,slot:object.slot}:undefined} stagePath={stageEditing && stagePath?{binding:stagePath,slot:object.slot}:undefined} project={project} reader={reader} surface="reading" setSurface={() => {}} storyPreview={stageEditing && !poseEditing?editingPreview:preview} storyPreviewLabel={trackPoseShape?`${trackPoseShape.label} · 舞台候选，采用后写入`:poseEditing?`${activeStage!.label} · 暂停姿态编辑`:stageEditing?`${activeStage!.label} · 静态参考，结束编辑恢复演出`:activeFragmentPreview?.label ?? activeTrackTimeline?.label ?? (studioPreviewPhase?`${CHARACTER_PHASE_LABELS[studioPreviewPhase]} · 独立静音试看`:null) ?? (activeReactionPreview !== null?`单项试看 · 第${activeReactionPreview+1}段反应；应用与保存为完整编排`:"完整动效草稿")} storyReplay={reactionReplay} fitHeight openRequest={previewRequest} />}
      </div>
    </div>
    <footer className="motion-workspace-footer"><div>{fragmentPending>0 && <p role="note">{fragmentPending}个动作片段有未保存修改，本窗口内切换任务可继续编辑。</p>}{mixPending[object.id] && <p role="note">组合试配尚未采用，请在“选效果 → 组合试配”采用或重新搭配。<button type="button" onClick={discardMix}>放弃当前试配</button></p>}{(!validMotion || plan.error) && <p role="alert">{!validMotion ? motionError : plan.error}</p>}{libraryError && <p role="alert">{libraryError}</p>}{notice && <p role="status">{notice}</p>}</div><div className="motion-footer-actions"><button type="button" onClick={onClose}>{pending || importing ? (scopeNotice?"放弃本次修改并返回整段":"放弃草稿并关闭") : (scopeNotice?"返回整段编排":"返回故事")}</button><button className="motion-mobile-preview" type="button" onClick={() => setPreviewRequest(value => value + 1)}>预览效果</button><button type="submit" form="motion-authoring-form" disabled={!validMotion || !!plan.error || importing || !!activeFragmentPreview || !!activeTrackTimeline?.reviewing || !!mixPending[object.id]}>{scopeNotice?"采用到本段草稿":"应用到当前剧情"}</button></div></footer>
  </dialog>
    {comparison && <CharacterMotionComparison {...comparison} reader={reader} location={`${object.label} · ${sceneName}`} onClose={() => {
      setComparison(undefined);
      requestAnimationFrame(() => comparisonEntry.current?.focus({ preventScroll: true }));
    }}/>}
    {portraitRigOpen && onSaveLayeredPortrait && onImportPortraitLayer && <LayeredPortraitDialog project={project} reader={reader}
      initialAssetId={current.lookAssetId || stageAssetId} sceneId={sceneId}
      location={`${object.label} · ${project.scenes.find(scene => scene.id === sceneId)?.title ?? "当前场景"}`}
      lineAvailable={selected?.kind === "dialogue" || selected?.kind === "narration"}
      line={selected?.kind === "dialogue" ? { textId: selected.textId, speakerId: selected.speakerId, text: selected.text } : undefined}
      onImport={onImportPortraitLayer} onClose={closePortraitRig} onUse={useLayeredExpression} onSave={async (value, useLine) => {
        const assetId = await onSaveLayeredPortrait(value);
        if (useLine) useLayeredExpression(assetId, value.portrait.performance?.fadeMs);
        else {
          setNotice(value.inScene ? "表情已保存并设为本幕外观。" : value.asDefault ? "表情已保存并设为身体底图默认外观。" : "表情已保存，可在表情库取用。");
          closePortraitRig();
        }
      }}/>}
    {externalPortraitOpen && onSaveExternalPortrait && reader && <ExternalPortraitDialog project={project} reader={reader}
      activeAssetId={current.lookAssetId || stageAssetId} sceneId={sceneId} location={`${object.label} · ${sceneName}`}
      line={selected?.kind === "dialogue" || selected?.kind === "narration" ? selected.text : undefined} onClose={closeExternalPortrait}
      onSave={async value => {
        const id = await onSaveExternalPortrait(value);
        if (value.scope === "line") {
          putPortraitInLine(id);
          setStageOwner(""); setStudioPreview(null); setReactionPreview(null); setReactionReview(false);
          if (window.innerWidth <= 760) setPreviewRequest(current => current + 1);
        }
        setNotice(value.scope === "line" ? "动态立绘已进入本句草稿。确认舞台画面后，应用到当前剧情。"
          : value.scope === "scene" ? "动态立绘已用于本幕的相同底图。"
          : value.scope === "default" ? "动态立绘已设为相同底图的默认外观。" : "动态立绘已保存，可在立绘列表中取用。");
        closeExternalPortrait();
      }}/>}
    {characterBundleOpen && onImportCharacterBundle && reader && <CharacterBundleDialog project={project} reader={reader}
      appearance={current.lookAssetId || layeredPortraitDefaults(layeredPortraitBindings(project), sceneId).get(stageAssetId) || stageAssetId}
      motion={validMotion && (current.motion.kind !== "none" || current.motion.composition || current.motion.phaseModes)
        ? { ...preset, name: validPreset ? preset.name : "舞台动作" } : undefined}
      speaker={selected?.kind === "dialogue" ? selected.speakerId : undefined} location={`${object.label} · ${sceneName}`}
      createId={createId} onClose={closeCharacterBundle} onCommit={onImportCharacterBundle}
      makePreview={(candidate, take) => {
        if (!take && !current.dirty) return motionPreviewProject(candidate, statements, selectedId, [], "character", object.slot, true);
        const draft = take ? draftFromBundle(take) : current;
        const operations = motionApplication(statements, selectedId, { name: "角色包试看", target: "character", motion: draft.motion }, object.slot,
          prefix => `${prefix}_bundle_preview`, sceneId, { scope: draft.scope, ...(draft.geometry ? { geometry: draft.geometry } : {}),
            ...(draft.lookAssetId ? { assetId: draft.lookAssetId } : {}) });
        return motionPreviewProject(candidate, statements, selectedId, operations, "character", object.slot, true);
      }}
      onAdopt={take => {
        const draft = draftFromBundle(take);
        edit(draft); setStageOwner(""); setStudioPreview(null); setReactionPreview(null); setReactionReview(false); setVariantReview(true);
        setNotice("选中的内容已进入当前草稿。确认后应用到剧情。");
        closeCharacterBundle();
      }}/>}
  {arrangementOpen && <CharacterArrangementDialog project={project} statements={statements} selectedId={selectedId} sceneId={sceneId} reader={reader} createId={createId} onProjectChange={onProjectChange} onClose={()=>setArrangementOpen(false)} onApply={ops=>{onApply(ops);setDrafts({});originalPlacements.current.clear();setNotice("多人站位已应用，人物表情与原有动作保留。");}}/>}{groupPerformanceOpen && <CharacterGroupPerformanceDialog project={project} statements={statements} selectedId={selectedId} sceneId={sceneId} initialSlot={object.slot} sourceMotion={object.target === "character"?current.motion:{kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1}} reader={reader} createId={createId} onProjectChange={onProjectChange} onClose={()=>setGroupPerformanceOpen(false)} onApply={(ops,edit)=>{onApply(ops,edit);setDrafts({});originalPlacements.current.clear();setNotice("多人演出已应用，站位与未选阶段保留。");}}/>}</></MotionEditingViewContext.Provider></ReactionFragmentLibraryProvider>;
}
