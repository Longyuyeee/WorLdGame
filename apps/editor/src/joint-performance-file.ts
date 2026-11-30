import {collectJointPages,jointPageRoots,jointPagesToCopy} from './joint-performance-pages';
import {customCompositionImageReferences,customCompositionFontReferences,customCompositionVariableUses,isWebCustomPages,validWebCustomPageLinks,snapshotContactIdentitySources,type WebCustomPage} from '@world-studio/project-domain';
import {
 webPlayerFontAssets,isWebLayoutComponent,isWebReadingEvents,isWebReadingLineValue,nextWebLayoutComponentId,defaultWebPlayerLayout,
 remapWebLayoutComponentResources,webLayoutComponentImageReferences,webLayoutComponentFontReferences,
 remapWebReadingDevices,webReadingDeviceFontReferences,remapWebReadingLooks,webReadingLookFontReferences,
 remapWebReadingRevealFonts,webReadingRevealFontReferences,remapReadingEvent,isWebPlayerSkin,
 type CanonicalProject,type WebLayoutComponent,type WebPlayerSkin,type WebReadingLineScope,type WebReadingLineValue,type WebReadingEvent,type WebReadingEventStageCue,
} from '@world-studio/project-domain';
import {type JointPerformancePreset,applyJointReading,withJointReading,readJointPerformances} from './joint-performance';
import {READING_LINE_PARTS} from './reading-line-performance';
import {readingBatchPart} from './reading-line-batch';
import {
 makePerformancePresetFile,readPerformancePresetFile,remapPerformancePresetFile,performanceFileResources,performanceFileObjects,
 performanceFileArrangement,performanceResourceAssets,type PerformanceFileMapping,type PerformancePresetFile,type PerformanceFileResource,
} from './performance-preset-file';
import {validatePerformance,type PerformanceArrangement} from './performance-arrangement';
import {readingEventSources} from './reading-event-source-edit';
import type { JointStageParameterSelection } from './joint-stage-parameters';
import {layoutVariableReferences,layoutVariableMappingError,remapLayoutInteraction,type LayoutVariableReference} from './layout-interaction-reuse';

export const JOINT_FILE_LIMIT=2*1024*1024;
export interface JointFileResource {readonly key:string;readonly id:string;readonly role:PerformanceFileResource['role']|'font';readonly label:string;readonly optional:boolean;}
export interface JointPerformanceFile {
 readonly format:'world-joint-performance';readonly schemaVersion:1;readonly name:string;
 readonly stage:JointPerformancePreset['stage'];readonly reading:WebReadingLineValue;readonly events:readonly WebReadingEvent[];
 readonly components:readonly WebLayoutComponent[];readonly resources:readonly JointFileResource[];readonly variables:readonly LayoutVariableReference[];
 readonly pages?:readonly WebCustomPage[];
 readonly sourceLabels:Readonly<Record<string,string>>;
}
export interface JointFileMapping extends PerformanceFileMapping {
 /** $copy creates an independent component, $skip explicitly omits its layout overrides. */
 readonly pageCopies?:Readonly<Record<string,boolean>>;
 readonly components:Readonly<Record<string,string>>;readonly pages:Readonly<Record<string,string>>;
 readonly variables:Readonly<Record<string,string>>;readonly events:Readonly<Record<string,string>>;
}
export interface JointStageSelection {
 readonly cueIds: readonly string[];
 readonly mode: 'replace' | 'append' | 'parameters' | 'mixed';
 readonly offset: number;
 readonly parameters?: JointStageParameterSelection;
 readonly parameterCueIds?: readonly string[];
 readonly appendTimes?: Readonly<Record<string, number>>;
}
export const defaultJointStageSelection = (file:JointPerformanceFile):JointStageSelection => ({cueIds:file.stage.cues.map(c=>c.id),mode:'replace',offset:0});

