import {STORY_POSE_AXES,STORY_TRACK_LIMIT,sampleStoryMotionTracks,type StoryMotionClip,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';
import {characterPoseTracks,withCharacterPoseTracks,POSE_TRACK_NAMES} from './character-pose-tracks';
import {validateCharacterTrackFragment,type CharacterTrackFragment} from './character-track-fragments';
import type {CharacterTrackSelection} from './character-track-selection';

export type CharacterTrackPose=Readonly<Record<StoryPoseAxis,number>>;
export type CharacterTrackPoseEasing='keep'|StoryMotionTrackPoint['easing'];
export const poseRound=(value:number,axis:StoryPoseAxis)=>Number(value.toFixed(axis==='scale'?5:axis==='rotation'?3:2));
export function characterTrackPoseAt(clip:StoryMotionClip,at:number):CharacterTrackPose {
 const pose=sampleStoryMotionTracks(characterPoseTracks(clip),at);
 return Object.fromEntries(STORY_POSE_AXES.map(axis=>[axis,poseRound(pose[axis],axis)])) as unknown as CharacterTrackPose;
}
function chosenAxes(axes:readonly StoryPoseAxis[],locked:readonly StoryPoseAxis[]) {
 if(!axes.length || new Set(axes).size!==axes.length || axes.some(a=>!STORY_POSE_AXES.includes(a)))throw Error('请选择至少一条有效且不同的姿态轨道。');
 const chosen=STORY_POSE_AXES.filter(a=>axes.includes(a) && !locked.includes(a));
 if(!chosen.length)throw Error('所选姿态轨道都已锁定，请改选可编辑轨道。');return chosen;
}
/** One pose is a zero-span cross-track fragment, so the existing library and portable format remain reusable. */
export function captureCharacterTrackPose(clip:StoryMotionClip,at:number,pose:CharacterTrackPose,axes:readonly StoryPoseAxis[],name:string,easing:CharacterTrackPoseEasing='keep',locked:readonly StoryPoseAxis[]=[]):CharacterTrackFragment {
 if(!Number.isFinite(at) || at<0 || at>100)throw Error('请选择0%–100%之间的姿态。');
 const chosen=chosenAxes(axes,locked),tracks=characterPoseTracks(clip);
 const fragment:CharacterTrackFragment={name:name.trim(),unit:clip.shape?.unit ?? 'px',sourceDuration:clip.duration,span:0,tracks:Object.fromEntries(chosen.map(axis=>[axis,[{at:0,value:poseRound(pose[axis],axis),easing:easing==='keep'?(tracks[axis].filter(p=>p.at<=at).at(-1)?.easing ?? 'ease-in-out'):easing}]]))};
 if(!validateCharacterTrackFragment(fragment))throw Error('请检查姿态数值范围、缓动和1–60字的名称。');return fragment;
}
/** Update exact keys or insert keys together; reject capacity/range errors before returning any result. */
export function writeCharacterTrackPoseAt(clip:StoryMotionClip,at:number,pose:CharacterTrackPose,axes:readonly StoryPoseAxis[],easing:CharacterTrackPoseEasing='keep',locked:readonly StoryPoseAxis[]=[]):{clip:StoryMotionClip;selection:CharacterTrackSelection} {
 if(!Number.isFinite(at) || at<=0 || at>=100 || Number(at.toFixed(2))!==at)throw Error('起止姿态固定，请将播放头放在0%与100%之间（最多两位小数）。');
 const fragment=captureCharacterTrackPose(clip,at,pose,axes,'当前姿态',easing,locked),tracks=characterPoseTracks(clip),next={...tracks},selection:Partial<Record<StoryPoseAxis,number[]>>={};
 for(const axis of STORY_POSE_AXES){const incoming=fragment.tracks[axis]?.[0];if(!incoming)continue;const points=tracks[axis],index=points.findIndex(p=>p.at===at);
  if(index<0 && points.length>=STORY_TRACK_LIMIT)throw Error(`${POSE_TRACK_NAMES[axis]}已有12个节点，请删除节点或取消勾选这条轨道。`);
  next[axis]=index>=0?points.map((p,i)=>i===index?{...p,value:incoming.value,...(easing==='keep'?{}:{easing:incoming.easing})}:p):[...points,{...incoming,at,easing:easing==='keep'?'ease-in-out':incoming.easing}].sort((a,b)=>a.at-b.at);
  selection[axis]=[next[axis].findIndex(p=>p.at===at)];
 }
 const value=withCharacterPoseTracks(clip,next);return {clip:JSON.stringify(value)===JSON.stringify(clip)?clip:value,selection};
}
export function loadCharacterTrackPose(clip:StoryMotionClip,current:CharacterTrackPose,fragment:CharacterTrackFragment,axes:readonly StoryPoseAxis[],reinterpretUnit=false,locked:readonly StoryPoseAxis[]=[]):CharacterTrackPose {
 if(!validateCharacterTrackFragment(fragment) || fragment.span!==0)throw Error('请选择单个姿态；有时间跨度的动作请到“粘贴片段”取用。');
 const chosen=chosenAxes(axes,locked).filter(a=>fragment.tracks[a]);if(!chosen.length)throw Error('来源中没有当前勾选且可编辑的轨道。');
 if(chosen.some(a=>a==='x' || a==='y') && fragment.unit!==(clip.shape?.unit ?? 'px') && !reinterpretUnit)throw Error('位移单位不同：可只取旋转／缩放，或明确按目标单位使用数值。');
 const pose={...current};for(const axis of chosen)pose[axis]=fragment.tracks[axis]![0]!.value;
 captureCharacterTrackPose(clip,50,pose,chosen,'姿态取用');return pose;
}
const presets=[
 ['neutral','回到原姿态','#8392a5',{x:0,y:0,rotation:0,scale:1}],
 ['lean','探身回应','#6d9e94',{x:18,y:-5,rotation:7,scale:1.04}],
 ['shy','害羞后退','#c8759d',{x:-16,y:8,rotation:-8,scale:.96}],
 ['surprise','惊讶收身','#cd9066',{x:-12,y:-12,rotation:-6,scale:.93}],
 ['lift','轻快跃起','#a27ac5',{x:0,y:-24,rotation:3,scale:1.06}],
 ['settle','侧身落稳','#7d9c64',{x:8,y:4,rotation:4,scale:.985}],
] as const;
export function characterTrackPosePresets(clip:StoryMotionClip) {
 const unit=clip.shape?.unit ?? 'px',factor=unit==='px'?1:unit==='stage'?.1:.5;
 return presets.map(([id,name,color,pose])=>({id,name,color,fragment:captureCharacterTrackPose(clip,50,{...pose,x:pose.x*factor,y:pose.y*factor},STORY_POSE_AXES,name,'ease-in-out')}));
}
export function characterTrackPoseVisual(fragment:CharacterTrackFragment):StoryMotionClip {
 return {kind:'nod',duration:1000,strength:1,easing:'ease-in-out',repeat:1,shape:{x:0,y:0,rotation:0,scale:1,unit:fragment.unit,tracks:Object.fromEntries(STORY_POSE_AXES.map(axis=>[axis,[{at:0,value:axis==='scale'?1:0,easing:'ease-in-out'},{at:50,value:fragment.tracks[axis]?.[0]?.value ?? (axis==='scale'?1:0),easing:'ease-in-out'},{at:100,value:axis==='scale'?1:0,easing:'ease-in-out'}]])) as unknown as NonNullable<NonNullable<StoryMotionClip['shape']>['tracks']>}};
}
