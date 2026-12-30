import type { CanonicalProject, JsonValue } from '@world-studio/project-domain';
import { readSceneVoiceMarkers, readStageParticleBursts, stageParticleBurstsText, stageParticleBurstTextureIds } from '@world-studio/story-core';
import { SAFE_STAGE_SLOT, SCENE_CAMERA_MAX_TIME } from '@world-studio/story-language';
import { performanceTime, performanceEnd, validatePerformance, type PerformanceCue, type PerformancePreset } from './performance-arrangement';
import {
  sceneTimelineLane, sceneTimelineTiming, reviseSceneTimeline, SCENE_TIMELINE_MAX_CLIPS, SCENE_TIMELINE_MAX_TIME,
  type SceneTimelineBlock, type SceneTimelineDraft, type SceneTimelineLane,
} from './scene-timeline-arrangement';
import type { SceneVoiceClip } from './scene-voice-edit';
import { previewStepDelayMs } from './preview-transport';

export type FragmentTrack = SceneTimelineLane|'voice';
export const FRAGMENT_TRACKS: Readonly<Record<FragmentTrack,string>> = {
  background:'背景',show:'人物',camera:'镜头',audio:'声音',stage:'舞台与文字',voice:'跨句配音',
};
const assetFields = ['asset','transitionAsset','effectTextureAssetId'] as const;
const key = 'sceneTimelineFragments';
type Anchor = { readonly id:string; readonly text:string; readonly span:number; readonly cues:readonly PerformanceCue[] };
export interface FragmentAsset { readonly id:string; readonly name:string; readonly kind:string }
export interface ScenePerformanceFragment {
  readonly version:1;
  readonly name:string;
  readonly source:string;
  readonly anchors:readonly Anchor[];
  readonly fixed:readonly PerformanceCue[];
  readonly voices:readonly SceneVoiceClip[];
  readonly assets:readonly FragmentAsset[];
}
export interface FragmentTimeline {
  readonly timing:SceneTimelineDraft;
  readonly cameras:readonly PerformanceCue[];
  readonly voices:readonly SceneVoiceClip[];
}
type Estimates = ReadonlyMap<string,{start:number;line:number}>;
const record = (value:unknown): value is Record<string,unknown> => !!value&&typeof value==='object'&&!Array.isArray(value);
const bounded = (value:unknown,max:number):value is number => typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max;
const title = (value:unknown,max:number):value is string => typeof value==='string'&&value.length<=max;

export function fragmentAssets(project:CanonicalProject):readonly FragmentAsset[] {
  return project.assets.assets.flatMap(row=>{
    const id=row.assetId??row.id;
    return typeof id==='string'&&typeof row.kind==='string'?[{id,kind:row.kind,name:String(row.displayName??id)}]:[];
  });
}

function checkFragment(value:unknown): asserts value is ScenePerformanceFragment {
  const invalid=()=>Error('演出片段库中的片段格式无效。');
  if(!record(value)||value.version!==1||!title(value.name,60)||!value.name.trim()||!title(value.source,256)
    ||!Array.isArray(value.anchors)||!value.anchors.length||!Array.isArray(value.fixed)||!Array.isArray(value.voices)||!Array.isArray(value.assets))throw invalid();
  const anchors=new Set<string>();
  for(const anchor of value.anchors){
    if(!record(anchor)||!title(anchor.id,128)||!anchor.id||anchors.has(anchor.id)||!title(anchor.text,160)||!bounded(anchor.span,SCENE_TIMELINE_MAX_TIME)||!Array.isArray(anchor.cues))throw invalid();
    validatePerformance({cues:anchor.cues,hold:0,waitForEnd:false,restoreText:false});
    if(anchor.cues.some(cue=>cue.at>Number(anchor.span)))throw invalid();
    anchors.add(anchor.id);
  }
  for(const cue of value.fixed){
    if(!record(cue)||cue.command!=='camera'||!bounded(cue.at,SCENE_CAMERA_MAX_TIME))throw invalid();
    validatePerformance({cues:[{...cue,at:0} as unknown as PerformanceCue],hold:0,waitForEnd:false,restoreText:false});
  }
  for(const voice of value.voices){
    if(!record(voice)||typeof voice.from!=='string'||typeof voice.through!=='string'||voice.from===voice.through
      ||!anchors.has(voice.from)||!anchors.has(voice.through)||!title(voice.asset,128)||!bounded(voice.volume,100)||!title(voice.id,128)
      ||!Array.isArray(voice.markers)||!readSceneVoiceMarkers(encodeURIComponent(JSON.stringify(voice.markers)))
      ||voice.markers.some(marker=>!anchors.has(marker.line)))throw invalid();
  }
  if(value.assets.some(asset=>!record(asset)||!title(asset.id,128)||!title(asset.name,256)||!title(asset.kind,40)))throw invalid();
}

