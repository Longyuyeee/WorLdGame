import {webLayoutSizingRules,webLayoutWidthMode} from '@world-studio/project-domain';
import {webLayoutContainerAncestors,webLayoutContainerOwner} from '@world-studio/project-domain';
import {flattenLayoutContainers,layoutBoxFromRect,resolveLayoutContainers} from '@world-studio/player-shell/layout';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { WEB_READING_VIEWPORT_REGIONS, webLayoutIsPanel, webLayoutRegionNames, type WebLayoutBox, type WebLayoutSurface, type WebLayoutViewportSize, type WebPageLayout, type WebLayoutVisualState } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { layoutComponentVisible, layoutMinimum, resolvePlayerLayout,resolveCustomPageLayout, type LayoutRect } from "@world-studio/player-shell/layout";
import { gestureLayoutBox, repairLayoutTarget, replaceLayoutBox, selectedLayoutBox, type LayoutDevice } from "./player-layout-edit";
import "./styles/player-layout-canvas.css";
import { componentLabel } from "./layout-component-authoring";
import { layoutSelectionBounds, moveLayoutSelection } from "./layout-multi-edit";
import type { PageObjectWorkbenchBinding } from './page-object-workbench';

export interface LayoutEditorBinding {readonly nativeContentScope?:import('@world-studio/project-domain').WebNativeContentScope|undefined; readonly onNativeObjects?:((rows:readonly import('@world-studio/project-domain').WebNativeObjectDescriptor[])=>void)|undefined; readonly customPageId?:string;
  readonly nativeSizing?:{screens:import('@world-studio/project-domain').WebPlayerScreens;onChange:(screens:import('@world-studio/project-domain').WebPlayerScreens)=>void}|undefined;
  readonly containersOnly?:boolean;readonly componentsOnly?:boolean;
  readonly titlePresetRegions?: boolean;
  readonly objectWorkbench?: PageObjectWorkbenchBinding | undefined;
  readonly highlightOnly?: boolean | undefined;
  readonly selectionOnly?:boolean|undefined;
  readonly renderedSelection?:readonly string[]|undefined;
  readonly onExitPresetPicking?: (() => void) | undefined;
  readonly moveOnly?:boolean|undefined;
  readonly nativeBatch?:{selected:readonly string[];allowed?:readonly string[]|undefined;onToggle:(id:string)=>void;focusRequest:number;showSelection:boolean;focused?:string|undefined}|undefined;
  readonly editing?:boolean;readonly onEditingChange?:((editing:boolean)=>void)|undefined;
  readonly deviceScoped?:boolean;
  readonly viewportScoped?:boolean;
  readonly surface: WebLayoutSurface; readonly page: WebPageLayout; readonly selection: string; readonly device: LayoutDevice;
  readonly onSelect: (target: string) => void; readonly onDevice: (device: LayoutDevice) => void; readonly onChange: (page: WebPageLayout) => void;
  readonly nativeGroupComparison?:boolean;
  readonly onTakePreset?: ((target: string, trigger: HTMLButtonElement) => void) | undefined;
  readonly onTakeButtonStyles?: ((ids: readonly string[]) => void) | undefined;
  readonly visualState?: WebLayoutVisualState;
  readonly exitPreview?: number | undefined;
  readonly emphasisPreview?: number | undefined;
  readonly triggerTest?: boolean | undefined;
  readonly motionPreview?: LayoutMotionPreview | undefined;
  readonly batchSelection?: readonly string[] | undefined;
  readonly onBatchSelection?: ((ids: readonly string[] | undefined) => void) | undefined;
  readonly onRenderedContainers?:((rows:Readonly<Record<string,LayoutRect>>)=>void)|undefined;
  readonly onArea?: ((area: LayoutRect | null) => void) | undefined;
}
export interface LayoutFrameGeometry { readonly area: LayoutRect; readonly left: number; readonly top: number;readonly containerScroll?:Readonly<Record<string,{left:number;top:number}>>;readonly renderedComponents?:Readonly<Record<string,LayoutRect>>;readonly renderedContainers?:Readonly<Record<string,LayoutRect>>; readonly renderedRegions?: Readonly<Record<string, LayoutRect>>; }
export type LayoutIssueLocation = {id:string;viewport:WebLayoutViewportSize} &
  ({kind:"container"} | {kind:"component";stack?:readonly string[]} | {kind:"viewport";ruleId:string});
export type LayoutIssueNavigation = {canOpen:(location:LayoutIssueLocation)=>boolean;onOpen:(location:LayoutIssueLocation,trigger:HTMLButtonElement)=>void};

function visibleComponentRect(element: HTMLElement, scope?: Element, clipContainers?: string[]): LayoutRect {
  const rect = element.getBoundingClientRect();
  let { left, top, right, bottom } = rect;
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const style = parent.ownerDocument.defaultView!.getComputedStyle(parent);
    const bounds = parent.getBoundingClientRect();
    const beforeWidth=Math.max(0,right-left),beforeHeight=Math.max(0,bottom-top);
    if (style.overflowX && style.overflowX !== "visible") {
      left = Math.max(left, bounds.left + parent.clientLeft);
      right = Math.min(right, bounds.left + parent.clientLeft + parent.clientWidth);
    }
    if (style.overflowY && style.overflowY !== "visible") {
      top = Math.max(top, bounds.top + parent.clientTop);
      bottom = Math.min(bottom, bounds.top + parent.clientTop + parent.clientHeight);
    }
    if (clipContainers && parent.dataset.layoutContainer && (Math.max(0,right-left)<beforeWidth-1 || Math.max(0,bottom-top)<beforeHeight-1)) {
      clipContainers.push(parent.dataset.layoutContainer);
    }
    if (parent === scope) break;
  }
  return { left, top, width: right - left, height: bottom - top };
}

