import {expect,it} from 'vitest';
import type {StoryMotion,StoryMotionExitPath} from '@world-studio/story-language';
import {createProjectTemplate,loadProject,saveProject} from '@world-studio/project-domain';
import {phaseBoundaryChunks,type PhaseTimeBoundary} from './character-phase-boundaries';
import {phaseBoundaryGroupLimits,transformPhaseTimeBoundaries} from './character-phase-boundary-selection';
import {setCharacterPhaseClock} from './character-phase-tempo';
import {captureCharacterPhaseRecipe,exportCharacterPhaseRecipe,importCharacterPhaseRecipe,readCharacterPhaseRecipes,writeCharacterPhaseRecipes} from './character-phase-recipes';
import {DEFAULT_PHASE_VARIANT} from './character-phase-starts';
const path:StoryMotionExitPath={x:20,y:-6,control1X:9,control1Y:-3,control2X:16,control2Y:-5,time:4,hold:1,easing:'smooth',via:[{x:8,y:3,control1X:2,control1Y:1,control2X:6,control2Y:2,time:2,hold:1,tangent:'smooth',easing:'decelerate'}]}, {x:_x,y:_y,...curve}=path;
const motion:StoryMotion={kind:'sway',duration:3200,strength:1,easing:'linear',repeat:3,loop:true,shape:{x:20,y:-6,rotation:7,scale:1.04,unit:'stage',pivotX:40,pivotY:80,path:curve},composition:{entrance:{kind:'rise-in',duration:800,strength:1,easing:'linear',repeat:1,shape:{x:20,y:-6,rotation:7,scale:1.04,unit:'stage',path:curve}},entranceDelay:137,reaction:{kind:'nod',duration:900,strength:1,easing:'linear',repeat:2},reactionDelay:245,idleDelay:190,sequence:'after-entry',exit:{kind:'shrink-out',duration:800,strength:1,easing:'linear',repeat:1,direction:'left',distance:14,scale:.8,path},exitAfter:'after-reaction',exitDelay:317}};
const first:PhaseTimeBoundary[]=[{index:0,kind:'move'},{index:0,kind:'hold'}],all:PhaseTimeBoundary[]=[...first,{index:1,kind:'move'},{index:1,kind:'hold'}];
const clocks=(m:StoryMotion,phase:'entrance'|'idle'|'exit'='exit')=>phaseBoundaryChunks(m,phase).map(c=>Number(c.end.toFixed(6)));
const shift=(m:StoryMotion,items:PhaseTimeBoundary[],delta:number,mode:'fixed'|'ripple'='fixed')=>transformPhaseTimeBoundaries(m,'exit',items,{kind:'shift',delta},mode);
it('moves all chosen clocks simultaneously, preserves internal gaps and keeps unselected fixed clocks',()=>{
 const next=shift(motion,first,50);expect(clocks(next)).toEqual([250,350,700,800]);expect(phaseBoundaryGroupLimits(motion,'exit',first,'fixed')).toEqual({min:-199,max:399});expect(next.composition!.exit!.duration).toBe(800);expect({...next.composition,exit:motion.composition!.exit}).toEqual(motion.composition);expect(next.shape).toEqual(motion.shape);
 expect(shift(motion,[...first,first[0]!],50)).toEqual(next);expect(shift(motion,first,0)).toBe(motion);
});
it('ripples the suffix once after the last selected clock and supports disjoint selections',()=>{
 expect(clocks(shift(motion,first,50,'ripple'))).toEqual([250,350,750,850]);expect(shift(motion,first,50,'ripple').composition!.exit!.duration).toBe(850);
 const next=shift(motion,[all[0]!,all[2]!],50,'ripple');expect(clocks(next)).toEqual([250,300,750,850]);expect(phaseBoundaryGroupLimits(motion,'exit',[all[0]!,all[2]!],'fixed')).toEqual({min:-199,max:100});
});
it('stretches around either selected endpoint or stage zero without changing geometry, local easing or scheduling',()=>{
 const next=transformPhaseTimeBoundaries(motion,'exit',first,{kind:'scale',percent:150,anchor:'start'},'fixed');expect(clocks(next)).toEqual([200,350,700,800]);
 expect(clocks(transformPhaseTimeBoundaries(motion,'exit',first,{kind:'scale',percent:150,anchor:'end'},'fixed'))).toEqual([150,300,700,800]);
 expect(clocks(transformPhaseTimeBoundaries(motion,'exit',first,{kind:'scale',percent:150,anchor:'zero'},'ripple'))).toEqual([300,450,850,950]);
 const p=next.composition!.exit!.path!;expect({...p,time:path.time,hold:path.hold,via:p.via!.map((v,i)=>({...v,time:path.via![i]!.time,hold:path.via![i]!.hold}))}).toEqual(path);
});
it('uses reversed entrance clocks and derives a complete looping idle cycle from the first traversal',()=>{
 const reverse=phaseBoundaryChunks(motion,'entrance').slice(0,2),next=transformPhaseTimeBoundaries(motion,'entrance',reverse,{kind:'shift',delta:25},'fixed');expect(clocks(next,'entrance')).toEqual([125,525,600,800]);expect(next.composition!.entranceDelay).toBe(137);
 const idle=transformPhaseTimeBoundaries(motion,'idle',first,{kind:'shift',delta:25},'ripple');expect(clocks(idle,'idle')).toEqual([225,325,725,825]);expect(idle.duration).toBe(3300);expect(idle.repeat).toBe(3);expect(idle.loop).toBe(true);expect(idle.composition).toEqual(motion.composition);
});
it('protects crossings, zero holds, unknown or locked boundaries, scale and duration limits atomically',()=>{
 const before=JSON.stringify(motion);for(const run of [()=>shift(motion,first,400),()=>shift(motion,first,-200),()=>shift(motion,all,5),()=>shift(motion,[],5),()=>shift(motion,[{index:6,kind:'move'}],5),()=>shift(motion,first,NaN),()=>shift(motion,all,5000,'ripple'),()=>transformPhaseTimeBoundaries(motion,'exit',first,{kind:'scale',percent:0,anchor:'start'},'fixed')])expect(run).toThrow();expect(JSON.stringify(motion)).toBe(before);
 const zero={...motion,composition:{...motion.composition!,exit:{...motion.composition!.exit!,path:{...path,hold:0}}}};expect(()=>shift(zero,[all[2]!],1)).toThrow();expect(clocks(shift(zero,[all[2]!,all[3]!],1,'ripple')).at(-1)).toBe(801);
});
it('rebases actual nonlinear times once while retaining all unselected clocks to millisecond precision',()=>{
 const eased=setCharacterPhaseClock(motion,'exit',800,'ease-in-out'),before=clocks(eased),next=shift(eased,first,20),after=clocks(next);expect(next.composition!.exit!.easing).toBe('linear');expect(Math.abs(after[0]!-before[0]!-20)).toBeLessThan(1.1);expect(Math.abs(after[1]!-before[1]!-20)).toBeLessThan(1.1);expect(Math.abs(after[2]!-before[2]!)).toBeLessThan(1.1);expect(after[3]).toBe(800);
});
it('saves transformed sources in portable recipes and project reopen without baking or losing editable path details',()=>{
 const next=shift(motion,first,50),recipe=captureCharacterPhaseRecipe('整组停留','exit','选区共同编辑',next,DEFAULT_PHASE_VARIANT);expect(importCharacterPhaseRecipe(exportCharacterPhaseRecipe(recipe))).toEqual(recipe);
 const project=createProjectTemplate('选区','018f08d8-71a1-7bc2-a627-2f4a843ee150'),restored=readCharacterPhaseRecipes(loadProject(saveProject(writeCharacterPhaseRecipes(project,[recipe]))))[0]!;expect(clocks(restored.source)).toEqual([250,350,700,800]);expect(restored.variant).toEqual(DEFAULT_PHASE_VARIANT);
});
