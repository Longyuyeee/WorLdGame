import type {JsonObject} from './types';
import {isCustomRichContent,isCustomRichTextBlock,customRichBlockImages,remapCustomRichImages,type CustomRichBlock,type CustomRichContent} from './web-custom-rich-content';

export const CUSTOM_RICH_FRAGMENT_LIMIT=24;
export const CUSTOM_RICH_FRAGMENT_MAX_BYTES=256*1024;
export interface CustomRichFragment extends JsonObject {readonly id:string;readonly name:string;readonly content:CustomRichContent;}
export const CUSTOM_RICH_FRAGMENT_MODES={insert:'插入内容',replace:'替换选中块',appearance:'仅块外观'} as const;
export type CustomRichFragmentMode=keyof typeof CUSTOM_RICH_FRAGMENT_MODES;
export type CustomRichFragmentPosition='before'|'after'|'start'|'end';
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function isCustomRichFragments(v:unknown):v is readonly CustomRichFragment[] {
 return Array.isArray(v)&&v.length<=CUSTOM_RICH_FRAGMENT_LIMIT&&v.every(p=>object(p)&&Object.keys(p).sort().join(',')==='content,id,name'&&typeof p.id==='string'&&/^rich_fragment_[A-Za-z0-9_-]{1,36}$/u.test(p.id)&&typeof p.name==='string'&&!!p.name.trim()&&p.name.length<=60&&isCustomRichContent(p.content)&&!!p.content.blocks.length)&&new Set(v.map(p=>p.id)).size===v.length&&new Set(v.map(p=>p.name.trim().toLocaleLowerCase())).size===v.length;
}
function selected(content:CustomRichContent,ids:readonly string[]):readonly CustomRichBlock[] {
 if(!isCustomRichContent(content)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!content.blocks.some(b=>b.id===id)))throw Error('请选择有效的内容块。');
 return content.blocks.filter(b=>ids.includes(b.id));
}
export function captureCustomRichFragment(library:readonly CustomRichFragment[],name:string,content:CustomRichContent,ids:readonly string[]):readonly CustomRichFragment[] {
 const blocks=selected(content,ids).map((b,i)=>({...structuredClone(b),id:`block_${i+1}`}));let n=1;while(library.some(p=>p.id===`rich_fragment_${n}`))n++;
 const result=[...library,{id:`rich_fragment_${n}`,name:name.trim(),content:{version:1 as const,blocks}}];
 if(!isCustomRichFragments(result))throw Error('片段名称需唯一且不超过60字；工程最多保存24份图文片段。');return result;
}
export function importCustomRichFragment(library:readonly CustomRichFragment[],fragment:CustomRichFragment):readonly CustomRichFragment[] {
 if(!isCustomRichFragments([fragment]))throw Error('图文片段无效。');let name=fragment.name,n=2;while(library.some(p=>p.name.trim().toLocaleLowerCase()===name.toLocaleLowerCase()))name=`${fragment.name.slice(0,48)} · 导入${n++}`;
 return captureCustomRichFragment(library,name,fragment.content,fragment.content.blocks.map(b=>b.id));
}
export function renameCustomRichFragment(library:readonly CustomRichFragment[],id:string,name:string):readonly CustomRichFragment[] {
 const result=library.map(p=>p.id===id?{...p,name:name.trim()}:p);if(!isCustomRichFragments(result))throw Error('片段名称需唯一且不超过60字。');return result;
}
export interface CustomRichFragmentOptions {
 readonly sourceIds:readonly string[];readonly targetIds:readonly string[];readonly mode:CustomRichFragmentMode;
 readonly position:CustomRichFragmentPosition;readonly anchorId:string;
 /** Every nonempty source image must be mapped, including deliberate blank placeholders. */
 readonly imageMapping:Readonly<Record<string,string>>;readonly imageIds:readonly string[];
}
export interface CustomRichFragmentPlan {readonly content:CustomRichContent;readonly added:readonly string[];readonly affected:readonly string[];readonly changed:boolean;}
export function planCustomRichFragment(target:CustomRichContent,fragment:CustomRichFragment,options:CustomRichFragmentOptions):CustomRichFragmentPlan {
 if(!isCustomRichContent(target)||!isCustomRichFragments([fragment])||!Object.hasOwn(CUSTOM_RICH_FRAGMENT_MODES,options.mode))throw Error('请选择有效的图文片段和采用方式。');
 const source=selected(fragment.content,options.sourceIds),added:string[]=[],affected:string[]=[];let blocks:readonly CustomRichBlock[];
 if(options.mode==='appearance'){
  const dest=selected(target,options.targetIds);if(dest.length!==source.length)throw Error('仅块外观需要选择相同数量的目标块，按正文顺序对应。');
  const copies=new Map<string,CustomRichBlock>();source.forEach((from,i)=>{const to=dest[i]!;if(isCustomRichTextBlock(from)!==isCustomRichTextBlock(to)||!isCustomRichTextBlock(from)&&from.kind!==to.kind)throw Error('配图对应配图、图片组对应图片组、文字对应文字；请调整选块顺序。');
   copies.set(to.id,from.kind==='gallery'&&to.kind==='gallery'?{...to,layout:from.layout,mobileLayout:from.mobileLayout,columns:from.columns,mobileColumns:from.mobileColumns,width:from.width,height:from.height,mobileHeight:from.mobileHeight,radius:from.radius,imageGap:from.imageGap,gap:from.gap,zoom:from.zoom,loop:from.loop,showCaptions:from.showCaptions}:from.kind==='image'&&to.kind==='image'?{...to,width:from.width,height:from.height,mobileHeight:from.mobileHeight,fit:from.fit,radius:from.radius,gap:from.gap}:isCustomRichTextBlock(from)&&isCustomRichTextBlock(to)?{...to,align:from.align,fontSize:from.fontSize,lineHeight:from.lineHeight,gap:from.gap}:to);affected.push(to.id);
  });blocks=target.blocks.map(b=>copies.get(b.id)??b);
 }else{
  const used=new Set(target.blocks.map(b=>b.id));let serial=1;
  const copies=source.map(b=>{while(used.has(`block_${serial}`))serial++;const id=`block_${serial++}`;used.add(id);added.push(id);for(const image of customRichBlockImages(b)){if(!image.assetId)continue;if(!Object.hasOwn(options.imageMapping,image.assetId))throw Error('请为来源配图选择目标素材或明确使用占位。');const assetId=options.imageMapping[image.assetId]!;if(assetId&&!options.imageIds.includes(assetId))throw Error('对应的配图不在目标工程可用图片中，请重新选择。');}return {...structuredClone(remapCustomRichImages({version:1,blocks:[b]},ref=>options.imageMapping[ref]!).blocks[0]!),id};
  });
  if(options.mode==='replace'){
   const dest=selected(target,options.targetIds),at=target.blocks.findIndex(b=>b.id===dest[0]!.id);affected.push(...dest.map(b=>b.id));blocks=target.blocks.flatMap((b,i)=>[...(i===at?copies:[]),...(options.targetIds.includes(b.id)?[]:[b])]);
  }else{
   if(!['before','after','start','end'].includes(options.position))throw Error('请选择插入位置。');const anchor=target.blocks.findIndex(b=>b.id===options.anchorId);if((options.position==='before'||options.position==='after')&&anchor<0)throw Error('先选择作为插入参照的内容块。');
   const at=options.position==='start'?0:options.position==='end'?target.blocks.length:anchor+(options.position==='after'?1:0);blocks=[...target.blocks.slice(0,at),...copies,...target.blocks.slice(at)];
  }
 }
 const content={version:1 as const,blocks};if(!isCustomRichContent(content))throw Error('采用后超出正文上限：最多20块、每块4000字、全文16000字；请减少选块。');return {content,added,affected,changed:JSON.stringify(content)!==JSON.stringify(target)};
}
export function exportCustomRichFragment(fragment:CustomRichFragment):string {
 if(!isCustomRichFragments([fragment]))throw Error('请选择有效的图文片段。');const text=JSON.stringify({format:'world-rich-fragment',schemaVersion:1,fragment},null,2);if(new TextEncoder().encode(text).length>CUSTOM_RICH_FRAGMENT_MAX_BYTES)throw Error('图文片段文件最多256 KB，请减少选块。');return text;
}
export function readCustomRichFragment(text:string):CustomRichFragment {
 if(new TextEncoder().encode(text).length>CUSTOM_RICH_FRAGMENT_MAX_BYTES)throw Error('图文片段文件最多256 KB。');let value:unknown;try{value=JSON.parse(text);}catch{throw Error('文件不是有效的JSON图文片段。');}
 if(!object(value)||Object.keys(value).sort().join(',')!=='format,fragment,schemaVersion'||value.format!=='world-rich-fragment'||value.schemaVersion!==1||!isCustomRichFragments([value.fragment]))throw Error('文件格式、版本或图文参数无效，请选择 .worldrich.json。');return structuredClone(value.fragment) as CustomRichFragment;
}
