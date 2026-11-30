import { WEB_NATIVE_REGION_SURFACES, WEB_READING_OBJECT_LABELS, webChoiceOptionScopeKey, type WebLayoutVisualState, type WebNativeObjectDescriptor, type WebNativeRegionSurface, type WebReadingLineScope, type WebReadingObjectTarget } from "@world-studio/project-domain";
import { choiceObjectSelection, type ChoiceObjectSelection } from "./choice-customization";
import type { AppearanceFlowLocation } from "./player-skin-preview";
import type { AppearanceFlowSample } from "@world-studio/player-shell";
import {isWebSaveButtonScope,WEB_SAVE_BUTTON_KINDS,WEB_SAVE_BUTTON_ACTIONS,webSaveButtonScopeKey,type WebSaveButtonScope} from "@world-studio/project-domain";
import { readNativeObjectDescriptor } from "./native-object-descriptor";

type ObjectIdentity =
  | {kind:"title"}
  | {kind:"toolbar"; target:"menu"|"artwork"}
  | {kind:"choice"; selection:ChoiceObjectSelection}
  | {kind:"reading"; target:WebReadingObjectTarget}
  | {kind:"native"; object:WebNativeObjectDescriptor; saveScope?:WebSaveButtonScope}
  | {kind:"container"; id:string}
  | {kind:"component"; id:string};

export type AppearanceFlowObject = ObjectIdentity & {readonly label:string;readonly state:WebLayoutVisualState};
export type AppearanceFlowPick = AppearanceFlowLocation & {readonly object?:AppearanceFlowObject};
export interface AppearanceFlowHit {readonly key:string;readonly object:AppearanceFlowObject;}
export function readAppearanceFlowSample(doc: Document | null): AppearanceFlowSample | undefined {
  const raw = doc?.querySelector<HTMLElement>("main.player-shell")?.dataset.appearanceFlowSample;
  if (raw) try { return JSON.parse(raw) as AppearanceFlowSample; } catch { return undefined; }
}
export type AppearanceFlowBatchKind = "reading" | "choice" | "toolbar" | "custom" | "save" | "saveObjects" | "native" | "layout";
export type AppearanceFlowBatchObject = Extract<AppearanceFlowObject, {kind:"choice"|"toolbar"|"component"|"native"}>;
export type AppearanceFlowLayoutSurface = "title" | "custom";
export type AppearanceFlowLayoutKind = "component" | "container";
export function isAppearanceFlowLayoutSurface(surface: AppearanceFlowLocation["surface"] | undefined): surface is AppearanceFlowLayoutSurface {
  return surface === "title" || surface === "custom";
}
export interface AppearanceFlowReadingContext {
  readonly line?: WebReadingLineScope;
  readonly choice?: { readonly sceneId: string; readonly choiceId: string };
}
export function readAppearanceFlowReadingContext(doc: Document | null): AppearanceFlowReadingContext {
  const data = doc?.querySelector<HTMLElement>("main.player-shell")?.dataset;
  const sceneId = data?.appearanceFlowSceneId;
  const textId = data?.appearanceFlowTextId;
  const choiceId = data?.appearanceFlowChoiceId;
  return {
    ...(sceneId && textId ? { line: { sceneId, textId } } : {}),
    ...(sceneId && choiceId ? { choice: { sceneId, choiceId } } : {}),
  };
}
export type AppearanceFlowNativeSurface = Exclude<WebNativeRegionSurface, "save">;
export const isAppearanceFlowNativeSurface = (surface: AppearanceFlowLocation["surface"] | undefined): surface is AppearanceFlowNativeSurface =>
  surface !== "save" && WEB_NATIVE_REGION_SURFACES.includes(surface as WebNativeRegionSurface);
const selector = "[data-title-start],[data-reading-toolbar-button],[data-choice-option-id],[data-reading-object],[data-native-object],[data-layout-component],[data-layout-container]";
const batchSelectors:Record<AppearanceFlowBatchKind,string> = {
  layout:"[data-layout-component],[data-layout-container]",
  reading:"[data-reading-object]",
  choice:"button[data-choice-option-id]",
  toolbar:'button[data-reading-toolbar-button="menu"],button[data-reading-toolbar-button="artwork"]',
  custom:'[data-layout-kind="button"] > button',
  save:"button[data-save-look-kind][data-save-look-action]",
  saveObjects:"[data-native-object][data-native-part]",
  native:"[data-native-object][data-native-part]",
};

