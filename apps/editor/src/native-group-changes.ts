import {WEB_NATIVE_CONTENT_LABELS,WEB_NATIVE_CONTENT_STATES,WEB_NATIVE_LAYOUT_CHOICES,WEB_NATIVE_LAYOUT_NUMBERS,type CanonicalProject,type WebNativeGroupMemberRecipe,type WebNativeObjectGroup,type WebNativeObjectGroupMember} from '@world-studio/project-domain';
import {NATIVE_BATCH_NUMBER_STYLES,NATIVE_BATCH_TEXT_STYLES} from './native-object-batch';

export type NativeGroupChangeTask='content'|'layout'|'style'|'metadata';
export interface NativeGroupFieldChange {
 readonly id:string;readonly memberKey:string;readonly memberLabel:string;readonly path:readonly string[];
 readonly task:NativeGroupChangeTask;readonly device:'common'|'mobile'|'metadata';readonly label:string;readonly before:unknown;readonly after:unknown;
}
const stateLabels={normal:'普通',hover:'悬停',selected:'选中',pressed:'按下',disabled:'禁用'} as const;
const at=(value:unknown,path:readonly string[]):unknown=>path.reduce<unknown>((row,key)=>row&&typeof row==='object'?(row as Record<string,unknown>)[key]:undefined,value);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

