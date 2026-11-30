import {STORY_AXIS_POSE_LIMITS,storyMotionAxisPoseFrames,sampleStoryMotionAxisFrames,storyMotionShape,type StoryMotion,type StoryMotionTimedAxis,type StoryMotionAxisPoint} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {phaseAxisTimeData} from './character-phase-axis-time-edit';
/** Actual values of the first traversal, relative to the fixed standing pose. */
export function phaseAxisPoseData(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis){
 const d=phaseAxisTimeData(m,p),window=d.window(axis),amplitude=axis==='opacity'?1:p==='exit'?m.composition!.exit!.scale:storyMotionShape(d.spec.clip as StoryMotion)[axis],from=axis==='opacity'?(p==='entrance'?0:100):axis==='rotation'?(p==='entrance'?amplitude:0):p==='entrance'?amplitude:1,to=axis==='opacity'?(p==='entrance'?100:0):axis==='rotation'?(p==='entrance'?0:amplitude):p==='entrance'?1:amplitude;
 const frames=storyMotionAxisPoseFrames(p,d.spec.clip.kind,window,axis,amplitude),value=(point:StoryMotionAxisPoint)=>point.pose??from+(to-from)*point.value/100;
 return {...d,window,from,to,amplitude,value,frames,limit:STORY_AXIS_POSE_LIMITS[axis],sample:(at:number)=>sampleStoryMotionAxisFrames(frames,(window.start+(window.end-window.start)*at/100)*d.spec.fraction)};
}
