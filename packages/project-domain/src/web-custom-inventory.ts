import type {JsonObject} from './types';
import type {WebCustomListItem,WebCustomPageList} from './web-custom-page-lists';
import type {WebLayoutComponent} from './web-player-layout';
import {evaluateWebLayoutCondition,isWebLayoutConditionGroup,type WebLayoutConditionGroup,type WebLayoutVariableValues} from './web-layout-component-conditions';
import {applyWebLayoutVariableActions,isWebLayoutInteraction,type WebLayoutVariableAction,type WebLayoutInteraction} from './web-layout-variable-actions';

export interface CustomInventoryAction extends JsonObject {readonly id:string;readonly label:string;readonly cost:number;readonly when:WebLayoutConditionGroup|null;readonly effects:readonly WebLayoutVariableAction[];readonly successText:string;readonly unavailableText:string;}
export interface CustomInventoryItem extends JsonObject {readonly quantityVariableId:string;readonly quantityFieldId:string;readonly zeroMode:'show'|'hide';readonly emptyText:string;readonly actions:readonly CustomInventoryAction[];}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:string[])=>Object.keys(v).sort().join(',')===names.sort().join(',');
const label=(v:unknown,max:number)=>typeof v==='string'&&!!v.trim()&&v.length<=max;
export const isInventoryActionId=(id:unknown):id is string=>typeof id==='string'&&/^item_action_[1-4]$/u.test(id);
export function isCustomInventoryItem(v:unknown):v is CustomInventoryItem {
 return object(v)&&keys(v,['quantityVariableId','quantityFieldId','zeroMode','emptyText','actions'])&&typeof v.quantityVariableId==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,127}$/u.test(v.quantityVariableId)&&typeof v.quantityFieldId==='string'&&(v.quantityFieldId===''||/^field_[A-Za-z0-9_-]{1,36}$/u.test(v.quantityFieldId))&&['show','hide'].includes(String(v.zeroMode))&&label(v.emptyText,80)&&Array.isArray(v.actions)&&v.actions.length<=4&&new Set(v.actions.map(a=>a?.id)).size===v.actions.length&&v.actions.every(a=>object(a)&&keys(a,['id','label','cost','when','effects','successText','unavailableText'])&&isInventoryActionId(a.id)&&label(a.label,48)&&typeof a.cost==='number'&&Number.isSafeInteger(a.cost)&&a.cost>=0&&a.cost<=999999&&(a.when===null||isWebLayoutConditionGroup(a.when))&&Array.isArray(a.effects)&&a.effects.length<=7&&(a.effects.length===0||isWebLayoutInteraction({then:'none',operations:a.effects}))&&label(a.successText,160)&&label(a.unavailableText,80));
}
export function inventoryQuantity(item:WebCustomListItem,values:WebLayoutVariableValues):number|null {const id=item.inventory?.quantityVariableId,value=id?values[id]:undefined;return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;}
export function inventoryItemVisible(item:WebCustomListItem,values:WebLayoutVariableValues):boolean {return !item.inventory||item.inventory.zeroMode==='show'||(inventoryQuantity(item,values)??0)>0;}
export function inventoryActionInteraction(item:WebCustomListItem,action:CustomInventoryAction):WebLayoutInteraction {return {then:'action',operations:[...(action.cost>0?[{variableId:item.inventory!.quantityVariableId,operation:'subtract' as const,value:action.cost}]:[]),...action.effects]};}
export function inventoryActionAvailability(item:WebCustomListItem,action:CustomInventoryAction,values:WebLayoutVariableValues,variables:readonly JsonObject[]) {
 const quantity=inventoryQuantity(item,values),config=item.inventory;
 if(!config||quantity===null)return {enabled:false,reason:'道具数量缺失或不是有效的非负整数。'};
 if(quantity===0)return {enabled:false,reason:config.emptyText};
 if(quantity<action.cost)return {enabled:false,reason:`数量不足，需要${action.cost}。`};
 if(evaluateWebLayoutCondition(action.when??undefined,values)!==true)return {enabled:false,reason:action.unavailableText};
 const calculated=applyWebLayoutVariableActions(inventoryActionInteraction(item,action),variables,values);
 if(!calculated.ok)return {enabled:false,reason:calculated.message};
 const next=calculated.values[config.quantityVariableId];
 if(typeof next!=='number'||!Number.isSafeInteger(next)||next<0)return {enabled:false,reason:'执行后道具数量无效，本组不会执行。'};
 return {enabled:true,reason:''};
}
export function inventoryActionComponent(item:WebCustomListItem,action:CustomInventoryAction,component:WebLayoutComponent):WebLayoutComponent {const {navigation:_,textBinding:_binding,...rest}=component;return {...rest,text:action.label,action:'resume',interaction:inventoryActionInteraction(item,action)};}
export function withInventoryConfiguration(item:WebCustomListItem,inventory:CustomInventoryItem):WebCustomListItem {return {...item,inventory,...(inventory.quantityFieldId?{fieldSources:{...item.fieldSources,[inventory.quantityFieldId]:{variableId:inventory.quantityVariableId,visibleWhen:item.fieldSources?.[inventory.quantityFieldId]?.visibleWhen??null}}}:{})};}
export function inventoryExperimentComponents(list:WebCustomPageList):readonly WebLayoutComponent[] {return list.items.flatMap((item,i)=>item.inventory?[{...item.button,id:`layout_inventory_${i}`,kind:'text' as const,name:`${item.button.text} · 道具数量`,text:'',textBinding:{type:'number' as const,variableId:item.inventory.quantityVariableId,prefix:'',suffix:'',format:'decimal' as const,digits:0,grouping:false}},...item.inventory.actions.map((action,n)=>({...item.button,id:`layout_inventory_${i}_${n}`,name:`${item.button.text} · ${action.label}`,interaction:inventoryActionInteraction(item,action),conditions:action.when?{enabled:action.when}:{}}))]:[]);}
