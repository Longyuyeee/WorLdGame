import {isWebCustomPageId,type CanonicalProject,type WebPlayerSkin} from '@world-studio/project-domain';
import {newCompositionVariable,type CompositionVariableDrafts} from './custom-composition-variables';
import {newJointPage,type JointPageDrafts} from './joint-performance-placement';
import {defaultJointStageSelection,jointFileObjects,type JointPerformanceFile,type JointFileMapping,type JointStageSelection} from './joint-performance-file';
import { validateJointStageParameters } from './joint-stage-parameters';
export const JOINT_MAPPING_LIMIT=128*1024;
export interface JointMappingRecipe {readonly format:'world-joint-mapping';readonly schemaVersion:1;readonly name:string;readonly source:string;readonly targetProjectId:string;readonly mapping:JointFileMapping;readonly variables:CompositionVariableDrafts;readonly pages:JointPageDrafts;readonly events:readonly string[];readonly stage?:JointStageSelection;}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:readonly string[])=>Object.keys(v).sort().join() === [...names].sort().join();
/** Identity describes the roles being mapped, so parameter-only changes can reuse the choices. */
function sourceIdentity(file:JointPerformanceFile){return JSON.stringify([file.name,file.resources,file.variables,file.components.map(c=>[c.id,c.kind,c.navigation]),file.pages?.map(p=>[p.id,p.name]),file.events.map(e=>[e.id,e.event,file.sourceLabels[e.id]]),jointFileObjects(file)]);}
export function readJointMappingRecipe(text:string,file:JointPerformanceFile,project:CanonicalProject):JointMappingRecipe {
 if(new TextEncoder().encode(text).length>JOINT_MAPPING_LIMIT)throw Error('对应方案最多128KB。');let v:unknown;try{v=JSON.parse(text);}catch{throw Error('请选择有效的对应方案JSON文件。');}
 if(!object(v)||!keys(v,['format','schemaVersion','name','source','targetProjectId','mapping','variables','pages','events',...(Object.hasOwn(v,'stage')?['stage']:[])])||v.format!=='world-joint-mapping'||v.schemaVersion!==1||typeof v.name!=='string'||!v.name.trim()||v.name.length>60||!object(v.mapping)||!keys(v.mapping,['assets','slots','layers','buses','components','pages','variables','events',...(Object.hasOwn(v.mapping,'pageCopies')?['pageCopies']:[])])||!object(v.variables)||!object(v.pages)||!Array.isArray(v.events)||new Set(v.events).size!==v.events.length||v.events.some(id=>typeof id!=='string'||!file.events.some(e=>e.id===id)))throw Error('对应方案格式、版本或所选响应无效。');
 if(Object.hasOwn(v,'stage')){
  const stage=v.stage;
  if(!object(stage)||!keys(stage,['cueIds','mode','offset',...['parameters','parameterCueIds','appendTimes'].filter(key=>Object.hasOwn(stage,key))])||!Array.isArray(stage.cueIds)||new Set(stage.cueIds).size!==stage.cueIds.length||stage.cueIds.some(id=>!file.stage.cues.some(c=>c.id===id))||!['append','replace','parameters','mixed'].includes(String(stage.mode))||typeof stage.offset!=='number'||!Number.isSafeInteger(stage.offset)||stage.offset<0||stage.offset>120000)throw Error('对应方案的舞台动作或偏移无效。');
  const selected=new Set(stage.cueIds);
  if(Object.hasOwn(stage,'parameterCueIds')&&(!Array.isArray(stage.parameterCueIds)||new Set(stage.parameterCueIds).size!==stage.parameterCueIds.length||stage.parameterCueIds.some(id=>!selected.has(id))))throw Error('逐动作取用范围无效。');
  if(Object.hasOwn(stage,'appendTimes')&&(!object(stage.appendTimes)||Object.entries(stage.appendTimes).some(([id,time])=>!selected.has(id)||typeof time!=='number'||!Number.isSafeInteger(time)||time<0||time>120000)))throw Error('逐动作开始时间无效。');
  if(Object.hasOwn(stage,'parameters')||stage.mode==='parameters'&&stage.cueIds.length||stage.mode==='mixed'&&Array.isArray(stage.parameterCueIds)&&stage.parameterCueIds.length)validateJointStageParameters(stage.parameters,file);
 }
 if(v.source!==sourceIdentity(file))throw Error('此对应方案属于其他来源组合；请选择匹配的组合文件。');
 if(v.targetProjectId!==project.manifest.projectId)throw Error('此对应方案属于另一部目标作品，请在原作品使用或重新对应。');
 for(const [kind,map] of Object.entries(v.mapping))if(!object(map)||Object.keys(map).length>256||Object.entries(map).some(([id,value])=>id.length>256||(kind==='pageCopies'?typeof value!=='boolean':typeof value!=='string'||value.length>1000)))throw Error('对应方案的对象设置无效。');
 if(Object.keys(v.variables).length>64||Object.entries(v.variables).some(([id,d])=>!file.variables.some(r=>r.id===id)||!object(d)||!keys(d,['id','name','type','scope','initial'])||typeof d.id!=='string'||!/^variable_bundle_[1-9][0-9]*$/u.test(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.length>100||!['boolean','number','string'].includes(String(d.type))||!['story','chapter','scene','meta'].includes(String(d.scope))||typeof d.initial!=='string'||d.initial.length>10000))throw Error('对应方案的新变量设置无效。');
 if(Object.keys(v.pages).length>16||Object.values(v.pages).some(d=>!object(d)||!keys(d,['id','name','start'])||!isWebCustomPageId(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.length>60||!['blank','info','phone','hub','source'].includes(String(d.start))))throw Error('对应方案的新页面设置无效。');
 return structuredClone(v) as unknown as JointMappingRecipe;
}
export function makeJointMappingRecipe(file:JointPerformanceFile,project:CanonicalProject,mapping:JointFileMapping,variables:CompositionVariableDrafts,pages:JointPageDrafts,events:readonly string[],stage?:JointStageSelection):JointMappingRecipe {
 return readJointMappingRecipe(JSON.stringify({format:'world-joint-mapping',schemaVersion:1,name:file.name,source:sourceIdentity(file),targetProjectId:project.manifest.projectId,mapping,variables,pages,events,stage}),file,project);
}
/** Resolve reused definitions by identity; never overwrite existing defaults or page bodies. */
export function restoreJointMappingRecipe(recipe:JointMappingRecipe,file:JointPerformanceFile,project:CanonicalProject,skin:WebPlayerSkin){
 recipe=readJointMappingRecipe(JSON.stringify(recipe),file,project);
 const mapping=structuredClone(recipe.mapping) as { -readonly [K in keyof JointFileMapping]:Record<string,any>},variables:Record<string,CompositionVariableDrafts[string]>={},pages:Record<string,JointPageDrafts[string]>={};
 mapping.variables={...mapping.variables};mapping.pages={...mapping.pages};mapping.pageCopies={...mapping.pageCopies};
 for(const [source,draft] of Object.entries(recipe.variables)){
  if(mapping.variables[source]!==draft.id)continue;const reference=file.variables.find(r=>r.id===source)!;if(draft.type!==reference.type)throw Error('对应方案的变量用途类型已改变。');
  const existing=project.variables.variables.find(v=>v.id===draft.id&&v.name===draft.name&&v.type===draft.type);if(existing){mapping.variables[source]=String(existing.id);continue;}
  const fresh=newCompositionVariable(reference,project.variables.variables,variables);variables[source]={...draft,id:fresh.id};mapping.variables[source]=fresh.id;
 }
 for(const [source,draft] of Object.entries(recipe.pages)){
  if(mapping.pages[source]!==draft.id)continue;const existing=skin.layout?.pages?.find(p=>p.id===draft.id&&p.name===draft.name);if(existing){mapping.pages[source]=existing.id;delete mapping.pageCopies[source];continue;}
  const fresh=newJointPage(skin,pages);pages[source]={...draft,id:fresh.id};mapping.pages[source]=fresh.id;
 }
 return {mapping:mapping as JointFileMapping,variables,pages,events:recipe.events,stage:recipe.stage??defaultJointStageSelection(file)};
}
export function downloadJointMappingRecipe(recipe:JointMappingRecipe){const url=URL.createObjectURL(new Blob([JSON.stringify(recipe,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=recipe.name.replace(/[<>:"/\\|?*]/gu,'-')+'.worldjoint-map.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
