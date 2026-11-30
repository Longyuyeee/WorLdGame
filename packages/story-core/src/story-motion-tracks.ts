import type {StoryMotionEnvelopePoint,StoryMotionPose} from './story-motion-envelope';
export const STORY_POSE_AXES=['x','y','rotation','scale'] as const;
export type StoryPoseAxis=typeof STORY_POSE_AXES[number];
export interface StoryMotionTrackPoint {readonly at:number;readonly value:number;readonly easing:StoryMotionEnvelopePoint['easing'];}
export type StoryMotionTracks=Readonly<Record<StoryPoseAxis,readonly StoryMotionTrackPoint[]>>;
export const STORY_TRACK_LIMIT=12;
const easings=['linear','ease-in','ease-out','ease-in-out'];
export function validateStoryMotionTracks(value:unknown,limit=240):value is StoryMotionTracks {
  if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).sort().join(',')!=='rotation,scale,x,y')return false;
  return STORY_POSE_AXES.every(axis=>{
    const points=(value as StoryMotionTracks)[axis],lo=axis==='scale'?.5:axis==='rotation'?-45:-limit,hi=axis==='scale'?1.5:axis==='rotation'?45:limit,d=axis==='scale'?5:axis==='rotation'?3:2;
    return Array.isArray(points) && points.length>=2 && points.length<=STORY_TRACK_LIMIT && points.every((p,i)=>p && typeof p==='object' && !Array.isArray(p) && Object.keys(p).sort().join(',')==='at,easing,value' && typeof p.at==='number' && Number.isFinite(p.at) && p.at>=0 && p.at<=100 && Number(p.at.toFixed(2))===p.at && (i===0?p.at===0:p.at>points[i-1].at) && (i!==points.length-1 || p.at===100) && typeof p.value==='number' && Number.isFinite(p.value) && p.value>=lo && p.value<=hi && Number(p.value.toFixed(d))===p.value && easings.includes(p.easing) && (i!==0 && i!==points.length-1 || p.value===(axis==='scale'?1:0)));
  });
}
export const serializeStoryMotionTracks=(tracks:StoryMotionTracks)=>STORY_POSE_AXES.map(axis=>`${axis}:${tracks[axis].map(p=>[p.at,p.value,p.easing].join(',')).join('/')}`).join('~');
export function readStoryMotionTracks(raw:unknown,limit=240):StoryMotionTracks|undefined {
  if(typeof raw!=='string' || raw.length>8192)return;
  const rows=raw.split('~');if(rows.length!==4)return;
  const result:Partial<Record<StoryPoseAxis,unknown>>={};
  for(const row of rows){const [axis,data,...extra]=row.split(':');if(extra.length || !STORY_POSE_AXES.includes(axis as StoryPoseAxis) || Object.hasOwn(result,axis!) || !data)return;
    result[axis as StoryPoseAxis]=data.split('/').map(part=>{const f=part.split(',');return f.length===3 && f.slice(0,2).every(n=>/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(n))?{at:Number(f[0]),value:Number(f[1]),easing:f[2]}:null;});
  }
  return validateStoryMotionTracks(result,limit)?result:undefined;
}
/** Solve CSS cubic-bezier x(t) before evaluating y(t), including asymmetric ease-in/out. */
export function storyMotionTrackEase(t:number,easing:StoryMotionTrackPoint['easing']):number {
  if(easing==='linear' || t<=0 || t>=1)return Math.max(0,Math.min(1,t));
  const [x1,y1,x2,y2]=easing==='ease-in'?[.42,0,1,1]:easing==='ease-out'?[0,0,.58,1]:[.42,0,.58,1],bezier=(q:number,a:number,b:number)=>3*(1-q)**2*q*a+3*(1-q)*q*q*b+q**3;
  let low=0,high=1;for(let i=0;i<36;i++){const mid=(low+high)/2;if(bezier(mid,x1!,x2!)<t)low=mid;else high=mid;}return bezier((low+high)/2,y1!,y2!);
}
export function sampleStoryMotionTrack(points:readonly StoryMotionTrackPoint[],at:number):number {
  if(at<=0)return points[0]!.value;if(at>=100)return points.at(-1)!.value;
  const index=points.findIndex(p=>p.at>=at),a=points[index-1]!,b=points[index]!;return a.value+(b.value-a.value)*storyMotionTrackEase((at-a.at)/(b.at-a.at),a.easing);
}
export const sampleStoryMotionTracks=(tracks:StoryMotionTracks,at:number):StoryMotionPose=>Object.fromEntries(STORY_POSE_AXES.map(axis=>[axis,sampleStoryMotionTrack(tracks[axis],at)])) as unknown as StoryMotionPose;
