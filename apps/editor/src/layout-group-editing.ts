import {pruneWebLayoutContainers} from '@world-studio/project-domain';
import {defaultWebLayoutMeter,defaultWebPageLayout,isWebLayoutComponentGroup,readWebPlayerAppearance,webLayoutActions,type CanonicalProject,type WebLayoutComponent,type WebLayoutComponentGroup,type WebPageLayout} from '@world-studio/project-domain';
import {layoutGroupCopyName,type LayoutGroupScope} from './layout-component-groups';

export function layoutGroupEditorPage(group:WebLayoutComponentGroup):WebPageLayout{return {...defaultWebPageLayout(group.surface),enabled:true,components:group.components,...(group.containers?{containers:group.containers}:{})};}
export function nextGroupMemberId(rows:readonly WebLayoutComponent[],reserved:readonly string[]=[]):string{
 if(rows.length>=24)throw Error('组合最多24个成员，请先移除不需要的成员。');const used=new Set([...rows.map(row=>row.id),...reserved]);let n=1;while(used.has('layout_'+n))n++;return 'layout_'+n;
}
function checked(group:WebLayoutComponentGroup){if(!isWebLayoutComponentGroup(group))throw Error('请先修正组合名称和成员参数。');return group;}
export function addLayoutGroupMember(group:WebLayoutComponentGroup,kind:WebLayoutComponent['kind'],project:CanonicalProject,reserved:readonly string[]=[],background?:string){
 checked(group);const colors=readWebPlayerAppearance(project)?.skin?.colors,fill=kind==='button'?colors?.accent??'#7155b6':background,channels=/^#[a-f\d]{6}$/iu.test(fill??'')?[1,3,5].map(index=>parseInt(fill!.slice(index,index+2),16)):null,color=channels?(channels[0]!*.2126+channels[1]!*.7152+channels[2]!*.0722>140?'#24324a':'#f6f3ff'):colors?.text??'#24324a';
 const id=nextGroupMemberId(group.components,reserved),name=({text:'新的文字',image:'装饰图片',button:'功能按钮',meter:'数值进度'} as const)[kind],component:WebLayoutComponent={id,kind,name,text:name,assetId:'',action:webLayoutActions(group.surface)[0]!,fit:'contain',desktop:{anchor:'top-left',x:0,y:0,width:36,height:kind==='image'?30:14},mobile:null,...(kind!=='image'?{appearance:{normal:{color,fontSize:16,...(kind==='button'?{background:fill!,radius:12,padding:8}:{})}}}:{}),...(kind==='meter'?{meter:defaultWebLayoutMeter(String(project.variables.variables.find(row=>row.type==='number')?.id??''))}:{}),...(kind!=='button'?{layer:'foreground' as const}:{})};
 return {group:checked({...group,components:[...group.components,component]}),selection:id};
}
export function copyLayoutGroupMember(group:WebLayoutComponentGroup,id:string,reserved:readonly string[]=[]){
 checked(group);const source=group.components.find(row=>row.id===id);if(!source)throw Error('当前成员已不存在。');const key=nextGroupMemberId(group.components,reserved),name=layoutGroupCopyName(source.name??source.text,group.components.map((row,index)=>({id:'component_group_'+index,name:row.name??row.text,surface:group.surface,components:[row]}))),copy={...structuredClone(source),id:key,name},rows=[...group.components];rows.splice(rows.findIndex(row=>row.id===id)+1,0,copy);return {group:{...group,components:rows},selection:key};
}
export function removeLayoutGroupMember(group:WebLayoutComponentGroup,id:string){checked(group);if(group.components.length<=1)throw Error('组合至少保留一个成员；可先加入新成员。');const index=group.components.findIndex(row=>row.id===id);if(index<0)throw Error('当前成员已不存在。');const rows=group.components.filter(row=>row.id!==id);return {group:pruneWebLayoutContainers({...group,components:rows}),selection:rows[Math.min(index,rows.length-1)]!.id};}
export function moveLayoutGroupMember(group:WebLayoutComponentGroup,id:string,delta:-1|1){checked(group);const from=group.components.findIndex(row=>row.id===id),to=from+delta;if(from<0)throw Error('当前成员已不存在。');if(to<0||to>=group.components.length)return group;const rows=[...group.components];[rows[from],rows[to]]=[rows[to]!,rows[from]!];return {...group,components:rows};}
export interface LayoutGroupChange{readonly id:string;readonly memberId:string;readonly label:string;readonly field:string;readonly task:LayoutGroupScope|'name'|'structure';readonly before:unknown;readonly after:unknown;}
const categories:Readonly<Record<string,LayoutGroupChange['task']>>={viewportRules:'layout',sizing:'layout',name:'name',text:'content',assetId:'content',fit:'content',desktop:'layout',mobile:'layout',appearance:'appearance',appearanceStates:'appearance',imageStates:'appearance',action:'behavior',navigation:'behavior',conditions:'behavior',interaction:'behavior',textBinding:'behavior',meter:'content',motion:'motion',hidden:'display',locked:'display',visibility:'display',layer:'display'};
export const LAYOUT_GROUP_FIELD_LABELS:Readonly<Record<string,string>>={viewportRules:'画幅覆盖',sizing:'内容撑高与尺寸限制',name:'成员名称',text:'文字',assetId:'图片素材',fit:'图片适配',desktop:'桌面位置',mobile:'手机覆盖',appearance:'外观与状态',appearanceStates:'条件外观',imageStates:'条件图片',action:'按钮动作',navigation:'页面去向',conditions:'显示与可用条件',interaction:'变量操作',textBinding:'变量文字',meter:'进度条',motion:'动效',hidden:'隐藏',locked:'位置锁定',visibility:'显示设备',layer:'装饰层'};
const ordered=(value:unknown):unknown=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,ordered((value as Record<string,unknown>)[key])])):value;
export const sameLayoutLibraryValue=(a:unknown,b:unknown)=>JSON.stringify(ordered(a))===JSON.stringify(ordered(b));
const equal=sameLayoutLibraryValue;
/** Compare local identities, not labels: renamed members remain the same member. */
export function layoutGroupChanges(base:WebLayoutComponentGroup,draft:WebLayoutComponentGroup):readonly LayoutGroupChange[]{
 const rows:LayoutGroupChange[]=[];if(!equal(base.containers,draft.containers))rows.push({id:'containers',memberId:'',label:'容器与响应规则',field:'$containers',task:'layout',before:base.containers,after:draft.containers});if(base.name!==draft.name)rows.push({id:'name',memberId:'',label:'组合名称',field:'name',task:'name',before:base.name,after:draft.name});
 if(!equal(base.components.map(row=>row.id),draft.components.map(row=>row.id)))rows.push({id:'members',memberId:'',label:'成员与图层顺序',field:'$members',task:'structure',before:base.components.map(row=>({id:row.id,name:row.name??row.text})),after:draft.components.map(row=>({id:row.id,name:row.name??row.text}))});
 for(const member of draft.components){const before=base.components.find(row=>row.id===member.id);if(!before)continue;for(const field of new Set([...Object.keys(before),...Object.keys(member)])){if(field==='id'||equal(before[field],member[field]))continue;rows.push({id:JSON.stringify([member.id,field]),memberId:member.id,label:(member.name??member.text)+' · '+(LAYOUT_GROUP_FIELD_LABELS[field]??field),field,task:categories[field]??'content',before:before[field],after:member[field]});}}
 return rows;
}
export function restoreLayoutGroupChanges(draft:WebLayoutComponentGroup,base:WebLayoutComponentGroup,ids:readonly string[]):WebLayoutComponentGroup{
 const selected=layoutGroupChanges(base,draft).filter(row=>ids.includes(row.id));let result=structuredClone(draft);
 for(const change of selected){if(change.id==='containers'){const {containers:_containers,...rest}=result;result=base.containers?{...rest,containers:structuredClone(base.containers)}:rest;continue;}if(change.id==='name'){result={...result,name:base.name};continue;}if(change.id==='members'){result={...result,components:base.components.map(row=>structuredClone(result.components.find(current=>current.id===row.id)??row))};continue;}
  result={...result,components:result.components.map(member=>{if(member.id!==change.memberId)return member;const next={...member};if(change.before===undefined)delete next[change.field];else next[change.field]=structuredClone(change.before) as never;return next;})};}
 return pruneWebLayoutContainers(result);
}

export function withLayoutGroupPage(group:WebLayoutComponentGroup,page:WebPageLayout):WebLayoutComponentGroup {const {containers:_containers,...rest}=group;return pruneWebLayoutContainers({...rest,components:page.components,...(page.containers?{containers:page.containers}:{})});}
