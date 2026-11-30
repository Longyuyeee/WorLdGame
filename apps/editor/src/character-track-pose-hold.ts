import {STORY_POSE_AXES,STORY_TRACK_LIMIT,type StoryMotionClip,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';
import {characterPoseTracks,withCharacterPoseTracks,POSE_TRACK_NAMES} from './character-pose-tracks';
import {captureCharacterTrackPose,characterTrackPoseAt,type CharacterTrackPose} from './character-track-pose';
import {validateCharacterTrackFragment,type CharacterTrackFragment} from './character-track-fragments';
import type {CharacterTrackSelection} from './character-track-selection';

export interface CharacterPoseHoldOptions {
 readonly enter:number;readonly hold:number;readonly leave:number;
 readonly enterEasing:StoryMotionTrackPoint['easing'];readonly leaveEasing:StoryMotionTrackPoint['easing'];
}
const round=(n:number)=>Number(n.toFixed(2));
/** Replace only the chosen tracks in a bounded interval; the boundary poses come from the original action. */
export function createCharacterPoseHold(clip:StoryMotionClip,at:number,pose:CharacterTrackPose,axes:readonly StoryPoseAxis[],options:CharacterPoseHoldOptions,name='姿态停留动作',locked:readonly StoryPoseAxis[]=[]):{clip:StoryMotionClip;selection:CharacterTrackSelection;fragment:CharacterTrackFragment;from:number;to:number;replaced:number} {
 if(![at,options.enter,options.hold,options.leave].every(n=>Number.isFinite(n) && round(n)===n) || options.enter<=0 || options.leave<=0 || options.hold<0)throw Error('进入和接回时长须大于0，保持时长可为0；时间最多两位小数。');
 const from=round(at-options.enter),holdEnd=round(at+options.hold),to=round(holdEnd+options.leave);
 if(from<=0 || to>=100 || !(from<at && at<=holdEnd && holdEnd<to))throw Error('停留动作需完整放在0%与100%之间，请缩短时长或移动播放头。');
 const easing=['linear','ease-in','ease-out','ease-in-out'];if(!easing.includes(options.enterEasing) || !easing.includes(options.leaveEasing))throw Error('请选择有效的进入与接回缓动。');
 const target=captureCharacterTrackPose(clip,at,pose,axes,name,'linear',locked),tracks=characterPoseTracks(clip),start=characterTrackPoseAt(clip,from),end=characterTrackPoseAt(clip,to),next={...tracks},selection:Partial<Record<StoryPoseAxis,number[]>>={},parts:Partial<Record<StoryPoseAxis,readonly StoryMotionTrackPoint[]>>={};let replaced=0;
 for(const axis of STORY_POSE_AXES){if(!target.tracks[axis])continue;
  const endEasing=tracks[axis].filter(p=>p.at<=to).at(-1)!.easing;
  const points:StoryMotionTrackPoint[]=[{at:from,value:start[axis],easing:options.enterEasing},{at,value:target.tracks[axis]![0]!.value,easing:options.hold?'linear':options.leaveEasing},...(options.hold?[{at:holdEnd,value:target.tracks[axis]![0]!.value,easing:options.leaveEasing}]:[]),{at:to,value:end[axis],easing:endEasing}];
  const kept=tracks[axis].filter(p=>p.at<from || p.at>to);replaced+=tracks[axis].length-kept.length;
  if(kept.length+points.length>STORY_TRACK_LIMIT)throw Error(`${POSE_TRACK_NAMES[axis]}生成后超过12节点，请扩大覆盖区间、减少原节点或取消这条轨道。`);
  next[axis]=[...kept,...points].sort((a,b)=>a.at-b.at);selection[axis]=points.map(p=>next[axis].indexOf(p));parts[axis]=points.map(p=>({...p,at:round(p.at-from)}));
 }
 const fragment:CharacterTrackFragment={...target,span:round(to-from),tracks:parts};if(!validateCharacterTrackFragment(fragment))throw Error('请检查动作名称、时长和姿态数值。');
 const value=withCharacterPoseTracks(clip,next);return {clip:JSON.stringify(value)===JSON.stringify(clip)?clip:value,selection,fragment,from,to,replaced};
}

export function characterPoseHoldStart(at:number,kind:'soft'|'linger'|'quick'='soft'):CharacterPoseHoldOptions {
 const room=Math.max(0,Math.min(45,99.99-at)),factor=kind==='linger'?.7:kind==='quick'?.15:.4;
 return {enter:round(Math.max(.01,Math.min(kind==='quick'?6:15,at-.01))),hold:round(room*factor),leave:round(room-round(room*factor)),enterEasing:kind==='quick'?'ease-out':'ease-in-out',leaveEasing:'ease-in-out'};
}
