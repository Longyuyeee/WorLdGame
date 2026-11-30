import {defaultWebLayoutContainerSettings,isWebLayoutContainers,isWebLayoutBox,pruneWebLayoutContainers,webLayoutContainerOwner,webLayoutContainerAncestors,webLayoutContainerDescendants,type WebLayoutContainer,type WebLayoutContainerMember,type WebPageLayout} from '@world-studio/project-domain';
export function checkedContainerPage(page:WebPageLayout){if(page.containers&&!isWebLayoutContainers(page.containers,page.components,isWebLayoutBox))throw Error('容器名称或参数无效，或所属层级冲突；每个成员只能有一个父容器，不能循环且最多6层。');return page;}
export function createLayoutContainer(page:WebPageLayout,ids:readonly string[],reserved:ReadonlySet<string>=new Set(),allowEmpty=false):{page:WebPageLayout;id:string}{
 if((page.containers?.length??0)>=16)throw Error('每页最多16个容器。');if((!ids.length&&!allowEmpty)||new Set(ids).size!==ids.length||ids.some(id=>!page.components.some(c=>c.id===id)&&!page.containers?.some(c=>c.id===id)))throw Error('请选择当前页有效成员。');
 if(ids.some(id=>webLayoutContainerOwner(page,id,false)))throw Error('成员已有所属容器，请使用所属操作移动或包进外层容器。');if(ids.some(id=>page.components.find(c=>c.id===id)?.locked))throw Error('新建容器前请先解锁所选成员。');
 let n=1;while(reserved.has('container_'+n)||page.containers?.some(c=>c.id==='container_'+n))n++;const id='container_'+n;let name='内容容器',suffix=1;while(page.containers?.some(c=>c.name.toLocaleLowerCase()===name.toLocaleLowerCase()))name='内容容器 '+(++suffix);
 const container:WebLayoutContainer={id,name,enabled:true,members:ids.map(id=>({id,width:null,height:null,align:'inherit'})),desktop:defaultWebLayoutContainerSettings(),mobile:null};return {page:checkedContainerPage({...page,containers:[...page.containers??[],container]}),id};
}
export function setContainerMembers(page:WebPageLayout,id:string,ids:readonly string[]):WebPageLayout {
 const container=page.containers?.find(c=>c.id===id);if(!container)throw Error('容器已不存在。');
 if(ids.some(member=>webLayoutContainerOwner(page,member,false)?.id!==id&&webLayoutContainerOwner(page,member,false)))throw Error('成员已有其他所属容器，请用所属操作移入。');
 const members=ids.map(id=>container.members.find(m=>m.id===id)??{id,width:null,height:null,align:'inherit'} satisfies WebLayoutContainerMember);return checkedContainerPage({...page,containers:page.containers!.map(c=>c.id===id?{...c,members}:c)});
}
/** Reparent atomically; container-to-container moves retain slot overrides, root uses authored fallback boxes. */
export function moveContainerItem(page:WebPageLayout,id:string,parentId:string|null):WebPageLayout {
 const child=page.containers?.find(c=>c.id===id),owner=webLayoutContainerOwner(page,id,false);
 if(!child&&!page.components.some(c=>c.id===id))throw Error('当前成员已不存在。');if(parentId&&!page.containers?.some(c=>c.id===parentId))throw Error('目标容器已不存在。');
 if(child&&parentId&&(parentId===id||webLayoutContainerDescendants(page,id).includes(parentId)))throw Error('不能把容器放入自身或其子容器。');if((owner?.id??null)===parentId)return page;
 const member=structuredClone(owner?.members.find(m=>m.id===id)??{id,width:null,height:null,align:'inherit'} satisfies WebLayoutContainerMember);
 return checkedContainerPage({...page,containers:page.containers?.map(c=>({...c,members:c.id===owner?.id?c.members.filter(m=>m.id!==id):c.id===parentId?[...c.members,member]:c.members}))??[]});
}
export function wrapLayoutContainer(page:WebPageLayout,id:string,reserved:ReadonlySet<string>=new Set()){
 const child=page.containers?.find(c=>c.id===id);if(!child)throw Error('当前容器已不存在。');const owner=webLayoutContainerOwner(page,id,false),made=createLayoutContainer(page,[],reserved,true),outer=made.page.containers!.find(c=>c.id===made.id)!;
 let name=(child.name+' · 外层').slice(0,60),n=1;while(page.containers?.some(c=>c.name.toLocaleLowerCase()===name.toLocaleLowerCase())){const suffix=' · 外层 '+(++n);name=child.name.slice(0,60-suffix.length)+suffix;}
 const containers=made.page.containers!.map(c=>c.id===made.id?{...outer,name,members:[{id,width:null,height:null,align:'inherit' as const}],desktop:{...outer.desktop,box:structuredClone(child.desktop.box)},mobile:child.mobile?{...outer.desktop,box:structuredClone(child.mobile.box)}:null}:c.id===owner?.id?{...c,members:c.members.map(m=>m.id===id?{...m,id:made.id}:m)}:c);
 return {id:made.id,page:checkedContainerPage({...page,containers})};
}
/** Dissolve one level. Its parent receives direct members; at page root, child frames remain roots. */
export function removeLayoutContainer(page:WebPageLayout,id:string):WebPageLayout {
 const current=page.containers?.find(c=>c.id===id);if(!current)return page;const owner=webLayoutContainerOwner(page,id,false),containers=page.containers!.filter(c=>c.id!==id).map(c=>c.id===owner?.id?{...c,members:c.members.flatMap(m=>m.id===id?current.members:[m])}:c),{containers:_containers,...rest}=page;
 return checkedContainerPage(containers.length?{...rest,containers}:rest);
}
export function containerTreeRows(page:Pick<WebPageLayout,'containers'>){return (page.containers??[]).map(c=>({container:c,ancestors:webLayoutContainerAncestors(page,c.id)})).sort((a,b)=>[...a.ancestors.map(c=>c.id),a.container.id].join('/').localeCompare([...b.ancestors.map(c=>c.id),b.container.id].join('/')));}
export function componentContainerNote(page:WebPageLayout,id:string){return webLayoutContainerOwner(page,id,false);}
export function pruneContainerPage(page:WebPageLayout){return pruneWebLayoutContainers(page);}
