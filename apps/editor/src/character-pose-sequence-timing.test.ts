import {expect,it} from 'vitest';
import type {StoryMotionClip} from '@world-studio/story-language';
import {characterPoseSequenceTimes,validateCharacterPoseSequence,type CharacterPoseSequence} from './character-pose-sequence';
import {editPoseSequenceTime,poseSequenceHandleTime,snapPoseSequenceTime,nudgePoseSequenceTime} from './character-pose-sequence-timing';
import {characterPoseSequenceStarts,characterPoseSequenceStartVisual} from './character-pose-sequence-starts';
const pose={x:0,y:-6,rotation:3,scale:1},sequence=():CharacterPoseSequence=>({name:'节奏',unit:'px',sourceDuration:1000,axes:['y','rotation'],start:10,leave:15,leaveEasing:'ease-in-out',steps:[{name:'一',pose,transition:15,hold:10,easing:'ease-out'},{name:'二',pose:{...pose,y:2,rotation:-3},transition:18,hold:12,easing:'ease-in-out'}]});
it('ripples durations and moves the complete sequence without mutating values or other durations',()=>{
 const value=sequence(),before=structuredClone(value),next=editPoseSequenceTime(value,{kind:'arrival',index:0},30);expect(characterPoseSequenceTimes(next)).toEqual({steps:[{from:10,at:30,end:40},{from:40,at:58,end:70}],to:85});expect(next.steps[0]!.hold).toBe(10);expect(next.steps[1]).toEqual(value.steps[1]);
 const moved=editPoseSequenceTime(value,{kind:'start'},15);expect(characterPoseSequenceTimes(moved).to).toBe(85);expect(moved.steps).toEqual(value.steps);expect(editPoseSequenceTime(value,{kind:'hold',index:0},40).steps[0]!.hold).toBe(15);expect(value).toEqual(before);expect(editPoseSequenceTime(value,{kind:'return'},80)).toBe(value);
});
it('keeps later times fixed by borrowing from the adjacent interval, including zero holds and the final return',()=>{
 const value=sequence(),arrival=editPoseSequenceTime(value,{kind:'arrival',index:0},30,false),hold=editPoseSequenceTime(value,{kind:'hold',index:0},40,false),last=editPoseSequenceTime(value,{kind:'hold',index:1},70,false),start=editPoseSequenceTime(value,{kind:'start'},15,false);
 expect(arrival.steps[0]).toMatchObject({transition:20,hold:5});expect(characterPoseSequenceTimes(arrival).steps[1]!.at).toBe(53);expect(characterPoseSequenceTimes(hold).steps[1]!.at).toBe(53);expect(hold.steps[1]!.transition).toBe(13);expect(last.leave).toBe(10);expect(characterPoseSequenceTimes(last).to).toBe(80);expect(characterPoseSequenceTimes(start).steps[0]!.at).toBe(25);expect(editPoseSequenceTime(value,{kind:'arrival',index:0},35,false).steps[0]!.hold).toBe(0);
});
it('rejects crossing, precision and stale handles atomically and snaps to the active time unit',()=>{
 const value=sequence(),before=structuredClone(value);for(const run of [()=>editPoseSequenceTime(value,{kind:'start'},0),()=>editPoseSequenceTime(value,{kind:'return'},100),()=>editPoseSequenceTime(value,{kind:'arrival',index:0},36,false),()=>editPoseSequenceTime(value,{kind:'hold',index:0},53,false),()=>editPoseSequenceTime(value,{kind:'arrival',index:9},30),()=>editPoseSequenceTime(value,{kind:'return'},80.001)])expect(run).toThrow();expect(value).toEqual(before);
 expect(poseSequenceHandleTime(value,{kind:'hold',index:1})).toBe(65);expect(snapPoseSequenceTime(26.3,1000,'ms',true)).toBe(27.5);expect(snapPoseSequenceTime(26.3,1000,'percent',true)).toBe(25);expect(snapPoseSequenceTime(26.3,1000,'ms',true,true)).toBe(26.3);expect(nudgePoseSequenceTime(13.8,1000,'ms',1,false,false,true)).toBe(15);expect(nudgePoseSequenceTime(13.8,1000,'ms',-1,false,false,true)).toBe(12.5);expect(nudgePoseSequenceTime(13.8,1000,'ms',1,true,false,true)).toBe(25);
});
it('offers four distinct editable emotion sequences with fixed-source strength and mirror in every supported unit',()=>{
 for(const unit of ['px','stage','character'] as const){const clip:StoryMotionClip={kind:'nod',duration:1000,strength:1,easing:'linear',repeat:3,shape:{x:0,y:0,rotation:0,scale:1,unit}},base=characterPoseSequenceStarts(clip),variants=characterPoseSequenceStarts(clip,['y','rotation'],150,true);expect(base).toHaveLength(4);expect(new Set(base.map(s=>JSON.stringify(s.recipe.steps))).size).toBe(4);
  for(let i=0;i<base.length;i++){const a=base[i]!.recipe,b=variants[i]!.recipe;expect(validateCharacterPoseSequence(a)).toBe(true);expect(validateCharacterPoseSequence(b)).toBe(true);expect(b.axes).toEqual(['y','rotation']);expect(b.steps[0]!.pose.rotation).toBe(-a.steps[0]!.pose.rotation*1.5);expect(characterPoseSequenceStartVisual(clip,a).repeat).toBe(1);expect(a.steps.map(s=>[s.transition,s.hold])).toEqual(b.steps.map(s=>[s.transition,s.hold]));}
 }
 expect(()=>characterPoseSequenceStarts({kind:'nod',duration:1000,strength:1,easing:'linear',repeat:1},['rotation'],201)).toThrow('200');
});
