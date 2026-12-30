import type { CanonicalProject, JsonObject, JsonValue } from "./types";
import type { WebLayoutVariableValues } from "./web-layout-component-conditions";

export interface RelationshipUnlock extends JsonObject {
  sceneId:string;
  choiceId:string;
  optionId:string;
}
export interface RelationshipStage extends JsonObject {
  unlocks?:RelationshipUnlock[];
  minimum:number;
  name:string;
  hint:string;
}
export interface ActivityRelationship extends JsonObject {
  person:string;
  label:string;
  variableId:string;
  stages:RelationshipStage[];
}
export interface RelationshipSource extends JsonObject { sceneId:string; choiceId:string; person:string }

function object(value:JsonValue | undefined):JsonObject | undefined {
  return value && typeof value==="object" && !Array.isArray(value) ? value as JsonObject : undefined;
}
const text=(s:unknown,limit:number)=>typeof s==="string" && !!s.trim() && s.length<=limit && !/[\r\n]/.test(s);

export function relationshipProblem(project:CanonicalProject, contacts:JsonObject|undefined, value:JsonValue|undefined) {
  if(value===undefined)return "";
  if(!Array.isArray(value))return "人物关系应为列表。";
  const ids=new Set(Object.values(contacts ?? {}).map(c=>object(object(c)?.shift)?.person));
  const seen=new Set<string>();
  for(const item of value){
    const row=object(item);
    if(!row || typeof row.person!=="string" || !row.person.trim() || !ids.has(row.person))return "请选择已有班次的人物。";
    if(seen.has(row.person))return "同一人物的所有班次共用一份关系，请删除重复设置。";
    seen.add(row.person);
    if(!text(row.label,10))return "关系名称需要 1 到 10 个字。";
    if(!project.variables.variables.some(v=>v.id===row.variableId && v.type==="number"))return "关系进度需要一个数值变量。";
    if(!Array.isArray(row.stages) || row.stages.length<2 || row.stages.length>8)return "每个人物需要 2 到 8 个阶段。";
    let last=-Infinity;
    for(const [i,entry] of row.stages.entries()){
      const stage=object(entry);
      if(!stage || !text(stage.name,10) || typeof stage.hint!=="string" || stage.hint.length>42 || /[\r\n]/.test(stage.hint))
        return "阶段名称需要 1 到 10 个字，提示最多 42 个字。";
      if(typeof stage.minimum!=="number" || !Number.isSafeInteger(stage.minimum) || (!i && stage.minimum!==0) || stage.minimum<=last)
        return "初始阶段从 0 开始，后续阶段的门槛必须是递增的整数。";
      if (stage.unlocks!==undefined && (!Array.isArray(stage.unlocks) || !i || stage.unlocks.some(value=>{
        const row=object(value);
        return !row || [row.sceneId,row.choiceId,row.optionId].some(id=>typeof id!=="string" || !id.trim());
      })))return "请在初始阶段之后选择要解锁的手记选项。";
      last=stage.minimum;
    }
  }
  return "";
}

