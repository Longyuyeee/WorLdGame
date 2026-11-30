import {isWebLayoutContainers,type WebLayoutContainer} from './web-layout-containers';
import type {JsonObject} from './types';
import {isWebLayoutBox,isWebLayoutComponent,WEB_LAYOUT_COMPONENT_LIMIT,WEB_LAYOUT_SURFACE_LABELS,type WebLayoutComponent,type WebLayoutSurface} from './web-player-layout';

export const WEB_LAYOUT_GROUP_LIMIT=24;
/** An authored component selection. Placed copies have independent identities. */
export interface WebLayoutComponentGroup extends JsonObject{readonly id:string;readonly name:string;readonly surface:WebLayoutSurface;readonly components:readonly WebLayoutComponent[];readonly containers?:readonly WebLayoutContainer[];}
export function isWebLayoutComponentGroup(value:unknown):value is WebLayoutComponentGroup{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const row=value as Record<string,unknown>;
 return Object.keys(row).sort().join(',')===(Object.hasOwn(row,'containers')?'components,containers,id,name,surface':'components,id,name,surface')&&typeof row.id==='string'&&/^component_group_[A-Za-z0-9_-]{1,48}$/u.test(row.id)&&typeof row.name==='string'&&!!row.name.trim()&&row.name.length<=60&&typeof row.surface==='string'&&Object.hasOwn(WEB_LAYOUT_SURFACE_LABELS,row.surface)&&Array.isArray(row.components)&&row.components.length>0&&row.components.length<=WEB_LAYOUT_COMPONENT_LIMIT&&new Set(row.components.map(component=>component?.id)).size===row.components.length&&row.components.every(component=>isWebLayoutComponent(component,row.surface as WebLayoutSurface))&&(!Object.hasOwn(row,'containers')||isWebLayoutContainers(row.containers,row.components as WebLayoutComponent[],isWebLayoutBox));
}
export function isWebLayoutComponentGroups(value:unknown):value is readonly WebLayoutComponentGroup[]{return Array.isArray(value)&&value.length<=WEB_LAYOUT_GROUP_LIMIT&&value.every(isWebLayoutComponentGroup)&&new Set(value.map(row=>row.id)).size===value.length&&new Set(value.map(row=>row.name.trim().toLocaleLowerCase())).size===value.length;}