function locate(element:HTMLElement,location:AppearanceFlowLocation):AppearanceFlowObject|undefined {
  const choice = element.closest<HTMLElement>("[data-choice-option-id]");
  const stateTarget=choice??element;
  const state:WebLayoutVisualState = stateTarget.matches(":disabled,[aria-disabled=true]") ? "disabled"
    : stateTarget.matches(":active") ? "pressed"
      : stateTarget.matches("[data-player-selected=true],[aria-pressed=true],[aria-selected=true]") ? "selected"
        : stateTarget.matches(":hover,:focus-visible") ? "hover" : "normal";
  const label=element.dataset.nativeLabel || element.getAttribute("aria-label") || element.textContent?.trim().replace(/\s+/gu," ").slice(0,44) || "组件";
  if (location.surface==="title" && element.hasAttribute("data-title-start")) return {kind:"title",label,state};
  if (location.surface==="choice" && choice) {
    const selection=choiceObjectSelection(element,element.dataset.readingObject==="choiceNumber"?"choiceNumber":"choice");
    if (selection) {
      const text = choice.querySelector(".player-typography-text");
      const optionText = text && [...text.childNodes].filter(node=>!(node.nodeType===1 && (node as Element).classList.contains("player-choice-disabled-reason")))
        .map(node=>node.textContent).join("").trim();
      const index=choice.dataset.choiceOptionIndex;
      const display=selection.target==="choiceNumber" && index ? `选项 ${index} 的编号`
        : selection.target==="choice" && optionText ? `${index?`${index}. `:""}${optionText.slice(0,44)}` : label;
      return {kind:"choice",selection,label:display,state};
    }
  }
  if (location.surface==="reading" || location.surface==="choice") {
    const target=element.dataset.readingToolbarButton;
    if(target==="menu"||target==="artwork")return {kind:"toolbar",target,label,state};
    const reading=element.dataset.readingObject as WebReadingObjectTarget|undefined;
    if(reading&&Object.hasOwn(WEB_READING_OBJECT_LABELS,reading))return {kind:"reading",target:reading,label:WEB_READING_OBJECT_LABELS[reading],state};
  }
  if (WEB_NATIVE_REGION_SURFACES.includes(location.surface as WebNativeRegionSurface)) {
    const object=readNativeObjectDescriptor(element);
    if(object){
      const saveScope={kind:element.dataset.saveLookKind,action:element.dataset.saveLookAction} as WebSaveButtonScope;
      return {kind:"native",object,label:object.label,state,
        ...(location.surface==="save"&&isWebSaveButtonScope(saveScope)?{saveScope}:{})};
    }
  }
  if (isAppearanceFlowLayoutSurface(location.surface) && element.dataset.layoutContainer)
    return {kind:"container",id:element.dataset.layoutContainer,label,state:"normal"};
  const componentId=element.closest<HTMLElement>("[data-layout-component]")?.dataset.layoutComponent;
  return componentId ? {kind:"component",id:componentId,label,state} : undefined;
}

function shown(element:HTMLElement, includeChoiceNumber = false) {
  const hiddenByAccessibility = (includeChoiceNumber && element.matches("[data-choice-number]") ? element.parentElement : element)?.closest("[aria-hidden=true]");
  return !!element.getClientRects().length && !element.closest("[hidden],[inert]") && !hiddenByAccessibility &&
    element.ownerDocument.defaultView?.getComputedStyle(element).visibility==="visible";
}

