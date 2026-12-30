import { ButtonLookPackageDialog } from "./ButtonLookPackageDialog";
import { ButtonLookBatchDialog } from "./ButtonLookBatchDialog";
import { ButtonLookShelf } from "./ButtonLookShelf";
import { SaveButtonLookDialog } from "./SaveButtonLookDialog";
import { StoryStartSettings } from "./StoryStartSettings";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { WEB_LAYOUT_METER_ARTWORK_LABELS } from "@world-studio/project-domain";
import { PageWorkbenchSwitcher, type PageWorkbenchTarget } from './PageWorkbenchSwitcher';
import { RouteMapSettingsDialog } from './RouteMapSettingsDialog';
import { GameplayLayoutDialog } from './GameplayLayoutDialog';
import type { GameplaySurface } from '@world-studio/project-domain';
import type { PageObjectRequest } from './page-object-workbench';
import { StudioIcon } from "./studio-icon";
import { WEB_SAVE_BUTTON_DEFAULT_SCOPE, WEB_SAVE_BUTTON_SAMPLES, WEB_SAVE_BUTTON_KINDS, WEB_SAVE_BUTTON_ACTIONS, webSaveButtonScopeKey, type WebSaveButtonScope } from "@world-studio/project-domain";
import { ButtonLookDialog, type ButtonLookTarget } from "./ButtonLookDialog";
import type { AppearanceFlowSample } from "@world-studio/player-shell";
import type { AppearanceFlowNativeSurface, AppearanceFlowPick, AppearanceFlowReadingContext } from "./appearance-flow-pick";
import { NativeObjectBatchDialog } from "./NativeObjectBatchDialog";
import { NativeObjectGroupDialog } from "./NativeObjectGroupDialog";
import { webReadingToolbarState } from "@world-studio/project-domain";
import { AppearanceFlowDialog, type AppearanceFlowLayerImportRequest, type AppearanceFlowLayoutRequest } from "./AppearanceFlowDialog";
import { AppearanceFlowLayoutDialog } from "./AppearanceFlowLayoutDialog";
import { buttonTargetTakeKey, choiceButtonBatchTargets, choiceButtonTakeKey, customButtonBatchTargets, type BatchButtonTarget } from "./button-look-batch";
import { choiceEffectBranches } from "./choice-option-effects";
import { webLayoutViewportDevice } from "@world-studio/project-domain";
import { SystemMenuDialog } from "./SystemMenuDialog";
import { VariableListsDialog } from "./VariableListsDialog";
import { ReadingFrameDialog } from "./ReadingFrameDialog";
import { ReadingToolbarDialog } from './ReadingToolbarDialog';
import {canCompareNativeObjectPresets} from './native-object-reuse';
import type {WebLayoutViewportSize} from "@world-studio/project-domain";
import {LayoutArrangementLibraryContext} from './LayoutArrangementLibraryContext';
import type {WebNativeContentScope} from '@world-studio/project-domain';
import type {WebNativeObjectDescriptor,WebPlayerScreens} from '@world-studio/project-domain';
import {ReadingEventDialog} from './ReadingEventDialog';
import type {WebReadingEventSource} from '@world-studio/project-domain';
import {ReadingViewportRulesDialog} from './ReadingViewportRulesDialog';
import {ReadingSelectionPresetDialog} from './ReadingSelectionPresetDialog';
import {ReadingRecipeEditorDialog} from './ReadingRecipeEditorDialog';
import {WEB_READING_TARGETS,type WebReadingGroupPreset} from '@world-studio/project-domain';
import {ReadingGroupBundleTools} from './ReadingGroupBundleTools';
import { ReadingTextPresetBundleTools } from "./ReadingTextPresetBundleTools";
import {READING_SELECTION_TARGETS} from './reading-selection-presets';
import {CustomPagesWorkspace} from './CustomPagesWorkspace';
import { ChoiceOptionCustomizer } from "./ChoiceOptionCustomizer";
import type { ChoiceCombinationTakeMemory } from "./choice-option-combinations";
import { TitleRegionPresetDialog, type TitlePresetRegion } from "./TitleRegionPresetDialog";
import type { ChoiceObjectSelection } from "./choice-customization";
import { ReadingWorkspaceContext } from "./reading-workspace-context";
import { LayoutKeyframeFragmentContext } from "./LayoutKeyframeFragmentContext";
import { LayoutMotionBundleContext } from "./LayoutMotionBundleContext";
import type { WebReadingObject } from "@world-studio/project-domain";
import { webReadingObjectIsChoice } from "@world-studio/project-domain";
import { PlayerReadingObjectSettings, type ReadingPresetRequest } from "./PlayerReadingObjectSettings";
import type { WebReadingObjectTarget } from "@world-studio/project-domain";
import type { InteractionPresetUsage } from "./layout-interaction-presets";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, readWebPlayerAppearance, webPlayerCoverAssets, defaultWebPlayerSkin, type CanonicalProject, type VariableDocument, type WebPlayerAppearance, type WebPlayerSkin } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview, type SkinPreviewSurface } from "./player-skin-preview";
import "./styles/player-appearance.css";
import { defaultWebPlayerScreens, type WebPlayerScreenId } from "@world-studio/project-domain";
import { PlayerOtherScreenSettings, type OtherScreenMode } from "./PlayerOtherScreenSettings";
import { ImportSkinDialog, PlayerSkinBundleTools, readSkinBundleFile, type CommitSkinImport } from "./PlayerSkinBundleTools";
import type { SkinBundle, SkinBundleAsset } from "./player-skin-bundle";
import { currentSkinAppearance } from "./skin-page-transfer";
import type { SkinLayerTakeOptions } from "./skin-layer-transfer";
import { restoreSkinScopedRevision, skinScopedTargetKey, type SkinScopedTake, type SkinScopedTakeMemory } from "./skin-scoped-transfer";
import { SkinComboDialog } from "./SkinComboDialog";
import { SkinComboLocateDialog } from "./SkinComboLocateDialog";
import { describeSkinComboTarget, skinComboGroupMatches, type SkinComboGroup, type SkinComboSession } from "./skin-combo-transfer";
import { captureScopedSkinRecipe } from "./skin-scoped-recipes";
import { skinTakeBundleKey } from "./skin-take-recipes";
import { PlayerFontWorkspace, type ImportPlayerFont } from "./PlayerFontWorkspace";
import { PlayerSkinWorkspace, type SkinTask } from "./PlayerSkinWorkspace";
import { PageBackgroundDialog } from "./PageBackgroundDialog";
import { PlayerLayoutSettings, type LayoutPresetRequest } from "./PlayerLayoutSettings";
import type { LayoutPresetHistory, LayoutPresetRecents } from "./LayoutPresetTakeDialog";
import { defaultWebPageLayout, defaultWebPlayerLayout, WEB_ADDITIONAL_LAYOUT_LABELS, WEB_PLAYER_SCREEN_LABELS, type WebLayoutSurface, type WebAdditionalLayoutSurface, type WebLayoutVisualState } from "@world-studio/project-domain";
import type { LayoutRect } from "@world-studio/player-shell/layout";
import type { LayoutDevice } from "./player-layout-edit";
import type { AppearanceLocation, StoryAppearanceSource } from './appearance-navigation';
import type { WebPlayerSkinSurface } from "@world-studio/project-domain";
import {appearanceObjectChanges,type AppearanceObjectChange} from './appearance-object-changes';
import {webLayoutIsAdditional} from '@world-studio/project-domain';

import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
const defaultTitleLayout = defaultWebPageLayout("title");
type Page = "title" | "reading" | "fonts" | "skin" | "pages" | "custom";
type SkinGroup = "title" | "reading" | "fonts" | "colors" | "motion";
interface AppearanceHistoryFeedback {action:"采用"|"撤销"|"重做";changes:readonly AppearanceObjectChange[];}
const normalized = (value: WebPlayerAppearance): WebPlayerAppearance & { skin: WebPlayerSkin } => ({ ...value, skin: value.skin ?? defaultWebPlayerSkin(value.theme, value.accent) });
const withoutLibraries = (appearance: WebPlayerAppearance & { skin: WebPlayerSkin }) => {
  const { conversationFragments:_conversationFragments,conversationStyles:_conversationStyles,richFragments:_richFragments,listCompositions:_listCompositions,listStyles:_listStyles,componentGroups:_componentGroups,componentTemplates: _components, motionPresets: _motions, motionBundles: _bundles, keyframeFragments: _keyframes, interactionPresets: _interactions, readingObjectPresets: _reading, readingGroupPresets: _readingGroups, readingEffectPresets: _readingEffects, libraryOnly: _library, ...skin } = appearance.skin;
  const { readingEvents: _readingEvents, readingToolbar: _readingToolbar, buttonLooks:_buttonLooks, gameplayLayouts: _gameplayLayouts, screens, ...visualSkin } = skin;
  const {objectGroups:_nativeGroups,objectStyles:_nativeStyles,pinnedObjectPresets:_nativePins,nativeGroupTakeProfiles:_nativeProfiles,nativeObjectCustomization,...nativeVisual}=screens??defaultWebPlayerScreens();
  return JSON.stringify({ ...appearance, skin: {...visualSkin,screens:{
   ...nativeVisual,...(nativeObjectCustomization?.defaultLayoutSurfaces.length?{nativeObjectCustomization}:{}),
  }} });
};
const pageLabels = { title: "标题画面", reading: "阅读与选项", fonts: "字体", skin: "皮肤与动效", pages: "其他页面", custom: "自定义页面" } as const;
const pageIcons = { title: "appearance", reading: "story", fonts: "write", skin: "sparkles", pages: "folder", custom: "plus" } as const;
type RangeField = readonly [label: string, key: string, min: number, max: number, step: number, unit: string];
const titleRanges: readonly RangeField[] = [["标题区宽度", "width", 38, 92, 1, "%"], ["标题字号", "fontSize", 28, 96, 1, "px"], ["标题窗体不透明度", "panelOpacity", 0, 100, 1, "%"], ["封面不透明度", "coverOpacity", 0, 100, 1, "%"], ["开始按钮圆角", "actionRadius", 0, 40, 1, "px"]];
function Slider({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (value: number) => void }) {
  return <label className="skin-range"><span>{label}<span className="skin-range-value" aria-hidden="true">{value}{unit}</span></span><input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))} /></label>;
}
function AppearanceHistoryDetails({feedback,onLocate}:{feedback:AppearanceHistoryFeedback;onLocate:(change:AppearanceObjectChange)=>void}){
  const {action,changes}=feedback,first=changes[0]!;
  const details=useRef<HTMLDetailsElement>(null);
  const name=(change:AppearanceObjectChange)=>`${change.pageLabel} · ${change.label}`;
  const count=changes.reduce((total,change)=>total+change.fields.length,0);
  const locate=(change:AppearanceObjectChange)=>{
    if(details.current)details.current.open=false;
    onLocate(change);
  };
  return <div className="skin-object-history-feedback" aria-label="对象外观反馈">
    <p role="status">{changes.length===1?`已${action}「${name(first)}」的 ${count} 项参数。`:`已${action} ${changes.length} 个对象的 ${count} 项参数。`}</p>
    {changes.length===1&&<button type="button" onClick={()=>locate(first)}>定位对象</button>}
    <details ref={details} key={JSON.stringify([action,...changes.map(change=>[change.kind,change.id,change.pageLabel])])}>
      <summary>查看参数 · {count}项</summary>
      <div className="skin-object-history-parameters">
        <ul>{changes.map(change=><li key={JSON.stringify(change)}>
          <strong>{name(change)}</strong>
          {changes.length>1&&<button type="button" onClick={()=>locate(change)}>定位 {change.label}</button>}
          <ul>{change.fields.map((field,index)=><li key={index}>{field}</li>)}</ul>
        </li>)}</ul>
      </div>
    </details>
  </div>;
}
function isCompactAppearancePreview() {
  return window.innerWidth <= 760 || window.innerHeight <= 480;
}

