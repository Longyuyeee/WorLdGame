import type { CanonicalProject } from '@world-studio/project-domain';
import { readAudioClipRange, type StoryScene, type StoryStatement } from '@world-studio/story-core';
import { inspectDirectiveArguments, type P0BatchOperation } from '@world-studio/story-language';
import { canonicalScriptWithStoryScene } from './canonical-project-adapter';
import { performanceDuration, performanceRaw, performanceTime, validatePerformance, type PerformanceCue } from './performance-arrangement';
import { previewStepDelayMs } from './preview-transport';
import { isSceneVoice } from './scene-voice-edit';
import { isSceneFixedCamera } from './scene-fixed-cameras';

type ReadingStep = Extract<StoryStatement,{kind:'narration'|'dialogue'}>;
type Direction = Extract<StoryStatement,{kind:'direction'}>;
type StageStep = Extract<StoryStatement,{kind:'direction'|'wait'}>;
export type SceneTimelineLane = 'background'|'show'|'camera'|'audio'|'stage';
export const SCENE_TIMELINE_MAX_TIME = 120_000;
export const SCENE_TIMELINE_MAX_CLIPS = 24;
export const SCENE_TIMELINE_SNAP = 50;

export interface SceneTimelineBlock {
  readonly line: ReadingStep;
  readonly index: number;
  readonly first: number;
  readonly stop: number;
  readonly original: readonly StageStep[];
  readonly locked: readonly Direction[];
  readonly clips: readonly PerformanceCue[];
  readonly span: number;
  readonly managed: boolean;
}
export interface SceneTimelineTiming { readonly clips: readonly PerformanceCue[]; readonly span: number }
export type SceneTimelineDraft = Readonly<Record<string,SceneTimelineTiming>>;

export function sceneTimelineLane(cue: Pick<PerformanceCue,'command'|'parameters'>): SceneTimelineLane {
  if(cue.command==='textbox'||cue.command==='camera'&&cue.parameters.action==='effect')return 'stage';
  return cue.command;
}
const authoredWithLine = (row: StoryStatement) => row.id.startsWith('performance_cue_')||row.id.startsWith('performance_wait_');
const reading = (row: StoryStatement): row is ReadingStep => row.kind==='dialogue'||row.kind==='narration';
function canSchedule(row: StoryStatement, protectedIds: ReadonlySet<string>): row is StageStep {
  if(protectedIds.has(row.id)||row.id.startsWith('performance_reset_'))return false;
  if(row.kind==='wait')return /^\d+(?:\.\d+)?(?:ms|s)$/u.test(row.duration);
  if(row.kind!=='direction'||isSceneVoice(row))return false;
  const {parameters,duplicateKeys,positional}=inspectDirectiveArguments(row.summary);
  return parameters.sceneAt===undefined&&!duplicateKeys.length&&!positional.length&&(!parameters.awaitMode||parameters.awaitMode==='detached')&&(!parameters.effectPolicy||parameters.effectPolicy==='pure');
}

export function sceneTimelineBlocks(statements: readonly StoryStatement[], protectedIds: ReadonlySet<string> = new Set()): readonly SceneTimelineBlock[] {
  const blocks:SceneTimelineBlock[]=[];
  let previousLine=-1;
  statements.forEach((line,index)=>{
    if(!reading(line))return;
    const stop=isSceneVoice(statements[index-1])?index-1:index;
    let first=stop;
    const managed=!!statements[stop-1]&&authoredWithLine(statements[stop-1]!);
    while(first>previousLine+1){
      const step=statements[first-1]!;
      if(!canSchedule(step,protectedIds)||managed!==authoredWithLine(step))break;
      first--;
    }
    let span=0;
    const original=statements.slice(first,stop).filter((step):step is StageStep=>step.kind==='direction'||step.kind==='wait');
    const clips=original.flatMap(step=>{
      if(step.kind==='wait'){span+=performanceTime(step.duration);return [];}
      return [{id:step.id,command:step.command,parameters:inspectDirectiveArguments(step.summary).parameters,at:span}];
    });
    const locked=statements.slice(previousLine+1,first).filter((step):step is Direction=>step.kind==='direction'&&!isSceneVoice(step)&&!isSceneFixedCamera(step));
    blocks.push({line,index,first,stop,original,locked,clips,span,managed});
    previousLine=index;
  });
  return blocks;
}

