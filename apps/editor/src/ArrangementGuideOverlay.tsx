import type {KeyboardEvent,PointerEvent} from "react";
import type {CharacterStageGeometry} from "./use-character-stage-geometry";
import type {CharacterPlacement} from "./character-placement";
import {projectArrangementPoint,type ArrangementGuide,type ArrangementSnapHit,type ArrangementSnapOptions} from "./character-arrangement-guides";

export function ArrangementGuideOverlay({geometry,from,options,guides,hits,edit,width,height,onDown,onKey}:{geometry:CharacterStageGeometry;from:CharacterPlacement;options:ArrangementSnapOptions;guides:readonly ArrangementGuide[];hits:readonly ArrangementSnapHit[];edit:boolean;width:number;height:number;onDown:(event:PointerEvent<SVGGElement>,guide:ArrangementGuide)=>void;onKey:(event:KeyboardEvent<SVGGElement>,guide:ArrangementGuide)=>void}) {
  const path=(axis:"x"|"y",value:number)=>{const a=projectArrangementPoint(geometry,from,axis==="x"?{x:value,y:0}:{x:0,y:value}),b=projectArrangementPoint(geometry,from,axis==="x"?{x:value,y:100}:{x:100,y:value});return {a,b,d:`M${a.x} ${a.y}L${b.x} ${b.y}`};};
  const labelPoint=(p:{x:number;y:number})=>({x:Math.max(14,Math.min(width-140,p.x+8)),y:Math.max(18,Math.min(height-12,p.y+16))});
  const lines:{axis:"x"|"y";value:number;label:string;color:string}[]=options.showGuides?guides.map(g=>({...g,label:g.name})):[];
  if(options.showGuides)for(const axis of ["x","y"] as const){if(options.stageCenter)lines.push({axis,value:50,label:`${axis.toUpperCase()} · 舞台中心`,color:"teal"});if(options.stageEdges)for(const value of [0,100])lines.push({axis,value,label:"",color:"teal"});}
  const seen=new Set<string>();return <>
    {lines.filter(line=>{const key=`${line.axis}:${line.value}`;if(seen.has(key) || hits.some(h=>h.axis===line.axis && Math.abs(h.value-line.value)<.0001))return false;seen.add(key);return true;}).map(line=>{const p=path(line.axis,line.value),t=labelPoint(p.a);return <g key={`${line.axis}:${line.value}`} className={`arrangement-guide-line is-${line.color}`}><path d={p.d}/>{line.label && <text x={t.x} y={t.y}>{line.label} · {line.value}%</text>}</g>;})}
    {hits.map(hit=>{const p=path(hit.axis,hit.value),t=labelPoint(p.a);return <g key={hit.axis} className="arrangement-guide-line is-snapped" data-snap-axis={hit.axis}><path d={p.d}/><text x={t.x} y={t.y}>{hit.axis.toUpperCase()} · {hit.label} · {Number(hit.value.toFixed(4))}%</text></g>;})}
    {options.showGuides && edit && guides.map(guide=>{const p=path(guide.axis,guide.value),x=Math.max(15,Math.min(width-15,p.a.x)),y=Math.max(15,Math.min(height-15,p.a.y));return <g key={guide.id} data-stage-selection-control role="button" tabIndex={0} aria-label={`舞台编辑参考线：${guide.name}`} className={`arrangement-guide-handle is-${guide.color}`} transform={`translate(${x} ${y})`} onPointerDown={e=>onDown(e,guide)} onKeyDown={e=>onKey(e,guide)}><circle r={15} fill="transparent"/><circle r={7}/><path d={guide.axis==="x"?"M-4 0h8":"M0 -4v8"}/></g>;})}
  </>;
}
