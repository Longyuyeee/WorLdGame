import {STORY_POSE_AXES,type StoryMotionClip,type StoryMotionTracks,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';
export type CharacterTrackSelection=Partial<Readonly<Record<StoryPoseAxis,readonly number[]>>>;
export type CharacterTrackTransform={kind:'move';delta:number;clamp?:boolean}|{kind:'stretch';percent:number;anchor:'first'|'center'|'last'}|{kind:'ease';easing:StoryMotionTrackPoint['easing']}|{kind:'mirror'}|{kind:'delete'};
export const trackRound=(n:number)=>Number(n.toFixed(2));
export function selectedCharacterTrackPoints(tracks:StoryMotionTracks,selection:CharacterTrackSelection,locked:readonly StoryPoseAxis[]=[]):CharacterTrackSelection {
  if(Object.keys(selection).some(k=>!STORY_POSE_AXES.includes(k as StoryPoseAxis)) || locked.some(k=>!STORY_POSE_AXES.includes(k)))throw Error('请选择有效的轨道。');
  const result:Partial<Record<StoryPoseAxis,number[]>>={};
  for(const axis of STORY_POSE_AXES){if(locked.includes(axis))continue;const indices=[...(selection[axis] ?? [])].sort((a,b)=>a-b);if(new Set(indices).size!==indices.length || indices.some(i=>!Number.isInteger(i) || i<=0 || i>=tracks[axis].length-1))throw Error('所选节点已变化，请重新选择中间节点；起止节点固定。');if(indices.length)result[axis]=indices;}
  return result;
}
export function characterTrackSelectionBounds(tracks:StoryMotionTracks,selection:CharacterTrackSelection,locked:readonly StoryPoseAxis[]=[]) {
  const chosen=selectedCharacterTrackPoints(tracks,selection,locked),values=STORY_POSE_AXES.flatMap(a=>(chosen[a] ?? []).map(i=>tracks[a][i]!.at));
  return values.length?{from:Math.min(...values),to:Math.max(...values),count:values.length,axes:STORY_POSE_AXES.filter(a=>chosen[a]?.length)}:undefined;
}
export function selectCharacterTrackBand(tracks:StoryMotionTracks,selection:CharacterTrackSelection,from:number,to:number,axes:readonly StoryPoseAxis[],mode:'replace'|'add'|'subtract',locked:readonly StoryPoseAxis[]=[]):CharacterTrackSelection {
  if(!Number.isFinite(from) || !Number.isFinite(to) || from<0 || to>100 || from>to || !['replace','add','subtract'].includes(mode) || axes.some(a=>!STORY_POSE_AXES.includes(a)))throw Error('选择范围应在0–100%内，结束位置不早于开始位置。');
  const next:Partial<Record<StoryPoseAxis,number[]>>={};
  for(const axis of STORY_POSE_AXES){const old=selection[axis] ?? [],inside=locked.includes(axis) || !axes.includes(axis)?[]:tracks[axis].map((p,i)=>i>0 && i<tracks[axis].length-1 && p.at>=from && p.at<=to?i:-1).filter(i=>i>=0);
    const values=locked.includes(axis)?old:mode==='replace'?inside:mode==='add'?[...new Set([...old,...inside])]:old.filter(i=>!inside.includes(i));if(values.length)next[axis]=[...values].sort((a,b)=>a-b);
  }return next;
}
export function transformCharacterTracks(clip:StoryMotionClip,selection:CharacterTrackSelection,operation:CharacterTrackTransform,locked:readonly StoryPoseAxis[]=[]):{clip:StoryMotionClip;selection:CharacterTrackSelection} {
  const tracks=characterPoseTracks(clip),chosen=selectedCharacterTrackPoints(tracks,selection,locked),bounds=characterTrackSelectionBounds(tracks,chosen);if(!bounds)throw Error('先选择至少一个未锁定轨道的中间节点。');
  let delta=operation.kind==='move'?operation.delta:0;
  if(operation.kind==='move'){if(!Number.isFinite(delta))throw Error('请填写有效的时间平移量。');if(operation.clamp){let low=-100,high=100;for(const axis of bounds.axes){const indices=new Set(chosen[axis]);for(const i of chosen[axis]!){if(!indices.has(i-1))low=Math.max(low,tracks[axis][i-1]!.at+.01-tracks[axis][i]!.at);if(!indices.has(i+1))high=Math.min(high,tracks[axis][i+1]!.at-.01-tracks[axis][i]!.at);}}delta=Math.max(low,Math.min(high,delta));}}
  if(operation.kind==='stretch' && (!Number.isFinite(operation.percent) || operation.percent<10 || operation.percent>1000 || bounds.from===bounds.to || !['first','center','last'].includes(operation.anchor)))throw Error('时间拉伸需要两个不同时间，比例10–1000%，并选择有效的锚点。');
  const anchor=operation.kind==='stretch'?(operation.anchor==='first'?bounds.from:operation.anchor==='last'?bounds.to:(bounds.from+bounds.to)/2):0,next={...tracks};
  for(const axis of bounds.axes){const set=new Set(chosen[axis]);next[axis]=tracks[axis].flatMap((p,i)=>{if(!set.has(i))return [p];switch(operation.kind){case 'delete':return [];case 'move':return [{...p,at:trackRound(p.at+delta)}];case 'stretch':return [{...p,at:trackRound(anchor+(p.at-anchor)*operation.percent/100)}];case 'ease':return [{...p,easing:operation.easing}];case 'mirror':return [{...p,value:axis==='x' || axis==='rotation'?-p.value || 0:p.value}];}});}
  return {clip:withCharacterPoseTracks(clip,next),selection:operation.kind==='delete'?Object.fromEntries(STORY_POSE_AXES.filter(a=>locked.includes(a) && selection[a]?.length).map(a=>[a,selection[a]])):selection};
}
