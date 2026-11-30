import { memo } from "react";
import { storyMotionPathSegments, storyMotionReactionSteps, storyMotionShape, type StoryMotionClip, type StoryMotionExitPath } from "@world-studio/story-language";
import type { CharacterMotionFragment } from "./character-motion-fragments";

const names:Record<string,string>={none:"静止",breathe:"呼吸",float:"浮动",sway:"摇摆",nod:"点头",shake:"轻颤",pulse:"强调","fade-in":"柔和入场","rise-in":"轻步入场","fade-out":"柔和淡出","slide-out":"移出并淡出","shrink-out":"缩小离开"};
export function characterFragmentClips(f:CharacterMotionFragment) {
  if(f.phase === "exit"){const e=f.motion.composition!.exit!;return [{kind:e.kind,duration:e.duration,repeat:1,delay:f.delay,path:e.path ?? {x:(e.direction === "left"?-1:e.direction === "right"?1:0)*e.distance,y:(e.direction === "up"?-1:e.direction === "down"?1:0)*e.distance,control1X:0,control1Y:0,control2X:0,control2Y:0},unit:e.unit,rotation:0,scale:e.scale,strength:e.strength}];}
  const clips=f.phase === "reaction"?storyMotionReactionSteps(f.motion):[{clip:f.phase === "idle"?f.motion:f.motion.composition!.entrance!,delay:0}];
  return clips.map(({clip,delay},i)=>{const s=storyMotionShape(clip as StoryMotionClip);return {kind:clip.kind,duration:clip.duration,repeat:clip.repeat,delay:i === 0?f.delay:delay,path:{x:s.x,y:s.y,...(s.path ?? {control1X:s.x/3,control1Y:s.y/3,control2X:s.x*2/3,control2Y:s.y*2/3})},unit:s.unit,rotation:s.rotation,scale:s.scale,strength:1};});
}
export function characterFragmentDescription(f:CharacterMotionFragment) {
  return characterFragmentClips(f).map(c=>`${names[c.kind] ?? c.kind} · ${c.duration}ms${c.repeat>1?` × ${c.repeat}`:""} · ${c.path.via?`${c.path.via.length+1}段路径`:"单段"}`).join(" / ")+(f.phase === "idle" && f.motion.loop?" · 循环":"");
}
/** Static normalized trajectory, not a simulated actor. Each reaction has its own origin. */
export const CharacterFragmentPreview=memo(function CharacterFragmentPreview({fragment}:{fragment:CharacterMotionFragment}) {
  const clips=characterFragmentClips(fragment),width=240/clips.length;
  return <svg className="character-fragment-preview" role="img" aria-label={`动作路径示意：${fragment.name}`} viewBox="0 0 240 86">
    {clips.map((clip,i)=>{const path=clip.path as StoryMotionExitPath,segments=storyMotionPathSegments(path),fy=clip.unit === "stage"?.5625:1,all=[{x:0,y:0},...segments.flatMap(p=>[{x:p.x,y:p.y},{x:p.control1X,y:p.control1Y},{x:p.control2X,y:p.control2Y}])],xs=all.map(p=>p.x),ys=all.map(p=>p.y*fy),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),scale=Math.min((width-18)/Math.max(maxX-minX,6),42/Math.max(maxY-minY,6)),x=(v:number)=>i*width+width/2+(v-(minX+maxX)/2)*scale,y=(v:number)=>29+(v*fy-(minY+maxY)/2)*scale,d=segments.map(p=>`M${x(p.fromX)} ${y(p.fromY)} C${x(p.control1X)} ${y(p.control1Y)} ${x(p.control2X)} ${y(p.control2Y)} ${x(p.x)} ${y(p.y)}`).join(" ");
      return <g key={i}><path className="fragment-preview-route" d={d}/><circle className="fragment-preview-origin" cx={x(0)} cy={y(0)} r="3"/><circle className="fragment-preview-end" cx={x(path.x)} cy={y(path.y)} r="3"/>{segments.slice(0,-1).map((p,j)=><circle className="fragment-preview-node" key={j} cx={x(p.x)} cy={y(p.y)} r="2"/>)}<text x={i*width+width/2} y="65" textAnchor="middle">{clips.length>1?`${i+1} · `:""}{names[clip.kind] ?? clip.kind}</text><text className="fragment-preview-time" x={i*width+width/2} y="79" textAnchor="middle">{clip.duration}ms{clip.repeat>1?` × ${clip.repeat}`:""}</text></g>;})}
  </svg>;
});