export function readSceneFragments(project:CanonicalProject):readonly ScenePerformanceFragment[] {
  const rows=project.ui.preservedFields?.[key]??[];
  if(!Array.isArray(rows))throw Error('演出片段库格式无效。');
  const names=new Set<string>();
  return rows.map(row=>{
    checkFragment(row);
    if(names.has(row.name))throw Error('演出片段名称重复。');
    names.add(row.name);
    return row;
  });
}

export function writeSceneFragments(project:CanonicalProject,rows:readonly ScenePerformanceFragment[]):CanonicalProject {
  const next={...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,[key]:structuredClone(rows) as unknown as JsonValue}}};
  readSceneFragments(next);
  return next;
}

export function captureSceneFragment(project:CanonicalProject,source:string,name:string,blocks:readonly SceneTimelineBlock[],timeline:FragmentTimeline,estimates:Estimates,tracks:ReadonlySet<FragmentTrack>):ScenePerformanceFragment {
  const anchors=blocks.map(block=>{
    const timing=sceneTimelineTiming(block,timeline.timing);
    return {id:block.line.id,text:block.line.text.slice(0,160),span:timing.span,
      cues:timing.clips.filter(cue=>tracks.has(sceneTimelineLane(cue)))};
  });
  if(!anchors.length)throw Error('请先选择一段台词。');
  const start=estimates.get(anchors[0]!.id)?.start??0;
  const end=(estimates.get(anchors.at(-1)!.id)?.line??start)+previewStepDelayMs(blocks.at(-1)!.line,'normal');
  const ids=new Set(anchors.map(anchor=>anchor.id));
  const fixed=tracks.has('camera')?timeline.cameras.filter(cue=>cue.at>=start&&cue.at<=end).map(cue=>({...cue,at:cue.at-start})):[];
  const voices=tracks.has('voice')?timeline.voices.filter(voice=>ids.has(voice.from)&&ids.has(voice.through)):[];
  return attachAssets(project,{version:1,name:name.trim(),source,anchors,fixed,voices,assets:[]});
}

export function sceneFragmentFromPreset(project:CanonicalProject,preset:PerformancePreset):ScenePerformanceFragment {
  return attachAssets(project,{version:1,name:preset.name,source:'整段演出方案',fixed:[],voices:[],assets:[],
    anchors:[{id:'single',text:'整段演出',span:performanceEnd(preset.arrangement),cues:preset.arrangement.cues}]});
}

function attachAssets(project:CanonicalProject,fragment:ScenePerformanceFragment):ScenePerformanceFragment {
  const {assetIds}=fragmentSelection(fragment,new Set(Object.keys(FRAGMENT_TRACKS) as FragmentTrack[]));
  const known=new Map(fragmentAssets(project).map(asset=>[asset.id,asset]));
  return {...fragment,assets:assetIds.map(id=>known.get(id)??{id,name:id,kind:''})};
}

function actorSlot(cue:PerformanceCue):string|undefined {
  return cue.command==='show'?(cue.parameters.slot??cue.parameters.character??cue.parameters.asset):undefined;
}

