import {validGroupCast,type CharacterGroupCast,type GroupCastRole} from "./character-group-cast";
import type {CharacterGroupPerformance} from "./character-group-performance";

export const cloneCast=<T,>(value:T):T=>structuredClone(value);
/** Storage reorders keys; comparisons must reflect authored values, including incomplete numbers. */
export function castEditKey(value:unknown):string {
  if(typeof value==="number" && !Number.isFinite(value))return `number:${String(value)}`;
  if(value===undefined)return "undefined";
  if(value===null || typeof value!=="object")return JSON.stringify(value);
  if(Array.isArray(value))return `[${value.map(castEditKey).join(",")}]`;
  return `{${Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${castEditKey(v)}`).join(",")}}`;
}
export function uniqueCastName(title:string,used:readonly string[],suffix="副本"):string {
  let name=title.trim().slice(0,60) || "人物编排",n=1;
  const base=name;while(used.includes(name)){const end=`（${suffix}${n++}）`;name=base.slice(0,60-end.length)+end;}return name;
}
function checkedKey(preset:CharacterGroupCast,key:string){
  if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u.test(key) || preset.roles.some(r=>r.key===key))throw Error("角色位标识冲突，请重新添加。");
  if(preset.roles.length>=24)throw Error("每份方案最多24个角色位。");
}
export function createEmptyGroupCast(recipe:CharacterGroupPerformance,key:string,title="新人物编排"):CharacterGroupCast {
  const value={version:1 as const,name:title,recipe:cloneCast(recipe),roles:[{key,label:"角色位1"}]};
  if(!validGroupCast(value))throw Error("请先检查共同来源与参数，再新建方案。");return value;
}
export function addCastRole(preset:CharacterGroupCast,key:string,copyKey?:string):CharacterGroupCast {
  checkedKey(preset,key);const copy=copyKey?preset.roles.find(r=>r.key===copyKey):undefined;
  if(copyKey && !copy)throw Error("要复制的角色位已变化。");
  const role:GroupCastRole=copy?{...cloneCast(copy),key,label:uniqueCastName(copy.label,preset.roles.map(r=>r.label))}:{key,label:uniqueCastName("新角色位",preset.roles.map(r=>r.label),"新增")};
  const roles=[...preset.roles],index=copy?roles.findIndex(r=>r.key===copyKey)+1:roles.length;roles.splice(index,0,role);return {...preset,roles};
}
export function removeCastRole(preset:CharacterGroupCast,key:string):CharacterGroupCast {
  if(!preset.roles.some(r=>r.key===key))throw Error("角色位已变化。");
  if(preset.roles.length===1)throw Error("方案至少保留一个角色位。");return {...preset,roles:preset.roles.filter(r=>r.key!==key)};
}
export function moveCastRole(preset:CharacterGroupCast,key:string,delta:-1|1):CharacterGroupCast {
  const roles=[...preset.roles],at=roles.findIndex(r=>r.key===key),to=at+delta;if(at<0 || to<0 || to>=roles.length)return preset;
  [roles[at],roles[to]]=[roles[to]!,roles[at]!];return {...preset,roles};
}
export function castEditIssues(preset:CharacterGroupCast):readonly string[] {
  const issues:string[]=[];
  if(!preset.name.trim() || preset.name!==preset.name.trim() || preset.name.length>60)issues.push("方案名称需为1–60字，首尾不留空格。");
  const seen=new Set<string>();for(const role of preset.roles){if(!role.label.trim() || role.label!==role.label.trim() || role.label.length>60)issues.push("角色位名称需为1–60字，首尾不留空格。");else if(seen.has(role.label))issues.push(`角色位名称“${role.label}”重复。`);seen.add(role.label);}
  if(!validGroupCast(preset) && !issues.length)issues.push("请检查共同参数、角色位来源、阶段规则和个人节奏的数值范围。");return [...new Set(issues)];
}
export function castRoleChanges(before:CharacterGroupCast,value:CharacterGroupCast){
  return [...before.roles.map(r=>r.key),...value.roles.filter(r=>!before.roles.some(b=>b.key===r.key)).map(r=>r.key)].map(key=>{
    const old=before.roles.find(r=>r.key===key),role=value.roles.find(r=>r.key===key),changes:string[]=[];
    if(!old)changes.push("新增");else if(!role)changes.push("移除");else {
      if(old.label!==role.label)changes.push("名称");
      if(before.roles.indexOf(old)!==value.roles.indexOf(role))changes.push("顺序");
      if(castEditKey(old.effects)!==castEditKey(role.effects))changes.push("动作来源与阶段参数");
      if(castEditKey(old.overrides)!==castEditKey(role.overrides))changes.push("阶段开关");
      if(castEditKey(old.timing)!==castEditKey(role.timing))changes.push("个人节奏");
    }
    return {key,label:role?.label || old?.label || "未命名角色位",changes,old,role};
  });
}
export function saveEditedGroupCast(library:readonly CharacterGroupCast[],baseline:CharacterGroupCast|null,value:CharacterGroupCast,copy=false) {
  const issues=castEditIssues(value);if(issues.length)throw Error(issues[0]);
  const current=baseline?library.find(p=>p.name===baseline.name):undefined;
  if(!copy && baseline && (!current || castEditKey(current)!==castEditKey(baseline)))throw Error("库中原方案已变化，尚未覆盖；可另存新方案，或放弃后重新打开。");
  const name=copy?uniqueCastName(value.name,library.map(p=>p.name)):value.name;
  if(!copy && library.some(p=>p!==current && p.name===name))throw Error("已有同名方案，请改名或另存副本。");
  const stored=cloneCast({...value,name}),result=current && !copy?library.map(p=>p===current?stored:p):[...library,stored];
  if(result.length>32)throw Error("最多保存32份人物编排方案，请更新已有方案或减少库中方案。");
  return {library:result,stored};
}