function previewScrollHit(frame: HTMLIFrameElement | null | undefined, x: number, y: number) {
  const document = frame?.contentDocument;
  if (!frame || !document) return;
  const rect = frame.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const scaleX = frame.clientWidth / rect.width, scaleY = frame.clientHeight / rect.height;
  const hit = document.elementFromPoint((x - rect.left) * scaleX, (y - rect.top) * scaleY);
  if (hit) return { hit, scaleX, scaleY };
}

function scrollPreviewFrom(hit: Element, dx: number, dy: number, mode = 0) {
  const document = hit.ownerDocument, view = document.defaultView;
  if (!view) return false;
  const scrollable = (overflow: string) => overflow === "auto" || overflow === "scroll";
  let handled = false;
  for (let element: Element | null = hit; element && (dx || dy); element = element.parentElement) {
    const style = view.getComputedStyle(element);
    const root = element === document.scrollingElement;
    const beforeX = element.scrollLeft, beforeY = element.scrollTop;
    if (dx && element.scrollWidth > element.clientWidth && (scrollable(style.overflowX) || root && style.overflowX === "visible")) {
      element.scrollLeft += dx * (mode === 1 ? 16 : mode === 2 ? element.clientWidth : 1);
      if (element.scrollLeft !== beforeX || style.overscrollBehaviorX !== "auto") { dx = 0; handled = true; }
    }
    if (dy && element.scrollHeight > element.clientHeight && (scrollable(style.overflowY) || root && style.overflowY === "visible")) {
      element.scrollTop += dy * (mode === 1 ? 16 : mode === 2 ? element.clientHeight : 1);
      if (element.scrollTop !== beforeY || style.overscrollBehaviorY !== "auto") { dy = 0; handled = true; }
    }
  }
  return handled;
}

function scrollPreviewAtPointer(frame: HTMLIFrameElement, event: WheelEvent) {
  if (event.ctrlKey || event.metaKey) return;
  const start = previewScrollHit(frame, event.clientX, event.clientY);
  if (!start) return;
  const { deltaX, deltaY, deltaMode } = event;
  const horizontal = event.shiftKey && !deltaX;
  if (scrollPreviewFrom(start.hit, horizontal ? deltaY : deltaX, horizontal ? 0 : deltaY, deltaMode)) event.preventDefault();
}

type PreviewComponentScope = { surface: WebLayoutSurface; customPageId?: string | undefined };

function findPreviewComponent(frame: HTMLIFrameElement | null | undefined, binding: PreviewComponentScope, id: string) {
  const selector = binding.customPageId ? `[data-custom-page-canvas="${CSS.escape(binding.customPageId)}"]`
    : webLayoutIsPanel(binding.surface) ? `[data-layout-panel-surface="${binding.surface}"]` : ".player-stage";
  const scope = frame?.contentDocument?.querySelector(selector);
  const target = [...scope?.querySelectorAll<HTMLElement>(`[data-layout-component="${CSS.escape(id)}"]`) ?? []]
    .find(element => !element.closest("[data-layout-measuring]"));
  return { scope, target };
}

// Move the minimum distance needed to show an entire object where it fits.
function revealOffset(start: number, end: number, near: number, far: number) {
  if (end - start <= far - near) return start < near ? start - near : Math.max(0, end - far);
  if (start <= near && end >= far) return 0;
  return start > near ? start - near : end - far;
}

export function revealPreviewComponent(frame: HTMLIFrameElement | null | undefined, binding: PreviewComponentScope, id: string) {
  const document = frame?.contentDocument, view = document?.defaultView;
  if (!document || !view) return;
  const { target } = findPreviewComponent(frame, binding, id);
  if (!target) return;
  for (let parent = target.parentElement; parent; parent = parent.parentElement) {
    const style = view.getComputedStyle(parent);
    const box = parent.getBoundingClientRect(), rect = target.getBoundingClientRect();
    const left = box.left + parent.clientLeft, top = box.top + parent.clientTop;
    const right = left + parent.clientWidth, bottom = top + parent.clientHeight;
    const root = parent === document.scrollingElement;
    if (style.overflowX === "auto" || style.overflowX === "scroll" || root && style.overflowX === "visible") {
      parent.scrollLeft += revealOffset(rect.left, rect.right, left, right);
    }
    if (style.overflowY === "auto" || style.overflowY === "scroll" || root && style.overflowY === "visible") {
      parent.scrollTop += revealOffset(rect.top, rect.bottom, top, bottom);
    }
  }
  return target;
}

