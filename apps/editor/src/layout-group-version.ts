import {
 isWebLayoutComponentGroup,webLayoutContainerAncestors,WEB_LAYOUT_MOTION_PHASE_LABELS,type WebLayoutComponent,type WebLayoutComponentGroup,
 type WebLayoutContainer,type WebLayoutContainerMember,type WebPageLayout,
} from '@world-studio/project-domain';
import {LAYOUT_GROUP_FIELD_LABELS,sameLayoutLibraryValue} from './layout-group-editing';

type Category='layout'|'appearance'|'content'|'motion';
type Mapping=Readonly<Record<string,string>>;
type RecordValue=Readonly<Record<string,unknown>>;
type Field={path:readonly string[];label:string;category:Category};
export type LayoutVersionField=Field&{id:string;before:unknown;after:unknown};
type VersionRow={id:string;label:string;source:string;targetId:string;fields:readonly LayoutVersionField[]};
type ContainerPair={target:WebLayoutContainer;a:WebLayoutContainer;b:WebLayoutContainer};
type MemberPair={target:WebLayoutComponent;a:WebLayoutComponent;b:WebLayoutComponent;
 slot?:{pair:ContainerPair;a:WebLayoutContainerMember;b:WebLayoutContainerMember;target:WebLayoutContainerMember}};

export const layoutVersionName=(row:WebLayoutComponent)=>row.name??row.text;
const record=(value:unknown):RecordValue|undefined=>value&&typeof value==='object'&&!Array.isArray(value)?value as RecordValue:undefined;
const valueAt=(row:RecordValue,path:readonly string[]):unknown=>path.reduce<unknown>((value,key)=>record(value)?.[key],row);
const stateNames:Readonly<Record<string,string>>={normal:'普通',hover:'悬停',pressed:'按下',selected:'选中',disabled:'禁用'};
const styleNames:Readonly<Record<string,string>>={color:'文字颜色',background:'背景颜色',borderColor:'边框颜色',fontSize:'字号',
 fontWeight:'字重',align:'对齐',radius:'圆角',padding:'内边距',borderWidth:'边框宽度',opacity:'不透明度',font:'字体',
 imageAssetId:'图片',imageFit:'图片适配',frame:'九宫格'};
const boxNames={anchor:'锚点',x:'横向偏移',y:'纵向偏移',width:'宽度',height:'高度'};
const slotNames={width:'宽度',height:'高度',align:'对齐'};
const containerNames:Readonly<Record<string,string>>={active:'启用排版',box:'位置与尺寸',direction:'排列方向',paddingTop:'上内边距',
 paddingRight:'右内边距',paddingBottom:'下内边距',paddingLeft:'左内边距',gap:'成员间距',rowGap:'行间距',align:'对齐',
 justify:'分布',columns:'列数',autoColumns:'自动列数',minColumnWidth:'最小列宽',wrap:'自动换行',heightMode:'高度方式',
 overflow:'溢出方式',overflowAxes:'横纵滚动',background:'背景颜色',radius:'圆角',limits:'尺寸限制',widthMode:'宽度方式',grow:'剩余空间'};
const componentKeys=['desktop','mobile','sizing','viewportRules','appearance','appearanceStates','imageStates','text','textBinding','assetId','fit','motion'] as const;
const meterNames={min:'最小值',max:'最大值',direction:'填充方向',fill:'填充颜色',track:'轨道颜色',borderColor:'边框颜色',
 borderWidth:'边框宽度',radius:'圆角',label:'数值标签',digits:'小数位',prefix:'前缀',suffix:'后缀',transitionMs:'变化时长'};

function assignField(row:RecordValue,path:readonly string[],value:unknown):RecordValue{
 const [key,...rest]=path;
 if(!key)return row;
 const next={...row};
 if(rest.length){
  const child=assignField(record(next[key])??{},rest,value);
  if(Object.keys(child).length)next[key]=child;
  else delete next[key];
 }else if(value===undefined)delete next[key];
 else next[key]=structuredClone(value);
 return next;
}

function leafFields(prefix:string,label:string,category:Category,names:Readonly<Record<string,string>>):Field[]{
 return Object.entries(names).map(([key,name])=>({path:[prefix,key],label:label+' · '+name,category}));
}

