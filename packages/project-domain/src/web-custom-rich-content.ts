import {createCustomRichGalleryBlock,isCustomRichGalleryBlock,type CustomRichGalleryBlock} from './web-custom-rich-gallery';
import type {JsonObject} from './types';

export const CUSTOM_RICH_BLOCK_LIMIT=20;
export const CUSTOM_RICH_RUN_LIMIT=80;
export interface CustomRichRun extends JsonObject {readonly text:string;readonly bold:boolean;readonly italic:boolean;readonly underline:boolean;readonly color:string;}
export interface CustomRichTextBlock extends JsonObject {
 readonly id:string;readonly kind:'paragraph'|'heading'|'quote'|'list';readonly runs:readonly CustomRichRun[];
 readonly align:'left'|'center'|'right';readonly fontSize:number;readonly lineHeight:number;readonly gap:number;
}
export interface CustomRichImageBlock extends JsonObject {
 readonly id:string;readonly kind:'image';readonly assetId:string;readonly alt:string;readonly caption:string;
 readonly width:number;readonly height:number;readonly mobileHeight:number|null;readonly fit:'contain'|'cover';readonly radius:number;readonly gap:number;
}
export type CustomRichBlock=CustomRichTextBlock|CustomRichImageBlock|CustomRichGalleryBlock;
export interface CustomRichContent extends JsonObject {readonly version:1;readonly blocks:readonly CustomRichBlock[];}
export const customRichRun=(text=''):CustomRichRun=>({text,bold:false,italic:false,underline:false,color:''});
export function createCustomRichBlock(id:string,kind:CustomRichBlock['kind']='paragraph'):CustomRichBlock {
 if(kind==='gallery')return createCustomRichGalleryBlock(id);
 return kind==='image'?{id,kind,assetId:'',alt:'',caption:'',width:100,height:240,mobileHeight:null,fit:'contain',radius:12,gap:16}:
 {id,kind,runs:[customRichRun('')],align:'left',fontSize:kind==='heading'?24:0,lineHeight:1.7,gap:16};
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:string)=>Object.keys(v).sort().join(',')===names;
const num=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const text=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max;
const color=(v:unknown)=>v===''||typeof v==='string'&&/^#[\da-f]{6}$/iu.test(v);
export const richBlockText=(b:CustomRichTextBlock)=>b.runs.map(r=>r.text).join('');
export const isCustomRichTextBlock=(b:CustomRichBlock):b is CustomRichTextBlock=>b.kind!=='image'&&b.kind!=='gallery';
export const customRichBlockImages=(b:CustomRichBlock):readonly Pick<CustomRichImageBlock,'assetId'|'alt'|'caption'>[]=>b.kind==='gallery'?b.images:b.kind==='image'?[b]:[];
export const customRichBlockSummary=(b:CustomRichBlock)=>isCustomRichTextBlock(b)?richBlockText(b):b.caption||(b.kind==='gallery'?`${b.images.length}张图片`:b.alt);
export const customRichPlainText=(content:CustomRichContent)=>content.blocks.map(b=>b.kind==='gallery'?[b.caption,...b.images.map(p=>p.caption||p.alt)].filter(Boolean).join('\n'):customRichBlockSummary(b)).filter(Boolean).join('\n');
export const customRichImageReferences=(content:CustomRichContent|undefined):readonly string[]=>content?.blocks.flatMap(b=>customRichBlockImages(b).map(p=>p.assetId).filter(Boolean))??[];
export function remapCustomRichImages(content:CustomRichContent,map:(id:string)=>string):CustomRichContent {return {...content,blocks:content.blocks.map(b=>b.kind==='gallery'?{...b,images:b.images.map(p=>({...p,assetId:p.assetId?map(p.assetId):''}))}:b.kind==='image'?{...b,assetId:b.assetId?map(b.assetId):''}:b)};}
export function isCustomRichContent(v:unknown):v is CustomRichContent {
 if(!object(v)||!keys(v,'blocks,version')||v.version!==1||!Array.isArray(v.blocks)||v.blocks.length>CUSTOM_RICH_BLOCK_LIMIT||new Set(v.blocks.map(b=>b?.id)).size!==v.blocks.length)return false;
 let length=0;
 return v.blocks.every(b=>{
  if(!object(b)||typeof b.id!=='string'||!/^block_[A-Za-z0-9_-]{1,36}$/u.test(b.id)||!num(b.gap,0,48))return false;
  if(b.kind==='gallery')return isCustomRichGalleryBlock(b);
  if(b.kind==='image')return keys(b,'alt,assetId,caption,fit,gap,height,id,kind,mobileHeight,radius,width')&&text(b.alt,200)&&text(b.caption,400)&&typeof b.assetId==='string'&&(b.assetId===''||/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(b.assetId))&&num(b.width,25,100)&&num(b.height,80,720)&&(b.mobileHeight===null||num(b.mobileHeight,80,480))&&['contain','cover'].includes(String(b.fit))&&num(b.radius,0,32);
  if(!keys(b,'align,fontSize,gap,id,kind,lineHeight,runs')||!['paragraph','heading','quote','list'].includes(String(b.kind))||!['left','center','right'].includes(String(b.align))||!(b.fontSize===0||num(b.fontSize,12,48))||!num(b.lineHeight,1,2.5)||!Array.isArray(b.runs)||!b.runs.length||b.runs.length>CUSTOM_RICH_RUN_LIMIT)return false;
  const valid=b.runs.every(r=>object(r)&&keys(r,'bold,color,italic,text,underline')&&text(r.text,4000)&&typeof r.bold==='boolean'&&typeof r.italic==='boolean'&&typeof r.underline==='boolean'&&color(r.color));
  if(!valid)return false;const size=(b.runs as CustomRichRun[]).reduce((n,r)=>n+r.text.length,0);length+=size;return size<=4000&&length<=16000;
 });
}
const sameLook=(a:CustomRichRun,b:CustomRichRun)=>a.bold===b.bold&&a.italic===b.italic&&a.underline===b.underline&&a.color===b.color;
export function normalizeCustomRichRuns(runs:readonly CustomRichRun[]):readonly CustomRichRun[] {
 const result:CustomRichRun[]=[];for(const r of runs){if(!r.text)continue;const previous=result.at(-1);if(previous&&sameLook(previous,r))result[result.length-1]={...previous,text:previous.text+r.text};else result.push({...r});}return result.length?result:[{...(runs[0]??customRichRun()),text:''}];
}
const sliceRuns=(runs:readonly CustomRichRun[],start:number,end:number):CustomRichRun[]=>{let at=0;return runs.flatMap(r=>{const from=Math.max(0,start-at),to=Math.min(r.text.length,end-at);at+=r.text.length;return to>from?[{...r,text:r.text.slice(from,to)}]:[];});};
export function formatCustomRichRuns(runs:readonly CustomRichRun[],start:number,end:number,look:Partial<Pick<CustomRichRun,'bold'|'italic'|'underline'|'color'>>):readonly CustomRichRun[] {
 const length=runs.reduce((n,r)=>n+r.text.length,0),from=Math.max(0,Math.min(start,length)),to=Math.max(from,Math.min(end,length));
 if(length===0)return [{...(runs[0]??customRichRun()),...look,text:''}];
 return normalizeCustomRichRuns([...sliceRuns(runs,0,from),...sliceRuns(runs,from,to).map(r=>({...r,...look})),...sliceRuns(runs,to,length)]);
}
/** Preserve styles outside the actual insertion/replacement, including IME text edits. */
export function replaceCustomRichText(runs:readonly CustomRichRun[],value:string):readonly CustomRichRun[] {
 const before=runs.map(r=>r.text).join('');let start=0,end=0;while(start<before.length&&start<value.length&&before[start]===value[start])start++;while(end<before.length-start&&end<value.length-start&&before[before.length-1-end]===value[value.length-1-end])end++;
 const inserted=value.slice(start,value.length-end),look=sliceRuns(runs,start,Math.min(before.length,start+1))[0]??sliceRuns(runs,Math.max(0,start-1),start)[0]??runs[0]??customRichRun();
 return normalizeCustomRichRuns([...sliceRuns(runs,0,start),{...look,text:inserted},...sliceRuns(runs,before.length-end,before.length)]);
}

export function combineCustomRichImages(content:CustomRichContent,ids:readonly string[],id:string):CustomRichContent {
 const images=content.blocks.filter(b=>ids.includes(b.id));if(new Set(ids).size!==ids.length||images.length!==ids.length||images.length<2||images.length>8||images.some(b=>b.kind!=='image')||content.blocks.some(b=>b.id===id))throw Error('请选择2–8张独立配图组成图片组。');
 const photos=images as readonly CustomRichImageBlock[],first=photos[0]!,gallery={...createCustomRichGalleryBlock(id),width:first.width,height:first.height,mobileHeight:first.mobileHeight??Math.min(first.height,280),radius:first.radius,gap:first.gap,images:photos.map((b,i)=>({id:`photo_${i+1}`,assetId:b.assetId,caption:b.caption,alt:b.alt,fit:b.fit,focusX:50,focusY:50}))},at=content.blocks.indexOf(first),next={...content,blocks:content.blocks.flatMap((b,i)=>[...(i===at?[gallery]:[]),...(ids.includes(b.id)?[]:[b])])};if(!isCustomRichContent(next))throw Error('图片组参数无效。');return next;
}
