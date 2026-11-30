import {createVariableEntity,type JsonObject,type VariableScope,type VariableType} from '@world-studio/project-domain';
import type {LayoutVariableMapping,LayoutVariableReference} from './layout-interaction-reuse';

export interface CompositionVariableDraft {readonly id:string;readonly name:string;readonly type:VariableType;readonly scope:VariableScope;readonly initial:string;}
export type CompositionVariableDrafts=Readonly<Record<string,CompositionVariableDraft>>;
export const COMPOSITION_VARIABLE_SCOPE_HELP={story:'本局持续保留，开始新游戏时恢复初始值。',chapter:'进入另一个章节时恢复初始值。',scene:'进入另一个场景时恢复初始值，调用和返回也算切换。',meta:'当前随本局存档保存，尚不跨周目永久保留。'} as const;

export function newCompositionVariable(reference:LayoutVariableReference,variables:readonly JsonObject[],drafts:CompositionVariableDrafts):CompositionVariableDraft {
 const occupied=[...variables,...Object.values(drafts)],ids=new Set(occupied.map(v=>v.id)),names=new Set(occupied.map(v=>String(v.name).trim().toLocaleLowerCase()));
 let serial=1;while(ids.has(`variable_bundle_${serial}`))serial++;
 const base=reference.name.trim().slice(0,90)||'组合变量';let name=base,suffix=2;while(names.has(name.toLocaleLowerCase()))name=`${base} · ${suffix++}`;
 return {id:`variable_bundle_${serial}`,name,type:reference.type,scope:'story',initial:reference.type==='boolean'?'false':reference.type==='number'?'0':''};
}

/** Only new roles still selected in this placement become project variables. */
export function resolveCompositionVariables(references:readonly LayoutVariableReference[],variables:readonly JsonObject[],mapping:LayoutVariableMapping,drafts:CompositionVariableDrafts):{variables:readonly JsonObject[];created:readonly JsonObject[]} {
 const created:JsonObject[]=[],names=new Set(variables.map(v=>String(v.name).trim().toLocaleLowerCase())),ids=new Set(variables.map(v=>v.id));
 for(const reference of references){const draft=drafts[reference.id];if(!draft||mapping[reference.id]!==draft.id)continue;
  if(draft.type!==reference.type||!['story','chapter','scene','meta'].includes(draft.scope)||!/^variable_bundle_[1-9][0-9]*$/u.test(draft.id)||ids.has(draft.id))throw Error(`“${reference.name}”的新变量配置已失效，请重新选择新建变量。`);
  const name=draft.name.trim();if(!name||name.length>100)throw Error(`请为“${reference.name}”填写不超过100字的新变量名称。`);
  if(names.has(name.toLocaleLowerCase()))throw Error(`变量名称“${name}”已存在，请换一个名称，或选择已有变量。`);
  if(draft.type==='boolean'&&!['true','false'].includes(draft.initial))throw Error(`请为“${name}”选择是或否。`);
  if(draft.type==='number'&&(!draft.initial.trim()||!Number.isFinite(Number(draft.initial))))throw Error(`请为“${name}”填写有效的数值初始值。`);
  const value=draft.type==='boolean'?draft.initial==='true':draft.type==='number'?Number(draft.initial):draft.initial;
  created.push(createVariableEntity(draft.id,name,draft.type,value,draft.scope));ids.add(draft.id);names.add(name.toLocaleLowerCase());
 }
 return {variables:[...variables,...created],created};
}
