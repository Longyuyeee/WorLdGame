import {isWebLayoutArrangementPreset,isWebLayoutArrangementPresets,isWebLayoutArrangementStep,type WebLayoutArrangementPreset,type WebPageLayout} from '@world-studio/project-domain';
import {newArrangementStep,type ArrangementDevice,type ArrangementStep} from './layout-arrangement';
import {sameLayoutLibraryValue} from './layout-group-editing';

export const ARRANGEMENT_STARTERS=[
 {id:'column',name:'纵向内容栏',description:'自上而下、间距3%、跨轴居中。'},
 {id:'row',name:'横向按钮栏',description:'自左向右、间距3%、跨轴居中。'},
 {id:'grid2',name:'双列卡片',description:'两列网格，行列各3%间距。'},
 {id:'grid3',name:'三列图标',description:'三列网格，行列各2%间距。'},
 {id:'spread',name:'横向等距',description:'保留首尾，均分可见空隙；至少3个对象。'},
 {id:'center',name:'内容水平居中',description:'各成员在页面安全区水平居中，纵向位置保持。'}
] as const;
export type ArrangementStarter=typeof ARRANGEMENT_STARTERS[number]['id'];
export type ArrangementLoadMode='append'|'replace'|'all';
export function arrangementStarter(id:ArrangementStarter,ids:readonly string[],device:ArrangementDevice):readonly ArrangementStep[]{
 if(!ids.length)throw Error('请先选择排版对象。');
 if(id==='center')return [{...newArrangementStep('align','starter_center',ids,device),name:'内容水平居中',reference:'stage',align:'center'}];
 if(id==='spread')return [{...newArrangementStep('distribute','starter_spread',ids,device),name:'横向等距',axis:'horizontal'}];
 if(id==='grid2'||id==='grid3')return [{...newArrangementStep('grid','starter_grid',ids,device),name:id==='grid2'?'双列卡片':'三列图标',columns:id==='grid2'?2:3,gap:id==='grid2'?3:2,rowGap:id==='grid2'?3:2}];
 return [{...newArrangementStep('stack','starter_stack',ids,device),name:id==='row'?'横向按钮栏':'纵向内容栏',axis:id==='row'?'horizontal':'vertical',cross:'center'}];
}
export function arrangementPresetMembers(preset:WebLayoutArrangementPreset,stepIds:readonly string[]){const steps=preset.steps.filter(row=>stepIds.includes(row.id)),ids=new Set(steps.flatMap(row=>[...row.ids,...(row.reference==='key'?[row.keyId]:[])]));return preset.members.filter(row=>ids.has(row.id));}
export function captureArrangementPreset(page:WebPageLayout,steps:readonly ArrangementStep[],name:string,id:string):WebLayoutArrangementPreset {
 if(!steps.length)throw Error('请勾选至少一个要保存的步骤。');
 if(!steps.every(isWebLayoutArrangementStep))throw Error('请先修正要保存步骤的名称与参数，停用步骤也需要可保存的参数。');
 const ids=[...new Set(steps.flatMap(row=>[...row.ids,...(row.reference==='key'?[row.keyId]:[])]))],members=ids.map((id,index)=>{const row=page.components.find(row=>row.id===id);if(!row)throw Error('步骤中的对象已不存在，请重新选择。');return {id:'slot_'+(index+1),name:(row.name?.trim()||row.text.trim()||({image:'图片',button:'按钮',text:'文字',meter:'数值条'} as const)[row.kind]).slice(0,80),kind:row.kind};}),map=new Map(ids.map((id,index)=>[id,members[index]!.id]));
 const preset:WebLayoutArrangementPreset={schemaVersion:1,id,name:name.trim(),members,steps:steps.map((row,index)=>({...structuredClone(row),id:'step_'+(index+1),ids:row.ids.map(id=>map.get(id)!),keyId:row.reference==='key'?map.get(row.keyId)!:''}))};
 if(!isWebLayoutArrangementPreset(preset))throw Error('方案名称或步骤参数无效，请检查后保存。');return preset;
}
export function suggestArrangementMembers(preset:WebLayoutArrangementPreset,page:WebPageLayout,ids:readonly string[]):Record<string,string>{
 const pool=page.components.filter(row=>ids.includes(row.id)),used=new Set<string>(),map:Record<string,string>={};
 for(const member of preset.members){const matches=pool.filter(row=>row.kind===member.kind&&(row.name?.trim()||row.text.trim())===member.name&&!used.has(row.id));if(matches.length===1){map[member.id]=matches[0]!.id;used.add(matches[0]!.id);}}
 return map;
}
export function bindArrangementPreset(preset:WebLayoutArrangementPreset,stepIds:readonly string[],mapping:Readonly<Record<string,string>>,page:WebPageLayout,device:ArrangementDevice,deviceMode:'preserve'|'current'):readonly ArrangementStep[]{
 if(!isWebLayoutArrangementPreset(preset))throw Error('排版方案无效。');
 if(!stepIds.length||new Set(stepIds).size!==stepIds.length||stepIds.some(id=>!preset.steps.some(row=>row.id===id)))throw Error('请勾选有效且不重复的方案步骤。');
 const required=arrangementPresetMembers(preset,stepIds),targets=required.map(member=>mapping[member.id]);
 if(targets.some(id=>!id||!page.components.some(row=>row.id===id)))throw Error('请为每个参与成员选择目标对象。');
 if(new Set(targets).size!==targets.length)throw Error('多个方案成员不能对应同一个目标对象。');
 return preset.steps.filter(row=>stepIds.includes(row.id)).map(row=>({...structuredClone(row),ids:row.ids.map(id=>mapping[id]!),keyId:row.reference==='key'?mapping[row.keyId]!:'',device:deviceMode==='current'?device:row.device}));
}
export function mergeArrangementSteps(current:readonly ArrangementStep[],incoming:readonly ArrangementStep[],mode:ArrangementLoadMode,activeId:string,nextId:()=>string){
 if(!incoming.length)throw Error('没有可载入的步骤。');const index=current.findIndex(row=>row.id===activeId);
 if(mode==='replace'&&index<0)throw Error('请先选择要替换的当前步骤。');
 const fresh=incoming.map(row=>({...structuredClone(row),id:nextId()})),steps=mode==='all'?fresh:mode==='replace'?[...current.slice(0,index),...fresh,...current.slice(index+1)]:[...current,...fresh];
 if(steps.length>24)throw Error('本次最多24步，请减少取用范围或改为替换。');return {steps,selectedId:fresh[0]!.id};
}
export function nextArrangementPresetId(rows:readonly WebLayoutArrangementPreset[]){let n=1;while(rows.some(row=>row.id==='arrangement_'+n))n++;return 'arrangement_'+n;}
export function saveArrangementPreset(rows:readonly WebLayoutArrangementPreset[],preset:WebLayoutArrangementPreset,source?:WebLayoutArrangementPreset){
 if(source&&!sameLayoutLibraryValue(rows.find(row=>row.id===source.id),source))throw Error('原方案已变化，请重新选择后再更新；本次排版保留。');
 if(source&&preset.id!==source.id||!source&&rows.some(row=>row.id===preset.id))throw Error('方案身份冲突，请另存新方案。');
 const next=source?rows.map(row=>row.id===source.id?preset:row):[...rows,preset];
 if(!isWebLayoutArrangementPresets(next))throw Error('方案名称重复、参数无效或已达到32个方案上限。');return next;
}
