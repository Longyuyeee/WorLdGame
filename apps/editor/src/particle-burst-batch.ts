import {stageParticleBurstsText,readStageParticleBursts,validStageParticleBurstLook,validStageParticleBurstStyle,validStageParticleBurstExtras,validStageParticleBurstSway,STAGE_PARTICLE_BURST_LIFE_PARTS,stageParticleBurstLifeGroup,type StageEffectSettings,type StageParticleBurst} from '@world-studio/story-core';
import {borrowParticleBurst} from './particle-bursts';
import {BURST_GROUP_PARTS,burstBatchField,burstFieldState,burstResolved,type BurstBatchField,type BurstBatchGroup} from './particle-burst-effective';
export interface BurstBatchRule {field:BurstBatchField;operation:'set'|'add'|'multiply';value:string;colorMode:'multiply'|'replace'}
export type BurstBatchAction='copy'|'inherit'|'enable'|'disable'|'builtin'|'clearTexture';
export const burstBatchActions=(group:BurstBatchGroup):BurstBatchAction[]=>group==='enabled'?['copy','enable','disable']:group==='texture'?['copy','inherit','enable','builtin','clearTexture']:['rotation','wind','sway','lifeCurves',...Object.keys(BURST_GROUP_PARTS)].includes(group)?['copy','inherit','enable','disable']:['copy','inherit','enable'];
export type BurstBatchEdit={kind:'values';rules:readonly BurstBatchRule[]}|{kind:'group';group:BurstBatchGroup;action:BurstBatchAction;source?:{row:StageParticleBurst;settings:StageEffectSettings}};
function fieldEdit(row:StageParticleBurst,base:StageEffectSettings,rule:BurstBatchRule):StageParticleBurst{
 const p=burstResolved(row,base),k=rule.field,current=burstFieldState(row,base,k).value,input=rule.value.trim()?Number(rule.value):NaN,value=k==='color'?rule.value.trim():Number((rule.operation==='set'?input:rule.operation==='add'?Number(current)+input:Number(current)*input).toFixed(6));
 if(k==='at'||k==='count')return {...row,[k]:value};
 if(['direction','offsetX','offsetY','width','height'].includes(k)){const look={...p.look};if(k==='direction')Object.assign(look,{directionEnabled:true,direction:value});else if(k==='offsetX'||k==='offsetY')Object.assign(look,{offsetEnabled:true,offsetX:p.geometry.offsetX,offsetY:p.geometry.offsetY,[k]:value});else Object.assign(look,{rangeEnabled:true,width:p.geometry.width,height:p.geometry.height,[k]:value});return {...row,look};}
 if(['color','size','opacity','speed','lifetime'].includes(k))return {...row,style:{...p.style,[k]:value,[k==='lifetime'?'lifeEnabled':`${k}Enabled`]:true,...(k==='color'?{colorMode:rule.colorMode}:{})}};
 if(k==='swayAmplitude'||k==='swayPeriod')return {...row,sway:{...p.swayEffective,override:true,enabled:true,[k==='swayAmplitude'?'amplitude':'period']:value}};
 const rotation=['rotation','rotationMin','rotationMax','spinMin','spinMax'].includes(k),extras={...p.extras};
 if(rotation)Object.assign(extras,{rotationOverride:true,rotationEnabled:true,alignDirection:p.rotation.alignDirection,rotation:p.rotation.rotation,rotationMin:p.rotation.rotationMin,rotationMax:p.rotation.rotationMax,spinMin:p.rotation.spinMin,spinMax:p.rotation.spinMax,[k]:value});
 else Object.assign(extras,{windOverride:true,windEnabled:true,windX:p.wind.windX,windY:p.wind.windY,gust:p.wind.gust,gustPeriod:p.wind.gustPeriod,[k]:value});
 return {...row,extras};
}
function groupEdit(row:StageParticleBurst,base:StageEffectSettings,edit:Extract<BurstBatchEdit,{kind:'group'}>):StageParticleBurst{
 const {group,action,source}=edit,p=burstResolved(row,base),own=action==='enable',enabled=action!=='disable';
 if(action==='copy'&&source){const s=burstResolved(source.row,source.settings);return borrowParticleBurst([row],source.row,0,group,{source:s.look,target:p.look,sourceStyle:s.style,targetStyle:p.style,sourceExtras:s.extras,targetExtras:p.extras,sourceSway:s.sway,sourceLife:Object.fromEntries(STAGE_PARTICLE_BURST_LIFE_PARTS.map(part=>[part,stageParticleBurstLifeGroup(source.row,source.settings,part)]))})[0]!;}
 if(group==='enabled')return {...row,enabled};
 if(group==='texture')return {...row,extras:{...p.extras,textureMode:action==='inherit'?'inherit':action==='builtin'?'builtin':action==='clearTexture'?(p.extras.textureMode==='image'?'builtin':p.extras.textureMode):'image',...(action==='clearTexture'?{textureAssetId:''}:{})}};
 if(group==='direction'||group==='offset'||group==='range')return action==='inherit'&&!row.look?row:{...row,look:{...p.look,[`${group}Enabled`]:own}};
 if(['color','size','opacity','speed','life'].includes(group))return action==='inherit'&&!row.style?row:{...row,style:{...p.style,[`${group}Enabled`]:own}};
 if(group==='rotation'||group==='wind')return action==='inherit'&&!row.extras?row:{...row,extras:{...p.extras,[`${group}Override`]:action!=='inherit',...(action==='inherit'?{}:{[`${group}Enabled`]:enabled})}};
 if(group==='sway')return action==='inherit'&&!row.sway?row:{...row,sway:{...p.sway,override:action!=='inherit',...(action==='inherit'?{}:{enabled})}};
 const parts=group==='lifeCurves'?STAGE_PARTICLE_BURST_LIFE_PARTS:[BURST_GROUP_PARTS[group]!],life={...row.life};
 for(const part of parts){if(action==='inherit'&&!row.life?.[part])continue;life[part]={...stageParticleBurstLifeGroup(row,base,part),override:action!=='inherit',...(action==='inherit'?{}:{enabled})};}
 return Object.keys(life).length?{...row,life}:row;
}
export function editParticleBurstBatch(rows:readonly StageParticleBurst[],base:StageEffectSettings,targets:readonly number[],edit:BurstBatchEdit):{rows:readonly StageParticleBurst[]|null;error:string;changed:number}{
 const fail=(error:string)=>({rows:null,error,changed:0});
 if(!targets.length)return fail('请先勾选要调整的爆发。');if(targets.some(i=>!Number.isInteger(i)||i<0||i>=rows.length))return fail('所选爆发已变化，请重新选择。');
 if(edit.kind==='values'){
  if(!edit.rules.length||edit.rules.length>8)return fail('一次调整需包含1–8项参数。');
  for(const rule of edit.rules){const field=burstBatchField(rule.field);if(rule.field==='color'?(rule.operation!=='set'||!/^#[0-9a-f]{6}$/iu.test(rule.value.trim())):!rule.value.trim()||!Number.isFinite(Number(rule.value)))return fail(`${field[1]}：请输入${rule.field==='color'?'#RRGGBB颜色':'有效数值'}。`);}
 }else if(!burstBatchActions(edit.group).includes(edit.action)||edit.action==='copy'&&!edit.source)return fail('请选择可用的来源与操作。');
 const selected=new Set(targets),next=rows.map((row,i)=>!selected.has(i)?row:edit.kind==='values'?edit.rules.reduce((r,rule)=>fieldEdit(r,base,rule),row):groupEdit(row,base,edit));
 for(const [i,row] of next.entries()){
  if(!Number.isInteger(row.at)||row.at<0||row.at>30000)return fail(`第${i+1}次：发射时间须为0–30000ms整数。`);
  if(i>0&&row.at<=next[i-1]!.at)return fail(`第${i+1}次与第${i}次时间重叠或顺序颠倒，请减小位移或扩大选择范围。`);
  if(!Number.isInteger(row.count)||row.count<1||row.count>120)return fail(`第${i+1}次：数量须为1–120整数。`);
  if(edit.kind==='values'&&selected.has(i))for(const rule of edit.rules){if(rule.field==='color')continue;const f=burstBatchField(rule.field),v=Number(burstFieldState(row,base,rule.field).value);if(!Number.isFinite(v)||v<f[4]||v>f[5])return fail(`第${i+1}次：${f[1]}须在${f[4]}–${f[5]}${f[3]}，请调整数值；整批尚未应用。`);}
  if(row.look&&!validStageParticleBurstLook(row.look)||row.style&&!validStageParticleBurstStyle(row.style)||row.extras&&!validStageParticleBurstExtras(row.extras)||row.sway&&!validStageParticleBurstSway(row.sway))return fail(`第${i+1}次：参数超出范围或上下限颠倒。请将配对上下限一起调整；整批尚未应用。`);
 }
 if(!readStageParticleBursts(stageParticleBurstsText(next)))return fail('本批包含无效的曲线、纹理或保留值，整批尚未应用。');
 return {rows:next,error:'',changed:next.filter((r,i)=>stageParticleBurstsText([r])!==stageParticleBurstsText([rows[i]!])).length};
}