export function inspectPreviewComponent(frame: HTMLIFrameElement, binding: PreviewComponentScope, id: string) {
  const { scope, target } = findPreviewComponent(frame, binding, id);
  if (!scope || !target) return { visibility: "missing" as const };
  const clipContainers:string[]=[];
  const rect = target.getBoundingClientRect(), visible = visibleComponentRect(target,undefined,clipContainers);
  const left = Math.max(0, visible.left), top = Math.max(0, visible.top);
  const width = Math.min(frame.clientWidth, visible.left + visible.width) - left;
  const height = Math.min(frame.clientHeight, visible.top + visible.height) - top;
  const visibility = width <= 0 || height <= 0 ? "outside" : width < rect.width - 1 || height < rect.height - 1 ? "partial" : "visible";
  const control = target.querySelector("button")?.getBoundingClientRect();
  const x=control&&Math.max(left,control.left),y=control&&Math.max(top,control.top);
  const right=control&&Math.min(left+width,control.right),bottom=control&&Math.min(top+height,control.bottom);
  const coveredBy = new Set<string>();
  if(x!==undefined&&y!==undefined&&right!==undefined&&bottom!==undefined&&right>x&&bottom>y){
    const doc=target.ownerDocument, pointX=(x+right)/2, pointY=(y+bottom)/2;
    const hits=doc.elementsFromPoint?.(pointX,pointY)??[doc.elementFromPoint?.(pointX,pointY)];
    const targetIndex=hits.findIndex(hit=>hit&&target.contains(hit));
    // If the target cannot receive pointer hits, the first hit is all we can
    // attribute to the obstruction. Lower elements may be behind the target.
    for(const hit of hits.slice(0,targetIndex<0?1:targetIndex)){
      const component=hit?.closest<HTMLElement>("[data-layout-component]");
      if(component?.dataset.layoutComponent&&scope.contains(component)&&!component.closest("[data-layout-measuring]")){
        coveredBy.add(component.dataset.layoutComponent);
      }
    }
  }
  return { visibility, stateName: target.dataset.layoutAppearanceState, coveredBy:[...coveredBy], clipContainers };
}

