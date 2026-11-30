import {expect,it} from 'vitest';
import {createProjectTemplate,loadProject,saveProject} from '@world-studio/project-domain';
import type {StoryMotion,StoryMotionExitPath} from '@world-studio/story-language';
import {characterPathMilliseconds} from './character-path-timing';
import {characterPhaseTempo,setCharacterPhaseClock} from './character-phase-tempo';
import {editPhaseTimeBoundary,nudgePhaseBoundaryTime,phaseBoundaryChunks,phaseBoundaryLimits,phaseBoundaryTime,snapPhaseBoundaryTime} from './character-phase-boundaries';
import {DEFAULT_PHASE_VARIANT} from './character-phase-starts';
import {captureCharacterPhaseRecipe,exportCharacterPhaseRecipe,importCharacterPhaseRecipe,readCharacterPhaseRecipes,writeCharacterPhaseRecipes} from './character-phase-recipes';
export const boundaryPath:StoryMotionExitPath={x:20,y:-6,control1X:9,control1Y:-3,control2X:16,control2Y:-5,time:2,hold:.5,easing:'smooth',via:[{x:8,y:3,control1X:2,control1Y:1,control2X:6,control2Y:2,time:1,hold:.5,tangent:'smooth',easing:'decelerate'}]};
const {x:_x,y:_y,...curve}=boundaryPath;
export const boundaryMotion:StoryMotion={kind:'sway',duration:3200,strength:1,easing:'linear',repeat:3,loop:true,shape:{x:20,y:-6,rotation:7,scale:1.04,unit:'stage',pivotX:40,pivotY:80,path:curve},composition:{entrance:{kind:'rise-in',duration:800,strength:1,easing:'linear',repeat:1,shape:{x:20,y:-6,rotation:7,scale:1.04,unit:'stage',path:curve}},entranceDelay:137,reaction:{kind:'nod',duration:900,strength:1,easing:'linear',repeat:2},reactionDelay:245,idleDelay:190,sequence:'after-entry',exit:{kind:'shrink-out',duration:800,strength:1,easing:'linear',repeat:1,direction:'left',distance:14,scale:.8,path:boundaryPath},exitAfter:'after-reaction',exitDelay:317}};
const times=(m:StoryMotion,phase:'entrance'|'idle'|'exit')=>{const s=characterPhaseTempo(m,phase);return characterPathMilliseconds(s.path!,s.clip.duration,s.fraction);};
const geometry=(p:StoryMotionExitPath)=>{const {time:_t,hold:_h,easing:_e,via,...rest}=p;return {...rest,via:via?.map(({time:_t,hold:_h,easing:_e,...n})=>n)};};
it('trades only adjacent chunks in fixed mode and locks the end of the first traversal',()=>{
 const m=boundaryMotion,a=editPhaseTimeBoundary(m,'exit',{index:0,kind:'move'},250,'fixed');expect(times(a,'exit')).toEqual([{move:250,hold:50},{move:400,hold:100}]);expect(a.composition!.exit!.duration).toBe(800);expect(phaseBoundaryTime(a,'exit',{index:0,kind:'hold'})).toBe(300);
 const b=editPhaseTimeBoundary(m,'exit',{index:0,kind:'hold'},350,'fixed');expect(times(b,'exit')).toEqual([{move:200,hold:150},{move:350,hold:100}]);expect(phaseBoundaryTime(b,'exit',{index:1,kind:'hold'})).toBe(800);expect(phaseBoundaryLimits(m,'exit',{index:1,kind:'hold'},'fixed')).toEqual({min:800,max:800,locked:true});expect(editPhaseTimeBoundary(m,'exit',{index:0,kind:'move'},200,'fixed')).toBe(m);
});
it('edits entrance in playback order, with endpoint dwell before reverse movement',()=>{
 const m=boundaryMotion,chunks=phaseBoundaryChunks(m,'entrance');expect(chunks.map(c=>[c.index,c.kind,c.start,c.end])).toEqual([[1,'hold',0,100],[1,'move',100,500],[0,'hold',500,600],[0,'move',600,800]]);
 const a=editPhaseTimeBoundary(m,'entrance',{index:1,kind:'hold'},140,'fixed');expect(times(a,'entrance')).toEqual([{move:200,hold:100},{move:360,hold:140}]);expect(phaseBoundaryTime(a,'entrance',{index:1,kind:'move'})).toBe(500);
 const b=editPhaseTimeBoundary(m,'entrance',{index:1,kind:'move'},550,'fixed');expect(times(b,'entrance')).toEqual([{move:200,hold:50},{move:450,hold:100}]);expect(b.composition!.entranceDelay).toBe(137);
});
it('ripples subsequent times, derives full cycle length for idle and preserves geometry and all sibling scheduling',()=>{
 const m=boundaryMotion,a=editPhaseTimeBoundary(m,'exit',{index:0,kind:'move'},300,'ripple');expect(times(a,'exit')).toEqual([{move:300,hold:100},{move:400,hold:100}]);expect(a.composition!.exit!.duration).toBe(900);expect({...a.composition,exit:m.composition!.exit}).toEqual(m.composition);expect(geometry(a.composition!.exit!.path!)).toEqual(geometry(boundaryPath));
 const b=editPhaseTimeBoundary(m,'idle',{index:0,kind:'hold'},350,'ripple');expect(b.duration).toBe(3400);expect(b.repeat).toBe(3);expect(b.loop).toBe(true);expect(b.composition).toEqual(m.composition);expect(times(b,'idle')).toEqual([{move:200,hold:150},{move:400,hold:100}]);
 const c=editPhaseTimeBoundary(m,'entrance',{index:0,kind:'move'},900,'ripple');expect(c.composition!.entrance!.duration).toBe(900);expect(times(c,'entrance')).toEqual([{move:300,hold:100},{move:400,hold:100}]);
});
it('rebases nonlinear actual times to milliseconds and leaves unrelated boundary clocks within rounding precision',()=>{
 const eased=setCharacterPhaseClock(boundaryMotion,'exit',800,'ease-in'),before=phaseBoundaryChunks(eased,'exit'),target=Math.round(before[0]!.end)+10,next=editPhaseTimeBoundary(eased,'exit',{index:0,kind:'move'},target,'fixed'),after=phaseBoundaryChunks(next,'exit');expect(next.composition!.exit!.easing).toBe('linear');expect(after[0]!.end).toBe(target);expect(after[1]!.end).toBeCloseTo(before[1]!.end,0);expect(after.at(-1)!.end).toBe(800);expect(geometry(next.composition!.exit!.path!)).toEqual(geometry(boundaryPath));
});
it('rejects boundary crossings, invalid indices and duration overflow atomically and supports grid or precise keyboard steps',()=>{
 const m=boundaryMotion,before=JSON.stringify(m);for(const [h,t,mode] of [[{index:0,kind:'move'},301,'fixed'],[{index:0,kind:'move'},0,'fixed'],[{index:1,kind:'hold'},900,'fixed'],[{index:1,kind:'hold'},6000,'ripple'],[{index:7,kind:'move'},200,'fixed'],[{index:0,kind:'move'},NaN,'ripple']] as const)expect(()=>editPhaseTimeBoundary(m,'exit',h,t,mode)).toThrow();expect(JSON.stringify(m)).toBe(before);
 expect(snapPhaseBoundaryTime(247,{enabled:true,grid:25},[246],10)).toBe(246);expect(snapPhaseBoundaryTime(247,{enabled:true,grid:25},[246],10,true)).toBe(247);expect(snapPhaseBoundaryTime(247,{enabled:false,grid:25},[],10)).toBe(247);expect(nudgePhaseBoundaryTime(280,1,{enabled:true,grid:25})).toBe(300);expect(nudgePhaseBoundaryTime(280,1,{enabled:true,grid:25},false,true)).toBe(281);expect(nudgePhaseBoundaryTime(280,1,{enabled:false,grid:25},true)).toBe(290);
});
it('persists dragged timing in editable project recipes and portable files',()=>{
 const m=editPhaseTimeBoundary(boundaryMotion,'exit',{index:0,kind:'move'},250,'fixed'),recipe=captureCharacterPhaseRecipe('拖动告别节奏','exit','拖动首程边界',m,DEFAULT_PHASE_VARIANT),project=createProjectTemplate('边界','018f08d8-71a1-7bc2-a627-2f4a843ee150');expect(importCharacterPhaseRecipe(exportCharacterPhaseRecipe(recipe))).toEqual(recipe);const restored=readCharacterPhaseRecipes(loadProject(saveProject(writeCharacterPhaseRecipes(project,[recipe]))))[0]!;expect(restored.source.composition!.exit!.path!.via![0]).toMatchObject({time:2.5,hold:.5,tangent:'smooth',easing:'decelerate'});expect(geometry(restored.source.composition!.exit!.path!)).toEqual(geometry(boundaryPath));
});