export const sceneTimelineTiming = (block:SceneTimelineBlock,draft:SceneTimelineDraft):SceneTimelineTiming =>
  Object.hasOwn(draft,block.line.id)?draft[block.line.id]!:{clips:block.clips,span:block.span};

export function reviseSceneTimeline(draft:SceneTimelineDraft,block:SceneTimelineBlock,timing:SceneTimelineTiming):SceneTimelineDraft {
  const unchanged=JSON.stringify([block.clips,block.span])===JSON.stringify([timing.clips,timing.span]);
  const next={...draft};
  if(unchanged)delete next[block.line.id];
  else next[block.line.id]=timing;
  return next;
}

export function sceneTimelineEstimate(statements:readonly StoryStatement[],blocks:readonly SceneTimelineBlock[],draft:SceneTimelineDraft) {
  const result=new Map<string,{start:number;line:number}>();
  let consumed=0;
  let offset=0;
  for(const block of blocks){
    for(let index=consumed;index<block.first;index++){
      const step=statements[index]!;
      if(step.kind==='wait')offset+=performanceTime(step.duration);
    }
    const {span}=sceneTimelineTiming(block,draft);
    result.set(block.line.id,{start:offset,line:offset+span});
    offset+=span+previewStepDelayMs(block.line,'normal');
    consumed=block.index+1;
  }
  return result;
}

export function moveSceneTimelineCue(timing:SceneTimelineTiming,id:string,at:number):SceneTimelineTiming {
  if(!Number.isSafeInteger(at)||at<0||at>SCENE_TIMELINE_MAX_TIME)throw Error('动作起点需要在 0 至 120000 毫秒之间。');
  if(!timing.clips.some(cue=>cue.id===id))throw Error('找不到这个动作，请重新选择。');
  return {span:Math.max(timing.span,at),clips:timing.clips.map(cue=>cue.id===id?{...cue,at}:cue)};
}

export function alignSceneTimelineCues(blocks: readonly SceneTimelineBlock[], draft: SceneTimelineDraft, ids: ReadonlySet<string>, at: number): SceneTimelineDraft {
  return planSceneTimelineBatch(blocks, draft, ids, 'align', at).draft;
}

export function planSceneTimelineBatch(blocks: readonly SceneTimelineBlock[], draft: SceneTimelineDraft, ids: ReadonlySet<string>,
  mode: 'align' | 'shift', milliseconds: number) {
  if (!Number.isSafeInteger(milliseconds)) throw Error('请输入整数毫秒。');
  if (mode === 'align' && (milliseconds < 0 || milliseconds > SCENE_TIMELINE_MAX_TIME)) throw Error('对齐起点需要在 0 至 120000 毫秒之间。');
  let next = draft;
  const starts = new Map<string, number>();
  const waits: { line: number; before: number; after: number }[] = [];
  for (const [index, block] of blocks.entries()) {
    const timing = sceneTimelineTiming(block, draft);
    if (!timing.clips.some(clip => ids.has(clip.id))) continue;
    let span = timing.span;
    const clips = timing.clips.map(clip => {
      if (!ids.has(clip.id)) return clip;
      const at = mode === 'align' ? milliseconds : clip.at + milliseconds;
      if (at < 0 || at > SCENE_TIMELINE_MAX_TIME) throw Error('调整后有动作会超出句前 0 至 120000 毫秒的范围。');
      if (at === clip.at) return clip;
      span = Math.max(span, at);
      starts.set(clip.id, at);
      return { ...clip, at };
    });
    if (clips.every((clip, i) => clip === timing.clips[i])) continue;
    validatePerformance({ cues: clips, hold: 0, waitForEnd: false, restoreText: false });
    if (span !== timing.span) waits.push({ line: index + 1, before: timing.span, after: span });
    next = reviseSceneTimeline(next, block, { clips, span });
  }
  return { draft: next, starts, waits };
}

export function sceneTimelineRail(timing:SceneTimelineTiming) {
  return Math.max(1000,timing.span,...timing.clips.map(cue=>cue.at+sceneTimelineCueDuration(cue)));
}

export function sceneTimelineCueDuration(cue: PerformanceCue): number {
  const clip = cue.command === 'audio' ? readAudioClipRange(cue.parameters) : undefined;
  return clip ? clip.to - clip.from : performanceDuration(cue);
}

