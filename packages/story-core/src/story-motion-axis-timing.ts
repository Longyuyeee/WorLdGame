import {sampleStoryMotionAxisEase,validateStoryMotionAxisEase,type StoryMotionAxisEase} from './story-motion-axis-ease';
export * from './story-motion-axis-ease';

export const STORY_TIMED_AXES=['rotation','scale','opacity'] as const;
export type StoryMotionTimedAxis=typeof STORY_TIMED_AXES[number];
export interface StoryMotionAxisPoint {readonly at:number;readonly value:number;readonly easing:StoryMotionAxisEase;readonly pose?:number;}
export interface StoryMotionAxisWindow {readonly start:number;readonly end:number;readonly easing:StoryMotionAxisPoint['easing'];readonly points?:readonly StoryMotionAxisPoint[];}
export type StoryMotionAxisTiming=Readonly<Partial<Record<StoryMotionTimedAxis,StoryMotionAxisWindow>>>;
export interface StoryMotionAxisFrame {readonly at:number;readonly value:number;readonly easing:StoryMotionAxisWindow['easing'];}
const percent=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100&&Number(n.toFixed(2))===n;
const ease=validateStoryMotionAxisEase;
export const STORY_AXIS_POSE_LIMITS={rotation:{min:-360,max:360,step:1,unit:'°'},scale:{min:.01,max:8,step:.01,unit:'×'},opacity:{min:0,max:100,step:1,unit:'%'}} as const;
export function validateStoryMotionAxisPose(axis:StoryMotionTimedAxis,value:unknown):value is number {const limit=STORY_AXIS_POSE_LIMITS[axis];return typeof value==='number'&&Number.isFinite(value)&&value>=limit.min&&value<=limit.max&&Number(value.toFixed(6))===value;}
export function validateStoryMotionAxisTiming(value:unknown,axes:readonly StoryMotionTimedAxis[]=STORY_TIMED_AXES):value is StoryMotionAxisTiming {
 if(!value||typeof value!=='object'||Array.isArray(value)||!Object.keys(value).length||Object.keys(value).some(k=>!axes.includes(k as StoryMotionTimedAxis)))return false;
 return Object.entries(value).every(([axis,v])=>v&&typeof v==='object'&&!Array.isArray(v)&&['easing,end,start','easing,end,points,start'].includes(Object.keys(v).sort().join(','))&&percent(v.start)&&percent(v.end)&&v.end>v.start&&ease(v.easing)&&(!Object.hasOwn(v,'points')||Array.isArray(v.points)&&v.points.length>=1&&v.points.length<=14&&v.points.every((p:unknown,i:number)=>{if(!p||typeof p!=='object'||Array.isArray(p)||!['at,easing,value','at,easing,pose,value'].includes(Object.keys(p).sort().join(',')))return false;const n=p as StoryMotionAxisPoint;return percent(n.at)&&n.at>0&&n.at<100&&percent(n.value)&&ease(n.easing)&&(!Object.hasOwn(n,'pose')||validateStoryMotionAxisPose(axis as StoryMotionTimedAxis,n.pose))&&(i===0||n.at>v.points[i-1].at);}))); 
}
export const serializeStoryMotionAxisTiming=(value:StoryMotionAxisTiming)=>STORY_TIMED_AXES.filter(axis=>value[axis]).map(axis=>{const w=value[axis]!;return `${axis}:${w.start},${w.end},${w.easing}${w.points?.map(p=>`/${p.at},${p.value},${p.easing}${p.pose===undefined?'':`,${p.pose}`}`).join('')??''}`;}).join('~');
export function readStoryMotionAxisTiming(raw:unknown,axes:readonly StoryMotionTimedAxis[]=STORY_TIMED_AXES):StoryMotionAxisTiming|undefined {
 if(typeof raw!=='string'||raw.length>4096)return;
 const result:Partial<Record<StoryMotionTimedAxis,StoryMotionAxisWindow>>={};
 for(const row of raw.split('~')){const [axis,data,...extra]=row.split(':');if(extra.length||!axes.includes(axis as StoryMotionTimedAxis)||Object.hasOwn(result,axis!)||!data)return;const parts=data.split('/');if(parts.length>15)return;const values=parts.map(part=>part.split(','));if(values.some((v,i)=>(v.length!==3&&(i===0||v.length!==4))||v.slice(0,2).some(n=>!/^(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(n))||v.length===4&&!/^-?(?:0|[1-9]\d*)(?:\.\d{1,6})?$/u.test(v[3]!)))return;const first=values[0]!;result[axis as StoryMotionTimedAxis]={start:Number(first[0]),end:Number(first[1]),easing:first[2] as StoryMotionAxisWindow['easing'],...(values.length>1?{points:values.slice(1).map(v=>({at:Number(v[0]),value:Number(v[1]),easing:v[2] as StoryMotionAxisWindow['easing'],...(v.length===4?{pose:Number(v[3])}:{})}))}:{})};}
 return validateStoryMotionAxisTiming(result,axes)?result:undefined;
}
/** Windows remap each actual traversal; hold before start and after completion. */
function axisFrames(phase:'entrance'|'idle'|'exit',kind:string,window:StoryMotionAxisWindow,scalar:(v:number)=>number,pointValue:(v:number,w:number,p:StoryMotionAxisPoint,first:number,direction:number)=>number):StoryMotionAxisFrame[]{
 if(!STORY_TIMED_AXES.some(axis=>validateStoryMotionAxisTiming({[axis]:window})))throw Error('独立时点或姿态无效，完成需晚于开始，并选择有效缓动。');
 const anchors=phase==='entrance'?[[0,1],[100,0]]:phase==='exit'?[[0,0],[100,1]]:kind==='sway'?[[0,0],[25,1],[75,-1],[100,0]]:[[0,0],[50,1],[100,0]],frames=new Map<number,StoryMotionAxisFrame>();
 const put=(at:number,value:number,easing:StoryMotionAxisWindow['easing'])=>frames.set(Number(at.toFixed(6)),{at:Number(at.toFixed(6)),value,easing});
 for(let i=0;i<anchors.length-1;i++){const [a,v]=anchors[i]!,[b,w]=anchors[i+1]!,span=b!-a!;put(a!,scalar(v!),'linear');put(a!+span*window.start/100,scalar(v!),window.easing);for(const p of window.points??[])put(a!+span*(window.start+(window.end-window.start)*p.at/100)/100,pointValue(v!,w!,p,anchors[0]![1]!,anchors[1]![1]!-anchors[0]![1]!),p.easing);put(a!+span*window.end/100,scalar(w!),'linear');put(b!,scalar(w!),'linear');}
 return [...frames.values()].sort((a,b)=>a.at-b.at);
}
export function storyMotionAxisFrames(phase:'entrance'|'idle'|'exit',kind:string,window:StoryMotionAxisWindow):StoryMotionAxisFrame[]{return axisFrames(phase,kind,window,v=>v,(v,w,p)=>v+(w-v)*p.value/100);}
/** Independent values describe the first traversal. Return/mirror legs repeat its signed displacement. */
export function storyMotionAxisPoseFrames(phase:'entrance'|'idle'|'exit',kind:string,window:StoryMotionAxisWindow,axis:StoryMotionTimedAxis,amplitude:number):StoryMotionAxisFrame[]{
 if(!validateStoryMotionAxisTiming({[axis]:window})||!Number.isFinite(amplitude))throw Error('独立姿态或阶段幅度无效。');
 const scalar=(v:number)=>axis==='opacity'?(1-v)*100:axis==='rotation'?amplitude*v:1+(amplitude-1)*v,limit=STORY_AXIS_POSE_LIMITS[axis],bound=(v:number)=>axis==='rotation'?v:Math.max(limit.min,Math.min(limit.max,v));
 return axisFrames(phase,kind,window,v=>bound(scalar(v)),(v,w,p,first,direction)=>bound(p.pose===undefined?scalar(v+(w-v)*p.value/100):scalar(v)+(w-v)/direction*(p.pose-scalar(first))));
}
export function sampleStoryMotionAxisFrames(frames:readonly StoryMotionAxisFrame[],at:number){
 if(at<=0)return frames[0]!.value;if(at>=100)return frames.at(-1)!.value;
 const index=frames.findIndex(f=>f.at>=at),a=frames[index-1]!,b=frames[index]!;return a.value+(b.value-a.value)*sampleStoryMotionAxisEase((at-a.at)/(b.at-a.at),a.easing);
}
