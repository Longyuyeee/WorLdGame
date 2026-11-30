import {STORY_POSE_AXES,STORY_TRACK_LIMIT,type StoryMotionClip,type StoryMotionTracks,type StoryPoseAxis} from '@world-studio/story-language';
import {characterPoseTracks,insertCharacterPoseTrackPoint,POSE_TRACK_NAMES} from './character-pose-tracks';
import {trackRound,type CharacterTrackSelection} from './character-track-selection';

export interface CharacterTrackViewport {start:number;end:number;}
export interface CharacterTrackSnap {mode:'off'|'nodes'|'grid'|'both';grid:number;}
export const FULL_TRACK_VIEW:CharacterTrackViewport={start:0,end:100};
export const trackTimeX=(at:number,view:CharacterTrackViewport)=>120+(at-view.start)/(view.end-view.start)*480;
export const trackXTime=(x:number,view:CharacterTrackViewport)=>view.start+(x-120)/480*(view.end-view.start);
export function characterTrackViewport(start:number,span:number):CharacterTrackViewport {
  const size=Math.max(6.25,Math.min(100,span)),from=Math.max(0,Math.min(100-size,start));
  return {start:trackRound(from),end:trackRound(from+size)};
}
export function zoomCharacterTrackViewport(view:CharacterTrackViewport,factor:number,focus:number):CharacterTrackViewport {
  const size=view.end-view.start,anchor=Math.max(view.start,Math.min(view.end,focus)),span=size/factor;
  return characterTrackViewport(anchor-(anchor-view.start)/size*span,span);
}
export function snapCharacterTrackTime(at:number,view:CharacterTrackViewport,snap:CharacterTrackSnap,tracks:StoryMotionTracks,selection:CharacterTrackSelection={},locked:readonly StoryPoseAxis[]=[],playhead?:number):{time:number;kind:'node'|'grid'|'playhead'|null} {
  const raw=Math.max(0,Math.min(100,at)),tolerance=(view.end-view.start)/480*7;
  if(snap.mode==='off')return {time:trackRound(raw),kind:null};
  const candidates:{time:number;kind:'node'|'grid'|'playhead';rank:number}[]=[];
  if(snap.mode==='nodes' || snap.mode==='both'){
    for(const axis of STORY_POSE_AXES){if(locked.includes(axis))continue;tracks[axis].forEach((p,i)=>{if(!selection[axis]?.includes(i))candidates.push({time:p.at,kind:'node',rank:0});});}
    if(playhead!==undefined)candidates.push({time:playhead,kind:'playhead',rank:1});
  }
  if((snap.mode==='grid' || snap.mode==='both') && Number.isFinite(snap.grid) && snap.grid>=.1 && snap.grid<=50)candidates.push({time:trackRound(Math.round(raw/snap.grid)*snap.grid),kind:'grid',rank:2});
  const hit=candidates.filter(v=>v.time>=0 && v.time<=100 && Math.abs(v.time-raw)<=tolerance).sort((a,b)=>Math.abs(a.time-raw)-Math.abs(b.time-raw) || a.rank-b.rank)[0];
  return hit?{time:hit.time,kind:hit.kind}:{time:trackRound(raw),kind:null};
}
/** Every requested axis succeeds together. Existing exact-time keys are selected, not duplicated. */
export function keyCharacterTracksAt(clip:StoryMotionClip,at:number,axes:readonly StoryPoseAxis[],locked:readonly StoryPoseAxis[]=[]):{clip:StoryMotionClip;selection:CharacterTrackSelection} {
  if(!Number.isFinite(at) || at<=0 || at>=100 || at!==trackRound(at))throw Error('请将播放头放在0%与100%之间。');
  if(axes.some(a=>!STORY_POSE_AXES.includes(a)))throw Error('请选择有效的轨道。');
  const chosen=STORY_POSE_AXES.filter(a=>axes.includes(a) && !locked.includes(a));
  if(!chosen.length)throw Error('先勾选至少一条未锁定的建帧轨道。');
  let result=clip;const selection:Partial<Record<StoryPoseAxis,number[]>>={};
  for(const axis of chosen){const points=characterPoseTracks(result)[axis];if(!points.some(p=>p.at===at)){
    if(points.length>=STORY_TRACK_LIMIT)throw Error(`${POSE_TRACK_NAMES[axis]}已有12个节点，请先删除节点或取消勾选该轨道。`);
    result=insertCharacterPoseTrackPoint(result,axis,at);
  }selection[axis]=[characterPoseTracks(result)[axis].findIndex(p=>p.at===at)];}
  return {clip:result,selection};
}