/** Reuse source IDs and edit the actual script in one transaction. */
export function prepareSceneTimeline(project:CanonicalProject,scene:StoryScene,blocks:readonly SceneTimelineBlock[],draft:SceneTimelineDraft,createId:(prefix:string)=>string) {
  const base=project.scripts[scene.id];
  if(!base)throw Error('未找到这场的脚本。');
  if(Object.keys(draft).some(id=>!blocks.some(block=>block.line.id===id)))throw Error('所在台词已改变，请重新打开时间轴。');
  const operations:P0BatchOperation[]=[];
  const statements:StoryStatement[]=[];
  const knownIds=new Set(Object.values(project.scripts).flatMap(script=>script.statements.map(row=>String(row.id))));
  const allocate=(prefix:string)=>{
    const id=createId(prefix);
    if(!id||knownIds.has(id))throw Error('动作标识重复，请重新打开时间轴。');
    knownIds.add(id);
    return id;
  };
  let consumed=0;
  for(const block of blocks){
    if(!Object.hasOwn(draft,block.line.id))continue;
    const timing=sceneTimelineTiming(block,draft);
    validatePerformance({cues:timing.clips,hold:0,waitForEnd:false,restoreText:false});
    if(!Number.isSafeInteger(timing.span)||timing.span>SCENE_TIMELINE_MAX_TIME||timing.span<Math.max(0,...timing.clips.map(cue=>cue.at)))
      throw Error('句前时长需要覆盖最后一个动作起点，最多 120 秒。');
    statements.push(...scene.statements.slice(consumed,block.first));
    const oldSteps=new Map(block.original.map(step=>[step.id,step]));
    const waits=block.original.filter(row=>row.kind==='wait');
    const next:StageStep[]=[];
    let cursor=0;
    let waitIndex=0;
    const waitUntil=(target:number)=>{
      if(target===cursor)return;
      const old=waits[waitIndex++];
      const duration=target-cursor;
      next.push({kind:'wait',id:old?.id??allocate(block.managed?'performance_wait':'scene_timeline_wait'),duration:old&&performanceTime(old.duration)===duration?old.duration:`${duration}ms`});
      cursor=target;
    };
    for(const cue of [...timing.clips].sort((a,b)=>a.at-b.at)){
      waitUntil(cue.at);
      const old=oldSteps.get(cue.id);
      const id=old?.kind==='direction'?old.id:allocate(block.managed?'performance_cue':'scene_timeline_cue');
      const summary=old?.kind==='direction'&&JSON.stringify(inspectDirectiveArguments(old.summary).parameters)===JSON.stringify(cue.parameters)?old.summary:performanceRaw(cue.parameters);
      next.push({kind:'direction',id,command:cue.command,summary});
    }
    waitUntil(timing.span);
    const remaining=new Set(next.map(step=>step.id));
    const positions=block.original.map(step=>step.id).filter(id=>remaining.has(id));
    for(const step of block.original)if(!remaining.has(step.id))operations.push({kind:'delete',statementId:step.id});
    let afterId=scene.statements[block.first-1]?.id??scene.id;
    next.forEach((step,index)=>{
      const old=oldSteps.get(step.id);
      if(!old){
        const node=step.kind==='wait'?{kind:'wait' as const,id:step.id,durationRaw:step.duration,trailingMetadata:''}
          :{kind:'directive' as const,id:step.id,command:step.command,argumentsRaw:step.summary};
        operations.push({kind:'insert',afterId,node});
        positions.splice(index,0,step.id);
      }else{
        if(positions[index]!==step.id){
          operations.push({kind:'move',statementId:step.id,afterId});
          positions.splice(positions.indexOf(step.id),1);
          positions.splice(index,0,step.id);
        }
        if(step.kind==='wait'&&old.kind==='wait'&&old.duration!==step.duration)
          operations.push({kind:'update',statementId:step.id,patch:{durationRaw:step.duration}});
        if(step.kind==='direction'&&old.kind==='direction'&&(old.summary!==step.summary||old.command!==step.command))
          operations.push({kind:'update',statementId:step.id,patch:{command:step.command,argumentsRaw:step.summary}});
      }
      afterId=step.id;
    });
    statements.push(...next,...scene.statements.slice(block.stop,block.index+1));
    consumed=block.index+1;
  }
  statements.push(...scene.statements.slice(consumed));
  const script=canonicalScriptWithStoryScene(base,{...scene,statements});
  return {operations,statements,project:{...project,scripts:{...project.scripts,[scene.id]:script}}};
}
