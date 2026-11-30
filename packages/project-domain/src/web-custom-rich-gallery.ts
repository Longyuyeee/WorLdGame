import type {JsonObject} from './types';

export const CUSTOM_RICH_GALLERY_LIMIT=8;
export interface CustomRichGalleryImage extends JsonObject {
 readonly id:string;readonly assetId:string;readonly alt:string;readonly caption:string;
 readonly fit:'contain'|'cover';readonly focusX:number;readonly focusY:number;
}
export interface CustomRichGalleryBlock extends JsonObject {
 readonly id:string;readonly kind:'gallery';readonly images:readonly CustomRichGalleryImage[];readonly caption:string;
 readonly layout:'grid'|'strip';readonly mobileLayout:'grid'|'strip';readonly columns:number;readonly mobileColumns:number;
 readonly width:number;readonly height:number;readonly mobileHeight:number;readonly radius:number;readonly imageGap:number;readonly gap:number;
 readonly zoom:boolean;readonly loop:boolean;readonly showCaptions:boolean;
}
export const createCustomRichGalleryImage=(id:string):CustomRichGalleryImage=>({id,assetId:'',alt:'',caption:'',fit:'cover',focusX:50,focusY:50});
export const createCustomRichGalleryBlock=(id:string):CustomRichGalleryBlock=>({id,kind:'gallery',images:[createCustomRichGalleryImage('photo_1')],caption:'',layout:'grid',mobileLayout:'grid',columns:2,mobileColumns:1,width:100,height:220,mobileHeight:180,radius:12,imageGap:12,gap:16,zoom:true,loop:false,showCaptions:true});
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const number=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const exact=(v:Record<string,unknown>,names:string)=>Object.keys(v).sort().join(',')===names;
export function isCustomRichGalleryBlock(v:unknown):v is CustomRichGalleryBlock {
 return object(v)&&exact(v,'caption,columns,gap,height,id,imageGap,images,kind,layout,loop,mobileColumns,mobileHeight,mobileLayout,radius,showCaptions,width,zoom')&&typeof v.id==='string'&&/^block_[A-Za-z0-9_-]{1,36}$/u.test(v.id)&&v.kind==='gallery'&&typeof v.caption==='string'&&v.caption.length<=400&&['grid','strip'].includes(String(v.layout))&&['grid','strip'].includes(String(v.mobileLayout))&&number(v.columns,1,4)&&Number.isInteger(v.columns)&&number(v.mobileColumns,1,2)&&Number.isInteger(v.mobileColumns)&&number(v.width,25,100)&&number(v.height,80,720)&&number(v.mobileHeight,80,480)&&number(v.radius,0,32)&&number(v.imageGap,0,32)&&number(v.gap,0,48)&&typeof v.zoom==='boolean'&&typeof v.loop==='boolean'&&typeof v.showCaptions==='boolean'&&Array.isArray(v.images)&&v.images.length>=1&&v.images.length<=CUSTOM_RICH_GALLERY_LIMIT&&v.images.every(p=>object(p)&&exact(p,'alt,assetId,caption,fit,focusX,focusY,id')&&typeof p.id==='string'&&/^photo_[A-Za-z0-9_-]{1,36}$/u.test(p.id)&&typeof p.assetId==='string'&&(p.assetId===''||/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(p.assetId))&&typeof p.alt==='string'&&p.alt.length<=200&&typeof p.caption==='string'&&p.caption.length<=400&&['contain','cover'].includes(String(p.fit))&&number(p.focusX,0,100)&&number(p.focusY,0,100))&&new Set(v.images.map(p=>p.id)).size===v.images.length;
}
export function updateCustomRichGalleryImage(block:CustomRichGalleryBlock,image:CustomRichGalleryImage):CustomRichGalleryBlock {
 const next={...block,images:block.images.map(p=>p.id===image.id?image:p)};if(!isCustomRichGalleryBlock(next))throw Error('请检查图片说明、裁切和图片组参数。');return next;
}
