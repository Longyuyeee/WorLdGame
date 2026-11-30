import {storyMotionEnvelope,storyMotionEnvelopePose,storyMotionShape,type StoryMotionClip,type StoryMotionEnvelopePoint} from "@world-studio/story-language";
/** Copy timing without silently borrowing the source's absolute per-frame geometry. */
export function copyCharacterFrameTiming(target:StoryMotionClip,source:StoryMotionClip):readonly StoryMotionEnvelopePoint[]|undefined {
  if(target.shape?.tracks || source.shape?.tracks)return target.shape?.envelope;
  const incoming=storyMotionEnvelope(source),old=storyMotionEnvelope(target);
  if(old.some(p=>p.pose)){
    if(incoming.length !== old.length)throw Error("逐帧姿态的帧数不同；请同时取用整组姿态与节奏，或先调整帧数。");
    return incoming.map(({pose:_pose,...p},i)=>({...p,pose:storyMotionEnvelopePose(old[i]!,storyMotionShape(target))}));
  }
  return source.shape?.envelope?.map(({pose:_pose,...p})=>p);
}
export function copyCharacterFrameGeometry(target:StoryMotionClip,source:StoryMotionClip,parts:ReadonlySet<string>):readonly StoryMotionEnvelopePoint[]|undefined {
  if(target.shape?.tracks || source.shape?.tracks)return parts.has('poses')?source.shape?.envelope:target.shape?.envelope;
  const old=storyMotionEnvelope(target),incoming=storyMotionEnvelope(source),all=parts.has("poses"),a=storyMotionShape(target),b=storyMotionShape(source);
  if(all)return incoming.map(p=>({...p,pose:storyMotionEnvelopePose(p,b)}));
  if(![...old,...incoming].some(p=>p.pose) || !["position","rotation","scale"].some(k=>parts.has(k)))return target.shape?.envelope;
  if(old.length !== incoming.length)throw Error("逐帧姿态的帧数不同；请取用整组姿态与节奏，或先调整帧数。");
  return old.map((p,i)=>{const from=storyMotionEnvelopePose(incoming[i]!,b),pose=storyMotionEnvelopePose(p,a);return {...p,pose:{...pose,...(parts.has("position")?{x:from.x,y:from.y}:{}),...(parts.has("rotation")?{rotation:from.rotation}:{}),...(parts.has("scale")?{scale:from.scale}:{})}};});
}
