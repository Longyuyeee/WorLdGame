import {useLayoutScrollbarSize,type LayoutScrollbarSize,type LayoutScrollbarReport} from './use-layout-scrollbar-size';
import {webLayoutContainerOverflow,webLayoutSizingRules,webLayoutViewportDevice,webLayoutWidthMode,resolveWebLayoutViewport,type WebLayoutViewportSize} from '@world-studio/project-domain';
import {layoutComponentRect,type LayoutContentMeasure} from './player-layout';
import {useLayoutContentSize,type LayoutContentSizeReport} from './use-layout-content-size';
import {resolveLayoutContainer,type ResolvedLayoutContainer} from './layout-containers';
import type {WebLayoutNavigation} from '@world-studio/project-domain';
import { PlayerLayoutMeter } from "./PlayerLayoutMeter";
import { PlayerExcerptContext, PlayerExcerptPanel, PlayerLayoutExcerpt, usePlayerExcerptViewer } from "./PlayerLayoutExcerpt";
import { flushSync } from 'react-dom';
import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { WebPageLayout, WebLayoutSurface, WebLayoutAction, WebLayoutComponent, WebPlayerSkinImages, WebPlayerNineSlice } from "@world-studio/project-domain";
import { resolvePlayerLayout, type LayoutRect } from "./player-layout";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import "./player-layout.css";
import "./layout-component-resources.css";
import { hasLayoutComponentImages, layoutComponentImageStyle, layoutComponentAppearance, type LayoutStatePreview } from "./layout-component-appearance";
import { useLayoutComponentMotion } from "./use-layout-component-motion";
import { useLayoutComponentExit } from "./use-layout-component-exit";
import { useLayoutConditionSignal, type LayoutConditionSignal } from "./use-layout-condition-signal";
import { mergeWebLayoutAppearanceState, resolveWebLayoutAppearanceState, resolveWebLayoutImage, resolveWebLayoutConditions, resolveWebLayoutText, webLayoutInteractionContinues, webLayoutLocationMenu, type WebLayoutVariableValues } from "@world-studio/project-domain";

