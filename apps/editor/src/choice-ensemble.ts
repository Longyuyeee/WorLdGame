import { defaultWebLayoutMotionCue,isWebChoiceEnsemblePresets,isWebPlayerSkin,offsetWebLayoutEntrance,resolveWebChoiceOptionMotion,resolveWebChoicePromptMotion,webChoiceBranchMotion,webChoiceOptionEntranceOffset,webChoiceOptionMotion,webLayoutMotionCycleDuration,webLayoutMotionSchedule,webLayoutMotionWithEffects,type WebChoiceEnsemblePhase,type WebChoiceEnsemblePreset,type WebChoiceEnsembleTarget,type WebChoiceEnsembleTrack,type WebLayoutMotionCue,type WebPlayerSkin,type WebReadingObject } from "@world-studio/project-domain";
import type { ChoiceEffectBranch } from "./choice-option-effects";
import { replaceChoiceOptionMotion } from "./choice-option-motion";

export interface ChoiceEnsembleMember {readonly key:string;readonly target:WebChoiceEnsembleTarget;readonly optionId?:string;readonly slot?:number;readonly label:string;}
export function choiceEnsembleMembers(branch:ChoiceEffectBranch):readonly ChoiceEnsembleMember[] {
  return [{key:"prompt",target:"choicePrompt",label:"提问"},...branch.options.flatMap((option,index)=>(["choice","choiceNumber"] as const).map(target=>({key:JSON.stringify([target,option.id]),target,optionId:option.id,slot:index+1,label:`${index+1}. ${target === "choice"?"按钮":"编号"} · ${option.label}`})))];
}
export function ensembleCueStart(cue:WebLayoutMotionCue,phase:WebChoiceEnsemblePhase|"emphasis"):number {
  const starts=webLayoutMotionSchedule(cue,phase).flatMap(row=>row.start===null?[]:[row.start]);return starts.length?Math.min(...starts):0;
}
/** Move the whole composition, preserving disabled effects and internal offsets. */
export function moveEnsembleCue(cue:WebLayoutMotionCue,phase:WebChoiceEnsemblePhase|"emphasis",start:number):WebLayoutMotionCue {
  if(!Number.isInteger(start) || start<0)throw Error("开始时间须为非负整数毫秒。");
  const schedule=webLayoutMotionSchedule(cue,phase),delta=start-ensembleCueStart(cue,phase);let shifted=false;
  if(!cue.mode)return {...structuredClone(cue),delay:start};
  const effects=schedule.map(row=>{if(!row.effect.enabled || cue.mode === "sequence" && shifted)return structuredClone(row.effect);shifted=true;return {...structuredClone(row.effect),delay:row.effect.delay+delta};});
  return webLayoutMotionWithEffects(cue,effects)!;
}
export function ensembleCue(skin:WebPlayerSkin,branch:ChoiceEffectBranch,member:ChoiceEnsembleMember,phase:WebChoiceEnsemblePhase):WebLayoutMotionCue|undefined {
  const object=skin.readingObjects?.[member.target],scope=member.optionId?{sceneId:branch.sceneId,choiceId:branch.choiceId,optionId:member.optionId}:undefined;
  const promptPhase=member.target === "choicePrompt"?webChoiceBranchMotion(object,branch)?.phases:undefined;
  const cue=member.target === "choicePrompt"?(resolveWebChoicePromptMotion(object,branch,skin.motion.duration)[phase] ?? (phase === "exit" && !Object.hasOwn(promptPhase ?? {},phase)?skin.readingObjects?.choice?.feedback?.exit:undefined)):resolveWebChoiceOptionMotion(object,member.target,scope,skin.motion.duration)[phase];
  if(!cue || phase !== "entrance" || member.target === "choicePrompt")return cue;
  return offsetWebLayoutEntrance(cue,webChoiceOptionEntranceOffset(object,webChoiceOptionMotion(object,scope),(member.slot ?? 1)-1,branch.options.length));
}
export function ensembleLocalPhases(skin:WebPlayerSkin,branch:ChoiceEffectBranch,member:ChoiceEnsembleMember):WebChoiceEnsembleTrack["phases"] {
  const object=skin.readingObjects?.[member.target];return member.target === "choicePrompt"?webChoiceBranchMotion(object,branch)?.phases ?? {}:webChoiceOptionMotion(object,{sceneId:branch.sceneId,choiceId:branch.choiceId,optionId:member.optionId!})?.phases ?? {};
}
/** Atomic writes to existing native stages. No new scheduler or source-position binding at runtime. */
export function applyEnsembleStages(skin:WebPlayerSkin,branch:ChoiceEffectBranch,changes:readonly {member:ChoiceEnsembleMember;phase:WebChoiceEnsemblePhase;cue:WebLayoutMotionCue|null|undefined}[]):WebPlayerSkin {
  if(!changes.length)return skin;
  const objects={...skin.readingObjects};
  for(const {member,phase,cue} of changes){
    if(member.target !== "choicePrompt" && !branch.options.some(option=>option.id===member.optionId))throw Error("目标选项已不存在，请重新选择。");
    const object=objects[member.target] ?? {},phases={...ensembleLocalPhases({...skin,readingObjects:objects},branch,member)};
    if(cue===undefined)delete phases[phase];else phases[phase]=structuredClone(cue);
    if(member.target === "choicePrompt"){
      const rows=(object.choiceBranchMotions ?? []).filter(row=>row.sceneId!==branch.sceneId || row.choiceId!==branch.choiceId);
      if(Object.keys(phases).length)rows.push({sceneId:branch.sceneId,choiceId:branch.choiceId,phases});
      const {choiceBranchMotions:_rows,...rest}=object;objects.choicePrompt={...rest,...(rows.length?{choiceBranchMotions:rows}:{})};
    }else{
      const rows=replaceChoiceOptionMotion(object.choiceOptionMotions,{sceneId:branch.sceneId,choiceId:branch.choiceId,optionId:member.optionId!},phases,phase === "entrance" && cue!==undefined?true:undefined);
      const {choiceOptionMotions:_rows,...rest}=object;objects[member.target]={...rest,...(rows.length?{choiceOptionMotions:rows}:{})};
    }
  }
  for(const target of ["choicePrompt","choice","choiceNumber"] as const)if(objects[target] && !Object.keys(objects[target]!).length && !Object.hasOwn(skin.readingObjects ?? {},target))delete objects[target];
  if(JSON.stringify(objects)===JSON.stringify(skin.readingObjects ?? {}))return skin;
  const {libraryOnly:_libraryOnly,...active}=skin,next={...active,readingObjects:objects};
  if(!isWebPlayerSkin(next))throw Error("本轮编排超过5000ms、256项局部设置或含有无效动作；请缩短间隔／动作后重试。本轮未写入。");
  return next;
}
export function arrangeEnsemble(skin:WebPlayerSkin,branch:ChoiceEffectBranch,members:readonly ChoiceEnsembleMember[],phase:WebChoiceEnsemblePhase,mode:"parallel"|"sequence",start:number,gap:number):WebPlayerSkin {
  if(!Number.isInteger(gap) || gap<0 || gap>2000)throw Error("对象间隔须为0–2000ms的整数。");
  let cursor=start;const changes=members.flatMap(member=>{const current=ensembleCue(skin,branch,member,phase);if(!current || !webLayoutMotionSchedule(current,phase).some(row=>row.start!==null))return [];const cue=moveEnsembleCue(current,phase,mode === "parallel"?start:cursor);if(mode === "sequence")cursor=webLayoutMotionCycleDuration(cue,phase)+gap;return [{member,phase,cue}];});
  return applyEnsembleStages(skin,branch,changes);
}
export function ensembleSoftStart(phase:WebChoiceEnsemblePhase,member:ChoiceEnsembleMember,style:"soft"|"lively"):WebLayoutMotionCue {
  return {...defaultWebLayoutMotionCue(phase,phase === "entrance"?style === "lively"?member.target === "choiceNumber"?"pop":"rise":"fade":style === "lively"?member.target === "choiceNumber"?"shrink":"sink":"fade-out"),delay:0,repeats:1};
}
export function captureEnsemble(skin:WebPlayerSkin,branch:ChoiceEffectBranch,members:readonly ChoiceEnsembleMember[],phases:readonly WebChoiceEnsemblePhase[],id:string,name:string):WebChoiceEnsemblePreset {
  const value={id,name:name.trim(),tracks:members.map(member=>({target:member.target,...(member.slot?{slot:member.slot}:{}),phases:Object.fromEntries(phases.map(phase=>[phase,structuredClone(ensembleCue(skin,branch,member,phase) ?? null)]))}))};
  if(!isWebChoiceEnsemblePresets([value]))throw Error("请选择1–64个对象、至少一个阶段及1–48字的搭配名称，并确保各阶段不超过5000ms。");return value;
}
export const ensembleTrackKey=(track:Pick<WebChoiceEnsembleTrack,"target"|"slot">)=>JSON.stringify([track.target,track.slot]);
export function applyEnsemblePreset(skin:WebPlayerSkin,branch:ChoiceEffectBranch,preset:WebChoiceEnsemblePreset,mapping:Readonly<Record<string,string>>,phases:readonly WebChoiceEnsemblePhase[]):WebPlayerSkin {
  const members=choiceEnsembleMembers(branch),used=new Set<string>(),changes=[];
  for(const track of preset.tracks){const key=ensembleTrackKey(track),target=mapping[key];if(target === "skip")continue;const member=members.find(member=>member.key===target && member.target===track.target);if(!member)throw Error("搭配中的对象尚未映射，请选择目标对象或跳过。");if(used.has(member.key))throw Error("两个来源映射到同一对象，请重新选择。本轮未写入。");used.add(member.key);
    for(const phase of phases)if(Object.hasOwn(track.phases,phase))changes.push({member,phase,cue:track.phases[phase] ?? null});
  }
  if(!changes.length)throw Error("当前没有可取用的对象与阶段。");return applyEnsembleStages(skin,branch,changes);
}
export function previewEnsembleSkin(skin:WebPlayerSkin):WebPlayerSkin {
  // Exact native stage timing; state loops would obscure the authored lifecycle sample.
  const objects={...skin.readingObjects};for(const target of ["choicePrompt","choice","choiceNumber"] as const){const object:WebReadingObject={...objects[target]};if(target === "choice")objects[target]={...object,choiceButtonStateMotion:{enabled:false,priority:["disabled","pressed","hover","focus","current"],states:{}},choiceOptionButtonStates:[]};else objects[target]={...object,choiceStateMotion:{enabled:false,priority:["hover","focus","current"],states:{}},...(target === "choiceNumber"?{choiceOptionStates:[]}:{}),...(object.motion?{motion:Object.fromEntries(Object.entries(object.motion).filter(([phase])=>phase!=="emphasis"))}:{})};}return {...skin,readingObjects:objects};
}
