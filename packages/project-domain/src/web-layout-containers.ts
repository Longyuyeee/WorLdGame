import {isWebLayoutViewportRules,type WebLayoutViewportRule} from './web-layout-viewport-rules';
import {defaultWebLayoutSizeLimits,isWebLayoutSizeLimits,validWebLayoutWidthRules,type WebLayoutWidthRules,type WebLayoutSizeLimits} from './web-layout-sizing';
import type {JsonObject} from './types';
import type {WebLayoutBox,WebLayoutComponent,WebPageLayout} from './web-player-layout';

export interface WebLayoutContainerSettings extends JsonObject,WebLayoutWidthRules {
 readonly overflowAxes?:WebLayoutOverflowAxes;
 readonly limits?:WebLayoutSizeLimits;
 readonly active:boolean;readonly box:WebLayoutBox;readonly direction:'column'|'row'|'grid';
 readonly paddingTop:number;readonly paddingRight:number;readonly paddingBottom:number;readonly paddingLeft:number;
 readonly gap:number;readonly rowGap:number;readonly align:'start'|'center'|'end'|'stretch';readonly justify:'start'|'center'|'end'|'between';
 readonly columns:number;readonly autoColumns:boolean;readonly minColumnWidth:number;readonly wrap:boolean;
 readonly heightMode:'fixed'|'fit';readonly overflow:'scroll'|'clip'|'visible';readonly background:string;readonly radius:number;
}
export interface WebLayoutOverflowAxes extends JsonObject {readonly x:'scroll'|'clip';readonly y:'scroll'|'clip';}
export function webLayoutContainerOverflow(settings:Pick<WebLayoutContainerSettings,'overflow'|'overflowAxes'>):{x:'scroll'|'clip'|'visible';y:'scroll'|'clip'|'visible'}{return settings.overflowAxes??{x:settings.overflow,y:settings.overflow};}
export interface WebLayoutContainerMemberSize extends JsonObject {readonly width:number|null;readonly height:number|null;readonly align:'inherit'|'start'|'center'|'end'|'stretch';}
export interface WebLayoutContainerMember extends WebLayoutContainerMemberSize {readonly id:string;readonly mobile?:WebLayoutContainerMemberSize;}
export interface WebLayoutContainer extends JsonObject { readonly viewportRules?: readonly WebLayoutViewportRule[];readonly id:string;readonly name:string;readonly enabled:boolean;readonly members:readonly WebLayoutContainerMember[];readonly desktop:WebLayoutContainerSettings;readonly mobile:WebLayoutContainerSettings|null;}
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,s:string)=>Object.keys(v).sort().join(',')===s.split(',').sort().join(',');
const int=(v:unknown,a:number,b:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=a&&v<=b;
const one=(v:unknown,a:readonly string[])=>typeof v==='string'&&a.includes(v);
export function isWebLayoutContainerSettings(v:unknown,box:(v:unknown)=>boolean):v is WebLayoutContainerSettings {
 return obj(v)&&exact(v,'active,box,direction,paddingTop,paddingRight,paddingBottom,paddingLeft,gap,rowGap,align,justify,columns,autoColumns,minColumnWidth,wrap,heightMode,overflow,background,radius'+(Object.hasOwn(v,'limits')?',limits':'')+(Object.hasOwn(v,'widthMode')?',widthMode':'')+(Object.hasOwn(v,'grow')?',grow':'')+(Object.hasOwn(v,'overflowAxes')?',overflowAxes':''))&&(!Object.hasOwn(v,'overflowAxes')||obj(v.overflowAxes)&&exact(v.overflowAxes,'x,y')&&one(v.overflowAxes.x,['scroll','clip'])&&one(v.overflowAxes.y,['scroll','clip']))&&validWebLayoutWidthRules(v)&&(!Object.hasOwn(v,'limits')||isWebLayoutSizeLimits(v.limits))&&typeof v.active==='boolean'&&box(v.box)&&one(v.direction,['column','row','grid'])&&['paddingTop','paddingRight','paddingBottom','paddingLeft'].every(k=>int(v[k],0,96))&&int(v.gap,0,120)&&int(v.rowGap,0,120)&&one(v.align,['start','center','end','stretch'])&&one(v.justify,['start','center','end','between'])&&int(v.columns,1,6)&&typeof v.autoColumns==='boolean'&&int(v.minColumnWidth,48,600)&&typeof v.wrap==='boolean'&&one(v.heightMode,['fixed','fit'])&&one(v.overflow,['scroll','clip','visible'])&&typeof v.background==='string'&&(v.background==='transparent'||/^#[a-f0-9]{6}$/iu.test(v.background))&&int(v.radius,0,64);
}
export const WEB_LAYOUT_CONTAINER_DEPTH=6;
/** Member IDs reference either components or containers. One structural parent, no cycles. */
export function isWebLayoutContainers(v:unknown,components:readonly Pick<WebLayoutComponent,'id'>[],box:(v:unknown)=>boolean):v is readonly WebLayoutContainer[]{
 if(!Array.isArray(v)||v.length>16)return false;const used=new Set<string>(),ids=new Set(components.map(c=>c.id)),containerIds=new Set(v.map(c=>c?.id));
 if(containerIds.size!==v.length||new Set(v.map(c=>typeof c?.name==='string'?c.name.trim().toLocaleLowerCase():'')).size!==v.length)return false;
 if(!v.every(c=>{
  if(!obj(c)||!exact(c,'id,name,enabled,members,desktop,mobile'+(Object.hasOwn(c,'viewportRules')?',viewportRules':''))||typeof c.id!=='string'||!/^container_[A-Za-z0-9_-]{1,48}$/u.test(c.id)||typeof c.name!=='string'||!c.name.trim()||c.name.length>60||typeof c.enabled!=='boolean'||!isWebLayoutContainerSettings(c.desktop,box)||c.mobile!==null&&!isWebLayoutContainerSettings(c.mobile,box)||!Array.isArray(c.members)||c.members.length>40)return false;
  const desktopLimits=c.desktop.limits??defaultWebLayoutSizeLimits();
  if(Object.hasOwn(c,'viewportRules')&&!isWebLayoutViewportRules(c.viewportRules,'container',[desktopLimits,c.mobile?c.mobile.limits??defaultWebLayoutSizeLimits():desktopLimits]))return false;
  const size=(m:Record<string,unknown>)=>(m.width===null||int(m.width,24,2000))&&(m.height===null||int(m.height,24,2000))&&one(m.align,['inherit','start','center','end','stretch']);
  return c.members.every(m=>{if(!obj(m)||!exact(m,'id,width,height,align'+(Object.hasOwn(m,'mobile')?',mobile':''))||typeof m.id!=='string'||(!ids.has(m.id)&&!containerIds.has(m.id))||used.has(m.id)||!size(m)||Object.hasOwn(m,'mobile')&&(!obj(m.mobile)||!exact(m.mobile,'width,height,align')||!size(m.mobile)))return false;used.add(m.id);return true;});
 }))return false;
 const walk=(id:string,path:readonly string[]):boolean=>{if(path.includes(id)||path.length>=WEB_LAYOUT_CONTAINER_DEPTH)return false;const node=v.find(c=>c.id===id);return node.members.every((m:{id:string})=>!containerIds.has(m.id)||walk(m.id,[...path,id]));};
 return v.every(c=>walk(c.id,[]));
}
export const defaultWebLayoutContainerSettings=():WebLayoutContainerSettings=>({active:true,box:{anchor:'top-center',x:0,y:0,width:90,height:80},direction:'column',paddingTop:16,paddingRight:16,paddingBottom:16,paddingLeft:16,gap:12,rowGap:12,align:'stretch',justify:'start',columns:3,autoColumns:true,minColumnWidth:160,wrap:true,heightMode:'fit',overflow:'scroll',background:'transparent',radius:0});
export const webLayoutContainerOwner=(page:Pick<WebPageLayout,'containers'>,id:string,enabledOnly=true,device?:'desktop'|'mobile')=>page.containers?.find(c=>(!enabledOnly||c.enabled&&(!device||(device==='mobile'?c.mobile??c.desktop:c.desktop).active))&&c.members.some(m=>m.id===id));
/** Structural edits prune stale branches while deliberately empty frames remain editable. */
export function pruneWebLayoutContainers<T extends {readonly components:readonly Pick<WebLayoutComponent,'id'>[];readonly containers?:readonly WebLayoutContainer[]}>(page:T):T {
 if(!page.containers)return page;const ids=new Set(page.components.map(c=>c.id)),kept=new Map<string,WebLayoutContainer>();
 const keep=(id:string,path:readonly string[]):boolean=>{if(kept.has(id))return true;if(path.includes(id))return false;const c=page.containers!.find(c=>c.id===id);if(!c)return false;const members=c.members.filter(m=>ids.has(m.id)||keep(m.id,[...path,id]));if(!members.length&&c.members.length)return false;kept.set(id,{...c,members});return true;};
 for(const c of page.containers)keep(c.id,[]);const containers=page.containers.filter(c=>kept.has(c.id)).map(c=>kept.get(c.id)!);
 if(!containers.length){const {containers:_containers,...rest}=page;return rest as T;}return {...page,containers};
}
export function webLayoutContainerAncestors(page:Pick<WebPageLayout,'containers'>,id:string):readonly WebLayoutContainer[]{const path:WebLayoutContainer[]=[],seen=new Set([id]);let parent=webLayoutContainerOwner(page,id,false);while(parent&&!seen.has(parent.id)){seen.add(parent.id);path.unshift(parent);parent=webLayoutContainerOwner(page,parent.id,false);}return path;}
export function webLayoutContainerDescendants(page:Pick<WebPageLayout,'containers'>,id:string):readonly string[]{const result=new Set<string>();const walk=(id:string)=>{for(const m of page.containers?.find(c=>c.id===id)?.members??[])if(page.containers?.some(c=>c.id===m.id)&&!result.has(m.id)){result.add(m.id);walk(m.id);}};walk(id);return [...result];}
/** Keep selected leaves, their ancestors and deliberately empty frames in those selected trees. */
export function captureWebLayoutContainers(page:{readonly components:readonly Pick<WebLayoutComponent,'id'>[];readonly containers?:readonly WebLayoutContainer[]},ids:readonly string[]):readonly WebLayoutContainer[]{
 const pruned=pruneWebLayoutContainers({...page,components:page.components.filter(c=>ids.includes(c.id))}),containers=pruned.containers??[],selected=new Set(ids),included=new Set<string>();
 const hasLeaf=(id:string,path=new Set<string>()):boolean=>{if(path.has(id))return false;const next=new Set([...path,id]);return containers.find(c=>c.id===id)?.members.some(m=>selected.has(m.id)||hasLeaf(m.id,next))??false;};
 for(const c of containers)if(hasLeaf(c.id)){included.add(c.id);for(const child of webLayoutContainerDescendants({containers},c.id))included.add(child);}return containers.filter(c=>included.has(c.id));
}

export function webLayoutContainerLeafIds(page:{readonly components:readonly Pick<WebLayoutComponent,'id'>[];readonly containers?:readonly WebLayoutContainer[]},id:string):readonly string[]{const result:string[]=[],seen=new Set<string>();const walk=(id:string)=>{if(seen.has(id))return;seen.add(id);const c=page.containers?.find(c=>c.id===id);if(c)for(const m of c.members)walk(m.id);else if(page.components.some(c=>c.id===id))result.push(id);};walk(id);return result;}