export function usePlayerLayout(page: WebPageLayout | undefined, surface: WebLayoutSurface) {
  const safe = useRef<HTMLDivElement>(null), [area, setArea] = useState<LayoutRect>({ left: 0, top: 0, width: 0, height: 0 });
  const [viewport, setViewport] = useState<WebLayoutViewportSize | null>(null);
  const compact = !!viewport && webLayoutViewportDevice(viewport.width, viewport.height) === "mobile";
  useLayoutEffect(() => {
    const element = safe.current;
    if (!element || !page?.enabled) return;
    const measure = () => {
      const next={ left: element.offsetLeft, top: element.offsetTop, width: element.clientWidth, height: element.clientHeight };
      setArea(previous=>previous.left===next.left && previous.top===next.top && previous.width===next.width && previous.height===next.height?previous:next);
      const width = window.innerWidth, height = window.innerHeight;
      setViewport(previous => previous?.width === width && previous.height === height ? previous : { width, height });
    };
    let scheduled=0;
    // The stage resizes in CSS. Commit pixel-based controls before that same frame paints.
    const schedule=()=>{if(!scheduled)scheduled=requestAnimationFrame(()=>{
      scheduled=0;
      if(element.isConnected)flushSync(measure);
    });};
    // React can change the measured layout. Leave the observer delivery pass before committing it.
    measure(); const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule); observer?.observe(element); window.addEventListener("resize", schedule);
    return () => { observer?.disconnect(); cancelAnimationFrame(scheduled); window.removeEventListener("resize", schedule); };
  }, [page?.enabled, page?.inset, surface]);
  const layout = useMemo(() => resolvePlayerLayout(page && viewport ? resolveWebLayoutViewport(page, viewport, compact) : page, surface, area, compact), [page, surface, area, compact, viewport]);
  const probe = page?.enabled ? <div ref={safe} aria-hidden="true" className="player-layout-safe" style={{ inset: `max(${page.inset}px, env(safe-area-inset-top)) max(${page.inset}px, env(safe-area-inset-right)) max(${page.inset}px, env(safe-area-inset-bottom)) max(${page.inset}px, env(safe-area-inset-left))` }} /> : null;
  return { layout, probe };
}
export function PlayerLayoutBox({ rect, kind, children }: { rect: LayoutRect | undefined; kind: string; children: ReactNode }) {
  return rect ? <div className={`player-layout-node player-layout-node--${kind}`} data-layout-node={kind} style={rect as CSSProperties}>{children}</div> : <Fragment>{children}</Fragment>;
}
type LayoutButtonInput = "pointer" | "touch" | "keyboard";
export type LayoutContextAction = (trigger: HTMLButtonElement, source: LayoutButtonInput) => void;
export interface PlayerLayoutComponentsProps {
  contextActions?: ReadonlyMap<string, LayoutContextAction> | undefined;
  locationButtonIds?: ReadonlySet<string> | undefined;
  renderImageContent?:((component:WebLayoutComponent)=>ReactNode)|undefined;
  renderTextContent?:((component:WebLayoutComponent)=>ReactNode)|undefined;
  renderFullText?:((component:WebLayoutComponent)=>{key:string;content:ReactNode}|undefined)|undefined;
  buttonLabel?:((component:WebLayoutComponent)=>string)|undefined;
  renderButtonContent?:((component:WebLayoutComponent)=>ReactNode)|undefined;
  onNavigate?:((navigation:WebLayoutNavigation,trigger:HTMLButtonElement,source:"pointer"|"touch"|"keyboard")=>void)|undefined;
  navigationEnabled?:((navigation:WebLayoutNavigation)=>boolean)|undefined;
  containers?:readonly ResolvedLayoutContainer[]|undefined;
  rows: NonNullable<ReturnType<typeof resolvePlayerLayout>>["components"] | undefined; inline?: boolean; media: readonly PlayerMediaAssetSourceV1[];
  disabled: boolean; onAction: (action: WebLayoutAction, trigger: HTMLButtonElement, source: "pointer" | "touch" | "keyboard") => void; actionEnabled: (action: WebLayoutAction) => boolean;
  statePreview?: LayoutStatePreview | undefined; buttonImages?: WebPlayerSkinImages["buttons"] | undefined; buttonFrame?: WebPlayerNineSlice | undefined;
  reducedMotion?: boolean | undefined;
  scope?: string | undefined;
  variableValues?: WebLayoutVariableValues | undefined;
  scrollableTextId?: string | undefined;
  onVariableAction?: ((component: WebLayoutComponent, trigger: HTMLButtonElement, source: "pointer" | "touch" | "keyboard", after?: () => void, onCommit?: () => void) => void) | undefined;
  onDirectButtonAction?: ((component: WebLayoutComponent) => void) | undefined;
  variableActionEnabled?: ((component: WebLayoutComponent) => boolean) | undefined;
}
type LayoutComponentsProps=PlayerLayoutComponentsProps&{contentMeasure?:LayoutContentMeasure;onContentSize?:LayoutContentSizeReport;compact?:boolean;onScrollbarSize?:LayoutScrollbarReport};
export function PlayerLayoutComponents(props: LayoutComponentsProps) {
 const excerptViewer=usePlayerExcerptViewer();
 const [sizes,setSizes]=useState<Record<string,{width:number;height:number;naturalWidth?:number}>>({});
 const [gutters,setGutters]=useState<Record<string,LayoutScrollbarSize>>({});
 const reportGutter=useCallback<LayoutScrollbarReport>((id,size)=>setGutters(old=>old[id]?.width===size.width&&old[id]?.height===size.height?old:{...old,[id]:size}),[]);
 const report=useCallback<LayoutContentSizeReport>((id,width,height,naturalWidth)=>{setSizes(old=>{const previous=old[id];return previous&&Math.abs(previous.width-width)<.5&&Math.abs(previous.height-height)<.5&&previous.naturalWidth===naturalWidth?old:{...old,[id]:{width,height,...(naturalWidth!==undefined?{naturalWidth}:{})}};});},[]);
 const measure:LayoutContentMeasure=(component,width)=>{const value=sizes[component.id];return value&&Math.abs(value.width-width)<=1?value.height:undefined;};measure.width=component=>sizes[component.id]?.naturalWidth;measure.gutter=id=>gutters[id];const runtime:LayoutComponentsProps={...props,contentMeasure:measure,onContentSize:report,onScrollbarSize:reportGutter};
 const rows=props.rows?.filter(row=>row.inline===(props.inline??false))??[],seen=new Set<string>(),nodes=rows.map(row=>{if(row.container&&!row.inline){if(seen.has(row.container.definition.id))return null;seen.add(row.container.definition.id);return <LayoutContainerGroup key={`container:${props.scope??''}:${row.container.definition.id}`} {...runtime} container={row.container}/>;}return <LayoutComponentPresence key={`${props.scope??''}:${row.component.id}`} {...runtime} compact={row.compact??false} component={row.component} rect={!row.inline&&row.area?layoutComponentRect(row.component,row.area,row.compact??false,'menu',measure):row.rect}/>;});
 if(!props.inline)for(const container of props.containers??[])if(!seen.has(container.definition.id)){seen.add(container.definition.id);nodes.push(<LayoutContainerGroup key={`container:${props.scope??''}:${container.definition.id}`} {...runtime} container={container}/>);}
 const richId=excerptViewer.active?.richComponentId;
 const richRow=richId?rows.find(row=>row.component.id===richId):undefined;
 const liveExcerpt=richRow&&props.renderFullText?.(richRow.component);
 const liveContent=liveExcerpt&&excerptViewer.active?.id===JSON.stringify([props.scope,richId,liveExcerpt.key])?liveExcerpt.content:undefined;
 return <PlayerExcerptContext.Provider value={excerptViewer}>{nodes}{excerptViewer.active&&<PlayerExcerptPanel viewer={excerptViewer}
   fullContent={liveContent}/>}</PlayerExcerptContext.Provider>;
}
function commandButtonVisible(component: WebLayoutComponent, props: Pick<PlayerLayoutComponentsProps, "contextActions" | "locationButtonIds" | "statePreview" | "scope">) {
  if (component.kind === "button" && !component.navigation && webLayoutLocationMenu(component.action)) {
    return props.scope === "reading" && (props.locationButtonIds?.has(component.id) || props.statePreview?.componentId === component.id);
  }
  const contextualOnly = component.itemCommandOnly || (component.choiceBindingsOnly && !!component.choiceBindings?.length);
  return props.scope !== "reading" || !contextualOnly ||
    !!props.contextActions?.has(component.id) || props.statePreview?.componentId === component.id;
}
function LayoutContainerGroup(props:LayoutComponentsProps&{container:ResolvedLayoutContainer}){
 const c=props.container,next=resolveLayoutContainer(c.definition,c.source,c.surface,c.area,c.compact,component=>commandButtonVisible(component,props)&&resolveWebLayoutConditions(component.conditions,props.variableValues??{}).visible,c.definitions,undefined,[],props.contentMeasure);
 return <LayoutContainerNode {...props} compact={c.compact} node={next} origin={{left:0,top:0}}/>;
}
function LayoutContainerNode(props:LayoutComponentsProps&{node:ResolvedLayoutContainer;origin:{left:number;top:number}}){
 const {node,origin}=props,s=node.settings,root=useRef<HTMLDivElement>(null),axes=webLayoutContainerOverflow(s),scrollable=axes.x==='scroll'&&node.overflowX||axes.y==='scroll'&&node.overflowY;
 useLayoutScrollbarSize(root,node.definition.id,props.onScrollbarSize);
 return <div ref={root} role='group' aria-label={node.definition.name} data-layout-container={node.definition.id} data-container-direction={s.direction} data-container-columns={node.columns} data-container-overflow={node.overflow||undefined} data-container-overflow-x={axes.x} data-container-overflow-y={axes.y} className='player-layout-container' tabIndex={scrollable?0:undefined} style={{...node.rect,left:node.rect.left-origin.left,top:node.rect.top-origin.top,pointerEvents:scrollable?'auto':'none',overflowX:axes.x==='scroll'?'auto':axes.x==='clip'?'hidden':'visible',overflowY:axes.y==='scroll'?'auto':axes.y==='clip'?'hidden':'visible',background:s.background,borderRadius:s.radius} as CSSProperties}><div style={{position:'relative',width:node.contentWidth,height:node.contentHeight}}>{node.definition.members.map(member=>{const child=node.children.find(c=>c.definition.id===member.id);if(child)return <LayoutContainerNode key={'container:'+child.definition.id} {...props} node={child} origin={node.rect}/>;const row=node.directMembers.find(r=>r.component.id===member.id),effective=props.rows?.find(r=>r.component.id===member.id&&!r.inline);return row&&effective?<LayoutComponentPresence key={member.id} {...props} component={effective.component} rect={{...row.rect,left:row.rect.left-node.rect.left,top:row.rect.top-node.rect.top}}/>:null;})}</div></div>;
}

