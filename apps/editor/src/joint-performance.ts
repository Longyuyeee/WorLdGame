import {applyWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,isWebPlayerSkin,isWebReadingLineValue,isWebReadingEvents,readWebPlayerAppearance,resolveWebReadingPerformanceSkin,resolveWebReadingDeviceSkin,webReadingDeviceLayout,webReadingLinePerformance,mergeWebReadingDevices,type VariableDocument,type CanonicalProject,type JsonObject,type WebPlayerSkin,type WebReadingLineScope,type WebReadingLineValue,type WebReadingEvent} from '@world-studio/project-domain';
import {performancePreview,validatePerformance,type PerformanceArrangement} from './performance-arrangement';
import {activeSourceSession,hasPendingDraft,reduceStudioSession,type StudioAction,type StudioSession} from './studio-session';
import {projectCanonicalWithStory,projectCanonicalForEditor} from './canonical-project-adapter';
import type {StoryStatement} from '@world-studio/story-core';
import {applyReadingLineBatch,readingBatchSource,readingEditingSkin,replaceReadingLineValues,type ReadingBatchOperations} from './reading-line-batch';
import {sameReadingPart} from './reading-line-performance';
export interface JointPerformancePreset {readonly name:string;readonly stage:PerformanceArrangement;readonly reading:WebReadingLineValue;readonly events?:readonly WebReadingEvent[];}
export interface JointReadingEdit {readonly skin:WebPlayerSkin;readonly variables?:VariableDocument;}
export interface JointReadingHistory {readonly before:WebPlayerSkin|undefined;readonly after:WebPlayerSkin;readonly beforeSelection:string;readonly afterSelection:string;readonly beforeVariables?:VariableDocument;readonly afterVariables?:VariableDocument;}
export function withJointReading(project:CanonicalProject,skin:WebPlayerSkin|undefined){
 const {skin:_old,...appearance}=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE;
 return applyWebPlayerAppearance(project,{...appearance,...(skin?{skin}:{})});
}
export function jointPerformancePreview(project:CanonicalProject,rows:readonly StoryStatement[],lineId:string,stage:PerformanceArrangement,sceneId:string,skin:WebPlayerSkin){return performancePreview(withJointReading(project,skin),rows,lineId,stage,sceneId);}
export function readJointPerformances(project:CanonicalProject):readonly JointPerformancePreset[]{
 const rows=project.ui.preservedFields?.performanceReadingPresets??[];
 if(!Array.isArray(rows)||rows.length>24)throw Error('舞台与阅读组合库最多24份。');
 for(const row of rows){if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).sort().join()!==(Object.hasOwn(row,'events')?'events,name,reading,stage':'name,reading,stage')||typeof row.name!=='string'||!row.name.trim()||row.name!==row.name.trim()||row.name.length>60||!isWebReadingLineValue(row.reading)||Object.hasOwn(row,'events')&&!isWebReadingEvents(row.events))throw Error('舞台与阅读组合参数无效。');validatePerformance(row.stage as unknown as PerformanceArrangement);}
 if(new Set(rows.map(r=>(r as JsonObject).name)).size!==rows.length)throw Error('舞台与阅读组合名称重复。');
 return rows as unknown as readonly JointPerformancePreset[];
}
export function saveJointPerformance(project:CanonicalProject,name:string,stage:PerformanceArrangement,skin:WebPlayerSkin,scope:WebReadingLineScope,events?:readonly WebReadingEvent[]){
 const n=name.trim(),rows=readJointPerformances(project),responses=events??rows.find(r=>r.name===n)?.events,preset={name:n,stage:structuredClone(stage),reading:captureJointReading(project,skin,scope),...(responses?.length?{events:structuredClone(responses)}:{})},next={...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,performanceReadingPresets:(rows.some(r=>r.name===n)?rows.map(r=>r.name===n?preset:r):[...rows,preset]) as unknown as JsonObject[]}}};
 readJointPerformances(next);withJointReading(project,skin);return next;
}
export function captureJointReading(project:CanonicalProject,skin:WebPlayerSkin,scope:WebReadingLineScope):WebReadingLineValue {
 const row=project.scripts[scope.sceneId]?.statements.find(r=>r.textId===scope.textId),effective=resolveWebReadingPerformanceSkin(skin,scope,row?.kind==='dialogue'?String(row.speakerId):null),value=readingBatchSource(project,skin,scope,'current'),devices={...effective.readingDevices};
 for(const device of ['desktop','mobile'] as const)if(effective.layout?.reading.enabled||effective.readingDevices?.[device]?.layout){devices[device]={...devices[device],layout:webReadingDeviceLayout(resolveWebReadingDeviceSkin(effective,device),device,true)};}
 return {...value,...(Object.keys(devices).length?{devices:structuredClone(devices)}:{})};
}
/** Device settings travel with the combination; ordinary category reuse stays selective. */
export function applyJointReading(project:CanonicalProject,skin:WebPlayerSkin,scope:WebReadingLineScope,value:WebReadingLineValue,operations:ReadingBatchOperations):WebPlayerSkin {
 const next=applyReadingLineBatch(project,skin,value,[scope],operations).skin;
 if(!value.devices)return next;
 const local=webReadingLinePerformance(next,scope)?.value??{};
 const devices=Object.fromEntries(Object.entries(value.devices).map(([device,row])=>[device,Object.fromEntries(Object.entries(row).filter(([id])=>id==='layout'||operations[id.endsWith(':emphasis')&&!id.startsWith('text:')?id.replace(':emphasis',':effect'):id]==='replace'))]));
 return replaceReadingLineValues(next,[{scope,value:{...local,devices:mergeWebReadingDevices(local.devices,devices)!}}]);
}
export function applyJointResponses(skin:WebPlayerSkin,events:readonly WebReadingEvent[],scope:WebReadingLineScope):WebPlayerSkin {
 if(!events.length)return skin;
 const reserved=new Set((skin.readingEvents??[]).map(r=>r.id));let serial=1;
 const copies=events.map(e=>{let id:string;do{id='reading_event_reuse_'+serial++;}while(reserved.has(id));reserved.add(id);return {...structuredClone(e),id,scope:{kind:'line' as const,...scope}};});
 const next={...skin,readingEvents:[...(skin.readingEvents??[]),...copies]};if(!isWebPlayerSkin(next))throw Error('条件响应超过上限或配置无效，组合未采用。');return next;
}
/** Stage source and reading metadata are validated before either is installed. */
export function commitJointPerformance(project:CanonicalProject,session:StudioSession,action:StudioAction,record?:JointReadingHistory){
 const edit=action.type==='p0-batch'?action.jointReadingEdit:undefined;
 if(!edit&&!record)throw Error('缺少共同演出事务。');
 if(hasPendingDraft(session))throw Error('请先处理未提交的脚本草稿。');
 if(record&&!sameReadingPart(readWebPlayerAppearance(project)?.skin,action.type==='undo'?record.after:record.before))throw Error('阅读外观已有后续修改，请先撤销对应修改，再撤销共同演出。');
 if(record?.afterVariables&&!sameReadingPart(project.variables,action.type==='undo'?record.afterVariables:record.beforeVariables))throw Error('变量已有后续修改，请先处理对应修改，再撤销共同演出。');
 const next=reduceStudioSession(session,action);if(next.notice.tone==='error'||hasPendingDraft(next))throw Error(next.notice.detail);
 if(edit&&action.type==='p0-batch'&&activeSourceSession(next).history.at(-1)?.commandId!==action.commandId)throw Error('没有舞台脚本变化，请使用本句阅读历史。');
 const skin=edit?.skin??(action.type==='undo'?record!.before:record!.after);if(skin&&!isWebPlayerSkin(skin))throw Error('阅读参数无效，舞台与阅读均未写入。');
 const variables=edit?.variables??(record?.afterVariables?(action.type==='undo'?record.beforeVariables:record.afterVariables):undefined),storyCandidate=projectCanonicalWithStory(project,next.project),candidate=withJointReading(variables?{...storyCandidate,variables}:storyCandidate,skin),history=record??{before:readWebPlayerAppearance(project)?.skin,after:edit!.skin,beforeSelection:session.selectedStatementId,afterSelection:next.selectedStatementId,...(edit?.variables?{beforeVariables:project.variables,afterVariables:edit.variables}:{})};
 let restored=record?reduceStudioSession(next,{type:'select-statement',statementId:action.type==='undo'?record.beforeSelection:record.afterSelection}):next;
 if(variables){const {variables:_old,...base}=restored.project,updated=projectCanonicalForEditor(candidate).project.variables;restored={...restored,project:{...base,...(updated?{variables:updated}:{})}};}
 return {project:candidate,session:restored,history};
}
export {readingEditingSkin};
