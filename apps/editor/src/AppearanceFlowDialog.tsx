import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AppearanceFlowSample } from "@world-studio/player-shell";
import { readWebPlayerAppearance, WEB_ADDITIONAL_LAYOUT_LABELS, WEB_PLAYER_SCREEN_LABELS, type CanonicalProject, type WebLayoutVisualState, type WebNativeObjectDescriptor, type WebPlayerAppearance, type WebReadingObjectTarget } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview, type AppearanceFlowLocation } from "./player-skin-preview";
import type { PreviewViewportSize } from "./PreviewViewportControls";
import { connectAppearanceFlowPicker, isAppearanceFlowLayoutSurface, isAppearanceFlowNativeSurface, readAppearanceFlowReadingContext, readAppearanceFlowSample, type AppearanceFlowBatchKind, type AppearanceFlowBatchObject, type AppearanceFlowHit, type AppearanceFlowLayoutKind, type AppearanceFlowLayoutSurface, type AppearanceFlowNativeSurface, type AppearanceFlowPick, type AppearanceFlowReadingContext } from "./appearance-flow-pick";
import { LAYOUT_STATE_LABELS } from "./LayoutComponentStyleSettings";
import { componentLabel } from "./layout-component-authoring";
import { WEB_READING_LOOK_TARGETS, type WebReadingLookTarget } from "@world-studio/project-domain";
import { skinScopedTargetKey, type SkinScopedTarget } from "./skin-scoped-transfer";
import { isSkinNativeSurface } from "./skin-native-object-transfer";
import type { StoryAppearanceSource } from "./appearance-navigation";
import "./styles/appearance-flow.css";

const labels = {
  title: "标题画面", reading: "阅读对白", choice: "分支选项", custom:"自定义页面",
  ...WEB_PLAYER_SCREEN_LABELS, ...WEB_ADDITIONAL_LAYOUT_LABELS,
};

const batchLabels = {
  layout: {start:"多选页面图层", end:"退出图层多选", group:"当前页面图层", apply:"取用所选组件预设"},
  reading: {start:"多选阅读对象", end:"退出阅读对象多选", group:"当前阅读对象", apply:"取用所选阅读预设"},
  choice: {start:"多选当前分支按钮", end:"退出分支多选", group:"当前分支按钮", apply:"取用所选分支按钮样式"},
  toolbar: {start:"多选阅读快捷按钮", end:"退出快捷按钮多选", group:"当前阅读快捷按钮", apply:"取用所选快捷按钮样式"},
  custom: {start:"多选自定义页面按钮", end:"退出页面按钮多选", group:"当前自定义页面按钮", apply:"取用所选页面按钮样式"},
  save: {start:"多选存读档按钮范围", end:"退出存读档范围多选", group:"当前存读档按钮范围", apply:"取用所选存读档按钮样式"},
  saveObjects: {start:"多选页面对象", end:"退出页面对象多选", group:"当前页面对象", apply:""},
  native: {start:"多选页面对象", end:"退出页面对象多选", group:"当前页面对象", apply:"取用选区原生预设"},
};
function batchKinds(location: AppearanceFlowLocation | undefined): readonly AppearanceFlowBatchKind[] {
  if (location?.surface === "choice") return ["choice", "reading", "toolbar"];
  if (location?.surface === "reading") return ["reading", "toolbar"];
  if (location?.surface === "title") return ["layout"];
  if (location?.surface === "custom" && location.customPageId) return ["layout", "custom"];
  if (location?.surface === "save") return ["saveObjects", "save"];
  if (isAppearanceFlowNativeSurface(location?.surface)) return ["native"];
  return [];
}

export interface AppearanceFlowLayoutRequest {
  readonly surface: AppearanceFlowLayoutSurface;
  readonly pageId?: string | undefined;
  readonly kind: AppearanceFlowLayoutKind;
  readonly ids: readonly string[];
  readonly viewport?: PreviewViewportSize | undefined;
  readonly presets: boolean;
  readonly trigger: HTMLButtonElement;
}

