import type {CanonicalProject,WebReadingLineScope} from '@world-studio/project-domain';
import {backgroundAppearanceParameters,type BackgroundAppearance,type StoryStatement} from '@world-studio/story-core';
import {performanceParameters,performanceRaw,type PerformanceArrangement,type PerformanceCue} from './performance-arrangement';
import {performanceObjectContext} from './performance-objects';
import {arrangementActors} from './character-arrangement';
import {stageEffectPreviewProject,STAGE_EFFECT_LABELS} from './stage-effect-authoring';
import {derivePreviewStagePlan} from './preview-media-runtime';
import {projectCanonicalForEditor} from './canonical-project-adapter';
import type {CharacterPlacement} from './character-placement';
import type {CameraSettings} from './camera-authoring';
export type PerformanceStageTarget='background'|'camera'|'text'|`actor:${string}`|`layer:${string}`|`audio:${string}`;
export const performanceCueTarget=(c:PerformanceCue):PerformanceStageTarget=>c.command==='show'?`actor:${c.parameters.slot??'primary'}`:c.command==='camera'?c.parameters.action==='effect'?`layer:${c.parameters.effectLayer??'1'}`:'camera':c.command==='background'?'background':c.command==='textbox'?'text':`audio:${c.parameters.bus??'sfx'}`;
/** Conditional cues start over the current paragraph's formal stage, rather than replacing its lead-in. */
export function conditionalStageRows(project:CanonicalProject,scope:WebReadingLineScope){
 const scene=projectCanonicalForEditor(project).project.scenes.find(s=>s.id===scope.sceneId),index=scene?.statements.findIndex(s=>(s.kind==='dialogue'||s.kind==='narration')&&s.textId===scope.textId)??-1;
 if(!scene||index<0)throw Error('目标台词已不存在，请重新选择试读位置。');
 const line=scene.statements[index]!;
 return {sceneId:scene.id,lineId:line.id,rows:[...scene.statements.slice(0,index),{id:'stage_reference_boundary',kind:'narration' as const,textId:'stage_reference_words',text:'当前正式舞台参考'},line]};
}
export function performanceStageFrame(project:CanonicalProject,rows:readonly StoryStatement[],lineId:string,a:PerformanceArrangement,cueId:string){
 const cue=a.cues.find(c=>c.id===cueId);if(!cue)throw Error('先选择一项动作，再定位舞台对象。');
 const before=performanceObjectContext(project,rows,lineId,a,cueId),reference:readonly StoryStatement[]=[...before.prefix,{id:'stage_selected_cue',kind:'direction',command:cue.command,summary:performanceRaw(cue.parameters)},{id:'stage_reference_line',kind:'narration',textId:'stage_reference_text',text:'当前动作之后的静音编辑参考'}],actors=arrangementActors(project,reference,'stage_reference_line'),stage=derivePreviewStagePlan(reference,reference.length-1),preview=stageEffectPreviewProject(project,reference,'stage_reference_line');
 if(!preview)throw Error('当前场景无法定位舞台。');
 // The reference keeps portrait identity, but excludes timed character/audio actions.
 const id=preview.manifest.entrySceneId,script=preview.scripts[id]!;
 const snapshot={...preview,scripts:{[id]:{...script,statements:script.statements.map(s=>{if(s.kind!=='direction'||s.command!=='show')return s;const p=performanceParameters(String(s.summary)),actor=actors.find(a=>a.slot===(p.slot??'primary'));return {...s,summary:performanceRaw({...p,...(actor?.expression?{expression:actor.expression}:{})})};})}}};
 return {before,actors,stage,preview:snapshot};
}
export interface PerformanceStageObject {readonly target:PerformanceStageTarget;readonly label:string;readonly icon:string;readonly cueIds:readonly string[];readonly visible:boolean;}
export function performanceStageObjects(project:CanonicalProject,rows:readonly StoryStatement[],lineId:string,a:PerformanceArrangement,cueId:string):readonly PerformanceStageObject[]{
 const f=performanceStageFrame(project,rows,lineId,a,cueId),name=(id:string)=>String(project.assets.assets.find(s=>(s.assetId??s.id)===id)?.displayName??id),items=new Map<PerformanceStageTarget,{label:string;icon:string;visible:boolean}>();
 items.set('background',{label:f.stage.background?name(f.stage.background.assetId):'舞台背景',icon:'🖼',visible:!!f.stage.background});items.set('camera',{label:'舞台镜头',icon:'🎥',visible:true});
 const base=performanceObjectContext(project,rows,lineId,{...a,cues:[{id:'stage_base',command:'camera',at:0,parameters:{action:'reset'}}]},'stage_base');
 for(const actor of [...base.actors,...f.actors])items.set(`actor:${actor.slot}`,{label:items.get(`actor:${actor.slot}`)?.label??actor.label,icon:'🎭',visible:f.actors.some(a=>a.slot===actor.slot)});
 for(const c of a.cues){const target=performanceCueTarget(c);if(c.command==='show')items.set(target,{label:items.get(target)?.label??(c.parameters.asset?name(c.parameters.asset):'人物位置'),icon:'🎭',visible:f.actors.some(actor=>`actor:${actor.slot}`===target)});else if(target.startsWith('layer:')){const layer=f.stage.stageEffects?.find(e=>String(e.settings.layer)===target.slice(6)&&e.settings.enabled);items.set(target,{label:`氛围图层${target.slice(6)}${layer?' · '+STAGE_EFFECT_LABELS[layer.settings.kind]:''}`,icon:'✨',visible:!!layer});}else if(target==='text')items.set(target,{label:'文字效果',icon:'Aa',visible:true});else if(target.startsWith('audio:'))items.set(target,{label:`声音 · ${c.parameters.bus??'sfx'}`,icon:'♫',visible:false});}
 // Existing ambience remains selectable even before this arrangement adds an action for it.
 for(const e of f.stage.stageEffects??[])if(e.settings.enabled&&!items.has(`layer:${e.settings.layer}`))items.set(`layer:${e.settings.layer}`,{label:`氛围图层${e.settings.layer} · ${STAGE_EFFECT_LABELS[e.settings.kind]}`,icon:'✨',visible:true});
 return [...items].map(([target,item])=>({target,...item,cueIds:a.cues.filter(c=>performanceCueTarget(c)===target).map(c=>c.id)}));
}
export function selectPerformanceStageCue(a:PerformanceArrangement,target:PerformanceStageTarget,current:string){
 const selected=a.cues.find(c=>c.id===current);if(selected&&performanceCueTarget(selected)===target)return current;
 const ordered=a.cues.filter(c=>performanceCueTarget(c)===target).sort((a,b)=>a.at-b.at);
 return (ordered.filter(c=>c.at<=(selected?.at??0)).at(-1)??ordered[0])?.id??'';
}
/** Only dimensions changed by the gesture become explicit overrides. */
export function editPerformanceStageGeometry(cue:PerformanceCue,from:CharacterPlacement|CameraSettings|BackgroundAppearance,to:CharacterPlacement|CameraSettings|BackgroundAppearance):PerformanceCue{
 const before=cue.command==='background'?backgroundAppearanceParameters(from as BackgroundAppearance):Object.fromEntries(Object.entries(from).filter(([k])=>!['duration','easing'].includes(k)).map(([k,v])=>[k,String(v)])),after=cue.command==='background'?backgroundAppearanceParameters(to as BackgroundAppearance):Object.fromEntries(Object.entries(to).filter(([k])=>!['duration','easing'].includes(k)).map(([k,v])=>[k,String(v)])),p={...cue.parameters};
 let changed=false;for(const [key,value] of Object.entries(after))if(value!==before[key]){p[key]=value;changed=true;}
 if(!changed)return cue;
 if(cue.command==='show'&&(p.x!==cue.parameters.x||p.y!==cue.parameters.y))delete p.position;
 if(cue.command==='camera'&&p.action!=='effect')p.action='move';
 return {...cue,parameters:p};
}
