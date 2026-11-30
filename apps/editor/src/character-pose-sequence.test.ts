import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {sampleStoryMotionTracks} from '@world-studio/story-language';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';
import {characterTrackPoseAt} from './character-track-pose';
import {adaptCharacterPoseSequence,characterPoseSequenceTimes,composeCharacterPoseSequence,exportCharacterPoseSequence,importCharacterPoseSequence,newCharacterPoseSequence,readCharacterPoseSequences,writeCharacterPoseSequences,validateCharacterPoseSequence,type CharacterPoseSequence} from './character-pose-sequence';
import {validateCharacterTrackFragment} from './character-track-fragments';
const clip=characterTrackInspirationClip('double-call');
const sequence=():CharacterPoseSequence=>({...newCharacterPoseSequence(clip,40,['y','rotation']),name:'探身再回应',start:10,leave:10,steps:[{name:'探身',pose:{x:0,y:-14,rotation:-6,scale:1},transition:10,hold:10,easing:'ease-out'},{name:'回应',pose:{x:0,y:5,rotation:8,scale:1},transition:5,hold:5,easing:'ease-in'}]});
it('builds continuous independently eased poses and holds while keeping other dimensions, outer keys and motion parameters',()=>{
 for(const at of [0,100])expect(characterPoseSequenceTimes(newCharacterPoseSequence(clip,at)).steps[0]!.at).toBe(30);
 const value=sequence(),source={...clip,repeat:3},before=structuredClone(source),result=composeCharacterPoseSequence(source,value),tracks=characterPoseTracks(result.clip),original=characterPoseTracks(source);
 expect(characterPoseSequenceTimes(value)).toEqual({steps:[{from:10,at:20,end:30},{from:30,at:35,end:40}],to:50});
 expect(sampleStoryMotionTracks(tracks,25)).toMatchObject({y:-14,rotation:-6});expect(sampleStoryMotionTracks(tracks,37.5)).toMatchObject({y:5,rotation:8});expect(tracks.y.find(p=>p.at===10)?.easing).toBe('ease-out');expect(tracks.y.find(p=>p.at===30)?.easing).toBe('ease-in');expect(tracks.y.find(p=>p.at===40)?.easing).toBe(value.leaveEasing);
 expect(tracks.y.find(p=>p.at===10)?.value).toBe(characterTrackPoseAt(source,10).y);expect(tracks.y.find(p=>p.at===50)?.value).toBe(characterTrackPoseAt(source,50).y);expect(tracks.x).toEqual(original.x);expect(tracks.scale).toEqual(original.scale);expect(tracks.rotation.filter(p=>p.at<10 || p.at>50)).toEqual(original.rotation.filter(p=>p.at<10 || p.at>50));expect({...result.clip,shape:undefined}).toEqual({...source,shape:undefined});expect(validateCharacterTrackFragment(result.fragment)).toBe(true);expect(result.fragment.span).toBe(40);expect(source).toEqual(before);
});
it('supports four poses at the exact track capacity and zero holds without duplicate times',()=>{
 const value=sequence(),four={...value,start:5,leave:10,steps:Array.from({length:4},(_,i)=>({...value.steps[i%2]!,name:`姿态${i+1}`,transition:10,hold:10}))},full=composeCharacterPoseSequence(clip,four);expect(characterPoseTracks(full.clip).rotation).toHaveLength(12);expect(full.fragment.tracks.rotation).toHaveLength(10);
 const zero=composeCharacterPoseSequence(clip,{...four,steps:four.steps.map(s=>({...s,hold:0}))});expect(zero.fragment.tracks.rotation).toHaveLength(6);expect(new Set(zero.fragment.tracks.rotation!.map(p=>p.at)).size).toBe(6);
});
it('rejects an overflowing dimension atomically and honours locks',()=>{
 const tracks=characterPoseTracks(clip),full=withCharacterPoseTracks(clip,{...tracks,rotation:[0,10,20,30,40,50,60,70,80,90,95,100].map(at=>({at,value:0,easing:'linear'}))}),before=structuredClone(full),v={...sequence(),start:42,leave:1,steps:[{...sequence().steps[0]!,transition:1,hold:1}]};
 expect(()=>composeCharacterPoseSequence(full,v)).toThrow('12');expect(full).toEqual(before);const locked=composeCharacterPoseSequence(clip,sequence(),['rotation']);expect(characterPoseTracks(locked.clip).rotation).toEqual(tracks.rotation);expect(locked.selection.rotation).toBeUndefined();expect(()=>composeCharacterPoseSequence(clip,sequence(),['y','rotation'])).toThrow('锁定');
});
it('reuses only shared chosen dimensions, scales timing to another duration and requires explicit displacement unit interpretation',()=>{
 const target={...characterTrackInspirationClip('soft-answer','stage'),duration:700},source={...sequence(),axes:['x','rotation'] as const},rot=adaptCharacterPoseSequence(target,source,['rotation']);expect(rot.sourceDuration).toBe(700);expect(rot.axes).toEqual(['rotation']);expect(rot.steps[0]!.pose.rotation).toBe(-6);expect(rot.steps[0]!.pose.y).toBe(characterTrackPoseAt(target,20).y);expect(characterPoseSequenceTimes(rot).steps[0]!.at*700/100).toBe(140);expect(()=>adaptCharacterPoseSequence(target,source,['x','rotation'])).toThrow('单位');expect(adaptCharacterPoseSequence(target,source,['x','rotation'],true).unit).toBe('stage');expect(()=>adaptCharacterPoseSequence(target,source,['scale'])).toThrow('来源');
});
it('round-trips editable parameters through the project and strict portable file without changing story scripts',()=>{
 const source=sequence(),restored=importCharacterPoseSequence(exportCharacterPoseSequence(source)),project=createProjectTemplate('接力','018f08d8-71a1-7bc2-a627-2f4a843ee150'),saved=writeCharacterPoseSequences(project,[restored]);expect(readCharacterPoseSequences(JSON.parse(JSON.stringify(saved)))).toEqual([source]);expect(saved.scripts).toBe(project.scripts);expect(restored).toEqual(source);expect(()=>writeCharacterPoseSequences(project,[source,source])).toThrow('不同');
 for(const invalid of [{...source,steps:[]},{...source,steps:Array(5).fill(source.steps[0])},{...source,start:NaN},{...source,leave:99},{...source,axes:['y','y']},{...source,steps:[{...source.steps[0]!,hold:-1}]},{...source,extra:true},{...source,steps:[{...source.steps[0]!,pose:{...source.steps[0]!.pose,scale:1.6}}]}])expect(validateCharacterPoseSequence(invalid)).toBe(false);
 expect(()=>importCharacterPoseSequence('{')).toThrow('JSON');expect(()=>importCharacterPoseSequence(' '.repeat(65537))).toThrow('64KB');expect(()=>importCharacterPoseSequence(JSON.stringify({format:'world-character-pose-sequence',schemaVersion:4,recipe:source}))).toThrow('格式');
});
