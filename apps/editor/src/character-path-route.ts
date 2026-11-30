import { STORY_PATH_SEGMENT_LIMIT,storyMotionPathSegments,type StoryMotionCurve,type StoryMotionExitPath,type StoryMotionPathNode } from "@world-studio/story-language";
const round=(v:number)=>Number(v.toFixed(2));
const nodes=(path:StoryMotionExitPath):StoryMotionPathNode[]=>[...(path.via ?? []),{x:path.x,y:path.y,control1X:path.control1X,control1Y:path.control1Y,control2X:path.control2X,control2Y:path.control2Y,time:path.time ?? 1,hold:path.hold ?? 0,...(path.easing?{easing:path.easing}:{})}];
function rebuild(path:StoryMotionExitPath,parts:readonly StoryMotionPathNode[]):StoryMotionExitPath {const {via:_via,...base}=path,last=parts.at(-1)!;return {...base,...last,...(parts.length>1?{via:parts.slice(0,-1)}:{})};}
export function editCharacterPathLeg(path:StoryMotionExitPath,index:number,patch:Partial<StoryMotionPathNode>):StoryMotionExitPath {
  if(index === (path.via?.length ?? 0))return {...path,...patch};
  return {...path,via:path.via!.map((node,i)=>i === index?{...node,...patch}:node)};
}
/** Splitting preserves geometry and time shares; local easing resets to linear on both halves. */
export function insertCharacterPathNode(path:StoryMotionExitPath,index:number):StoryMotionExitPath {
  const parts=nodes(path),s=storyMotionPathSegments(path)[index];if(!s || parts.length>=STORY_PATH_SEGMENT_LIMIT || s.time<.02)throw Error("最多6段；分割前请将本段移动份数设为至少0.02。");
  const mid=(a:{x:number;y:number},b:{x:number;y:number})=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const a={x:s.fromX,y:s.fromY},b={x:s.control1X,y:s.control1Y},c={x:s.control2X,y:s.control2Y},d={x:s.x,y:s.y},ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),p=mid(abc,bcd),time=round(s.time/2);
  parts.splice(index,1,{x:round(p.x),y:round(p.y),control1X:round(ab.x),control1Y:round(ab.y),control2X:round(abc.x),control2Y:round(abc.y),time,hold:0,tangent:"symmetric",easing:"linear"},{x:s.x,y:s.y,control1X:round(bcd.x),control1Y:round(bcd.y),control2X:round(cd.x),control2Y:round(cd.y),time:round(s.time-time),hold:s.hold,easing:"linear",...(s.tangent?{tangent:s.tangent}:{})});
  return rebuild(path,parts);
}
export function removeCharacterPathNode(path:StoryMotionExitPath,index:number):StoryMotionExitPath {
  const parts=nodes(path);if(index<0 || index>=parts.length-1)throw Error("最终端点与幅度联动，请删除中间节点。");
  const removed=parts.splice(index,1)[0]!;parts[index]={...parts[index]!,control1X:removed.control1X,control1Y:removed.control1Y};return rebuild(path,parts);
}
export function mirrorCharacterPath<T extends StoryMotionCurve>(path:T):T {return {...path,control1X:-path.control1X,control1Y:-path.control1Y,control2X:-path.control2X,control2Y:-path.control2Y,...(path.via?{via:path.via.map(p=>({...p,x:-p.x,y:-p.y,control1X:-p.control1X,control1Y:-p.control1Y,control2X:-p.control2X,control2Y:-p.control2Y}))}:{})};}
export function characterPathKey(path:StoryMotionCurve|undefined):unknown {return path?[path.control1X,path.control1Y,path.control2X,path.control2Y,path.time ?? 1,path.hold ?? 0,path.easing ?? "linear",path.via?.map(p=>[p.x,p.y,p.control1X,p.control1Y,p.control2X,p.control2Y,p.time,p.hold,p.tangent ?? "corner",p.easing ?? "linear"]) ?? []]:null;}
