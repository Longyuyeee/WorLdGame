import { isWebLayoutKeyframeFragments,WEB_LAYOUT_KEYFRAME_FRAGMENT_LIMIT,webLayoutMotionTrackPoints,type WebLayoutKeyframeFragment,type WebLayoutMotionCustom,type WebLayoutMotionKeyframeTrack } from "@world-studio/project-domain";
import { layoutMotionKeyframeRange,writeLayoutMotionKeyframeRange } from "./layout-motion-keyframes";
import { borrowLayoutMotionKeyframes,type LayoutMotionKeyframeLocalSelection } from "./layout-motion-keyframe-local";
export const LAYOUT_KEYFRAME_FRAGMENT_FILE_LIMIT=256*1024;
export function captureLayoutKeyframeFragment(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],name:string):WebLayoutKeyframeFragment {
 const range=layoutMotionKeyframeRange(custom,track),points=webLayoutMotionTrackPoints(range);
 if(!Array.isArray(indices) || indices.length<2 || new Set(indices).size!==indices.length || Array.from(indices).some(i=>!Number.isInteger(i) || !points[i]))throw Error("请先选择至少两个仍存在的关键帧，作为片段的开始和结束。");
 const chosen=[...indices].sort((a,b)=>a-b),first=points[chosen[0]!]!,last=points[chosen[chosen.length-1]!]!,via=chosen.slice(1,-1).map(i=>({at:Number(((points[i]!.at-first.at)/(last.at-first.at)*100).toFixed(9)),value:points[i]!.value})),fragment:WebLayoutKeyframeFragment={id:"keyframes_draft",name:name.trim(),track,range:{from:first.value,to:last.value,...(via.length?{via}:{}),...(range.easings?{easings:chosen.slice(0,-1).map(i=>range.easings![i]!)}:{})}};
 if(!isWebLayoutKeyframeFragments([fragment]))throw Error("片段名称请输入1–60个字，并检查所选点的参数。");
 return structuredClone(fragment);
}
export function saveLayoutKeyframeFragment(library:readonly WebLayoutKeyframeFragment[],fragment:WebLayoutKeyframeFragment,replaceId?:string){
 if(!isWebLayoutKeyframeFragments(library) || !isWebLayoutKeyframeFragments([fragment]))throw Error("片段参数无效，原片段库保持。");
 if(replaceId && !library.some(row=>row.id===replaceId))throw Error("待更新片段已不存在，请重新选择。");
 if(!replaceId && library.length>=WEB_LAYOUT_KEYFRAME_FRAGMENT_LIMIT)throw Error(`工程最多保存${WEB_LAYOUT_KEYFRAME_FRAGMENT_LIMIT}份关键帧片段，请更新或移除不用的片段。`);
 const existing=library.filter(row=>row.id!==replaceId),same=(name:string)=>existing.some(row=>row.name.trim().toLocaleLowerCase()===name.trim().toLocaleLowerCase());let name=fragment.name.trim();
 if(replaceId && same(name))throw Error("此名称已被另一片段使用，请换一个名称。");
 if(!replaceId && same(name)){const base=name;for(let n=1;n<=WEB_LAYOUT_KEYFRAME_FRAGMENT_LIMIT+1;n++){const suffix=n===1?" · 副本":` · 副本 ${n}`;name=base.slice(0,60-suffix.length)+suffix;if(!same(name))break;}}
 const id=replaceId ?? Array.from({length:WEB_LAYOUT_KEYFRAME_FRAGMENT_LIMIT+1},(_,i)=>`keyframes_${i+1}`).find(id=>!library.some(row=>row.id===id))!,saved=structuredClone({...fragment,id,name}),rows=replaceId?library.map(row=>row.id===replaceId?saved:row):[...library,saved];
 if(!isWebLayoutKeyframeFragments(rows))throw Error("保存片段失败，原片段库保持。");return {library:rows,fragment:saved};
}
export function applyLayoutKeyframeFragment(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,fragment:WebLayoutKeyframeFragment,scope:LayoutMotionKeyframeLocalSelection){
 if(!isWebLayoutKeyframeFragments([fragment]))throw Error("来源片段无效，当前效果保持。");
 if(fragment.tracks)throw Error("这是协同片段，请使用多属性取用并选择要带入的内容。");
 if(fragment.track!==track)throw Error("片段与当前属性单位不同，请切换到对应属性后使用。");
 const range=layoutMotionKeyframeRange(custom,track),next=borrowLayoutMotionKeyframes(range,fragment.range,track,"segment",scope);
 return next===range?custom:writeLayoutMotionKeyframeRange(custom,track,next);
}
export function exportLayoutKeyframeFragments(fragments:readonly WebLayoutKeyframeFragment[]){
 if(!fragments.length || !isWebLayoutKeyframeFragments(fragments))throw Error("请先选择有效的关键帧片段。");
 return JSON.stringify({format:"world-keyframe-fragments",schemaVersion:fragments.some(f=>f.recipe)?3:fragments.some(f=>f.tracks)?2:1,fragments},null,2);
}
export function parseLayoutKeyframeFragments(text:string){
 if(new TextEncoder().encode(text).length>LAYOUT_KEYFRAME_FRAGMENT_FILE_LIMIT)throw Error("关键帧片段文件最大256KB。");let value:unknown;try{value=JSON.parse(text);}catch{throw Error("无法读取JSON，请选择导出的 .worldkeyframes.json 文件。");}
 if(!value || typeof value!=="object" || Array.isArray(value) || Object.keys(value).sort().join(",")!=="format,fragments,schemaVersion" || (value as {format:unknown}).format!=="world-keyframe-fragments" || ![1,2,3].includes((value as {schemaVersion:number}).schemaVersion) || !isWebLayoutKeyframeFragments((value as {fragments:unknown}).fragments) || !(value as {fragments:unknown[]}).fragments.length || (value as {schemaVersion:number}).schemaVersion===1 && (value as {fragments:WebLayoutKeyframeFragment[]}).fragments.some(f=>f.tracks) || (value as {schemaVersion:number}).schemaVersion<3 && (value as {fragments:WebLayoutKeyframeFragment[]}).fragments.some(f=>f.recipe))throw Error("片段文件版本、名称或关键帧参数无效，原片段库保持。");
 return structuredClone((value as {fragments:readonly WebLayoutKeyframeFragment[]}).fragments);
}
export function importLayoutKeyframeFragments(library:readonly WebLayoutKeyframeFragment[],incoming:readonly WebLayoutKeyframeFragment[]){
 if(!incoming.length || !isWebLayoutKeyframeFragments(incoming))throw Error("待导入片段无效。");
 let next=library;for(const fragment of incoming)next=saveLayoutKeyframeFragment(next,fragment).library;return next;
}
