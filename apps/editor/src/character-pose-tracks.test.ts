import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import type {StoryMotionClip} from '@world-studio/story-language';
import {readStoryMotion,storyMotionParameters,type StoryMotion,type StoryMotionTracks,STORY_POSE_AXES} from '@world-studio/story-language';
import {characterPoseTracks,withCharacterPoseTracks,editCharacterPoseTrack,insertCharacterPoseTrackPoint,copyCharacterPoseTracks} from './character-pose-tracks';
import {exportMotionPreset,importMotionPreset,writeMotionPresets,readMotionPresets,BUILTIN_MOTION_PRESETS,validateMotionPreset} from './motion-presets';
import {applyCharacterFragmentSelection} from './character-fragment-selection';
import {extractCharacterMotionFragment,applyCharacterMotionFragment} from './character-motion-fragments';
import {composeCharacterMix,newCharacterMix} from './character-motion-mixer';
const base:StoryMotionClip={kind:'nod',duration:1000,repeat:1,strength:1,easing:'linear',shape:{x:12,y:4,rotation:8,scale:1.04}};
const current=()=>withCharacterPoseTracks(base,characterPoseTracks(base));
it('offers two valid independent-track presets that can be exported and loaded',()=>{
 const presets=BUILTIN_MOTION_PRESETS.filter(p=>p.motion.shape?.tracks);expect(presets).toHaveLength(2);for(const preset of presets){expect(validateMotionPreset(preset)).toBe(true);expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);}
});
it('converts the current pose and edits only one track with its own count, values and easing',()=>{
 const original=current(),inserted=insertCharacterPoseTrackPoint(original,'rotation',30),edited=editCharacterPoseTrack(inserted,'rotation',1,{at:25,value:-12,easing:'ease-out'});
 expect(edited.shape!.tracks!.rotation.map(p=>p.at)).toEqual([0,25,45,100]);expect(edited.shape!.tracks!.x).toEqual(original.shape!.tracks!.x);expect(base.shape).not.toHaveProperty('tracks');
 expect(()=>editCharacterPoseTrack(edited,'rotation',1,{at:45})).toThrow();expect(()=>editCharacterPoseTrack(edited,'rotation',0,{value:2})).toThrow();expect(()=>editCharacterPoseTrack(edited,'rotation',1,{value:46})).toThrow();
});
it('persists exact independent timing through preset files and the project library',()=>{
 const clip=insertCharacterPoseTrackPoint(current(),'rotation',30),preset={name:'错峰回应',target:'character' as const,motion:clip},project=createProjectTemplate('轨道','018f08d8-71a1-7bc2-a627-2f4a843ee150');
 expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);expect(readMotionPresets(writeMotionPresets(project,[preset]))).toEqual([preset]);
 expect(()=>importMotionPreset(exportMotionPreset(preset).replace('"rotation": [','"rotation": null,"unknown": ['))).toThrow();
});
it('round trips a full six-reaction track configuration larger than the old 16KB upload cap',()=>{
 const tracks=Object.fromEntries(STORY_POSE_AXES.map(axis=>[axis,Array.from({length:12},(_,i)=>({at:i===11?100:i*8,value:i===0 || i===11?(axis==='scale'?1:0):axis==='scale'?1.01234:axis==='rotation'?12.345:123.45,easing:'ease-in-out'}))])) as unknown as StoryMotionTracks,clip=withCharacterPoseTracks(base,tracks),motion:StoryMotion={kind:'none',duration:700,repeat:1,strength:1,easing:'ease-in-out',composition:{reaction:clip,reactionTail:Array.from({length:5},()=>({clip,delay:100})),sequence:'together',idleDelay:0,reactionDelay:0}},preset={name:'六段独立轨道',target:'character' as const,motion};
 const text=exportMotionPreset(preset);expect(new TextEncoder().encode(text).length).toBeGreaterThan(16384);expect(importMotionPreset(text)).toEqual(preset);expect(readStoryMotion('show','show',storyMotionParameters(motion))).toEqual(motion);
});
it('borrows one independent track into a different reaction while retaining the target timing and other dimensions',()=>{
 const source=insertCharacterPoseTrackPoint(current(),'rotation',30),target={...current(),kind:'pulse' as const,duration:700},fragment=extractCharacterMotionFragment(source,'reaction','来源');
 const motion=applyCharacterFragmentSelection(target,fragment,{parts:['rotation']});const clip=motion.composition!.reaction!;
 expect(clip.kind).toBe('pulse');expect(clip.duration).toBe(700);expect(clip.shape!.tracks!.rotation).toEqual(source.shape!.tracks!.rotation);expect(clip.shape!.tracks!.x).toEqual(target.shape!.tracks!.x);
 expect(()=>copyCharacterPoseTracks(target,source,new Set(['envelope']))).toThrow(/节点数不同/);
 expect(applyCharacterMotionFragment(target,fragment,'shape').composition!.reaction!.shape!.tracks).toEqual(source.shape!.tracks);
});
it('mirrors and scales track values from the immutable mix source without changing their times',()=>{
 const source=current(),settings=newCharacterMix();const mixed=composeCharacterMix(source,undefined,{...settings,phases:{...settings.phases,reaction:{...settings.phases.reaction,amount:150,mirrorX:true}}});
 expect(mixed.composition!.reaction!.shape!.tracks!.rotation[1]!.value).toBe(-12);expect(mixed.composition!.reaction!.shape!.tracks!.x[1]!.value).toBe(-18);expect(source.shape!.tracks!.rotation[1]!.value).toBe(8);expect(mixed.composition!.reaction!.shape!.tracks!.scale[1]!.value).toBe(1.06);
});
