import {expect,it} from 'vitest';
import {readStoryMotion,storyMotionParameters,type StoryMotion} from '@world-studio/story-language';
import {phaseAxisPointPreset,phaseAxisPoints,addPhaseAxisPoint} from './character-phase-axis-points';
import {phaseAxisPoseData} from './character-phase-axis-values';
import {editPhasePointPose,phasePointPose,setPhasePointPoseMode,phasePointImpulse,transformPhasePointPoses} from './character-phase-point-pose';
import {capturePhasePointSelection,pastePhasePointSelection,transformPhasePoints} from './character-phase-point-selection';
import {fitPhasePointRange} from './character-phase-point-range';
import {alignPhaseAxisWindows} from './character-phase-axis-time-edit';
import {captureNamedPhasePointFragment,DEFAULT_POINT_VARIANT,exportPhasePointFragment,importPhasePointFragment,mixPhasePointFragment,validatePhasePointFragment} from './character-phase-point-fragments';
const base:StoryMotion={kind:'sway',duration:2400,strength:1,easing:'linear',repeat:2,loop:true,shape:{x:2,y:1,rotation:0,scale:1},composition:{sequence:'after-entry',entranceDelay:137,idleDelay:190,reactionDelay:245,entrance:{kind:'rise-in',duration:1000,strength:1,easing:'linear',repeat:1,shape:{x:12,y:3,rotation:0,scale:1}}}};
const start=()=>phaseAxisPointPreset(base,'entrance','rotation','pause');
const pin=(m:StoryMotion,index:number,value:number)=>editPhasePointPose(setPhasePointPoseMode(m,'entrance','rotation',index,true),'entrance','rotation',index,value);
it('pins actual values beyond phase endpoints even at zero amplitude, preserves the ratio reference and can restore following the phase',()=>{
 const original=start(),m=pin(original,1,-12);expect(phasePointPose(m,'entrance','rotation',1)).toMatchObject({value:-12,independent:true,editable:true,min:-360,max:360});expect(m.composition!.entrance!.shape!.rotation).toBe(0);expect(phaseAxisPoints(m,'entrance','rotation').points[1]).toEqual({at:30,value:45,easing:'linear',pose:-12});expect(m.composition!.entranceDelay).toBe(137);expect(m.shape).toEqual(base.shape);expect(readStoryMotion('show','show',storyMotionParameters(m))).toEqual(m);
 const restored=setPhasePointPoseMode(m,'entrance','rotation',1,false);expect(restored).toEqual(original);expect(()=>pin(m,1,361)).toThrow();expect(()=>setPhasePointPoseMode(m,'entrance','rotation',0,true)).toThrow('起终点');
});
it('builds editable anticipation and bounce starts without compounding or changing the phase window and amplitude',()=>{
 const m=phasePointImpulse(start(),'entrance','rotation','bounce'),points=phaseAxisPoints(m,'entrance','rotation').points;expect(points.slice(1,-1).map(p=>p.pose)).toEqual([15.6,9,13.44,11.64]);expect(m.composition!.entrance!.shape!.rotation).toBe(0);expect(phasePointImpulse(m,'entrance','rotation','bounce')).toEqual(m);expect(phaseAxisPoseData(m,'entrance','rotation').sample(35)).toBeCloseTo(15.6);expect(phaseAxisPoseData(m,'entrance','rotation').sample(100)).toBe(0);
 const scaled=phasePointImpulse(base,'idle','scale','anticipate');expect(phaseAxisPoints(scaled,'idle','scale').points.every(p=>p.pose===undefined||p.pose>=.01&&p.pose<=8)).toBe(true);
});
it('moves actual selected values atomically, preserves pins when stretching time and drops degree overrides when copying timing to another axis',()=>{
 const m=pin(pin(start(),1,-12),2,8),shifted=transformPhasePointPoses(m,'entrance','rotation',[1,2],10,2);expect(phaseAxisPoints(shifted,'entrance','rotation').points.slice(1,-1).map(p=>[p.at,p.pose,p.value])).toEqual([[31,-10,45],[61,10,45]]);expect(()=>transformPhasePointPoses(m,'entrance','rotation',[1,2],0,360)).toThrow('整组');expect(()=>transformPhasePoints(m,'entrance','rotation',[1],0,1)).toThrow('独立');
 const range=fitPhasePointRange(m,'entrance','rotation',[1,2],350,650);expect(phaseAxisPoints(range,'entrance','rotation').points.slice(1,-1).map(p=>p.pose)).toEqual([-12,8]);const aligned=alignPhaseAxisWindows(m,'entrance',['rotation','scale'],'rotation','copy');expect(phaseAxisPoints(aligned,'entrance','scale').points.some(p=>p.pose!==undefined)).toBe(false);expect(phaseAxisPoints(aligned,'entrance','rotation').points[1]!.pose).toBe(-12);
});
it('round trips independent fragments, reverses values with their source points and rejects accidental unit or gain conversion',()=>{
 const source=capturePhasePointSelection(pin(pin(start(),1,-12),2,8),'entrance','rotation',[1,2]),named=captureNamedPhasePointFragment('反向回弹','旋转',source,DEFAULT_POINT_VARIANT);expect(importPhasePointFragment(exportPhasePointFragment(named))).toEqual(named);expect(mixPhasePointFragment(source,{...DEFAULT_POINT_VARIANT,reverse:true}).points.map(p=>p.pose)).toEqual([8,-12]);expect(()=>mixPhasePointFragment(source,{...DEFAULT_POINT_VARIANT,gain:80})).toThrow('独立');expect(validatePhasePointFragment({...source,axis:'scale'})).toBe(false);expect(()=>pastePhasePointSelection(phaseAxisPointPreset(base,'entrance','scale','pause'),'entrance','scale',[1,2],source,'fit',0,100)).toThrow('同一维度');
});
it('borrows only poses, only ratios or only easing with explicit preservation of target times and unrelated channels',()=>{
 const m=pin(pin(start(),1,-12),2,8),source=capturePhasePointSelection(m,'entrance','rotation',[1,2]),target=phaseAxisPointPreset(base,'entrance','rotation','rebound'),borrowed=pastePhasePointSelection(target,'entrance','rotation',[1,2],source,'poses',0,100),points=phaseAxisPoints(borrowed,'entrance','rotation').points;
 expect(points.slice(1,-1).map(p=>[p.at,p.pose,p.easing,p.value])).toEqual([[35,-12,'ease-in-out',75],[65,8,'ease-out',30]]);const ratio=pastePhasePointSelection(borrowed,'entrance','rotation',[1,2],source,'ratios',0,100);expect(phaseAxisPoints(ratio,'entrance','rotation').points.some(p=>p.pose!==undefined)).toBe(false);const ease=pastePhasePointSelection(borrowed,'entrance','rotation',[1,2],source,'easing',0,100);expect(phaseAxisPoints(ease,'entrance','rotation').points.slice(1,-1).map(p=>p.pose)).toEqual([-12,8]);expect(ease.shape).toEqual(base.shape);
});
it('samples a newly inserted point on the actual curve and can extend an independent hold without changing its value',()=>{
 const m=pin(start(),1,-12),data=phaseAxisPoseData(m,'entrance','rotation'),middle=addPhaseAxisPoint(m,'entrance','rotation',1,'middle'),hold=addPhaseAxisPoint(m,'entrance','rotation',1,'hold');expect(phaseAxisPoints(middle.motion,'entrance','rotation').points[middle.index]!.pose).toBeCloseTo(data.sample(45),6);expect(phaseAxisPoints(hold.motion,'entrance','rotation').points[hold.index]!.pose).toBe(-12);
});