export function fragmentSelection(fragment:ScenePerformanceFragment,tracks:ReadonlySet<FragmentTrack>) {
  const anchors=fragment.anchors.map(anchor=>({...anchor,cues:anchor.cues.filter(cue=>tracks.has(sceneTimelineLane(cue)))}));
  const fixed=tracks.has('camera')?fragment.fixed:[];
  const voices=tracks.has('voice')?fragment.voices:[];
  const used=new Set(anchors.filter(anchor=>anchor.cues.length).map(anchor=>anchor.id));
  for(const voice of voices){
    used.add(voice.from);used.add(voice.through);
    for(const marker of voice.markers)used.add(marker.line);
  }
  if(fixed.length&&anchors[0])used.add(anchors[0].id);
  const cues=anchors.flatMap(anchor=>anchor.cues);
  const assetIds=[...new Set([
    ...cues.flatMap(({parameters})=>[...assetFields.map(field=>parameters[field]),...stageParticleBurstTextureIds(parameters.effectParticleBursts)]),
    ...voices.flatMap(voice=>[voice.asset,...voice.markers.map(marker=>marker.sound)]),
  ].filter((id):id is string=>!!id))];
  const slots=[...new Set(cues.map(actorSlot).filter((slot):slot is string=>!!slot))];
  return {anchors:anchors.filter(anchor=>used.has(anchor.id)),fixed,voices,assetIds,slots,count:cues.length+fixed.length+voices.length};
}

export interface FragmentMapping {
  readonly lines:Readonly<Record<string,string>>;
  readonly assets:Readonly<Record<string,string>>;
  readonly slots:Readonly<Record<string,string>>;
  readonly phrases:Readonly<Record<string,string>>;
  readonly shift:number;
  readonly replace?:boolean;
  readonly durations?:Readonly<Record<string,string>>;
}

export function fragmentMappedValue(values:Readonly<Record<string,string>>,id:string):string|undefined {
  return Object.hasOwn(values,id)?values[id]:undefined;
}

// Overrides are local to a take. A single cue can have both travel and pose timing.
export function fragmentDurations(anchor:string|null,cue:PerformanceCue) {
  const fields = cue.command==='show' ? ['motionDuration','duration']
    : cue.command==='camera' && cue.parameters.action!=='effect' ? ['duration'] : [];
  return fields.filter(field=>cue.parameters[field]!==undefined).map(field=>({
    key:JSON.stringify([anchor,cue.id,field]), field, original:performanceTime(cue.parameters[field]),
    label:cue.command==='camera'?'镜头':field==='motionDuration'?'人物动作':'人物移动',
  }));
}

function timedParameters(anchor:string|null,cue:PerformanceCue,mapping:FragmentMapping) {
  const parameters={...cue.parameters};
  for (const {key,field} of fragmentDurations(anchor,cue)) {
    const value=mapping.durations?.[key]?.trim();
    if(!value)continue;
    if(!/^\d+$/.test(value)||Number(value)<1||Number(value)>SCENE_TIMELINE_MAX_TIME)
      throw Error('本次时长请填 1 至 120000 的整数毫秒，或留空保留原值。');
    parameters[field]=value+'ms';
  }
  return parameters;
}

// Compare after slot mapping. Absolute camera tracks, effects and audio are independent.
export function fragmentConflicts(existing:readonly PerformanceCue[],incoming:readonly PerformanceCue[],slots:FragmentMapping['slots']) {
  const targets=new Set(incoming.map(actorSlot).filter((slot):slot is string=>!!slot)
    .map(slot=>fragmentMappedValue(slots,slot)??slot));
  const camera=(cue:PerformanceCue)=>cue.command==='camera'&&cue.parameters.action!=='effect';
  const hasCamera=incoming.some(camera);
  return existing.filter(cue=>targets.has(actorSlot(cue)??'')||(hasCamera&&camera(cue)));
}

