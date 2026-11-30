import {readStageParticleLifeCurve,stageParticleLifeCurveText,sampleStageParticleLifePoints,type StageParticleLifePoint} from "@world-studio/story-core";
import {PARTICLE_LIFE_PARTS,type ParticleLifePart} from "./stage-particle-life";
import type {StageEffectForm} from "./stage-effect-form";
export type ParticleLifeBorrow="value"|"segment"|"easing";
export function particleLifeFormPoints(form:StageEffectForm,part:ParticleLifePart){const f=PARTICLE_LIFE_PARTS[part];
 if(form[f.mode]==="multi")return readStageParticleLifeCurve(form[f.curve],part);
 const value=(key:typeof f.start|typeof f.mid|typeof f.end)=>part==="color"?form[key]!:form[key]?.trim()?Number(form[key]):NaN;
 const points=[{at:0,value:value(f.start),easing:form[f.easing]??"linear"},{at:Number(form[f.at]),value:value(f.mid),easing:form[f.easing]??"linear"},{at:100,value:value(f.end),easing:form[f.easing]??"linear"}];
 return readStageParticleLifeCurve(stageParticleLifeCurveText(points),part);
}
export function addParticleLifePoint(points:readonly StageParticleLifePoint[],index:number,part:ParticleLifePart){
 const a=points[index],b=points[index+1];if(points.length>=8||!a||!b||b.at-a.at<2)throw Error("选择间隔至少2%的区段；每条曲线最多8个节点。");
 const at=Math.round((a.at+b.at)/2*10)/10,value=sampleStageParticleLifePoints(points,at/100),next=[...points.slice(0,index+1),{at,value,easing:a.easing},...points.slice(index+1)];
 if(!readStageParticleLifeCurve(stageParticleLifeCurveText(next),part))throw Error("新增节点参数无效。");return next;
}
/** Borrow shared endpoint values deliberately, retain all target time positions and unrelated easing. */
export function borrowParticleLifeStage(points:readonly StageParticleLifePoint[],source:readonly StageParticleLifePoint[],target:number,from:number,part:ParticleLifePart,scope:ParticleLifeBorrow){
 if(!points[target]||!source[from])throw Error("请选择当前节点和来源节点。");
 if(scope!=="value"&&(!points[target+1]||!source[from+1]))throw Error("最后一个节点没有后续区段，请选择前面的节点。");
 const next=points.map(p=>({...p})),a=source[from]!;if(scope!=="easing")next[target]={...next[target]!,value:a.value};if(scope!=="value")next[target]={...next[target]!,easing:a.easing};if(scope==="segment")next[target+1]={...next[target+1]!,value:source[from+1]!.value};
 if(!readStageParticleLifeCurve(stageParticleLifeCurveText(next),part))throw Error("借用后的曲线参数无效。");return next;
}
