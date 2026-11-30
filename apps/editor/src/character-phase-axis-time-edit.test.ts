import {expect,it} from 'vitest';
import type {StoryMotion} from '@world-studio/story-language';
import {alignPhaseAxisWindows,editPhaseAxisWindows,phaseAxisEditLimits,phaseAxisTimeData,phaseAxisViewport} from './character-phase-axis-time-edit';
import {captureCharacterPhaseRecipe,exportCharacterPhaseRecipe,importCharacterPhaseRecipe,useCharacterPhaseRecipe,DEFAULT_PHASE_RECIPE_USE} from './character-phase-recipes';
import {DEFAULT_PHASE_VARIANT} from './character-phase-starts';
export const axisTimeFixture:StoryMotion={kind:'sway',duration:2400,strength:1,easing:'linear',repeat:3,loop:true,shape:{x:1,y:-.3,rotation:2,scale:1.02,timing:{rotation:{start:20,end:80,easing:'ease-in'},scale:{start:10,end:60,easing:'ease-out'}}},composition:{entrance:{kind:'rise-in',duration:1000,strength:1,easing:'ease-in-out',repeat:1,shape:{x:12,y:3,rotation:6,scale:.95,path:{control1X:4,control1Y:1,control2X:9,control2Y:2,time:5,hold:1},timing:{rotation:{start:20,end:80,easing:'ease-in'},scale:{start:10,end:60,easing:'ease-out'}}}},entranceDelay:137,sequence:'after-entry',idleDelay:190,reactionDelay:245,reaction:{kind:'nod',duration:700,strength:1,easing:'ease-out',repeat:2},exit:{kind:'shrink-out',duration:1200,strength:1,easing:'ease-in',repeat:1,direction:'left',distance:40,scale:.7},exitAfter:'after-reaction',exitDelay:317}};
it('moves two intervals atomically, keeping their widths, easing, path, amplitudes, siblings and waits',()=>{
 const m=axisTimeFixture,before=JSON.stringify(m),next=editPhaseAxisWindows(m,'entrance',['rotation','scale','rotation'],'move',50),d=phaseAxisTimeData(next,'entrance');expect(d.timing).toEqual({rotation:{start:25,end:85,easing:'ease-in'},scale:{start:15,end:65,easing:'ease-out'}});
 expect({...next.composition,entrance:m.composition!.entrance}).toEqual(m.composition);expect({...next.composition!.entrance!.shape,timing:undefined}).toEqual({...m.composition!.entrance!.shape,timing:undefined});expect(next.shape).toEqual(m.shape);expect(JSON.stringify(m)).toBe(before);
});
it('resizes a shared edge, preserves other endpoints and rejects the entire crossing or overflow',()=>{
 const m=axisTimeFixture,next=editPhaseAxisWindows(m,'entrance',['rotation','scale'],'start',100);expect(phaseAxisTimeData(next,'entrance').timing?.scale).toEqual({start:20,end:60,easing:'ease-out'});expect(phaseAxisTimeData(next,'entrance').timing?.rotation?.end).toBe(80);
 expect(()=>editPhaseAxisWindows(m,'entrance',['rotation','scale'],'start',500)).toThrow('整组未应用');expect(()=>editPhaseAxisWindows(m,'entrance',['rotation','scale'],'move',300)).toThrow();expect(()=>editPhaseAxisWindows(m,'entrance',['rotation'],'end',NaN)).toThrow();expect(()=>editPhaseAxisWindows(m,'idle',['opacity'],'start',1)).toThrow();expect(phaseAxisEditLimits(m,'entrance',['rotation','scale'],'move')).toEqual({min:-100,max:200});
 const limit=phaseAxisEditLimits(m,'entrance',['rotation','scale'],'start');expect(phaseAxisTimeData(editPhaseAxisWindows(m,'entrance',['rotation','scale'],'start',limit.max),'entrance').timing?.scale?.start).toBe(59.99);
});
it('creates a window from inherited timing only after a meaningful edit and scales idle changes to the first traversal',()=>{
 const m=axisTimeFixture;expect(editPhaseAxisWindows(m,'entrance',['opacity'],'start',.001)).toBe(m);const n=editPhaseAxisWindows(m,'entrance',['opacity'],'start',100);expect(phaseAxisTimeData(n,'entrance').timing?.opacity).toEqual({start:10,end:100,easing:'ease-in-out'});
 const idle=editPhaseAxisWindows(m,'idle',['rotation','scale'],'move',60);expect(phaseAxisTimeData(idle,'idle').timing?.rotation).toEqual({start:30,end:90,easing:'ease-in'});expect(idle.repeat).toBe(3);expect(idle.loop).toBe(true);expect(idle.composition).toEqual(m.composition);
});
it('aligns only one boundary, copies full windows including easing, and restores inheritance without affecting unselected axes',()=>{
 const m=axisTimeFixture,aligned=alignPhaseAxisWindows(m,'entrance',['rotation','scale'],'rotation','start');expect(phaseAxisTimeData(aligned,'entrance').timing?.scale).toEqual({start:20,end:60,easing:'ease-out'});const copied=alignPhaseAxisWindows(m,'entrance',['rotation','scale'],'rotation','copy');expect(phaseAxisTimeData(copied,'entrance').timing?.scale).toEqual(phaseAxisTimeData(m,'entrance').timing?.rotation);
 const inherited=alignPhaseAxisWindows(m,'entrance',['scale','opacity'],'opacity','copy');expect(phaseAxisTimeData(inherited,'entrance').timing?.scale).toBeUndefined();expect(phaseAxisTimeData(inherited,'entrance').timing?.rotation).toEqual(phaseAxisTimeData(m,'entrance').timing?.rotation);expect(()=>alignPhaseAxisWindows(m,'entrance',['rotation','scale'],'opacity','start')).toThrow();
 const late=editPhaseAxisWindows(m,'entrance',['rotation'],'start',500);expect(()=>alignPhaseAxisWindows(late,'entrance',['rotation','scale'],'rotation','start')).toThrow('整组未应用');
});
it('clamps time windows when changing phase length and leaves authored values outside view state',()=>{
 expect(phaseAxisViewport({mode:'first',zoom:4,start:700},600,2400)).toEqual({domain:600,span:150,start:450,end:600,zoom:4});expect(phaseAxisViewport({mode:'cycle',zoom:2,start:-30},600,2400)).toEqual({domain:2400,span:1200,start:0,end:1200,zoom:2});expect(phaseAxisViewport({mode:'first',zoom:3,start:NaN},600,2400).span).toBe(600);
});
it('reuses directly edited windows through a portable phase recipe at the target duration',()=>{
 const m=editPhaseAxisWindows(axisTimeFixture,'entrance',['rotation','scale'],'move',50),recipe=importCharacterPhaseRecipe(exportCharacterPhaseRecipe(captureCharacterPhaseRecipe('时间条细调','entrance','首程直接编辑',m,DEFAULT_PHASE_VARIANT))),target={...axisTimeFixture,composition:{...axisTimeFixture.composition!,entrance:{...axisTimeFixture.composition!.entrance!,duration:500}}};
 const next=useCharacterPhaseRecipe(target,recipe,{...DEFAULT_PHASE_RECIPE_USE,mode:'axis-timing'});expect(phaseAxisTimeData(next,'entrance').window('rotation').start/100*500).toBe(125);expect(next.composition!.entrance!.duration).toBe(500);expect(next.composition!.entrance!.shape!.path).toEqual(target.composition!.entrance!.shape!.path);
});