function mobileFields(a:unknown,b:unknown,label:string,names:Readonly<Record<string,string>>):Field[]{
 return record(a)&&record(b)?leafFields('mobile',label,'layout',names):[{path:['mobile'],label,category:'layout'}];
}

function componentFields(a:WebLayoutComponent,b:WebLayoutComponent):Field[]{
 const appearance=Object.entries(stateNames).flatMap(([state,label])=>
  Object.entries(styleNames).map(([key,name]):Field=>({path:['appearance',state,key],label:label+' · '+name,category:'appearance'})));
 return [
  ...leafFields('desktop','桌面','layout',boxNames),...mobileFields(a.mobile,b.mobile,'手机布局',boxNames),
  ...(['sizing','viewportRules'] as const).map((key):Field=>({path:[key],label:LAYOUT_GROUP_FIELD_LABELS[key]!,category:'layout'})),
  ...appearance,
  ...(['appearanceStates','imageStates'] as const).map((key):Field=>({path:[key],label:LAYOUT_GROUP_FIELD_LABELS[key]!,category:'appearance'})),
  ...(['text','assetId','fit','textBinding'] as const).map((key):Field=>({path:[key],label:LAYOUT_GROUP_FIELD_LABELS[key]!,category:'content'})),
  ...leafFields('motion','动效','motion',WEB_LAYOUT_MOTION_PHASE_LABELS),
  ...(a.kind==='meter'?Object.entries(meterNames).map(([key,label]):Field=>({path:['meter',key],label:'进度条 · '+label,
   category:key==='transitionMs'?'motion':['min','max','label','digits','prefix','suffix'].includes(key)?'content':'appearance'})):[]),
 ];
}

function differences(id:string,a:RecordValue,b:RecordValue,fields:readonly Field[]):readonly LayoutVersionField[]{
 return fields.flatMap(field=>{
  const before=valueAt(a,field.path),after=valueAt(b,field.path);
  return sameLayoutLibraryValue(before,after)?[]:[{...field,id:JSON.stringify([id,...field.path]),before,after}];
 });
}

export function suggestLayoutVersionMapping(targets:readonly WebLayoutComponent[],group:WebLayoutComponentGroup):Mapping{
 return Object.fromEntries(targets.flatMap(target=>{
  const matches=group.components.filter(row=>row.kind===target.kind&&layoutVersionName(row)===layoutVersionName(target));
  return matches.length===1&&targets.filter(row=>row.kind===target.kind&&layoutVersionName(row)===layoutVersionName(target)).length===1
   ?[[target.id,matches[0]!.id]]:[];
 }));
}

function pairsFor(page:WebPageLayout,targets:readonly WebLayoutComponent[],a:WebLayoutComponentGroup,b:WebLayoutComponentGroup,mapA:Mapping,mapB:Mapping){
 for(const mapping of [mapA,mapB]){
  const used=targets.flatMap(target=>mapping[target.id]?[mapping[target.id]]:[]);
  if(new Set(used).size!==used.length)throw Error('每一版的同一成员只能对应一个页面组件。');
 }
 const raw=targets.flatMap(target=>{
  const first=a.components.find(row=>row.id===mapA[target.id]&&row.kind===target.kind);
  const second=b.components.find(row=>row.id===mapB[target.id]&&row.kind===target.kind);
  return first&&second?[{target,a:first,b:second}]:[];
 });
 const proposed=new Map<string,ContainerPair>();
 for(const row of raw){
  const targetPath=webLayoutContainerAncestors(page,row.target.id);
  const aPath=webLayoutContainerAncestors(a,row.a.id),bPath=webLayoutContainerAncestors(b,row.b.id);
  if(targetPath.length!==aPath.length||targetPath.length!==bPath.length)continue;
  targetPath.forEach((target,index)=>{
   const first=aPath[index]!,second=bPath[index]!;
   proposed.set(JSON.stringify([target.id,first.id,second.id]),{target,a:first,b:second});
  });
 }
 const possible=[...proposed.values()];
 const containers=possible.filter(pair=>possible.filter(other=>
  other.target.id===pair.target.id||other.a.id===pair.a.id||other.b.id===pair.b.id).length===1);
 const members:MemberPair[]=raw.map(row=>{
  for(const pair of containers){
   const a=pair.a.members.find(slot=>slot.id===row.a.id),b=pair.b.members.find(slot=>slot.id===row.b.id);
   const target=pair.target.members.find(slot=>slot.id===row.target.id);
   if(a&&b&&target)return {...row,slot:{pair,a,b,target}};
  }
  return row;
 });
 return {members,containers};
}

