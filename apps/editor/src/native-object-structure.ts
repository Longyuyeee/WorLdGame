import {isWebNativeObjectId,type WebNativeObjectDescriptor,type WebNativePartLayout,type WebNativeRegionSurface,type WebPlayerScreens} from '@world-studio/project-domain';

export function nativeOrderSiblings(objects:readonly WebNativeObjectDescriptor[],id:string):readonly WebNativeObjectDescriptor[]{
 const group=objects.find(row=>row.id===id)?.orderGroup;
 return group?objects.filter(row=>row.orderGroup===group&&isWebNativeObjectId(row.id)):[];
}
export function writeNativeObjectLayout(screens:WebPlayerScreens,surface:WebNativeRegionSurface,object:WebNativeObjectDescriptor,device:'desktop'|'mobile',change:Partial<Record<keyof WebNativePartLayout,number|string|undefined>>):WebPlayerScreens{
 const key=device==='mobile'?'mobileLayout':'layout',objects={...screens.objects},page={...objects[surface]},row={...page[object.id]},layout={...row[key]};
 for(const [field,value] of Object.entries(change)){if(value===undefined)delete layout[field];else layout[field]=value;}
 if(Object.keys(layout).length)row[key]=layout;else delete row[key];
 if(row.layout||row.mobileLayout||row.common||row.mobile||row.content||row.mobileContent)page[object.id]={...row,part:object.part,label:object.label};else delete page[object.id];
 if(Object.keys(page).length)objects[surface]=page;else delete objects[surface];const {objects:_old,...rest}=screens;return Object.keys(objects).length?{...rest,objects}:rest;
}
/** A move assigns ranks to actual direct siblings in one transaction, including hidden children. */
export function moveNativeObject(screens:WebPlayerScreens,surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],id:string,device:'desktop'|'mobile',delta:-1|1):WebPlayerScreens{
 const siblings=[...nativeOrderSiblings(objects,id)],index=siblings.findIndex(row=>row.id===id),target=index+delta;
 if(index<0||target<0||target>=siblings.length||siblings.length>256)return screens;
 [siblings[index],siblings[target]]=[siblings[target]!,siblings[index]!];
 return siblings.reduce((next,row,order)=>writeNativeObjectLayout(next,surface,row,device,{order}),screens);
}
export function resetNativeObjectOrder(screens:WebPlayerScreens,surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],id:string,device:'desktop'|'mobile'):WebPlayerScreens{
 return nativeOrderSiblings(objects,id).reduce((next,row)=>writeNativeObjectLayout(next,surface,row,device,{order:undefined}),screens);
}