/** Compare authored fields, keeping a binding or nine-slice frame atomic. Never compare runtime text. */
export function nativeGroupFieldChanges(original:WebNativeObjectGroup,draft:WebNativeObjectGroup):readonly NativeGroupFieldChange[]{
 const changes:NativeGroupFieldChange[]=[];
 const add=(memberKey:string,memberLabel:string,path:readonly string[],task:NativeGroupChangeTask,device:NativeGroupFieldChange['device'],label:string,a:unknown,b:unknown)=>{const before=at(a,path),after=at(b,path);if(!same(before,after))changes.push({id:JSON.stringify([memberKey,...path]),memberKey,memberLabel,path,task,device,label,before,after});};
 add('','组合',['name'],'metadata','metadata','组合名称',original,draft);
 if(!same(original.members.map(row=>row.key),draft.members.map(row=>row.key)))changes.push({id:'["","$members"]',memberKey:'',memberLabel:'组合',path:['$members'],task:'metadata',device:'metadata',label:'组合成员与列表顺序',before:original.members.map(row=>({key:row.key,label:row.label})),after:draft.members.map(row=>({key:row.key,label:row.label}))});
 for(const member of draft.members){const before=original.members.find(row=>row.key===member.key);if(!before)continue;
  for(const [field,label] of Object.entries({label:'成员名称',role:'对应名称',parentKey:'所属成员提示',recipe:'成员取用字段'}))add(member.key,member.label,[field],'metadata','metadata',label,before,member);
  for(const [key,device] of [['common','common'],['mobile','mobile']] as const)for(const [state,stateLabel] of Object.entries(stateLabels)){
   const a=at(before,[key,state]),b=at(member,[key,state]);for(const field of new Set([...Object.keys(a as object??{}),...Object.keys(b as object??{})])){
    const fieldLabel=(NATIVE_BATCH_TEXT_STYLES as Record<string,string>)[field]??(NATIVE_BATCH_NUMBER_STYLES as Record<string,{label:string}>)[field]?.label??({imageAssetId:'图片',imageFit:'图片适配',frame:'九宫格'} as Record<string,string>)[field]??field;
    add(member.key,member.label,[key,state,field],'style',device,`${stateLabel} · ${fieldLabel}`,before,member);
   }
  }
  for(const [key,device] of [['layout','common'],['mobileLayout','mobile']] as const)for(const [field,meta] of Object.entries({...WEB_NATIVE_LAYOUT_NUMBERS,...WEB_NATIVE_LAYOUT_CHOICES}))add(member.key,member.label,[key,field],'layout',device,meta.label,before,member);
  for(const [key,device] of [['content','common'],['mobileContent','mobile']] as const)for(const scope of ['base',...Object.keys(WEB_NATIVE_CONTENT_STATES)])for(const [field,label] of Object.entries({...WEB_NATIVE_CONTENT_LABELS,textBinding:'变量文字'})){
   const path=scope==='base'?[key,field]:[key,'states',scope,field];
   add(member.key,member.label,path,'content',device,`${scope==='base'?'通用内容':WEB_NATIVE_CONTENT_STATES[scope as keyof typeof WEB_NATIVE_CONTENT_STATES]} · ${label}`,before,member);
  }
 }
 return changes;
}
function setPath(row:Record<string,unknown>,path:readonly string[],value:unknown):void {
 const key=path[0]!;if(path.length===1){if(value===undefined)delete row[key];else row[key]=structuredClone(value);return;}
 const child=row[key]&&typeof row[key]==='object'?{...row[key] as Record<string,unknown>} : {};
 setPath(child,path.slice(1),value);if(Object.keys(child).length)row[key]=child;else delete row[key];
}
/** Restore membership/order while retaining edits on surviving members. */
function restoreMembers(draft:WebNativeObjectGroup,original:WebNativeObjectGroup):readonly WebNativeObjectGroupMember[]{
 const members=original.members.map(row=>structuredClone(draft.members.find(member=>member.key===row.key)??row)),repaired=new Set<string>();
 const restored:WebNativeObjectGroupMember[]=members.map(row=>{
  if(!row.parentKey||members.some(parent=>parent.key===row.parentKey))return row;
  repaired.add(row.key);const {parentKey:_parent,...rest}=row,old=original.members.find(member=>member.key===row.key);
  return old?.parentKey?{...rest,parentKey:old.parentKey}:rest;
 });
 for(let index=0;index<restored.length;index++){
  const row=restored[index]!;if(!repaired.has(row.key))continue;
  const seen=new Set([row.key]);let parent=row.parentKey;
  while(parent){
   if(seen.has(parent)){const {parentKey:_parent,...rest}=row;restored[index]=rest;break;}
   seen.add(parent);parent=restored.find(member=>member.key===parent)?.parentKey;
  }
 }
 return restored;
}
/** Only IDs derived from current authored differences may write paths. One call is one local undo step. */
export function restoreNativeGroupFields(draft:WebNativeObjectGroup,original:WebNativeObjectGroup,ids:readonly string[]):WebNativeObjectGroup{
 const selected=new Set(ids),changes=nativeGroupFieldChanges(original,draft).filter(row=>selected.has(row.id));if(!changes.length)return draft;
 let next=structuredClone(draft);
 for(const change of changes){
  if(change.path[0]==='$members'){next={...next,members:restoreMembers(next,original)};continue;}
  const row=change.memberKey?next.members.find(member=>member.key===change.memberKey):next;
  if(row)setPath(row as unknown as Record<string,unknown>,change.path,change.before);
 }
 return next;
}
export function nativeGroupChangeValue(value:unknown,change:NativeGroupFieldChange,project:CanonicalProject,group:WebNativeObjectGroup):string{
 if(change.path[0]==='$members'&&Array.isArray(value))return value.map(row=>String(row.label)).join(' → ');
 if(change.path[0]==='recipe'){
  const recipe=value as WebNativeGroupMemberRecipe|undefined;
  return recipe?`指定 ${recipe.fields.length} 项 · 恢复继承 ${recipe.inherit?.length??0} 项`:'整套成员配置';
 }
 if(value===undefined)return change.path[0]==='parentKey'?'独立成员':'未独立设置';
 const field=change.path.at(-1)!;
 if(field==='parentKey')return group.members.find(row=>row.key===value)?.label??'缺失成员';
 return formatNativeGroupFieldValue(value,field,change.task,project);
}
export function nativeGroupPreviewFieldValue(value:unknown,key:string,project:CanonicalProject):string{
 const [area,...parts]=key.split('.');
 return value===undefined?'继承':formatNativeGroupFieldValue(value,parts.at(-1)!,area==='layout'||area==='mobileLayout'?'layout':'style',project);
}
function formatNativeGroupFieldValue(value:unknown,field:string,task:NativeGroupChangeTask,project:CanonicalProject):string{
 if(typeof value==='boolean')return value?'是':'否';
 if(typeof value==='number'){const unit=task==='layout'?(WEB_NATIVE_LAYOUT_NUMBERS as Record<string,{unit:string}>)[field]?.unit:({opacity:'%',fontSize:'px',radius:'px',padding:'px',borderWidth:'px',iconSize:'px',iconGap:'px'} as Record<string,string>)[field];return Number.isFinite(value)?`${value}${unit&&unit!=='序号'?unit:''}`:'无效数值';}
 if(typeof value==='object'){
  if(value&&'variableId' in value){const binding=value as Record<string,unknown>,name=project.variables.variables.find(row=>row.id===binding.variableId)?.name??'缺失变量',format=binding.type==='boolean'?`是：${String(binding.trueText??'')}／否：${String(binding.falseText??'')}`:binding.type==='number'?`${binding.format==='percent'?'百分比':'数值'} · ${String(binding.digits)}位小数 · ${binding.grouping?'千位分隔':'不分隔'}`:'文字';return `${name} · ${format} · 前缀：${String(binding.prefix??'')||'无'} · 后缀：${String(binding.suffix??'')||'无'}`;}
  if(value&&field==='frame'){const frame=value as Record<string,unknown>;return `${frame.enabled?'启用':'关闭'} · 上${String(frame.top)}／右${String(frame.right)}／下${String(frame.bottom)}／左${String(frame.left)}px`;}
  return '已设置';
 }
 if(typeof value==='string'){
  if(field==='iconAssetId'||field==='imageAssetId'||field==='font'&&value.startsWith('asset:'))return value?String(project.assets.assets.find(row=>String(row.assetId??row.id)===(value.startsWith('asset:')?value.slice(6):value))?.displayName??'缺失素材'):'不使用素材';
  if(field==='mode')return ({native:'跟随游戏原文',custom:'使用自定义文字',variable:'使用变量文字'} as Record<string,string>)[value]??value;
  if(field==='iconPlacement')return value==='after'?'图标在后':'图标在前';
  const choice=(WEB_NATIVE_LAYOUT_CHOICES as Record<string,{values:Record<string,string>}>)[field];if(choice)return choice.values[value]??value;
  if(field==='font')return ({inherit:'跟随游戏字体',sans:'系统黑体',serif:'系统宋体'} as Record<string,string>)[value]??value;
  if(field==='fontWeight')return value==='bold'?'加粗':'常规';if(field==='align')return ({left:'左对齐',center:'居中',right:'右对齐'} as Record<string,string>)[value]??value;
  if(field==='imageFit')return value==='cover'?'铺满，允许裁切':'完整显示，允许留边';
  return value||'空文字';
 }return String(value);
}
export function nativeGroupCopyName(group:WebNativeObjectGroup,library:readonly WebNativeObjectGroup[]):string{
 const used=new Set(library.map(row=>row.name.trim().toLocaleLowerCase()));if(!used.has(group.name.trim().toLocaleLowerCase()))return group.name.trim();
 let index=1;while(true){const suffix=index===1?' · 副本':` · 副本 ${index}`,name=group.name.trim().slice(0,80-suffix.length)+suffix;if(!used.has(name.toLocaleLowerCase()))return name;index++;}
}
