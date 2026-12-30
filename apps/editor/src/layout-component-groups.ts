import {copyLayoutSizing} from './layout-sizing-editing';
import {captureWebLayoutContainers,webLayoutContainerOwner,isWebLayoutContainers,isWebLayoutBox,type WebLayoutContainer} from '@world-studio/project-domain';
import {isWebLayoutComponent,isWebLayoutComponentGroup,isWebLayoutComponentGroups,readWebPlayerAppearance,WEB_LAYOUT_COMPONENT_LIMIT,WEB_LAYOUT_GROUP_LIMIT,webLayoutActions,type CanonicalProject,type WebLayoutComponent,type WebLayoutComponentGroup,type WebLayoutSurface,type WebPageLayout} from '@world-studio/project-domain';
import {layoutVariableReferences} from './layout-interaction-reuse';

const clone=<T,>(value:T):T=>structuredClone(value),same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const title=(row:WebLayoutComponent)=>row.name??row.text;
export const LAYOUT_GROUP_SCOPES={layout:'布局与响应规则',appearance:'外观与状态',content:'文字与素材',behavior:'动作与变量',motion:'动效',display:'显示与锁定'} as const;
export type LayoutGroupScope=keyof typeof LAYOUT_GROUP_SCOPES;
export interface LayoutGroupPlan{insertIds?:readonly string[];mode:'insert'|'replace';enabled:readonly string[];mapping:Readonly<Record<string,string>>;scopes:readonly LayoutGroupScope[];memberScopes:Readonly<Record<string,readonly LayoutGroupScope[]>>;actions:Readonly<Record<string,string>>;navigation:Readonly<Record<string,string>>;device:'desktop'|'mobile'|'both';dx:number;dy:number;replaceMissing:boolean;allowMissingVariables:boolean;}
export const emptyLayoutGroupPlan=(group:WebLayoutComponentGroup,page:WebPageLayout):LayoutGroupPlan=>({mode:'insert',enabled:group.components.map(row=>row.id),mapping:suggestLayoutGroupMapping(group,page),scopes:['appearance','motion'],memberScopes:{},actions:{},navigation:{},device:'both',dx:0,dy:0,replaceMissing:false,allowMissingVariables:false});
export function layoutGroupName(name:string):string{const value=name.trim();if(!value||value.length>60)throw Error('组合名称需要1—60个字。');return value;}
export function nextLayoutGroupId(library:readonly WebLayoutComponentGroup[]):string{let n=1;while(library.some(row=>row.id==='component_group_'+n))n++;return 'component_group_'+n;}
export function layoutGroupCopyName(name:string,library:readonly WebLayoutComponentGroup[]):string{let n=1,value=name;while(library.some(row=>row.name.trim().toLocaleLowerCase()===value.trim().toLocaleLowerCase())){const suffix=n===1?' · 副本':` · 副本 ${n}`;value=name.slice(0,60-suffix.length)+suffix;n++;}return value;}
export function captureLayoutComponentGroup(page:WebPageLayout,surface:WebLayoutSurface,ids:readonly string[],id:string,name:string,boundActionIds:readonly string[]=[]):WebLayoutComponentGroup{
 const unique=[...new Set(ids)];if(!unique.length||unique.some(id=>!page.components.some(row=>row.id===id)))throw Error('请选择当前页至少一个有效组件。');
 if(unique.some(id=>boundActionIds.includes(id)))throw Error('所选组件含详情动作绑定，请在详情工作台复用，或仅选择普通页面组件。');
 const containers=captureWebLayoutContainers(page,unique),selected={components:page.components.filter(row=>unique.includes(row.id)),...(containers.length?{containers}:{})};
 const group={id,name:layoutGroupName(name),surface,components:clone(selected.components),...(selected.containers?{containers:clone(selected.containers)}:{})};
 if(!isWebLayoutComponentGroup(group))throw Error('请先修正所选组件的内容、布局与参数。');return group;
}
export function saveLayoutComponentGroup(library:readonly WebLayoutComponentGroup[],group:WebLayoutComponentGroup):readonly WebLayoutComponentGroup[]{
 if(!isWebLayoutComponentGroup(group))throw Error('组合内容无效。');const rows=library.some(row=>row.id===group.id)?library.map(row=>row.id===group.id?clone(group):row):[...library,clone(group)];
 if(rows.length>WEB_LAYOUT_GROUP_LIMIT)throw Error('工程最多保存24个自由组件组合，请更新或移除旧组合。');if(!isWebLayoutComponentGroups(rows))throw Error('已有同名组合，请换名或明确更新所选组合。');return rows;
}
export function suggestLayoutGroupMapping(group:WebLayoutComponentGroup,page:WebPageLayout):Readonly<Record<string,string>>{
 return Object.fromEntries(group.components.map(source=>{const matches=page.components.filter(target=>source.kind===target.kind&&title(source)===title(target)),unique=group.components.filter(row=>row.kind===source.kind&&title(row)===title(source)).length===1;return [source.id,unique&&matches.length===1?matches[0]!.id:''];}));
}
const fields={appearance:['appearance','appearanceStates','imageStates'],content:['text','assetId','fit'],behavior:['action','navigation','conditions','interaction','textBinding'],motion:['motion'],display:['hidden','locked','visibility','layer']} as const;
const meterFields={appearance:['fill','track','borderColor','borderWidth','radius','direction'],content:['min','max','label','digits','prefix','suffix'],behavior:['variableId'],motion:['transitionMs']} as const;
function copyFields(target:WebLayoutComponent,source:WebLayoutComponent,keys:readonly string[],replaceMissing:boolean):WebLayoutComponent{
 const next={...target} as unknown as Record<string,unknown>;for(const key of keys){if(Object.hasOwn(source,key))next[key]=clone(source[key]);else if(replaceMissing)delete next[key];}return next as unknown as WebLayoutComponent;
}
function movedBox(box:WebLayoutComponent['desktop'],dx:number,dy:number){const next={...box,x:box.x+dx,y:box.y+dy};if(next.x< -50||next.x>50||next.y< -50||next.y>50)throw Error('整体偏移超出位置范围（-50～50%），请减小偏移；组合不会被分别挤压。');return next;}
function geometry(target:WebLayoutComponent,source:WebLayoutComponent,plan:LayoutGroupPlan):WebLayoutComponent{
 const next={...target};
 if(plan.device==='both'){
  if(source.viewportRules)next.viewportRules=clone(source.viewportRules);
  else if(plan.replaceMissing)delete next.viewportRules;
 }
 const sizing=copyLayoutSizing(target.sizing,source.sizing,plan.device,plan.replaceMissing);if(sizing)next.sizing=sizing;else delete next.sizing;if(plan.device!=='mobile')next.desktop=movedBox(source.desktop,plan.dx,plan.dy);
 if(plan.device!=='desktop')next.mobile=source.mobile===null&&(plan.device==='both'||plan.dx===0&&plan.dy===0)?null:movedBox(source.mobile??source.desktop,plan.dx,plan.dy);
 return next;
}
function behavior(source:WebLayoutComponent,surface:WebLayoutSurface,project:CanonicalProject,plan:LayoutGroupPlan):WebLayoutComponent{
 if(source.kind!=='button')return {...source,action:webLayoutActions(surface)[0]!};
 const action=plan.actions[source.id]??source.action;if(!webLayoutActions(surface).includes(action as WebLayoutComponent['action']))throw Error(`请为“${title(source)}”选择本页支持的按钮动作。`);
 const next={...source,action:action as WebLayoutComponent['action']},navigation=plan.navigation[source.id]??'source';
 if(navigation==='none')delete next.navigation;else if(navigation==='back')next.navigation={kind:'back'};else if(navigation.startsWith('page:'))next.navigation={kind:'page',pageId:navigation.slice(5)};else if(navigation!=='source')throw Error('请选择有效页面去向。');
 if(next.navigation?.kind==='page'&&!readWebPlayerAppearance(project)?.skin?.layout?.pages?.some(page=>page.id===(next.navigation as {pageId:string}).pageId))throw Error(`“${title(source)}”的来源页面已不存在，请选择新的去向或沿用按钮动作。`);
 return next;
}
export interface LayoutGroupResult{page:WebPageLayout;ids:readonly string[];changes:readonly {id:string;label:string;fields:readonly string[]}[];skipped:readonly string[];missingVariables:readonly string[];}
export function applyLayoutComponentGroup(base:WebPageLayout,surface:WebLayoutSurface,group:WebLayoutComponentGroup,plan:LayoutGroupPlan,project:CanonicalProject,boundActionIds:readonly string[]=[],reservedIds:readonly string[]=[]):LayoutGroupResult{
 if(!isWebLayoutComponentGroup(group))throw Error('所选组合无效。');if(!Number.isInteger(plan.dx)||!Number.isInteger(plan.dy)||Math.abs(plan.dx)>100||Math.abs(plan.dy)>100)throw Error('整体偏移需要填写-100～100的整数。');
 const rows=group.components.filter(row=>plan.enabled.includes(row.id));if(!rows.length)return {page:base,ids:[],changes:[],skipped:[],missingVariables:[]};
 const inserting=(id:string)=>plan.mode==='insert'||!!plan.insertIds?.includes(id);
 const insertCount=rows.filter(row=>inserting(row.id)).length;
 if(base.components.length+insertCount>WEB_LAYOUT_COMPONENT_LIMIT)throw Error(`本页已有${base.components.length}个组件，本次加入${insertCount}个将超过${WEB_LAYOUT_COMPONENT_LIMIT}个；请缩小组合范围或改为替换已有组件。`);
 let page=base;const containerMapping=new Map<string,string>();const ids:string[]=[],changes:{id:string;label:string;fields:string[]}[]=[],skipped:string[]=[],missing=new Set<string>(),used=new Set<string>();
 for(const source of rows){
  const scopes=plan.memberScopes[source.id]??plan.scopes;if(plan.mode==='replace'&&!scopes.length){skipped.push(`${title(source)}：保留全部类别`);continue;}
  let next:WebLayoutComponent,old:WebLayoutComponent|undefined;
  if(inserting(source.id)){
   const incoming=behavior(clone(source),surface,project,plan),usedIds=new Set([...page.components.map(row=>row.id),...reservedIds]);let index=1;while(usedIds.has('layout_'+index))index++;const id='layout_'+index;
   containerMapping.set(source.id,id);next={...incoming,id};if(plan.dx||plan.dy)next=geometry(next,incoming,plan);page={...page,enabled:true,components:[...page.components,next]};
  }else{
   const id=plan.mapping[source.id],target=base.components.find(row=>row.id===id);if(!target||target.kind!==source.kind)throw Error(`请为“${title(source)}”选择同类目标，或取消取用此成员。`);
   if(used.has(target.id))throw Error('同一个目标组件不能同时对应两个组合成员。');used.add(target.id);old=target;next=target;
   if(scopes.includes('behavior')&&boundActionIds.includes(target.id))throw Error(`“${title(target)}”由详情动作绑定控制，请保留它的动作与变量类别。`);
   const incoming=scopes.includes('behavior')?behavior(clone(source),surface,project,plan):source;
   for(const scope of scopes){
    if(scope==='layout'){if(!target.locked)containerMapping.set(source.id,target.id);if(target.locked){skipped.push(`${title(target)}：位置已锁定，保留双端位置`);continue;}next=geometry(next,incoming,plan);continue;}
    next=copyFields(next,incoming,fields[scope],plan.replaceMissing);if(scope==='behavior'&&plan.navigation[source.id]==='none'){const {navigation:_navigation,...rest}=next;next=rest;}
    if(next.meter&&incoming.meter&&scope!=='display'){const meter={...next.meter};for(const key of meterFields[scope])Object.assign(meter,{[key]:incoming.meter[key]});next={...next,meter};}
   }
   page={...page,components:page.components.map(row=>row.id===next.id?next:row)};
  }
  if(!isWebLayoutComponent(next,surface))throw Error(`“${title(source)}”的取用结果不受本页支持。`);
  for(const reference of layoutVariableReferences(next,project.variables.variables))if(!project.variables.variables.some(row=>row.id===reference.id&&row.type===reference.type))missing.add(reference.name);
  const changed=Object.keys(next).filter(key=>key!=='id'&&!same(old?.[key],next[key]));if(old)for(const key of Object.keys(old))if(!Object.hasOwn(next,key))changed.push(key);
  ids.push(next.id);if(changed.length)changes.push({id:next.id,label:title(next),fields:changed});
 }
 if(containerMapping.size){
  if(plan.mode==='replace'&&[...containerMapping.values()].some(id=>webLayoutContainerOwner(base,id,false)))throw Error('所选位置目标已有容器，请在容器工作台调整，或保留布局类别只取其他设置。');
  const incoming:WebLayoutContainer[]=[],existing=page.containers??[],names=new Set(existing.map(c=>c.name.toLocaleLowerCase())),keys=new Set(existing.map(c=>c.id)),selectedContainers=captureWebLayoutContainers({components:group.components,containers:group.containers??[]},[...containerMapping.keys()]),containerIds=new Map<string,string>();
  for(const source of selectedContainers){let n=1;while(keys.has('container_'+n))n++;keys.add('container_'+n);containerIds.set(source.id,'container_'+n);}
  for(const source of selectedContainers){const members=source.members.filter(m=>containerMapping.has(m.id)||containerIds.has(m.id)).map(m=>({...m,id:containerMapping.get(m.id)??containerIds.get(m.id)!})),id=containerIds.get(source.id)!;
   let name=source.name,suffix=1;while(names.has(name.toLocaleLowerCase())){const extra=' · '+(++suffix);name=source.name.slice(0,60-extra.length)+extra;}names.add(name.toLocaleLowerCase());
   const shifted=(s:WebLayoutContainer['desktop'])=>({...s,box:movedBox(s.box,plan.dx,plan.dy)}),desktop=plan.device==='mobile'?{...source.desktop,active:false}:shifted(source.desktop),mobile=plan.device==='desktop'?{...(source.mobile??source.desktop),active:false}:plan.device==='mobile'?shifted(source.mobile??source.desktop):source.mobile?shifted(source.mobile):null;
   const incomingContainer={...clone(source),id,name,members,desktop,mobile};
   if(plan.mode==='replace'&&plan.device!=='both')delete incomingContainer.viewportRules;
   incoming.push(incomingContainer);
  }
  if(incoming.length){const containers=[...existing,...incoming];if(!isWebLayoutContainers(containers,page.components,isWebLayoutBox))throw Error('本次容器关系无效或超过16个容器，请减少范围。');page={...page,containers};for(const target of new Set(incoming.flatMap(c=>c.members.map(m=>m.id)).filter(id=>page.components.some(c=>c.id===id)))){const change=changes.find(row=>row.id===target);if(change){if(!change.fields.includes('容器布局'))change.fields.push('容器布局');}else{const row=page.components.find(c=>c.id===target)!;changes.push({id:target,label:title(row),fields:['容器布局']});}}}
 }
 if(missing.size&&!plan.allowMissingVariables)throw Error(`存在缺失或类型不匹配的变量：${[...missing].join('、')}。请先修复变量，或明确允许保留回退配置。`);
 return {page:changes.length?page:base,ids,changes,skipped,missingVariables:[...missing]};
}
