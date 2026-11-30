import type {CanonicalProject,JsonObject} from '@world-studio/project-domain';
import {STORY_POSE_AXES,STORY_TRACK_LIMIT,sampleStoryMotionTrack,type StoryMotionClip,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';
import {selectedCharacterTrackPoints,characterTrackSelectionBounds,trackRound,type CharacterTrackSelection} from './character-track-selection';
export interface CharacterTrackFragment {readonly name:string;readonly unit:'px'|'stage'|'character';readonly sourceDuration:number;readonly span:number;readonly tracks:Partial<Readonly<Record<StoryPoseAxis,readonly StoryMotionTrackPoint[]>>>;}
export interface CharacterTrackFragmentPaste {readonly mode:'insert'|'overwrite'|'replace';readonly axes:readonly StoryPoseAxis[];readonly start:number;readonly span:number;readonly values:boolean;readonly easing:boolean;readonly timing:boolean;readonly reinterpretUnit:boolean;}
export const CHARACTER_TRACK_FRAGMENT_BYTES=16384,CHARACTER_TRACK_FRAGMENT_LIMIT=32;
const clone=<T,>(v:T):T=>structuredClone(v),exact=(v:object,fields:string[])=>Object.keys(v).sort().join(',')===[...fields].sort().join(','),number=(v:unknown,lo:number,hi:number,d=2)=>typeof v==='number' && Number.isFinite(v) && v>=lo && v<=hi && Number(v.toFixed(d))===v;
export function validateCharacterTrackFragment(value:unknown):value is CharacterTrackFragment {
  if(!value || typeof value!=='object' || Array.isArray(value) || !exact(value,['name','unit','sourceDuration','span','tracks']))return false;
  const f=value as CharacterTrackFragment;if(typeof f.name!=='string' || f.name!==f.name.trim() || !f.name || f.name.length>60 || !['px','stage','character'].includes(f.unit) || !Number.isInteger(f.sourceDuration) || f.sourceDuration<100 || f.sourceDuration>5000 || !number(f.span,0,99.98) || !f.tracks || typeof f.tracks!=='object' || Array.isArray(f.tracks) || !Object.keys(f.tracks).length || Object.keys(f.tracks).some(a=>!STORY_POSE_AXES.includes(a as StoryPoseAxis)))return false;
  let first=100,last=-1;
  for(const axis of STORY_POSE_AXES){if(!Object.hasOwn(f.tracks,axis))continue;const points=f.tracks[axis],limit=f.unit==='px'?240:100,lo=axis==='scale'?.5:axis==='rotation'?-45:-limit,hi=axis==='scale'?1.5:axis==='rotation'?45:limit,d=axis==='scale'?5:axis==='rotation'?3:2;
    if(!Array.isArray(points) || !points.length || points.length>STORY_TRACK_LIMIT-2 || !points.every((p,i)=>p && typeof p==='object' && !Array.isArray(p) && exact(p,['at','value','easing']) && number(p.at,0,f.span) && (i===0 || p.at>points[i-1]!.at) && number(p.value,lo,hi,d) && ['linear','ease-in','ease-out','ease-in-out'].includes(p.easing)))return false;
    first=Math.min(first,points[0]!.at);last=Math.max(last,points.at(-1)!.at);
  }return first===0 && last===f.span;
}
export function captureCharacterTrackFragment(clip:StoryMotionClip,selection:CharacterTrackSelection,name:string,locked:readonly StoryPoseAxis[]=[]):CharacterTrackFragment {
  const tracks=characterPoseTracks(clip),chosen=selectedCharacterTrackPoints(tracks,selection,locked),bounds=characterTrackSelectionBounds(tracks,chosen);if(!bounds)throw Error('请选择未锁定轨道的中间节点，再复制或保存片段。');
  const fragment={name:name.trim(),unit:clip.shape?.unit ?? 'px',sourceDuration:clip.duration,span:trackRound(bounds.to-bounds.from),tracks:Object.fromEntries(bounds.axes.map(axis=>[axis,chosen[axis]!.map(i=>({...tracks[axis][i]!,at:trackRound(tracks[axis][i]!.at-bounds.from)}))]))};
  if(!validateCharacterTrackFragment(fragment))throw Error('请填写1–60字的片段名称，并检查所选节点。');return clone(fragment);
}
export function pasteCharacterTrackFragment(clip:StoryMotionClip,selection:CharacterTrackSelection,fragment:CharacterTrackFragment,options:CharacterTrackFragmentPaste,locked:readonly StoryPoseAxis[]=[]):{clip:StoryMotionClip;selection:CharacterTrackSelection} {
  if(!validateCharacterTrackFragment(fragment))throw Error('来源轨道片段无效，当前动作保持。');
  if(!['insert','overwrite','replace'].includes(options.mode) || !options.axes.length || new Set(options.axes).size!==options.axes.length || options.axes.some(a=>!STORY_POSE_AXES.includes(a) || !fragment.tracks[a]))throw Error('请选择来源中存在的轨道维度。');
  const axes=options.axes.filter(a=>!locked.includes(a));if(!axes.length)throw Error('所选轨道都已锁定，请解锁后取用。');
  if(!options.values && !options.easing && !(options.mode==='replace' && options.timing))throw Error('至少取用数值、缓动或替换时的时间分布。');
  if(options.values && axes.some(a=>a==='x' || a==='y') && fragment.unit!==(clip.shape?.unit ?? 'px') && !options.reinterpretUnit)throw Error('来源与目标位移单位不同，可只借旋转／缩放，或明确按目标单位使用数值。');
  const tracks=characterPoseTracks(clip),next={...tracks},result:Partial<Record<StoryPoseAxis,number[]>>={};
  const chosen=options.mode==='replace'?selectedCharacterTrackPoints(tracks,selection,locked):{},bounds=options.mode==='replace'?characterTrackSelectionBounds(tracks,Object.fromEntries(axes.map(a=>[a,chosen[a] ?? []]))):undefined;
  if(options.mode==='replace' && (!bounds || axes.some(a=>!chosen[a]?.length)))throw Error('逐点替换需要为每条取用轨道选择目标节点。');
  if(options.mode==='replace' && options.timing && (fragment.span<=0 || bounds!.to===bounds!.from))throw Error('借时间分布需要来源与目标都有时间跨度。');
  const span=fragment.span===0?0:options.span;
  if(options.mode!=='replace' && (!Number.isFinite(options.start) || !Number.isFinite(span) || options.start<=0 || options.start>=100 || span<0 || options.start+span>=100 || fragment.span>0 && span<.01))throw Error('粘贴范围需位于0%与100%之间；请调整开始位置和区间长度。');
  for(const axis of axes){const incoming=fragment.tracks[axis]!,points=tracks[axis];
    const merge=(old:StoryMotionTrackPoint,p:StoryMotionTrackPoint,at:number)=>({...old,at,...(options.values?{value:p.value}:{}),...(options.easing?{easing:p.easing}:{})});
    if(options.mode==='replace'){const targets=chosen[axis]!;if(incoming.length!==1 && incoming.length!==targets.length)throw Error('逐轨替换需要节点数相同；单节点来源可重复用于多个目标。');if(options.timing && incoming.length!==targets.length)throw Error('单节点重复取用时不能同时借时间分布。');
      next[axis]=points.map((p,i)=>{const n=targets.indexOf(i);if(n<0)return p;const source=incoming[incoming.length===1?0:n]!;return merge(p,source,options.timing?trackRound(bounds!.from+source.at/fragment.span*(bounds!.to-bounds!.from)):p.at);});result[axis]=[...targets];
    }else{const added=incoming.map(p=>{const at=trackRound(options.start+(fragment.span?p.at/fragment.span*span:0)),old={at,value:Number(sampleStoryMotionTrack(points,at).toFixed(axis==='scale'?5:axis==='rotation'?3:2)),easing:points[Math.max(0,points.findIndex(q=>q.at>at)-1)]!.easing};return merge(old,p,at);});
      const kept=options.mode==='overwrite'?points.filter((p,i)=>i===0 || i===points.length-1 || p.at<options.start || p.at>trackRound(options.start+span)):points;
      if(kept.length+added.length>STORY_TRACK_LIMIT)throw Error('粘贴后某条轨道超过12节点，可改用覆盖范围或减少来源节点。');if(added.some(p=>kept.some(q=>Math.abs(q.at-p.at)<.009)))throw Error('粘贴位置已有节点，请调整位置或选择覆盖这个时间范围。');
      next[axis]=[...kept,...added].sort((a,b)=>a.at-b.at);result[axis]=added.map(p=>next[axis].indexOf(p));
    }
  }return {clip:withCharacterPoseTracks(clip,next),selection:result};
}
export function exportCharacterTrackFragment(fragment:CharacterTrackFragment):string {if(!validateCharacterTrackFragment(fragment))throw Error('请先修正轨道片段参数。');return JSON.stringify({format:'world-character-track-fragment',schemaVersion:1,fragment},null,2);}
export function importCharacterTrackFragment(text:string):CharacterTrackFragment {if(new TextEncoder().encode(text).length>CHARACTER_TRACK_FRAGMENT_BYTES)throw Error('轨道片段文件最大16KB。');let v;try{v=JSON.parse(text);}catch{throw Error('无法读取轨道片段文件。');}if(!v || typeof v!=='object' || !exact(v,['format','schemaVersion','fragment']) || v.format!=='world-character-track-fragment' || v.schemaVersion!==1 || !validateCharacterTrackFragment(v.fragment))throw Error('轨道片段格式或参数无效，当前动作保持。');return clone(v.fragment);}
export function readCharacterTrackFragments(project:CanonicalProject):readonly CharacterTrackFragment[] {const v=project.ui.preservedFields?.characterTrackFragments;if(v===undefined)return [];if(!Array.isArray(v) || v.length>CHARACTER_TRACK_FRAGMENT_LIMIT || !v.every(validateCharacterTrackFragment) || new Set(v.map(f=>f.name)).size!==v.length)throw Error('工程轨道片段库无效，请保留工程并修正。');return v;}
export function writeCharacterTrackFragments(project:CanonicalProject,items:readonly CharacterTrackFragment[]):CanonicalProject {if(items.length>CHARACTER_TRACK_FRAGMENT_LIMIT || !items.every(validateCharacterTrackFragment) || new Set(items.map(f=>f.name)).size!==items.length)throw Error('最多保存32个名称不同的有效轨道片段。');return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterTrackFragments:clone(items) as unknown as JsonObject[]}}};}