export function takeSceneFragment(project:CanonicalProject,fragment:ScenePerformanceFragment,tracks:ReadonlySet<FragmentTrack>,mapping:FragmentMapping,
  blocks:readonly SceneTimelineBlock[],estimates:Estimates,timeline:FragmentTimeline,createId:()=>string):FragmentTimeline {
  const source=fragmentSelection(fragment,tracks);
  if(!source.count)throw Error('请至少选一个含有动作的轨道。');
  if(!Number.isSafeInteger(mapping.shift))throw Error('请输入整数毫秒的平移量。');
  const target=new Map(blocks.map((block,index)=>[block.line.id,{block,index}]));
  const chosen=source.anchors.map(anchor=>target.get(fragmentMappedValue(mapping.lines,anchor.id)??''));
  if(chosen.some((row,index)=>!row||(index>0&&row.index<=chosen[index-1]!.index)))throw Error('请按台词顺序选择不同的目标台词。');
  const existing=new Map(fragmentAssets(project).map(asset=>[asset.id,asset]));
  const required=new Map(fragment.assets.map(asset=>[asset.id,asset]));
  const asset=(id:string)=>{
    const match=existing.get(fragmentMappedValue(mapping.assets,id)??id),kind=required.get(id)?.kind;
    if(!match||kind&&kind!==match.kind)throw Error(`请为素材「${required.get(id)?.name??id}」选择同类型资源。`);
    return match.id;
  };
  for(const id of source.assetIds)asset(id);
  const slotMap=new Map(source.slots.map(slot=>[slot,fragmentMappedValue(mapping.slots,slot)??slot]));
  const slots=[...slotMap.values()];
  if(slots.some(slot=>!SAFE_STAGE_SLOT.test(slot))||new Set(slots).size!==slots.length)throw Error('人物槽位需要有效且互不相同的名称。');
  const shifted=(anchorId:string,cue:PerformanceCue):PerformanceCue=>{
    const at=cue.at+mapping.shift;
    if(!bounded(at,SCENE_TIMELINE_MAX_TIME))throw Error('平移后有句前动作超出了可用时长。');
    const parameters=timedParameters(anchorId,cue,mapping);
    // Wrapper identities belong to the original script instance.
    for(const field of ['descriptorId','channel','cancellationScope','replayKey','compensationKind','barrierReason'])delete parameters[field];
    for(const field of assetFields)if(parameters[field])parameters[field]=asset(parameters[field]);
    const slot=actorSlot(cue);
    if(slot)parameters.slot=slotMap.get(slot)??slot;
    if(stageParticleBurstTextureIds(parameters.effectParticleBursts).length){
      const bursts=readStageParticleBursts(parameters.effectParticleBursts)!;
      parameters.effectParticleBursts=stageParticleBurstsText(bursts.map(burst=>burst.extras?.textureAssetId
        ?{...burst,extras:{...burst.extras,textureAssetId:asset(burst.extras.textureAssetId)}}:burst));
    }
    return {id:createId(),command:cue.command,at,parameters};
  };
  let timing=timeline.timing;
  source.anchors.forEach((anchor,index)=>{
    if(!anchor.cues.length)return;
    const block=chosen[index]!.block,current=sceneTimelineTiming(block,timing);
    const replaced=mapping.replace?fragmentConflicts(current.clips,anchor.cues,mapping.slots):[];
    const kept=current.clips.filter(cue=>!replaced.includes(cue));
    if(kept.length+anchor.cues.length>SCENE_TIMELINE_MAX_CLIPS)throw Error('这句加入后超过 24 个动作，请减少取用轨道或另选台词。');
    const clips=anchor.cues.map(cue=>shifted(anchor.id,cue));
    const span=Math.max(current.span,anchor.span+mapping.shift,...clips.map(cue=>cue.at));
    if(!bounded(span,SCENE_TIMELINE_MAX_TIME))throw Error('平移后有句前等待超过 120 秒。');
    timing=reviseSceneTimeline(timing,block,{clips:[...kept,...clips],span});
  });
  const base=estimates.get(fragmentMappedValue(mapping.lines,fragment.anchors[0]!.id)??'')?.start??0;
  const cameras=source.fixed.map(cue=>{
    const at=base+cue.at+mapping.shift;
    if(!bounded(at,SCENE_CAMERA_MAX_TIME))throw Error('平移后有固定镜头超出了场景计时范围。');
    return {...cue,id:createId(),at,parameters:timedParameters(null,cue,mapping)};
  });
  const voices=source.voices.map(voice=>({...voice,id:createId(),asset:asset(voice.asset),
    from:mapping.lines[voice.from]!,through:mapping.lines[voice.through]!,
    markers:voice.markers.map((marker,index)=>({...marker,line:mapping.lines[marker.line]!,
      phrase:fragmentMappedValue(mapping.phrases,fragmentMarkerKey(voice,index))?.trim()??marker.phrase,sound:marker.sound?asset(marker.sound):''})),
  }));
  return {timing,cameras:[...timeline.cameras,...cameras],voices:[...timeline.voices,...voices]};
}

export const fragmentMarkerKey = (voice:SceneVoiceClip,index:number)=>`${voice.id}:${index}`;
