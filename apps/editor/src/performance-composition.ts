import type {CanonicalProject,JsonObject} from '@world-studio/project-domain';
import {validatePerformance,type PerformanceArrangement,type PerformanceCue} from './performance-arrangement';
import {buildPerformancePartPreview,defaultPerformancePartRecipe,performanceFamily,validatePerformancePartPreset,type PerformanceFamily,type PerformancePartRecipe} from './performance-part-reuse';

export interface PerformanceCompositionSource {
 readonly label:string;
 readonly cue:Pick<PerformanceCue,'command'|'parameters'>;
 readonly sourceId?:string|undefined;
}
export type PerformanceCompositionOverride={readonly mode:'skip'}|{readonly mode:'custom';readonly source:PerformanceCompositionSource;readonly recipe:PerformancePartRecipe};
export interface PerformanceCompositionLayer {
 readonly id:string;
 readonly title:string;
 readonly enabled:boolean;
 readonly source:PerformanceCompositionSource;
 readonly recipe:PerformancePartRecipe;
 readonly targets:readonly string[];
 readonly overrides:Readonly<Record<string,PerformanceCompositionOverride>>;
}
export interface PerformanceCompositionRole {readonly key:string;readonly label:string;readonly family:PerformanceFamily;}
export interface PerformanceCompositionPreset {readonly name:string;readonly roles:readonly PerformanceCompositionRole[];readonly layers:readonly PerformanceCompositionLayer[];}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object)=>Object.keys(v).sort().join();
const identifier=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u.test(v);
const label=(v:unknown):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=120;
const key='performanceCompositionPresets';
const families:PerformanceFamily[]=['show','background','camera','effect','textbox','audio'];

