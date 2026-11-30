import {expect,it} from 'vitest';
import {DEFAULT_BURST_PATH,burstPathSampler} from './particle-burst-path';
import {burstPathNodeRange,dragBurstPathRange,nearestBurstPathProgress,shiftBurstPathRange} from './particle-burst-path-edit';
const line={...DEFAULT_BURST_PATH,mode:'line' as const,nodes:[{x:0,y:0},{x:10,y:0},{x:10,y:40/.5625}],from:10,to:70};
it('finds full-path progress in physical distance or node progress and preserves branches at coincident endpoints',()=>{
 expect(nearestBurstPathProgress(line,{x:10,y:0},0)).toBeCloseTo(20,3);expect(nearestBurstPathProgress({...line,spacing:'nodes'},{x:10,y:0},0)).toBeCloseTo(50,3);
 const closed={...line,closed:true,nodes:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]};expect(nearestBurstPathProgress(closed,{x:0,y:0},100)).toBe(100);expect(nearestBurstPathProgress(closed,{x:0,y:0},0)).toBe(0);
 const crossed={...line,spacing:'nodes' as const,nodes:[{x:-10,y:-10},{x:10,y:10},{x:-10,y:10},{x:10,y:-10}]};expect(nearestBurstPathProgress(crossed,{x:0,y:0},20)).toBeCloseTo(16.666667,4);expect(nearestBurstPathProgress(crossed,{x:0,y:0},80)).toBeCloseTo(83.333333,4);
});
it('moves each endpoint or the entire interval, clamps at boundaries and preserves geometry and interval length',()=>{
 expect(dragBurstPathRange(line,'start',{x:5,y:0})).toMatchObject({from:20,to:70});const moved=shiftBurstPathRange(line,'window',50);expect(moved).toMatchObject({from:40,to:100});expect(moved.nodes).toBe(line.nodes);expect(shiftBurstPathRange(moved,'window',-100)).toMatchObject({from:0,to:60});expect(shiftBurstPathRange(line,'start',100).from).toBe(69.9);expect(shiftBurstPathRange(line,'end',-100).to).toBe(10.1);expect(dragBurstPathRange(line,'start',{x:0,y:0})).toBe(line);
 const before=burstPathSampler(line)(.4),after=burstPathSampler(line)(.55),window=dragBurstPathRange(line,'window',{x:after.x-before.x,y:after.y-before.y});expect(window).toMatchObject({from:25,to:85});
});
it('clips to the selected adjacent segment in either distribution, including the closing segment and an invalid existing interval',()=>{
 expect(burstPathNodeRange(line,0)).toEqual({from:0,to:20});expect(burstPathNodeRange(line,2)).toEqual({from:20,to:100});expect(burstPathNodeRange({...line,spacing:'nodes'},0)).toEqual({from:0,to:50});expect(burstPathNodeRange({...line,spacing:'nodes',closed:true},2)).toEqual({from:66.666667,to:100});expect(burstPathNodeRange({...line,from:80,to:20},0)).toEqual({from:0,to:20});expect(()=>burstPathNodeRange(line,7)).toThrow('有效');
});
it('projects smooth curves accurately, snaps to progress and clamps closed-path seam drags instead of jumping across the range',()=>{
 const p={...DEFAULT_BURST_PATH,closed:true,from:10,to:90},sample=burstPathSampler(p),point=sample(.37);expect(nearestBurstPathProgress(p,point,35)).toBeCloseTo(37,3);
 const a=sample(.9),b=sample(.01);expect(dragBurstPathRange(p,'end',{x:b.x-a.x,y:b.y-a.y}).to).toBe(100);
 const s=sample(.1),t=sample(.99);expect(dragBurstPathRange(p,'start',{x:t.x-s.x,y:t.y-s.y}).from).toBe(0);
 const q={...line,from:0,to:100};expect(dragBurstPathRange(q,'start',{x:6.2,y:0},true).from).toBe(10);
});