function LayoutComponentPresence(props: LayoutComponentsProps & { component: WebLayoutComponent; rect: LayoutRect }) {
  const { component, statePreview } = props, condition = resolveWebLayoutConditions(component.conditions, props.variableValues ?? {});
  const state = statePreview?.componentId === component.id ? statePreview : undefined;
  const visible = condition.visible && commandButtonVisible(component, props);
  const eligible = visible && !props.disabled && !props.reducedMotion && (!state || state.state === "normal" && state.exitPreview === undefined && state.emphasisPreview === undefined && !state.motionPreview) && (component.kind !== "button" || condition.enabled && (props.contextActions?.has(component.id) || (component.interaction?.then === "none" || (component.navigation?!!props.onNavigate&&props.navigationEnabled?.(component.navigation)!==false:props.actionEnabled(component.action))) && (!component.interaction || !!props.onVariableAction && props.variableActionEnabled?.(component) !== false)));
  const signal = useLayoutConditionSignal(component, props.variableValues ?? {}, eligible);
  return visible ? <LayoutComponent {...props} conditionSignal={signal} /> : null;
}
function LayoutComponent({ contentMeasure,onContentSize,compact=false,component, rect, inline, media, disabled, onAction, actionEnabled, statePreview, buttonImages, buttonFrame, reducedMotion, scope, variableValues, contextActions, onVariableAction, onDirectButtonAction, variableActionEnabled, onNavigate, navigationEnabled, renderButtonContent, buttonLabel, scrollableTextId, renderTextContent, renderFullText, renderImageContent, conditionSignal }: LayoutComponentsProps & { component: WebLayoutComponent; rect: LayoutRect; conditionSignal: LayoutConditionSignal }) {
  const appearanceState = resolveWebLayoutAppearanceState(component, variableValues ?? {}).state;
  component = mergeWebLayoutAppearanceState(component, appearanceState);
  const pointer = useRef<"pointer" | "touch">("pointer");
  const root = useRef<HTMLDivElement>(null), state = statePreview?.componentId === component.id ? statePreview.state : "normal";
  const condition = resolveWebLayoutConditions(component.conditions, variableValues ?? {}), selected = state === "selected" || condition.selected;
  const text = resolveWebLayoutText(component, variableValues ?? {});
  const needsAction = webLayoutInteractionContinues(component.interaction, variableValues ?? {});
  const contextAction = contextActions?.get(component.id);
  const locationMenu = component.navigation ? undefined : webLayoutLocationMenu(component.action);
  const buttonDisabled = disabled || !condition.enabled || state === "disabled" || !contextAction && ((needsAction && (component.navigation ? !onNavigate || navigationEnabled?.(component.navigation) === false : !actionEnabled(component.action))) || !!component.interaction && (!onVariableAction || variableActionEnabled?.(component) === false));
  const previewExit = statePreview?.componentId === component.id && statePreview.exitPreview !== undefined;
  const previewEmphasis = statePreview?.componentId === component.id && statePreview.emphasisPreview !== undefined;
  const triggerTest = statePreview?.componentId === component.id && statePreview.triggerTest === true;
  const motionPreview = statePreview?.componentId === component.id ? statePreview.motionPreview : undefined;
  useLayoutComponentExit(root, `${scope ?? ""}:${component.id}`, component.motion?.exit, !reducedMotion && !previewExit && !previewEmphasis && !motionPreview);
  useLayoutComponentMotion(root, component.motion, !reducedMotion && !disabled && (component.kind !== "button" || !buttonDisabled) && state !== "disabled", state, previewExit, previewEmphasis, motionPreview, conditionSignal);
  const sizeRules=webLayoutSizingRules(component,compact),contentHeight=sizeRules.heightMode==='content',widthMode=webLayoutWidthMode(sizeRules),textFlow=sizeRules.textFlow;
  const richText = component.kind === "text" ? renderTextContent?.(component) : undefined;
  const wantsExcerpt = component.kind === "text" && textFlow?.overflow === "expand";
  const fullText = component.kind === "text" && richText != null ? renderFullText?.(component) : undefined;
  const excerptId = component.kind === "text" ? JSON.stringify([scope, component.id, fullText?.key]) : undefined;
  const expandable = wantsExcerpt && (richText == null || fullText !== undefined);
  const textOverflow = textFlow?.overflow === "expand" ? expandable ? "ellipsis" : "scroll" : textFlow?.overflow;
  const textScrollable = component.kind === "text" && textOverflow === "scroll";
  const summary = fullText && !text.trim() ? "查看图文详情" : text;
  const label = textFlow?.wrap === "wrap" && textOverflow === "ellipsis"
    ? <span className="player-layout-clamped-text">{summary}</span>
    : summary;
  const regularText = component.kind === "text" && !expandable ? richText ?? <p
    title={textFlow && textFlow.overflow !== "scroll" ? text : undefined}
    tabIndex={scrollableTextId === component.id || textScrollable ? 0 : -1}
    aria-label={scrollableTextId === component.id ? "详情正文" : textScrollable ? component.name ?? "可滚动文字" : undefined}
    style={scrollableTextId === component.id || textScrollable ? { pointerEvents: "auto", overscrollBehavior: "contain" } : undefined}>{label}</p> : undefined;
  useLayoutContentSize(root,(contentHeight||widthMode==='content')&&!inline,component.id,rect.width,onContentSize,widthMode==='content');
  const intrinsic=contentMeasure?.(component,rect.width),contentClamped=contentHeight&&intrinsic!==undefined&&intrinsic>rect.height+.5;
  return <div ref={root} data-layout-excerpt-owner={excerptId} data-layout-text-wrap={textFlow?.wrap} data-layout-text-overflow={textOverflow} data-layout-excerpt={expandable||undefined} data-layout-text-lines={textFlow?(textFlow.wrap==='nowrap'?1:textFlow.maxLines):undefined} data-layout-width-mode={widthMode!=='box'?widthMode:undefined} data-layout-content-height={contentHeight&&!inline||undefined} data-layout-content-clamped={contentClamped||undefined} inert={previewExit || previewEmphasis || !!motionPreview} data-layout-component={component.id} data-layout-kind={component.kind} data-layout-layer={component.layer} data-layout-selected={selected || undefined} data-layout-appearance-state={appearanceState?.name} data-layout-motion={component.motion && Object.keys(component.motion).length ? "custom" : undefined} data-layout-appearance={component.appearance ? "custom" : undefined} className={`player-layout-component${inline ? " player-layout-component--inline" : ""}`} style={{ ...(inline ? {} : rect), ...layoutComponentAppearance(component, selected),...(textFlow?{'--layout-text-lines':textFlow.wrap==='nowrap'?1:textFlow.maxLines}:{}), ...layoutComponentImageStyle(component, media, buttonImages, buttonFrame, selected) } as CSSProperties}>
    {component.kind === "button" ? <button type="button" data-case-location-menu={locationMenu} aria-haspopup={locationMenu ? "dialog" : undefined} data-layout-page-target={component.navigation?.kind==="page"?component.navigation.pageId:undefined} data-player-excerpt-return={component.action === "start" && !component.navigation || undefined} title={textFlow?.overflow==='ellipsis'?text:undefined} aria-label={buttonLabel?.(component)} aria-pressed={component.conditions?.selected || state === "selected" ? selected : undefined} data-layout-resources={hasLayoutComponentImages(component) ? "custom" : undefined} data-layout-preview-state={state !== "normal" ? state : undefined} disabled={buttonDisabled} onPointerDown={event => { pointer.current = event.pointerType === "touch" ? "touch" : "pointer"; }} onClick={event => { if (buttonDisabled || previewExit || previewEmphasis || motionPreview || triggerTest || state !== "normal") return; const input = event.detail === 0 ? "keyboard" : pointer.current; if (contextAction) { contextAction(event.currentTarget, input); onDirectButtonAction?.(component); } else if (component.interaction) onVariableAction?.(component, event.currentTarget, input); else { if (component.navigation) onNavigate?.(component.navigation,event.currentTarget,input); else onAction(component.action,event.currentTarget,input); onDirectButtonAction?.(component); } }}>{renderButtonContent?renderButtonContent(component):label}</button> : component.kind === "text" ? <PlayerLayoutExcerpt layoutId={excerptId!} text={text} fullContent={fullText?.content} richComponentId={fullText?component.id:undefined}
      name={component.name || "文字摘录"} disabled={disabled || triggerTest} available={expandable} fallback={regularText}
      returnFocus={host=>Array.from(host.querySelectorAll<HTMLElement>("[data-layout-excerpt-owner]"))
        .find(node=>node.dataset.layoutExcerptOwner===excerptId)?.querySelector<HTMLElement>("[data-layout-excerpt-trigger]:not(:disabled), p[tabindex], .player-rich-content")}>{label}</PlayerLayoutExcerpt> : component.kind === "meter" ? <PlayerLayoutMeter component={component} values={variableValues ?? {}} media={media} reducedMotion={!!reducedMotion || disabled} /> : renderImageContent?.(component) ?? <LayoutImage component={component} media={media} values={variableValues ?? {}} reducedMotion={!!reducedMotion || disabled} />}
  </div>;
}
function LayoutImage({ component, media, values, reducedMotion }: { component: WebLayoutComponent; media: readonly PlayerMediaAssetSourceV1[]; values: WebLayoutVariableValues; reducedMotion: boolean }) {
  const result = resolveWebLayoutImage(component, values), source = media.find(asset => asset.assetId === result.assetId), [failed, setFailed] = useState("");
  const fade = component.imageStates?.effect === "fade" && !reducedMotion && component.imageStates.durationMs > 0;
  return source && source.url !== failed ? <img key={`${result.stateId}:${source.url}`} className={fade ? "player-layout-state-image" : undefined} src={source.url} alt={result.text} style={{ objectFit: component.fit, ...(fade ? { animation: `world-layout-state-image-in ${component.imageStates!.durationMs}ms ease-out` } : {}) }} onError={() => setFailed(source.url)} /> : <span className="player-layout-image-fallback">{result.text}</span>;
}
