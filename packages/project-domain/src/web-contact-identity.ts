import {isContactAvatarFrame,type ContactAvatarFrame} from './web-contact-avatar';
import type {CanonicalProject,JsonObject} from './types';
import type {WebCustomListItem} from './web-custom-page-lists';
import type {WebCustomPage} from './web-custom-pages';
import {evaluateWebLayoutCondition,isWebLayoutConditionGroup,type WebLayoutConditionGroup,type WebLayoutVariableValues} from './web-layout-component-conditions';

export interface ContactIdentityState extends JsonObject {
 readonly avatarFrameMobile?:ContactAvatarFrame;
 readonly avatarFrame?:ContactAvatarFrame;
 readonly id:string;readonly name:string;readonly when:WebLayoutConditionGroup;
 readonly nameOverride:string|null;readonly avatarAssetId:string|null;
}
export interface ContactIdentity extends JsonObject {
 readonly characterId:string;readonly projectId:string;readonly characterName:string;
 readonly nameSource:'character'|'item';readonly avatarSource:'character'|'item'|'none';readonly avatarAssetId:string;
 readonly states:readonly ContactIdentityState[];
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const asset=(v:unknown)=>typeof v==='string'&&(v===''||/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(v));
const text=(v:unknown,max:number)=>typeof v==='string'&&!!v.trim()&&v.length<=max;
export function isContactIdentity(v:unknown):v is ContactIdentity {
 return object(v)&&keys(v,['characterId','projectId','characterName','nameSource','avatarSource','avatarAssetId','states'])&&asset(v.characterId)&&typeof v.projectId==='string'&&v.projectId.length<=128&&typeof v.characterName==='string'&&v.characterName.length<=100&&(!v.characterId||!!v.projectId&&!!v.characterName.trim())&&['character','item'].includes(String(v.nameSource))&&['character','item','none'].includes(String(v.avatarSource))&&asset(v.avatarAssetId)&&Array.isArray(v.states)&&v.states.length<=8&&new Set(v.states.map(s=>s?.id)).size===v.states.length&&v.states.every(s=>object(s)&&keys(s,['id','name','when','nameOverride','avatarAssetId',...(Object.hasOwn(s,'avatarFrame')?['avatarFrame']:[]),...(Object.hasOwn(s,'avatarFrameMobile')?['avatarFrameMobile']:[])])&&(!Object.hasOwn(s,'avatarFrame')||isContactAvatarFrame(s.avatarFrame))&&(!Object.hasOwn(s,'avatarFrameMobile')||isContactAvatarFrame(s.avatarFrameMobile))&&typeof s.id==='string'&&/^contact_look_[1-9][0-9]{0,2}$/u.test(s.id)&&text(s.name,48)&&isWebLayoutConditionGroup(s.when)&&(s.nameOverride===null||text(s.nameOverride,48))&&(s.avatarAssetId===null||asset(s.avatarAssetId)));
}
export function contactIdentityCharacter(identity:ContactIdentity,project:CanonicalProject) {
 return identity.projectId===project.manifest.projectId?project.characters.characters.find(c=>c.id===identity.characterId):undefined;
}
/** Presentation only. Every resolution starts from authored item data, never from a previous state's output. */
export function resolveContactIdentity(item:WebCustomListItem,project:CanonicalProject,values:WebLayoutVariableValues):WebCustomListItem {
 const identity=item.contact?.identity;if(!identity)return item;
 const character=contactIdentityCharacter(identity,project),inheritedName=String(character?.displayName??identity.characterName).trim().slice(0,48),followingName=identity.nameSource==='character'&&!!inheritedName;
 const state=identity.states.find(s=>evaluateWebLayoutCondition(s.when,values)===true);
 const name=state?.nameOverride??(followingName?inheritedName:item.button.text),assetId=state?.avatarAssetId??(identity.avatarSource==='none'?'':identity.avatarSource==='character'?identity.avatarAssetId:item.assetId);
 const button={...item.button,text:name};if(followingName||state?.nameOverride!==undefined&&state.nameOverride!==null)delete button.textBinding;
 return {...item,button,assetId};
}
export const contactIdentityImageReferences=(item:WebCustomListItem):readonly string[]=>item.contact?.identity?[item.contact.identity.avatarAssetId,...item.contact.identity.states.flatMap(s=>s.avatarAssetId?[s.avatarAssetId]:[])].filter(Boolean):[];
export function remapContactIdentityImages(identity:ContactIdentity,map:(id:string)=>string):ContactIdentity {
 return {...identity,avatarAssetId:identity.avatarAssetId?map(identity.avatarAssetId):'',states:identity.states.map(s=>({...s,avatarAssetId:s.avatarAssetId?map(s.avatarAssetId):s.avatarAssetId}))};
}
/** Refresh portable fallback names while retaining the source-project boundary against accidental ID collisions. */
export function snapshotContactIdentitySources(pages:readonly WebCustomPage[],project:CanonicalProject):readonly WebCustomPage[] {
 return pages.map(p=>({...p,...(p.lists?{lists:p.lists.map(l=>({...l,items:l.items.map(item=>{const i=item.contact?.identity;if(!i)return item;const character=contactIdentityCharacter(i,project);return character?{...item,contact:{...item.contact!,identity:{...i,characterName:String(character.displayName??i.characterName).slice(0,100)}}}:item;})}))}:{})}));
}
