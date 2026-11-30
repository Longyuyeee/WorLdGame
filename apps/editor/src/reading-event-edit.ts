import {findReadingEventSource} from './reading-event-source-edit';
import {compileProject} from '@world-studio/project-compiler';
import {projectCanonicalForEditor} from './canonical-project-adapter';
import {performancePreview,validatePerformance} from './performance-arrangement';
import {resolveWebReadingPerformanceSkin,resolveReadingEvents,emptyReadingEventState,readingEventInScope,applyWebPlayerAppearance,createVariableEntity,isWebPlayerSkin,isWebReadingEvents,readingEventValue,readWebPlayerAppearance,webLayoutVariableValues,DEFAULT_WEB_PLAYER_APPEARANCE,type CanonicalProject,type VariableDocument,type WebPlayerSkin,type WebReadingEvent,type WebReadingEnsemblePreset,type WebReadingLineScope} from '@world-studio/project-domain';
export function newReadingEvent(rows:readonly WebReadingEvent[],source:WebReadingEnsemblePreset,scope?:WebReadingLineScope):WebReadingEvent {
 let n=1;while(rows.some(r=>r.id===`reading_event_${n}`))n++;
 const text=source.text?Object.keys(source.text) as WebReadingEvent['parts']['text']:[],looks=source.looks?Object.keys(source.looks) as WebReadingEvent['parts']['looks']:[];
 const phases:WebReadingEvent['parts']['phases']=source.tracks.some(t=>Object.hasOwn(t.phases,'emphasis')||Object.hasOwn(t,'timing'))?['emphasis']:(['entrance','exit'] as const).filter(p=>source.tracks.some(t=>Object.hasOwn(t.phases,p)));
 return {id:`reading_event_${n}`,name:`条件演出 ${n}`,enabled:true,scope:scope?{kind:'line',...scope}:{kind:'all'},when:null,trigger:'live',replay:'repeat',release:'unmatch',source:structuredClone(source),parts:{targets:source.tracks.map(t=>t.target),phases,text,looks,timing:true}};
}
export function planReadingEvents(project:CanonicalProject,skin:WebPlayerSkin,rules:readonly WebReadingEvent[],variables:VariableDocument=project.variables){
 if(!isWebReadingEvents(rules))throw Error('条件演出无效：请填写名称，并选择来源搭配中实际存在的内容；最多32项。');
 const lines=project.scenes.flatMap(scene=>(project.scripts[scene.id]?.statements??[]).filter(row=>row.kind==='dialogue'||row.kind==='narration').map(row=>({sceneId:scene.id,textId:String(row.textId),speakerId:row.kind==='dialogue'?String(row.speakerId):null}))),ids=new Set(variables.variables.map(v=>v.id));
 if(ids.size!==variables.variables.length)throw Error('变量编号重复，未采用条件演出。');
 for(const rule of rules){
  if(rule.event&&!findReadingEventSource(skin,rule.event))throw Error(`“${rule.name}”的来源互动或回复已移除，请重新选择。`);
  const scope=rule.scope;
  if(scope.kind==='line'&&!lines.some(l=>l.sceneId===scope.sceneId&&l.textId===scope.textId))throw Error(`“${rule.name}”的台词已不存在，请重新选择范围。`);
  if(scope.kind==='speaker'&&scope.speakerId!==null&&!project.characters.characters.some(c=>c.id===scope.speakerId))throw Error(`“${rule.name}”的角色已不存在。`);
  for(const condition of rule.when?.rules??[]){const variable=variables.variables.find(v=>v.id===condition.variableId);if(!variable||variable.type!==typeof condition.value)throw Error(`“${rule.name}”的条件变量缺失或类型不符。`);}
  if(rule.stage?.takeReading!==false)readingEventValue(rule);
  if(rule.stage){const arrangement={cues:rule.stage.cues,hold:0,waitForEnd:true,restoreText:false};validatePerformance(arrangement);const target=lines.find(l=>readingEventInScope(rule,{...l,entryKey:'validate',reading:true}));if(target){const scene=projectCanonicalForEditor(project).project.scenes.find(s=>s.id===target.sceneId)!,line=scene.statements.find(s=>(s.kind==='dialogue'||s.kind==='narration')&&s.textId===target.textId)!;const compiled=compileProject(performancePreview({...project,variables},scene.statements,line.id,arrangement,scene.id));if(!compiled.ok)throw Error(`“${rule.name}”舞台参数无效：${compiled.diagnostics.filter(d=>d.severity==='error').slice(0,2).map(d=>d.message).join('；')}`);}}

 }
 // Check existing reading variants with all eligible layers to reject incompatible partial timing before adoption.
 for(const line of lines){const context={...line,entryKey:'validate',reading:true},eligible=rules.filter(r=>r.enabled&&readingEventInScope(r,context)),state={...emptyReadingEventState(),rows:Object.fromEntries(eligible.map(r=>[r.id,{active:true,used:true,signature:''}]))},resolved=resolveReadingEvents(resolveWebReadingPerformanceSkin(skin,line,line.speakerId),eligible,state);if(resolved.conflicts.length)throw Error(`“${eligible.find(r=>r.id===resolved.conflicts[0]!.id)?.name}”与目标阅读规则冲突，请同时取用相关反馈维度，或取消取用反馈规则。`);}
 const next={...skin,readingEvents:structuredClone(rules)};if(!isWebPlayerSkin(next))throw Error('条件演出或来源参数无效。');
 const candidate=applyWebPlayerAppearance({...project,variables},{...(readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE),skin:next});
 return {skin:next,variables,project:candidate};
}
export function addReadingEventVariable(document:VariableDocument,name:string,type:'boolean'|'number'|'string',initial:string){
 const n=name.trim();if(!n||n.length>100||document.variables.some(v=>String(v.name).trim().toLocaleLowerCase()===n.toLocaleLowerCase()))throw Error('变量名称需为1–100字，并且不能与已有变量重名。');
 let serial=1;while(document.variables.some(v=>v.id===`reading_event_var_${serial}`))serial++;
 const value=type==='boolean'?initial==='true':type==='number'?Number(initial):initial;
 if(type==='boolean'&&!['true','false'].includes(initial)||type==='number'&&(!initial.trim()||!Number.isSafeInteger(value)))throw Error('请输入有效初始值；剧情数值变量使用整数。');
 if(type==='string'&&initial.length>200)throw Error('条件比较文字最多200字，请缩短初始值。');
 const variable=createVariableEntity(`reading_event_var_${serial}`,n,type,value,'story');return {variable,variables:{...document,variables:[...document.variables,variable]}};
}
export const readingEventInitialValues=(variables:VariableDocument)=>webLayoutVariableValues(variables.variables);
