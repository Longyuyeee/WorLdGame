import type {CanonicalProject,JsonObject} from "@world-studio/project-domain";
import {moveArrangement,type ArrangementBounds,type ArrangementPositions} from "./character-arrangement";
import type {CharacterStageGeometry} from "./use-character-stage-geometry";
import type {CharacterPlacement} from "./character-placement";

export interface ArrangementGuide {
  readonly id:string;readonly sceneId:string;readonly name:string;readonly axis:"x"|"y";readonly value:number;readonly color:"teal"|"gold"|"violet";
}
export interface ArrangementSnapOptions {
  readonly enabled:boolean;readonly stageCenter:boolean;readonly stageEdges:boolean;readonly characters:boolean;readonly locked:boolean;readonly custom:boolean;
  readonly basis:"bounds"|"position";readonly tolerancePx:number;readonly showGuides:boolean;readonly showGaps:boolean;
}
export interface ArrangementGuideMetrics {readonly xPixelsPerPercent:number;readonly yPixelsPerPercent:number;}
export interface ArrangementSnapHit {readonly axis:"x"|"y";readonly value:number;readonly label:string;readonly source:"stage"|"character"|"locked"|"custom";}
export const DEFAULT_ARRANGEMENT_SNAP:ArrangementSnapOptions={enabled:true,stageCenter:true,stageEdges:true,characters:true,locked:true,custom:true,basis:"bounds",tolerancePx:8,showGuides:true,showGaps:true};
const round=(n:number)=>Number(n.toFixed(4)),id=(v:unknown):v is string=>typeof v==="string" && v.trim()===v && v.length>0 && v.length<=128;
const validGuide=(v:unknown):v is ArrangementGuide=>!!v && typeof v==="object" && !Array.isArray(v) && Object.keys(v).sort().join()==="axis,color,id,name,sceneId,value" && id((v as ArrangementGuide).id) && id((v as ArrangementGuide).sceneId) && typeof (v as ArrangementGuide).name==="string" && (v as ArrangementGuide).name.trim()===(v as ArrangementGuide).name && (v as ArrangementGuide).name.length>0 && (v as ArrangementGuide).name.length<=40 && ["x","y"].includes((v as ArrangementGuide).axis) && ["teal","gold","violet"].includes((v as ArrangementGuide).color) && Number.isFinite((v as ArrangementGuide).value) && (v as ArrangementGuide).value>=0 && (v as ArrangementGuide).value<=100;
function validLibrary(value:unknown):value is readonly ArrangementGuide[] {
  if(!Array.isArray(value) || value.length>256 || !value.every(validGuide) || new Set(value.map(v=>v.id)).size!==value.length || new Set(value.map(v=>JSON.stringify([v.sceneId,v.name]))).size!==value.length)return false;
  return value.every(v=>value.filter(g=>g.sceneId===v.sceneId).length<=24);
}
export function readArrangementGuides(project:CanonicalProject):readonly ArrangementGuide[] {
  if(!Object.hasOwn(project.ui.preservedFields ?? {},"characterArrangementGuides"))return [];
  const list=project.ui.preservedFields?.characterArrangementGuides;if(!validLibrary(list))throw Error("参考线配置无效，请保留工程并修正配置。");return list;
}
export function writeArrangementGuides(project:CanonicalProject,list:readonly ArrangementGuide[]):CanonicalProject {
  if(!validLibrary(list))throw Error("参考线名称在场景内不能重复，位置为0–100%；每场景最多24条，全工程最多256条。");
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterArrangementGuides:JSON.parse(JSON.stringify(list)) as JsonObject[]}}};
}
export function arrangementGuideMetrics(g:CharacterStageGeometry):ArrangementGuideMetrics {
  return {xPixelsPerPercent:Math.hypot(g.path.xx,g.path.xy)*g.path.stageWidth/100,yPixelsPerPercent:Math.hypot(g.path.yx,g.path.yy)*g.path.stageHeight/100};
}
export function projectArrangementPoint(g:CharacterStageGeometry,from:CharacterPlacement,point:{x:number;y:number}) {
  const x=(point.x-from.x)*g.path.stageWidth/100,y=(point.y-from.y)*g.path.stageHeight/100;
  return {x:g.path.originX+g.path.xx*x+g.path.yx*y,y:g.path.originY+g.path.xy*x+g.path.yy*y};
}
export function arrangementSelectionBox(values:ArrangementPositions,slots:readonly string[],bounds:Readonly<Record<string,ArrangementBounds>>,basis:"bounds"|"position"="bounds"):ArrangementBounds|null {
  if(!slots.length || slots.some(s=>!values[s] || basis==="bounds" && !bounds[s]))return null;
  const boxes=slots.map(s=>basis==="bounds"?bounds[s]!:{left:values[s]!.x,right:values[s]!.x,top:values[s]!.y,bottom:values[s]!.y});
  return {left:Math.min(...boxes.map(b=>b.left)),right:Math.max(...boxes.map(b=>b.right)),top:Math.min(...boxes.map(b=>b.top)),bottom:Math.max(...boxes.map(b=>b.bottom))};
}
const anchors=(b:ArrangementBounds,axis:"x"|"y")=>axis==="x"?[b.left,(b.left+b.right)/2,b.right]:[b.top,(b.top+b.bottom)/2,b.bottom];
type SnapContext={readonly options:ArrangementSnapOptions;readonly metrics:ArrangementGuideMetrics;readonly guides:readonly ArrangementGuide[];readonly locked:readonly string[];readonly free?:boolean;readonly onlyAxis?:"x"|"y"|undefined;};
/** Move first, then translate the whole selection to the nearest reachable reference on each stage axis. */
export function snapArrangementMove(values:ArrangementPositions,slots:readonly string[],bounds:Readonly<Record<string,ArrangementBounds>>,dx:number,dy:number,context:SnapContext):{values:ArrangementPositions;hits:readonly ArrangementSnapHit[]} {
  slots=slots.filter(s=>!context.locked.includes(s));
  const moved=moveArrangement(values,slots,dx,dy),o=context.options,box=arrangementSelectionBox(values,slots,bounds,o.basis);
  if(!o.enabled || context.free || !box)return {values:moved,hits:[]};
  if(!Number.isFinite(o.tolerancePx) || o.tolerancePx<1 || o.tolerancePx>32)throw Error("吸附距离应为1–32个屏幕像素。");
  const first=slots[0]!,mx=moved[first]!.x-values[first]!.x,my=moved[first]!.y-values[first]!.y,shifted={left:box.left+mx,right:box.right+mx,top:box.top+my,bottom:box.bottom+my},hits:ArrangementSnapHit[]=[],correction={x:0,y:0};
  for(const axis of ["x","y"] as const){
    if(context.onlyAxis && context.onlyAxis!==axis)continue;
    const pixels=axis==="x"?context.metrics.xPixelsPerPercent:context.metrics.yPixelsPerPercent;if(!Number.isFinite(pixels) || pixels<=0)continue;
    const targets:ArrangementSnapHit[]=[];
    if(o.custom)context.guides.filter(g=>g.axis===axis).forEach(g=>targets.push({axis,value:g.value,label:g.name,source:"custom"}));
    if(o.locked || o.characters)for(const slot of Object.keys(values)){if(slots.includes(slot))continue;const locked=context.locked.includes(slot);if(locked?!o.locked:!o.characters)continue;const b=arrangementSelectionBox(values,[slot],bounds,o.basis);if(b)anchors(b,axis).forEach((value,i)=>targets.push({axis,value,label:`${slot}${locked?"（锁定）":""} · ${(axis==="x"?["左边","中心","右边"]:["顶部","中心","底部"])[i]}`,source:locked?"locked":"character"}));}
    if(o.stageCenter)targets.push({axis,value:50,label:"舞台中心",source:"stage"});
    if(o.stageEdges)[0,100].forEach(value=>targets.push({axis,value,label:`舞台${axis==="x"?value?"右边":"左边":value?"下边":"上边"}`,source:"stage"}));
    let best:{hit:ArrangementSnapHit;delta:number;distance:number}|null=null;
    for(const target of targets)for(const source of anchors(shifted,axis)){const delta=target.value-source,distance=Math.abs(delta)*pixels;if(distance>o.tolerancePx+1e-7 || best && distance>=best.distance-1e-7)continue;
      // A requested snap that reaches the authored-position boundary is not an actual alignment.
      if(slots.some(slot=>moved[slot]![axis]+delta<0 || moved[slot]![axis]+delta>100))continue;best={hit:target,delta,distance};
    }if(best){correction[axis]=best.delta;hits.push(best.hit);}
  }
  const result=moveArrangement(moved,slots,correction.x,correction.y);
  return {values:result,hits};
}
export function placeArrangementGap(values:ArrangementPositions,slots:readonly string[],bounds:Readonly<Record<string,ArrangementBounds>>,reference:string,axis:"x"|"y",side:"before"|"after",gap:number):ArrangementPositions {
  const moving=slots.filter(s=>s!==reference),group=arrangementSelectionBox(values,moving,bounds),target=bounds[reference];
  if(!group || !target || !values[reference])throw Error("请选择可编辑人物与有效基准，并等待立绘定位；基准本身保持不动。");
  if(!Number.isFinite(gap) || gap< -100 || gap>100)throw Error("请填写−100到100%的显示框间距；负值向基准内偏移。");
  const start=axis==="x"?"left":"top",end=axis==="x"?"right":"bottom",delta=side==="after"?target[end]+gap-group[start]:target[start]-gap-group[end];
  if(moving.some(s=>values[s]![axis]+delta<0 || values[s]![axis]+delta>100))throw Error("指定间距会让人物定位超出0–100%，整组保持。请减小间距或调整基准。");
  return moveArrangement(values,moving,axis==="x"?delta:0,axis==="y"?delta:0);
}
export function arrangementGapFeedback(values:ArrangementPositions,slots:readonly string[],bounds:Readonly<Record<string,ArrangementBounds>>,reference:string) {
  const group=arrangementSelectionBox(values,slots,bounds);if(!group)return null;
  const others=Object.keys(values).filter(s=>!slots.includes(s) && bounds[s]);if(!others.length)return null;
  const center=(b:ArrangementBounds)=>({x:(b.left+b.right)/2,y:(b.top+b.bottom)/2}),c=center(group),targetSlot=others.includes(reference)?reference:others.sort((a,b)=>{const x=center(bounds[a]!),y=center(bounds[b]!);return Math.hypot(c.x-x.x,c.y-x.y)-Math.hypot(c.x-y.x,c.y-y.y);})[0]!,target=bounds[targetSlot]!;
  const distance=(a0:number,a1:number,b0:number,b1:number)=>a1<=b0?b0-a1:b1<=a0?a0-b1:-Math.min(a1,b1)+Math.max(a0,b0);
  return {slot:targetSlot,x:round(distance(group.left,group.right,target.left,target.right)),y:round(distance(group.top,group.bottom,target.top,target.bottom))};
}