export function jointStageCueSelection({mode,cueIds,parameterCueIds}:JointStageSelection): {whole:readonly string[];parameters:readonly string[]} {
 if (mode==='parameters') return {whole:[],parameters:cueIds};
 if (mode!=='mixed') return {whole:cueIds,parameters:[]};
 const partial=new Set(parameterCueIds);
 return {whole:cueIds.filter(id=>!partial.has(id)),parameters:cueIds.filter(id=>partial.has(id))};
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,allowed:string[])=>Object.keys(v).sort().join()===allowed.sort().join();
const name=(v:unknown)=>typeof v==='string'&&!!v.trim()&&v===v.trim()&&v.length<=60;
const fontIds=(v:WebReadingLineValue)=>[...webReadingLookFontReferences(v.looks),...webReadingDeviceFontReferences(v.devices),...webReadingRevealFontReferences(v.text?.reveal??undefined)];
const componentIds=(v:WebReadingLineValue)=>Object.values(v.devices??{}).flatMap(row=>object(row.layout)?Object.keys((row.layout as {components?:object}).components??{}):[]);
function stageFiles(file:Pick<JointPerformanceFile,'name'|'stage'|'events'>):PerformancePresetFile[]{
 const rows=[...(file.stage.cues.length?[{name:file.name,arrangement:file.stage}]:[]),...file.events.flatMap(e=>e.stage?[{name:e.name,arrangement:{cues:e.stage.cues,hold:0,waitForEnd:false,restoreText:false}}]:[])];
 return rows.map(preset=>makePerformancePresetFile({kind:'arrangement',preset}));
}
function dependencies(file:Pick<JointPerformanceFile,'name'|'stage'|'reading'|'events'|'components'|'pages'>,project?:CanonicalProject){
 const resources=new Map<string,JointFileResource>(),variables=new Map<string,LayoutVariableReference>();
 const label=(id:string)=>String(project?.assets.assets.find(a=>(a.assetId??a.id)===id)?.displayName??id).slice(0,128);
 const add=(id:string,role:JointFileResource['role'],optional=false)=>{const key=role+':'+id,prior=resources.get(key);resources.set(key,{key,id,role,label:label(id),optional:optional&&(prior?.optional??true)});};
 for(const part of stageFiles(file))for(const r of performanceFileResources(part.entry))add(r.id,r.role,r.optional);
 for(const id of [...fontIds(file.reading),...file.events.flatMap(e=>fontIds(e.source))])add(id,'font');
 for(const c of file.components){for(const id of webLayoutComponentImageReferences(c))add(id,'image');for(const id of webLayoutComponentFontReferences(c))add(id,'font');}
 for(const id of customCompositionImageReferences(file.pages??[]))add(id,'image');
 for(const id of customCompositionFontReferences(file.pages??[]))add(id,'font');
 const pageVariables=customCompositionVariableUses(file.pages??[]).map(r=>({...r,name:String(project?.variables.variables.find(v=>v.id===r.id)?.name??r.id).slice(0,200)}));
 for(const reference of [...pageVariables,...file.components.flatMap(c=>layoutVariableReferences(c,project?.variables.variables)),...file.events.flatMap(e=>e.when?layoutVariableReferences({conditions:{visible:e.when}},project?.variables.variables):[])]){
  const prior=variables.get(reference.id);if(prior&&prior.type!==reference.type)throw Error(`变量“${reference.id}”的用途类型不一致。`);variables.set(reference.id,reference);
 }
 return {resources:[...resources.values()],variables:[...variables.values()]};
}
export function makeJointPerformanceFile(preset:JointPerformancePreset,project:CanonicalProject,skin:WebPlayerSkin,eventIds:readonly string[]=preset.events?.map(e=>e.id)??[]):JointPerformanceFile {
 validatePerformance(preset.stage);if(!name(preset.name)||!isWebReadingLineValue(preset.reading))throw Error('请先填写组合名称并确认阅读参数。');
 const available=[...(skin.readingEvents??[]),...(preset.events??[])],events=eventIds.map(id=>available.find(e=>e.id===id));
 if(events.some(e=>!e)||new Set(eventIds).size!==eventIds.length)throw Error('所选条件响应已不存在或重复，请重新选择。');
 const ids=[...new Set(componentIds(preset.reading))],components=ids.map(id=>skin.layout?.reading.components.find(c=>c.id===id));
 if(components.some(c=>!c))throw Error('双端布局引用了已删除的阅读组件，请先修复布局对应。');
 const base={format:'world-joint-performance' as const,schemaVersion:1 as const,name:preset.name,stage:structuredClone(preset.stage),reading:structuredClone(preset.reading),events:structuredClone(events as WebReadingEvent[]),components:structuredClone(components as WebLayoutComponent[])},sources=readingEventSources(skin);
 const pages=snapshotContactIdentitySources(collectJointPages(skin.layout?.pages??[],jointPageRoots(base)),project),withPages={...base,...(pages.length?{pages:structuredClone(pages)}:{})};
 const file={...withPages,...dependencies(withPages,project),sourceLabels:Object.fromEntries(base.events.filter(e=>e.event).map(e=>[e.id,sources.find(row=>JSON.stringify(row.source)===JSON.stringify(e.event))?.label??e.name]))};
 return readJointPerformanceFile(JSON.stringify(file));
}
export function readJointPerformanceFile(text:string):JointPerformanceFile {
 if(new TextEncoder().encode(text).length>JOINT_FILE_LIMIT)throw Error('完整组合文件最多2MB。');
 let v:unknown;try{v=JSON.parse(text);}catch{throw Error('无法读取完整组合，请选择有效的JSON文件。');}
 if(!object(v)||!keys(v,['format','schemaVersion','name','stage','reading','events','components','resources','variables','sourceLabels',...(object(v)&&Object.hasOwn(v,'pages')?['pages']:[])])||v.format!=='world-joint-performance'||v.schemaVersion!==1||!name(v.name)||!isWebReadingLineValue(v.reading)||!isWebReadingEvents(v.events)||!Array.isArray(v.components)||v.components.length>24||!v.components.every(c=>isWebLayoutComponent(c,'reading'))||new Set(v.components.map(c=>c.id)).size!==v.components.length||!object(v.sourceLabels)||Object.entries(v.sourceLabels).some(([id,l])=>!(v.events as WebReadingEvent[]).some(e=>e.id===id&&e.event)||typeof l!=='string'||l.length>300))throw Error('完整组合格式、版本或组件配置无效。');
 const file=v as unknown as JointPerformanceFile;validatePerformance(file.stage);
 if(Object.hasOwn(file,'pages')){if(!isWebCustomPages(file.pages)||!validWebCustomPageLinks({...defaultWebPlayerLayout(),pages:file.pages})||collectJointPages(file.pages,jointPageRoots(file)).length!==file.pages.length)throw Error('组合关联页面正文、链接或范围无效。');}
 const ids=new Set(componentIds(file.reading));if(ids.size!==file.components.length||file.components.some(c=>!ids.has(c.id)))throw Error('阅读组件清单与双端布局引用不一致。');
 const expected=dependencies(file),actual=file.resources;
 if(!Array.isArray(actual)||actual.length!==expected.resources.length||new Set(actual.map(r=>r?.key)).size!==actual.length||actual.some(r=>!object(r)||!keys(r,['key','id','role','label','optional'])||typeof r.label!=='string'||!r.label.trim()||r.label.length>128||!expected.resources.some(x=>x.key===r.key&&x.id===r.id&&x.role===r.role&&x.optional===r.optional)))throw Error('完整组合的素材清单与引用不一致。');
 if(!Array.isArray(file.variables)||file.variables.length!==expected.variables.length||new Set(file.variables.map(r=>r?.id)).size!==file.variables.length||file.variables.some(r=>!object(r)||!keys(r,['id','name','type'])||typeof r.name!=='string'||!r.name.trim()||r.name.length>200||!expected.variables.some(x=>x.id===r.id&&x.type===r.type)))throw Error('完整组合的变量清单与用途不一致。');
 for(const part of stageFiles(file))readPerformancePresetFile(JSON.stringify(part));
 return structuredClone(file);
}
/** Prune unselected actions and responses before requiring their dependencies. */
export function selectJointFileEvents(file:JointPerformanceFile,ids:readonly string[]):JointPerformanceFile {
 return selectJointFileContent(file,ids,defaultJointStageSelection(file).cueIds);
}
export function selectJointFileContent(file:JointPerformanceFile,ids:readonly string[],cues:readonly string[]):JointPerformanceFile {
 if(new Set(ids).size!==ids.length||ids.some(id=>!file.events.some(e=>e.id===id)))throw Error('请选择仍存在的条件响应。');
 if(new Set(cues).size!==cues.length||cues.some(id=>!file.stage.cues.some(c=>c.id===id)))throw Error('请选择仍存在的舞台动作。');
 const base={...file,stage:{...file.stage,cues:file.stage.cues.filter(c=>cues.includes(c.id))},events:file.events.filter(e=>ids.includes(e.id))},next=dependencies(base);
 return {...base,resources:next.resources.map(r=>({...r,label:file.resources.find(x=>x.key===r.key)!.label})),variables:next.variables.map(r=>file.variables.find(x=>x.id===r.id)!),sourceLabels:Object.fromEntries(Object.entries(file.sourceLabels).filter(([id])=>ids.includes(id)))};
}
export function placeJointStage(current:PerformanceArrangement,source:PerformanceArrangement,selection:JointStageSelection):PerformanceArrangement {
 if (!source.cues.length) return current;
 if (selection.mode === 'replace') return source;
 if (selection.mode !== 'append' && selection.mode !== 'mixed') throw Error('请先对应本段需要局部取用的动作。');
 if (!Number.isSafeInteger(selection.offset) || selection.offset<0 || selection.offset>120000) throw Error('请填写0–120000毫秒的整数开始偏移。');
 const times=selection.appendTimes;
 const timed={...source,cues:source.cues.map(cue=>({...cue,at:times&&Object.hasOwn(times,cue.id)?times[cue.id]!:cue.at+selection.offset}))};
 const added=performanceFileArrangement(current,{kind:'arrangement',preset:{name:'完整组合',arrangement:timed}},jointStageCueSelection(selection).whole,'append',0);
 const result={...current,cues:added.cues};
 validatePerformance(result);
 return result;
}
export function jointFileObjects(file:JointPerformanceFile){
 const objects=stageFiles(file).map(f=>performanceFileObjects(f.entry));
 return {slots:[...new Set(objects.flatMap(o=>o.slots))],layers:[...new Set(objects.flatMap(o=>o.layers))],buses:[...new Set(objects.flatMap(o=>o.buses))]};
}
export function jointResourceAssets(project:CanonicalProject,role:JointFileResource['role']){return role==='font'?webPlayerFontAssets(project):performanceResourceAssets(project,role);}
export function jointImportDependencies(file:JointPerformanceFile,mapping:JointFileMapping){
 const required=dependencies({...file,components:file.components.filter(c=>mapping.components[c.id]==='$copy'),pages:jointPagesToCopy(file,mapping)});
 return {resources:required.resources.map(r=>file.resources.find(x=>x.key===r.key)!),variables:required.variables.map(r=>file.variables.find(x=>x.id===r.id)!)};
}
export function suggestJointFileMapping(file:JointPerformanceFile,project:CanonicalProject):JointFileMapping {
 const assets:Record<string,string>={},slots:Record<string,string>={},layers:Record<string,string>={},buses:Record<string,string>={},variables:Record<string,string>={},objects=jointFileObjects(file);
 for(const r of file.resources){const same=jointResourceAssets(project,r.role).find(a=>(a.assetId??a.id)===r.id&&String(a.displayName??r.id)===r.label);assets[r.key]=same?String(same.assetId??same.id):'';}
 const text=JSON.stringify(project.scripts);let serial=1;for(const slot of objects.slots){while(text.includes(`actor_import_${serial}`)||Object.values(slots).includes(`actor_import_${serial}`))serial++;slots[slot]=`actor_import_${serial++}`;}
 for(const layer of objects.layers)layers[layer]=layer;for(const bus of objects.buses)buses[bus]=bus;
 for(const r of file.variables){const compatible=project.variables.variables.filter(v=>v.type===r.type),same=compatible.find(v=>v.id===r.id&&v.name===r.name),named=compatible.filter(v=>v.name===r.name);variables[r.id]=String(same?.id??(named.length===1?named[0]!.id:''));}
 return {assets,slots,layers,buses,variables,components:Object.fromEntries(file.components.map(c=>[c.id,'$copy'])),pages:{},events:{}};
}
function remapReading(value:WebReadingLineValue,map:(id:string)=>string,components:Readonly<Record<string,string>>):WebReadingLineValue {
 const next={...value,...(value.looks?{looks:remapWebReadingLooks(value.looks,map)}:{}),...(value.text?.reveal?{text:{...value.text,reveal:remapWebReadingRevealFonts(value.text.reveal,map)}}:{}),...(value.devices?{devices:remapWebReadingDevices(value.devices,map)}:{})};
 if(next.devices){const devices={...next.devices};for(const device of ['desktop','mobile'] as const){const row=devices[device];if(!row||!object(row.layout))continue;const layout=row.layout as any;devices[device]={...row,layout:{...layout,...(layout.components?{components:Object.fromEntries(Object.entries(layout.components).flatMap(([id,patch])=>components[id]?[[components[id],patch]]:[]))}:{})}};}next.devices=devices;}
 return next;
}
export function prepareJointPerformanceImport(file:JointPerformanceFile,mapping:JointFileMapping,project:CanonicalProject,skin:WebPlayerSkin,scope:WebReadingLineScope){
 const required=jointImportDependencies(file,mapping),variableError=layoutVariableMappingError(required.variables,project.variables.variables,mapping.variables);if(variableError)throw Error(variableError);
 const map=(id:string)=>{const refs=required.resources.filter(r=>r.id===id),values=refs.map(r=>mapping.assets[r.key]);if(!refs.length||values.some(v=>!v)||new Set(values).size>1)throw Error(`请为素材“${refs[0]?.label??id}”选择一致的目标。`);for(const r of refs)if(!jointResourceAssets(project,r.role).some(a=>(a.assetId??a.id)===values[0]))throw Error(`素材“${r.label}”的目标不存在或类型不符。`);return values[0]!;};
 // Validate all referenced assets, including those that are not visible in the initial frame.
 for(const r of required.resources)map(r.id);
 const layout=skin.layout??defaultWebPlayerLayout(),page=layout.reading,components=[...page.components],ids:Record<string,string>={},notices:string[]=[];
 for(const c of file.components){const target=mapping.components[c.id];if(!target)throw Error(`请对应阅读组件“${c.name??c.text??c.id}”。`);if(target==='$skip'){notices.push(`略过阅读组件：${c.name??c.text??c.id}`);continue;}
  if(target==='$copy'){
   const id=nextWebLayoutComponentId(components);if(!id)throw Error('阅读页组件已满，请选择已有组件或略过。');
   let copy=remapWebLayoutComponentResources(remapLayoutInteraction(c,required.variables,project.variables.variables,mapping.variables),map);
   if(copy.navigation?.kind==='page'){const targetPage=mapping.pages[copy.navigation.pageId];if(!layout.pages?.some(p=>p.id===targetPage))throw Error(`请对应组件“${c.name??c.id}”要打开的页面。`);copy={...copy,navigation:{kind:'page',pageId:targetPage!}};}
   components.push({...copy,id});ids[c.id]=id;notices.push(`新建独立阅读组件：${c.name??c.text??c.id}`);
  }else{const found=components.find(x=>x.id===target);if(!found||found.kind!==c.kind)throw Error(`组件“${c.name??c.id}”需要对应同类型的现有对象。`);if(Object.values(ids).includes(target))throw Error('多个来源组件不能覆盖同一个目标组件，请分别对应。');ids[c.id]=target;notices.push(`仅采用“${found.name??found.text}”的双端位置、显示与锁定；保留目标内容和动作。`);}
 }
 const remapStage=(stage:JointPerformancePreset['stage'],label:string)=>{if(!stage.cues.length)return structuredClone(stage);const entry=remapPerformancePresetFile(makePerformancePresetFile({kind:'arrangement',preset:{name:label,arrangement:stage}}),mapping,project);if(entry.kind!=='arrangement')throw Error('组合舞台无效。');return entry.preset.arrangement;};
 const stage=remapStage(file.stage,file.name),reading=remapReading(file.reading,map,ids),reserved=new Set((skin.readingEvents??[]).map(e=>e.id)),sources=readingEventSources(skin);let serial=1;
 const events=file.events.map(e=>{
  let id:string;do{id='reading_event_import_'+serial++;}while(reserved.has(id));reserved.add(id);
  const converted=remapReadingEvent(e,map),event=e.event?sources.find(row=>JSON.stringify(row.source)===mapping.events[e.id])?.source:undefined;
  if(e.event&&!event)throw Error(`请为响应“${e.name}”选择目标作品中的实际互动或回复。`);
  const cues=e.stage?remapStage({cues:e.stage.cues,hold:0,waitForEnd:false,restoreText:false},e.name).cues as readonly WebReadingEventStageCue[]:undefined;
  return {...converted,id,scope:{kind:'line' as const,...scope},...(event?{event}:{}),...(e.when?{when:{...e.when,rules:e.when.rules.map(r=>({...r,variableId:mapping.variables[r.variableId]!}))}}:{}),...(e.stage?{stage:{...converted.stage!,cues:cues!}}:{})};
 });
 const {libraryOnly:_libraryOnly,...activeSkin}=skin,createsComponents=components.length!==page.components.length;
 let nextSkin:WebPlayerSkin={...(createsComponents?activeSkin:skin),...(createsComponents?{layout:{...layout,reading:{...page,components}}}:{}),...(events.length?{readingEvents:[...(skin.readingEvents??[]),...events]}:{})};
 const operations=Object.fromEntries(READING_LINE_PARTS.map(p=>[p.id,readingBatchPart(reading,p).present?'replace':'keep'])) as Record<string,'replace'|'keep'>;
 nextSkin=applyJointReading(project,nextSkin,scope,reading,operations);
 if(!isWebPlayerSkin(nextSkin))throw Error('组合采用后的界面或条件响应无效，原草稿保持。');
 withJointReading(project,nextSkin);
 return {stage,skin:nextSkin,preset:{name:file.name,stage,reading,...(events.length?{events}:{})},notices};
}
export function saveImportedJointPerformance(project:CanonicalProject,preset:JointPerformancePreset){
 const rows=readJointPerformances(project);let name=preset.name,n=2;while(rows.some(r=>r.name===name)){const suffix=`（导入${n++}）`;name=preset.name.slice(0,60-suffix.length)+suffix;}
 const next={...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,performanceReadingPresets:[...rows,{...preset,name}] as any}}};readJointPerformances(next);return {project:next,name};
}
export function downloadJointPerformanceFile(file:JointPerformanceFile){const text=JSON.stringify(file,null,2);readJointPerformanceFile(text);const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=file.name.replace(/[<>:"/\\|?*]/gu,'-')+'.worldjoint.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