export function compositionSource(cue:PerformanceCue,labelText:string):PerformanceCompositionSource {
 return {label:labelText,cue:structuredClone({command:cue.command,parameters:cue.parameters}),sourceId:cue.id};
}
export function compositionLayer(id:string,source:PerformanceCompositionSource,targets:readonly string[],recipe=defaultPerformancePartRecipe(source.cue)):PerformanceCompositionLayer {
 return {id,title:'效果层',enabled:true,source:structuredClone(source),recipe:structuredClone(recipe),targets:[...targets],overrides:{}};
}
function validateSource(source:PerformanceCompositionSource,recipe:PerformancePartRecipe){
 if(!object(source)||!label(source.label)||!object(source.cue)||!object(source.cue.parameters)||!object(recipe)||!object(recipe.groups)||!object(recipe.phases)||source.sourceId!==undefined&&!identifier(source.sourceId))throw Error('组合来源或取用设置无效。');
 validatePerformancePartPreset({name:'组合来源',source:source.cue,recipe});
}
function validateLayers(layers:readonly PerformanceCompositionLayer[],targetIds:readonly string[]){
 if(!Array.isArray(layers)||!layers.length||layers.length>12||new Set(layers.map(l=>l?.id)).size!==layers.length)throw Error('组合需要1–12个独立效果层。');
 for(const rawLayer of layers){
  if(!object(rawLayer))throw Error('效果层必须是对象。');
  const layer=rawLayer as unknown as PerformanceCompositionLayer;
  if(keys(layer)!=='enabled,id,overrides,recipe,source,targets,title'||!identifier(layer.id)||!label(layer.title)||layer.title.length>60||typeof layer.enabled!=='boolean'||!Array.isArray(layer.targets)||layer.targets.length>24||new Set(layer.targets).size!==layer.targets.length||layer.targets.some(id=>!targetIds.includes(id))||!object(layer.overrides)||Object.keys(layer.overrides).some(id=>!layer.targets.includes(id)))throw Error('效果层名称、目标或例外无效，请重新对应。');
  validateSource(layer.source,layer.recipe);
  for(const rawOverride of Object.values(layer.overrides)){
   if(!object(rawOverride))throw Error('逐目标例外必须是对象。');
   const override=rawOverride as PerformanceCompositionOverride;
   if(override.mode==='skip'&&keys(override)!=='mode'||!['skip','custom'].includes(override.mode))throw Error('逐目标例外无效。');
   if(override.mode==='custom'){
    if(keys(override)!=='mode,recipe,source')throw Error('逐目标例外内容无效。');
    validateSource(override.source,override.recipe);
    if(performanceFamily(override.source.cue)!==performanceFamily(layer.source.cue))throw Error('目标例外需要使用与本层相同类型的来源。');
   }
  }
 }
}
type PartResult=ReturnType<typeof buildPerformancePartPreview>['results'][number];
export function buildPerformanceComposition(a:PerformanceArrangement,layers:readonly PerformanceCompositionLayer[]){
 validatePerformance(a);validateLayers(layers,a.cues.map(c=>c.id));
 let next=a;
 const reports:{layerId:string;title:string;enabled:boolean;results:PartResult[]}[]=[],
 conflicts:{targetId:string;key:string;earlier:string;later:string}[]=[],writers=new Map<string,{id:string;title:string}>(),participating=new Set<string>();
 for(const layer of layers){
  const results:PartResult[]=[];
  if(layer.enabled)for(const id of layer.targets){
   participating.add(id);const target=next.cues.find(c=>c.id===id)!,override=layer.overrides[id];
   if(override?.mode==='skip'){results.push({id,before:target,after:target,status:'skipped',reason:'此目标跳过本层',changes:[]});continue;}
   const source=override?.mode==='custom'?override.source:layer.source,recipe=override?.mode==='custom'?override.recipe:layer.recipe;
   try{
    const part=buildPerformancePartPreview(next,source.cue,[id],recipe,source.sourceId),row=part.results[0]!;
    for(const change of row.changes){const field=`${id}:${change.key}`,earlier=writers.get(field);if(earlier&&earlier.id!==layer.id)conflicts.push({targetId:id,key:change.key,earlier:earlier.title,later:layer.title});writers.set(field,{id:layer.id,title:layer.title});}
    next=part.arrangement;results.push(row);
   }catch(e){throw Error(`效果层“${layer.title}”：${(e as Error).message}`);}
  }
  reports.push({layerId:layer.id,title:layer.title,enabled:layer.enabled,results});
 }
 const results=a.cues.filter(c=>participating.has(c.id)).map(before=>{
  const after=next.cues.find(c=>c.id===before.id)!,changes=[...new Set([...Object.keys(before.parameters),...Object.keys(after.parameters)])].filter(k=>before.parameters[k]!==after.parameters[k]).map(key=>({key,before:before.parameters[key],after:after.parameters[key]}));
  const skipped=reports.every(r=>!r.results.some(row=>row.id===before.id&&row.status!=='skipped'));
  return {id:before.id,before,after,changes,status:changes.length?'changed':skipped?'skipped':'unchanged'};
 });
 validatePerformance(next);
 return {arrangement:next,reports,results,conflicts,changed:results.filter(r=>r.status==='changed').length,skipped:results.filter(r=>r.status==='skipped').length};
}
const portableSource=(source:PerformanceCompositionSource):PerformanceCompositionSource=>({label:source.label,cue:{command:source.cue.command,parameters:Object.fromEntries(Object.entries(source.cue.parameters).filter(([k])=>!['slot','effectLayer','bus'].includes(k)))}});
export function makePerformanceCompositionPreset(name:string,a:PerformanceArrangement,layers:readonly PerformanceCompositionLayer[],targetLabel:(cue:PerformanceCue)=>string):PerformanceCompositionPreset {
 const n=name.trim();if(!n||n.length>60)throw Error('请填写1–60字的组合名称。');
 buildPerformanceComposition(a,layers);
 if(!layers.some(l=>l.enabled&&l.targets.length))throw Error('先为至少一个启用层选择目标，再保存组合。');
 const ids=[...new Set(layers.flatMap(l=>l.targets))],roles=ids.map((id,i)=>{const c=a.cues.find(c=>c.id===id)!;return {key:`target_${i+1}`,label:targetLabel(c).slice(0,120),family:performanceFamily(c)};}),roleFor=(id:string)=>roles[ids.indexOf(id)]!.key;
 const portable=layers.map(layer=>({...structuredClone(layer),source:portableSource(layer.source),targets:layer.targets.map(roleFor),overrides:Object.fromEntries(Object.entries(layer.overrides).map(([id,o])=>[roleFor(id),o.mode==='skip'?o:{...o,source:portableSource(o.source)}]))}));
 const preset={name:n,roles,layers:portable};validatePreset(preset);return preset;
}
function validatePreset(raw:unknown):asserts raw is PerformanceCompositionPreset {
 if(!object(raw)||keys(raw)!=='layers,name,roles'||typeof raw.name!=='string'||!raw.name.trim()||raw.name!==raw.name.trim()||raw.name.length>60||!Array.isArray(raw.roles)||!raw.roles.length||raw.roles.length>24||new Set(raw.roles.map(r=>r?.key)).size!==raw.roles.length||raw.roles.some(r=>!object(r)||keys(r)!=='family,key,label'||!identifier(r.key)||!label(r.label)||!families.includes(r.family as PerformanceFamily)))throw Error('组合方案的名称或目标角色无效。');
 const p=raw as unknown as PerformanceCompositionPreset;validateLayers(p.layers,p.roles.map(r=>r.key));
 if(p.layers.some(l=>l.source.sourceId!==undefined||Object.values(l.overrides).some(o=>o.mode==='custom'&&o.source.sourceId!==undefined)))throw Error('组合方案不能绑定原动作编号。');
}
export function readPerformanceCompositionPresets(project:CanonicalProject):readonly PerformanceCompositionPreset[]{
 const rows=project.ui.preservedFields?.[key]??[];if(!Array.isArray(rows)||rows.length>24)throw Error('组合方案库最多24份。');
 for(const row of rows)validatePreset(row);if(new Set(rows.map(r=>(r as JsonObject).name)).size!==rows.length)throw Error('组合方案名称重复。');
 return rows as unknown as readonly PerformanceCompositionPreset[];
}
export function writePerformanceCompositionPreset(project:CanonicalProject,preset:PerformanceCompositionPreset):CanonicalProject {
 validatePreset(preset);const rows=readPerformanceCompositionPresets(project),next=rows.some(p=>p.name===preset.name)?rows.map(p=>p.name===preset.name?preset:p):[...rows,preset];
 if(next.length>24)throw Error('组合方案库最多24份，请更新已有方案。');
 return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,[key]:structuredClone(next) as unknown as JsonObject[]}}};
}
export function bindPerformanceComposition(preset:PerformanceCompositionPreset,bindings:Readonly<Record<string,string>>,a:PerformanceArrangement):readonly PerformanceCompositionLayer[]{
 validatePreset(preset);const targets=preset.roles.map(role=>{const target=a.cues.find(c=>c.id===bindings[role.key]);if(!target||performanceFamily(target)!==role.family)throw Error(`请为“${role.label}”对应同类型的目标动作。`);return target.id;});
 if(new Set(targets).size!==targets.length)throw Error('不同目标角色需要对应不同动作，避免例外互相覆盖。');
 const targetFor=(role:string)=>bindings[role]!;
 return preset.layers.map(layer=>({...structuredClone(layer),targets:layer.targets.map(targetFor),overrides:Object.fromEntries(Object.entries(layer.overrides).map(([role,o])=>[targetFor(role),o]))}));
}
