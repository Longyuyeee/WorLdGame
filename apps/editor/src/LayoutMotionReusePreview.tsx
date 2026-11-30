import { choiceEffectBranches } from "./choice-option-effects";
import { readingObjectMotionPreviewProject } from "./reading-object-motion-preview";
import { useMemo } from "react";
import { webReadingObjectIsChoice,readWebPlayerAppearance,type CanonicalProject,type WebLayoutComponent,type WebLayoutMotionCue,type WebLayoutMotionPhase,type WebLayoutSurface, type WebReadingObjectTarget, type WebReadingObject } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { layoutComponentPreviewProject } from "./layout-component-preview";
import { PlayerSkinPreview } from "./player-skin-preview";
import { visualMotionCue } from "./layout-motion-presets";
export interface LayoutMotionPreviewContext {readonly project:CanonicalProject|null;readonly component:WebLayoutComponent;readonly surface:WebLayoutSurface;readonly reader:AssetLibraryReader|null;readonly native?:{readonly target:WebReadingObjectTarget;readonly object:WebReadingObject;readonly optionScope?:import("@world-studio/project-domain").WebChoiceOptionScope|undefined;readonly choiceScope?:{readonly sceneId:string;readonly choiceId:string}|undefined}|undefined;}
export function LayoutMotionReusePreview({context,phase,cue,label,serial}:{context:LayoutMotionPreviewContext;phase:WebLayoutMotionPhase;cue:WebLayoutMotionCue;label:string;serial:number}){
 const result=useMemo(()=>{if(!context.project)return {project:null,error:"先修正当前外观草稿，再试看组件。",id:"layout_1"};if(context.component.kind !== "button" && (phase === "hover" || phase === "click"))return {project:null,error:"此来源是按钮反馈，当前组件不支持该阶段；可试看取用结果，或改选适用的来源阶段。",id:"layout_1"};try{
  if(context.native){
   const project=readingObjectMotionPreviewProject(context.project,context.native.target,context.native.object,{[phase]:visualMotionCue(cue)},context.native.optionScope);
   return {project,error:"",id:context.component.id};
  }
  const {conditions:_conditions,...base}=context.component,component={...base,motion:{[phase]:visualMotionCue(cue)}},project=layoutComponentPreviewProject(context.project,{id:"component_motion_preview",name:component.name || "当前组件",surface:context.surface,component},context.surface,component.action),id=readWebPlayerAppearance(project)!.skin!.layout![context.surface]!.components[0]!.id;
  return {project,error:"",id};
 }catch(e){return {project:null,error:(e as Error).message,id:"layout_1"};}},[context,phase,cue]);
 return <section className="layout-motion-reuse-preview" aria-label="动效独立静音试看"><p><strong>{label}</strong> · {context.native ? "在真实阅读对象上演示所选阶段，其余阅读对象沿用当前外观。" : "当前组件单独展示，显示／启用条件不参与本次演示。"}外观草稿保持；按一轮播放，试播对象不执行页面动作。</p>{result.error && <p role="alert">{result.error}</p>}<PlayerSkinPreview key={serial} project={result.project} reader={context.reader} surface={context.native && webReadingObjectIsChoice(context.native.target)?"choice":context.surface} setSurface={()=>{}} fixedSurface fitHeight allowStop previewLabel={label} readingObject={context.native ? {target:context.native.target,state:"normal",motionPreview:{phase,serial},choiceScope:context.native.choiceScope,motionInstance:context.native.optionScope?choiceEffectBranches(context.project).find(branch=>branch.sceneId===context.native!.optionScope!.sceneId && branch.choiceId===context.native!.optionScope!.choiceId)?.options.findIndex(option=>option.id===context.native!.optionScope!.optionId):undefined} : undefined} componentState={context.native ? undefined : {componentId:result.id,state:"normal",motionPreview:{phase,serial}}}/></section>;
}
