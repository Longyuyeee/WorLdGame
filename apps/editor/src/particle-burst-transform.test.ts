import {expect,it} from 'vitest';
import {DEFAULT_STAGE_PARTICLE_BURST_LOOK,DEFAULT_STAGE_PARTICLE_BURST_STYLE,DEFAULT_STAGE_PARTICLE_BURST_EXTRAS,stageParticleBurstsText,readStageParticleBursts,type StageParticleBurst} from '@world-studio/story-core';
import {DEFAULT_BURST_TRANSFORM as options,IDENTITY_BURST_TRANSFORM as identity,burstTransformPivot,burstTransformPoint,burstTransformHandle,burstTransformGesture,transformBurstLayouts,boundedBurstTransform} from './particle-burst-transform';
const base={emitterX:50,emitterY:50,emitterWidth:20,emitterHeight:10,particleDirection:35,color:'#aabbcc',particleTravelDuration:4200};
const fixture=():readonly StageParticleBurst[]=>[{at:0,count:12,enabled:true},{at:500,count:18,enabled:true,look:{...DEFAULT_STAGE_PARTICLE_BURST_LOOK,offsetEnabled:true,offsetX:20,offsetY:-10,directionEnabled:true,direction:135},style:{...DEFAULT_STAGE_PARTICLE_BURST_STYLE,sizeEnabled:true,size:90,speedEnabled:true,speed:65},extras:{...DEFAULT_STAGE_PARTICLE_BURST_EXTRAS,rotationEnabled:true,rotation:30},sway:{override:true,enabled:true,amplitude:5,period:3200}},{at:1000,count:24,enabled:false,look:{...DEFAULT_STAGE_PARTICLE_BURST_LOOK,offsetEnabled:true,offsetX:-20,offsetY:10}}];
it('rotates in real 16:9 stage units, turns emission clockwise and preserves unrelated settings and unselected stages',()=>{
 const rows=fixture(),r=transformBurstLayouts(rows,base,[1],{...identity,angle:90},{...options,pivot:{kind:'emitter'}}).rows!;
 expect(r[0]).toBe(rows[0]);expect(r[2]).toBe(rows[2]);expect(r[1]!.look).toMatchObject({offsetX:5.625,offsetY:35.555556,direction:45,rangeEnabled:false});
 expect(r[1]!.extras).toBe(rows[1]!.extras);expect(r[1]!.sway).toBe(rows[1]!.sway);expect(r[1]!.style).toBe(rows[1]!.style);expect(r[1]).toMatchObject({at:500,count:18,enabled:true});expect(readStageParticleBursts(stageParticleBurstsText(r))).not.toBeNull();
});
it('scales effective inherited ranges and size, respects disabled stored values and keeps image proportions',()=>{
 const rows=fixture().map((r,i)=>i===0?{...r,look:{...DEFAULT_STAGE_PARTICLE_BURST_LOOK,offsetX:80,width:190,height:100,direction:150},style:{...DEFAULT_STAGE_PARTICLE_BURST_STYLE,size:280}}:r);
 const r=transformBurstLayouts(rows,base,[0,1],{scaleX:2,scaleY:.5,angle:0},{...options,pivot:{kind:'emitter'},scaleSize:true}).rows!;
 expect(r[0]!.look).toMatchObject({offsetEnabled:false,offsetX:80,rangeEnabled:true,width:40,height:5,directionEnabled:false,direction:150});expect(r[0]!.style).toEqual(rows[0]!.style);expect(r[1]!.look).toMatchObject({offsetX:40,offsetY:-5,width:40,height:5});expect(r[1]!.style!.size).toBe(90);
 const uniform=transformBurstLayouts(fixture(),base,[0,1],{scaleX:1.5,scaleY:1.5,angle:0},{...options,scaleSize:true}).rows!;expect(uniform[0]!.style).toMatchObject({sizeEnabled:true,size:150,color:'#aabbcc',lifetime:4200});expect(uniform[1]!.style).toMatchObject({size:135,speed:65});
});
it('can change only the spacing, keeps directions when disabled and leaves identity including a full turn untouched',()=>{
 const rows=fixture(),r=transformBurstLayouts(rows,base,[1,2],{scaleX:1.5,scaleY:1.5,angle:45},{...options,scaleRanges:false,rotateDirections:false}).rows!;expect(r[1]!.look).toMatchObject({direction:135,rangeEnabled:false,width:20,height:10});expect(r[2]!.enabled).toBe(false);
 for(const angle of [0,360,-360])expect(transformBurstLayouts(rows,base,[0,1,2],{...identity,angle},options).rows).toEqual(rows);
});
it('resolves selection anchors, specific batches, custom offsets and actual stage center through an actor origin',()=>{
 const rows=fixture();expect(burstTransformPivot(rows,base,[1,2],{kind:'selection',x:0,y:0})).toEqual({x:20,y:35});expect(burstTransformPivot(rows,base,[1,2],{kind:'burst',stage:1})).toEqual({x:70,y:40});expect(burstTransformPivot(rows,base,[1],{kind:'custom',x:-30,y:25})).toEqual({x:20,y:75});expect(burstTransformPivot(rows,base,[1],{kind:'stage'},{x:20,y:-10})).toEqual({x:30,y:60});expect(burstTransformPivot(rows,base,[1],{kind:'stage'})).toBeNull();expect(burstTransformPivot(rows,base,[1],{kind:'custom',x:NaN,y:0})).toBeNull();
 const pivot=burstTransformPivot(rows,base,[1],{kind:'burst',stage:1})!;expect(burstTransformPoint(pivot,pivot,{scaleX:2,scaleY:3,angle:125})).toEqual(pivot);
});
it('rejects invalid numeric transforms atomically and limits a common scale without independently clipping positions or sizes',()=>{
 const rows=fixture(),opts={...options,pivot:{kind:'emitter'} as const};expect(transformBurstLayouts(rows,base,[1,2],{scaleX:8,scaleY:8,angle:0},opts).rows).toBeNull();expect(transformBurstLayouts(rows,base,[1],{scaleX:NaN,scaleY:1,angle:0},opts).rows).toBeNull();expect(transformBurstLayouts(rows,base,[8],identity,opts).rows).toBeNull();
 const r=boundedBurstTransform(rows,base,[1,2],{scaleX:8,scaleY:8,angle:0},opts);expect(r.limited).toBe(true);expect(r.values.scaleX).toBeCloseTo(5,4);expect(r.values.scaleY).toBe(r.values.scaleX);expect(r.rows[1]!.look!.offsetX).toBeCloseTo(100,3);expect(r.rows[2]!.look!.offsetX).toBeCloseTo(-100,3);expect(r.rows[1]!.look!.width).toBeCloseTo(100,3);expect(r.rows[0]).toBe(rows[0]);expect(readStageParticleBursts(stageParticleBurstsText(r.rows))).not.toBeNull();
 const sizeLimit=boundedBurstTransform(rows,base,[1,2],{scaleX:4,scaleY:4,angle:0},{...opts,scaleSize:true});expect(sizeLimit.values.scaleX).toBeCloseTo(3,4);expect(sizeLimit.rows[2]!.style!.size).toBeCloseTo(300,3);
});
it('chooses a nonzero far corner even with an edge pivot and extends rotation handles in physical units',()=>{
 const rows=fixture(),pivot={x:20,y:35},scale=burstTransformHandle(rows,base,[1,2],pivot,'scale')!,rotate=burstTransformHandle(rows,base,[1,2],pivot,'rotate')!;expect(scale).toEqual({x:80,y:65});expect(Math.hypot((rotate.x-pivot.x)*10,(rotate.y-pivot.y)*5.625)-Math.hypot((scale.x-pivot.x)*10,(scale.y-pivot.y)*5.625)).toBeCloseTo(55);
});
it('uses physical angles and configurable snapping, Alt bypass and temporary Shift proportional scaling',()=>{
 const pivot={x:50,y:50},start={x:60,y:50},at=burstTransformPoint(start,pivot,{...identity,angle:22});expect(burstTransformGesture('rotate',start,at,pivot,options).angle).toBe(15);expect(burstTransformGesture('rotate',start,at,pivot,options,{alt:true}).angle).toBeCloseTo(22);
 expect(burstTransformGesture('scale',{x:60,y:60},{x:62.3,y:65},pivot,{...options,uniform:false})).toMatchObject({scaleX:1.25,scaleY:1.5});const free=burstTransformGesture('scale',{x:60,y:60},{x:62.3,y:65},pivot,{...options,uniform:false},{alt:true});expect(free.scaleX).toBeCloseTo(1.23);expect(free.scaleY).toBeCloseTo(1.5);const locked=burstTransformGesture('scale',{x:60,y:60},{x:62.3,y:65},pivot,{...options,uniform:false},{shift:true});expect(locked.scaleX).toBe(locked.scaleY);
});
