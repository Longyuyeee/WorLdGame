import { storyMotionPathSegments,type StoryMotionExitPath,type StoryMotionPathNode } from "@world-studio/story-language";
import { editCharacterPathLeg } from "./character-path-route";
import type { ExitPathPoint } from "./character-exit-path";
export type CharacterPathTangentMode=NonNullable<StoryMotionPathNode["tangent"]>;
export const CHARACTER_TANGENT_LABELS={corner:"折角 · 独立",smooth:"平滑 · 保留各自长度",symmetric:"对称 · 两侧等长"} as const;
type Point={x:number;y:number};
const round=(v:number)=>Number(v.toFixed(2)),length=(p:Point)=>Math.hypot(p.x,p.y),subtract=(a:Point,b:Point):Point=>({x:a.x-b.x,y:a.y-b.y});
const rayLimit=(at:Point,v:Point,limit:number)=>Math.max(0,Math.min(...(["x","y"] as const).map(key=>v[key]>0?(limit-at[key])/v[key]:v[key]<0?(-limit-at[key])/v[key]:Infinity)));
const onRay=(at:Point,v:Point,n:number):Point=>({x:round(at.x+v.x*n),y:round(at.y+v.y*n)});
export function characterPathJoin(path:StoryMotionExitPath,index:number,point:ExitPathPoint):number|null {const join=point === "control1"?index-1:index;return join>=0 && join<(path.via?.length ?? 0)?join:null;}
function pair(path:StoryMotionExitPath,join:number,reference:"incoming"|"outgoing",limit:number):StoryMotionExitPath {
  const at=path.via?.[join],next=storyMotionPathSegments(path)[join+1];if(!at || !next || !at.tangent || at.tangent === "corner")return path;
  const incoming={x:at.control2X,y:at.control2Y},outgoing={x:next.control1X,y:next.control1Y},ref=reference === "incoming"?incoming:outgoing,other=reference === "incoming"?outgoing:incoming;
  if(![at.x,at.y,ref.x,ref.y,other.x,other.y].every(Number.isFinite))return path;
  const v=subtract(ref,at),size=length(v);if(size<1e-8){if(at.tangent !== "symmetric")return path;return editCharacterPathLeg(editCharacterPathLeg(path,join,{control2X:at.x,control2Y:at.y}),join+1,{control1X:at.x,control1Y:at.y});}
  const direction={x:v.x/size,y:v.y/size},opposite={x:-direction.x,y:-direction.y},aLimit=rayLimit(at,direction,limit),bLimit=rayLimit(at,opposite,limit);
  const aLength=Math.min(size,aLimit,at.tangent === "symmetric"?bLimit:Infinity),bLength=at.tangent === "symmetric"?aLength:Math.min(length(subtract(other,at)),bLimit),a=onRay(at,direction,aLength),b=onRay(at,opposite,bLength);
  const left=reference === "incoming"?a:b,right=reference === "incoming"?b:a;
  return editCharacterPathLeg(editCharacterPathLeg(path,join,{control2X:left.x,control2Y:left.y}),join+1,{control1X:right.x,control1Y:right.y});
}
export function setCharacterPathTangent(path:StoryMotionExitPath,join:number,mode:CharacterPathTangentMode,limit:number,reference:"incoming"|"outgoing"="incoming"):StoryMotionExitPath {
  if(!path.via?.[join])return path;
  const next={...path,via:path.via.map((node,i)=>{if(i !== join)return node;const {tangent:_mode,...rest}=node;return mode === "corner"?rest:{...rest,tangent:mode};})};return pair(next,join,reference,limit);
}
/** One operation updates the selected point and only its explicitly linked neighbours. */
export function editCharacterPathGeometry(path:StoryMotionExitPath,index:number,point:ExitPathPoint,x:number,y:number,limit:number):StoryMotionExitPath {
  const selected=storyMotionPathSegments(path)[index];if(!selected)return path;
  let next=editCharacterPathLeg(path,index,point === "end"?{x,y}:point === "control1"?{control1X:x,control1Y:y}:{control2X:x,control2Y:y});
  if(![x,y].every(Number.isFinite) || Math.abs(x)>limit || Math.abs(y)>limit)return next;
  const join=characterPathJoin(path,index,point);
  if(join === null || !path.via![join]!.tangent || path.via![join]!.tangent === "corner")return next;
  if(point === "end"){
    const dx=x-selected.x,dy=y-selected.y,nextPart=storyMotionPathSegments(path)[index+1]!;
    next=editCharacterPathLeg(next,index,{control2X:round(selected.control2X+dx),control2Y:round(selected.control2Y+dy)});
    next=editCharacterPathLeg(next,index+1,{control1X:round(nextPart.control1X+dx),control1Y:round(nextPart.control1Y+dy)});
  }
  return pair(next,join,point === "control1"?"outgoing":"incoming",limit);
}
export function editCharacterPathPatch(path:StoryMotionExitPath,index:number,patch:StoryMotionExitPath,limit:number):StoryMotionExitPath {
  const original=storyMotionPathSegments(path)[index]!;let next=path;
  for(const [point,a,b] of [["end","x","y"],["control1","control1X","control1Y"],["control2","control2X","control2Y"]] as const)if(!Object.is(original[a],patch[a]) || !Object.is(original[b],patch[b]))next=editCharacterPathGeometry(next,index,point,patch[a],patch[b],limit);
  return next;
}
export function straightenCharacterPathLeg(path:StoryMotionExitPath,index:number,limit:number):StoryMotionExitPath {
  const p=storyMotionPathSegments(path)[index];if(!p)return path;
  return editCharacterPathPatch(path,index,{x:p.x,y:p.y,control1X:round(p.fromX+(p.x-p.fromX)/3),control1Y:round(p.fromY+(p.y-p.fromY)/3),control2X:round(p.fromX+(p.x-p.fromX)*2/3),control2Y:round(p.fromY+(p.y-p.fromY)*2/3)},limit);
}
export function smoothCharacterPathNode(path:StoryMotionExitPath,join:number,limit:number):StoryMotionExitPath {
  const parts=storyMotionPathSegments(path),node=parts[join],after=parts[join+1];if(!node || !after)return path;
  const at={x:node.x,y:node.y},before={x:node.fromX,y:node.fromY},end={x:after.x,y:after.y};let direction=subtract(end,before);
  if(length(direction)<1e-8)direction=subtract(at,before);if(length(direction)<1e-8)direction=subtract(end,at);const distance=length(direction);if(distance<1e-8)direction={x:1,y:0};else direction={x:direction.x/distance,y:direction.y/distance};
  const opposite={x:-direction.x,y:-direction.y},incoming=onRay(at,opposite,Math.min(length(subtract(at,before))/3,rayLimit(at,opposite,limit))),outgoing=onRay(at,direction,Math.min(length(subtract(end,at))/3,rayLimit(at,direction,limit)));
  return editCharacterPathLeg(editCharacterPathLeg(path,join,{tangent:"smooth",control2X:incoming.x,control2Y:incoming.y}),join+1,{control1X:outgoing.x,control1Y:outgoing.y});
}
export function smoothCharacterPath(path:StoryMotionExitPath,limit:number):StoryMotionExitPath {
  let next=path;for(let i=0;i<(path.via?.length ?? 0);i++)next=smoothCharacterPathNode(next,i,limit);
  const parts=storyMotionPathSegments(next),first=parts[0]!,last=parts.at(-1)!;
  next=editCharacterPathLeg(next,0,{control1X:round(first.x/3),control1Y:round(first.y/3)});
  return editCharacterPathLeg(next,parts.length-1,{control2X:round(last.fromX+(last.x-last.fromX)*2/3),control2Y:round(last.fromY+(last.y-last.fromY)*2/3)});
}
