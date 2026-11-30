import {expect,it} from 'vitest';
import {readStoryMotion,storyMotionError,storyMotionParameters,resolveStoryMotionHandoff,type StoryMotion} from './story-motion';
import {readStoryMotionTracks,serializeStoryMotionTracks,validateStoryMotionTracks,sampleStoryMotionTrack,type StoryMotionTracks} from './story-motion-tracks';
const track=(at:number,value:number)=>[{at:0,value:0,easing:'linear' as const},{at,value,easing:'ease-in' as const},{at:100,value:0,easing:'ease-out' as const}];
const tracks:StoryMotionTracks={x:track(20,18),y:track(40,-6),rotation:track(65,8),scale:track(80,.05).map(p=>({...p,value:p.value+1}))};
const motion:StoryMotion={kind:'nod',duration:1000,repeat:2,strength:1,easing:'linear',shape:{x:0,y:3,rotation:2,scale:1,tracks}};
it('round trips four independently timed tracks through directives, composition and handoff',()=>{
 const raw=storyMotionParameters(motion);expect(storyMotionError('show','show',raw)).toBeUndefined();expect(readStoryMotion('show','show',raw)).toEqual(motion);
 const combined:StoryMotion={kind:'none',duration:700,repeat:1,strength:1,easing:'ease-in-out',composition:{reaction:motion,reactionTail:[{clip:{...motion,duration:500},delay:180}],sequence:'together',idleDelay:0,reactionDelay:200}};
 expect(readStoryMotion('show','show',storyMotionParameters(combined))).toEqual(combined);
 expect(resolveStoryMotionHandoff(combined,{...combined,handoff:'keep'})?.composition?.reaction?.shape?.tracks).toEqual(tracks);
 expect(readStoryMotionTracks(serializeStoryMotionTracks(tracks))).toEqual(tracks);
});
it('rejects unknown keys, missing axes, duplicate axes, wrong precision, bounds and endpoints',()=>{
 expect(validateStoryMotionTracks({...tracks,code:'x'})).toBe(false);const {y:_y,...missing}=tracks;expect(validateStoryMotionTracks(missing)).toBe(false);
 for(const points of [track(20,241),track(0,3),track(100,3),track(20.001,3),track(20,3.001),track(20,3).map((p,i)=>i===0?{...p,value:1}:p),track(20,3).map(p=>({...p,code:'x'})),track(20,3).map(p=>({...p,easing:'bounce'})),Array.from({length:13},(_,i)=>({at:i===12?100:i,value:0,easing:'linear'}))])expect(validateStoryMotionTracks({...tracks,x:points})).toBe(false);
 const text=serializeStoryMotionTracks(tracks);expect(readStoryMotionTracks(text+'~x:0,0,linear/100,0,linear')).toBeUndefined();expect(readStoryMotionTracks(text.replace('x:0','x:0e0'))).toBeUndefined();expect(readStoryMotionTracks(text.replace('x:0','z:0'))).toBeUndefined();expect(readStoryMotionTracks(text.replace('x:0','x: 0'))).toBeUndefined();
 expect(storyMotionError('show','show',{...storyMotionParameters(motion),motionUnit:'stage',motionTracks:text.replace('20,18','20,101')})).toMatch(/轨道/);
 expect(storyMotionError('show','show',{...storyMotionParameters(motion),motion:'breathe'})).toMatch(/只用于人物反应/);
});
it('samples each curve using its own segment and true CSS ease-in timing',()=>{
 expect(sampleStoryMotionTrack(tracks.x,10)).toBe(9);expect(sampleStoryMotionTrack(tracks.rotation,10)).toBeCloseTo(8*10/65,8);
 const value=sampleStoryMotionTrack([{at:0,value:0,easing:'ease-in'},{at:100,value:100,easing:'linear'}],50);expect(value).toBeCloseTo(31.53568,4);expect(sampleStoryMotionTrack(tracks.scale,100)).toBe(1);
});
