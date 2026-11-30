import type { CanonicalProject,JsonObject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { inspectDirectiveArguments,type P0BatchOperation } from "@world-studio/story-language";
import { directionStageContext } from "./direction-stage-context";
import { derivePreviewStagePlan,resolvePreviewCharacterGeometry } from "./preview-media-runtime";
import { PLACEMENT_FIELDS,validCharacterPlacement,placementStageDelta,placementArt,type CharacterPlacement } from "./character-placement";
import { characterStageArtPoint } from "./character-stage-path";
import type { CharacterStageGeometry } from "./use-character-stage-geometry";
import {validateArrangementLayers,type ArrangementLayers} from "./character-arrangement-layers";

export interface ArrangementActor {readonly slot:string;readonly assetId:string;readonly label:string;readonly z:number;readonly expression?:string;readonly geometry:CharacterPlacement;}
export type ArrangementPositions=Readonly<Record<string,CharacterPlacement>>;
export interface ArrangementBounds {readonly left:number;readonly right:number;readonly top:number;readonly bottom:number;}
export interface CharacterArrangement {readonly name:string;readonly roles:readonly {readonly key:string;readonly label:string;readonly geometry:CharacterPlacement}[];readonly order?:readonly string[];}
export function arrangementActors(project:CanonicalProject,statements:readonly StoryStatement[],selectedId:string):readonly ArrangementActor[] {
  const index=statements.findIndex(p=>p.id === selectedId);if(index<0)return [];
  return directionStageContext(statements,index).characters.map(p=>({slot:p.slot ?? "primary",assetId:p.assetId,label:String(project.assets.assets.find(a=>(a.assetId ?? a.id) === p.assetId)?.displayName ?? p.assetId),z:p.z ?? 0,...(p.expression?{expression:p.expression}:{}),geometry:resolvePreviewCharacterGeometry(p)})).sort((a,b)=>b.z-a.z || b.slot.localeCompare(a.slot));
}
export const arrangementPositions=(actors:readonly ArrangementActor[]):ArrangementPositions=>Object.fromEntries(actors.map(a=>[a.slot,{...a.geometry}]));
export const arrangementEqual=(a:ArrangementPositions,b:ArrangementPositions)=>Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(slot=>b[slot] && PLACEMENT_FIELDS.every(k=>a[slot]![k] === b[slot]![k]));
const round=(n:number)=>Number(n.toFixed(4));
export function moveArrangement(values:ArrangementPositions,slots:readonly string[],dx:number,dy:number):ArrangementPositions {
  const chosen=slots.map(s=>values[s]).filter((p):p is CharacterPlacement=>!!p);if(!chosen.length || ![dx,dy].every(Number.isFinite))return values;
  dx=Math.max(-Math.min(...chosen.map(p=>p.x)),Math.min(100-Math.max(...chosen.map(p=>p.x)),dx));dy=Math.max(-Math.min(...chosen.map(p=>p.y)),Math.min(100-Math.max(...chosen.map(p=>p.y)),dy));
  return {...values,...Object.fromEntries(slots.filter(s=>values[s]).map(s=>[s,{...values[s]!,...(dx?{x:round(values[s]!.x+dx)}:{}),...(dy?{y:round(values[s]!.y+dy)}:{})}]))};
}
/** Bounds are in stage percentages, after authored scale/rotation/anchor and before camera. */
export function arrangementArtBounds(g:CharacterStageGeometry,value:CharacterPlacement):ArrangementBounds {
  const from=g.rest.placement ?? value,art=placementArt(g,from,value),points=[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>{const p=characterStageArtPoint(art,{pivotX:x!,pivotY:y!}),d=placementStageDelta(g,{x:p.x-g.path.originX,y:p.y-g.path.originY});if(!d)throw Error("当前镜头无法定位人物，请重开舞台预览。");return {x:from.x+d.x/g.path.stageWidth*100,y:from.y+d.y/g.path.stageHeight*100};});
  return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
}
export function alignArrangement(values:ArrangementPositions,slots:readonly string[],bounds:Readonly<Record<string,ArrangementBounds>>,reference:string,kind:"left"|"center-x"|"right"|"top"|"center-y"|"bottom"):ArrangementPositions {
  if(!slots.length || new Set([...slots,reference]).size<2 || !bounds[reference] || !values[reference] || slots.some(s=>!bounds[s] || !values[s]))throw Error("请选择至少两个人物（含独立基准），并等待立绘定位完成。");
  const x=["left","center-x","right"].includes(kind),at=(b:ArrangementBounds)=>kind === "center-x"?(b.left+b.right)/2:kind === "center-y"?(b.top+b.bottom)/2:b[kind as "left"|"right"|"top"|"bottom"],target=at(bounds[reference]!);
  const result={...values};for(const slot of slots){const p=values[slot]!,n=round((x?p.x:p.y)+target-at(bounds[slot]!));if(n<0 || n>100)throw Error("对齐后站位会超出0–100%，请先移动基准人物或缩小立绘。");result[slot]={...p,[x?"x":"y"]:n};}return result;
}
export function distributeArrangement(values:ArrangementPositions,slots:readonly string[],bounds:Readonly<Record<string,ArrangementBounds>>,axis:"x"|"y"):ArrangementPositions {
  if(slots.length<3 || slots.some(s=>!bounds[s] || !values[s]))throw Error("等间距需要至少三个人物，并等待立绘定位完成。");
  const start=axis === "x"?"left":"top",end=axis === "x"?"right":"bottom",ordered=[...slots].sort((a,b)=>bounds[a]![start]-bounds[b]![start] || a.localeCompare(b)),first=bounds[ordered[0]!]!,last=bounds[ordered.at(-1)!]!,gap=(last[end]-first[start]-ordered.reduce((sum,s)=>sum+bounds[s]![end]-bounds[s]![start],0))/(ordered.length-1);
  if(gap<0)throw Error("当前范围容不下这些立绘，请先拉开两端或缩小人物。");
  const result={...values};let cursor=first[start];for(const slot of ordered){const b=bounds[slot]!,n=round(values[slot]![axis]+cursor-b[start]);if(n<0 || n>100)throw Error("分布后站位会超出0–100%，请先调整两端人物。");result[slot]={...values[slot]!,[axis]:n};cursor+=b[end]-b[start]+gap;}return result;
}
const raw=(p:Record<string,string|number>)=>Object.entries(p).map(([key,v])=>`${key}=${v}`).join(" ");
/** Independent cues keep the currently playing performance and can be undone in one authoring batch. */
export function arrangementApplication(statements:readonly StoryStatement[],selectedId:string,sceneId:string,actors:readonly ArrangementActor[],values:ArrangementPositions,createId:(prefix:string)=>string,layers?:ArrangementLayers):readonly P0BatchOperation[] {
  const index=statements.findIndex(p=>p.id === selectedId),line=statements[index];if(!line || line.kind !== "dialogue" && line.kind !== "narration")throw Error("请从一句对白或旁白进入多人站位。");
  if(Object.keys(values).some(slot=>!actors.some(a=>a.slot === slot) || !validCharacterPlacement(values[slot])))throw Error("人物或站位参数已变化，请重新打开编排。");
  if(layers)validateArrangementLayers(actors,layers);
  const existing=new Map<string,string>();for(let i=index-1;i>=0;i--){const row=statements[i]!;if(row.kind === "direction" && (row.command === "camera" && row.id.startsWith("camera_cue_") || row.command === "background" && row.id.startsWith("background_cue_")))continue;if(row.kind !== "direction" || row.command !== "show" || !row.id.startsWith("stage_layout_"))break;existing.set(inspectDirectiveArguments(row.summary).parameters.slot ?? "primary",row.id);}
  let afterId=statements[index-1]?.id ?? sceneId;const ops:P0BatchOperation[]=[];
  for(const a of actors){const p=values[a.slot],z=layers?.[a.slot] ?? a.z;if(!p || z===a.z && PLACEMENT_FIELDS.every(k=>p[k] === a.geometry[k]))continue;
    const argumentsRaw=raw({action:"show",asset:a.assetId,slot:a.slot,z,...p,...(a.expression?{expression:a.expression}:{}),motion:"none",motionHandoff:"keep"});
    const old=existing.get(a.slot);if(old)ops.push({kind:"update",statementId:old,patch:{argumentsRaw}});else {const id=createId("stage_layout");ops.push({kind:"insert",afterId,node:{kind:"directive",id,command:"show",argumentsRaw}});afterId=id;}
  }return ops;
}
/** Static all-actor composition for editing; neither audio nor running character cues are copied. */
export function arrangementPreview(project:CanonicalProject,statements:readonly StoryStatement[],selectedId:string,actors:readonly ArrangementActor[],values:ArrangementPositions,layers?:ArrangementLayers):CanonicalProject|null {
  const scene=project.scenes.find(s=>s.id === project.manifest.entrySceneId) ?? project.scenes[0],chapter=project.chapters[0],index=statements.findIndex(s=>s.id === selectedId);if(!scene || !chapter || index<0)return null;
  const stage=derivePreviewStagePlan(statements,index),rows:JsonObject[]=[];
  if(stage.background)rows.push({id:"arrangement_background",kind:"direction",command:"background",summary:raw({action:"set",asset:stage.background.assetId})});
  if(stage.camera)rows.push({id:"arrangement_camera",kind:"direction",command:"camera",summary:raw({action:"move",x:stage.camera.x,y:stage.camera.y,zoom:stage.camera.zoom,rotation:stage.camera.rotation,duration:"0ms"})});
  actors.forEach((a,i)=>rows.push({id:`arrangement_actor_${i}`,kind:"direction",command:"show",summary:raw({action:"show",asset:a.assetId,slot:a.slot,z:layers?.[a.slot] ?? a.z,...values[a.slot]!,...(a.expression?{expression:a.expression}:{}),motion:"none"})}));
  rows.push({id:"arrangement_line",kind:"narration",textId:"arrangement_words",text:"多人站位 · 静音编辑预览"},{id:"arrangement_end",kind:"end",endingName:"编排预览"});
  return {...project,manifest:{...project.manifest,projectId:"stage_arrangement_preview",entrySceneId:scene.id},chapters:[{...chapter,scenePaths:[`scenes/${scene.id}.json`]}],scenes:[scene],scripts:{[scene.id]:{schemaVersion:1,sceneId:scene.id,statements:rows}},layouts:{[scene.id]:{schemaVersion:1,sceneId:scene.id,nodes:[]}},testRoutes:{schemaVersion:1,routes:[]}};
}
function validArrangement(value:unknown):value is CharacterArrangement {
  if(!value || typeof value !== "object" || Array.isArray(value))return false;const p=value as CharacterArrangement;
  return Object.keys(p).sort().join() === (Object.hasOwn(p,"order")?"name,order,roles":"name,roles") && typeof p.name === "string" && p.name.trim() === p.name && p.name.length>0 && p.name.length<=60 && Array.isArray(p.roles) && p.roles.length>=2 && p.roles.length<=24 && p.roles.every(r=>r && typeof r === "object" && !Array.isArray(r) && Object.keys(r).sort().join() === "geometry,key,label" && typeof r.key === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(r.key) && typeof r.label === "string" && r.label.length>0 && r.label.length<=120 && validCharacterPlacement(r.geometry)) && new Set(p.roles.map(r=>r.key)).size === p.roles.length && (!Object.hasOwn(p,"order") || Array.isArray(p.order) && p.order.length===p.roles.length && new Set(p.order).size===p.order.length && p.order.every(key=>p.roles.some(r=>r.key===key)));
}
export function readCharacterArrangements(project:CanonicalProject):readonly CharacterArrangement[] {const list=project.ui.preservedFields?.characterArrangements ?? [];if(!Array.isArray(list) || list.length>24 || !list.every(validArrangement) || new Set(list.map(p=>p.name)).size !== list.length)throw Error("多人站位方案库无效，请保留工程并修正配置。");return list;}
export function writeCharacterArrangements(project:CanonicalProject,list:readonly CharacterArrangement[]):CanonicalProject {if(list.length>24 || !list.every(validArrangement) || new Set(list.map(p=>p.name)).size !== list.length)throw Error("最多保存24个有效且名称不同的多人站位方案，每组2–24人。");return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterArrangements:JSON.parse(JSON.stringify(list)) as JsonObject[]}}};}
export function reuseCharacterArrangement(values:ArrangementPositions,preset:CharacterArrangement,mapping:Readonly<Record<string,string>>,content:"position"|"all"):ArrangementPositions {
  if(!validArrangement(preset))throw Error("多人站位方案无效。");const used=new Set<string>(),next={...values};for(const role of preset.roles){const slot=mapping[role.key];if(!slot)continue;if(!values[slot] || used.has(slot))throw Error("每个方案角色需对应不同的当前人物。");used.add(slot);next[slot]=content === "position"?{...values[slot]!,x:role.geometry.x,y:role.geometry.y}:{...role.geometry};}if(!used.size)throw Error("请至少对应一个当前人物。");return next;
}
