import {expect,it} from 'vitest';
import {sampleStoryMotionTracks} from '@world-studio/story-language';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';
import {characterTrackPoseAt} from './character-track-pose';
import {createCharacterPoseHold,characterPoseHoldStart} from './character-track-pose-hold';
import {exportCharacterTrackFragment,importCharacterTrackFragment,pasteCharacterTrackFragment} from './character-track-fragments';
const options={enter:10,hold:15,leave:20,enterEasing:'ease-out' as const,leaveEasing:'ease-in' as const},pose={x:14,y:-9,rotation:-7,scale:1.03};
it('builds approach, constant hold and return on selected axes while retaining source boundaries, outer nodes and clip properties',()=>{
 const clip={...characterTrackInspirationClip('double-call'),repeat:3},before=structuredClone(clip),result=createCharacterPoseHold(clip,40,pose,['y','rotation'],options),tracks=characterPoseTracks(result.clip),source=characterPoseTracks(clip);
 expect(result.from).toBe(30);expect(result.to).toBe(75);expect(result.fragment.span).toBe(45);
 for(const axis of ['y','rotation'] as const){expect(sampleStoryMotionTracks(tracks,47.5)[axis]).toBe(pose[axis]);expect(tracks[axis].find(p=>p.at===30)?.value).toBe(characterTrackPoseAt(clip,30)[axis]);expect(tracks[axis].find(p=>p.at===75)?.value).toBe(characterTrackPoseAt(clip,75)[axis]);expect(tracks[axis].filter(p=>p.at<30 || p.at>75)).toEqual(source[axis].filter(p=>p.at<30 || p.at>75));expect(tracks[axis].find(p=>p.at===30)?.easing).toBe('ease-out');expect(tracks[axis].find(p=>p.at===55)?.easing).toBe('ease-in');expect(result.selection[axis]).toHaveLength(4);}
 expect(tracks.x).toEqual(source.x);expect(tracks.scale).toEqual(source.scale);expect({...result.clip,shape:undefined}).toEqual({...clip,shape:undefined});expect(clip).toEqual(before);
});
it('supports a zero hold without duplicate times and keeps locked dimensions',()=>{
 const clip=characterTrackInspirationClip('double-call'),result=createCharacterPoseHold(clip,40,pose,['y','rotation'],{...options,hold:0},'瞬时回应',['rotation']);expect(result.fragment.tracks.y).toHaveLength(3);expect(result.fragment.tracks.rotation).toBeUndefined();expect(characterPoseTracks(result.clip).rotation).toEqual(characterPoseTracks(clip).rotation);expect(result.fragment.tracks.y![1]!.easing).toBe('ease-in');
});
it('rejects range, precision, easing, value and capacity problems without mutating any axis',()=>{
 const clip=characterTrackInspirationClip('double-call'),tracks=characterPoseTracks(clip),full=withCharacterPoseTracks(clip,{...tracks,rotation:[0,10,20,30,40,50,60,70,80,90,95,100].map(at=>({at,value:0,easing:'linear'}))}),before=structuredClone(full);
 expect(()=>createCharacterPoseHold(full,44,pose,['x','rotation'],{...options,enter:1,hold:1,leave:1})).toThrow('12');expect(full).toEqual(before);
 for(const value of [{...options,enter:0},{...options,hold:-1},{...options,enter:.001},{...options,leave:NaN}])expect(()=>createCharacterPoseHold(clip,40,pose,['y'],value)).toThrow('时');
 expect(()=>createCharacterPoseHold(clip,5,pose,['y'],options)).toThrow('完整');expect(()=>createCharacterPoseHold(clip,80,pose,['y'],options)).toThrow('完整');expect(()=>createCharacterPoseHold(clip,40,{...pose,rotation:46},['rotation'],options)).toThrow('范围');expect(()=>createCharacterPoseHold(clip,40,pose,['y'],{...options,leaveEasing:'bad' as 'linear'})).toThrow('缓动');
});
it('round-trips a reusable interval and pastes only a chosen dimension at another time and duration',()=>{
 const clip=characterTrackInspirationClip('double-call'),result=createCharacterPoseHold(clip,40,pose,['y','rotation'],options,'侧身停留'),fragment=importCharacterTrackFragment(exportCharacterTrackFragment(result.fragment)),target={...characterTrackInspirationClip('soft-answer'),duration:700},next=pasteCharacterTrackFragment(target,{},fragment,{mode:'overwrite',axes:['rotation'],start:10,span:60,values:true,easing:true,timing:false,reinterpretUnit:false});
 expect(next.clip.duration).toBe(700);expect(characterPoseTracks(next.clip).y).toEqual(characterPoseTracks(target).y);expect(characterPoseTracks(next.clip).rotation.map(p=>p.at)).toEqual(expect.arrayContaining([10,23.33,43.33,70]));expect(characterPoseTracks(next.clip).rotation.filter(p=>p.value===-7)).toHaveLength(2);
 for(const kind of ['soft','linger','quick'] as const)expect(()=>createCharacterPoseHold(clip,40,pose,['y'],characterPoseHoldStart(40,kind))).not.toThrow();
});
