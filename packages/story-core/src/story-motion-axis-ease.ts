import {storyMotionTrackEase} from './story-motion-tracks';
export type StoryMotionAxisEase='linear'|'ease-in'|'ease-out'|'ease-in-out'|`curve(${number}|${number}|${number}|${number})`;
export type StoryMotionAxisBezier=readonly [number,number,number,number];
const presets={linear:[0,0,1,1],'ease-in':[.42,0,1,1],'ease-out':[0,0,.58,1],'ease-in-out':[.42,0,.58,1]} as const;
export function readStoryMotionAxisBezier(value:unknown):StoryMotionAxisBezier|undefined {
 if(typeof value!=='string')return;
 if(Object.hasOwn(presets,value))return presets[value as keyof typeof presets];
 const match=/^curve\(((?:0|1)(?:\.\d{1,3})?)\|((?:0|1)(?:\.\d{1,3})?)\|((?:0|1)(?:\.\d{1,3})?)\|((?:0|1)(?:\.\d{1,3})?)\)$/u.exec(value);
 if(!match)return;const points=match.slice(1).map(Number);return points.every(v=>v>=0&&v<=1)?points as unknown as StoryMotionAxisBezier:undefined;
}
export const validateStoryMotionAxisEase=(value:unknown):value is StoryMotionAxisEase=>!!readStoryMotionAxisBezier(value);
export function makeStoryMotionAxisEase(points:readonly number[]):StoryMotionAxisEase {
 if(points.length!==4||points.some(v=>!Number.isFinite(v)||v<0||v>1))throw Error('曲线控制点需在0–1之间。');
 return `curve(${points.map(v=>Number(v.toFixed(3))).join('|')})` as StoryMotionAxisEase;
}
export function storyMotionAxisEaseCss(value:StoryMotionAxisEase){const points=readStoryMotionAxisBezier(value);if(!points)throw Error('无效分维缓动。');return value.startsWith('curve(')?`cubic-bezier(${points.join(',')})`:value;}
export function reverseStoryMotionAxisEase(value:StoryMotionAxisEase):StoryMotionAxisEase {
 if(!value.startsWith('curve('))return value==='ease-in'?'ease-out':value==='ease-out'?'ease-in':value;
 const [x1,y1,x2,y2]=readStoryMotionAxisBezier(value)!;return makeStoryMotionAxisEase([1-x2,1-y2,1-x1,1-y1]);
}
/** The same bounded cubic is used by the author curve and native CSS interpolation. */
export function sampleStoryMotionAxisEase(t:number,value:StoryMotionAxisEase){
 if(!value.startsWith('curve('))return storyMotionTrackEase(t,value as 'linear'|'ease-in'|'ease-out'|'ease-in-out');
 const points=readStoryMotionAxisBezier(value);if(!points)throw Error('无效分维缓动。');if(t<=0||t>=1)return Math.max(0,Math.min(1,t));
 const [x1,y1,x2,y2]=points,bezier=(q:number,a:number,b:number)=>3*(1-q)**2*q*a+3*(1-q)*q*q*b+q**3;let low=0,high=1;for(let i=0;i<36;i++){const q=(low+high)/2;if(bezier(q,x1,x2)<t)low=q;else high=q;}return bezier((low+high)/2,y1,y2);
}
