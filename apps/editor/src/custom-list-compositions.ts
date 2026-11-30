import {remapCustomConversationVariables,remapConversationSet,snapshotContactIdentitySources,type CanonicalProject,CUSTOM_LIST_COMPOSITION_LIMIT,CUSTOM_LIST_COMPOSITION_PAGE_LIMIT,customCompositionComponents,customCompositionVariableUses,isCustomListCompositions,isCustomListComposition,isWebPlayerLayout,WEB_CUSTOM_PAGE_LIMIT,WEB_LAYOUT_COMPONENT_LIMIT,defaultWebPageLayout,nextWebCustomPageId,nextWebLayoutComponentId,type CustomListComposition,type JsonObject,type WebCustomPage,type WebCustomPageList,type WebLayoutBox,type WebLayoutComponent,type WebPlayerLayout} from '@world-studio/project-domain';
import {layoutVariableMappingError,layoutVariableReferences,remapLayoutInteraction,withoutLayoutInteraction,type LayoutVariableMapping} from './layout-interaction-reuse';

/** Follow internal links once; shared details and cycles keep a single page identity. */
export function collectCustomListPages(pages:readonly WebCustomPage[],root:WebCustomPage):readonly WebCustomPage[] {
 const found=new Map<string,WebCustomPage>([[root.id,root]]),queue=[root];
 while(queue.length){const page=queue.shift()!;for(const c of customCompositionComponents([page])){
  if(c.navigation?.kind!=='page'||found.has(c.navigation.pageId))continue;
  const target=pages.find(p=>p.id===c.navigation!.pageId);if(!target)throw Error('关联页面缺失，请先修正详情链接。');
  if(!target.layout.enabled)throw Error(`请先启用关联页面“${target.name}”。`);
  found.set(target.id,target);queue.push(target);if(found.size>CUSTOM_LIST_COMPOSITION_PAGE_LIMIT)throw Error('一份组合最多包含8个相互关联的页面，请先拆分。');
 }}
 return [...found.values()];
}
export function captureCustomListComposition(library:readonly CustomListComposition[],pages:readonly WebCustomPage[],pageId:string,listId:string,variables:readonly JsonObject[],name:string,includePageComponents=true,replaceId?:string,project?:CanonicalProject):readonly CustomListComposition[] {
 const page=pages.find(p=>p.id===pageId),list=page?.lists?.find(l=>l.id===listId);if(!page||!list)throw Error('先选择要保存的列表。');if(!page.layout.enabled)throw Error('请先启用来源页面。');
 const root={...page,layout:{...page.layout,components:includePageComponents?page.layout.components:[]},lists:[list]};
 if(!includePageComponents)delete root.detailBindings;
 const captured=collectCustomListPages(pages,root),uses=customCompositionVariableUses(captured);
 const references=uses.map(use=>{const variable=variables.find(v=>v.id===use.id);if(variable&&variable.type!==use.type)throw Error(`变量“${String(variable.name??use.id)}”类型已改变，请先修正来源。`);return {...use,name:String(variable?.name??use.id).slice(0,200)||use.id};});
 const id=replaceId&&library.some(p=>p.id===replaceId)?replaceId:Array.from({length:CUSTOM_LIST_COMPOSITION_LIMIT+1},(_,i)=>`list_bundle_${i+1}`).find(id=>!library.some(p=>p.id===id))??'';
 const snapshot:CustomListComposition={id,name:name.trim(),rootPageId:page.id,pages:structuredClone(project?snapshotContactIdentitySources(captured,project):captured),variables:references};
 const next=replaceId?library.map(p=>p.id===replaceId?snapshot:p):[...library,snapshot];
 if(!isCustomListCompositions(next)||replaceId&&!library.some(p=>p.id===replaceId))throw Error('模板名称需唯一且不超过60字；最多保存8份组合，参数需有效。');
 return next;
}
export interface CustomListCompositionOptions {readonly targetPageId:'new'|string;readonly name:string;readonly variableMode:'map'|'static';readonly mapping:LayoutVariableMapping;readonly entry:'none'|'reading'|'title'|'menu';readonly arrangement?:'tile'|'keep';}
export interface CustomListCompositionPlan {readonly layout:WebPlayerLayout;readonly rootPageId:string;readonly listId:string;readonly pagesAdded:readonly WebCustomPage[];readonly variableCount:number;}
export function customCompositionPlacementVariables(template:CustomListComposition,insert:boolean){const source=template.pages.find(p=>p.id===template.rootPageId)!;const pages=collectCustomListPages(template.pages,insert?{...source,layout:{...source.layout,components:[]}}:source),uses=customCompositionVariableUses(pages);return template.variables.filter(r=>uses.some(use=>use.id===r.id));}
const uniqueName=(base:string,names:Set<string>)=>{let name=base.trim().slice(0,60)||'资料册',i=2;while(names.has(name))name=base.trim().slice(0,48)+` · 副本${i++}`;names.add(name);return name;};
/** Reuse the first existing list's canvas region; only container boxes change. */
function tileLists(lists:readonly WebCustomPageList[]):readonly WebCustomPageList[] {
 const divide=(box:WebLayoutBox,mobile:boolean):WebLayoutBox[]=>{
  const [vertical,horizontal]=box.anchor.split('-'),left=Math.max(0,Math.min(100-box.width,(horizontal==='center'?(100-box.width)/2:horizontal==='right'?100-box.width:0)+box.x)),top=Math.max(0,Math.min(100-box.height,(vertical==='middle'?(100-box.height)/2:vertical==='bottom'?100-box.height:0)+box.y));
  const columns=mobile&&lists.length<=2?1:2,rows=Math.ceil(lists.length/columns),gap=2,width=Math.floor((box.width-gap*(columns-1))/columns),height=Math.floor((box.height-gap*(rows-1))/rows);
  if(width<12||height<8)throw Error('目标列表区域太小，无法分区排版；请先扩大列表容器，或选择保留原位置。');
  return lists.map((_,i)=>{const x=Math.floor(left+i%columns*(width+gap)),y=Math.floor(top+Math.floor(i/columns)*(height+gap)),right=x>50,bottom=y>50;return {anchor:`${bottom?'bottom':'top'}-${right?'right':'left'}`,x:right?x+width-100:x,y:bottom?y+height-100:y,width,height} as WebLayoutBox;});
 };
 const desktop=divide(lists[0]!.desktop,false),mobile=divide(lists[0]!.mobile??lists[0]!.desktop,true);
 return lists.map((list,i)=>({...list,desktop:desktop[i]!,mobile:mobile[i]!}));
}
export function planCustomListComposition(layout:WebPlayerLayout,template:CustomListComposition,variables:readonly JsonObject[],options:CustomListCompositionOptions):CustomListCompositionPlan {
 if(!isCustomListComposition(template))throw Error('资料组合模板无效。');
 const existing=layout.pages??[],source=template.pages.find(p=>p.id===template.rootPageId)!,target=options.targetPageId==='new'?undefined:existing.find(p=>p.id===options.targetPageId);
 if(options.targetPageId!=='new'&&!target)throw Error('请选择仍存在的目标页面。');
 if(target&&(target.lists?.length??0)>=4)throw Error('目标页面已有4个列表，请先整理。');
 if(!target&&(!options.name.trim()||options.name.trim().length>60))throw Error('请填写不超过60字的采用后首页名称。');
 const root=target?{...source,layout:{...source.layout,components:[]}}:source;
 const pages=collectCustomListPages(template.pages,root),uses=customCompositionVariableUses(pages),references=template.variables.filter(r=>uses.some(use=>use.id===r.id));
 if(options.variableMode==='map'){const error=layoutVariableMappingError(references,variables,options.mapping);if(error)throw Error(error);}
 const allocated=[...existing],ids=new Map<string,string>(),names=new Set(existing.map(p=>p.name));
 for(const page of pages){if(page.id===source.id&&target){ids.set(page.id,target.id);continue;}const id=nextWebCustomPageId(allocated);if(!id)throw Error(`采用后超过${WEB_CUSTOM_PAGE_LIMIT}个自定义页面，请先整理。`);ids.set(page.id,id);allocated.push({...page,id});}
 const component=(c:WebLayoutComponent):WebLayoutComponent=>{
  const next=options.variableMode==='static'?withoutLayoutInteraction(c):remapLayoutInteraction(c,layoutVariableReferences(c),variables,options.mapping);
  return {...next,...(next.navigation?.kind==='page'?{navigation:{kind:'page' as const,pageId:ids.get(next.navigation.pageId)!}}:{})};
 };
 const mapList=(list:WebCustomPageList):WebCustomPageList=>({...structuredClone(list),items:list.items.map(item=>{
  const next={...structuredClone(item),readVariableId:options.variableMode==='static'?'':item.readVariableId?options.mapping[item.readVariableId]!:'',...(item.fieldSources?{fieldSources:options.variableMode==='static'?{}:Object.fromEntries(Object.entries(item.fieldSources).map(([id,source])=>[id,{variableId:source.variableId?options.mapping[source.variableId]!:'',visibleWhen:source.visibleWhen?{...source.visibleWhen,rules:source.visibleWhen.rules.map(rule=>({...rule,variableId:options.mapping[rule.variableId]!}))}:null}]))}:{}),button:component(item.button)};
  if(next.inventory){if(options.variableMode==='static')delete next.inventory;else next.inventory={...next.inventory,quantityVariableId:options.mapping[next.inventory.quantityVariableId]!,actions:next.inventory.actions.map(action=>({...action,when:action.when?{...action.when,rules:action.when.rules.map(rule=>({...rule,variableId:options.mapping[rule.variableId]!}))}:null,effects:action.effects.map(effect=>({...effect,variableId:options.mapping[effect.variableId]!}))}))};}
  if(next.conversation){if(options.variableMode==='static'){delete next.conversation;delete next.conversationSet;}else{next.conversation=remapCustomConversationVariables(next.conversation,id=>options.mapping[id]!);if(next.conversationSet)next.conversationSet=remapConversationSet(next.conversationSet,id=>options.mapping[id]!);}}
  if(next.contact){if(options.variableMode==='static'){const identity=next.contact.identity;if(identity){if(identity.nameSource==='character'&&identity.characterName)next.button={...next.button,text:identity.characterName.slice(0,48)};next.assetId=identity.avatarSource==='none'?'':identity.avatarSource==='character'?identity.avatarAssetId:next.assetId;}delete next.contact;}else next.contact={...next.contact,knownVariableId:options.mapping[next.contact.knownVariableId]!,affinityVariableId:options.mapping[next.contact.affinityVariableId]!,...(next.contact.identity?{identity:{...next.contact.identity,states:next.contact.identity.states.map(state=>({...state,when:{...state.when,rules:state.when.rules.map(rule=>({...rule,variableId:options.mapping[rule.variableId]!}))}}))}}:{}),actions:next.contact.actions.map(action=>({...action,when:action.when?{...action.when,rules:action.when.rules.map(rule=>({...rule,variableId:options.mapping[rule.variableId]!}))}:null,effects:action.effects.map(effect=>({...effect,variableId:options.mapping[effect.variableId]!}))}))};}return next;
 })});
 let rootListId=source.lists![0]!.id;
 if(target){const used=new Set([...(target.lists??[]).map(l=>l.id),...target.layout.components.map(c=>c.id)]);rootListId=Array.from({length:30},(_,i)=>`layout_list_${i+1}`).find(id=>!used.has(id))!;}
 const mapped=pages.filter(p=>!target||p.id!==source.id).map(page=>({...structuredClone(page),id:ids.get(page.id)!,name:uniqueName(page.id===source.id?options.name:page.name,names),layout:{...structuredClone(page.layout),components:page.layout.components.map(component)},...(page.lists?{lists:page.lists.map(mapList)}:{})}));
 const rootPageId=ids.get(source.id)!,list=target?{...mapList(source.lists![0]!),id:rootListId,name:uniqueName(source.lists![0]!.name,new Set(target.lists?.map(l=>l.name)??[]))}:undefined;
 const joined=target?[...(target.lists??[]),list!]:[];
 const inserted=target&&(target.lists?.length??0)>0&&options.arrangement!=='keep'?tileLists(joined):joined;
 let result:WebPlayerLayout={...layout,pages:[...existing.map(p=>p===target?{...p,lists:inserted}:p),...mapped]};
 if(options.entry!=='none'){
  const surface=options.entry,page=result[surface]??defaultWebPageLayout(surface),id=nextWebLayoutComponentId(page.components);if(!id)throw Error(`入口页面已有${WEB_LAYOUT_COMPONENT_LIMIT}个组件，请选择不添加入口，或先整理组件。`);
  const rootName=(target??mapped.find(p=>p.id===rootPageId))!.name;
  const entry:WebLayoutComponent={id,kind:'button',text:rootName.slice(0,48),name:rootName.slice(0,56)+'入口',assetId:'',action:surface==='title'?'preferences':surface==='reading'?'menu':'resume',fit:'contain',desktop:{anchor:'bottom-right',x:0,y:-Math.min(3,page.components.filter(c=>c.navigation?.kind==='page').length)*14,width:24,height:12},mobile:null,navigation:{kind:'page',pageId:rootPageId}};
  result={...result,[surface]:{...page,enabled:true,components:[...page.components,entry]}};
 }
 if(!isWebPlayerLayout(result))throw Error('采用结果的布局、变量引用或链接无效，请调整映射和目标。');
 return {layout:result,rootPageId,listId:rootListId,pagesAdded:mapped,variableCount:options.variableMode==='map'?references.length:0};
}
