import type {RefObject} from 'react';
import {useCharacterStageGeometry} from './use-character-stage-geometry';
import {characterStageArtPoint} from './character-stage-path';
import type {StageCanvasTransform} from './stage-canvas-view';
export interface PerformanceStageObjectBinding {readonly actors:readonly {slot:string;label:string}[];readonly selected:string;readonly onSelect:(slot:string)=>void;readonly onBackground:()=>void;}
type Props={frame:RefObject<HTMLIFrameElement|null>;host:RefObject<HTMLDivElement|null>;revision:number;scale:number;viewport:StageCanvasTransform;binding:PerformanceStageObjectBinding};
function Actor({slot,label,...p}:{slot:string;label:string}&Props){
 const g=useCharacterStageGeometry(p.frame,p.host,p.revision,p.scale,slot,p.viewport);if(!g)return null;
 const points=[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>characterStageArtPoint(g.art,{pivotX:x!,pivotY:y!})),at=points[0]!,selected=p.binding.selected===slot;
 return <g role='button' tabIndex={0} aria-label={`选择舞台人物：${label}`} aria-pressed={selected} data-performance-stage-slot={slot} className={selected?'is-selected':''} onClick={e=>{e.stopPropagation();p.binding.onSelect(slot);}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();p.binding.onSelect(slot);}}}><polygon points={points.map(p=>`${p.x},${p.y}`).join(' ')}/><text x={at.x+5} y={Math.max(16,at.y-8)}>{label}</text></g>;
}
/** Selection is an editor overlay over measured native portraits, never a story hit target. */
export function PerformanceStageObjectCanvas(p:Props){return <div className='performance-stage-object-canvas' role='group' aria-label='从真实舞台选择对象'><svg><rect width='100%' height='100%' fill='transparent' aria-label='选择舞台背景' role='button' tabIndex={0} onClick={p.binding.onBackground} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();p.binding.onBackground();}}}/>{p.binding.actors.map(a=><Actor key={a.slot} {...p} {...a}/>)}</svg></div>;}