export function compareLayoutGroupVersions(page:WebPageLayout,targets:readonly WebLayoutComponent[],a:WebLayoutComponentGroup,b:WebLayoutComponentGroup,mapA:Mapping,mapB:Mapping){
 const {members,containers}=pairsFor(page,targets,a,b,mapA,mapB);
 const componentRows=members.map(pair=>({id:pair.a.id,label:layoutVersionName(pair.a),source:layoutVersionName(pair.b),
  targetId:pair.target.id,fields:differences(pair.a.id,pair.a,pair.b,componentFields(pair.a,pair.b))}));
 const slotRows=members.flatMap(({slot,a,b,target})=>{
  if(!slot)return [];
  const id=slot.pair.a.id+'/'+a.id;
  const fields=[...Object.entries(slotNames).map(([path,label]):Field=>({path:[path],label:'共用 · '+label,category:'layout'})),
   ...mobileFields(slot.a.mobile,slot.b.mobile,'手机成员尺寸',slotNames)];
  return [{id,label:layoutVersionName(a)+' · 容器内尺寸',source:layoutVersionName(b),targetId:target.id,
   fields:differences(id,slot.a,slot.b,fields)}];
 });
 const containerRows=containers.map(pair=>({id:pair.a.id,label:pair.a.name+' · 容器',source:pair.b.name,
  targetId:members.find(row=>webLayoutContainerAncestors(page,row.target.id).includes(pair.target))?.target.id??'',
  fields:differences(pair.a.id,pair.a,pair.b,[
   ...leafFields('desktop','桌面','layout',containerNames),...mobileFields(pair.a.mobile,pair.b.mobile,'手机容器',containerNames),
   {path:['viewportRules'],label:'容器画幅覆盖',category:'layout'},
  ])}));
 const rows:readonly VersionRow[]=[...componentRows,...slotRows,...containerRows].filter(row=>row.fields.length);
 function pageFor(group:WebLayoutComponentGroup,side:'a'|'b'):WebPageLayout{
  const components=page.components.map(target=>{
   const pair=members.find(row=>row.target.id===target.id);
   const source=pair&&group.components.find(row=>row.id===pair[side].id);
   if(!source)return target;
   let result:RecordValue=target;
   for(const key of componentKeys)result=assignField(result,[key],source[key]);
   if(source.meter)for(const key of Object.keys(meterNames))result=assignField(result,['meter',key],source.meter[key]);
   return result as WebLayoutComponent;
  });
  const nextContainers=page.containers?.map(target=>{
   const pair=containers.find(row=>row.target.id===target.id);
   const source=pair&&group.containers?.find(row=>row.id===pair[side].id);
   if(!source)return target;
   const {viewportRules:_rules,...base}=target;
   return {...base,desktop:source.desktop,mobile:source.mobile,...(source.viewportRules?{viewportRules:source.viewportRules}:{}),
    members:target.members.map(member=>{
     const selected=members.find(row=>row.slot?.pair===pair&&row.target.id===member.id);
     const incoming=selected&&source.members.find(row=>row.id===selected[side].id);
     return incoming?{...incoming,id:member.id}:member;
    })};
  });
  return {...page,enabled:true,components,...(nextContainers?{containers:nextContainers}:{})};
 }
 return {rows,targets:members.map(row=>row.target),before:pageFor(a,'a'),source:pageFor(b,'b'),
  merge(ids:readonly string[]){
   const chosen=new Set(ids);
   const apply=(value:RecordValue,row:VersionRow|undefined)=>row?.fields.reduce((next,field)=>
    chosen.has(field.id)?assignField(next,field.path,field.after):next,value)??value;
   const merged={...a,components:a.components.map(row=>apply(row,componentRows.find(entry=>entry.id===row.id))),
    ...(a.containers?{containers:a.containers.map(row=>({...apply(row,containerRows.find(entry=>entry.id===row.id)),
     members:row.members.map(member=>apply(member,slotRows.find(entry=>entry.id===row.id+'/'+member.id)))}))}:{})};
   if(!isWebLayoutComponentGroup(merged))throw Error('这些字段合在一起后参数无效。请检查尺寸、画幅规则或配套字段。');
   return {group:merged,page:pageFor(merged,'a')};
  },
 };
}