export function connectAppearanceFlowPicker(doc:Document,location:AppearanceFlowLocation,onHits:(hits:readonly AppearanceFlowHit[])=>void,onPick:(hit:AppearanceFlowHit)=>void,onCancel:()=>void,batch?:AppearanceFlowBatchKind) {
  const root=doc.querySelector("main.player-shell");
  if(!root)return ()=>{};
  const page = location.surface==="custom" ? [...root.querySelectorAll<HTMLDialogElement>("dialog[data-custom-page][open]")].find(element=>element.dataset.customPage===location.customPageId)
    : location.surface==="title" ? root
    : location.surface==="reading"||location.surface==="choice" ? root
      : root.querySelector(`[data-native-surface="${location.surface}"]`) ?? [...root.querySelectorAll<HTMLElement>('[role="dialog"]')].reverse().find(element=>shown(element));
  if(!page)return ()=>{};
  const native = isAppearanceFlowNativeSurface(location.surface) || location.surface === "save" && page.matches('[data-native-surface="save"]');
  const panel = location.galleryAssetId ? page.querySelector("[data-native-gallery-preview]") : page;
  if(!panel)return ()=>{};
  const nodes=new Map<HTMLElement,AppearanceFlowHit>();
  let lastHits="";
  const collect=()=>{
   const seen=new Set<HTMLElement>();
   const uniqueHits=new Map<string,AppearanceFlowHit>();
   let rebound=false;
   for(const element of panel.querySelectorAll<HTMLElement>(batch ? batchSelectors[batch] : selector)){
    if(!shown(element, !batch && location.surface==="choice") || (batch==="custom"||isAppearanceFlowLayoutSurface(location.surface))&&element.closest(".player-custom-list"))continue;
    if(location.surface==="title"&&!element.closest(".player-title-screen,.player-layout-components"))continue;
    if(native && element.closest("[data-native-surface]")!==page)continue;
    let object=locate(element,location);
    if(!object)continue;
    if(batch==="reading"&&object.kind!=="reading")continue;
    if(batch==="layout"&&object.kind!=="component"&&object.kind!=="container")continue;
    let key=String(seen.size);
    if(object.kind==="reading")key=`reading:${object.target}`;
    if(object.kind==="choice")key=`choice:${object.selection.target}:${encodeURIComponent(webChoiceOptionScopeKey(object.selection.scope))}`;
    if(object.kind==="component"||object.kind==="container")key=`${object.kind}:${encodeURIComponent(object.id)}`;
    if(native && object.kind==="native")key="object:"+object.object.id;
    if(batch==="save"){
      if(object.kind!=="native"||!object.saveScope)continue;
      const {kind,action}=object.saveScope;
      if(kind==="all"||action==="all")continue;
      key=webSaveButtonScopeKey(object.saveScope);
      object={...object,label:`${WEB_SAVE_BUTTON_KINDS[kind]}槽位 · ${WEB_SAVE_BUTTON_ACTIONS[action]}`};
    }
    const hit={key,object};
    rebound ||= !nodes.has(element);
    nodes.set(element,hit);seen.add(element);element.dataset.flowPickKey=key;
    if(!uniqueHits.has(key))uniqueHits.set(key,hit);
   }
   for(const element of nodes.keys()){
    if(!seen.has(element)){delete element.dataset.flowPickKey;delete element.dataset.flowPickSelected;nodes.delete(element);}
   }
   const hits=[...uniqueHits.values()];
   // Rebind selection outlines if the player replaced an element with the same identity.
   const key=JSON.stringify(hits);
   if(rebound||lastHits!==key){lastHits=key;onHits(hits);}
  };
  collect();
  const layout=isAppearanceFlowLayoutSurface(location.surface);
  const observer=native||layout||location.surface==="reading"||location.surface==="choice"?new MutationObserver(collect):undefined;
  observer?.observe(panel,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","inert","aria-hidden","data-native-object","data-layout-component","data-layout-container"]});
  let highlighted:HTMLElement|undefined;
  const mark=(next:HTMLElement|undefined)=>{highlighted?.removeAttribute("data-flow-pick-hover");highlighted=next;highlighted?.setAttribute("data-flow-pick-hover","");};
  const target=(event:Event)=>{
    for(const element of event.composedPath())if(nodes.has(element as HTMLElement))return element as HTMLElement;
    return undefined;
  };
  const pick=(event:Event)=>{
    event.preventDefault();event.stopImmediatePropagation();
    const element=target(event);
    if(!element)return;
    const hit=nodes.get(element),object=locate(element,location);
    if(hit&&object)onPick({...hit,object:batch==="save"?{...object,label:hit.object.label}:object});
  };
  const keyboard=(event:KeyboardEvent)=>{
    if(event.key==="Escape"){event.preventDefault();event.stopImmediatePropagation();onCancel();}
    else if(event.key==="Enter"||event.key===" ")pick(event);
    else if(event.key!=="Tab"){event.preventDefault();event.stopImmediatePropagation();}
  };
  const pointer=(event:PointerEvent)=>{
    event.stopImmediatePropagation();
    const element=target(event);
    if (element && native) event.preventDefault();
    if (element?.matches(":disabled")) pick(event);
  };
  const move=(event:PointerEvent)=>mark(target(event));
  const leave=()=>mark(undefined);
  const style=doc.createElement("style");
  style.textContent="[data-flow-pick-hover],[data-flow-pick-selected]{outline:3px solid #b9a1ff!important;outline-offset:3px!important;cursor:crosshair!important}"
    +(layout?"[data-flow-pick-key][data-layout-component],[data-flow-pick-key][data-layout-container]{pointer-events:auto!important}":"");
  doc.head.append(style);
  doc.addEventListener("click",pick,true);
  doc.addEventListener("keydown",keyboard,true);
  doc.addEventListener("pointerdown",pointer,true);
  doc.addEventListener("pointermove",move,true);
  doc.addEventListener("pointerleave",leave);
  return ()=>{
    observer?.disconnect();
    mark(undefined);style.remove();
    for(const element of nodes.keys()){delete element.dataset.flowPickKey;delete element.dataset.flowPickSelected;}
    doc.removeEventListener("click",pick,true);doc.removeEventListener("keydown",keyboard,true);
    doc.removeEventListener("pointerdown",pointer,true);doc.removeEventListener("pointermove",move,true);doc.removeEventListener("pointerleave",leave);
  };
}
