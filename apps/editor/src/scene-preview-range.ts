import type { CanonicalProject } from '@world-studio/project-domain';
import type { SceneRangePreview } from '@world-studio/player-shell';
import { inspectDirectiveArguments } from '@world-studio/story-language';
import { performanceTime } from './performance-arrangement';
import { previewStepDelayMs } from './preview-transport';

type SceneRows = CanonicalProject['scripts'][string]['statements'];
const readingLine = (row: SceneRows[number]) => row.kind === 'narration' || row.kind === 'dialogue';
const lineIndex = (rows: SceneRows, id: string) => rows.findIndex(row => row.id === id && readingLine(row));

function sceneRangeStart(rows: SceneRows, start: number) {
  let startAt = 0, lastRelativeCamera = -1;
  let voice: {assetId:string;from:string} | undefined;
  const readingTimes = new Map<string,number>();
  const fixedCameras: {id:string;at:number}[] = [];
  let elapsed=0;
  rows.forEach((row,index)=>{
    if(index===start)startAt=elapsed;
    if(row.kind==='direction'&&typeof row.summary==='string'){
      const parameters=inspectDirectiveArguments(row.summary).parameters;
      if(row.command==='camera'&&parameters.action!=='effect'){
        if(parameters.sceneAt!==undefined)fixedCameras.push({id:String(row.id),at:performanceTime(parameters.sceneAt)});
        else if(index<start)lastRelativeCamera=elapsed;
      }
      if(row.command==='audio'&&index<start&&parameters.voiceFrom&&parameters.voiceThrough&&parameters.asset){
        const opening=lineIndex(rows,parameters.voiceFrom);
        if(opening>=0&&opening<=start&&lineIndex(rows,parameters.voiceThrough)>=start)voice={assetId:parameters.asset,from:parameters.voiceFrom};
      }
    }
    if(index>start)return;
    if(row.kind==='wait'&&typeof row.duration==='string')elapsed+=performanceTime(row.duration);
    if((row.kind==='narration'||row.kind==='dialogue')&&typeof row.text==='string'){
      readingTimes.set(String(row.id),elapsed);
      elapsed+=previewStepDelayMs({kind:'narration',id:'preview',textId:'preview',text:row.text},'normal');
    }
  });
  const camera=fixedCameras.sort((a,b)=>a.at-b.at).filter(cue=>cue.at<=startAt).at(-1);
  const voiceStart=voice?readingTimes.get(voice.from):undefined;
  return {
    camera: fixedCameras.length ? { elapsed: startAt, recentCueId: camera?.id ?? null, active: !!camera && camera.at >= lastRelativeCamera } : undefined,
    voice: voice && voiceStart !== undefined ? { assetId: voice.assetId, elapsed: startAt - voiceStart, ended: false } : undefined,
  };
}

/** Match the source and estimated entry used by the scene timeline, including offset zero. */
export function sceneVoicePreviewAt(project: CanonicalProject, sceneId: string, textId: string) {
  const rows = project.scripts[sceneId]?.statements ?? [];
  const start = rows.findIndex(row => row.textId === textId && readingLine(row));
  return start < 0 ? undefined : sceneRangeStart(rows, start).voice;
}

export function buildSceneRangePreview(project: CanonicalProject, sceneId: string, from: string, through: string): SceneRangePreview {
  const rows = project.scripts[sceneId]?.statements ?? [];
  const start = lineIndex(rows, from), end = lineIndex(rows, through);
  const startTextId = rows[start]?.textId, endTextId = rows[end]?.textId;
  if(start<0||end<start||typeof startTextId!=='string'||typeof endTextId!=='string')throw Error('请选择有效的起始台词和结束台词。');
  if(rows.slice(start+1,end).some(row=>['choice','jump','call','return','condition','end'].includes(String(row.kind)))) {
    throw Error('这个范围包含分支或跳转，请缩短范围，或从本场开头手动选择路线。');
  }
  const { camera, voice } = sceneRangeStart(rows, start);
  return {sceneId,startTextId,endTextId,position:{sceneId,
    ...(camera ? { camera } : {}), ...(voice && voice.elapsed > 0 ? { voice } : {}),
  }};
}