function useFrameGeometry(frame: RefObject<HTMLIFrameElement | null>, revision: number, binding: LayoutEditorBinding, enabled: boolean) {
  const [geometry, setGeometry] = useState<LayoutFrameGeometry | null>(null);
  const presetPicking = !!binding.onExitPresetPicking;
  const clipSelection = presetPicking || !!binding.renderedSelection || !!binding.highlightOnly;
  const titlePresetRegions = !!binding.titlePresetRegions;
  const readingRegions = binding.surface === 'reading' && !!binding.objectWorkbench;
  const pickerScroll = useRef<{ key: string; scope: Element; offsets: LayoutFrameGeometry["containerScroll"] } | null>(null);
  const pickerKey = `${binding.surface}:${binding.customPageId ?? ""}:${binding.device}`;
  useEffect(() => { setGeometry(null); }, [binding.surface,binding.customPageId, binding.device, enabled]);
  useEffect(() => {
    if (!presetPicking) pickerScroll.current = null;
    if (!enabled) return;
    const document = frame.current?.contentDocument;
    const documentElement=document?.documentElement;if (!document||!documentElement) return;
    let observedStage: HTMLElement | null = null, observedSafe: HTMLElement | null = null;
    let scheduled=0;
    const schedule=()=>{if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;measure();});};
    const view=document.defaultView;
    const resize = typeof view?.ResizeObserver === "undefined" ? null : new view.ResizeObserver(schedule);
    const measure = () => {
      const rendered=(scope:Element,left=0,top=0)=>{
       const containers = [...scope.querySelectorAll<HTMLElement>("[data-layout-container]")]
         .filter(element => !element.closest("[data-layout-measuring]"));
       const previous = pickerScroll.current;
       if (presetPicking && previous?.key === pickerKey && previous.scope !== scope) {
         for (const container of containers) {
           const offset = previous.offsets?.[container.dataset.layoutContainer!];
           if (offset) { container.scrollTop = offset.top; container.scrollLeft = offset.left; }
         }
       }
       const containerScroll = Object.fromEntries(containers.map(element => [element.dataset.layoutContainer!, { left: element.scrollLeft, top: element.scrollTop }]));
       if (presetPicking) pickerScroll.current = { key: pickerKey, scope, offsets: containerScroll };
       const rects=(attribute:string)=>Object.fromEntries([...scope.querySelectorAll<HTMLElement>('['+attribute+']')].filter(el=>!el.closest('[data-layout-measuring]')).map(el=>{const r=clipSelection&&attribute==="data-layout-component"?visibleComponentRect(el,scope):el.getBoundingClientRect();return [el.getAttribute(attribute)!,{left:r.left-left,top:r.top-top,width:r.width,height:r.height}];}));
       return {renderedComponents:rects('data-layout-component'),renderedContainers:rects('data-layout-container'),containerScroll};
      };
      if(binding.customPageId){const canvas=document.querySelector<HTMLElement>('[data-custom-page-canvas]');if(!canvas||canvas.dataset.customPageCanvas!==binding.customPageId){if(binding.highlightOnly)setGeometry(null);return;}if(observedSafe!==canvas){resize?.disconnect();resize?.observe(canvas);observedSafe=canvas;}const rect=canvas.getBoundingClientRect();const next={area:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},left:0,top:0,...rendered(canvas)};setGeometry(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);return;}
      if (webLayoutIsPanel(binding.surface)) {
        const probe = document.querySelector<HTMLElement>(`.player-panel-layout-safe[data-layout-surface="${binding.surface}"]`);
        const panel = document.querySelector<HTMLElement>(`[data-layout-panel-surface="${binding.surface}"]`);
        if (!probe || !panel) { if(binding.highlightOnly)setGeometry(null); return; }
        if (observedSafe !== probe) { resize?.disconnect(); resize?.observe(probe); observedSafe = probe; }
        const rect = probe.getBoundingClientRect();
        const next = { area: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, left: 0, top: 0,...rendered(panel) };
        setGeometry(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
        return;
      }
      const stage = document.querySelector<HTMLElement>(".player-stage"), safe = document.querySelector<HTMLElement>(".player-layout-safe"), root = document.querySelector("main.player-shell");
      const surfaceElement = document.querySelector<HTMLElement>(binding.surface === "title" ? ".player-title-screen" : ".player-dialogue, .player-choice");
      if (!stage || !root || !surfaceElement || (!safe && !((presetPicking || binding.highlightOnly) && (titlePresetRegions || readingRegions)))) {
        if(binding.highlightOnly)setGeometry(null);
        return;
      }
      if (observedStage !== stage || observedSafe !== safe) {
        resize?.disconnect(); resize?.observe(stage); if (safe) resize?.observe(safe);
        if (titlePresetRegions || readingRegions) resize?.observe(surfaceElement);
        observedStage = stage; observedSafe = safe;
      }
      const rect = stage.getBoundingClientRect();
      const left = rect.left + stage.clientLeft, top = rect.top + stage.clientTop;
      const renderedRegions: Record<string, LayoutRect> = {};
      if ((presetPicking || binding.highlightOnly) && (titlePresetRegions || readingRegions)) {
        const selectors = titlePresetRegions
          ? { primary: '.player-title-screen h1', secondary: '.player-title-screen [data-title-start]' }
          : { primary: '.player-dialogue, .player-choice', secondary: '.player-compact-toolbar' };
        for (const [id, selector] of Object.entries(selectors)) {
          const element = stage.querySelector<HTMLElement>(selector);
          if (!element) continue;
          const hit = visibleComponentRect(element, stage);
          if (hit.width > 0 && hit.height > 0) renderedRegions[id] = { ...hit, left: hit.left - left, top: hit.top - top };
        }
      }
      // Coordinates are local to the same positioned stage used by the formal Player.
      const area = safe ? { left: safe.offsetLeft, top: safe.offsetTop, width: safe.clientWidth, height: safe.clientHeight }
        : { left: 0, top: 0, width: stage.clientWidth, height: stage.clientHeight };
      const next = { area, left, top, renderedRegions, ...rendered(stage,left,top) };
      setGeometry(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
    };
    measure();document.addEventListener('scroll',schedule,true);
    const mutation = new MutationObserver(schedule);
    mutation.observe(documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-layout-title", "data-layout-reading", "data-panel-layout", "style", "data-layout-content-height"] });
    return () => {document.removeEventListener('scroll',schedule,true); resize?.disconnect(); mutation.disconnect(); cancelAnimationFrame(scheduled); };
  }, [frame, revision, binding.surface,binding.customPageId, binding.device, binding.page.inset, binding.highlightOnly, enabled, presetPicking, clipSelection, pickerKey, titlePresetRegions, readingRegions]);
  return enabled ? geometry : null;
}
export function PlayerLayoutCanvas({ binding, frame, host, revision, scale, editing = true, geometryEnabled = true, pickerControls }: { binding: LayoutEditorBinding; frame: RefObject<HTMLIFrameElement | null>; host: RefObject<HTMLDivElement | null>; revision: number; scale: number; editing?: boolean; geometryEnabled?: boolean; pickerControls?: HTMLElement | null | undefined }) {
  const geometry = useFrameGeometry(frame, revision, binding, geometryEnabled);
  useEffect(() => { binding.onArea?.(geometry?.area ?? null); }, [geometry, binding.onArea]);
  useEffect(()=>{binding.onRenderedContainers?.(geometry?.renderedContainers??{});},[geometry?.renderedContainers,binding.onRenderedContainers]);
  if (binding.highlightOnly) {
    const rect = geometry?.renderedRegions?.[binding.selection] ?? geometry?.renderedComponents?.[binding.selection];
    if (!rect || !geometry || !host.current || rect.width <= 0 || rect.height <= 0) return null;
    return createPortal(<div className="page-object-outline" aria-hidden="true" data-page-object-outline={binding.selection}
      style={{left:(geometry.left+rect.left)*scale,top:(geometry.top+rect.top)*scale,width:rect.width*scale,height:rect.height*scale}}/>,host.current);
  }
  if (!geometryEnabled || (!editing && !binding.selectionOnly) || (binding.selection.startsWith('native_') && !binding.onExitPresetPicking)) return null;
  return geometry && host.current ? <LayoutCanvasEditor key={`${binding.surface}:${binding.customPageId??""}:${binding.device}`} binding={binding} geometry={geometry} scale={scale} host={host.current} previewFrame={frame} pickerControls={pickerControls} /> : <p role="status">正在等待真实播放器的布局。尚无正文时，请先写一段对白再编辑阅读页。</p>;
}

