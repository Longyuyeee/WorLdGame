import type {CanonicalProject,JsonObject} from "@world-studio/project-domain";
import {STORY_ENVELOPE_LIMIT,storyMotionEnvelope,storyMotionEnvelopePose,storyMotionShape,validateStoryMotionEnvelope,validateStoryMotionPose,type StoryMotionClip,type StoryMotionEnvelopePoint,type StoryMotionPose} from "@world-studio/story-language";
export type PoseAxis=keyof StoryMotionPose;
export const POSE_AXES={x:"横向位移",y:"纵向位移",rotation:"旋转角度",scale:"相对缩放"} as const;
export interface CharacterPoseRange {readonly name:string;readonly unit:"px"|"stage"|"character";readonly sourceDuration:number;readonly points:readonly (StoryMotionEnvelopePoint & {readonly pose:StoryMotionPose})[];}
export const POSE_RANGE_BYTES=16384,POSE_RANGE_LIMIT=32;
const clone=<T,>(v:T):T=>structuredClone(v),round=(v:number,p=2)=>Number(v.toFixed(p)),keys=(v:object,expected:string[])=>Object.keys(v).sort().join(",") === [...expected].sort().join(",");
const finite=(v:unknown,lo:number,hi:number,p=2)=>typeof v === "number" && Number.isFinite(v) && v>=lo && v<=hi && round(v,p) === v;
const bound=(axis:PoseAxis,unit:CharacterPoseRange["unit"])=>axis === "scale"?[.5,1.5]:axis === "rotation"?[-45,45]:unit === "px"?[-240,240]:[-100,100];
const digits=(axis:PoseAxis)=>axis === "scale"?5:axis === "rotation"?3:2;
export function validateCharacterPoseRange(value:unknown):value is CharacterPoseRange {
  if(!value || typeof value !== "object" || Array.isArray(value) || !keys(value,["name","unit","sourceDuration","points"]))return false;
  const r=value as CharacterPoseRange;
  return typeof r.name === "string" && !!r.name.trim() && r.name === r.name.trim() && r.name.length<=60 && ["px","stage","character"].includes(r.unit) && Number.isInteger(r.sourceDuration) && r.sourceDuration>=100 && r.sourceDuration<=5000 && Array.isArray(r.points) && r.points.length>=1 && r.points.length<=STORY_ENVELOPE_LIMIT-2 && r.points.every((p,i)=>p && typeof p === "object" && !Array.isArray(p) && keys(p,["at","value","easing","pose"]) && finite(p.at,0,100) && (i === 0?p.at === 0:p.at>r.points[i-1]!.at) && finite(p.value,-1,1) && ["linear","ease-in","ease-out","ease-in-out"].includes(p.easing) && validateStoryMotionPose(p.pose,r.unit === "px"?240:100));
}
export function poseRangeSelection(clip:StoryMotionClip,indices:readonly number[]):number[] {
  if(clip.shape?.tracks)throw Error('当前使用独立参数轨道，请在轨道编辑中复制取用，或明确恢复共同关键帧后再编辑区间。');
  const points=storyMotionEnvelope(clip),selected=[...indices].sort((a,b)=>a-b);
  if(!selected.length || new Set(selected).size !== selected.length || selected.some(i=>!Number.isInteger(i) || i<=0 || i>=points.length-1))throw Error("请勾选至少一个中间姿态帧；起止帧固定为原姿态。");
  return selected;
}
export function captureCharacterPoseRange(clip:StoryMotionClip,indices:readonly number[],name="动作区间"):CharacterPoseRange {
  const selected=poseRangeSelection(clip,indices),points=storyMotionEnvelope(clip),shape=storyMotionShape(clip),start=points[selected[0]!]!.at;
  const range={name:name.trim(),unit:shape.unit ?? "px",sourceDuration:clip.duration,points:selected.map(i=>({...points[i]!,at:round(points[i]!.at-start),pose:clone(storyMotionEnvelopePose(points[i]!,shape))}))};
  if(!validateCharacterPoseRange(range))throw Error("请填写1–60字的区间名称，并修正所选姿态参数。");return range;
}
const withPoints=(clip:StoryMotionClip,points:readonly StoryMotionEnvelopePoint[]):StoryMotionClip=>{
  const shape=storyMotionShape(clip);if(!validateStoryMotionEnvelope(points,(shape.unit ?? "px") === "px"?240:100))throw Error("关键帧时间不能重叠或越过起止帧，姿态数值需在有效范围内。");
  return {...clip,shape:{...shape,envelope:points}};
};
export function moveCharacterPoseRange(clip:StoryMotionClip,indices:readonly number[],timeDelta:number,axis:PoseAxis,valueDelta:number,clamp=false):StoryMotionClip {
  const selected=poseRangeSelection(clip,indices),set=new Set(selected),points=storyMotionEnvelope(clip),shape=storyMotionShape(clip),unit=shape.unit ?? "px",[lo,hi]=bound(axis,unit);
  if(!Object.hasOwn(POSE_AXES,axis) || !Number.isFinite(timeDelta) || !Number.isFinite(valueDelta))throw Error("请填写有效的时间与数值增量。");
  if(clamp){let minT=-100,maxT=100,minV=-Infinity,maxV=Infinity;for(const i of selected){if(!set.has(i-1))minT=Math.max(minT,points[i-1]!.at+.01-points[i]!.at);if(!set.has(i+1))maxT=Math.min(maxT,points[i+1]!.at-.01-points[i]!.at);const value=storyMotionEnvelopePose(points[i]!,shape)[axis];minV=Math.max(minV,lo!-value);maxV=Math.min(maxV,hi!-value);}timeDelta=Math.max(minT,Math.min(maxT,timeDelta));valueDelta=Math.max(minV,Math.min(maxV,valueDelta));}
  return withPoints(clip,points.map((p,i)=>set.has(i)?{...p,at:round(p.at+timeDelta),pose:{...storyMotionEnvelopePose(p,shape),[axis]:round(storyMotionEnvelopePose(p,shape)[axis]+valueDelta,digits(axis))}}:p));
}
export function stretchCharacterPoseRange(clip:StoryMotionClip,indices:readonly number[],percent:number):StoryMotionClip {
  const selected=poseRangeSelection(clip,indices),points=storyMotionEnvelope(clip),start=points[selected[0]!]!.at,set=new Set(selected);
  if(selected.length<2)throw Error("缩放区间时间至少需要两帧。");if(!Number.isFinite(percent) || percent<10 || percent>1000)throw Error("时间比例应为10–1000%。");
  return withPoints(clip,points.map((p,i)=>set.has(i)?{...p,at:round(start+(p.at-start)*percent/100)}:p));
}
export function editCharacterPoseRange(clip:StoryMotionClip,indices:readonly number[],action:"delete"|"mirror"|StoryMotionEnvelopePoint["easing"]):StoryMotionClip {
  const selected=new Set(poseRangeSelection(clip,indices)),points=storyMotionEnvelope(clip),shape=storyMotionShape(clip);
  if(action === "delete")return withPoints(clip,points.filter((_,i)=>!selected.has(i)));
  return withPoints(clip,points.map((p,i)=>{if(!selected.has(i))return p;if(action !== "mirror")return {...p,easing:action};const pose=storyMotionEnvelopePose(p,shape);return {...p,pose:{...pose,x:-pose.x || 0,rotation:-pose.rotation || 0}};}));
}
/** CSS cubic-bezier timing: solve time (x) before interpolating its value (y). */
function ease(t:number,e:StoryMotionEnvelopePoint["easing"]):number {if(e === "linear")return t;const [x1,y1,x2,y2]=e === "ease-in"?[.42,0,1,1]:e === "ease-out"?[0,0,.58,1]:[.42,0,.58,1],c=(a:number,b:number,u:number)=>3*(1-u)**2*u*a+3*(1-u)*u*u*b+u**3;let lo=0,hi=1;for(let i=0;i<32;i++){const u=(lo+hi)/2;if(c(x1!,x2!,u)<t)lo=u;else hi=u;}return c(y1!,y2!,(lo+hi)/2);}
export function sampleCharacterPoseFrame(clip:StoryMotionClip,at:number):StoryMotionEnvelopePoint & {pose:StoryMotionPose} {
  const points=storyMotionEnvelope(clip),shape=storyMotionShape(clip),i=Math.max(0,points.findIndex(p=>p.at>=at)-1),a=points[i]!,b=points[Math.min(i+1,points.length-1)]!,u=ease(Math.max(0,Math.min(1,(at-a.at)/(b.at-a.at))),a.easing),mix=(a:number,b:number)=>a+(b-a)*u;
  const raw=(p:StoryMotionEnvelopePoint)=>p.pose ?? {x:shape.x*p.value,y:shape.y*p.value,rotation:shape.rotation*p.value,scale:1+(shape.scale-1)*p.value};let left=raw(a),right=raw(b),x=mix(left.x,right.x),y=mix(left.y,right.y);
  if(shape.path){const progress=mix(a.pose?0:a.value,b.pose?0:b.value),routed=storyMotionEnvelopePose({at,value:progress,easing:"linear"},shape);x=(a.pose?a.pose.x*(1-u):0)+(b.pose?b.pose.x*u:0)+routed.x;y=(a.pose?a.pose.y*(1-u):0)+(b.pose?b.pose.y*u:0)+routed.y;}
  return {at,value:round(mix(a.value,b.value)),easing:a.easing,pose:{x:round(x),y:round(y),rotation:round(mix(left.rotation,right.rotation),3),scale:round(mix(left.scale,right.scale),5)}};
}
export interface PoseRangePaste {readonly mode:"replace"|"insert"|"overwrite";readonly axes:readonly PoseAxis[];readonly easing:boolean;readonly timing:boolean;readonly start:number;readonly span:number;readonly reinterpretUnit:boolean;}
export function pasteCharacterPoseRange(clip:StoryMotionClip,indices:readonly number[],range:CharacterPoseRange,options:PoseRangePaste):{clip:StoryMotionClip;indices:number[]} {
  if(!validateCharacterPoseRange(range))throw Error("来源区间参数无效，当前动作保留。");const axes=new Set(options.axes);
  if(!["replace","insert","overwrite"].includes(options.mode) || !axes.size && !options.easing && !options.timing || axes.size !== options.axes.length || [...axes].some(a=>!Object.hasOwn(POSE_AXES,a)))throw Error("请至少选择一项有效的取用内容。");
  const shape=storyMotionShape(clip),points=storyMotionEnvelope(clip),span=range.points.at(-1)!.at;
  if((axes.has("x") || axes.has("y")) && range.unit !== (shape.unit ?? "px") && !options.reinterpretUnit)throw Error("来源与目标位移单位不同；可只借旋转／缩放，或明确按目标单位解释位移数值。");
  const merge=(old:StoryMotionEnvelopePoint,p:typeof range.points[number],at=old.at)=>({...old,at,...(options.easing?{easing:p.easing}:{}),pose:{...storyMotionEnvelopePose(old,shape),...Object.fromEntries([...axes].map(a=>[a,p.pose[a]]))}});
  if(options.mode === "replace"){
    const selected=poseRangeSelection(clip,indices);if(range.points.length !== 1 && range.points.length !== selected.length)throw Error("逐帧替换需与所选帧数相同；单帧来源可重复用于多个目标。");
    if(options.timing && (selected.length<2 || span<=0 || range.points.length === 1))throw Error("取用时间分布需要两帧以上的来源和目标。");
    const start=points[selected[0]!]!.at,end=points[selected.at(-1)!]!.at,next=[...points];selected.forEach((i,n)=>{const p=range.points[range.points.length === 1?0:n]!;next[i]=merge(points[i]!,p,options.timing?round(start+(end-start)*p.at/span):points[i]!.at);});return {clip:withPoints(clip,next),indices:selected};
  }
  if(!Number.isFinite(options.start) || !Number.isFinite(options.span) || options.start<=0 || options.start>=100 || options.span<0 || options.start+options.span>=100 || range.points.length>1 && (span<=0 || options.span<.01))throw Error("粘贴区间需位于0%与100%之间；请调整开始位置或区间长度。");
  if(!axes.size && !options.easing)throw Error("插入区间请至少选一种姿态参数或缓动。");
  const incoming=range.points.map(p=>{const at=round(options.start+(span?options.span*p.at/span:0));return merge(sampleCharacterPoseFrame(clip,at),p,at);});
  const kept=options.mode === "overwrite"?points.filter((p,i)=>i === 0 || i === points.length-1 || p.at<options.start || p.at>round(options.start+options.span)):points;
  if(kept.length+incoming.length>STORY_ENVELOPE_LIMIT)throw Error(`粘贴后超过${STORY_ENVELOPE_LIMIT}帧，可改用覆盖区间或减少来源帧。`);
  if(incoming.some(p=>kept.some(q=>Math.abs(q.at-p.at)<.009)))throw Error("粘贴位置已有关键帧；请调整位置或选择覆盖这个时间范围。");
  const next=[...kept,...incoming].sort((a,b)=>a.at-b.at),result=withPoints(clip,next);return {clip:result,indices:incoming.map(p=>next.indexOf(p))};
}
export function exportCharacterPoseRange(range:CharacterPoseRange):string {if(!validateCharacterPoseRange(range))throw Error("请先填写有效的区间名称和姿态参数。");return JSON.stringify({format:"world-character-pose-range",schemaVersion:1,range},null,2);}
export function importCharacterPoseRange(text:string):CharacterPoseRange {if(new TextEncoder().encode(text).length>POSE_RANGE_BYTES)throw Error("区间文件最大16KB。");let v;try{v=JSON.parse(text);}catch{throw Error("无法读取姿态区间文件。");}if(!v || !keys(v,["format","schemaVersion","range"]) || v.format !== "world-character-pose-range" || v.schemaVersion !== 1 || !validateCharacterPoseRange(v.range))throw Error("姿态区间格式或参数无效，当前动作保留。");return clone(v.range);}
export function readCharacterPoseRanges(project:CanonicalProject):readonly CharacterPoseRange[] {const values=project.ui.preservedFields?.characterPoseRanges;if(values === undefined)return [];if(!Array.isArray(values) || values.length>POSE_RANGE_LIMIT || !values.every(validateCharacterPoseRange) || new Set(values.map(v=>v.name)).size !== values.length)throw Error("工程姿态区间库无效，请保留工程并修正。");return values;}
export function writeCharacterPoseRanges(project:CanonicalProject,values:readonly CharacterPoseRange[]):CanonicalProject {if(values.length>POSE_RANGE_LIMIT || !values.every(validateCharacterPoseRange) || new Set(values.map(v=>v.name)).size !== values.length)throw Error("最多保存32个名称不同的有效姿态区间。");return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterPoseRanges:clone(values) as unknown as JsonObject[]}}};}
