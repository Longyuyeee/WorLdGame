import {STORY_TIMED_AXES,storyMotionShape,storyMotionAxisPoseFrames,storyMotionAxisFrames,storyMotionAxisEaseCss,type StoryMotion,type StoryMotionClip,type StoryMotionExit,type StoryMotionTimedAxis,type StoryMotionAxisTiming} from '@world-studio/story-core';
const amplitude=(phase:'enter'|'idle'|'exit',clip:StoryMotionClip|StoryMotionExit,axis:StoryMotionTimedAxis)=>axis==='opacity'?1:phase==='exit'?(clip as StoryMotionExit).scale:storyMotionShape(clip as StoryMotionClip)[axis];

export function characterPhaseTimedAnimations(phase:'enter'|'idle'|'exit',clip:StoryMotionClip|StoryMotionExit){
 const timing:StoryMotionAxisTiming|undefined=phase==='exit'?(clip as StoryMotionExit).timing:(clip as StoryMotionClip).shape?.timing;
 if(!timing)return [];
 const keys=STORY_TIMED_AXES.filter(axis=>timing[axis]&&(phase!=='idle'||axis!=='opacity')&&(phase!=='exit'||axis!=='rotation')&&(phase!=='exit'||axis!=='scale'||clip.kind==='shrink-out'));
 return keys.map(axis=>{const window=timing[axis]!,value=JSON.stringify([phase,clip.kind,axis,window,...(window.points?.some(p=>p.pose!==undefined)?[amplitude(phase,clip,axis)]:[])]);let hash=2166136261;for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);return {axis,name:`story-combo-${phase}-timed-${(hash>>>0).toString(36)}-${value.length}-${axis}`,window};});
}
/** Later CSS animations replace only their own scalar; paths and other phase channels continue unchanged. */
export function characterPhaseTimingKeyframes(motion:StoryMotion):string {
 const phases:readonly ['enter'|'idle'|'exit',StoryMotionClip|StoryMotionExit|undefined][]=[['enter',motion.composition?.entrance],['idle',motion.kind==='none'?undefined:motion],['exit',motion.composition?.exit]];
 return phases.flatMap(([role,clip])=>!clip?[]:characterPhaseTimedAnimations(role,clip).map(({axis,name,window})=>{
  const independent=window.points?.some(p=>p.pose!==undefined),frames=independent?storyMotionAxisPoseFrames(role==='enter'?'entrance':role,clip.kind,window,axis,amplitude(role,clip,axis)):storyMotionAxisFrames(role==='enter'?'entrance':role,clip.kind,window),property=axis==='rotation'?`--story-${role}-rotate`:axis==='scale'?`--story-${role}-scale`:`--story-${role}-opacity`;
  const scalar=(axis:StoryMotionTimedAxis,p:number)=>axis==='opacity'?String(Number((1-p).toFixed(8))):axis==='rotation'?`calc(var(--story-${role}-angle) * ${p})`:`calc(1 + (var(--story-${role}-${role==='exit'?'target':'peak'}-scale) - 1) * ${p})`;
  return `@keyframes ${name}{${frames.map(f=>`${f.at}%{${property}:${independent?`${Number((axis==='opacity'?f.value/100:f.value).toFixed(8))}${axis==='rotation'?'deg':''}`:scalar(axis,f.value)};animation-timing-function:${storyMotionAxisEaseCss(f.easing)};}`).join('')}}`;
 })).join('');
}
