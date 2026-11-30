import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {characterPoseSequenceStarts} from './character-pose-sequence-starts';
import {adaptCharacterPoseSequence,characterPoseSequenceTimes,composeCharacterPoseSequence,exportCharacterPoseSequence,importCharacterPoseSequence,poseSequenceStepAxes,readCharacterPoseSequences,validateCharacterPoseSequence,withPoseSequenceStepAxes,writeCharacterPoseSequences} from './character-pose-sequence';
import {characterPoseTracks} from './character-pose-tracks';
import {splicePoseSequence,type PoseSequenceSplice} from './character-pose-sequence-splice';
const clip={...characterTrackInspirationClip('double-call'),duration:1000},start=characterPoseSequenceStarts(clip)[1]!.recipe;
const mixed={...start,steps:start.steps.map((s,i)=>withPoseSequenceStepAxes(s,i===0?['y']:i===1?['rotation']:['scale']))};
it('builds only each axis participating poses, links across skipped poses and preserves completely unused tracks',()=>{
 const before=structuredClone({clip,mixed}),r=composeCharacterPoseSequence(clip,mixed),tracks=characterPoseTracks(r.clip),times=characterPoseSequenceTimes(mixed);
 expect(tracks.x).toEqual(characterPoseTracks(clip).x);expect(r.selection.x).toBeUndefined();
 for(const [axis,index] of [['y',0],['rotation',1],['scale',2]] as const){expect(tracks[axis].some(p=>p.at===times.steps[index]!.at&&p.value===mixed.steps[index]!.pose[axis])).toBe(true);for(const t of times.steps.filter((_,i)=>i!==index))expect(tracks[axis].some(p=>p.at===t.at)).toBe(false);}
 const skipped={...mixed,steps:mixed.steps.map((s,i)=>withPoseSequenceStepAxes(s,i===1?[]:['rotation']))},s=characterPoseTracks(composeCharacterPoseSequence(clip,skipped).clip).rotation;
 expect(s.some(p=>p.at===times.steps[1]!.at)).toBe(false);expect(s.find(p=>p.at===times.steps[0]!.end)?.easing).toBe(skipped.steps[2]!.easing);expect({clip,mixed}).toEqual(before);
 expect(()=>composeCharacterPoseSequence(clip,{...mixed,steps:mixed.steps.map(s=>withPoseSequenceStepAxes(s,[]))})).toThrow('至少');
});
it('keeps dormant values, inherits global axes on demand and strictly round-trips both recipe file generations and project masks',()=>{
 const s=withPoseSequenceStepAxes(mixed.steps[0]!,null);expect(s.axes).toBeUndefined();expect(s.pose).toEqual(mixed.steps[0]!.pose);expect(poseSequenceStepAxes(mixed,mixed.steps[0]!,['rotation'])).toEqual([]);
 const legacy=JSON.parse(exportCharacterPoseSequence(start)),file=JSON.parse(exportCharacterPoseSequence(mixed));expect(legacy.schemaVersion).toBe(1);expect(file.schemaVersion).toBe(2);expect(importCharacterPoseSequence(JSON.stringify(legacy))).toEqual(start);expect(importCharacterPoseSequence(JSON.stringify(file))).toEqual(mixed);expect(()=>importCharacterPoseSequence(JSON.stringify({...file,schemaVersion:1}))).toThrow('格式');
 for(const axes of [['y','y'],['opacity'],undefined,null])expect(validateCharacterPoseSequence({...mixed,steps:[{...mixed.steps[0],axes}]})).toBe(false);
 const p=createProjectTemplate('逐姿态','018f08d8-71a1-7bc2-a627-2f4a843ee150'),saved=writeCharacterPoseSequences(p,[mixed]);expect(readCharacterPoseSequences(JSON.parse(JSON.stringify(saved)))).toEqual([mixed]);expect(saved.scripts).toBe(p.scripts);
 const adapted=adaptCharacterPoseSequence({...clip,duration:700},mixed,['y','rotation']);expect(adapted.steps.map(s=>s.axes)).toEqual([['y'],['rotation'],['scale']]);expect(poseSequenceStepAxes(adapted,adapted.steps[2]!)).toEqual([]);
});
it('borrows participation independently, skips inactive source values and adds only selected dimensions when inserting',()=>{
 const options:PoseSequenceSplice={mode:'replace',from:1,to:1,target:0,count:1,axes:['y','rotation'],values:false,timing:false,easing:false,names:false,participation:true,clock:'ratio',amount:100,mirror:false,reinterpretUnit:false};
 const r=splicePoseSequence(clip,mixed,mixed,options);expect(r.recipe.steps[0]!.axes).toEqual(['rotation']);expect(r.recipe.steps[0]!.pose).toEqual(mixed.steps[0]!.pose);expect(r.recipe.steps[0]!.transition).toBe(mixed.steps[0]!.transition);
 expect(()=>splicePoseSequence(clip,mixed,mixed,{...options,values:true,participation:false})).toThrow('共同参与');
 const values=splicePoseSequence(clip,mixed,mixed,{...options,values:true});expect(values.recipe.steps[0]!.pose.rotation).toBe(mixed.steps[1]!.pose.rotation);expect(values.recipe.steps[0]!.pose.y).toBe(mixed.steps[0]!.pose.y);
 const narrow={...mixed,axes:['rotation'] as const,steps:mixed.steps.map((s,i)=>i===0?withPoseSequenceStepAxes(s,['x','rotation']):s)},kept=splicePoseSequence(clip,narrow,mixed,{...options,from:0,to:0,axes:['rotation']});expect(kept.recipe.steps[0]!.axes).toEqual(['x']);
 const two={...mixed,steps:mixed.steps.slice(0,2)},insert=splicePoseSequence(clip,two,mixed,{...options,mode:'append',values:true,timing:true,easing:true,names:true,axes:['rotation']});expect(insert.recipe.steps[2]!.axes).toEqual(['rotation']);expect(poseSequenceStepAxes(insert.recipe,insert.recipe.steps[2]!)).toEqual(['rotation']);
});
