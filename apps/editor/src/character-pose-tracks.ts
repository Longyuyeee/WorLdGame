import {STORY_POSE_AXES,storyMotionEnvelope,storyMotionEnvelopePose,storyMotionShape,validateStoryMotionTracks,sampleStoryMotionTrack,type StoryMotionClip,type StoryMotionTracks,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';
export const POSE_TRACK_NAMES={x:'横向位移',y:'纵向位移',rotation:'旋转角度',scale:'相对缩放'} as const;
export function characterPoseTrackTemplate(kind:'greet'|'settle',unit:'px'|'stage'|'character'='px'):StoryMotionTracks {
  const size=unit==='px'?1:.15,points=(rows:readonly (readonly [number,number])[])=>rows.map(([at,value])=>({at,value:Number(value.toFixed(5)),easing:'ease-in-out' as const}));
  return kind==='greet'?{x:points([[0,0],[20,-18*size],[65,12*size],[100,0]]),y:points([[0,0],[40,-8*size],[100,0]]),rotation:points([[0,0],[25,-6],[75,8],[100,0]]),scale:points([[0,1],[18,.96],[45,1.06],[100,1]])}:{x:points([[0,0],[35,-12*size],[70,5*size],[100,0]]),y:points([[0,0],[20,4*size],[65,-3*size],[100,0]]),rotation:points([[0,0],[45,5],[80,-2],[100,0]]),scale:points([[0,1],[30,1.04],[75,.99],[100,1]])};
}
export function characterPoseTracks(clip:StoryMotionClip):StoryMotionTracks {
  if(clip.shape?.tracks)return clip.shape.tracks;
  const shape=storyMotionShape(clip),points=storyMotionEnvelope(clip);
  return Object.fromEntries(STORY_POSE_AXES.map(axis=>[axis,points.map(p=>({at:p.at,value:storyMotionEnvelopePose(p,shape)[axis],easing:p.easing}))])) as unknown as StoryMotionTracks;
}
export function withCharacterPoseTracks(clip:StoryMotionClip,tracks:StoryMotionTracks):StoryMotionClip {
  if(!validateStoryMotionTracks(tracks,(clip.shape?.unit ?? 'px')==='px'?240:100))throw Error('轨道节点需依次排列，起止为原姿态，最多12个节点；请检查时间、数值和单位范围。');
  return {...clip,shape:{...storyMotionShape(clip),tracks:structuredClone(tracks)}};
}
export function editCharacterPoseTrack(clip:StoryMotionClip,axis:StoryPoseAxis,index:number,patch:Partial<StoryMotionTrackPoint>):StoryMotionClip {
  const tracks=characterPoseTracks(clip),points=tracks[axis];if(!points[index])throw Error('请选择仍存在的轨道节点。');
  if((index===0 || index===points.length-1) && (patch.at!==undefined || patch.value!==undefined))throw Error('起止节点固定为原姿态。');
  const point={...points[index]!,...patch};return withCharacterPoseTracks(clip,{...tracks,[axis]:points.map((p,i)=>i===index?point:p)});
}
export function insertCharacterPoseTrackPoint(clip:StoryMotionClip,axis:StoryPoseAxis,at:number):StoryMotionClip {
  const tracks=characterPoseTracks(clip),points=tracks[axis];
  return withCharacterPoseTracks(clip,{...tracks,[axis]:[...points,{at,value:Number(sampleStoryMotionTrack(points,at).toFixed(axis==='scale'?5:axis==='rotation'?3:2)),easing:'ease-in-out' as const}].sort((a,b)=>a.at-b.at)});
}
/** Independent timing belongs to each borrowed dimension; untouched tracks stay byte-for-byte local. */
export function copyCharacterPoseTracks(target:StoryMotionClip,source:StoryMotionClip,parts:ReadonlySet<string>):StoryMotionTracks|undefined {
  if(!target.shape?.tracks && !source.shape?.tracks)return;
  if(!['poses','envelope','position','rotation','scale'].some(p=>parts.has(p)))return target.shape?.tracks;
  const a=characterPoseTracks(target),b=characterPoseTracks(source);
  if(parts.has('poses'))return structuredClone(b);
  const axes=STORY_POSE_AXES.filter(axis=>parts.has(axis==='x' || axis==='y'?'position':axis)),rhythm=parts.has('envelope');
  const tracks={...a};
  for(const axis of STORY_POSE_AXES){if(axes.includes(axis))tracks[axis]=structuredClone(b[axis]);else if(rhythm){if(a[axis].length!==b[axis].length)throw Error(`${POSE_TRACK_NAMES[axis]}节点数不同；只借节奏需要逐轨节点数相同，或同时借整组姿态。`);tracks[axis]=a[axis].map((p,i)=>({...p,at:b[axis][i]!.at,easing:b[axis][i]!.easing}));}}
  return tracks;
}
