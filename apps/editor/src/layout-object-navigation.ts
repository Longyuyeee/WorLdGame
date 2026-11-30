import {isWebNativeObjectId,WEB_NATIVE_PART_LABELS,webLayoutContainerAncestors,webLayoutRegionNames,type WebNativeObjectDescriptor,type WebNativePart,type WebPageLayout,type WebLayoutSurface} from '@world-studio/project-domain';
import {componentLabel} from './layout-component-authoring';

export type LayoutObjectKind='region'|'component'|'native'|'part';
export interface LayoutObjectEntry {id:string;label:string;kind:LayoutObjectKind;type:string;parentId?:string;siblingOrder?:number;path:readonly string[];hidden:boolean;locked:boolean;missing:boolean;search:string;}
const componentKinds={text:'文字',image:'图片／图标',button:'功能按钮',meter:'数值进度条'} as const;
const nativeSelection=(id:string)=>'native_object:'+id;
export function nativeNavigationAncestors(objects:readonly WebNativeObjectDescriptor[],id:string):readonly WebNativeObjectDescriptor[]{
 const map=new Map(objects.map(row=>[row.id,row])),seen=new Set([id]),result:WebNativeObjectDescriptor[]=[];let parent=map.get(id)?.parentId;
 while(parent&&!seen.has(parent)&&result.length<32){seen.add(parent);const row=map.get(parent);if(!row)break;result.unshift(row);parent=row.parentId;}return result;
}
export function layoutObjectEntries(page:WebPageLayout,surface:WebLayoutSurface,objects:readonly WebNativeObjectDescriptor[],liveIds:ReadonlySet<string>,native:boolean,custom=false):readonly LayoutObjectEntry[]{
 const names=webLayoutRegionNames(surface),rows:LayoutObjectEntry[]=[];
 const add=(row:Omit<LayoutObjectEntry,'search'>,extra='')=>rows.push({...row,search:[row.label,row.type,...row.path,extra].join(' ').toLocaleLowerCase()});
 if(!custom)for(const id of ['primary','secondary'] as const)add({id,label:names[id],kind:'region',type:'系统区域',path:[],hidden:false,locked:false,missing:false});
 for(const row of page.components){
  const ancestors=webLayoutContainerAncestors(page,row.id),parent=ancestors.at(-1);
  add({
   id:row.id,label:componentLabel(row),kind:'component',type:componentKinds[row.kind],
   path:ancestors.map(container=>container.name),
   ...(parent?{parentId:parent.id,siblingOrder:parent.members.findIndex(member=>member.id===row.id)}:{}),
   hidden:!!row.hidden,locked:!!row.locked,missing:false
  },row.text);
 }
 if(native){
  const seen=new Set<string>();for(const row of objects){if(seen.has(row.id)||!isWebNativeObjectId(row.id))continue;seen.add(row.id);const ancestors=nativeNavigationAncestors(objects,row.id),parent=ancestors.at(-1);add({id:nativeSelection(row.id),label:row.label,kind:'native',type:WEB_NATIVE_PART_LABELS[row.part],...(parent?{parentId:nativeSelection(parent.id)}:{}),path:ancestors.map(row=>row.label),hidden:!!row.hidden,locked:false,missing:!liveIds.has(row.id)},row.nativeText??'');}
  for(const [id,label] of Object.entries(WEB_NATIVE_PART_LABELS))add({id:'native_'+id,label,kind:'part',type:'统一部件默认',path:[],hidden:false,locked:false,missing:false});
 }return rows;
}
export function layoutObjectNeighbors(entries:readonly LayoutObjectEntry[],objects:readonly WebNativeObjectDescriptor[],id:string):readonly LayoutObjectEntry[]{
 const current=entries.find(row=>row.id===id);if(!current)return [];
 if(current.kind==='component'){
  const siblings=entries.filter(row=>row.kind==='component'&&row.parentId===current.parentId);
  return siblings.sort((a,b)=>(a.siblingOrder??0)-(b.siblingOrder??0));
 }
 if(current.kind!=='native')return entries.filter(row=>row.kind===current.kind);
 const raw=id.slice(14),object=objects.find(row=>row.id===raw);if(!object)return [];
 // Nodes without a known actual container must not become siblings merely because they are roots.
 const siblings=object.orderGroup?objects.filter(row=>row.orderGroup===object.orderGroup):object.parentId?objects.filter(row=>row.parentId===object.parentId):[object];
 return siblings.flatMap(row=>{const entry=entries.find(entry=>entry.id===nativeSelection(row.id));return entry?[entry]:[];});
}
export function nativeNavigationSelection(objects:readonly WebNativeObjectDescriptor[],id:string,scope:'siblings'|'family'):readonly string[]{
 const object=objects.find(row=>row.id===id);if(!object)return [];
 let rows:readonly WebNativeObjectDescriptor[];
 if(scope==='siblings')rows=object.orderGroup?objects.filter(row=>row.orderGroup===object.orderGroup):object.parentId?objects.filter(row=>row.parentId===object.parentId):[object];
 else{
  const root=objects.some(row=>row.parentId===id)?id:object.parentId&&objects.some(row=>row.id===object.parentId)?object.parentId:id,selected=new Set<string>(),pending=[root];
  while(pending.length&&selected.size<256){const current=pending.shift()!;if(selected.has(current))continue;selected.add(current);for(const row of objects)if(row.parentId===current&&!selected.has(row.id))pending.push(row.id);}
  rows=objects.filter(row=>selected.has(row.id));
 }return [...new Set(rows.filter(row=>isWebNativeObjectId(row.id)).map(row=>row.id))].slice(0,256);
}
export function layoutObjectPart(id:string):WebNativePart|undefined {return id.startsWith('native_')&&Object.hasOwn(WEB_NATIVE_PART_LABELS,id.slice(7))?id.slice(7) as WebNativePart:undefined;}
