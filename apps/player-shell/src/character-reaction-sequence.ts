import { characterReactionHasPaths } from "./character-clip-path";
import { characterMotionComposition, storyMotionEnvelope, storyMotionReactionDuration, storyMotionReactionSteps, storyMotionShape, type StoryMotion, type StoryMotionShape } from "@world-studio/story-core";
import { characterMotionLength, characterPivotStyle } from "./character-motion-space";
import {STORY_POSE_AXES,type StoryPoseAxis,type StoryMotionTrackPoint} from '@world-studio/story-core';

export const characterReactionHasTracks=(motion:StoryMotion)=>storyMotionReactionSteps(motion).some(({clip})=>!!clip.shape?.tracks);

export function characterReactionSequenceName(motion:StoryMotion):string|undefined {
  if(motion.shape?.envelope || motion.shape?.tracks)motion=characterMotionComposition(motion);
  if(!motion.composition?.reaction || !(motion.composition.reactionTail?.length || motion.composition.reaction.shape?.envelope || motion.composition.reaction.shape?.tracks))return;
  const value=JSON.stringify([motion.composition.reaction,motion.composition.reactionTail]);
  let hash=2166136261;for(let index=0;index<value.length;index++){hash^=value.charCodeAt(index);hash=Math.imul(hash,16777619);}
  return `story-combo-react-sequence-${(hash>>>0).toString(36)}-${value.length}`;
}
/** One reaction animation prevents later tracks' fill states from masking earlier reactions. */
export function characterReactionKeyframes(motion:StoryMotion):string|undefined {
  if(motion.shape?.envelope || motion.shape?.tracks)motion=characterMotionComposition(motion);
  const name=characterReactionSequenceName(motion);if(!name)return;
  const duration=storyMotionReactionDuration(motion);if(!Number.isFinite(duration) || duration<=0)return;
  const identity:StoryMotionShape={x:0,y:0,rotation:0,scale:1};
  const pathMode=characterReactionHasPaths(motion),steps=storyMotionReactionSteps(motion),independent=characterReactionHasTracks(motion);
  const frames=new Map<number,{pose:StoryMotionShape;easing:string;index:number;progress:number;free?:boolean}>();let cursor=0;
  for(const [index,{clip,delay}] of steps.entries()){
    const peak=storyMotionShape(clip),neutral={...peak,...identity};
    frames.set(cursor,{pose:neutral,easing:"linear",index,progress:0});cursor+=delay;
    for(let repeat=0;repeat<clip.repeat;repeat++){
      for(const point of storyMotionEnvelope(clip)){
        const p=point.value,round=(n:number)=>Number(n.toFixed(8));
        frames.set(cursor+point.at/100*clip.duration,{pose:{...peak,...(point.pose ?? {x:round(peak.x*p),y:round(peak.y*p),rotation:round(peak.rotation*p),scale:round(1+(peak.scale-1)*p)})},easing:point.easing,index,progress:peak.tracks || point.pose?1:p,free:!!peak.tracks || !!point.pose});
      }
      cursor+=clip.duration;
    }
  }
  const text=[...frames].sort(([a],[b])=>a-b).map(([time,{pose,easing,index,progress,free}])=>`${Number((time/duration*100).toFixed(6))}%{${pathMode?steps.map((_,i)=>`--story-react-path-${i}:${i === index && !free?progress:0};`).join(""):''}${independent?'':`${pathMode?`--story-react-free-x:${characterMotionLength(free?pose.x:0,pose.unit,"x")};--story-react-free-y:${characterMotionLength(free?pose.y:0,pose.unit,"y")};`:`--story-react-x:${characterMotionLength(pose.x,pose.unit,"x")};--story-react-y:${characterMotionLength(pose.y,pose.unit,"y")};`}--story-react-rotate:${pose.rotation}deg;--story-react-scale:${pose.scale};`}${Object.entries(characterPivotStyle(pose,"story-react")).map(([key,value])=>`${key}:${value};`).join("")}--story-react-edit-progress:${progress};animation-timing-function:${easing};}`).join("");
  return `@keyframes ${name}{${text}}${independent?STORY_POSE_AXES.map(axis=>axisKeyframes(axis)).join(''):''}`;
  function axisKeyframes(axis:StoryPoseAxis):string {
    const frames=new Map<number,{value:number;easing:string;shape:StoryMotionShape}>();let cursor=0;const rest=axis==='scale'?1:0;
    for(const {clip,delay} of steps){const shape=storyMotionShape(clip);frames.set(cursor,{value:rest,easing:'linear',shape});cursor+=delay;
      const points:readonly StoryMotionTrackPoint[]=shape.tracks?.[axis] ?? storyMotionEnvelope(clip).map(p=>({at:p.at,easing:p.easing,value:p.pose?p.pose[axis]:pathMode && (axis==='x' || axis==='y')?0:axis==='scale'?1+(shape.scale-1)*p.value:shape[axis]*p.value}));
      for(let repeat=0;repeat<clip.repeat;repeat++){for(const p of points)frames.set(cursor+clip.duration*p.at/100,{value:p.value,easing:p.easing,shape});cursor+=clip.duration;}
    }
    const property=axis==='rotation'?'--story-react-rotate':axis==='scale'?'--story-react-scale':`--story-react-${pathMode?'free-':''}${axis}`;
    return `@keyframes ${name}-${axis}{${[...frames].sort(([a],[b])=>a-b).map(([time,p])=>`${Number((time/duration*100).toFixed(6))}%{${property}:${axis==='rotation'?`${p.value}deg`:axis==='scale'?p.value:characterMotionLength(p.value,p.shape.unit,axis)};animation-timing-function:${p.easing};}`).join('')}}`;
  }
}