export interface AppearanceFlowLayerImportRequest {
  readonly target: SkinScopedTarget;
  readonly viewport: PreviewViewportSize | undefined;
  readonly trigger: HTMLButtonElement;
}

export function AppearanceFlowDialog({ project, reader, draft, initialViewport, onViewport, onEdit, onReadingTake, onLayoutEdit, layerImport, onButtonBatch, onNativeEdit, onTitleEdit, storySource, onClose }: {
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  draft: boolean;
  initialViewport: PreviewViewportSize | undefined;
  onViewport: (viewport: PreviewViewportSize) => void;
  onEdit: (location: AppearanceFlowPick, viewport: PreviewViewportSize | undefined, toolbar?: boolean, style?: boolean|"save", trigger?:HTMLButtonElement) => void;
  onReadingTake: (targets: readonly WebReadingObjectTarget[], context: AppearanceFlowReadingContext, viewport: PreviewViewportSize | undefined, trigger: HTMLButtonElement) => void;
  onLayoutEdit: (request: AppearanceFlowLayoutRequest) => void;
  layerImport?: {
    readonly blocked: boolean;
    readonly message: string;
    readonly onPick: (request: AppearanceFlowLayerImportRequest) => void;
    readonly combo?: { readonly label: string; readonly active?: string | undefined; readonly onOpen: (trigger: HTMLButtonElement) => void } | undefined;
    readonly recent?: {
      readonly target: SkinScopedTarget;
      readonly canUndo: boolean;
      readonly onReopen: (request: AppearanceFlowLayerImportRequest) => void;
      readonly onUndo: (trigger: HTMLButtonElement) => void;
    } | undefined;
  } | undefined;
  onButtonBatch: (location: AppearanceFlowLocation, kind: Exclude<AppearanceFlowBatchKind,"native"|"saveObjects"|"reading"|"layout">, buttons: readonly AppearanceFlowBatchObject[], viewport: PreviewViewportSize | undefined) => void;
  onNativeEdit: (surface: AppearanceFlowNativeSurface, objects: readonly WebNativeObjectDescriptor[], ids: readonly string[], viewport: PreviewViewportSize | undefined, presets: boolean, sample: AppearanceFlowSample | undefined) => void;
  onTitleEdit: (task: "region" | "button" | "preset", viewport: PreviewViewportSize | undefined, state?: WebLayoutVisualState) => void;
  storySource?: { readonly open: (source: StoryAppearanceSource) => boolean; readonly blocked: string } | undefined;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Keep the iframe's initial project stable so style changes retain the running story.
  const [previewProject] = useState(project);
  const currentAppearance = useMemo(()=>readWebPlayerAppearance(project),[project]);
  const latestAppearance = useRef(currentAppearance);
  const [previousAppearance,setPreviousAppearance] = useState<WebPlayerAppearance|null>();
  const [showPrevious,setShowPrevious] = useState(false);
  useEffect(()=>{
    if(JSON.stringify(latestAppearance.current)===JSON.stringify(currentAppearance))return;
    setPreviousAppearance(latestAppearance.current);
    latestAppearance.current=currentAppearance;
    setShowPrevious(false);
  },[currentAppearance]);
  const flowAppearance = showPrevious ? previousAppearance : currentAppearance;
  const [location, setLocation] = useState<AppearanceFlowLocation>();
  const [frameDocument,setFrameDocument]=useState<Document|null>(null);
  const [picking,setPicking]=useState<"object"|AppearanceFlowBatchKind>();
  const batch = picking!=="object" ? picking : undefined;
  const [hits,setHits]=useState<readonly AppearanceFlowHit[]>([]);
  const [selected,setSelected]=useState<AppearanceFlowHit>();
  const [sourceFeedback, setSourceFeedback] = useState("");
  const receiveLocation = useCallback((next: AppearanceFlowLocation | undefined) => { setLocation(next); setSourceFeedback(""); }, []);
  const [batchSelection,setBatchSelection]=useState<readonly AppearanceFlowHit[]>([]);
  const stopPicking=useCallback(()=>{setPicking(undefined);setSelected(undefined);setBatchSelection([]);},[]);
  const toggleButton=useCallback((hit:AppearanceFlowHit)=>{
    setBatchSelection(previous=>previous.some(row=>row.key===hit.key)?previous.filter(row=>row.key!==hit.key):[...previous,hit]);
  },[]);
  useEffect(()=>{
    if(!picking||!location||!frameDocument)return;
    setSelected(undefined);
    setBatchSelection([]);
    if(batch&&!batchKinds(location).includes(batch)){stopPicking();return;}
    setHits([]);
    return connectAppearanceFlowPicker(frameDocument,location,setHits,batch?toggleButton:setSelected,stopPicking,batch);
  },[picking,batch,location,frameDocument,stopPicking,toggleButton]);
  useEffect(()=>{
    if(!picking||!frameDocument)return;
    const active=batch?batchSelection:selected?[selected]:[];
    const elements=active.flatMap(row=>[...frameDocument.querySelectorAll<HTMLElement>(`[data-flow-pick-key="${row.key}"]`)]);
    elements.forEach(element=>element.setAttribute("data-flow-pick-selected",""));
    return ()=>elements.forEach(element=>element.removeAttribute("data-flow-pick-selected"));
  },[picking,batch,selected,batchSelection,frameDocument,hits]);
  const viewport = useRef(initialViewport);
  const visibleKeys=isAppearanceFlowNativeSurface(location?.surface)||isAppearanceFlowLayoutSurface(location?.surface)||location?.surface==="save"||location?.surface==="reading"||location?.surface==="choice" ? new Set(hits.map(hit=>hit.key)):undefined;
  const visibleBatch=visibleKeys?batchSelection.filter(hit=>visibleKeys.has(hit.key)):batchSelection;
  const visibleObject=selected&&(!visibleKeys||visibleKeys.has(selected.key))?selected:undefined;
  const selectedChoice = visibleObject?.object.kind === "choice" ? visibleObject.object.selection.scope : undefined;
  const jumpToSource = () => {
    if (!storySource || storySource.blocked) return;
    const context = readAppearanceFlowReadingContext(frameDocument);
    let source: StoryAppearanceSource | undefined;
    if (location?.surface === "reading" && context.line) source = { kind: "line", scope: context.line };
    if (location?.surface === "choice" && context.choice) {
      const optionId = selectedChoice?.sceneId === context.choice.sceneId && selectedChoice.choiceId === context.choice.choiceId
        ? selectedChoice.optionId : undefined;
      source = { kind: "choice", ...context.choice, optionId };
    }
    if (!source || !storySource.open(source)) setSourceFeedback("找不到这处写作位置，请从当前作品重新试玩。");
  };
  const layout = currentAppearance?.skin?.layout;
  const currentPage = location?.surface === "custom" ? layout?.pages?.find(page => page.id === location.customPageId) : undefined;
  const pageLayout = location?.surface === "title" ? layout?.title : currentPage?.layout;
  const displayLabel = (hit: AppearanceFlowHit) => {
    const { object } = hit;
    if (object.kind !== "component") return object.label;
    const component = pageLayout?.components.find(row => row.id === object.id);
    if (!component || !pageLayout) return object.label;
    const name = componentLabel(component) || object.label;
    const duplicates = pageLayout.components.filter(row => componentLabel(row) === name);
    return duplicates.length > 1 ? `${name} · 图层 ${String(pageLayout.components.indexOf(component) + 1).padStart(2,"0")}` : name;
  };
  const layoutIds = (selection: readonly AppearanceFlowHit[], kind: AppearanceFlowLayoutKind) => selection.flatMap(({object}) => object.kind === kind ? [object.id] : []);
  const editLayout = (kind: AppearanceFlowLayoutKind, ids: readonly string[], presets: boolean, trigger: HTMLButtonElement) => {
    if (!location || !isAppearanceFlowLayoutSurface(location.surface) || !ids.length) return;
    onLayoutEdit({surface:location.surface,pageId:location.customPageId,kind,ids,viewport:viewport.current,presets,trigger});
  };
  const scopedTarget = (selection: readonly AppearanceFlowHit[]): SkinScopedTarget | undefined => {
    if (location?.surface === "reading") {
      const scope = readAppearanceFlowReadingContext(frameDocument).line;
      const objects = selection.flatMap(({ object }) => object.kind === "reading" && WEB_READING_LOOK_TARGETS.includes(object.target as WebReadingLookTarget)
        ? [{ target: object.target as WebReadingLookTarget, label: object.label }] : []);
      return scope && objects.length ? { type: "line", scope, objects } : undefined;
    }
    if (location?.surface === "choice") {
      const objects = selection.flatMap(({ object }) => object.kind === "choice" ? [{ ...object.selection, label: object.label }] : []);
      return objects.length ? { type: "choice", objects } : undefined;
    }
    if (location && isSkinNativeSurface(location.surface)) {
      const objects = selection.flatMap(({ object }) => {
        if (object.kind !== "native" || location.surface === "history" && object.object.id.startsWith("entry_")) return [];
        const { id, label, part } = object.object;
        return [{ id, label, part }];
      });
      return objects.length && objects.length === selection.length ? { type: "native", surface: location.surface, objects,
        ...(location.saveIntent ? { saveIntent: location.saveIntent } : {}), ...(location.savePosition ? { savePosition: location.savePosition } : {}) } : undefined;
    }
    if (!location || !isAppearanceFlowLayoutSurface(location.surface)) return undefined;
    const pageId = location.surface === "title" ? "title" : location.customPageId;
    const layers = selection.flatMap(({object}) => object.kind === "component" || object.kind === "container" ? [{kind: object.kind, id: object.id}] : []);
    return pageId && layers.length ? { pageId, layers } : undefined;
  };
  const withPreviewSample = (target: SkinScopedTarget): SkinScopedTarget => {
    if (!("type" in target) || target.type !== "native") return target;
    const sample = readAppearanceFlowSample(frameDocument);
    return sample ? { ...target, sample } : target;
  };
  const importLayers = (selection: readonly AppearanceFlowHit[], trigger: HTMLButtonElement) => {
    const target = scopedTarget(selection);
    if (target) layerImport?.onPick({ target: withPreviewSample(target), viewport: viewport.current, trigger });
  };
  const selectedLayers = scopedTarget(batch === "layout" || batch === "reading" || batch === "choice" || batch === "native" || batch === "saveObjects" ? visibleBatch :
    picking === "object" && visibleObject ? [visibleObject] : []);
  const recentTake = layerImport?.recent;
  const combo = layerImport?.combo;
  const comboActive = !!combo?.active;
  const canOpenRecent = selectedLayers && recentTake && skinScopedTargetKey(selectedLayers) === skinScopedTargetKey(recentTake.target);
  const editNative=(selection:readonly AppearanceFlowHit[],presets:boolean)=>{
    const surface=location?.surface;
    if (!isAppearanceFlowNativeSurface(surface)) return;
    const collect=(rows:readonly AppearanceFlowHit[])=>rows.flatMap(({object})=>object.kind==="native"?[object.object]:[]);
    const objects=collect(hits);
    const ids=collect(selection).map(row=>row.id).filter(id=>objects.some(row=>row.id===id));
    if(ids.length)onNativeEdit(surface,objects,ids,viewport.current,presets,readAppearanceFlowSample(frameDocument));
  };
  const changeViewport = useCallback((size:PreviewViewportSize)=>{viewport.current=size;onViewport(size);},[onViewport]);
  useLayoutEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => { if (panel?.open) panel.close(); };
  }, []);
  const custom = currentPage;
  const label = location?.saveIntent ? location.saveIntent === "save" ? "保存进度界面" : "读取进度界面"
    : location?.galleryAssetId ? "CG 大图预览" : location ? custom?.name ?? labels[location.surface] : undefined;
  return <dialog ref={dialog} className="native-object-batch-dialog appearance-flow-dialog" aria-label="外观连贯试玩"
    onCancel={event=>{
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      if (picking) stopPicking();
      else onClose();
    }}>
    <header>
      <div><h3>外观连贯试玩</h3><p>从标题进入完整故事。试玩静音，临时存档在关闭或重新试玩时清除。</p></div>
      <button type="button" onClick={onClose}>关闭 ×</button>
    </header>
    <div className="appearance-flow-body">
      <aside className="appearance-flow-inspector" aria-label="试玩操作">
      <div className="appearance-flow-tools appearance-flow-commands">
        <div role="status"><strong>{label ?? "正在准备游戏画面"}</strong><span>{showPrevious ? "上次调整前的外观" : draft ? "当前外观草稿" : "已应用外观"}</span></div>
        <div>
          {storySource && (location?.surface === "reading" || location?.surface === "choice") &&
            <button type="button" className="appearance-flow-source" disabled={!!storySource.blocked} title={storySource.blocked || undefined} onClick={jumpToSource}>
              {location.surface === "reading" ? "去写作页编辑本句" : selectedChoice ? "去写作页编辑此选项" : "去写作页编辑分支"}
            </button>}
          {!picking && location?.surface==="title" &&
            <button type="button" onClick={()=>onTitleEdit("region",viewport.current)}>取用标题排版预设</button>}
          {!picking && (location?.surface === "reading" || location?.surface === "choice") && !custom &&
            <button type="button" onClick={()=>onEdit(location,viewport.current,true)}>编辑阅读快捷栏</button>}
          {!picking && <button type="button" disabled={!location} onClick={()=>{if(location)onEdit(location,viewport.current);}}>编辑当前界面</button>}
          {!batch && <button type="button" data-flow-pick-entry disabled={!location} aria-pressed={picking==="object"} onClick={()=>{if(picking)stopPicking();else setPicking("object");}}>{picking?"退出对象选择":"从画面选择对象"}</button>}
          {picking!=="object" && batchKinds(location).filter(kind=>!batch||batch===kind).map(kind=>
            <button key={kind} type="button" data-flow-pick-entry={batch===kind||undefined} aria-pressed={batch===kind} onClick={()=>{if(batch)stopPicking();else setPicking(kind);}}>
              {batch===kind?batchLabels[kind].end:batchLabels[kind].start}
            </button>)}
          {combo && <button type="button" disabled={layerImport?.blocked} onClick={event => combo.onOpen(event.currentTarget)}>{combo.label}</button>}
        </div>
      </div>
      {storySource && (location?.surface === "reading" || location?.surface === "choice") && (storySource.blocked || sourceFeedback) &&
        <small role="status" className="appearance-flow-transfer-status">{storySource.blocked || sourceFeedback}</small>}
      {comboActive && <div className="appearance-flow-tools" role="status"><strong>{combo?.active}</strong><span>在当前画面选对象，再检查并加入组合。</span></div>}
      {previousAppearance!==undefined && <div className="appearance-flow-tools appearance-flow-compare" role="group" aria-label="试玩外观前后对照">
        <strong>上次调整</strong><div>
          <button type="button" aria-pressed={showPrevious} onClick={()=>setShowPrevious(true)}>调整前</button>
          <button type="button" aria-pressed={!showPrevious} onClick={()=>setShowPrevious(false)}>调整后</button>
        </div>
      </div>}
      {batch && location && <div className="appearance-flow-tools appearance-flow-choice-pick" aria-label={batch==="layout"?"试玩图层多选":batch==="native"||batch==="saveObjects"?"试玩页面对象多选":batch==="reading"?"试玩阅读对象多选":"试玩按钮多选"}>
        <div role="group" aria-label={batchLabels[batch].group}>
          {hits.map(hit=><button key={hit.key} type="button" aria-pressed={batchSelection.some(row=>row.key===hit.key)} onClick={()=>toggleButton(hit)}>
            {displayLabel(hit)}{hit.object.kind==="container" && <small>容器</small>}{hit.object.state==="disabled" && <small>禁用</small>}
          </button>)}
          {!hits.length && <small>当前画面没有可选的{batch==="layout"?"图层":batch==="native"||batch==="saveObjects"||batch==="reading"?"对象":"按钮"}。</small>}
        </div>
        <div><span role="status">已选 {visibleBatch.length} 项</span>
          {batch==="native" && <button type="button" disabled={!visibleBatch.length} onClick={()=>editNative(visibleBatch,false)}>编辑所选对象</button>}
          {batch!=="saveObjects" && <button type="button" className="appearance-flow-choice-apply" disabled={batch==="layout"?!layoutIds(visibleBatch,"component").length:!visibleBatch.length} onClick={event=>{
            if(batch==="native"){editNative(visibleBatch,true);return;}
            if(batch==="layout"){editLayout("component",layoutIds(visibleBatch,"component"),true,event.currentTarget);return;}
            if(batch==="reading"){
              const targets=visibleBatch.flatMap(({object})=>object.kind==="reading"?[object.target]:[]);
              if(targets.length)onReadingTake(targets,readAppearanceFlowReadingContext(frameDocument),viewport.current,event.currentTarget);
              return;
            }
            const buttons=visibleBatch.map(row=>row.object).filter((object):object is AppearanceFlowBatchObject=>
              object.kind==="choice" || object.kind==="toolbar" || object.kind==="component" || object.kind==="native");
            onButtonBatch(location,batch,buttons,viewport.current);
          }}>{batchLabels[batch].apply}</button>}
          {batch==="layout" && <button type="button" className="appearance-flow-choice-apply" disabled={!layoutIds(visibleBatch,"container").length}
            onClick={event=>editLayout("container",layoutIds(visibleBatch,"container"),true,event.currentTarget)}>取用所选容器预设</button>}
          {(batch==="layout" || batch==="reading" || batch==="choice" || batch==="saveObjects" || batch==="native" && isSkinNativeSurface(location.surface)) && layerImport && <button type="button"
            disabled={layerImport.blocked || !selectedLayers} onClick={event=>importLayers(visibleBatch,event.currentTarget)}>{comboActive ? "配置本组选区" : "从风格包取用选区"}</button>}
          {batch==="native" && location.surface==="history" && visibleBatch.length > 0 && !selectedLayers &&
            <small>请选标题、搜索框或关闭按钮取用风格包。历史记录条目可以取用本工程的原生预设。</small>}
        </div>
      </div>}
      {picking==="object" && location && <div className="appearance-flow-tools" aria-label="试玩对象选择">
        <label>当前对象<select aria-label="当前试玩对象" value={visibleObject?.key??""} onChange={event=>setSelected(hits.find(hit=>hit.key===event.target.value))}>
          <option value="">在画面点击，或从这里选择</option>{hits.map(hit=><option key={hit.key} value={hit.key}>{displayLabel(hit)}{hit.object.kind==="container"?" · 容器":""}</option>)}
        </select></label>
        {selected && visibleObject && <div>
          {selected.object.kind!=="container" && !(selected.object.kind==="native"&&isAppearanceFlowNativeSurface(location.surface)) && <label>状态<select aria-label="带回的按钮状态" value={selected.object.state} onChange={event=>setSelected({...selected,object:{...selected.object,state:event.target.value as typeof selected.object.state}})}>
            {Object.entries(LAYOUT_STATE_LABELS).filter(([value])=>value!=="selected"||selected.object.kind!=="toolbar"&&selected.object.kind!=="title").map(([value,name])=><option key={value} value={value}>{name}</option>)}
          </select></label>}
          <button type="button" onClick={event=>{
            if(selected.object.kind==="title"){onTitleEdit("button",viewport.current,selected.object.state);return;}
            if(selected.object.kind==="native"&&isAppearanceFlowNativeSurface(location.surface)){editNative([selected],false);return;}
            if(selected.object.kind==="container"){editLayout("container",[selected.object.id],false,event.currentTarget);return;}
            onEdit({...location,object:selected.object},viewport.current, false, false, event.currentTarget);
          }}>编辑所选对象</button>
          {(selected.object.kind==="reading"||selected.object.kind==="choice") &&
            <button type="button" className="appearance-flow-choice-apply" onClick={event=>{
              if(selected.object.kind==="reading")onReadingTake([selected.object.target],readAppearanceFlowReadingContext(frameDocument),viewport.current,event.currentTarget);
              else onEdit({...location,object:selected.object},viewport.current,false,true,event.currentTarget);
            }}>取用所选对象预设</button>}
          {isAppearanceFlowLayoutSurface(location.surface) && (selected.object.kind==="component" || selected.object.kind==="container") &&
            <button type="button" className="appearance-flow-choice-apply" onClick={event=>{
              const object=selected.object;
              if(object.kind==="component"||object.kind==="container")editLayout(object.kind,[object.id],true,event.currentTarget);
            }}>取用所选图层预设</button>}
          {isAppearanceFlowLayoutSurface(location.surface) && layerImport && (selected.object.kind==="component" || selected.object.kind==="container") &&
            <button type="button" disabled={layerImport.blocked} onClick={event=>importLayers([selected],event.currentTarget)}>{comboActive ? "配置本组选区" : "从风格包取用图层"}</button>}
          {layerImport && selectedLayers && "type" in selectedLayers &&
            <button type="button" disabled={layerImport.blocked} onClick={event=>importLayers([selected],event.currentTarget)}>{comboActive ? "配置本组选区" : "从风格包取用对象"}</button>}
          {selected.object.kind==="native"&&isAppearanceFlowNativeSurface(location.surface)&&
            <button type="button" onClick={()=>editNative([selected],true)}>取用原生预设</button>}
          {selected.object.kind==="native"&&selected.object.saveScope&&
            <button type="button" onClick={()=>onEdit({...location,object:selected.object},viewport.current,false,"save")}>编辑槽位按钮样式</button>}
          {(selected.object.kind==="title"||selected.object.kind==="toolbar"||selected.object.kind==="native"&&/^slot_.+_action$/u.test(selected.object.object.id)) &&
            <button type="button" onClick={()=>{
              if(selected.object.kind==="title")onTitleEdit("preset",viewport.current,selected.object.state);
              else onEdit({...location,object:selected.object},viewport.current,false,true);
            }}>取用跨页按钮样式</button>}
        </div>}
      </div>}
      {canOpenRecent && <div className="appearance-flow-tools" role="group" aria-label="本选区上次取用">
        <strong>本选区上次取用</strong>
        <div>
          <button type="button" data-flow-reopen-layer disabled={layerImport?.blocked}
            onClick={event=>recentTake.onReopen({target:withPreviewSample(selectedLayers),viewport:viewport.current,trigger:event.currentTarget})}>调整上次取用</button>
          {recentTake.canUndo && <button type="button" disabled={layerImport?.blocked} onClick={event=>recentTake.onUndo(event.currentTarget)}>撤回这次取用</button>}
        </div>
      </div>}
      {layerImport?.message && <small className="appearance-flow-transfer-status" role="status">{layerImport.message}</small>}
      </aside>
      <PlayerSkinPreview project={previewProject} storyPreview={previewProject} flowAppearance={flowAppearance} flowProject={project} flowPicking={!!picking} surface="title" setSurface={()=>{}} reader={reader}
        respectReadingLineOverrides hideStateExperiment fixedSurface fitHeight viewportComparison initialViewport={initialViewport}
        onViewportChange={changeViewport} onFlowLocation={receiveLocation} onFlowDocument={setFrameDocument} />
    </div>
  </dialog>;
}