export function PlayerAppearanceSettings({ project, onChange, onDirtyChange, reader = null, onOpenAssets, onImportFont, onImportSkin, location, onOpenStorySource, skinTakeMemory }: {
  readonly location?: AppearanceLocation | undefined;
  readonly project: CanonicalProject; readonly onChange: (project: CanonicalProject) => void; readonly onDirtyChange: (dirty: boolean) => void;
  readonly reader?: AssetLibraryReader | null; readonly onOpenAssets?: () => void;
  readonly onImportSkin?: CommitSkinImport | undefined;
  readonly onImportFont?: ImportPlayerFont | undefined;
  readonly onOpenStorySource?: ((source: StoryAppearanceSource) => boolean) | undefined;
  readonly skinTakeMemory?: SkinScopedTakeMemory | undefined;
}) {
  const saved = normalized(readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE), savedKey = JSON.stringify(saved);
  const [draft, setDraft] = useState(saved), [message, setMessage] = useState("");
  const [draftVariables,setDraftVariables]=useState(project.variables);
  type DraftSnapshot={appearance:typeof saved;variables:VariableDocument};
  const [undo, setUndo] = useState<DraftSnapshot[]>([]), [redo, setRedo] = useState<DraftSnapshot[]>([]);
  const [appearanceHistoryFeedback,setAppearanceHistoryFeedback]=useState<AppearanceHistoryFeedback>();
  const [historyLocation,setHistoryLocation]=useState<AppearanceLocation>();
  const savedVariablesKey=JSON.stringify(project.variables);
  const synchronizedSaved=useRef(JSON.stringify([savedKey,savedVariablesKey]));
  const rememberApplied=(next:CanonicalProject)=>{synchronizedSaved.current=JSON.stringify([JSON.stringify(normalized(readWebPlayerAppearance(next)??DEFAULT_WEB_PLAYER_APPEARANCE)),JSON.stringify(next.variables)]);};
  const authorProject=useMemo(()=>({...project,variables:draftVariables}),[project,draftVariables]);
  const snapshot=():DraftSnapshot=>({appearance:draft,variables:draftVariables});
  const restore=(state:DraftSnapshot)=>{setDraft(state.appearance);setDraftVariables(state.variables);};
  const [page, setPage] = useState<Page>("title"), [surface, setSurface] = useState<SkinPreviewSurface>("title");
  const [pageWorkbenchOpen, setPageWorkbenchOpen] = useState(false);
  const [routeMapOpen, setRouteMapOpen] = useState(false);
  const [gameplayLayout, setGameplayLayout] = useState<GameplaySurface>();
  const [gameplayButtonTarget, setGameplayButtonTarget] = useState<AppearanceLocation["gameplayButton"]>();
  const [layoutOnly, setLayoutOnly] = useState(false);
  const [objectWorkbenchRequest, setObjectWorkbenchRequest] = useState<PageObjectRequest>();
  const [customWorkbenchPage, setCustomWorkbenchPage] = useState<string>();
  const [customLayoutSelections, setCustomLayoutSelections] = useState<Record<string,string>>({});
  const pageWorkbenchEntry = useRef<HTMLButtonElement>(null), layoutOnlyEntry = useRef<HTMLButtonElement>(null);
  const [choiceCustomization,setChoiceCustomization]=useState<{target:"choice"|"choiceNumber";selection?:ChoiceObjectSelection;startAtPresets?:boolean;state?:WebLayoutVisualState;viewport?:WebLayoutViewportSize}|null>(null);
  const choiceTakeMemory=useMemo<ChoiceCombinationTakeMemory>(()=>({}),[project.manifest.projectId]);
  const choiceCustomizationReturn=useRef<HTMLElement|null>(null);
  const closeChoiceCustomization=()=>{
    const trigger=choiceCustomizationReturn.current;
    setChoiceCustomization(null);
    requestAnimationFrame(()=>{
      if(trigger?.isConnected)trigger.focus({preventScroll:true});
      const entry=trigger && trigger.ownerDocument.activeElement===trigger?trigger:inspector.current?.querySelector<HTMLElement>("[data-choice-customize-entry]");
      if(entry!==trigger)entry?.focus({preventScroll:true});
      entry?.scrollIntoView?.({block:"nearest",inline:"nearest"});
    });
  };
  const [readingReusePreview,setReadingReusePreview]=useState<{target:WebReadingObjectTarget;object:WebReadingObject;label:string;basis:typeof draft}|null>(null);
  const [nativeStylePreview,setNativeStylePreview]=useState<{screens:WebPlayerScreens;label:string;basis:typeof draft;surface:WebLayoutSurface;selection:string}|null>(null);
  const [readingMotionPreview, setReadingMotionPreview] = useState<LayoutMotionPreview | undefined>();
  const [readingEventOpen,setReadingEventOpen]=useState(false),[readingEventSource,setReadingEventSource]=useState<WebReadingEventSource>(),readingEventOrigin=useRef<HTMLButtonElement>(null);
  const [systemOpen,setSystemOpen]=useState(false);
  const [listsOpen,setListsOpen]=useState(false);
  const [frameOpen,setFrameOpen]=useState(false);
  const [readingPageToolsOpen, setReadingPageToolsOpen] = useState(false);
  const [readingTarget, setReadingTarget] = useState<WebReadingObjectTarget>("dialogue"), [readingState, setReadingState] = useState<WebLayoutVisualState>("normal"), [readingReplay, setReadingReplay] = useState(0);
  const [skinName, setSkinName] = useState("我的游戏皮肤");
  const [skinTask, setSkinTask] = useState<SkinTask>("style");
  const [previewRequest, setPreviewRequest] = useState(0);
  const consumePreviewRequest = useCallback(() => setPreviewRequest(0), []);
  const [appearanceActionsOpen, setAppearanceActionsOpen] = useState(false);
  const [backgroundEditor, setBackgroundEditor] = useState<WebPlayerSkinSurface>();
  const [backgroundDirty, setBackgroundDirty] = useState(false);
  const [interactionLocation, setInteractionLocation] = useState<InteractionPresetUsage>();
  const inspector = useRef<HTMLDivElement>(null), readingExtras = useRef<HTMLDivElement>(null);
  const [bundleBlocking, setBundleBlocking] = useState(false);
  const [readingBundleBlocking, setReadingBundleBlocking] = useState(false);
  const [textPresetBundleBlocking, setTextPresetBundleBlocking] = useState(false);
  const [configurationLoading, setConfigurationLoading] = useState(false);
  const [selectedScreen, setSelectedScreen] = useState<WebPlayerScreenId>("save");
  const [otherScreenMode, setOtherScreenMode] = useState<OtherScreenMode>("style");
  const [nativeContentScope,setNativeContentScope]=useState<WebNativeContentScope>('base');
  const [nativeObjects,setNativeObjects]=useState<readonly WebNativeObjectDescriptor[]>([]);
  const reportNativeObjects=useCallback((rows:readonly WebNativeObjectDescriptor[])=>setNativeObjects(current=>JSON.stringify(current)===JSON.stringify(rows)?current:rows),[]);
  const [layoutSelections, setLayoutSelections] = useState<Partial<Record<WebLayoutSurface, string>>>({}), [layoutDevice, setLayoutDevice] = useState<LayoutDevice>("desktop");
  const [layoutCanvasEditing,setLayoutCanvasEditing]=useState(false);
  const [layoutPresetRequest,setLayoutPresetRequest]=useState<LayoutPresetRequest>();
  const [titlePresetRequest,setTitlePresetRequest]=useState<{region:TitlePresetRegion;trigger:HTMLButtonElement}>();
  const [recentLayoutPresets, setRecentLayoutPresets] = useState<LayoutPresetRecents>({});
  const presetHistory: LayoutPresetHistory = {
    recent: recentLayoutPresets,
    remember: (kind, entry) => setRecentLayoutPresets(previous => ({ ...previous, [kind]: entry })),
  };
  const [layoutBatchSelections, setLayoutBatchSelections] = useState<Partial<Record<WebLayoutSurface, readonly string[]>>>({});
  const [measuredLayout, setMeasuredLayout] = useState<{ surface: WebLayoutSurface; device: LayoutDevice; area: LayoutRect | null }>();
  const [layoutState, setVisualState] = useState<WebLayoutVisualState>("normal"), [exitPreview, setExitPreview] = useState<number | undefined>(), [emphasisPreview, setEmphasisPreview] = useState<number | undefined>(), [triggerTest, setTriggerTest] = useState(false);
  const [motionPreview, setMotionPreview] = useState<LayoutMotionPreview | undefined>();
  const previewMotion = (request: LayoutMotionPreview | undefined) => { setLayoutState("normal"); setMotionPreview(request); };
  const setLayoutState = (state: WebLayoutVisualState) => { setVisualState(state); setMotionPreview(undefined); setExitPreview(undefined); setEmphasisPreview(undefined); setTriggerTest(false); };
  const previewExit = (enabled: boolean) => { setMotionPreview(undefined); setExitPreview(previous => enabled ? (previous ?? 0) + 1 : undefined); };
  const previewEmphasis = (mode: "effect" | "triggers" | "normal") => { setMotionPreview(undefined); setEmphasisPreview(previous => mode === "effect" ? (previous ?? 0) + 1 : undefined); setTriggerTest(mode === "triggers"); };
  const [additionalLayoutSurface, setAdditionalLayoutSurface] = useState<WebAdditionalLayoutSurface>("additional");
  const layoutSurface: WebLayoutSurface | null = page === "title" || page === "reading" ? page : page === "pages" ? selectedScreen === "additional" ? additionalLayoutSurface : selectedScreen : null;
  useEffect(()=>setObjectWorkbenchRequest(undefined),[layoutSurface,layoutOnly]);
  useEffect(()=>{setNativeObjects([]);},[layoutSurface]);
  const layoutSelection = layoutSurface ? layoutSelections[layoutSurface] ?? "primary" : "primary";
 const [flowLayoutTarget,setFlowLayoutTarget]=useState<{surface:WebLayoutSurface;id:string;object?:WebNativeObjectDescriptor|undefined;viewport?:WebLayoutViewportSize|undefined;state:WebLayoutVisualState;serial:number}>();
 const activeFlowLayout=flowLayoutTarget?.surface===layoutSurface&&flowLayoutTarget.id===layoutSelection?flowLayoutTarget:undefined;
  useEffect(()=>setNativeContentScope('base'),[layoutSurface,layoutSelection]);
  const layoutBatchSelection = layoutSurface ? layoutBatchSelections[layoutSurface] : undefined;
  const setLayoutBatchSelection = (ids: readonly string[] | undefined) => { if (!layoutSurface) return; setLayoutBatchSelections(current => { const next = { ...current }; if (ids) next[layoutSurface] = ids; else delete next[layoutSurface]; return next; }); if (ids?.length) setLayoutSelections(current => ({ ...current, [layoutSurface]: ids.at(-1)! })); setLayoutState("normal"); };
  const selectLayoutObject = (at:WebLayoutSurface,selection:string) => {
    setLayoutSelections(values=>({...values,[at]:selection}));
    setLayoutBatchSelections(current=>{const next={...current};delete next[at];return next;});
  };
  const setLayoutSelection = (selection:string) => {setFlowLayoutTarget(undefined);if(layoutSurface)selectLayoutObject(layoutSurface,selection);};
  const locateAppearanceHistoryObject=(change:AppearanceObjectChange)=>{
    setLayoutOnly(false);
    const focusEntry=(selector:string,fallback?:string)=>requestAnimationFrame(()=>{
      const entry=inspector.current?.querySelector<HTMLElement>(selector)??(fallback?inspector.current?.querySelector<HTMLElement>(fallback):null);
      for(let parent=entry?.parentElement;parent&&parent!==inspector.current;parent=parent.parentElement){
        if(parent instanceof HTMLDetailsElement)parent.open=true;
      }
      entry?.scrollIntoView?.({block:'nearest'});
      entry?.focus({preventScroll:true});
    });
    if(change.kind==='reading'){
      setPage('reading');
      selectReadingObject(change.id);
      focusEntry(`[data-reading-preset-target="${change.id}"]`);
      return;
    }
    const {id,surface:at}=change;
    if(change.kind==='component'&&change.customPageId){
      setHistoryLocation({page:'custom',customPageId:change.customPageId,componentId:id,focusLabel:`图层取用预设：${change.label}`});
      setPage('custom');
      return;
    }
    setPage(at==='title'||at==='reading'?at:'pages');
    setSurface(at);
    if (at !== "title" && at !== "reading") setOtherScreenMode("layout");
    if(webLayoutIsAdditional(at)){
      setSelectedScreen('additional');
      setAdditionalLayoutSurface(at);
    }else if(at!=='title'&&at!=='reading')setSelectedScreen(at);
    setLayoutCanvasEditing(false);
    const isNative=change.kind==='native';
    selectLayoutObject(at,isNative?'native_object:'+id:id);
    focusEntry(`[data-${isNative?'native-layer':'layer'}-preset="${CSS.escape(id)}"]`,'.layout-object-current');
  };
  useEffect(()=>{if(page!=='custom')setHistoryLocation(undefined);},[page]);
  useEffect(()=>setLayoutCanvasEditing(false),[layoutSurface]);
  const reportLayoutArea = useCallback((area: LayoutRect | null) => { if (!layoutSurface) return; setMeasuredLayout(current => { const next = { surface: layoutSurface, device: layoutDevice, area }; return JSON.stringify(current) === JSON.stringify(next) ? current : next; }); }, [layoutSurface, layoutDevice]);
  const layoutArea = measuredLayout?.surface === layoutSurface && measuredLayout?.device === layoutDevice ? measuredLayout.area ?? undefined : undefined;
  useEffect(() => { setLayoutState(activeFlowLayout?.state ?? (location?.surface === layoutSurface && (!location.componentId || location.componentId === layoutSelection) ? location.componentStyleState ?? "normal" : "normal")); }, [layoutSurface, layoutSelection, location, activeFlowLayout]);
  useEffect(() => {
    if (!location) return;
    if (location.gameplayButton) {
      setGameplayButtonTarget(location.gameplayButton);
      setGameplayLayout(location.gameplayButton.surface);
    }
    setLayoutOnly(false);
    setPage(location.page);
    if (location.page === "pages") {
      setOtherScreenMode(location.componentId || location.componentTemplateId ? "layout" : "style");
    }
    if (location.task) setSkinTask(location.task);
    if (location.screen) setSelectedScreen(location.screen);
    if (location.additionalSurface) setAdditionalLayoutSurface(location.additionalSurface);
    if (location.componentId) {
      const target = location.surface ?? (location.page === "reading" ? "reading" : location.page === "pages" ? location.additionalSurface ?? location.screen ?? "save" : "title");
      setLayoutSelections(values => ({ ...values, [target]: location.componentId! }));
      setLayoutBatchSelections(current => { const next = { ...current }; delete next[target]; return next; });
    }
    setSurface(location.surface ?? (location.page === 'fonts' || location.page === 'reading' ? 'reading' : location.page === 'skin' && location.task === 'buttons' ? 'choice' : 'title'));
    setBackgroundEditor(location.focusLabel === "本页背景图片" ?
      location.page === "pages" ? location.screen ?? "save" :
        location.page === "title" || location.page === "reading" ? location.page : undefined : undefined);
    const frame = requestAnimationFrame(() => {
      const field = [...(inspector.current?.querySelectorAll<HTMLElement>('[aria-label]') ?? [])].find(element => element.getAttribute('aria-label') === location.focusLabel);
      if (!field) return;
      for (let parent = field.parentElement; parent && parent !== inspector.current; parent = parent.parentElement) if (parent instanceof HTMLDetailsElement) parent.open = true;
      const focusTarget = field.matches(':disabled') ? field.closest('details')?.querySelector<HTMLElement>('input[type="checkbox"]') ?? field : field;
      focusTarget.scrollIntoView?.({ block: 'center' }); focusTarget.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [location]);
  const selectReadingObject = (target: WebReadingObjectTarget) => { setReadingTarget(target); setReadingMotionPreview(undefined); setReadingState("normal"); setSurface(webReadingObjectIsChoice(target) ? "choice" : "reading"); };
  const selectPreviewSurface = (next: SkinPreviewSurface, openWorkbench = false) => {
    setSurface(next); setReadingMotionPreview(undefined);
    if (next === "choice") { setReadingTarget("choice"); setReadingState("normal"); } else if (next === "reading" && webReadingObjectIsChoice(readingTarget)) { setReadingTarget("dialogue"); setReadingState("normal"); }
    if (!openWorkbench && (page === "fonts" || page === "skin")) return;
    if (next === "title" || next === "reading" || next === "choice") setPage(next === "title" ? "title" : "reading");
    else if (Object.hasOwn(WEB_ADDITIONAL_LAYOUT_LABELS, next)) { setPage("pages"); setSelectedScreen("additional"); setAdditionalLayoutSurface(next as WebAdditionalLayoutSurface); }
    else if (Object.hasOwn(WEB_PLAYER_SCREEN_LABELS, next)) { setPage("pages"); setSelectedScreen(next as WebPlayerScreenId); }
  };
  const closePageWorkbench = () => {
    setPageWorkbenchOpen(false);
    requestAnimationFrame(() => pageWorkbenchEntry.current?.focus({ preventScroll: true }));
  };
  const openPageTarget = (target: PageWorkbenchTarget) => {
    setPageWorkbenchOpen(false);
    if (target.kind === 'route-map') {
      setRouteMapOpen(true);
      return;
    }
    if (target.kind === 'gameplay') {
      setGameplayButtonTarget(undefined);
      setGameplayLayout(target.surface);
      return;
    }
    setLayoutCanvasEditing(false);
    inspector.current?.scrollTo?.({ top: 0 });
    if (target.kind === 'builtin') {
      selectPreviewSurface(target.surface, true);
      setLayoutOnly(true);
    } else {
      setPage('custom');
      setLayoutOnly(false);
      setHistoryLocation({ page: 'custom', ...(target.pageId ? { customPageId: target.pageId } : {}) });
    }
    requestAnimationFrame(() => (target.kind === 'builtin' ? layoutOnlyEntry.current : pageWorkbenchEntry.current)?.focus({ preventScroll: true }));
  };
  const activeReadingReuse=page === "reading" && readingReusePreview?.basis === draft && readingReusePreview.target === readingTarget?readingReusePreview:null;
  useEffect(()=>{setReadingReusePreview(null);},[draft,readingTarget,page,surface]);
  const previewReadingObject=(object:WebReadingObject|undefined,label="取用结果")=>{
    if(!object){if(activeReadingReuse){setReadingReusePreview(null);setReadingReplay(value=>value+1);}return;}
    setReadingReusePreview({target:readingTarget,object,label,basis:draft});setReadingMotionPreview(undefined);setReadingReplay(value=>value+1);
    if(object && isCompactAppearancePreview())setPreviewRequest(value=>value+1);
  };
  const projectForReadingPreview=useCallback((object:WebReadingObject,target:WebReadingObjectTarget)=>{
    const {libraryOnly:_library,...activeSkin}=draft.skin;
    return applyWebPlayerAppearance(authorProject,{...draft,skin:{...activeSkin,readingObjects:{...activeSkin.readingObjects,[target]:object}}});
  },[draft,authorProject]);
  const readingReuseValidation=useMemo(()=>{
    if(!activeReadingReuse)return null;
    try{return {project:projectForReadingPreview(activeReadingReuse.object,activeReadingReuse.target),error:""};}catch(e){return {project:null,error:(e as Error).message};}
  },[activeReadingReuse,projectForReadingPreview]);
  const activeNativeStylePreview=page==='pages'&&nativeStylePreview?.basis===draft&&nativeStylePreview.surface===surface&&nativeStylePreview.selection===layoutSelection?nativeStylePreview:null;
  useEffect(()=>{setNativeStylePreview(null);},[draft,surface,layoutSelection]);
  const nativeStyleValidation=useMemo(()=>{
    if(!activeNativeStylePreview)return null;
    try{const {libraryOnly:_library,...activeSkin}=draft.skin;return {project:applyWebPlayerAppearance(authorProject,{...draft,skin:{...activeSkin,screens:activeNativeStylePreview.screens}}),error:''};}catch(error){return {project:null,error:(error as Error).message};}
  },[activeNativeStylePreview,draft,authorProject]);
  const dirty = JSON.stringify(draft) !== savedKey || JSON.stringify(draftVariables)!==savedVariablesKey, skin = draft.skin;
  useEffect(() => { onDirtyChange(dirty || backgroundDirty || bundleBlocking || readingBundleBlocking || textPresetBundleBlocking || configurationLoading || !!choiceCustomization); }, [dirty, backgroundDirty, bundleBlocking, readingBundleBlocking, textPresetBundleBlocking, configurationLoading, choiceCustomization, onDirtyChange]);
  useEffect(() => { const key=JSON.stringify([savedKey,savedVariablesKey]);if(synchronizedSaved.current===key)return;synchronizedSaved.current=key;setDraft(saved);setDraftVariables(project.variables);setAppearanceHistoryFeedback(undefined); }, [savedKey,savedVariablesKey]);
  const covers = webPlayerCoverAssets(project);
  const validation = useMemo(() => { try { return { project: !dirty && !readWebPlayerAppearance(project)?.skin ? project : applyWebPlayerAppearance(authorProject, draft), error: "" }; } catch (error) { return { project: null, error: (error as Error).message }; } }, [project,authorProject, draft, dirty]);
  const reportAppearanceHistory=(action:AppearanceHistoryFeedback['action'],next:WebPlayerSkin)=>{
    const changes=appearanceObjectChanges(draft.skin,next);
    setAppearanceHistoryFeedback(changes.length?{action,changes}:undefined);
  };
  const moveAppearanceHistory=(direction:"undo"|"redo")=>{
    const previous=direction==="undo"?undo.at(-1):redo.at(-1);
    if(!previous)return;
    if(direction==="undo"){
      setRedo([...redo,snapshot()]);
      setUndo(undo.slice(0,-1));
    }else{
      setUndo([...undo,snapshot()]);
      setRedo(redo.slice(0,-1));
    }
    reportAppearanceHistory(direction==="undo"?"撤销":"重做",previous.appearance.skin);
    restore(previous);
    setMessage("");
  };
  const edit = (next: WebPlayerAppearance,variables:VariableDocument=draftVariables,reportAdoption=false) => {
    let candidate = normalized(next);
    const sameVariables=JSON.stringify(variables)===JSON.stringify(draftVariables);
    if (JSON.stringify(candidate) === JSON.stringify(draft)&&sameVariables) return;
    const onlyLibraryChange = withoutLibraries(candidate) === withoutLibraries(draft);
    if (draft.skin.libraryOnly) {
      if (!onlyLibraryChange) {
        const { libraryOnly: _libraryOnly, ...activeSkin } = candidate.skin;
        candidate = { ...candidate, skin: activeSkin };
      }
    } else if (!readWebPlayerAppearance(project)?.skin && onlyLibraryChange && withoutLibraries(draft) === withoutLibraries(saved)) {
      candidate = { ...candidate, skin: { ...candidate.skin, libraryOnly: readWebPlayerAppearance(project) ? "base" : "native" } };
    }
    if (JSON.stringify(candidate) === JSON.stringify(draft)&&sameVariables) return;
    setUndo([...undo.slice(-39), snapshot()]); setRedo([]); setDraft(candidate);setDraftVariables(variables); setMessage("");
    if(reportAdoption)reportAppearanceHistory("采用",candidate.skin);
    else setAppearanceHistoryFeedback(undefined);
  };
  const discardAppearance = () => {
    edit(saved, project.variables);
    setMessage("已放弃尚未应用的外观修改。");
  };
  const restoreAppearanceDefaults = () => edit(DEFAULT_WEB_PLAYER_APPEARANCE);
  const group = <K extends SkinGroup>(key: K, patch: Partial<WebPlayerSkin[K]>) => edit({ ...draft, skin: { ...skin, [key]: { ...skin[key], ...patch } } });
  const imageOptions = (value: string) => <><option value="">不使用图片</option>{value && !covers.some(asset => String(asset.assetId ?? asset.id) === value) && <option value={value}>图片缺失，请重新选择</option>}{covers.map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>{String(asset.displayName ?? asset.assetId)}</option>)}</>;
  const ranges = (key: "title" | "reading", fields: readonly RangeField[]) => fields.map(([label, field, min, max, step, unit]) => <Slider key={field} label={label} value={field === "actionRadius" ? skin.title.actionRadius ?? skin.title.buttonRadius : Number(skin[key][field as keyof typeof skin[typeof key]])} min={min} max={max} step={step} unit={unit} onChange={value => group(key, { [field]: Math.round(value * 100) / 100 })} />);
 const [previewViewport,setPreviewViewport]=useState<WebLayoutViewportSize>();
 const [buttonLook,setButtonLook]=useState<{target:ButtonLookTarget;state?:WebLayoutVisualState|undefined;viewport?:WebLayoutViewportSize|undefined;saveIntent?:"save"|"load"|undefined;editTitle?:boolean;saveScope?:WebSaveButtonScope|undefined;source?:string|undefined;batch?:boolean}>();
 const [buttonPackage,setButtonPackage]=useState<{target:ButtonLookTarget;trigger:HTMLButtonElement;viewport?:WebLayoutViewportSize|undefined;scope?:WebSaveButtonScope|undefined}>();
 const returnToButtonEditor=useRef<(()=>void)|null>(null);
 const closeButtonPackage=()=>{
  const trigger=buttonPackage?.trigger;setButtonPackage(undefined);
  const resume=returnToButtonEditor.current;returnToButtonEditor.current=null;
  if(resume){resume();return;}
  requestAnimationFrame(()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true});else flowEntry.current?.focus({preventScroll:true});});
 };
 const buttonLookReturn=useRef<HTMLButtonElement|null>(null);
 const openButtonLook=(target:ButtonLookTarget,trigger:HTMLButtonElement|null,state?:WebLayoutVisualState,viewport?:WebLayoutViewportSize,saveIntent?:"save"|"load",editTitle=false,saveScope?:WebSaveButtonScope,source?:string,batch=false)=>{
  buttonLookReturn.current=trigger;setButtonLook({target,state,viewport,saveIntent,editTitle,saveScope,source,batch});
 };
 const closeButtonLook=()=>{
  const trigger=buttonLookReturn.current;
  setButtonLook(undefined);
  const resume=returnToButtonEditor.current;returnToButtonEditor.current=null;
  if(resume){resume();return;}
  requestAnimationFrame(()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true});else flowEntry.current?.focus({preventScroll:true});});
 };
 const [saveButtonLook,setSaveButtonLook]=useState<{scope?:WebSaveButtonScope|undefined;state?:WebLayoutVisualState|undefined;viewport?:WebLayoutViewportSize|undefined}>();
 const saveButtonLookReturn=useRef<HTMLButtonElement|null>(null);
 const openSaveButtonLook=(trigger:HTMLButtonElement|null,scope?:WebSaveButtonScope,state?:WebLayoutVisualState,viewport?:WebLayoutViewportSize)=>{
  saveButtonLookReturn.current=trigger;setSaveButtonLook({scope,state,viewport});
 };
 const closeSaveButtonLook=()=>{
  const trigger=saveButtonLookReturn.current;setSaveButtonLook(undefined);
  requestAnimationFrame(()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true});else flowEntry.current?.focus({preventScroll:true});});
 };
 const [flowOpen,setFlowOpen]=useState(false);
 const [flowTitleEdit,setFlowTitleEdit]=useState<{
  task:"region"|"button";state:WebLayoutVisualState|undefined;viewport:WebLayoutViewportSize|undefined;
 }>();
 const [flowButtonBatch,setFlowButtonBatch]=useState<{
  targets:readonly BatchButtonTarget[];keys:readonly string[];state:WebLayoutVisualState;viewport:WebLayoutViewportSize|undefined;
 }>();
 const [flowLayoutEdit,setFlowLayoutEdit]=useState<AppearanceFlowLayoutRequest>();
 const restoreFlowTrigger=useCallback((trigger:HTMLButtonElement|undefined)=>{
  const fallback=trigger?.closest("dialog")?.querySelector<HTMLElement>("[data-flow-pick-entry]");
  requestAnimationFrame(()=>{
   if(trigger?.isConnected&&!trigger.disabled)trigger.focus({preventScroll:true});
   if(trigger?.ownerDocument.activeElement!==trigger)fallback?.focus({preventScroll:true});
  });
 },[]);
 const closeFlowLayout=()=>{
  restoreFlowTrigger(flowLayoutEdit?.trigger);
  setFlowLayoutEdit(undefined);
 };
 const layerFile=useRef<HTMLInputElement>(null);
 const layerRequest=useRef<AppearanceFlowLayerImportRequest | { combination: true; trigger: HTMLButtonElement }>(undefined);
 const layerFocusReturn=useRef<HTMLButtonElement>(undefined);
 const layerRead=useRef<AbortController|null>(null);
 const [flowLayerImport,setFlowLayerImport]=useState<{request:AppearanceFlowLayerImportRequest;bundle:SkinBundle;previous?:SkinScopedTake; combination?: { group: SkinComboGroup | undefined; returnToCombo?: boolean }}>();
 const [comboSession, setComboSession] = useState<SkinComboSession>();
 const [comboReviewOpen, setComboReviewOpen] = useState(false);
 const [comboLocateId, setComboLocateId] = useState<string>();
 const comboLocateGroup = comboSession?.groups.find(group => group.recipe.id === comboLocateId);
 const comboTrigger = useRef<HTMLButtonElement>(undefined);
 const comboLocateTrigger = useRef<HTMLButtonElement>(undefined);
 const [localLayerTake,setLocalLayerTake]=useState<SkinScopedTake>();
 const lastLayerTake = skinTakeMemory ? skinTakeMemory.recent : localLayerTake;
 const setLastLayerTake = skinTakeMemory?.update ?? setLocalLayerTake;
 const [layerImportMessage,setLayerImportMessage]=useState("");
 const layerImportBlocked=dirty||bundleBlocking||configurationLoading;
 useEffect(()=>()=>layerRead.current?.abort(),[]);
 useEffect(()=>{
  if(flowLayerImport||layerImportBlocked||!layerFocusReturn.current)return;
  restoreFlowTrigger(layerFocusReturn.current);
  layerFocusReturn.current=undefined;
 },[flowLayerImport,layerImportBlocked,restoreFlowTrigger]);
 const pickLayerBundle=(request:AppearanceFlowLayerImportRequest)=>{
  if(layerImportBlocked)return;
  if (comboSession) {
   const group = comboSession.groups.find(row => row.recipe.id === comboSession.active && !row.skipped);
   if (group && !skinComboGroupMatches(comboSession.bundle, project, group.recipe, request.target)) {
    setLayerImportMessage(`当前选区与「${group.recipe.name}」不是同类。请切到对应页面，或在组合清单中换一组。`);
    return;
   }
   setBundleBlocking(true);
   setLayerImportMessage("");
   setFlowLayerImport({ request, bundle: comboSession.bundle, combination: { group } });
   return;
  }
  layerRequest.current=request;
  setLayerImportMessage("");
  layerFile.current?.click();
 };
 const loadLayerBundle=async(file:File|undefined)=>{
  const request=layerRequest.current;
  layerRequest.current=undefined;
  if(!request||!file||layerImportBlocked)return;
  const controller=new AbortController();layerRead.current=controller;
  setBundleBlocking(true);
  setLayerImportMessage("正在读取风格包…");
  try{
   const bundle=await readSkinBundleFile(file,controller.signal);
   controller.signal.throwIfAborted();
   if ("combination" in request) {
    setComboSession({ bundle, bundleKey: skinTakeBundleKey(bundle), name: "", groups: [], active: "" });
    setComboReviewOpen(true);
   } else setFlowLayerImport({request,bundle});
   setLayerImportMessage("");
  }catch(error){
   if(controller.signal.aborted)return;
   setLayerImportMessage((error as Error).message);
   setBundleBlocking(false);
   layerFocusReturn.current=request.trigger;
  }finally{
   if(layerRead.current===controller)layerRead.current=null;
  }
 };
 const closeLayerBundle=(count?:number)=>{
  if (flowLayerImport?.combination?.returnToCombo) {
   restoreFlowTrigger(flowLayerImport.request.trigger);
   setFlowLayerImport(undefined);
   return;
  }
  layerFocusReturn.current=flowLayerImport?.request.trigger;
  setFlowLayerImport(undefined);
  setBundleBlocking(false);
  setLayerImportMessage(count ? "已应用选区设置。可继续试玩，完成后保存工程。" : "");
 };
 const openCombo = (trigger: HTMLButtonElement) => {
  if (layerImportBlocked) return;
  comboTrigger.current = trigger;
  if (comboSession) { setBundleBlocking(true); setComboReviewOpen(true); }
  else { layerRequest.current = { combination: true, trigger }; layerFile.current?.click(); }
 };
 const closeCombo = () => {
  setComboLocateId(undefined);
  setComboReviewOpen(false);
  setBundleBlocking(false);
  restoreFlowTrigger(comboTrigger.current);
 };
 const stageComboGroup = (options: SkinLayerTakeOptions, assets: readonly SkinBundleAsset[]) => {
  if (!comboSession || !flowLayerImport?.combination) return;
  const { target } = flowLayerImport.request, previous = flowLayerImport.combination.group;
  const name = previous?.recipe.name ?? describeSkinComboTarget(project, target);
  const recipe = captureScopedSkinRecipe(previous?.recipe.id ?? crypto.randomUUID(), name, comboSession.bundleKey,
    project, currentSkinAppearance(project).skin, target, options, assets);
  const group: SkinComboGroup = { recipe, review: { target, options, assetIds: assets.map(row => row.assetId) } };
  const groups = previous ? comboSession.groups.map(row => row.recipe.id === recipe.id ? group : row) : [...comboSession.groups, group];
  setComboSession({ ...comboSession, groups, active: groups.find(row => !row.review && !row.skipped)?.recipe.id ?? "" });
  closeLayerBundle();
  setLayerImportMessage(`已加入「${name}」。继续添加，或打开组合清单检查。`);
 };
 const reopenLayerTake=(request:AppearanceFlowLayerImportRequest)=>{
  if(layerImportBlocked||!lastLayerTake||skinScopedTargetKey(request.target)!==skinScopedTargetKey(lastLayerTake.revision.target))return;
  setBundleBlocking(true);
  setLayerImportMessage("");
  setFlowLayerImport({request,bundle:lastLayerTake.bundle,previous:lastLayerTake});
 };
 const undoLayerTake=(trigger:HTMLButtonElement)=>{
  if(layerImportBlocked||!lastLayerTake?.revision.edits.length)return;
  try{
   const restored=restoreSkinScopedRevision(currentSkinAppearance(project),lastLayerTake.revision);
   const next=applyWebPlayerAppearance(project,restored);
   const returnTo=trigger.closest("dialog")?.querySelector<HTMLButtonElement>("[data-flow-reopen-layer]");
   rememberApplied(next);
   setDraft(normalized(readWebPlayerAppearance(next)??DEFAULT_WEB_PLAYER_APPEARANCE));
   onChange(next);
   setLastLayerTake({...lastLayerTake,revision:{...lastLayerTake.revision,edits:[]}});
   setLayerImportMessage("已恢复这批对象取用前的设置。已有素材可继续使用。");
   restoreFlowTrigger(returnTo??undefined);
  }catch(error){
   setLayerImportMessage((error as Error).message);
  }
 };
 const [flowNativeEdit,setFlowNativeEdit]=useState<{
  surface:AppearanceFlowNativeSurface;objects:readonly WebNativeObjectDescriptor[];ids:readonly string[];
  viewport:WebLayoutViewportSize|undefined;presets:boolean;sample:AppearanceFlowSample|undefined;group?:{id:string;excludeSuggestedIds:readonly string[]|undefined};
 }>();
 const flowNativeSurface=flowNativeEdit?.surface;
 const flowNativeProject=useMemo(()=>{
  if(!flowNativeSurface||!validation.project)return null;
  const layout=skin.layout??defaultWebPlayerLayout();
  return applyWebPlayerAppearance(authorProject,{...draft,skin:{...skin,layout:{
   ...layout,[flowNativeSurface]:layout[flowNativeSurface]??defaultWebPageLayout(flowNativeSurface),
  }}});
 },[flowNativeSurface,validation.project,authorProject,draft,skin]);
 const prepareFlowNativeScreens=useCallback((next:WebPlayerScreens)=>{
  if(!flowNativeSurface)return next;
  const customization=next.nativeObjectCustomization??{
   defaultLayoutSurfaces:[],preserveBuiltinPanels:!skin.screens,
  };
  const activate=!skin.layout?.[flowNativeSurface]?.enabled &&
   !customization.defaultLayoutSurfaces.includes(flowNativeSurface) &&
   JSON.stringify(next.objects?.[flowNativeSurface])!==JSON.stringify(skin.screens?.objects?.[flowNativeSurface]);
  if(activate)return {...next,nativeObjectCustomization:{...customization,defaultLayoutSurfaces:[...customization.defaultLayoutSurfaces,flowNativeSurface]}};
  return !skin.screens&&!next.nativeObjectCustomization?{...next,nativeObjectCustomization:customization}:next;
 },[flowNativeSurface,skin.layout,skin.screens]);
 const [flowViewport,setFlowViewport]=useState<WebLayoutViewportSize>();
 const [flowViewportRequest,setFlowViewportRequest]=useState<{size:WebLayoutViewportSize;serial:number}>();
 const flowEntry=useRef<HTMLButtonElement|null>(null);
 const [savePreviewIntent,setSavePreviewIntent]=useState<"save"|"load">("save");
 const [toolbarViewportOverride,setToolbarViewportOverride]=useState<WebLayoutViewportSize>();
 const [toolbarButtonOverride,setToolbarButtonOverride]=useState<{target:"menu"|"artwork";state:import("@world-studio/project-domain").WebReadingToolbarState}>();
 const [readingToolbarOpen,setReadingToolbarOpen]=useState<"edit"|"presets">();
 const readingPageToolsEntry=useRef<HTMLButtonElement|null>(null);
 const readingToolbarReturn=useRef<HTMLButtonElement|null>(null);
 const [readingViewportOpen,setReadingViewportOpen]=useState(false);
 const [readingViewportRegion,setReadingViewportRegion]=useState<"secondary">();
 const readingViewportReturn=useRef<HTMLButtonElement|null>(null);
 const [readingPresetRequest,setReadingPresetRequest]=useState<ReadingPresetRequest>();
 const [readingSelection,setReadingSelection]=useState<{target:WebReadingObjectTarget;targets:readonly WebReadingObjectTarget[];trigger:HTMLButtonElement;group?:WebReadingGroupPreset;compare?:boolean;flow?:AppearanceFlowReadingContext;viewport?:WebLayoutViewportSize}>();
 const [readingRecipe,setReadingRecipe]=useState<{group:WebReadingGroupPreset;trigger:HTMLButtonElement}>();
 const acceptReadingBundle=(next:CanonicalProject,name:string,applied:boolean)=>{
  const before=snapshot(), received=normalized(readWebPlayerAppearance(next)??DEFAULT_WEB_PLAYER_APPEARANCE);
  rememberApplied(next);setDraft(received);setDraftVariables(next.variables);setUndo([...undo.slice(-39),before]);setRedo([]);
  if(applied)reportAppearanceHistory('采用',received.skin);else setAppearanceHistoryFeedback(undefined);
  setMessage(`已${applied?'入库并应用':'存入组合库'}「${name}」，请保存工程。`);
 };
 const acceptTextPresetBundle = (next: CanonicalProject, count: number, recipes: number) => {
   const before = snapshot();
   rememberApplied(next);
   setDraft(normalized(readWebPlayerAppearance(next) ?? DEFAULT_WEB_PLAYER_APPEARANCE));
   setDraftVariables(next.variables);
   if (count) {
     // An appearance-only undo must not orphan new presets referenced by imported recipes.
     setUndo(current => recipes ? [] : [...current.slice(-39), before]);
     setRedo([]);
   }
   setAppearanceHistoryFeedback(undefined);
   const imported = [count && `${count} 个正文效果预设`, recipes && `${recipes} 份批量方案`].filter(Boolean).join("和 ");
   setMessage(`已导入 ${imported}，请保存工程。`);
 };
 const importLayoutBundle:CommitSkinImport|undefined=onImportSkin?async(plan,signal)=>{
  const before=snapshot();
  const originalObjects=draft.skin.screens?.objects;
  const next=await onImportSkin(plan,signal);
  if('purpose' in plan&&((plan.contentKind==='native-group'||plan.contentKind==='layout-group')&&plan.purpose==='update'||plan.contentKind==='layout-group'&&plan.purpose==='apply')){
   rememberApplied(next);
   setDraft(normalized(readWebPlayerAppearance(next)??DEFAULT_WEB_PLAYER_APPEARANCE));
   setDraftVariables(next.variables);
   setUndo([...undo.slice(-39),before]);
   setRedo([]);
   setAppearanceHistoryFeedback(undefined);
   setMessage(plan.purpose==='apply'?'组合已取用到本页，可整步撤销。请保存工程。':'库内配方已局部更新，可整步撤销。请保存工程。');
   return next;
  }
  setUndo([]);
  setRedo([]);
  if(plan.contentKind==='native-group'&&'purpose' in plan&&plan.purpose==='apply'){
   const received=normalized(readWebPlayerAppearance(next)??DEFAULT_WEB_PLAYER_APPEARANCE);
   const screens=received.skin.screens;
   if(screens&&JSON.stringify(screens.objects)!==JSON.stringify(originalObjects)){
    const {objects:_adopted,...libraryScreens}=screens;
    const restoredScreens=originalObjects?{...libraryScreens,objects:originalObjects}:libraryScreens;
    const before={...received,skin:{...received.skin,screens:restoredScreens}};
    rememberApplied(next);
    setDraft(received);
    setDraftVariables(next.variables);
    setUndo([{appearance:before,variables:next.variables}]);
    reportAppearanceHistory('采用',received.skin);
   }
  }
  return next;
 }:undefined;
 const openReadingSelection=(trigger:HTMLButtonElement,target?:WebReadingObjectTarget,group?:WebReadingGroupPreset)=>{
  if(!validation.project)return;
  setReadingMotionPreview(undefined);
  setReadingReusePreview(null);
  setLayoutCanvasEditing(false);
  const targets=group?.scope?.targets??(group?WEB_READING_TARGETS:target?[target]:READING_SELECTION_TARGETS);
  setReadingSelection({target:target??(targets.some(row=>row===readingTarget)?readingTarget:targets[0]!),targets,trigger,...(group?{group,compare:true}:{})});
 };
 const openReadingRecipe=(group:WebReadingGroupPreset,trigger:HTMLButtonElement)=>{
  if(!validation.project||!group.recipe)return;
  setReadingMotionPreview(undefined);setReadingReusePreview(null);setLayoutCanvasEditing(false);
  setReadingRecipe({group,trigger});
 };
 const closeReadingRecipe=()=>{
  const trigger=readingRecipe?.trigger;
  setReadingRecipe(undefined);
  requestAnimationFrame(()=>trigger?.isConnected&&trigger.focus({preventScroll:true}));
 };
 const closeReadingSelection=()=>{
  const trigger=readingSelection?.trigger;
  setReadingSelection(undefined);
  requestAnimationFrame(()=>{
   if(trigger?.isConnected)trigger.focus({preventScroll:true});
   if(!trigger||trigger.ownerDocument.activeElement!==trigger)inspector.current?.querySelector<HTMLButtonElement>('[data-reading-selection-entry]')?.focus({preventScroll:true});
  });
 };
 const openReadingPreset=(target:WebReadingObjectTarget,trigger:HTMLButtonElement)=>{
  selectReadingObject(target);
  setLayoutCanvasEditing(false);
  setReadingPresetRequest({target,trigger});
 };
 const openReadingToolbar=(trigger:HTMLButtonElement,mode:"edit"|"presets"="edit",viewport?:WebLayoutViewportSize,initialButton?:typeof toolbarButtonOverride)=>{
  readingToolbarReturn.current=trigger;
  setToolbarViewportOverride(viewport);
  setToolbarButtonOverride(initialButton);
  setReadingToolbarOpen(mode);
 };
 const closeReadingToolbar=()=>{
  const trigger=readingToolbarReturn.current;
  setReadingToolbarOpen(undefined);
  requestAnimationFrame(()=>(trigger?.isConnected?trigger:readingPageToolsEntry.current)?.focus({preventScroll:true}));
 };
 const closeFlow=()=>{
  if(layerRead.current){layerRead.current.abort();setBundleBlocking(false);}
  layerRequest.current=undefined;
  layerFocusReturn.current=undefined;
  comboTrigger.current=undefined;
  setComboLocateId(undefined);
  setLayerImportMessage("");
  setFlowButtonBatch(undefined);
  setFlowLayoutEdit(undefined);
  setReadingSelection(undefined);
  setFlowTitleEdit(undefined);
  setFlowNativeEdit(undefined);
  setFlowOpen(false);
  requestAnimationFrame(()=>flowEntry.current?.focus({preventScroll:true}));
 };
 const editFlowPage=({surface:at,customPageId,saveIntent,object}:AppearanceFlowPick,viewport:WebLayoutViewportSize|undefined,toolbar=false,style:boolean|"save"=false,trigger?:HTMLButtonElement)=>{
  if(object?.kind==="choice"){
   choiceCustomizationReturn.current=trigger??flowEntry.current;
   setChoiceCustomization({target:object.selection.target,selection:object.selection,state:object.state,startAtPresets:style===true,...(viewport?{viewport}:{})});
   return;
  }
  setFlowOpen(false);
  setLayoutCanvasEditing(false);
  setNativeStylePreview(null);
  previewReadingObject(undefined);
  if(viewport){setLayoutDevice(webLayoutViewportDevice(viewport.width,viewport.height));setFlowViewportRequest(previous=>({size:viewport,serial:(previous?.serial??0)+1}));}
  if(at==="custom"){
   setPage("custom");
   if(customPageId)setHistoryLocation({page:"custom",customPageId,...(object?.kind==="component"?{componentId:object.id}:{})});
   return;
  }
  let field:string;
  if(at==="reading"||at==="choice"){
   setPage("reading");
   selectReadingObject(object?.kind==="reading"?object.target:at==="choice"?"choice":"dialogue");
   if(object?.kind==="reading")setReadingState(object.state);
   if(object?.kind==="toolbar"&&flowEntry.current){
    if(style)openButtonLook(object.target,flowEntry.current,object.state,viewport);
    else openReadingToolbar(flowEntry.current,"edit",viewport,{target:object.target,state:webReadingToolbarState(object.state)});
    return;
   }
   if(toolbar&&flowEntry.current){openReadingToolbar(flowEntry.current,"edit",viewport);return;}
   field="编辑阅读快捷栏";
  }else if(at==="title"){
   setPage("title");setSurface("title");
   if(object?.kind==="title"){openButtonLook("titleStart",flowEntry.current,object.state,viewport,undefined,!style);return;}
   field="开始按钮文字";
  }else{
   setPage("pages");setSurface(at);
   setOtherScreenMode(object?.kind === "native" || object?.kind === "component" ? "layout" : "style");
   if(webLayoutIsAdditional(at)){setSelectedScreen("additional");setAdditionalLayoutSurface(at);}
   else setSelectedScreen(at);
   if(at==="save"){
    setSavePreviewIntent(saveIntent??"save");
    if(object?.kind==="native"&&style==="save"){openSaveButtonLook(flowEntry.current,object.saveScope,object.state,viewport);return;}
    if(style&&object?.kind==="native"){openButtonLook("saveAction",flowEntry.current,object.state,viewport,saveIntent,false,object.saveScope);return;}
   }
   field="正在编辑的界面";
  }
  if(object?.kind==="native"||object?.kind==="component"){
   const atLayout=at==="choice"?"reading":at;
   const id=object.kind==="native"?"native_object:"+object.object.id:object.id;
   selectLayoutObject(atLayout,id);
   setLayoutState(object.state);
   setFlowLayoutTarget(previous=>({surface:atLayout,id,object:object.kind==="native"?object.object:undefined,viewport,state:object.state,serial:(previous?.serial??0)+1}));
   requestAnimationFrame(()=>{
    const details=inspector.current?.querySelector<HTMLDetailsElement>(".layout-workspace");
    if(details){
     details.open=true;
     const entry=details.querySelector<HTMLElement>("summary:not([hidden])")
       ?? inspector.current?.querySelector<HTMLElement>('.skin-screen-tabs button[aria-pressed="true"]');
     entry?.focus({ preventScroll: true });
    }
   });
   return;
  }
  requestAnimationFrame(()=>{
   const entry=inspector.current?.querySelector<HTMLElement>(`[aria-label="${field}"]`);
   (entry??(field==="编辑阅读快捷栏"?readingPageToolsEntry.current:null))?.focus();
  });
 };
 const buttonLookShelf=(target:ButtonLookTarget,state?:WebLayoutVisualState,viewport=previewViewport,
  scope?:WebSaveButtonScope,blocked=false,leave?:()=>void,resume?:()=>void)=><ButtonLookShelf looks={skin.buttonLooks} disabled={blocked||!validation.project}
    onOpen={(source,trigger)=>{returnToButtonEditor.current=resume??null;leave?.();openButtonLook(target,trigger,state,viewport,savePreviewIntent,false,scope,source);}}
    onBatch={trigger=>{returnToButtonEditor.current=resume??null;leave?.();openButtonLook(target,trigger,state,viewport,savePreviewIntent,false,scope,skin.buttonLooks?.favoritePresetIds?.[0],true);}}
    onTransfer={trigger=>{returnToButtonEditor.current=resume??null;leave?.();setButtonPackage({target,trigger,viewport,scope});}}/>;
 const openReadingViewport=(trigger:HTMLButtonElement,region?:"secondary")=>{
  readingViewportReturn.current=trigger;
  setReadingViewportRegion(region);
  setReadingViewportOpen(true);
 };
 const closeReadingViewport=(applied=false)=>{
  const trigger=readingViewportReturn.current;
  setReadingViewportOpen(false);
  requestAnimationFrame(()=>{
   const button=!applied&&trigger?.isConnected?trigger:readingPageToolsEntry.current;
   button?.focus({preventScroll:true});
  });
 };
 const stageNativeTarget=nativeObjects.find(row=>'native_object:'+row.id===layoutSelection);
 const selectedNativeLabel=stageNativeTarget?.label??(layoutSurface&&layoutSurface!=='title'&&layoutSurface!=='reading'&&layoutSelection.startsWith('native_object:')
   ?skin.screens?.objects?.[layoutSurface]?.[layoutSelection.slice(14)]?.label:undefined);
 const stageNativeComparison=!!stageNativeTarget&&canCompareNativeObjectPresets(skin.screens,stageNativeTarget);
 const takeLayoutPreset=(target:string,trigger:HTMLButtonElement)=>{
  if(!layoutSurface)return;
  if(layoutSurface==="title"&&(target==="primary"||target==="secondary"))openTitlePreset(target,trigger);
  else if(layoutSurface==="reading"&&target==="primary")openReadingPreset("dialogue",trigger);
  else if(layoutSurface==="reading"&&target==="secondary")openReadingToolbar(trigger,"presets");
  else {
   if (page === "pages") setOtherScreenMode("layout");
   setLayoutPresetRequest({target,trigger,surface:layoutSurface});
  }
 };
 const openTitlePreset=(region:TitlePresetRegion,trigger:HTMLButtonElement)=>setTitlePresetRequest({region,trigger});
 const closeTitlePreset=()=>{
  const trigger=titlePresetRequest?.trigger;
  setTitlePresetRequest(undefined);
  requestAnimationFrame(()=>{
   if(trigger?.isConnected)trigger.focus({preventScroll:true});
   if(trigger && trigger.ownerDocument.activeElement!==trigger)inspector.current?.querySelector<HTMLButtonElement>('[data-title-region-preset]')?.focus({preventScroll:true});
  });
 };
  const previewPage = layoutSurface ? skin.layout?.[layoutSurface] ?? (layoutSurface==="title"?defaultTitleLayout:layoutOnly?defaultWebPageLayout(layoutSurface):undefined) : undefined;
  const layoutControls = layoutSurface ? <PlayerLayoutSettings onRespondToButton={layoutSurface==='reading'?(id,trigger)=>{readingEventOrigin.current=trigger;setReadingEventSource({kind:'button',pageId:'reading',componentId:id});setReadingEventOpen(true);}:undefined} embedded={page === "pages" || layoutOnly} objectWorkbench={layoutOnly?{request:objectWorkbenchRequest,onHandled:()=>setObjectWorkbenchRequest(undefined),onRegionPreset:layoutSurface==="title"||layoutSurface==="reading"?takeLayoutPreset:undefined}:undefined} {...(activeFlowLayout?{initialTask:"style" as const}:{})} onTitleRegionPreset={layoutSurface==="title"&&validation.project?openTitlePreset:undefined} presetHistory={presetHistory} presetPreviewSurface={surface === "choice" && layoutSurface === "reading" ? "choice" : undefined} containerPresets={skin.containerPresets??[]} presetRequest={layoutPresetRequest} onPresetRequestHandled={()=>setLayoutPresetRequest(undefined)} previewViewport={activeFlowLayout?.viewport??previewViewport} nativeContentScope={nativeContentScope} onNativeContentScope={setNativeContentScope} onPreviewNativeStyle={(screens,label)=>{if(!screens){setNativeStylePreview(null);return;}if(!layoutSurface)return;setLayoutCanvasEditing(false);setLayoutState(layoutState);setNativeStylePreview({screens,label,basis:draft,surface:layoutSurface,selection:layoutSelection});if(isCompactAppearancePreview())setPreviewRequest(value=>value+1);}} nativeObjects={activeFlowLayout?.object&&!nativeObjects.some(row=>row.id===activeFlowLayout.object?.id)?[activeFlowLayout.object,...nativeObjects]:nativeObjects} screens={skin.screens??defaultWebPlayerScreens()} onScreensChange={(screens,reportAdoption)=>edit({...draft,skin:{...skin,screens}},draftVariables,reportAdoption)} canvasEditing={layoutCanvasEditing} onCanvasEditingChange={setLayoutCanvasEditing} key={layoutSurface+":"+(activeFlowLayout?.serial??"")} project={authorProject} previewContext={validation.project} value={skin.layout ?? defaultWebPlayerLayout()} surface={layoutSurface} reader={reader} onImportComponent={importLayoutBundle} importBlocked={dirty || configurationLoading} onTransferBlockingChange={setBundleBlocking} selection={layoutSelection} setSelection={setLayoutSelection} batchSelection={layoutBatchSelection} onBatchSelection={setLayoutBatchSelection} layoutArea={layoutArea} device={layoutDevice} setDevice={setLayoutDevice} visualState={layoutState} onVisualStateChange={setLayoutState} onPreviewMotion={previewMotion} onPreviewExit={previewExit} onPreviewEmphasis={previewEmphasis} emphasisPreviewMode={triggerTest ? "triggers" : emphasisPreview !== undefined ? "effect" : "normal"} motionPresets={skin.motionPresets ?? []} onMotionPresetsChange={motionPresets => edit({ ...draft, skin: { ...skin, motionPresets } })} interactionPresets={skin.interactionPresets ?? []} onInteractionPresetsChange={interactionPresets => edit({ ...draft, skin: { ...skin, interactionPresets } })} requestedInteraction={interactionLocation?.surface === layoutSurface ? interactionLocation : undefined} onInteractionLocate={usage => { if (!usage.componentId) return; setInteractionLocation(usage); setLayoutSelections(values => ({ ...values, [usage.surface]: usage.componentId! })); setLayoutBatchSelections(current => { const next = { ...current }; delete next[usage.surface]; return next; }); selectPreviewSurface(usage.surface); }} componentGroups={skin.componentGroups??[]} onComponentGroupsChange={componentGroups=>edit({...draft,skin:{...skin,componentGroups}})} templates={skin.componentTemplates ?? []} onTemplatesChange={componentTemplates => edit({ ...draft, skin: { ...skin, componentTemplates } })} requestedTemplateId={location?.surface === layoutSurface ? location.componentTemplateId : undefined} requestedStyleState={location?.surface === layoutSurface ? location.componentStyleState : undefined} requestedContent={location?.surface === layoutSurface && (location.focusLabel === "组件图片" || Object.values(WEB_LAYOUT_METER_ARTWORK_LABELS).some(label => label === location.focusLabel))} onOpenAssets={onOpenAssets} onChange={(layout,containerPresets,reportAdoption) => edit({ ...draft, skin: { ...skin, layout,...(containerPresets?{containerPresets}:{}) } },draftVariables,reportAdoption)} /> : null;
  const pageStyleImport = (id: string) => onImportSkin && <PlayerSkinBundleTools key={id} project={authorProject} appearance={draft}
    name={skinName} reader={reader} initialPageId={id} initialViewport={previewViewport}
    importBlocked={dirty||configurationLoading} onCommit={onImportSkin} onBlockingChange={setBundleBlocking} />;
  return <LayoutArrangementLibraryContext.Provider value={{library:skin.arrangementPresets??[],onChange:arrangementPresets=>edit({...draft,skin:{...skin,arrangementPresets}})}}><ReadingWorkspaceContext.Provider value={{ project: validation.project, reader }}><LayoutMotionBundleContext.Provider value={{library:skin.motionBundles ?? [],templates:skin.componentTemplates ?? [],onChange:motionBundles=>edit({...draft,skin:{...skin,motionBundles}})}}><LayoutKeyframeFragmentContext.Provider value={{library:skin.keyframeFragments ?? [],onChange:keyframeFragments=>edit({...draft,skin:{...skin,keyframeFragments}})}}><section className="player-appearance-editor skin-editor" data-appearance-page={page} aria-labelledby="player-appearance-heading">
    <header className="skin-editor-heading"><div><span className="skin-eyebrow">YOUR GAME, YOUR STYLE</span><h3 id="player-appearance-heading">让游戏有自己的样子</h3><p>按页面调整，直接查看真实播放器。外观随工程保存。</p></div><span className={`skin-draft-badge${dirty ? " is-dirty" : ""}`}>{dirty ? "外观草稿 · 待应用" : "外观已同步"}</span></header>

    <div className="skin-editor-layout">
      <div className="skin-page-bar">
        <nav className="skin-page-nav" aria-label="游戏界面分区">
          {(Object.keys(pageLabels) as Page[]).map(id => <button type="button" key={id} data-page={id} aria-pressed={page === id} disabled={bundleBlocking || readingBundleBlocking || configurationLoading} onClick={() => {
            inspector.current?.scrollTo?.({ top: 0 });
            setLayoutOnly(false);
            setPage(id);
            setSurface(id === "pages" ? selectedScreen === "additional" ? additionalLayoutSurface : selectedScreen : id === "skin" ? skinTask === "motion" ? "reading" : skinTask === "buttons" ? "choice" : "title" : id === "title" ? "title" : "reading");
          }}><StudioIcon name={pageIcons[id]} /><strong>{pageLabels[id]}</strong></button>)}
          <button ref={pageWorkbenchEntry} type="button" className="skin-page-workbench-entry" aria-haspopup="dialog" aria-expanded={pageWorkbenchOpen}
            disabled={bundleBlocking || readingBundleBlocking || configurationLoading} onClick={() => setPageWorkbenchOpen(true)}>
            <StudioIcon name="folder"/><strong>页面工作台</strong>
          </button>
        </nav>
        {page !== "custom" && <div className="skin-compact-preview-entry">
          <button type="button" aria-haspopup="dialog" onClick={() => setPreviewRequest(value => value + 1)}>打开预览</button>
        </div>}
      </div>
      {page==='custom'?<CustomPagesWorkspace onPreview={() => setPreviewRequest(value => value + 1)} libraryBlocked={bundleBlocking} styleImport={pageStyleImport} presetHistory={presetHistory} location={historyLocation??location} onPageIdentity={setCustomWorkbenchPage} savedSelections={customLayoutSelections} onSelectionsChange={setCustomLayoutSelections} openRequest={previewRequest} onOpenRequestConsumed={consumePreviewRequest} project={authorProject} value={draft} reader={reader} onOpenAssets={onOpenAssets} onChange={(next,reportAdoption)=>edit(next,draftVariables,reportAdoption)} onAdoptComposition={edit} importBlocked={dirty||configurationLoading} onTransferBlockingChange={setBundleBlocking} onImportComposition={onImportSkin?async(plan,signal)=>{const before=snapshot(),next=await onImportSkin(plan,signal);rememberApplied(next);setDraft(normalized(readWebPlayerAppearance(next)??DEFAULT_WEB_PLAYER_APPEARANCE));setDraftVariables(next.variables);setUndo([...undo.slice(-39),before]);setRedo([]);return next;}:undefined} onEditEntry={(surface,id)=>{setLayoutOnly(true);setPage(surface==='menu'?'pages':surface==='title'?'title':'reading');setSurface(surface);if(surface==='menu'){setSelectedScreen('menu');setOtherScreenMode('layout');}setLayoutSelections(s=>({...s,[surface]:id}));setInteractionLocation(undefined);}}/>:<><div ref={inspector} className="skin-inspector" aria-label={`${pageLabels[page]}参数`}>
        {layoutSurface && <nav className="skin-page-workbench-tabs" aria-label="页面工作台视图">
          <button type="button" aria-pressed={!layoutOnly} onClick={()=>{
            setLayoutOnly(false);setLayoutCanvasEditing(false);if(page==='pages')setOtherScreenMode('style');
            inspector.current?.scrollTo?.({top:0});
          }}>页面设置</button>
          <button ref={layoutOnlyEntry} type="button" aria-pressed={layoutOnly} onClick={()=>{setLayoutOnly(true);inspector.current?.scrollTo?.({top:0});}}>布局与图层</button>
        </nav>}
        {layoutOnly && layoutSurface ? <div className="skin-page-workbench-layout" role="region" aria-label="布局与图层">{layoutControls}</div> : <>
        {page === "pages" && <button className="rf-open" type="button" aria-haspopup="dialog" onClick={()=>setSystemOpen(true)}>
          {skin.systemMenu?"编辑系统菜单":"布置系统菜单"}</button>}
        {page === "pages" && <button className="rf-open" type="button" aria-haspopup="dialog" onClick={()=>setListsOpen(true)}>
          {skin.variableLists?"编辑可变列表":"布置可变列表"}</button>}
        {page === "pages" && <PlayerOtherScreenSettings
          screens={skin.screens ?? defaultWebPlayerScreens()} selected={selectedScreen}
          onSelect={id => { setSelectedScreen(id); setSurface(id === "additional" ? additionalLayoutSurface : id); }}
          savePreview={{ value: savePreviewIntent, onChange: setSavePreviewIntent }}
          additionalLayoutSurface={additionalLayoutSurface}
          onSelectAdditionalLayout={id => { setAdditionalLayoutSurface(id); setSurface(id); }}
          mode={otherScreenMode} onModeChange={mode => {
            setOtherScreenMode(mode);
            if (mode === "style") setLayoutCanvasEditing(false);
          }}
          layoutControls={layoutControls} freeLayout={!!layoutSurface && !!skin.layout?.[layoutSurface]?.enabled}
          onChange={screens => edit({ ...draft, skin: { ...skin, screens } })}
          onEditBackground={() => setBackgroundEditor(selectedScreen)}
          screenTools={selectedScreen === "save" && <>
            <div className="skin-screen-actions">
              <button type="button" aria-haspopup="dialog" disabled={!validation.project} onClick={event => openSaveButtonLook(event.currentTarget, undefined, undefined, previewViewport)}>编辑存读档按钮样式</button>
              <button type="button" aria-haspopup="dialog" disabled={!validation.project} onClick={event => openButtonLook("saveAction", event.currentTarget, undefined, previewViewport, savePreviewIntent)}>取用存读档槽位按钮样式</button>
            </div>
            {buttonLookShelf("saveAction")}
          </>}
        />}
        {page === "reading" && <>
        <button className="rf-open" type="button" aria-haspopup="dialog" onClick={()=>setFrameOpen(true)}>
          {skin.readingFrame?"编辑阅读构图":"布置阅读画面"}</button>
        <PlayerReadingObjectSettings pageTools={<div className="reading-bundle-header-actions"><button ref={readingPageToolsEntry} type="button" aria-haspopup="dialog" onClick={() => setReadingPageToolsOpen(true)}><StudioIcon name="settings" />阅读页面工具</button><ReadingTextPresetBundleTools project={authorProject} skin={skin} reader={reader} blocked={dirty || configurationLoading} onCommit={onImportSkin} onImported={acceptTextPresetBundle} onBlockingChange={setTextPresetBundleBlocking} /></div>} onEditRecipe={validation.project?openReadingRecipe:undefined} onCompareGroups={validation.project?(group,trigger)=>openReadingSelection(trigger,undefined,group):undefined} onSelectionPreset={validation.project?openReadingSelection:undefined} presetRequest={readingPresetRequest} onPresetRequestHandled={()=>setReadingPresetRequest(undefined)} onQuickBarPreset={validation.project?trigger=>openReadingViewport(trigger,"secondary"):undefined} onCustomizeChoice={(target,trigger,startAtPresets)=>{choiceCustomizationReturn.current=trigger;setChoiceCustomization({target,...(startAtPresets?{startAtPresets}:{})});}} reader={reader} onObjectPreview={previewReadingObject} projectForReadingPreview={projectForReadingPreview} device={layoutDevice} onDevice={setLayoutDevice} onEditLayout={() => { setSurface("reading"); setLayoutSelection("primary"); if (readingExtras.current) { readingExtras.current.scrollIntoView?.({ block: "nearest" }); } }} project={authorProject} skin={skin} target={readingTarget} state={readingState} onSelect={selectReadingObject} onState={state => { setReadingMotionPreview(undefined); setReadingState(state); }} onMotionPreview={setReadingMotionPreview} onReplay={() => setReadingReplay(value => value + 1)} onAdoptPreset={next=>edit({...draft,skin:next},draftVariables,true)} onChange={next => edit({ ...draft, skin: next })} onOpenAssets={onOpenAssets} /><ReadingGroupBundleTools project={authorProject} skin={skin} reader={reader} blocked={dirty||configurationLoading} initialViewport={previewViewport} onCommit={onImportSkin} onImported={acceptReadingBundle} onBlockingChange={setReadingBundleBlocking} /><div ref={readingExtras} className="skin-reading-extras"><h4>自由布局与附加组件</h4>{layoutControls}</div></>}
        {page === "reading" && <button type="button" className="skin-panel-command"
          aria-haspopup="dialog" onClick={() => setBackgroundEditor("reading")}>编辑页面背景</button>}
        {page === "title" && <><div className="skin-title-overview">
          <div className="skin-section-heading"><h4>标题画面</h4></div>
          <label>全作横屏画幅<select aria-label="全作横屏画幅" value={draft.landscapeFrame ?? "card"} onChange={event => {
            const { landscapeFrame: _previous, ...appearance } = draft;
            edit(event.currentTarget.value === "fit" ? { ...appearance, landscapeFrame: "fit" } : appearance);
          }}><option value="card">带边框的舞台</option><option value="fit">等比铺满窗口，余边留黑</option></select></label>
          <button type="button" className="skin-panel-command" aria-haspopup="dialog" onClick={() => setBackgroundEditor("title")}>编辑页面背景</button>
          <label>开始按钮文字<input aria-label="开始按钮文字" maxLength={24} value={skin.title.startLabel} onChange={event => group("title", { startLabel: event.target.value })} /></label>
          <label>标题与选章构图<select aria-label="标题与选章构图" value={skin.title.composition ?? "window"} onChange={event => {
            const {composition: _old, ...title} = skin.title;
            const value = event.currentTarget.value;
            edit({...draft,skin:{...skin,title:value === "poster" || value === "sidebar" || value === "stack" ? {...title,composition:value} : title}});
          }}><option value="window">标题卡片与段落列表</option><option value="poster">横排菜单与章节海报</option><option value="sidebar">左侧纵排菜单与段落列表</option><option value="stack">全景封面与左侧按钮组</option></select></label>
          {skin.title.composition && <label>标题标志图<select aria-label="标题标志图" value={skin.title.logoAssetId ?? ""} onChange={event => {
            const {logoAssetId: _previous, ...title} = skin.title;
            const image = event.currentTarget.value;
            edit({...draft, skin:{...skin, title:image ? {...title, logoAssetId:image} : title}});
          }}>{imageOptions(skin.title.logoAssetId ?? "")}</select></label>}
          {skin.title.composition && <label>标题前景图<select aria-label="标题前景图" value={skin.title.foreground?.assetId ?? ""} onChange={event => {
            const id = event.currentTarget.value;
            const {foreground, ...title} = skin.title;
            edit({...draft, skin:{...skin, title:id ? {...title, foreground:{align:"right", width:55, ...foreground, assetId:id}} : title}});
          }}>{imageOptions(skin.title.foreground?.assetId ?? "")}</select></label>}
          {skin.title.composition && skin.title.foreground && <div className="skin-title-fields">
            <label>前景位置<select aria-label="标题前景位置" value={skin.title.foreground.align}
              onChange={event => group("title", {foreground:{...skin.title.foreground!, align:event.currentTarget.value as "left" | "center" | "right"}})}>
              <option value="left">靠左</option><option value="center">居中</option><option value="right">靠右</option>
            </select></label>
            <label>前景最大宽度 · {skin.title.foreground.width}%<input type="range" aria-label="标题前景最大宽度" min="10" max="100" value={skin.title.foreground.width}
              onChange={event => group("title", {foreground:{...skin.title.foreground!, width:event.currentTarget.valueAsNumber}})}/></label>
          </div>}
          <StoryStartSettings project={authorProject} entries={draft.storyStarts ?? []} posters={skin.title.composition === "poster"} direct={draft.newGameEntry === "first"} directory={draft.storyStartLayout === "directory"} onChange={(storyStarts, direct, directory) => {
            const { storyStarts: _previous, newGameEntry: _mode, storyStartLayout: _directory, ...appearance } = draft;
            edit(storyStarts.length ? { ...appearance, storyStarts, ...(directory ? {storyStartLayout:"directory" as const} : {}), ...(direct ? {newGameEntry:"first" as const} : {}) } : appearance);
          }} />
          <label>标题简介<textarea aria-label="标题简介" maxLength={200} rows={2} value={draft.titleTagline} onChange={event => edit({ ...draft, titleTagline: event.target.value })} /></label>
          <label>标题封面<select aria-label="标题封面" value={draft.coverAssetId} onChange={event => edit({ ...draft, coverAssetId: event.target.value })}>{imageOptions(draft.coverAssetId)}</select></label>
          <div className="skin-title-fields">
            <label>封面展示<select aria-label="封面展示" value={skin.title.coverMode} onChange={event => group("title", { coverMode: event.target.value as "stage" | "card" })}><option value="stage">铺满舞台</option><option value="card">标题卡片内</option></select></label>
            <label>标题对齐<select aria-label="标题对齐" value={skin.title.align} onChange={event => group("title", { align: event.target.value as "left" | "center" | "right" })}><option value="left">左侧</option><option value="center">居中</option><option value="right">右侧</option></select></label>
          </div>
        </div>{ranges("title", titleRanges)}<button type="button" onClick={()=>{
          const defaults=defaultWebPlayerSkin(draft.theme,draft.accent);
          edit({...draft,skin:{...skin,title:{...defaults.title,startLabel:skin.title.startLabel,coverMode:skin.title.coverMode,coverOpacity:skin.title.coverOpacity},
            fonts:{...skin.fonts,title:defaults.fonts.title}}});
        }}>恢复标题样式默认</button><button type="button" disabled={!validation.project} onClick={event=>openButtonLook("titleStart",event.currentTarget)}>取用开始按钮样式</button><button type="button" disabled={!validation.project} onClick={event=>openButtonLook("titleStart",event.currentTarget,undefined,previewViewport,undefined,true)}>编辑开始按钮状态</button>{buttonLookShelf("titleStart")}</>}

        {page === "title" && layoutControls}
        {(page === "title" || page === "reading") && pageStyleImport(page)}
        {page === "fonts" && <PlayerFontWorkspace project={project} value={skin.fonts} onImportFont={onImportFont} onOpenAssets={onOpenAssets}
          onChange={(role, selection) => {
            group("fonts", { [role]: selection });
            selectPreviewSurface(role === "title" ? "title" : role === "ui" ? "choice" : "reading");
          }} />}
        {page === "skin" && <PlayerSkinWorkspace initialViewport={previewViewport} project={authorProject} draft={draft} task={skinTask} onTaskChange={task => { inspector.current?.scrollTo?.({ top: 0 }); setSkinTask(task); }} busy={bundleBlocking || configurationLoading} dirty={dirty} configurationLoading={configurationLoading} name={skinName} onNameChange={setSkinName} reader={reader} onEdit={edit} onMessage={setMessage} onPreviewSurface={setSurface} onBundleBlockingChange={setBundleBlocking} onConfigurationLoadingChange={setConfigurationLoading} onOpenAssets={onOpenAssets} onImportSkin={onImportSkin} validationError={validation.error} />}
      </>}</div><PlayerSkinPreview appearanceWorkspace compactExampleNote={page === "skin" || page === "fonts"} viewportComparison requestedViewport={flowViewportRequest} onViewportChange={setPreviewViewport} savePreviewIntent={savePreviewIntent} previewDevice={activeNativeStylePreview?layoutDevice:undefined} onPreviewDevice={activeNativeStylePreview?setLayoutDevice:undefined} componentState={activeNativeStylePreview?{componentId:layoutSelection,state:layoutState}:undefined} previewLabel={activeNativeStylePreview?.label??activeReadingReuse?.label} previewNotice={activeNativeStylePreview?<div className="reading-reuse-preview-notice" role="status"><strong>{activeNativeStylePreview.label} · 原生样式独立静音预览</strong><span>当前外观草稿保持。返回草稿或取用后继续编辑。</span>{nativeStyleValidation?.error&&<span role="alert">{nativeStyleValidation.error}</span>}<button type="button" onClick={()=>setNativeStylePreview(null)}>返回当前外观草稿</button></div>:activeReadingReuse?<div className="reading-reuse-preview-notice" role="status"><strong>{activeReadingReuse.label} · 独立静音试看</strong><span>当前外观草稿保持。先返回草稿，再确认应用。</span>{readingReuseValidation?.error && <span role="alert">{readingReuseValidation.error}</span>}<button type="button" onClick={()=>previewReadingObject(undefined)}>返回当前外观草稿</button></div>:undefined} readingDevice={layoutDevice} onReadingDevice={setLayoutDevice} onSelectReadingObject={page === "reading" ? selectReadingObject : undefined} onTakeReadingPreset={page === "reading" && !activeReadingReuse ? openReadingPreset : undefined} onTakeReadingSelection={page === "reading" && !activeReadingReuse && validation.project ? openReadingSelection : undefined} onSelectChoiceOption={page === "reading" && !activeReadingReuse ? (selection,trigger,startAtPresets)=>{choiceCustomizationReturn.current=trigger;selectReadingObject(selection.target);setChoiceCustomization({target:selection.target,selection,...(startAtPresets?{startAtPresets}:{})});}:undefined} readingObject={page === "reading" && (surface === "reading" || surface === "choice") ? { target: readingTarget, state: readingState, ...(readingMotionPreview ? { motionPreview: readingMotionPreview } : {}) } : undefined} readingReplay={readingReplay} onEndPreview={() => { setReadingMotionPreview(undefined); previewEmphasis("normal"); }} fitHeight openRequest={previewRequest} onOpenRequestConsumed={consumePreviewRequest} project={nativeStyleValidation?nativeStyleValidation.project:readingReuseValidation?readingReuseValidation.project:validation.project} reader={reader} surface={surface} setSurface={selectPreviewSurface} layoutEditor={!activeNativeStylePreview && layoutSurface && (surface === layoutSurface || surface === "choice" && layoutSurface === "reading") && previewPage && (previewPage.enabled || layoutSurface === "title" || layoutOnly) && validation.project ? { objectWorkbench:layoutOnly?{nativeLabel:selectedNativeLabel,onOpen:(destination,trigger)=>setObjectWorkbenchRequest({destination,trigger})}:undefined,titlePresetRegions:layoutSurface === "title",nativeContentScope,nativeSizing:{screens:skin.screens??defaultWebPlayerScreens(),onChange:screens=>edit({...draft,skin:{...skin,screens}})},onNativeObjects:reportNativeObjects,editing:layoutCanvasEditing,onEditingChange:editing=>{setLayoutCanvasEditing(editing);if(editing&&page==="pages")setOtherScreenMode("layout");},surface: layoutSurface, page: previewPage, selection: layoutSelection, batchSelection: layoutBatchSelection, onBatchSelection: setLayoutBatchSelection, onArea: reportLayoutArea, device: layoutDevice, visualState: layoutState, exitPreview, emphasisPreview, triggerTest, motionPreview, onSelect: id=>{if(page==="pages")setOtherScreenMode("layout");setLayoutSelection(id);}, onTakePreset:takeLayoutPreset, nativeGroupComparison:stageNativeComparison, onDevice: setLayoutDevice, onChange: next => edit({ ...draft, skin: { ...skin, layout: { ...skin.layout!, [layoutSurface]: next } } }) } : undefined} /></>}</div>
    {pageWorkbenchOpen && <PageWorkbenchSwitcher pages={skin.layout?.pages ?? []}
      current={page === 'custom' ? {kind:'custom',...(customWorkbenchPage?{pageId:customWorkbenchPage}:{})}
        : page === 'title' || page === 'reading' || page === 'pages' ? {kind:'builtin',surface} : undefined}
      onChoose={openPageTarget} onClose={closePageWorkbench}/>}
    {routeMapOpen && <RouteMapSettingsDialog project={authorProject} initial={skin.routeMap}
      onClose={() => {
        setRouteMapOpen(false);
        requestAnimationFrame(() => pageWorkbenchEntry.current?.focus({ preventScroll: true }));
      }}
      onApply={routeMap => {
        edit({ ...draft, skin: { ...skin, routeMap } });
        setMessage('已采用路线图，应用玩家外观后可保存到工程。');
        setRouteMapOpen(false);
        requestAnimationFrame(() => pageWorkbenchEntry.current?.focus({ preventScroll: true }));
      }}/>}
    {gameplayLayout && <GameplayLayoutDialog key={gameplayButtonTarget ? JSON.stringify(gameplayButtonTarget) : gameplayLayout}
      surface={gameplayLayout} project={authorProject} reader={reader} initialButton={gameplayButtonTarget}
      initial={skin.gameplayLayouts?.[gameplayLayout]} onClose={() => {
        setGameplayLayout(undefined);
        requestAnimationFrame(() => pageWorkbenchEntry.current?.focus({ preventScroll: true }));
      }} onApply={profiles => {
        const { gameplayLayouts, ...rest } = skin;
        const layouts = { ...gameplayLayouts };
        if (profiles) layouts[gameplayLayout] = profiles;
        else delete layouts[gameplayLayout];
        edit({ ...draft, skin: { ...rest, ...(Object.keys(layouts).length ? { gameplayLayouts: layouts } : {}) } });
        setMessage('已采用布局，应用玩家外观后可保存到工程。');
        setGameplayLayout(undefined);
        requestAnimationFrame(() => pageWorkbenchEntry.current?.focus({ preventScroll: true }));
      }}/>}
    {backgroundEditor && <PageBackgroundDialog key={backgroundEditor} project={authorProject} appearance={draft} surface={backgroundEditor}
      reader={reader} viewport={previewViewport} onOpenAssets={onOpenAssets} onDraftChange={setBackgroundDirty} onClose={() => setBackgroundEditor(undefined)}
      onApply={images => {
        edit({ ...draft, skin: { ...skin, images } });
        setBackgroundEditor(undefined);
      }} />}
    {readingSelection && <ReadingSelectionPresetDialog project={validation.project??authorProject} skin={skin} reader={reader} initialViewport={readingSelection.viewport??previewViewport} flow={readingSelection.flow}
      initialTarget={readingSelection.target} initialTargets={readingSelection.targets} initialGroup={readingSelection.group} compareGroups={readingSelection.compare} onClose={closeReadingSelection}
      onApply={next=>{edit({...draft,skin:next},draftVariables,true);closeReadingSelection();}}
      onSave={(next,name,mode)=>{edit({...draft,skin:next});setMessage(mode==='update'?`已局部更新「${name}」，可整步撤销。`:`已保存「${name}」到对话组合库。`);closeReadingSelection();}} />}
    {readingRecipe && <ReadingRecipeEditorDialog project={validation.project??authorProject} skin={skin} reader={reader} initialViewport={previewViewport}
      group={readingRecipe.group} onClose={closeReadingRecipe} onSave={(next,message)=>{edit({...draft,skin:next});setMessage(message);closeReadingRecipe();}} />}
    {saveButtonLook && validation.project && <SaveButtonLookDialog project={authorProject} appearance={draft} reader={reader}
      initialScope={saveButtonLook.scope} initialState={saveButtonLook.state} initialViewport={saveButtonLook.viewport??previewViewport}
      buttonLookShelf={(scope,state,blocked)=>buttonLookShelf("saveAction",state,saveButtonLook.viewport??previewViewport,scope,blocked,()=>setSaveButtonLook(undefined),()=>setSaveButtonLook({scope,state,viewport:saveButtonLook.viewport??previewViewport}))}
      standalone={skin.libraryOnly??(!readWebPlayerAppearance(project)?.skin && withoutLibraries(draft)===withoutLibraries(saved)
        ? (readWebPlayerAppearance(project) ? "base" : "native") : undefined)}
      onApply={next=>{edit({...draft,skin:next});closeSaveButtonLook();}} onClose={closeSaveButtonLook} />}
    {buttonPackage && validation.project && <ButtonLookPackageDialog project={authorProject} appearance={draft} reader={reader}
      target={buttonPackage.target} scope={buttonPackage.scope} initialViewport={buttonPackage.viewport??previewViewport}
      standalone={skin.libraryOnly??(!readWebPlayerAppearance(project)?.skin && withoutLibraries(draft)===withoutLibraries(saved)
        ? (readWebPlayerAppearance(project) ? "base" : "native") : undefined)}
      blocked={dirty||configurationLoading} onCommit={onImportSkin} onClose={closeButtonPackage}
      onImported={(next,preset,open)=>{
        acceptReadingBundle(next,preset.name,false);
        if(open){
          const hasProfiles=readWebPlayerAppearance(next)?.skin?.buttonLooks?.takeProfiles?.some(row=>row.source===preset.id)??false;
          setButtonPackage(undefined);openButtonLook(buttonPackage.target,buttonPackage.trigger,undefined,buttonPackage.viewport,savePreviewIntent,false,buttonPackage.scope,preset.id,hasProfiles);
        }
        else closeButtonPackage();
      }} />}
    {buttonLook?.batch && validation.project && <ButtonLookBatchDialog project={authorProject} appearance={draft} reader={reader}
      initialTarget={buttonLook.target} initialSource={buttonLook.source} initialState={buttonLook.state}
      initialViewport={buttonLook.viewport??previewViewport} initialSaveScope={buttonLook.saveScope}
      standalone={skin.libraryOnly??(!readWebPlayerAppearance(project)?.skin && withoutLibraries(draft)===withoutLibraries(saved)
        ? (readWebPlayerAppearance(project) ? "base" : "native") : undefined)}
      onApply={next=>{edit({...draft,skin:next});closeButtonLook();}} onClose={closeButtonLook} />}
    {buttonLook && !buttonLook.batch && validation.project && <ButtonLookDialog project={authorProject} appearance={draft} reader={reader}
      initialTarget={buttonLook.target} initialSource={buttonLook.source} initialState={buttonLook.state} initialViewport={buttonLook.viewport??previewViewport}
      saveIntent={buttonLook.saveIntent??savePreviewIntent} initialSaveScope={buttonLook.saveScope} editTitle={buttonLook.editTitle}
      standalone={skin.libraryOnly??(!readWebPlayerAppearance(project)?.skin && withoutLibraries(draft)===withoutLibraries(saved)
        ? (readWebPlayerAppearance(project) ? "base" : "native") : undefined)}
      onApply={next=>{edit({...draft,skin:next});closeButtonLook();}} onClose={closeButtonLook} />}
    {flowOpen && validation.project && <AppearanceFlowDialog project={validation.project} reader={reader} draft={dirty}
      initialViewport={flowViewport??previewViewport} onViewport={setFlowViewport} onEdit={editFlowPage} onClose={closeFlow} onLayoutEdit={setFlowLayoutEdit}
      storySource={onOpenStorySource ? { open: onOpenStorySource, blocked:
        dirty ? "请先应用或放弃游戏外观草稿，再回到写作。"
          : bundleBlocking || readingBundleBlocking || configurationLoading ? "请先完成当前的外观取用。"
          : comboSession?.groups.some(group => group.review && !group.skipped) ? "请先应用或结束当前跨页面取用。" : ""
      } : undefined}
      layerImport={onImportSkin ? {blocked:layerImportBlocked,message:layerImportMessage || (dirty ? "先应用或放弃外观草稿，再从风格包取用。" : ""),onPick:pickLayerBundle,
        combo:{ label: comboSession ? `组合清单 · ${comboSession.groups.length} 组` : "跨页面取用",
          active: comboSession ? comboSession.groups.find(row => row.recipe.id === comboSession.active && !row.skipped)?.recipe.name ?? "为组合添加一组" : undefined, onOpen:openCombo },
        recent:!comboSession&&lastLayerTake?{target:lastLayerTake.revision.target,canUndo:!!lastLayerTake.revision.edits.length,onReopen:reopenLayerTake,onUndo:undoLayerTake}:undefined} : undefined}
      onReadingTake={(targets,flow,viewport,trigger)=>{
        if(targets[0])setReadingSelection({target:targets[0],targets,flow,trigger,...(viewport?{viewport}:{})});
      }}
      onTitleEdit={(task,viewport,state)=>{
        if(task==="preset"){
          setFlowButtonBatch({targets:[{target:"titleStart",scope:WEB_SAVE_BUTTON_DEFAULT_SCOPE}],keys:["titleStart"],state:state??"normal",viewport});
        }else setFlowTitleEdit({task,viewport,state});
      }}
      onNativeEdit={(surface,objects,ids,viewport,presets,sample)=>setFlowNativeEdit({surface,objects,ids,viewport,presets,sample})}
      onButtonBatch={(location,kind,buttons,viewport)=>{
        if(!buttons[0])return;
        const page=skin.layout?.pages?.find(entry=>entry.id===location.customPageId);
        const targets:readonly BatchButtonTarget[]=kind==="choice" ? choiceButtonBatchTargets(choiceEffectBranches(authorProject))
          : kind==="custom" ? page ? customButtonBatchTargets(page) : []
          : kind==="save" ? [
              WEB_SAVE_BUTTON_DEFAULT_SCOPE,
              ...Object.keys(WEB_SAVE_BUTTON_KINDS).map(kind=>({kind,action:"all"} as WebSaveButtonScope)),
              ...Object.keys(WEB_SAVE_BUTTON_ACTIONS).map(action=>({kind:"all",action} as WebSaveButtonScope)),
              ...WEB_SAVE_BUTTON_SAMPLES,
            ].map(scope=>({target:"saveAction",scope}))
          : (["menu","artwork"] as const).map(target=>({target,scope:WEB_SAVE_BUTTON_DEFAULT_SCOPE}));
        const keys=buttons.flatMap(button=>{
          if(kind==="choice" && button.kind==="choice")return [choiceButtonTakeKey(button.selection.scope)];
          if(kind==="toolbar" && button.kind==="toolbar")return [button.target];
          if(kind==="save" && button.kind==="native" && button.saveScope)return [webSaveButtonScopeKey(button.saveScope)];
          if(kind==="custom" && button.kind==="component"){
            const target=targets.find(row=>row.target==="customButton" && row.componentId===button.id);
            return target?[buttonTargetTakeKey(target)]:[];
          }
          return [];
        }).filter(key=>targets.some(target=>buttonTargetTakeKey(target)===key));
        if(keys.length)setFlowButtonBatch({targets,keys:[...new Set(keys)],state:buttons[0].state,viewport});
      }} />}
    {flowOpen && onImportSkin && <input ref={layerFile} hidden type="file" aria-label="打开图层风格包" accept=".zip,application/zip" onChange={event=>{
      const file=event.target.files?.[0];event.target.value="";void loadLayerBundle(file);
    }}/>}
    {flowLayerImport && onImportSkin && <ImportSkinDialog bundle={flowLayerImport.bundle} project={project} reader={reader}
      initialViewport={flowLayerImport.request.viewport} scopedTarget={flowLayerImport.request.target} previousLayerTake={flowLayerImport.previous}
      combination={flowLayerImport.combination ? {
       recipe: flowLayerImport.combination.group?.recipe,
       options: flowLayerImport.combination.group?.review && skinScopedTargetKey(flowLayerImport.combination.group.review.target) === skinScopedTargetKey(flowLayerImport.request.target)
         ? flowLayerImport.combination.group.review.options : undefined,
       sharedChoices: Object.fromEntries((comboSession?.groups ?? []).flatMap(({ review, skipped }) => !review || skipped ? [] :
        review.assetIds.flatMap(id => review.options.choices[id] ? [[id, review.options.choices[id]]] : []))),
       onStage: stageComboGroup,
      } : undefined}
      onLayerApplied={(options,revision)=>setLastLayerTake({bundle:flowLayerImport.bundle,options,revision})}
      onCommit={(plan,signal)=>{
        if(dirty)throw Error("外观草稿已变化。请关掉取用窗口，应用或放弃草稿后重试。");
        return onImportSkin(plan,signal);
      }} onClose={()=>closeLayerBundle()} onDone={closeLayerBundle}/>}
    {flowOpen && comboReviewOpen && comboSession && onImportSkin && <SkinComboDialog session={comboSession} project={project} reader={reader} viewport={flowViewport ?? previewViewport}
      onChange={setComboSession} onPick={id => { setComboSession({ ...comboSession, active: id }); closeCombo(); }} onClose={closeCombo}
      onLocate={(id, trigger) => { comboLocateTrigger.current = trigger; setComboLocateId(id); }}
      onEnd={() => { setComboSession(undefined); setLayerImportMessage(""); closeCombo(); }}
      onCommit={async (plan, signal) => {
       if (dirty) throw Error("外观草稿已变化，请应用或放弃草稿后重试。");
       const before = snapshot();
       const next = await onImportSkin(plan, signal);
       rememberApplied(next);
       setDraft(normalized(readWebPlayerAppearance(next) ?? DEFAULT_WEB_PLAYER_APPEARANCE));
       setDraftVariables(next.variables);
       setUndo([...undo.slice(-39), before]);
       setRedo([]);
       setLastLayerTake(undefined);
       return next;
      }} onDone={count => { setComboSession(undefined); setLayerImportMessage(`已一次应用 ${count} 组设置。可继续试玩，完成后保存工程。`); closeCombo(); }}/>}
    {flowOpen && comboReviewOpen && comboSession && comboLocateGroup && <SkinComboLocateDialog key={comboLocateGroup.recipe.id}
      bundle={comboSession.bundle} project={project} recipe={comboLocateGroup.recipe} reviewed={comboLocateGroup.review?.target}
      reader={reader} viewport={flowViewport ?? previewViewport} onClose={() => {
        setComboLocateId(undefined);
        restoreFlowTrigger(comboLocateTrigger.current);
      }} onConfirm={(target, viewport) => {
       const trigger = comboLocateTrigger.current;
       if (!trigger || !skinComboGroupMatches(comboSession.bundle, project, comboLocateGroup.recipe, target)) return;
       setComboLocateId(undefined);
       setComboSession({ ...comboSession, active: comboLocateGroup.recipe.id });
       setLayerImportMessage("");
       setFlowLayerImport({ request: { target, viewport, trigger }, bundle: comboSession.bundle, combination: { group: comboLocateGroup, returnToCombo: true } });
      }} />}
    {flowLayoutEdit && validation.project && <AppearanceFlowLayoutDialog request={flowLayoutEdit} project={validation.project} skin={skin}
      reader={reader} history={presetHistory} onClose={closeFlowLayout} onChange={(next,adopted)=>edit({...draft,skin:next},draftVariables,adopted)} />}
    {flowButtonBatch && validation.project && <ButtonLookBatchDialog project={authorProject} appearance={draft} reader={reader}
      context={{targets:flowButtonBatch.targets,initialKeys:flowButtonBatch.keys,activeKey:flowButtonBatch.keys[0]}}
      transfer={onImportSkin ? {project,blocked:dirty||configurationLoading,commit:async(plan,signal)=>{
        const next=await onImportSkin(plan,signal);
        acceptReadingBundle(next,plan.appearance.skin?.buttonLooks?.presets?.at(-1)?.name??"按钮模板",false);
        return next;
      }} : undefined}
      initialState={flowButtonBatch.state} initialViewport={flowButtonBatch.viewport}
      standalone={skin.libraryOnly??(!readWebPlayerAppearance(project)?.skin && withoutLibraries(draft)===withoutLibraries(saved)
        ? (readWebPlayerAppearance(project) ? "base" : "native") : undefined)}
      onClose={()=>setFlowButtonBatch(undefined)}
      onApply={next=>{edit({...draft,skin:next},draftVariables,true);setFlowButtonBatch(undefined);}} />}
    {flowTitleEdit?.task==="region" && <TitleRegionPresetDialog project={authorProject} draft={draft} region="primary" reader={reader}
      initialViewport={flowTitleEdit.viewport} onClose={()=>setFlowTitleEdit(undefined)}
      onApply={next=>{edit({...draft,skin:next},draftVariables,true);setFlowTitleEdit(undefined);}} />}
    {flowTitleEdit?.task==="button" && <ButtonLookDialog project={authorProject} appearance={draft} reader={reader}
      initialTarget="titleStart" initialState={flowTitleEdit.state} initialViewport={flowTitleEdit.viewport} standalone={skin.libraryOnly} editTitle
      onClose={()=>setFlowTitleEdit(undefined)}
      onApply={next=>{edit({...draft,skin:next},draftVariables,true);setFlowTitleEdit(undefined);}} />}
    {flowNativeEdit && flowNativeProject && (flowNativeEdit.group ?
      <NativeObjectGroupDialog project={flowNativeProject} reader={reader} screens={skin.screens??defaultWebPlayerScreens()}
        surface={flowNativeEdit.surface} objects={flowNativeEdit.objects} appearanceSample={flowNativeEdit.sample} initialIds={flowNativeEdit.ids}
        initialGroupId={flowNativeEdit.group.id} excludeSuggestedIds={flowNativeEdit.group.excludeSuggestedIds}
        initialViewport={flowNativeEdit.viewport} initialDevice={flowNativeEdit.viewport?webLayoutViewportDevice(flowNativeEdit.viewport.width,flowNativeEdit.viewport.height):"desktop"}
        prepareScreens={prepareFlowNativeScreens} returnLabel="返回连贯试玩"
        onChange={next=>edit({...draft,skin:{...skin,screens:prepareFlowNativeScreens(next)}},draftVariables,true)}
        onClose={()=>setFlowNativeEdit(undefined)} /> :
      <NativeObjectBatchDialog project={flowNativeProject} reader={reader} screens={skin.screens??defaultWebPlayerScreens()}
        surface={flowNativeEdit.surface} objects={flowNativeEdit.objects} appearanceSample={flowNativeEdit.sample} initialId={flowNativeEdit.ids[0]} initialIds={flowNativeEdit.ids}
        initialViewport={flowNativeEdit.viewport} initialDevice={flowNativeEdit.viewport?webLayoutViewportDevice(flowNativeEdit.viewport.width,flowNativeEdit.viewport.height):"desktop"}
        independentViewport initialTask={flowNativeEdit.presets?"style":"appearance"} presetSelection={flowNativeEdit.presets}
        prepareScreens={prepareFlowNativeScreens}
        onSaveRecipe={screens=>{edit({...draft,skin:{...skin,screens}});setFlowNativeEdit(undefined);}}
        onSaveSelectionRecipe={screens=>edit({...draft,skin:{...skin,screens}})}
        onTakeSelectionRecipe={(id,ids,viewport,excludeSuggestedIds)=>setFlowNativeEdit({...flowNativeEdit,ids,viewport,group:{id,excludeSuggestedIds}})}
        onApply={next=>{edit({...draft,skin:{...skin,screens:prepareFlowNativeScreens(next)}},draftVariables,true);setFlowNativeEdit(undefined);}}
        onClose={()=>setFlowNativeEdit(undefined)} />)}
    {readingPageToolsOpen && <WorkspaceDialog title="阅读页面工具" className="reading-page-tools-dialog" onClose={() => setReadingPageToolsOpen(false)}>
      <div className="reading-page-tools-list">
        <button type="button" aria-haspopup="dialog" disabled={!validation.project} onClick={event => {
          setReadingPageToolsOpen(false);
          openReadingToolbar(readingPageToolsEntry.current ?? event.currentTarget);
        }}><StudioIcon name="settings" /><span><strong>编辑阅读快捷栏</strong><small>调整菜单和画面按钮的样式、反馈与设备布局。</small></span></button>
        <button type="button" aria-haspopup="dialog" disabled={!validation.project} onClick={event => {
          setReadingPageToolsOpen(false);
          openReadingViewport(readingPageToolsEntry.current ?? event.currentTarget);
        }}><StudioIcon name="appearance" /><span><strong>阅读按画幅覆盖</strong><small>{skin.readingViewportRules?.length ?? 0} 条规则 · 按屏幕尺寸调整对白框、选项和快捷栏。</small></span></button>
        <button type="button" aria-haspopup="dialog" onClick={() => {
          setReadingPageToolsOpen(false);
          setReadingEventOpen(true);
        }}><StudioIcon name="sparkles" /><span><strong>条件与事件调用阅读搭配</strong><small>随剧情变量、角色关系或互动结果改变阅读样式。</small></span></button>
      </div>
    </WorkspaceDialog>}
    {readingEventOpen && <ReadingEventDialog project={authorProject} skin={skin} reader={reader} initialEvent={readingEventSource}
      onClose={() => { setReadingEventOpen(false);setReadingEventSource(undefined);const trigger=readingEventOrigin.current;readingEventOrigin.current=null;requestAnimationFrame(() => (trigger?.isConnected?trigger:readingPageToolsEntry.current)?.focus({ preventScroll: true })); }}
      onApply={plan => edit({ ...draft, skin: plan.skin }, plan.variables)} />}
    {systemOpen && <SystemMenuDialog initial={skin.systemMenu} project={authorProject} reader={reader ?? null}
      onClose={()=>setSystemOpen(false)} onApply={config=>{
        const {systemMenu:_previous,...rest}=skin;
        edit({...draft,skin:config ? {...rest,systemMenu:config} : rest});
        setSystemOpen(false);
      }}/>}
    {listsOpen && <VariableListsDialog initial={skin.variableLists} project={authorProject} reader={reader ?? null}
      onClose={()=>setListsOpen(false)} onApply={config=>{
        const {variableLists:_previous,...rest}=skin;
        edit({...draft,skin:config ? {...rest,variableLists:config} : rest});
        setListsOpen(false);
      }}/>}
    {frameOpen && <ReadingFrameDialog skin={skin} project={authorProject} reader={reader ?? null}
      onClose={()=>setFrameOpen(false)} onApply={frame=>{
        const {readingFrame:_previous,...rest}=skin;
        edit({...draft,skin:frame ? {...rest,readingFrame:frame} : rest});
        setFrameOpen(false);
      }}/>}
    {readingToolbarOpen && <ReadingToolbarDialog project={authorProject} appearance={draft} reader={reader}
      initialViewport={toolbarViewportOverride??previewViewport} initialButton={toolbarButtonOverride} startAtPresets={readingToolbarOpen==="presets"} onClose={closeReadingToolbar}
      importBlocked={dirty||configurationLoading} onCommit={onImportSkin}
      buttonLookShelf={(target,state,viewport,blocked)=>buttonLookShelf(target,state,viewport,undefined,blocked,()=>setReadingToolbarOpen(undefined),()=>{
        setToolbarButtonOverride({target,state});setToolbarViewportOverride(viewport);setReadingToolbarOpen("edit");
      })}
      onOpenButtonLooks={(target,state,viewport)=>{setReadingToolbarOpen(undefined);openButtonLook(target,readingPageToolsEntry.current,state,viewport);}}
      onImported={(next,name,applied)=>{acceptReadingBundle(next,name,applied);closeReadingToolbar();}}
      standalone={skin.libraryOnly??(!readWebPlayerAppearance(project)?.skin && withoutLibraries(draft)===withoutLibraries(saved)
        ? (readWebPlayerAppearance(project) ? "base" : "native") : undefined)}
      onApply={next=>{edit({...draft,skin:next});closeReadingToolbar();}}/>}
    {readingViewportOpen && <ReadingViewportRulesDialog project={authorProject} appearance={draft}
      initialViewport={previewViewport} initialRegion={readingViewportRegion} reader={reader} onClose={()=>closeReadingViewport()}
      onApply={next=>{edit({...draft,skin:next});closeReadingViewport(true);}}/>}
    {choiceCustomization && <ChoiceOptionCustomizer buttonTransfer={onImportSkin ? {project,blocked:dirty||configurationLoading,commit:async(plan,signal)=>{const next=await onImportSkin(plan,signal);acceptReadingBundle(next,plan.appearance.skin?.buttonLooks?.presets?.at(-1)?.name??"按钮模板",false);return next;}} : undefined} initialState={choiceCustomization.state} initialViewport={choiceCustomization.viewport} project={authorProject} skin={skin} reader={reader} selection={choiceCustomization.selection} initialTarget={choiceCustomization.target} startAtPresets={choiceCustomization.startAtPresets ?? false} takeMemory={choiceTakeMemory} onApply={next=>edit({...draft,skin:next})} onClose={closeChoiceCustomization}/>}
    {titlePresetRequest && <TitleRegionPresetDialog project={authorProject} draft={draft} region={titlePresetRequest.region} reader={reader} initialViewport={previewViewport} onClose={closeTitlePreset} onApply={next=>{edit({...draft,skin:next});closeTitlePreset();}}/>}
    {validation.error && <p className="skin-validation" role="alert">{validation.error}</p>}
    <div className="player-appearance-actions skin-apply-bar">
      <span className="skin-apply-status" data-dirty={dirty}>{dirty ? "预览正在使用草稿，应用后写入工程。" : "外观已同步"}</span>
      <div className="skin-history">
        <button type="button" aria-label="撤销外观调整" title="撤销外观调整" disabled={!undo.length} onClick={()=>moveAppearanceHistory("undo")}>↶</button>
        <button type="button" aria-label="重做外观调整" title="重做外观调整" disabled={!redo.length} onClick={()=>moveAppearanceHistory("redo")}>↷</button>
      </div>
      <button type="button" className="skin-more-actions" aria-haspopup="dialog" onClick={() => setAppearanceActionsOpen(true)}>更多操作</button>
      <button type="button" ref={flowEntry} className="skin-flow-entry" disabled={!validation.project||configurationLoading||bundleBlocking||readingBundleBlocking} onClick={()=>setFlowOpen(true)}>外观连贯试玩</button>
      <button type="button" aria-label="应用玩家外观" disabled={!dirty || !!validation.error || configurationLoading || !!activeReadingReuse} onClick={() => {
        if(!validation.project)return;
        rememberApplied(validation.project);
        setDraft(normalized(readWebPlayerAppearance(validation.project) ?? DEFAULT_WEB_PLAYER_APPEARANCE));
        setDraftVariables(validation.project.variables);
        onChange(validation.project);
        setAppearanceHistoryFeedback(undefined);
        setMessage(draftVariables.variables.some(v=>!project.variables.variables.some(saved=>saved.id===v.id))?"玩家外观和新变量已应用。保存工程后，导出的游戏使用这套外观。":"玩家外观已应用。保存工程后，导出的游戏使用这套外观。");
      }}>应用外观</button>
      <button type="button" className="skin-secondary-action" aria-label="放弃外观修改" disabled={!dirty} onClick={discardAppearance}>放弃修改</button>
      <button type="button" className="skin-secondary-action" aria-label="恢复默认外观" onClick={restoreAppearanceDefaults}>恢复默认</button>
      {appearanceHistoryFeedback && <div className="skin-footer-history"><AppearanceHistoryDetails feedback={appearanceHistoryFeedback} onLocate={locateAppearanceHistoryObject}/></div>}
    </div>
    {appearanceActionsOpen && <WorkspaceDialog title="外观操作" className="skin-more-actions-dialog" onClose={() => setAppearanceActionsOpen(false)}>
      <div className="skin-more-actions-grid">
        <button type="button" disabled={!undo.length} onClick={() => moveAppearanceHistory("undo")}>撤销外观调整</button>
        <button type="button" disabled={!redo.length} onClick={() => moveAppearanceHistory("redo")}>重做外观调整</button>
        <button type="button" disabled={!dirty} onClick={() => { discardAppearance(); setAppearanceActionsOpen(false); }}>放弃外观修改</button>
        <button type="button" onClick={() => { restoreAppearanceDefaults(); setAppearanceActionsOpen(false); }}>恢复默认外观</button>
      </div>
      {appearanceHistoryFeedback && <AppearanceHistoryDetails feedback={appearanceHistoryFeedback} onLocate={change => {
        setAppearanceActionsOpen(false);
        locateAppearanceHistoryObject(change);
      }}/>}
    </WorkspaceDialog>}
    {message && <p className="skin-message" role="status">{message}</p>}
  </section></LayoutKeyframeFragmentContext.Provider></LayoutMotionBundleContext.Provider></ReadingWorkspaceContext.Provider></LayoutArrangementLibraryContext.Provider>;
}
