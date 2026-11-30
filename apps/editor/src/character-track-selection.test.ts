// @vitest-environment node
import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {readStoryMotion,storyMotionParameters,type StoryMotionClip,type StoryMotionTrackPoint} from '@world-studio/story-language';
import {transformCharacterTracks,selectCharacterTrackBand,characterTrackSelectionBounds} from './character-track-selection';
import {captureCharacterTrackFragment,pasteCharacterTrackFragment,validateCharacterTrackFragment,exportCharacterTrackFragment,importCharacterTrackFragment,readCharacterTrackFragments,writeCharacterTrackFragments,type CharacterTrackFragmentPaste} from './character-track-fragments';
import {exportMotionPreset,importMotionPreset} from './motion-presets';
const points=(rows:number[][]):StoryMotionTrackPoint[]=>rows.map(([at,value])=>({at:at!,value:value!,easing:'linear'}));
const clip:StoryMotionClip={kind:'nod',duration:1000,strength:1,easing:'linear',repeat:1,shape:{x:10,y:3,rotation:6,scale:1.03,tracks:{x:points([[0,0],[10,10],[30,-20],[70,15],[100,0]]),y:points([[0,0],[20,5],[80,-4],[100,0]]),rotation:points([[0,0],[15,-6],[40,8],[75,3],[100,0]]),scale:points([[0,1],[25,.95],[60,1.08],[100,1]])}}};
const selection={x:[1,2],rotation:[1,2],scale:[1]},fragment=()=>captureCharacterTrackFragment(clip,{x:[1,2],rotation:[1,2]},'探身片段');
const options:CharacterTrackFragmentPaste={mode:'insert',axes:['x','rotation'],start:45,span:20,values:true,easing:true,timing:false,reinterpretUnit:false};
it('selects across tracks by time, supports add/subtract and excludes locked tracks from operations',()=>{
 const selected=selectCharacterTrackBand(clip.shape!.tracks!,{},10,40,['x','y','rotation','scale'],'replace',['y']);expect(selected).toEqual(selection);expect(characterTrackSelectionBounds(clip.shape!.tracks!,selected)).toMatchObject({from:10,to:40,count:5});
 const add=selectCharacterTrackBand(clip.shape!.tracks!,selected,60,80,['x','rotation'],'add');expect(add.x).toEqual([1,2,3]);expect(selectCharacterTrackBand(clip.shape!.tracks!,add,20,40,['x'],'subtract').x).toEqual([1,3]);
 expect(()=>selectCharacterTrackBand(clip.shape!.tracks!,{},50,20,['x'],'replace')).toThrow();
});
it('moves the entire unlocked selection together and clamps gestures uniformly at neighboring nodes',()=>{
 const moved=transformCharacterTracks(clip,selection,{kind:'move',delta:5},['rotation']).clip.shape!.tracks!;expect(moved.x.map(p=>p.at)).toEqual([0,15,35,70,100]);expect(moved.scale[1]!.at).toBe(30);expect(moved.rotation).toEqual(clip.shape!.tracks!.rotation);expect(moved.x.map(p=>p.value)).toEqual(clip.shape!.tracks!.x.map(p=>p.value));
 const clamped=transformCharacterTracks(clip,selection,{kind:'move',delta:100,clamp:true}).clip.shape!.tracks!;expect(clamped.rotation[2]!.at).toBe(74.99);expect(clamped.x[1]!.at).toBe(44.99);expect(()=>transformCharacterTracks(clip,selection,{kind:'move',delta:100})).toThrow();expect(clip.shape!.tracks!.x[1]!.at).toBe(10);
});
it('stretches around a common anchor, rejects crossings and handles easing, mirror and deletion atomically',()=>{
 const stretched=transformCharacterTracks(clip,selection,{kind:'stretch',percent:150,anchor:'first'}).clip.shape!.tracks!;expect(stretched.x[2]!.at).toBe(40);expect(stretched.rotation[1]!.at).toBe(17.5);expect(stretched.scale[1]!.at).toBe(32.5);expect(()=>transformCharacterTracks(clip,selection,{kind:'stretch',percent:400,anchor:'first'})).toThrow();
 const eased=transformCharacterTracks(clip,selection,{kind:'ease',easing:'ease-out'}).clip.shape!.tracks!;expect(eased.x[1]!.easing).toBe('ease-out');expect(eased.y).toEqual(clip.shape!.tracks!.y);
 const mirror=transformCharacterTracks(clip,selection,{kind:'mirror'}).clip.shape!.tracks!;expect(mirror.x[1]!.value).toBe(-10);expect(mirror.rotation[1]!.value).toBe(6);expect(mirror.scale).toEqual(clip.shape!.tracks!.scale);
 const removed=transformCharacterTracks(clip,selection,{kind:'delete'},['rotation']);expect(removed.clip.shape!.tracks!.x).toHaveLength(3);expect(removed.clip.shape!.tracks!.rotation).toHaveLength(5);expect(removed.selection).toEqual({rotation:[1,2]});
});
it('rejects stale, duplicate or endpoint selections while allowing locked selections to stay untouched',()=>{
 for(const selected of [{x:[0]},{x:[4]},{x:[1,1]},{x:[-1]},{x:[9]}])expect(()=>transformCharacterTracks(clip,selected,{kind:'move',delta:1})).toThrow();expect(()=>transformCharacterTracks(clip,{x:[1]},{kind:'move',delta:1},['x'])).toThrow(/未锁定/);
});
it('captures only selected interior points with shared relative timing and an immutable snapshot',()=>{
 const f=fragment();expect(f.span).toBe(30);expect(f.tracks.x!.map(p=>p.at)).toEqual([0,20]);expect(f.tracks.rotation!.map(p=>p.at)).toEqual([5,30]);expect(f.tracks).not.toHaveProperty('y');expect(f.tracks.x![0]).not.toBe(clip.shape!.tracks!.x[1]);
 const unlocked=captureCharacterTrackFragment(clip,selection,'只借身体',['rotation']);expect(unlocked.tracks).not.toHaveProperty('rotation');
});
it('inserts selected dimensions with shared timing and preserves every other axis and existing node',()=>{
 const result=pasteCharacterTrackFragment(clip,{},fragment(),options);expect(result.clip.shape!.tracks!.x.map(p=>p.at)).toEqual([0,10,30,45,58.33,70,100]);expect(result.clip.shape!.tracks!.rotation.map(p=>p.at)).toEqual([0,15,40,48.33,65,75,100]);expect(result.clip.shape!.tracks!.y).toEqual(clip.shape!.tracks!.y);expect(result.selection).toEqual({x:[3,4],rotation:[3,4]});
 const locked=pasteCharacterTrackFragment(clip,{},fragment(),options,['x']);expect(locked.clip.shape!.tracks!.x).toEqual(clip.shape!.tracks!.x);expect(locked.selection.x).toBeUndefined();
 const preset={name:'局部取用结果',target:'character' as const,motion:result.clip};expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);expect(readStoryMotion('show','show',storyMotionParameters(result.clip))).toEqual(result.clip);
});
it('overwrites only chosen axes in the interval and rejects overlaps and capacity errors before writing',()=>{
 const overwritten=pasteCharacterTrackFragment(clip,{},fragment(),{...options,mode:'overwrite',start:10,span:50}).clip.shape!.tracks!;expect(overwritten.x.map(p=>p.at)).toEqual([0,10,43.33,70,100]);expect(overwritten.y).toEqual(clip.shape!.tracks!.y);
 expect(()=>pasteCharacterTrackFragment(clip,{},fragment(),{...options,start:10})).toThrow(/已有节点/);
 const many={...fragment(),span:90,tracks:{x:Array.from({length:10},(_,i)=>({at:i*10,value:1,easing:'linear' as const}))}};expect(()=>pasteCharacterTrackFragment(clip,{},many,{...options,axes:['x'],start:1,span:90})).toThrow(/超过12/);expect(clip.shape!.tracks!.x).toHaveLength(5);
});
it('replaces selected targets, broadcasts a single point and keeps target time unless explicitly borrowed',()=>{
 const f={...fragment(),tracks:{rotation:[{at:0,value:-9,easing:'ease-out' as const}]},span:0};const result=pasteCharacterTrackFragment(clip,{rotation:[1,2]},f,{...options,mode:'replace',axes:['rotation']});expect(result.clip.shape!.tracks!.rotation.slice(1,3)).toEqual([{at:15,value:-9,easing:'ease-out'},{at:40,value:-9,easing:'ease-out'}]);
 expect(()=>pasteCharacterTrackFragment(clip,{rotation:[1,2]},f,{...options,mode:'replace',axes:['rotation'],timing:true})).toThrow();expect(()=>pasteCharacterTrackFragment(clip,{rotation:[1]},fragment(),{...options,mode:'replace',axes:['rotation']})).toThrow(/节点数相同/);
 const changed={...fragment(),tracks:{...fragment().tracks,x:[{at:0,value:12,easing:'ease-in' as const},{at:25,value:14,easing:'ease-in' as const}]}};expect(pasteCharacterTrackFragment(clip,{x:[1,2],rotation:[1,2]},changed,{...options,mode:'replace',timing:true}).clip.shape!.tracks!.x[2]!.at).toBe(35);
});
it('supports easing-only reuse with sampled target values and explicit displacement unit interpretation',()=>{
 const eased=pasteCharacterTrackFragment(clip,{},fragment(),{...options,values:false,easing:true}).clip.shape!.tracks!;expect(eased.x[3]!.value).toBe(-6.88);expect(eased.x[3]!.value).not.toBe(fragment().tracks.x![0]!.value);
 const relative={...clip,shape:{...clip.shape!,unit:'stage' as const}};expect(()=>pasteCharacterTrackFragment(relative,{},fragment(),options)).toThrow(/单位不同/);expect(pasteCharacterTrackFragment(relative,{},fragment(),{...options,reinterpretUnit:true}).clip.shape!.unit).toBe('stage');expect(pasteCharacterTrackFragment(relative,{},fragment(),{...options,axes:['rotation']}).clip.shape!.tracks!.x).toEqual(clip.shape!.tracks!.x);
});
it('strictly validates portable fragment data and enforces file and project library limits',()=>{
 const f=fragment();expect(importCharacterTrackFragment(exportCharacterTrackFragment(f))).toEqual(f);for(const invalid of [{...f,unknown:1},{...f,name:' '},{...f,span:31},{...f,tracks:{...f.tracks,opacity:[]}},{...f,tracks:{x:[{at:0,value:241,easing:'linear'}]}},{...f,tracks:{x:[{at:0,value:1,easing:'bounce'}]}},{...f,tracks:{x:[{at:0,value:1,easing:'linear',pose:{}}]}},{...f,tracks:{x:undefined}},{...f,tracks:{}}])expect(validateCharacterTrackFragment(invalid)).toBe(false);
 expect(()=>importCharacterTrackFragment(' '.repeat(16385))).toThrow(/16KB/);expect(()=>importCharacterTrackFragment(JSON.stringify({format:'world-character-track-fragment',schemaVersion:2,fragment:f}))).toThrow();
 const project=createProjectTemplate('轨道片段','018f08d8-71a1-7bc2-a627-2f4a843ee150'),saved=writeCharacterTrackFragments(project,[f]);expect(readCharacterTrackFragments(saved)).toEqual([f]);expect(saved.scripts).toBe(project.scripts);expect(project.ui.preservedFields?.characterTrackFragments).toBeUndefined();expect(()=>writeCharacterTrackFragments(project,[f,f])).toThrow();expect(()=>writeCharacterTrackFragments(project,Array.from({length:33},(_,i)=>({...f,name:String(i)})))).toThrow();
});
