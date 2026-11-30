// @vitest-environment node
import {expect,it} from 'vitest';
import {sampleStoryMotionTracks,type StoryMotionClip} from '@world-studio/story-language';
import {characterTrackViewport,keyCharacterTracksAt,snapCharacterTrackTime,trackTimeX,trackXTime,zoomCharacterTrackViewport} from './character-track-time-view';
const p=(at:number,value:number)=>({at,value,easing:'linear' as const});
const clip:StoryMotionClip={kind:'nod',duration:800,strength:1,easing:'linear',repeat:3,shape:{x:10,y:2,rotation:5,scale:1.1,tracks:{x:[p(0,0),p(20,10),p(100,0)],y:[p(0,0),p(40,2),p(100,0)],rotation:[p(0,0),p(60,5),p(100,0)],scale:[p(0,1),p(80,1.1),p(100,1)]}}};
it('zooms around the focus, clamps both ends and maps screen coordinates through the visible span',()=>{
 expect(zoomCharacterTrackViewport({start:0,end:100},2,40)).toEqual({start:20,end:70});
 expect(characterTrackViewport(99,25)).toEqual({start:75,end:100});expect(characterTrackViewport(-4,1)).toEqual({start:0,end:6.25});
 const v={start:25,end:50};expect(trackTimeX(37.5,v)).toBe(360);expect(trackXTime(360,v)).toBe(37.5);expect(trackXTime(120,v)).toBe(25);
 expect(zoomCharacterTrackViewport(v,.5,0)).toEqual({start:25,end:75});
});
it('snaps in screen pixels to unselected nodes, playhead or chosen grid and excludes locked axes',()=>{
 const tracks=clip.shape!.tracks!,v={start:0,end:100},both={mode:'both' as const,grid:5};
 expect(snapCharacterTrackTime(39.4,v,both,tracks)).toEqual({time:40,kind:'node'});
 expect(snapCharacterTrackTime(39.4,v,{mode:'nodes',grid:5},tracks,{},['y'])).toEqual({time:39.4,kind:null});
 expect(snapCharacterTrackTime(20.2,v,{mode:'nodes',grid:5},tracks,{x:[1]}).kind).toBeNull();
 expect(snapCharacterTrackTime(45.2,v,both,tracks,{},[],45)).toEqual({time:45,kind:'playhead'});
 expect(snapCharacterTrackTime(44.7,v,{mode:'grid',grid:5},tracks)).toEqual({time:45,kind:'grid'});
 expect(snapCharacterTrackTime(39.4,{start:30,end:40},both,tracks).kind).toBeNull();
 expect(snapCharacterTrackTime(39.4,v,{mode:'off',grid:5},tracks).time).toBe(39.4);
});
it('creates sampled keys atomically on chosen unlocked dimensions and selects existing keys without duplication',()=>{
 const before=JSON.stringify(clip),sample=sampleStoryMotionTracks(clip.shape!.tracks!,40),r=keyCharacterTracksAt(clip,40,['x','y','rotation','scale'],['scale']);
 expect(r.clip.repeat).toBe(3);expect(r.clip.duration).toBe(800);expect(r.clip.shape!.tracks!.scale).toEqual(clip.shape!.tracks!.scale);expect(r.selection).toEqual({x:[2],y:[1],rotation:[1]});
 expect(r.clip.shape!.tracks!.x[2]).toMatchObject({at:40,value:sample.x,easing:'ease-in-out'});expect(r.clip.shape!.tracks!.y).toHaveLength(3);
 expect(keyCharacterTracksAt(clip,20,['x']).clip).toBe(clip);expect(JSON.stringify(clip)).toBe(before);
});
it('rejects endpoints, no unlocked choices and full axes without leaving a partial insertion',()=>{
 for(const at of [0,100,-1,NaN,30.001])expect(()=>keyCharacterTracksAt(clip,at,['x'])).toThrow();expect(()=>keyCharacterTracksAt(clip,30,['x'],['x'])).toThrow(/未锁定/);
 const full={...clip,shape:{...clip.shape!,tracks:{...clip.shape!.tracks!,y:Array.from({length:12},(_,i)=>p(i===11?100:i*8,0))}}},before=JSON.stringify(full);
 expect(()=>keyCharacterTracksAt(full,35,['x','y'])).toThrow(/纵向位移已有12/);expect(JSON.stringify(full)).toBe(before);
});
