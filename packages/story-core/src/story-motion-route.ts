export const STORY_PATH_SEGMENT_LIMIT=6;
export const STORY_PATH_EASINGS=["linear","accelerate","decelerate","smooth"] as const;
export type StoryMotionPathEasing=typeof STORY_PATH_EASINGS[number];
const validEasing=(value:unknown)=>value === undefined || typeof value === "string" && STORY_PATH_EASINGS.includes(value as StoryMotionPathEasing);
export function storyMotionPathEase(progress:number,easing:StoryMotionPathEasing="linear"):number {const t=Math.max(0,Math.min(1,progress));return easing === "accelerate"?t*t:easing === "decelerate"?1-(1-t)*(1-t):easing === "smooth"?t*t*(3-2*t):t;}
interface CurveControls { readonly control1X:number;readonly control1Y:number;readonly control2X:number;readonly control2Y:number; }
export interface StoryMotionPathNode extends CurveControls { readonly x:number;readonly y:number;readonly time:number;readonly hold:number;readonly tangent?:"corner"|"smooth"|"symmetric";readonly easing?:StoryMotionPathEasing; }
export interface StoryMotionCurve extends CurveControls { readonly time?:number;readonly hold?:number;readonly easing?:StoryMotionPathEasing;readonly via?:readonly StoryMotionPathNode[]; }
export type StoryMotionPath=StoryMotionCurve & {readonly x:number;readonly y:number};
const geometry=["x","y","control1X","control1Y","control2X","control2Y"] as const;
const number=(v:unknown,min:number,max:number)=>typeof v === "number" && Number.isFinite(v) && v>=min && v<=max && Number(v.toFixed(2)) === v;
const decimal=(v:unknown,min:number,max:number)=>typeof v === "string" && /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(v) && number(Number(v),min,max);
/** Strict imported configuration, including nested nodes; no unknown keys are discarded. */
export function validateStoryMotionCurve(value:unknown,limit:number,withEndpoint=false):value is StoryMotionCurve {
  if(!value || typeof value !== "object" || Array.isArray(value))return false;
  const p=value as Record<string,unknown>,required=withEndpoint?geometry:geometry.slice(2);
  if(Object.keys(p).some(key=>![...required,"time","hold","via","easing"].includes(key)) || required.some(key=>!number(p[key],-limit,limit)) || !validEasing(p.easing))return false;
  if(p.time !== undefined && !number(p.time,.01,100) || p.hold !== undefined && !number(p.hold,0,100))return false;
  return p.via === undefined || Array.isArray(p.via) && p.via.length>=1 && p.via.length<STORY_PATH_SEGMENT_LIMIT && p.via.every(node=>node && typeof node === "object" && !Array.isArray(node) && Object.keys(node).filter(key=>key !== "tangent" && key !== "easing").sort().join(",") === "control1X,control1Y,control2X,control2Y,hold,time,x,y" && (node.tangent === undefined || typeof node.tangent === "string" && ["corner","smooth","symmetric"].includes(node.tangent)) && validEasing(node.easing) && geometry.every(key=>number(node[key],-limit,limit)) && number(node.time,.01,100) && number(node.hold,0,100));
}
export function readStoryMotionRoute(values:Readonly<Record<string,unknown>>,prefix:string):Pick<StoryMotionCurve,"time"|"hold"|"via"|"easing"> {
  const nodes=values[`${prefix}PathNodes`];
  return {...(values[`${prefix}PathTime`] === undefined?{}:{time:Number(values[`${prefix}PathTime`])}),...(values[`${prefix}PathHold`] === undefined?{}:{hold:Number(values[`${prefix}PathHold`])}),...(values[`${prefix}PathEasing`] === undefined?{}:{easing:values[`${prefix}PathEasing`] as StoryMotionPathEasing}),...(nodes === undefined?{}:{via:String(nodes).split("/").map(row=>{const fields=row.split(","),[x,y,control1X,control1Y,control2X,control2Y,time,hold]=fields.slice(0,8).map(Number);return {x:x!,y:y!,control1X:control1X!,control1Y:control1Y!,control2X:control2X!,control2Y:control2Y!,time:time!,hold:hold!,...(fields.length>8 && fields[8] !== ""?{tangent:fields[8] as NonNullable<StoryMotionPathNode["tangent"]>}:{}),...(fields.length>9?{easing:fields[9] as StoryMotionPathEasing}:{})};})})};
}
export function storyMotionRouteError(values:Readonly<Record<string,unknown>>,prefix:string,limit:number):string|undefined {
  const keys=["PathTime","PathHold","PathNodes","PathEasing"].map(key=>`${prefix}${key}`);
  if(!keys.some(key=>values[key] !== undefined))return;
  if(values[`${prefix}Path`] !== "bezier")return "路径节点和用时需要先启用曲线路径";
  if(!validEasing(values[keys[3]!]))return "路径段缓动无效";
  if(values[keys[0]!] !== undefined && !decimal(values[keys[0]!],.01,100) || values[keys[1]!] !== undefined && !decimal(values[keys[1]!],0,100))return "移动份数应为0.01–100，停留份数应为0–100，最多两位小数";
  const raw=values[keys[2]!];
  if(raw !== undefined && (typeof raw !== "string" || raw.length>2048 || raw.split("/").length<1 || raw.split("/").length>=STORY_PATH_SEGMENT_LIMIT || raw.split("/").some(row=>{const fields=row.split(",");return ![8,9,10].includes(fields.length) || fields.slice(0,8).some((v,i)=>!decimal(v,i<6?-limit:i === 6?.01:0,i<6?limit:100)) || fields.length>=9 && !(fields.length === 10 && fields[8] === "") && !["corner","smooth","symmetric"].includes(fields[8]!) || fields.length === 10 && !validEasing(fields[9]);})))return "路径最多6段，中间节点需包含完整坐标、移动／停留份数，以及可选的有效切线模式与段内缓动";
}
export function storyMotionRouteParameters(path:StoryMotionCurve,prefix:string):Record<string,string> {
  return {...(path.time === undefined?{}:{[`${prefix}PathTime`]:String(path.time)}),...(path.hold === undefined?{}:{[`${prefix}PathHold`]:String(path.hold)}),...(path.easing === undefined?{}:{[`${prefix}PathEasing`]:path.easing}),...(path.via === undefined?{}:{[`${prefix}PathNodes`]:serializeStoryMotionNodes(path.via)})};
}
export const serializeStoryMotionNodes=(nodes:readonly StoryMotionPathNode[])=>nodes.map(p=>[p.x,p.y,p.control1X,p.control1Y,p.control2X,p.control2Y,p.time,p.hold,...(p.tangent || p.easing?[p.tangent ?? ""]:[]),...(p.easing?[p.easing]:[])].join(",")).join("/");
/** Normalized path progress allocates movement and endpoint dwell by relative time shares. */
export function storyMotionPathSegments(path:StoryMotionPath) {
  const nodes:StoryMotionPathNode[]=[...(path.via ?? []),{x:path.x,y:path.y,control1X:path.control1X,control1Y:path.control1Y,control2X:path.control2X,control2Y:path.control2Y,time:path.time ?? 1,hold:path.hold ?? 0,...(path.easing?{easing:path.easing}:{})}];
  const total=nodes.reduce((sum,p)=>sum+p.time+p.hold,0);let cursor=0,fromX=0,fromY=0;
  return nodes.map(node=>{const start=cursor/total,end=(cursor+node.time)/total;cursor+=node.time+node.hold;const segment={...node,fromX,fromY,start,end,holdEnd:cursor/total};fromX=node.x;fromY=node.y;return segment;});
}
export function storyMotionPathPoint(path:StoryMotionPath,progress:number):{x:number;y:number} {
  const t=Math.max(0,Math.min(1,progress)),segments=storyMotionPathSegments(path),s=segments.find(s=>t<=s.holdEnd) ?? segments.at(-1)!;
  const u=storyMotionPathEase((t-s.start)/(s.end-s.start),s.easing),q=1-u;
  const coordinate=(from:number,a:number,b:number,end:number)=>q*q*q*from+3*q*q*u*a+3*q*u*u*b+u*u*u*end;
  return {x:coordinate(s.fromX,s.control1X,s.control2X,s.x),y:coordinate(s.fromY,s.control1Y,s.control2Y,s.y)};
}
