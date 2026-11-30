import type {JsonObject} from './types';
import type {WebCustomListItem} from './web-custom-page-lists';
import {evaluateWebLayoutCondition,type WebLayoutVariableValues} from './web-layout-component-conditions';

export interface ContactAvatarFrame extends JsonObject {
 readonly x:number;readonly y:number;readonly zoom:number;readonly fit:'cover'|'contain';
 readonly shape:'inherit'|'circle'|'rounded'|'square';readonly radius:number;readonly chatSize:number;
}
export const defaultContactAvatarFrame=():ContactAvatarFrame=>({x:50,y:50,zoom:100,fit:'cover',shape:'inherit',radius:16,chatSize:30});
export function isContactAvatarFrame(v:unknown):v is ContactAvatarFrame {
 if(!v||typeof v!=='object'||Array.isArray(v))return false;const row=v as Record<string,unknown>;
 return Object.keys(row).sort().join(',')===Object.keys(defaultContactAvatarFrame()).sort().join(',')&&(['x','y','zoom','radius','chatSize'] as const).every((key,i)=>typeof row[key]==='number'&&Number.isInteger(row[key])&&Number(row[key])>=[0,0,100,0,20][i]!&&Number(row[key])<=[100,100,400,64,96][i]!)&&['cover','contain'].includes(String(row.fit))&&['inherit','circle','rounded','square'].includes(String(row.shape));
}
export function contactAvatarFrame(item:WebCustomListItem,values:WebLayoutVariableValues,compact=false):ContactAvatarFrame|undefined {
 const state=item.contact?.identity?.states.find(s=>evaluateWebLayoutCondition(s.when,values)===true);return compact?state?.avatarFrameMobile??state?.avatarFrame??item.avatarFrameMobile??item.avatarFrame:state?.avatarFrame??item.avatarFrame;
}
export const contactAvatarClip=(frame:ContactAvatarFrame|undefined):string|undefined=>frame?.shape==='circle'?'circle(closest-side)':undefined;
export const contactAvatarRadius=(frame:ContactAvatarFrame|undefined):string|undefined=>!frame||frame.shape==='inherit'?undefined:frame.shape==='circle'?'50%':frame.shape==='square'?'0px':`${frame.radius}px`;
/** Equivalent to the responsive CSS image used by the player, also used for direct panning. */
export function contactAvatarGeometry(frame:ContactAvatarFrame,imageWidth:number,imageHeight:number,width:number,height:number) {
 const scale=(frame.fit==='cover'?Math.max(width/imageWidth,height/imageHeight):Math.min(width/imageWidth,height/imageHeight))*frame.zoom/100,w=imageWidth*scale,h=imageHeight*scale;
 return {left:(width-w)*frame.x/100,top:(height-h)*frame.y/100,width:w,height:h};
}
export function panContactAvatar(frame:ContactAvatarFrame,imageWidth:number,imageHeight:number,width:number,height:number,dx:number,dy:number):ContactAvatarFrame {
 const box=contactAvatarGeometry(frame,imageWidth,imageHeight,width,height),clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n)));
 return {...frame,x:Math.abs(width-box.width)<.5?frame.x:clamp((box.left+dx)/(width-box.width)*100),y:Math.abs(height-box.height)<.5?frame.y:clamp((box.top+dy)/(height-box.height)*100)};
}
