import {expect,it} from 'vitest';
import {STORY_POSE_AXES,validateStoryMotionTracks} from '@world-studio/story-language';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';
import {characterTrackPoseAt,writeCharacterTrackPoseAt,captureCharacterTrackPose,loadCharacterTrackPose,characterTrackPosePresets,characterTrackPoseVisual} from './character-track-pose';
import {exportCharacterTrackFragment,importCharacterTrackFragment,validateCharacterTrackFragment} from './character-track-fragments';

it('updates existing and new same-time keys atomically while keeping every other key, axis and clip property',()=>{
 const clip=characterTrackInspirationClip('double-call'),before=structuredClone(clip),pose=characterTrackPoseAt(clip,35),next=writeCharacterTrackPoseAt(clip,35,{...pose,x:17.25,rotation:-1.25},['x','rotation'],'ease-out'),a=characterPoseTracks(next.clip),b=characterPoseTracks(clip);
 expect(a.x).toHaveLength(b.x.length);expect(a.rotation).toHaveLength(b.rotation.length+1);expect(a.x[next.selection.x![0]!]).toEqual({at:35,value:17.25,easing:'ease-out'});expect(a.rotation[next.selection.rotation![0]!]).toEqual({at:35,value:-1.25,easing:'ease-out'});for(const axis of ['y','scale'] as const)expect(a[axis]).toEqual(b[axis]);expect(a.x.filter(p=>p.at!==35)).toEqual(b.x.filter(p=>p.at!==35));expect({...next.clip,shape:undefined}).toEqual({...clip,shape:undefined});expect(clip).toEqual(before);
 const same=writeCharacterTrackPoseAt(next.clip,35,{...pose,x:17.25,rotation:-1.25},['x','rotation']);expect(same.clip).toBe(next.clip);
});
it('rejects an overfull axis or invalid pose without partially adding another track and skips locked axes',()=>{
 const clip=characterTrackInspirationClip('double-call'),tracks=characterPoseTracks(clip),full=withCharacterPoseTracks(clip,{...tracks,rotation:Array.from({length:12},(_,i)=>({at:Number((i*100/11).toFixed(2)),value:0,easing:'linear' as const}))}),before=structuredClone(full),pose={x:10,y:20,rotation:6,scale:1.04};
 expect(()=>writeCharacterTrackPoseAt(full,50,pose,['x','rotation'])).toThrow('12');expect(full).toEqual(before);expect(()=>writeCharacterTrackPoseAt(clip,50,{...pose,rotation:46},['x','rotation'])).toThrow('范围');expect(()=>writeCharacterTrackPoseAt(clip,0,pose,['x'])).toThrow('起止');expect(()=>writeCharacterTrackPoseAt(clip,100,pose,['x'])).toThrow('起止');expect(()=>writeCharacterTrackPoseAt(clip,50,pose,['x','x'])).toThrow('不同');expect(()=>writeCharacterTrackPoseAt(clip,50,pose,['x'],'keep',['x'])).toThrow('锁定');
 const skipped=writeCharacterTrackPoseAt(clip,50,pose,['x','rotation'],'keep',['rotation']);expect(characterPoseTracks(skipped.clip).rotation).toEqual(tracks.rotation);expect(skipped.selection.rotation).toBeUndefined();expect(characterPoseTracks(skipped.clip).x.some(p=>p.at===50 && p.value===10)).toBe(true);
});
it('preserves outgoing easing on an existing key and rounds each dimension at its supported precision',()=>{
 const clip=characterTrackInspirationClip('double-call'),pose={x:12.3456,y:-6.7891,rotation:4.34149,scale:1.034567},next=writeCharacterTrackPoseAt(clip,35,pose,STORY_POSE_AXES),tracks=characterPoseTracks(next.clip);
 expect(tracks.x[next.selection.x![0]!]).toMatchObject({value:12.35,easing:characterPoseTracks(clip).x[2]!.easing});expect(tracks.y[next.selection.y![0]!]!.value).toBe(-6.79);expect(tracks.rotation[next.selection.rotation![0]!]!.value).toBe(4.341);expect(tracks.scale[next.selection.scale![0]!]!.value).toBe(1.03457);
});
it('round-trips a zero-span pose and borrows only selected shared axes with explicit unit interpretation',()=>{
 const source=characterTrackInspirationClip('double-call'),pose={x:12.5,y:-9,rotation:-1.25,scale:1.05},snapshot=captureCharacterTrackPose(source,35,pose,['x','rotation'],'单个招呼姿态'),restored=importCharacterTrackFragment(exportCharacterTrackFragment(snapshot)),target=characterTrackInspirationClip('soft-answer','stage'),current=characterTrackPoseAt(target,50);
 expect(validateCharacterTrackFragment(restored)).toBe(true);expect(restored.span).toBe(0);expect(restored.tracks.x).toEqual([{at:0,value:12.5,easing:'ease-in-out'}]);expect(()=>loadCharacterTrackPose(target,current,restored,['x','rotation'])).toThrow('单位');expect(loadCharacterTrackPose(target,current,restored,['rotation'])).toEqual({...current,rotation:-1.25});expect(loadCharacterTrackPose(target,current,restored,['x','y','rotation'],true)).toEqual({...current,x:12.5,rotation:-1.25});expect(()=>loadCharacterTrackPose(target,current,restored,['scale'])).toThrow('来源');expect(()=>loadCharacterTrackPose(target,current,{...restored,span:10},['rotation'])).toThrow('单个姿态');
});
it('offers six distinct editable pose starts in every supported displacement unit',()=>{
 for(const unit of ['px','stage','character'] as const){const items=characterTrackPosePresets(characterTrackInspirationClip('soft-answer',unit));expect(new Set(items.map(p=>JSON.stringify(p.fragment.tracks))).size).toBe(6);for(const item of items){expect(validateCharacterTrackFragment(item.fragment)).toBe(true);expect(item.fragment.unit).toBe(unit);expect(validateStoryMotionTracks(characterPoseTracks(characterTrackPoseVisual(item.fragment)),unit==='px'?240:100)).toBe(true);}}
});