interface Gesture {
  readonly pointer: number; readonly target: string; readonly x: number; readonly y: number;
  readonly box: WebLayoutBox; readonly resize: boolean; readonly key: string; readonly area: LayoutRect; readonly scale: number;
  readonly batch?: readonly string[];
}
export function LayoutCanvasEditor({ binding, geometry, scale, host, previewFrame, pickerControls }: { binding: LayoutEditorBinding; geometry: LayoutFrameGeometry; scale: number; host: HTMLElement; previewFrame?: RefObject<HTMLIFrameElement | null>; pickerControls?: HTMLElement | null | undefined }) {
  const { page, surface, device, onSelect, onChange } = binding;
  const compact = device === "mobile", { area } = geometry;
  const selection = selectedLayoutBox(page, surface, device, binding.selection) ? binding.selection : "primary";
  const [transient, setTransient] = useState<WebPageLayout | null>(null), [message, setMessage] = useState("");
  const drag = useRef<Gesture | null>(null);
  const pointerFocus = useRef(false);
  const multi = binding.batchSelection !== undefined && !!binding.onBatchSelection, batchIds = binding.batchSelection?.filter(id => (binding.containersOnly ? page.containers : page.components)?.some(row => row.id === id)) ?? [];
  const layer = useRef<HTMLDivElement>(null), pageKey = JSON.stringify(page);
  const presetPicking = !!binding.onExitPresetPicking;
  const liveSelection = presetPicking || !!binding.renderedSelection;
  const swipe = useRef<{ pointer: number; x: number; y: number; hit: Element; scaleX: number; scaleY: number } | null>(null);
  const suppressTap = useRef(false);
  useEffect(() => {
    const canvas = layer.current;
    if (!liveSelection || !canvas || !previewFrame) return;
    const wheel = (event: WheelEvent) => {
      if (previewFrame.current) scrollPreviewAtPointer(previewFrame.current, event);
    };
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => canvas.removeEventListener("wheel", wheel);
  }, [liveSelection, previewFrame]);
  const working = transient ?? page;
  const layout = binding.customPageId?resolveCustomPageLayout(working,area,compact):resolvePlayerLayout(working, surface, area, compact);
  const cancel = () => { drag.current = null; setTransient(null); };
  useEffect(() => { cancel(); }, [pageKey, area.left, area.top, area.width, area.height, scale]);
  useEffect(() => {
    const onBlur = () => cancel(), onVisibility = () => { if (document.hidden) cancel(); };
    window.addEventListener("blur", onBlur); document.addEventListener("visibilitychange", onVisibility);
    return () => { window.removeEventListener("blur", onBlur); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);
  const names = binding.viewportScoped ? WEB_READING_VIEWPORT_REGIONS : webLayoutRegionNames(surface);
  const name = (target: string) => target === "primary" || target === "secondary" ? names[target] : page.containers?.find(c=>c.id===target)?.name??componentLabel(page.components.find(row => row.id === target)!);
  const minimum = (target: string):readonly[number,number] => page.containers?.some(c=>c.id===target)?[24,24]:layoutMinimum(surface, target, page.components.find(row => row.id === target)?.kind);
  const choose = (target: string, focus = false) => {
    cancel(); onSelect(target);
    if (focus) layer.current?.querySelector<HTMLButtonElement>(`[data-layout-handle="${target}"]`)?.focus();
  };
  const transformBox=(target:string,box:WebLayoutBox,dx:number,dy:number,resize:boolean)=>{const container=flattenLayoutContainers(resolveLayoutContainers(page,area,compact,surface)).find(c=>c.definition.id===target);const actual=geometry.renderedContainers?.[target]??geometry.renderedComponents?.[target];if(!container&&!actual)return gestureLayoutBox(box,area,minimum(target),dx,dy,resize);const r=actual??container!.rect,next=resize?{...r,width:Math.max(24,r.width+dx),height:Math.max(24,r.height+dy)}:{...r,left:r.left+dx,top:r.top+dy},inverse=layoutBoxFromRect(box,next,area);return resize?inverse:{...inverse,width:box.width,height:box.height};};
  const contentSized=(id:string)=>{const container=page.containers?.find(c=>c.id===id);if(container&&webLayoutWidthMode(compact?container.mobile??container.desktop:container.desktop)!=='box')return true;const component=page.components.find(c=>c.id===id);const rules=component&&webLayoutSizingRules(component,compact);return !!rules&&(rules.heightMode==='content'||webLayoutWidthMode(rules)!=='box');};
  const begin = (event: ReactPointerEvent<HTMLButtonElement>, target: string, resize: boolean) => {
    if (event.button !== 0 || event.isPrimary === false || drag.current || resize&&binding.moveOnly) return;
    const focus = () => { pointerFocus.current = true; try { event.currentTarget.focus(); } finally { pointerFocus.current = false; } };
    if (!resize && (event.ctrlKey || event.metaKey) && binding.onBatchSelection && page.components.some(row => row.id === target)) {
      event.preventDefault(); event.stopPropagation(); cancel(); focus();
      const ids = multi ? batchIds : page.components.some(row => row.id === selection) ? [selection] : [];
      binding.onBatchSelection(ids.includes(target) ? ids.filter(id => id !== target) : [...ids, target]); return;
    }
    if(resize&&contentSized(target)){event.preventDefault();setMessage('此对象按内容撑高或自动分配宽度，请在尺寸规则中切回固定模式后缩放。');return;}
    if(webLayoutContainerOwner(page,target,true,device)){event.preventDefault();onSelect(target);setMessage("此组件由容器自动排版，请打开所属容器调整。");return;}
    if (page.components.find(row => row.id === target)?.locked) { event.preventDefault(); if (!multi) onSelect(target); setMessage("所选组件位置已锁定，请先在图层中解锁。"); return; }
    const box = selectedLayoutBox(page, surface, device, target);
    if (!box) return;
    event.preventDefault(); event.stopPropagation(); if (!multi || !batchIds.includes(target)) onSelect(target); focus();
    drag.current = { pointer: event.pointerId, target, x: event.clientX, y: event.clientY, box, resize, key: pageKey, area, scale, ...(multi && batchIds.includes(target) ? { batch: batchIds } : {}) };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setMessage("");
  };
  const nextBox = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const gesture = drag.current;
    if (!gesture || event.pointerId !== gesture.pointer || gesture.key !== pageKey) return null;
    const dx = (event.clientX - gesture.x) / gesture.scale, dy = (event.clientY - gesture.y) / gesture.scale;
    return { gesture, page: gesture.batch && !gesture.resize ? moveLayoutSelection(page, surface, device, gesture.batch, gesture.area, dx, dy) : replaceLayoutBox(page, surface, device, gesture.target, transformBox(gesture.target,gesture.box,dx,dy,gesture.resize)) };
  };
  const finish = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const next = nextBox(event); cancel();
    if (next && Math.hypot(event.clientX - next.gesture.x, event.clientY - next.gesture.y) >= 2 && JSON.stringify(next.page) !== pageKey) {
      onChange(next.page);
      setMessage(binding.viewportScoped ? "布局已写入本条画幅规则。可继续调整，采用后才进入外观草稿。" : "布局已写入外观草稿，可一次撤销。尚未应用或保存工程。");
    }
  };
  const position = (rect: LayoutRect): CSSProperties => ({ left: (geometry.left + rect.left) * scale, top: (geometry.top + rect.top) * scale, width: rect.width * scale, height: rect.height * scale });
  const targets = binding.containersOnly?flattenLayoutContainers(resolveLayoutContainers(working,area,compact,surface)).map(c=>({id:c.definition.id,rect:c.rect})):layout ? [{ id: "primary", rect: layout.requested.primary }, { id: "secondary", rect: layout.requested.secondary }, ...layout.components.map(row => ({ id: row.component.id, rect: row.rect }))] : [];
  const visibleTargets=targets.map(row=>{const actual=geometry.renderedContainers?.[row.id]??geometry.renderedComponents?.[row.id];if(actual&&!transient)return {...row,rect:actual};const offsets=webLayoutContainerAncestors(working,row.id).map(c=>geometry.containerScroll?.[c.id]);return {...row,rect:{...row.rect,left:row.rect.left-offsets.reduce((n,s)=>n+(s?.left??0),0),top:row.rect.top-offsets.reduce((n,s)=>n+(s?.top??0),0)}};});
  const selectedComponent = page.components.find(row => row.id === selection), hidden = !!selectedComponent && !layoutComponentVisible(selectedComponent, compact);
  useEffect(() => { setMessage(""); }, [selection, selectedComponent?.locked]);
  const issuesKey = JSON.stringify(layout?.issues ?? []);
  const batchBounds = multi && batchIds.length > 1 ? layoutSelectionBounds(visibleTargets.filter(row => batchIds.includes(row.id)).map(row => row.rect)) : null;
  // Candidate search is bounded but need not repeat for every pointer pixel.
  const repairs = useMemo(() => [...layout?.issues ?? []].filter(issue=>!binding.componentsOnly||page.components.some(row=>row.id===issue.target)).sort((a, b) => Number(b.reason === "overlap") - Number(a.reason === "overlap")).filter((issue, index, rows) => rows.findIndex(other => other.target === issue.target) === index).map(issue => ({ issue, next: repairLayoutTarget(page, surface, device, issue.target, area) })), [pageKey, issuesKey, area.left, area.top, area.width, area.height, device, surface,binding.componentsOnly]);
  const presetButton = (id: string) => binding.onTakePreset && <button type="button" className="skin-layout-preset" data-layout-preset={id}
    aria-label={`舞台取用${binding.containersOnly ? "容器" : ""}预设：${name(id)}`}
    onClick={event => binding.onTakePreset?.(id, event.currentTarget)}>预设</button>;
  const batchPreset = (label: string) => binding.onTakePreset && <button type="button" className="skin-layout-preset skin-layout-batch-preset"
    aria-label={label} onClick={event=>binding.onTakePreset?.("batch_presets",event.currentTarget)}>取用预设</button>;
  const pickTargets = liveSelection
    ? [...(binding.componentsOnly ? [] : Object.entries(geometry.renderedRegions ?? {}).map(([id, rect])=>({ id, rect }))), ...page.components.flatMap(component => {
      const rect = geometry.renderedComponents?.[component.id];
      return rect && rect.width > 0 && rect.height > 0 && (!binding.renderedSelection || binding.renderedSelection.includes(component.id)) ? [{ id: component.id, rect }] : [];
    })]
    : visibleTargets.filter(row=>binding.containersOnly||page.components.some(component=>component.id===row.id));
  const selectedContainerTarget = binding.containersOnly && !multi && pickTargets.find(row => row.id === binding.selection);
  if(binding.selectionOnly){
    const pick = (id:string) => {
      onSelect(id);
      if(binding.onBatchSelection)binding.onBatchSelection(batchIds.includes(id)?batchIds.filter(value=>value!==id):[...batchIds,id]);
    };
    const choices = presetPicking && pickerControls
      ? pickTargets
      : [];
    return <>{pickerControls && choices.length > 0 && createPortal(<label className="skin-layout-picker-choice">{binding.titlePresetRegions && !binding.componentsOnly ? "画面对象" : "画面组件"}
      <select value={!multi&&choices.some(row => row.id === binding.selection) ? binding.selection : ""} onChange={event => {
        const id = event.currentTarget.value;
        revealPreviewComponent(previewFrame?.current, binding, id);
        pick(id);
      }}>
        <option value="" disabled>{multi?"加入或移除组件":"选择当前画幅中的组件"}</option>
        {choices.map(row => <option key={row.id} value={row.id}>{name(row.id)}{multi&&batchIds.includes(row.id)?"（已选）":""}</option>)}
      </select>
    </label>, pickerControls)}
    {createPortal(<div ref={layer} className="skin-layout-canvas" data-selection-only="true" data-preset-picking={liveSelection || undefined} role="group"
    onPointerDown={event=>{
      if(!liveSelection||!event.isPrimary)return;
      suppressTap.current=false;
      if(event.pointerType!=="touch")return;
      const start=previewScrollHit(previewFrame?.current,event.clientX,event.clientY);
      if(start)swipe.current={...start,pointer:event.pointerId,x:event.clientX,y:event.clientY};
    }}
    onPointerMove={event=>{
      const start=swipe.current;
      if(start?.pointer!==event.pointerId)return;
      const dx=start.x-event.clientX,dy=start.y-event.clientY;
      if(!suppressTap.current&&Math.hypot(dx,dy)<6)return;
      if(!suppressTap.current)event.currentTarget.setPointerCapture?.(event.pointerId);
      suppressTap.current=true;
      event.preventDefault();
      scrollPreviewFrom(start.hit,dx*start.scaleX,dy*start.scaleY);
      start.x=event.clientX;
      start.y=event.clientY;
    }}
    onPointerUp={event=>{if(swipe.current?.pointer===event.pointerId)swipe.current=null;}}
    onPointerCancel={event=>{if(swipe.current?.pointer===event.pointerId)swipe.current=null;}}
    onClickCapture={event=>{
      if(!suppressTap.current||event.detail===0)return;
      suppressTap.current=false;
      event.preventDefault();
      event.stopPropagation();
    }}
    aria-label={binding.containersOnly ? "真实预览容器选择画布" : "真实预览组件选择画布"} onKeyDown={event=>{
      if(event.key==="Escape"&&binding.onExitPresetPicking){event.preventDefault();event.stopPropagation();binding.onExitPresetPicking();}
    }}>
    {binding.containersOnly && batchBounds && <div className="skin-layout-selection-bounds" aria-label="容器多选共同边界"
      style={{...position(batchBounds),zIndex:10}}><span>多选{batchIds.length}个容器</span>{batchPreset("舞台为容器选区取用预设")}</div>}
    {pickTargets.map(({id,rect})=>{
      const selected=multi?batchIds.includes(id):selection===id;
      return <div className="skin-layout-outline" key={id} data-selected={selected} style={binding.containersOnly ? {...position(rect),zIndex:1+webLayoutContainerAncestors(page,id).length} : position(rect)}>
        <button type="button" aria-label={`${binding.onExitPresetPicking ? "选择" : "共同选择"}画面${binding.containersOnly ? "容器" : binding.titlePresetRegions ? "对象" : "组件"}：${name(id)}`} aria-pressed={selected}
          onClick={()=>pick(id)}>
          <span>{name(id)}{page.components.find(row=>row.id===id)?.locked?' · 位置锁定':''}</span>
        </button>
      </div>;
    })}
    {selectedContainerTarget && binding.onTakePreset && <div className="skin-layout-preset-anchor" style={position(selectedContainerTarget.rect)}>
      {presetButton(selectedContainerTarget.id)}
    </div>}
  </div>,host)}</>;
  }
  const overlay = <div ref={layer} className="skin-layout-canvas" role="group" aria-label="真实预览布局编辑画布" onKeyDown={event => {
    if (event.key === "Escape" && drag.current) { event.preventDefault(); event.stopPropagation(); cancel(); setMessage("已取消本次拖动，草稿未改变。"); }
    else if (event.key === "Escape" && multi) { event.preventDefault(); event.stopPropagation(); binding.onBatchSelection?.(undefined); }
  }}>
    {batchBounds && <div className="skin-layout-selection-bounds" aria-label="多选共同边界" style={position(batchBounds)}><span>多选{batchIds.length}个对象</span>
      {batchPreset("舞台为选区取用预设")}
    </div>}
    {visibleTargets.filter(row=>!binding.customPageId&&!binding.componentsOnly||!["primary","secondary"].includes(row.id)).map(({ id, rect }) => {
      const warning = layout?.issues.some(issue => issue.target === id), selected = multi ? batchIds.includes(id) : selection === id;
      const handlers = { onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => { const next = nextBox(event); if (next) setTransient(next.page); }, onPointerUp: finish, onPointerCancel: cancel, onLostPointerCapture: cancel };
      return <div key={id} className="skin-layout-outline" data-selected={selected} data-warning={warning} style={position(rect)}>
        <button type="button" data-layout-handle={id} aria-label={`移动布局组件：${name(id)}`} aria-pressed={selected} aria-describedby="layout-canvas-help" onFocus={() => { if (!pointerFocus.current && !multi) onSelect(id); }} onPointerDown={event => begin(event, id, false)} {...handlers} onKeyDown={event => {
          if(event.altKey&&contentSized(id)){event.preventDefault();setMessage('此对象按内容撑高或自动分配宽度，请在尺寸规则中切回固定模式后缩放。');return;}
          if(binding.moveOnly&&event.altKey){event.preventDefault();setMessage("本工作台只记录整体移动，尺寸请在排版步骤中设置。");return;}
          if(webLayoutContainerOwner(page,id,true,device)){event.preventDefault();setMessage("此组件由容器自动排版，请打开所属容器调整。");return;}
          const box = selectedLayoutBox(page, surface, device, id);
          if (!box || event.ctrlKey || event.metaKey || drag.current || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
          event.preventDefault(); event.stopPropagation();
          if (page.components.find(row => row.id === id)?.locked) { setMessage("所选组件位置已锁定，请先在图层中解锁。"); return; }
          const step = event.shiftKey ? 5 : 1, dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0, dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
          if (multi && batchIds.includes(id)) {
            if (event.altKey && batchIds.length > 1) { setMessage("多选统一尺寸请使用左侧“排列与尺寸”；方向键可整体移动。"); return; }
            if (!event.altKey) { onChange(moveLayoutSelection(page, surface, device, batchIds, area, dx / 100 * area.width, dy / 100 * area.height)); return; }
          } else if (multi) binding.onBatchSelection?.([id]);
          onChange(replaceLayoutBox(page, surface, device, id, transformBox(id,box,dx/100*area.width,dy/100*area.height,event.altKey)));
        }}><span>{name(id)}{page.components.find(row => row.id === id)?.locked ? " · 已锁定" : ""}{warning ? " · 保护中" : ""}</span></button>
        {selected && !multi && (binding.containersOnly || page.components.some(row => row.id === id)
          || surface === "reading" && !binding.viewportScoped && (id === "primary" || id === "secondary")) && presetButton(id)}
        {!binding.moveOnly && !contentSized(id) && !webLayoutContainerOwner(page,id,true,device) && selected && (!multi || batchIds.length <= 1) && !page.components.find(row => row.id === id)?.locked && <button type="button" className="skin-layout-resize" aria-label={`调整布局尺寸：${name(id)}`} onPointerDown={event => begin(event, id, true)} {...handlers} title="拖动右下角调整尺寸；也可在移动框上按 Alt + 方向键">↘</button>}
      </div>;
    })}
  </div>;
  if(binding.containersOnly)return <section className="skin-layout-canvas-tools" aria-label="容器舞台编辑"><span role="status">{message}</span>{createPortal(overlay,host)}</section>;
  if(binding.moveOnly)return <section className="skin-layout-canvas-tools" aria-label="排版选区移动"><span role="status">{message}</span>{createPortal(overlay,host)}</section>;
  const buttonIds = page.components.filter(row => row.kind === "button" && (multi ? batchIds.includes(row.id) : selection === row.id)).map(row => row.id);
  return <section className="skin-layout-canvas-tools" aria-label="布局编辑与冲突检查">
    {binding.onTakeButtonStyles && !!buttonIds.length && <button type="button" aria-label="从舞台取用按钮样式"
      onClick={() => binding.onTakeButtonStyles?.(buttonIds)}>取用按钮样式{multi ? ` · ${buttonIds.length} 个按钮` : ""}</button>}
    <details className="skin-layout-canvas-options"><summary>画布选择与操作提示{repairs.length ? ` · ${repairs.length}处布局提示` : ""}</summary><div>
    <label>画布组件<select aria-label="预览布局组件" value={selection} onChange={event => choose(event.target.value, true)}>{!binding.customPageId&&!binding.componentsOnly&&<><option value="primary">{name("primary")}</option><option value="secondary">{name("secondary")}</option></>}{page.components.map(row => <option key={row.id} value={row.id}>{name(row.id)}{!layoutComponentVisible(row, compact) ? "（此设备隐藏）" : ""}</option>)}</select></label>
    <p id="layout-canvas-help">编辑模式不会触发游戏按钮。拖动框移动，右下角调整尺寸；方向键移动 1%，Shift 加快至 5%，Alt + 方向键调整尺寸。Esc 取消拖动。虚线框是被保护的位置，下方列出原因；退出编辑可试玩真实结果。</p>
    {binding.onBatchSelection && <p>Ctrl／⌘点选可加入或移除多选；拖动已选对象或按方向键整体移动，锁定对象保持原位。点击未选对象回到单选，Esc可结束多选。多选尺寸在左侧统一调整。</p>}
    {hidden && <p>所选组件在当前设备隐藏。<button type="button" onClick={() => onChange({ ...page, components: page.components.map(row => row.id === selection ? { ...row, hidden: false, visibility: "all" } : row) })}>{binding.deviceScoped?'恢复此组件在当前设备显示':'恢复此组件在所有设备显示'}</button></p>}
    {!layout && <p role="status">当前可见区域过小，播放器已回到原模板；请放大预览后继续。</p>}
    {!!repairs.length && <ul className="skin-layout-issues">{repairs.map(({ issue, next }) => <li key={issue.target}>
      <button type="button" onClick={() => choose(issue.target, true)}>定位：{name(issue.target)}</button>
      <span>{issue.reason === "clamped" ? "请求位置超出安全区，实际显示已收回边界。" : issue.target === "primary" || issue.target === "secondary" ? "主组件重叠，实际显示采用安全布局。" : `与${issue.with.map(name).join("、")}重叠，此按钮已并入操作区。`}</span>
      <button type="button" disabled={!next || !!transient} onClick={() => { if (next) { cancel(); onChange(next); setMessage(binding.viewportScoped ? "已把安全位置写入本条规则，请退出编辑确认实际显示。" : "已采用当前设备的可用位置，可撤销；请退出编辑确认实际显示。"); } }}>{issue.target === "primary" || issue.target === "secondary" ? issue.reason === "overlap" ? "恢复两组安全布局" : "采用安全位置" : "寻找可用位置"}</button>
      {(issue.target === "primary" || issue.target === "secondary") && issue.reason === "overlap" && <small>{binding.viewportScoped ? "同时调整两组区域。新的位置用于本条规则命中的画幅。" : "同时恢复当前设备的两组主组件位置，其他设备不变，可一次撤销。"}</small>}
      {!next && <small>未找到不遮挡的可用位置；可手动移动、缩小，或在此设备隐藏。原入口仍可用。</small>}
    </li>)}</ul>}
    {!repairs.length && layout && <p>{binding.viewportScoped ? "对白区和快捷栏已通过重叠与安全区检查。自由组件按真实预览排布。" : "当前设备未发现越界或操作遮挡。装饰允许位于正文下方；其他设备请切换检查。"}</p>}
    </div></details>
    <span role="status">{message}</span>
    {createPortal(overlay, host)}
  </section>;
}
