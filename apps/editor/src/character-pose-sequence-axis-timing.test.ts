import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {characterPoseTracks} from './character-pose-tracks';
import {characterTrackPoseAt} from './character-track-pose';
import {adaptCharacterPoseSequence,characterPoseSequenceAxisTimes,composeCharacterPoseSequence,exportCharacterPoseSequence,importCharacterPoseSequence,readCharacterPoseSequences,validateCharacterPoseSequence,withPoseSequenceStepAxes,writeCharacterPoseSequences,type CharacterPoseSequence} from './character-pose-sequence';
import {editPoseSequenceTime} from './character-pose-sequence-timing';
import {capturePoseSequenceSlice,splicePoseSequence,type PoseSequenceSplice} from './character-pose-sequence-splice';
const clip={...characterTrackInspirationClip('double-call'),duration:1000};
const recipe=():CharacterPoseSequence=>({name:'错峰抬眼',unit:'px',sourceDuration:1000,axes:['y','rotation'],start:5,leave:15,leaveEasing:'ease-in-out',axisReturns:{rotation:{offset:8,easing:'ease-out'}},steps:[
 {name:'探身',pose:{x:0,y:-16,rotation:-6,scale:1},transition:15,hold:8,easing:'ease-out',axisTiming:{rotation:{offset:6,hold:12,easing:'ease-in'}}},
 {name:'抬眼',pose:{x:0,y:3,rotation:5,scale:1},transition:20,hold:10,easing:'ease-in-out',axisTiming:{rotation:{offset:5,hold:8,easing:'linear'}}}
]});
it('bakes staggered arrivals, independent holds and returns, preserving other tracks and each original outer boundary',()=>{
 const value=recipe(),before=structuredClone({value,clip}),r=composeCharacterPoseSequence(clip,value),tracks=characterPoseTracks(r.clip),original=characterPoseTracks(clip);
 expect(characterPoseSequenceAxisTimes(value,'rotation')).toEqual({steps:[{index:0,from:5,at:26,end:38,easing:'ease-in'},{index:1,from:38,at:53,end:61,easing:'linear'}],to:81,easing:'ease-out'});
 expect(tracks.rotation.find(p=>p.at===5)?.easing).toBe('ease-in');expect(tracks.rotation.find(p=>p.at===38)?.easing).toBe('linear');expect(tracks.rotation.find(p=>p.at===61)?.easing).toBe('ease-out');expect(tracks.rotation.find(p=>p.at===81)?.value).toBe(characterTrackPoseAt(clip,81).rotation);
 expect(characterTrackPoseAt(r.clip,30).rotation).toBe(-6);expect(characterTrackPoseAt(r.clip,55).rotation).toBe(5);expect(tracks.y.some(p=>p.at===73)).toBe(true);expect(r.fragment.span).toBe(76);expect(tracks.x).toEqual(original.x);expect(tracks.scale).toEqual(original.scale);expect(tracks.y.filter(p=>p.at>73)).toEqual(original.y.filter(p=>p.at>73));expect({value,clip}).toEqual(before);
});
it('edits only a focused axis, carries offsets with shared clock moves and atomically rejects crossings and invalid clocks',()=>{
 const value=recipe(),a=editPoseSequenceTime(value,{kind:'arrival',index:0,axis:'rotation'},27),h=editPoseSequenceTime(a,{kind:'hold',index:0,axis:'rotation'},40),r=editPoseSequenceTime(h,{kind:'return',axis:'rotation'},84);
 expect(r.steps[0]!.axisTiming!.rotation).toEqual({offset:7,hold:13,easing:'ease-in'});expect(r.steps[1]).toEqual(value.steps[1]);expect(r.steps[0]!.transition).toBe(15);expect(characterPoseSequenceAxisTimes(r,'y')).toEqual(characterPoseSequenceAxisTimes(value,'y'));
 const shifted=editPoseSequenceTime(r,{kind:'start'},7);expect(characterPoseSequenceAxisTimes(shifted,'rotation').steps[0]!.at).toBe(29);expect(characterPoseSequenceAxisTimes(shifted,'rotation').to).toBe(86);
 for(const [h,n] of [[{kind:'arrival',index:0,axis:'rotation'},3],[{kind:'hold',index:0,axis:'rotation'},53],[{kind:'return',axis:'rotation'},60],[{kind:'return',axis:'rotation'},100]] as const)expect(()=>editPoseSequenceTime(value,h,n)).toThrow('边界');
 for(const own of [undefined,{rotation:{offset:NaN,hold:0,easing:'linear'}},{opacity:{offset:0,hold:1,easing:'linear'}},{rotation:{offset:0,hold:1,easing:'linear',extra:1}},{rotation:{offset:0,hold:-1,easing:'linear'}}])expect(validateCharacterPoseSequence({...value,steps:[{...value.steps[0],axisTiming:own}]})).toBe(false);
 expect(()=>composeCharacterPoseSequence(clip,value,['y','rotation'])).toThrow('锁定');
});
it('keeps dormant axis clocks, round-trips version 3 and project recipes, and adapts proportionally without changing old file versions',()=>{
 const value=recipe(),off={...value,steps:value.steps.map(s=>withPoseSequenceStepAxes(s,['y']))},on={...off,steps:off.steps.map(s=>withPoseSequenceStepAxes(s,null))};expect(on.steps[0]!.axisTiming).toEqual(value.steps[0]!.axisTiming);expect(composeCharacterPoseSequence(clip,off).selection.rotation).toBeUndefined();
 const text=exportCharacterPoseSequence(value);expect(JSON.parse(text).schemaVersion).toBe(3);expect(importCharacterPoseSequence(text)).toEqual(value);for(const schemaVersion of [1,2])expect(()=>importCharacterPoseSequence(JSON.stringify({...JSON.parse(text),schemaVersion}))).toThrow('格式');
 const project=createProjectTemplate('分维节奏','018f08d8-71a1-7bc2-a627-2f4a843ee150'),saved=writeCharacterPoseSequences(project,[value]);expect(readCharacterPoseSequences(JSON.parse(JSON.stringify(saved)))).toEqual([value]);expect(saved.scripts).toBe(project.scripts);
 const adapted=adaptCharacterPoseSequence({...clip,duration:2000},value,['rotation']);expect(characterPoseSequenceAxisTimes(adapted,'rotation')).toEqual(characterPoseSequenceAxisTimes(value,'rotation'));expect(adapted.sourceDuration).toBe(2000);
});
it('borrows only selected axis clocks or returns, scales milliseconds and captures early arrivals without losing editable timing',()=>{
 const value=recipe(),target={...value,axisReturns:{y:{offset:2,easing:'linear' as const}},steps:value.steps.map(s=>({...s,axisTiming:{y:{offset:1,hold:4,easing:'linear' as const}}}))},o:PoseSequenceSplice={mode:'replace',from:0,to:0,target:0,count:1,axes:['rotation'],values:false,timing:false,easing:false,names:false,axisTiming:true,clock:'ratio',amount:100,mirror:false,reinterpretUnit:false};
 const r=splicePoseSequence(clip,target,value,o);expect(r.recipe.steps[0]!.axisTiming).toEqual({...target.steps[0]!.axisTiming,rotation:value.steps[0]!.axisTiming!.rotation});expect(r.recipe.steps[0]!.pose).toEqual(target.steps[0]!.pose);expect(r.recipe.axisReturns).toEqual(target.axisReturns);
 const returns=splicePoseSequence(clip,target,value,{...o,axisTiming:false,axisReturns:true});expect(returns.recipe.steps).toEqual(target.steps);expect(returns.recipe.axisReturns).toEqual({...target.axisReturns,rotation:value.axisReturns!.rotation});
 const ms=splicePoseSequence(clip,target,{...value,sourceDuration:500},{...o,clock:'milliseconds'});expect(ms.recipe.steps[0]!.axisTiming!.rotation).toEqual({offset:3,hold:6,easing:'ease-in'});
 const early={...value,steps:value.steps.map((s,i)=>i===1?{...s,axisTiming:{rotation:{offset:-21,hold:8,easing:'linear' as const}}}:{...s,axisTiming:{rotation:{offset:6,hold:0,easing:'ease-in' as const}}})},slice=capturePoseSequenceSlice(early,1,1,'早到片段',['rotation']);expect(characterPoseSequenceAxisTimes(slice,'rotation').steps[0]!.at).toBe(27);expect(slice.start).toBe(26.99);expect(importCharacterPoseSequence(exportCharacterPoseSequence(slice))).toEqual(slice);expect(slice.steps[0]!.axisTiming).toEqual(early.steps[1]!.axisTiming);
 expect(()=>splicePoseSequence(clip,target,value,o,['rotation'])).toThrow('未锁定');
});
