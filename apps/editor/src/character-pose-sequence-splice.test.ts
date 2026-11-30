import {expect,it} from 'vitest';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {characterPoseSequenceStarts} from './character-pose-sequence-starts';
import {characterPoseSequenceTimes,composeCharacterPoseSequence,exportCharacterPoseSequence,importCharacterPoseSequence} from './character-pose-sequence';
import {capturePoseSequenceSlice,splicePoseSequence,type PoseSequenceSplice} from './character-pose-sequence-splice';
import {characterTrackPoseAt} from './character-track-pose';
import {characterPoseTracks} from './character-pose-tracks';
const clip={...characterTrackInspirationClip('double-call'),duration:1000},target=characterPoseSequenceStarts(clip,['y','rotation'])[1]!.recipe,source=characterPoseSequenceStarts({...clip,duration:2000},['y','rotation'])[0]!.recipe;
const opts=(patch:Partial<PoseSequenceSplice>={}):PoseSequenceSplice=>({mode:'replace',from:0,to:0,target:1,count:1,axes:['rotation'],values:true,timing:false,easing:false,names:false,clock:'ratio',amount:150,mirror:true,reinterpretUnit:false,...patch});
it('borrows only selected pose dimensions from a fixed snapshot and keeps timing, names, other poses and source immutable',()=>{
 const before=structuredClone({source,target,clip}),r=splicePoseSequence(clip,target,source,opts());
 expect(r.recipe.steps[1]!.pose.rotation).toBe(9);expect(r.recipe.steps[1]!.pose.y).toBe(target.steps[1]!.pose.y);expect({...r.recipe.steps[1],pose:undefined}).toEqual({...target.steps[1],pose:undefined});expect(r.recipe.steps[0]).toEqual(target.steps[0]);expect(r.recipe.steps[2]).toEqual(target.steps[2]);expect(r.recipe.start).toBe(target.start);expect(r.recipe.leave).toBe(target.leave);expect(splicePoseSequence(clip,target,source,opts()).recipe).toEqual(r.recipe);expect({source,target,clip}).toEqual(before);
 expect(characterPoseTracks(r.clip).x).toEqual(characterPoseTracks(clip).x);expect(characterPoseTracks(r.clip).scale).toEqual(characterPoseTracks(clip).scale);
});
it('takes just timing or easing and explicitly keeps milliseconds or proportion across different durations and units',()=>{
 const stage={...source,sourceDuration:1500,unit:'stage' as const},ratio=splicePoseSequence(clip,target,stage,opts({values:false,timing:true,axes:[],clock:'ratio'})),ms=splicePoseSequence(clip,target,stage,opts({values:false,timing:true,axes:[],clock:'milliseconds'}));
 expect(ratio.recipe.steps[1]!.transition).toBe(source.steps[0]!.transition);expect(ms.recipe.steps[1]!.transition).toBe(source.steps[0]!.transition*1.5);expect(ms.recipe.steps[1]!.hold).toBe(source.steps[0]!.hold*1.5);expect(ms.recipe.steps[1]!.pose).toEqual(target.steps[1]!.pose);
 const eased=splicePoseSequence(clip,target,source,opts({values:false,easing:true,axes:[]}));expect(eased.recipe.steps[1]!.easing).toBe(source.steps[0]!.easing);expect(eased.recipe.steps[1]!.transition).toBe(target.steps[1]!.transition);
});
it('inserts a complete source slice, samples unborrowed dimensions from the existing result and keeps existing editable poses',()=>{
 const two={...target,steps:target.steps.slice(0,2)},r=splicePoseSequence(clip,two,source,opts({mode:'insert',target:1,values:true,timing:true,easing:true,names:true,amount:100,mirror:false})),times=characterPoseSequenceTimes(r.recipe),base=composeCharacterPoseSequence(clip,two).clip;
 expect(r.recipe.steps.map(s=>s.name)).toEqual(['吃惊','迟疑','放松']);expect(r.recipe.steps[0]).toEqual(two.steps[0]);expect(r.recipe.steps[2]).toEqual(two.steps[1]);expect(r.recipe.steps[1]!.pose.rotation).toBe(-6);expect(r.recipe.steps[1]!.pose.y).toBe(characterTrackPoseAt(base,times.steps[1]!.at).y);
 const append=splicePoseSequence(clip,two,source,opts({mode:'append',values:true,timing:true,easing:true,names:true}));expect(append.index).toBe(2);expect(append.recipe.steps.at(-1)!.name).toBe('迟疑');
 const replace=splicePoseSequence(clip,target,source,opts({target:0,count:2,timing:true,easing:true,names:true}));expect(replace.recipe.steps.map(s=>s.name)).toEqual(['迟疑','安心']);expect(replace.recipe.steps[1]).toEqual(target.steps[2]);
 const stageClip={...clip,shape:{...clip.shape!,unit:'stage' as const}},stageTarget={...characterPoseSequenceStarts(stageClip,['y','rotation'])[1]!.recipe,steps:characterPoseSequenceStarts(stageClip,['y','rotation'])[1]!.recipe.steps.slice(0,2)},wideSource={...source,steps:source.steps.map(s=>({...s,pose:{...s.pose,x:200}}))};const stageResult=splicePoseSequence(stageClip,stageTarget,wideSource,opts({mode:'insert',target:1,timing:true,easing:true,names:true}));expect(stageResult.recipe.steps[1]!.pose.x).not.toBe(200);
});
it('captures a partial editable recipe and round-trips its own durations without later poses',()=>{
 const slice=capturePoseSequenceSlice(target,1,2,'局部回应',['rotation']);expect(slice.steps).toEqual(target.steps.slice(1));expect(slice.axes).toEqual(['rotation']);expect(slice.start).toBe(characterPoseSequenceTimes(target).steps[1]!.from);expect(importCharacterPoseSequence(exportCharacterPoseSequence(slice))).toEqual(slice);expect(slice.steps[0]).not.toBe(target.steps[1]);expect(()=>capturePoseSequenceSlice(target,2,1,'无效')).toThrow('范围');
});
it('rejects incompatible units, locks, partial count changes, overrun and capacity before any mutation',()=>{
 const before=structuredClone({clip,target,source});expect(()=>splicePoseSequence(clip,target,{...source,unit:'stage'},opts({axes:['y']}))).toThrow('单位');expect(()=>splicePoseSequence(clip,target,source,opts(),['rotation'])).toThrow('未锁定');expect(()=>splicePoseSequence(clip,target,source,opts({to:1}))).toThrow('数量');expect(()=>splicePoseSequence(clip,target,source,opts({mode:'append',from:0,to:1,timing:true,easing:true,names:true}))).toThrow('4姿态');expect(()=>splicePoseSequence(clip,target,source,opts({timing:true,clock:'milliseconds',from:2,to:2}))).toThrow('时长');expect(()=>splicePoseSequence(clip,target,source,opts({amount:201}))).toThrow('幅度');
 const full={...clip,shape:{...clip.shape!,tracks:{...characterPoseTracks(clip),rotation:[0,1,2,3,4,5,6,7,8,9,98,100].map(at=>({at,value:0,easing:'linear' as const}))}}};expect(()=>splicePoseSequence(full,target,source,opts())).toThrow('12');expect({clip,target,source}).toEqual(before);
});