// Only read the original map. A receipt cannot point to another receipt.
function mapPeople(project:CanonicalProject,sceneId:string,choiceId:string) {
  const map=object(object(project.scripts[sceneId]?.preservedFields?.activityBoards)?.[choiceId]);
  if(map?.layout!=="map" || !Array.isArray(map.relationships))return [];
  const contacts=object(map.contacts);
  if(relationshipProblem(project,contacts,map.relationships))return [];
  return (map.relationships as ActivityRelationship[]).map(relation=>{
    const person=relation.person;
    const contact=Object.values(contacts ?? {}).map(object).find(c=>object(c?.shift)?.person===person);
    return {source:{sceneId,choiceId,person},relation,name:String(contact?.name || person)};
  });
}
export function removedRelationshipReference(project:CanonicalProject,scope:{sceneId:string;choiceId:string},
  kept:ActivityRelationship[] | undefined) {
  const existing=mapPeople(project,scope.sceneId,scope.choiceId);
  const removed=existing.filter(row=>!kept?.some(next=>next.person===row.source.person));
  if(!removed.length)return;
  for(const [sceneId,script] of Object.entries(project.scripts)){
    for(const raw of Object.values(object(script.preservedFields?.activityBoards) ?? {})){
      const source=object(object(raw)?.relationSource);
      if(source?.sceneId===scope.sceneId && source.choiceId===scope.choiceId &&
        removed.some(row=>row.source.person===source.person))return project.scenes.find(scene=>scene.id===sceneId)?.title || sceneId;
    }
  }
}
export function relationshipSources(project:CanonicalProject) {
  return Object.entries(project.scripts).flatMap(([id,script])=>
    Object.keys(object(script.preservedFields?.activityBoards) ?? {}).flatMap(choice=>mapPeople(project,id,choice)));
}
export function resolveRelationship(project:CanonicalProject, source:JsonValue|undefined) {
  const row=object(source);
  if(!row || typeof row.sceneId!=="string" || typeof row.choiceId!=="string" || typeof row.person!=="string")return;
  return mapPeople(project,row.sceneId,row.choiceId).find(item=>item.source.person===row.person);
}
export function relationshipProgress(relation:ActivityRelationship,values:WebLayoutVariableValues) {
  const score=values[relation.variableId];
  if(typeof score!=="number" || !Number.isFinite(score))return;
  let index=0;
  while(index+1<relation.stages.length && relation.stages[index+1]!.minimum<=score)index++;
  const stage=relation.stages[index];
  if(!stage)return;
  const next=relation.stages[index+1];
  const fraction=next ? Math.max(0,score/next.minimum) : 1;
  return {stage,next,score,fraction};
}

// Resolve by identifiers, so retitling a scene or changing a threshold cannot
// silently redirect an unlock. Only journal choices with a way back are offered.
export function journalUnlockTargets(project:CanonicalProject, locked:readonly RelationshipUnlock[]=[]){
  const targets:{link:RelationshipUnlock; title:string; label:string; canUnlock:boolean}[]=[];
  for(const scene of project.scenes){
    const script=project.scripts[scene.id];
    const boards=object(script?.preservedFields?.activityBoards);
    if(!script || !boards)continue;
    for(const step of script.statements){
      if(step.kind!=="choice" || typeof step.id!=="string" || !Array.isArray(step.options))continue;
      const board=object(boards[step.id]);
      if(board?.layout!=="journal" || step.options.length<2)continue;
      const reserved=new Set(locked.filter(link=>link.sceneId===scene.id && link.choiceId===step.id).map(link=>link.optionId));
      const exits=step.options.flatMap(entry=>{
        const opt=object(entry);
        return opt && typeof opt.id==="string" && !reserved.has(opt.id) &&
          opt.visibleWhen===undefined && opt.enabledWhen===undefined ? [opt.id] : [];
      });
      for(const entry of step.options){
        const opt=object(entry);
        if(!opt || typeof opt.id!=="string")continue;
        targets.push({link:{sceneId:scene.id,choiceId:step.id,optionId:opt.id},title:scene.title,
          label:String(opt.label || opt.id),
          canUnlock:board.back!==opt.id && exits.some(id=>id!==opt.id)});
      }
    }
  }
  return targets;
}
export function sameUnlock(a:RelationshipUnlock,b:RelationshipUnlock){
  return a.sceneId===b.sceneId && a.choiceId===b.choiceId && a.optionId===b.optionId;
}
export function relationshipUnlocks(project:CanonicalProject){
  const gates:{link:RelationshipUnlock;variable:string;minimum:number}[]=[];
  for(const {relation} of relationshipSources(project)){
    for(const stage of relation.stages)for(const link of stage.unlocks ?? []){
      gates.push({link,variable:relation.variableId,minimum:stage.minimum});
    }
  }
  if(!gates.length)return gates;
  const targets=journalUnlockTargets(project,gates.map(g=>g.link));
  for(const {link} of gates){
    const target=targets.find(t=>sameUnlock(t.link,link));
    if(!target)throw Error("解锁的手记选项不存在，请在人物关系中重新选择："+link.sceneId+" / "+link.optionId);
    if(gates.filter(g=>sameUnlock(g.link,link)).length>1)throw Error("「"+target.label+"」已设置关系门槛，请勿重复绑定。");
    if(!target.canUnlock)
      throw Error("请给「"+target.title+"」保留无条件可用的选项，返回按钮不能设置门槛。");
  }
  return gates;
}
