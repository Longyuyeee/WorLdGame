import {isExternalPortraitMime,externalPortraitOf,hasWebReadingViewportLayout,layeredPortraitBindings,layeredPortraitOf,portraitPerformanceAssets,matchingWebLayoutViewportRule,resolveWebLayoutViewport,webLayoutContainerAncestors,webLayoutViewportDevice,WEB_NATIVE_CONTENT_STATES,type WebNativeContentState} from '@world-studio/project-domain';
import {nativeContentExperimentComponents} from './native-content-experiment';
import {NativePageObjectCanvas} from './NativePageObjectCanvas';
import {webLayoutIsPanel,webLayoutRegionNames,type WebNativeRegionSurface} from '@world-studio/project-domain';
import {PerformanceStageObjectCanvas,type PerformanceStageObjectBinding} from './PerformanceStageObjectCanvas';
import type {ReadingEventTestRequest} from '@world-studio/project-domain';
import {isConditionalPerformanceStatuses,isReadingEventReports,isReadingEventExecutions,type ReadingEventExecution,type ConditionalPerformanceStatus,type ReadingEventReport} from '@world-studio/project-domain';
import {ConversationObjectCanvas,type ConversationObjectPicking} from './ConversationObjectCanvas';
import {isCustomDetailMetrics,type CustomDetailMetrics} from '@world-studio/player-shell/detail-metrics';
import {customPageExperimentComponents} from '@world-studio/project-domain';
import {CharacterPlaybackControls,useCharacterPlaybackControls,type CharacterPlaybackPreview} from "./CharacterPlaybackControls";
import {CharacterPhasePointCanvas} from './CharacterPhasePointCanvas';
import type {CharacterPhasePointBinding} from './motion-editing-view';
import {CharacterStageShapeCanvas,type CharacterStageShapePreview} from "./CharacterStageShapeCanvas";
import type {CharacterShapeHandle} from "./character-stage-shape";
import {readingScopeTestContext} from "./reading-scope-context";
import type {WebReadingLineScope} from "@world-studio/project-domain";
import {isReadingPlaybackStatus,type ReadingPlaybackStatus} from "@world-studio/player-shell/layout";
import { hasChoiceOption, type ChoiceObjectSelection } from "./choice-customization";
import { ReadingTimingStageCanvas, type ReadingTimingStageBinding } from "./ReadingTimingStageCanvas";
import { LayoutMotionStageCanvas,type LayoutMotionStageBinding } from "./LayoutMotionStageCanvas";
import {sceneVoiceMarkerAssets,stageEffectTextureIds,stageParticleBurstTextureIds} from "@world-studio/story-core";
import type {ParticleBurstStageBinding} from "./particle-burst-stage";
import {ParticleBurstStageCanvas} from "./ParticleBurstStageCanvas";
import {ParticleBurstBatchCanvas} from './ParticleBurstBatchCanvas';
import type { SceneRangePreview } from '@world-studio/player-shell';
import type { StageEffectPreview } from "@world-studio/player-shell/stage-effects";
import { BackgroundStageCanvas, type BackgroundStageBinding } from "./BackgroundStageCanvas";
import { inspectDirectiveArguments } from "@world-studio/story-language";
import type { BackgroundTransitionPreview } from "@world-studio/player-shell/background";
import { CameraStageCanvas, type CameraStageBinding } from "./CameraStageCanvas";
import { CharacterStageArrangementCanvas,type CharacterStageArrangementBinding } from "./CharacterStageArrangementCanvas";
import { useStageCanvasViewport } from "./use-stage-canvas-viewport";
import { CharacterStagePlacementCanvas, type CharacterStagePlacementPreview } from "./CharacterStagePlacementCanvas";
import type { ExitPathPoint } from "./character-exit-path";
import { CharacterStagePivotCanvas, type CharacterStagePivotPreview } from "./CharacterStagePivotCanvas";
import { useMotionViewState } from "./motion-editing-view";
import { CharacterStagePathCanvas, type CharacterStagePathPreview } from "./CharacterStagePathCanvas";
import { PlayerReadingObjectCanvas } from "./PlayerReadingObjectCanvas";
import type { WebReadingObjectTarget, WebLayoutVisualState } from "@world-studio/project-domain";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { itemFeedbackCueAssets, webStoryStartImageIds, webPlayerSkinReferences, webPlayerFontAssets, readSharedInventory, readWebPlayerAppearance, WEB_PLAYER_SCREEN_LABELS, WEB_ADDITIONAL_LAYOUT_LABELS, webLayoutIsAdditional, type WebAdditionalLayoutSurface, type WebPlayerScreenId, type CanonicalProject, type JsonObject } from "@world-studio/project-domain";
import type { BlobDigest } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import { browserBlobDigest } from "./browser-blob-digest";
import { inspectPreviewComponent, PlayerLayoutCanvas, revealPreviewComponent, type LayoutEditorBinding, type LayoutIssueLocation, type LayoutIssueNavigation } from "./PlayerLayoutCanvas";
import { componentLabel } from "./layout-component-authoring";
import { PREVIEW_VIEWPORT_PRESETS, PreviewViewportControls, type PreviewViewportId, type PreviewViewportSize } from "./PreviewViewportControls";

import type { LayoutStatePreview } from "@world-studio/player-shell/layout";
import type { WebLayoutVariableValues } from "@world-studio/project-domain";
import { LayoutStateExperiment } from "./LayoutStateExperiment";
import { webLayoutVariableValues } from "@world-studio/project-domain";
import { useAppearanceFlowAssets } from "./use-appearance-flow-assets";
import type { WebPlayerAppearance } from "@world-studio/project-domain";

import type { AppearanceFlowSample } from "@world-studio/player-shell";

export type SkinPreviewSurface = "title" | "reading" | "choice" | WebPlayerScreenId | WebAdditionalLayoutSurface;
export interface AppearanceFlowLocation {
  readonly surface: SkinPreviewSurface | "custom";
  readonly customPageId?: string;
  readonly saveIntent?: "save" | "load";
  readonly savePosition?: { view: "manual" | "auto" | "quick" | "checkpoint" | "backup"; page: 0 | 1 };
  readonly galleryAssetId?: string;
}
export function skinPreviewProject(project: CanonicalProject, surface: SkinPreviewSurface, previewId: string, readingTarget?: WebReadingObjectTarget, readingSample?: string, choiceScope?: { readonly sceneId: string; readonly choiceId: string },readingScope?:WebReadingLineScope,readingStageContext=false, endingName?:string): CanonicalProject | null {
  const all = project.scenes.flatMap(scene => project.scripts[scene.id]?.statements ?? []);
  let sample = surface === "choice" ? all.find(item => item.kind === "choice") : all.find(item => item.kind === "dialogue") ?? all.find(item => item.kind === "narration");
  if (surface === "choice" && choiceScope) {
    sample = project.scripts[choiceScope.sceneId]?.statements.find(item => item.kind === "choice" && item.id === choiceScope.choiceId);
    if (!sample) return null;
  }
  if(surface==="reading" && readingScope){sample=project.scripts[readingScope.sceneId]?.statements.find(row=>(row.kind==="dialogue" || row.kind==="narration") && row.textId===readingScope.textId);if(!sample)return null;}
  const exampleName = !readingScope && readingTarget === "name" && !all.some(item => item.kind === "dialogue");
  const exampleSpeaker = String(project.characters.characters[0]?.id ?? "skin_preview_speaker");
  if (exampleName) sample = { id: "skin_preview_line", kind: "dialogue", speakerId: exampleSpeaker, textId: "skin_preview_words", text: "这是一段姓名框示例对白。可以独立调整我的字体、颜色和入场效果。" };
  if (surface === "choice" && !sample) sample = { id: "skin_preview_choice", kind: "choice", promptTextId: "skin_preview_prompt", prompt: "这封来信，你想怎样回应？", options: [{ id: "skin_preview_option_1", labelTextId: "skin_preview_label_1", label: "现在就去约定的站台", targetSceneId: "skin_preview_exit" }, { id: "skin_preview_option_2", labelTextId: "skin_preview_label_2", label: "把心意写进下一封信", targetSceneId: "skin_preview_exit" }] };
  if (surface === "reading" && !sample) sample = { id: "skin_preview_line", kind: "narration", textId: "skin_preview_words", text: "雨停了，窗外亮起一束温柔的光。这是一段阅读样式示例。" };
  if (readingSample !== undefined && sample && (sample.kind === "dialogue" || sample.kind === "narration")) sample = { ...sample, text: readingSample };
  const sourceScene = surface==="reading" && readingScope?project.scenes.find(row=>row.id===readingScope.sceneId):surface === "choice" && sample ? project.scenes.find(item=>project.scripts[item.id]?.statements.some(row=>row.kind === "choice" && row.id===sample!.id)) : undefined;
  const scene = surface === "choice" && choiceScope ? project.scenes.find(item => item.id === choiceScope.sceneId) : sourceScene ?? project.scenes.find(item => item.id === project.manifest.entrySceneId) ?? project.scenes[0];
  const chapter = project.chapters[0];
  if (!scene || !chapter) return null;
  const background = all.find(item => item.kind === "direction" && item.command === "background" && /\basset=/u.test(String(item.summary)));
  const character = all.find(item => item.kind === "direction" && item.command === "show" && /\basset=/u.test(String(item.summary)));
  const prefix=readingStageContext&&readingScope&&sample?project.scripts[readingScope.sceneId]?.statements.slice(0,project.scripts[readingScope.sceneId]!.statements.findIndex(row=>row.id===sample!.id)).filter(row=>{if(row.kind!=='direction'||!['background','show','camera','textbox'].includes(String(row.command)))return false;const p=inspectDirectiveArguments(String(row.summary)).parameters;return (!p.awaitMode||p.awaitMode==='detached')&&(!p.effectPolicy||p.effectPolicy==='pure');}):undefined;
  const cues = prefix??[background, character].filter(item => !!item);
  // Choices must lead to a reachable ending, rather than looping to the sample.
  const exitId = scene.id === "skin_preview_exit" ? "skin_preview_exit_2" : "skin_preview_exit";
  const ending = { id: "skin_preview_end", kind: "end", endingName: surface === "ending" ? endingName ?? String(all.find(item => item.kind === "end")?.endingName ?? "故事结束") : "外观片段预览完成" };
  const sampleContent = surface === "ending" ? [] : sample ? [{ ...sample, ...(sample.kind === "choice" && Array.isArray(sample.options) ? { options: sample.options.map((option, index) => { const item = option as JsonObject; return { id: String(item.id ?? `skin_preview_option_${index}`), label: String(item.label ?? "选项"), targetSceneId: exitId }; }) } : {}) }] : [{ id: "skin_preview_line", kind: "narration", textId: "skin_preview_words", text: "在这里预览游戏界面。写下正文后，将显示作品中的片段。" }];
  const statements = [...cues, ...sampleContent, ...(surface === "choice" ? [] : [ending])];
  const scenes = [{ ...scene, title: "外观片段预览" }, ...(surface === "choice" ? [{ ...scene, id: exitId, title: "外观预览完成", scriptPath: `scripts/${exitId}.json`, layoutPath: `layouts/${exitId}.json` }] : [])];
  const scripts = { [scene.id]: { schemaVersion: 1 as const, sceneId: scene.id, statements }, ...(surface === "choice" ? { [exitId]: { schemaVersion: 1 as const, sceneId: exitId, statements: [ending] } } : {}) };
  const { preservedFields } = project.variables;
  // The isolated snippet replaced the original reply destinations and acquisition points.
  const variables = preservedFields?.sharedInventory === undefined ? project.variables : {
    ...project.variables,
    preservedFields: { ...preservedFields, sharedInventory: { ...readSharedInventory(project), sources: [], commands: [] } },
  };
  return { ...project, ...(exampleName && !project.characters.characters.length ? { characters: { ...project.characters, characters: [{ id: exampleSpeaker, displayName: "来信者" }] } } : {}), manifest: { ...project.manifest, projectId: previewId, entrySceneId: scene.id }, chapters: [{ ...chapter, scenePaths: scenes.map(item => `scenes/${item.id}.json`) }], scenes, scripts, variables, layouts: Object.fromEntries(scenes.map(item => [item.id, { schemaVersion: 1 as const, sceneId: item.id, nodes: [] }])), testRoutes: { schemaVersion: 1, routes: [] }, ui: { ...project.ui, screens: [] } };
}

export function PlayerSkinPreview({ activityTrial,itemFeedback,itemFeedbackItem,sceneRange,onFlowLocation,onFlowDocument,flowAppearance,flowProject,flowPicking,appearanceSample,requestedViewport,onlyViewportControls,viewportInHeader=false,saveLookSample,savePreviewIntent,savePreviewPosition,stageObjects,onTestVariableValues,testPerformanceEvent,readingStageContext=false,onConditionalPerformanceStatus,onReadingEventReports,readingEventStory=false,respectReadingLineOverrides=false,hideStateExperiment=false,hideObjectPicker=false,startNativePicking=false,resetProgressOnReplay=false,testVariableValues,conversationPicking,viewportComparison=false,comparisonViewport,initialViewport,replayRequest=0,onReplay,locateLayoutComponent,onViewportChange,previewDevice,onPreviewDevice,onDetailMetrics, customListItem, customPageId, characterPlayback,readingLineBase,readingScope,readingSample,onReadingPlaybackStatus,readingTiming, layoutMotionStage,previewNotice,previewLabel,stageBurst,stageEffectPreview, stageBackground, backgroundTransition, stageCamera, stageArrangement, storyPathTools, stagePath, stagePivot, stageShape, phasePoint,stagePlacement, project, reader, surface, setSurface, storyPreview, layoutEditor, componentState, nativeContentPreview, onEndPreview, fitHeight = false, readOnlyStage = false, appearanceWorkspace = false, compactExampleNote = false, openRequest = 0, onOpenRequestConsumed, fixedSurface = false, allowStop = false, readingObject, readingReplay = 0, storyReplay = 0, storyPreviewLabel, onSelectReadingObject, onTakeReadingPreset, onTakeReadingSelection, onSelectChoiceOption, choiceBatch, selectedOptionId, readingDevice, onReadingDevice }: { readonly itemFeedbackItem?:Pick<import("@world-studio/project-domain").SharedItem,"name"|"detail"|"image">|undefined; readonly itemFeedback?:import("@world-studio/project-domain").ItemFeedbackCue|undefined; readonly sceneRange?:SceneRangePreview|undefined;readonly stageObjects?:PerformanceStageObjectBinding|undefined;readonly onTestVariableValues?:((values:WebLayoutVariableValues)=>void)|undefined;readonly testPerformanceEvent?:ReadingEventTestRequest|null|undefined;readonly readingStageContext?:boolean;readonly onConditionalPerformanceStatus?:((rows:readonly ConditionalPerformanceStatus[])=>void)|undefined;readonly onReadingEventReports?:((rows:readonly ReadingEventReport[],executions:readonly ReadingEventExecution[],run:string)=>void)|undefined;readonly readingEventStory?:boolean;readonly testVariableValues?:WebLayoutVariableValues|undefined;readonly respectReadingLineOverrides?:boolean;readonly hideStateExperiment?:boolean;readonly hideObjectPicker?:boolean;readonly startNativePicking?:boolean|undefined;readonly resetProgressOnReplay?:boolean;readonly conversationPicking?:ConversationObjectPicking|undefined;readonly viewportComparison?:boolean;readonly comparisonViewport?:PreviewViewportSize|undefined;readonly initialViewport?:PreviewViewportSize|undefined;readonly replayRequest?:number;readonly onReplay?:()=>void;readonly locateLayoutComponent?:{id:string;surface:LayoutEditorBinding['surface'];issueNavigation?:LayoutIssueNavigation|undefined;hiddenAbove?:readonly string[]|undefined}|undefined;readonly saveLookSample?:import("@world-studio/project-domain").WebSaveButtonSample|undefined; readonly savePreviewIntent?: "save" | "load" | undefined; readonly savePreviewPosition?: AppearanceFlowLocation["savePosition"]; readonly onlyViewportControls?:boolean | undefined; readonly viewportInHeader?:boolean | undefined; readonly requestedViewport?: {size:PreviewViewportSize;serial:number} | undefined; readonly flowProject?: CanonicalProject | undefined; flowPicking?: boolean; readonly appearanceSample?: AppearanceFlowSample | undefined; readonly flowAppearance?: import("@world-studio/project-domain").WebPlayerAppearance | null | undefined; readonly onFlowDocument?: ((document:Document|null)=>void) | undefined; readonly onFlowLocation?: ((location:AppearanceFlowLocation|undefined)=>void) | undefined; readonly onViewportChange?:((size:PreviewViewportSize)=>void)|undefined;readonly previewDevice?:"desktop"|"mobile"|undefined;readonly onPreviewDevice?:((device:"desktop"|"mobile")=>void)|undefined; readonly onDetailMetrics?:((value:CustomDetailMetrics)=>void)|undefined; readonly customListItem?:import("@world-studio/project-domain").CustomItemOrigin|undefined; readonly customPageId?:string|undefined; readonly characterPlayback?:CharacterPlaybackPreview|undefined;readonly readingLineBase?:"native"|"base"|undefined;readonly readingScope?:WebReadingLineScope|undefined;readonly readingSample?:string|undefined;readonly onReadingPlaybackStatus?:((value:ReadingPlaybackStatus)=>void)|undefined;readonly readingTiming?: ReadingTimingStageBinding | undefined; readonly layoutMotionStage?:LayoutMotionStageBinding|undefined;readonly previewLabel?:string|undefined;readonly previewNotice?:import("react").ReactNode;readonly stageBurst?:ParticleBurstStageBinding|undefined; readonly stageEffectPreview?:StageEffectPreview|undefined; readonly stageBackground?: BackgroundStageBinding | undefined; readonly backgroundTransition?:BackgroundTransitionPreview | undefined; readonly stageCamera?:CameraStageBinding | undefined; readonly stageArrangement?:CharacterStageArrangementBinding|undefined; readonly stagePlacement?:CharacterStagePlacementPreview | undefined; readonly storyPathTools?: import("react").ReactNode; readonly stageShape?:CharacterStageShapePreview|undefined;readonly phasePoint?:{binding:CharacterPhasePointBinding;slot:string}|undefined; readonly stagePivot?: CharacterStagePivotPreview | undefined; readonly stagePath?: CharacterStagePathPreview | undefined; readonly readingDevice?: "desktop" | "mobile" | undefined; readonly onReadingDevice?: ((device: "desktop" | "mobile") => void) | undefined; readonly choiceBatch?: {selected:readonly import("@world-studio/project-domain").WebChoiceOptionScope[];onToggle:(scope:import("@world-studio/project-domain").WebChoiceOptionScope)=>void;onTake:()=>void;disabled:boolean}|undefined; readonly onSelectChoiceOption?: ((selection:ChoiceObjectSelection,trigger:HTMLButtonElement,startAtPresets?:boolean)=>void)|undefined; readonly selectedOptionId?:string|undefined; readonly onTakeReadingSelection?: ((trigger: HTMLButtonElement, target: WebReadingObjectTarget) => void) | undefined; readonly onTakeReadingPreset?: ((target: WebReadingObjectTarget, trigger: HTMLButtonElement) => void) | undefined; readonly onSelectReadingObject?: ((target: WebReadingObjectTarget) => void) | undefined; readonly readingObject?: { readingEnsemblePhase?:"entrance"|"emphasis"|"exit";choiceEnsemblePhase?:"entrance"|"exit";choiceButtonState?:import("@world-studio/project-domain").WebChoiceButtonEffectState; target: WebReadingObjectTarget; state: WebLayoutVisualState; selectedTargets?: readonly WebReadingObjectTarget[]; motionPreview?: import("@world-studio/player-shell/layout").LayoutMotionPreview; motionInstance?: number | undefined; readonly appearanceOnly?: boolean; choiceScope?: {sceneId:string;choiceId:string} | undefined; motionTest?: import("@world-studio/player-shell/layout").ReadingMotionTest; choiceMotionTest?: import("@world-studio/player-shell/layout").ChoiceMotionTest; revealSample?: number } | undefined; readonly readingReplay?: number; readonly storyReplay?: number; readonly storyPreviewLabel?: string; readonly project: CanonicalProject | null; readonly reader: AssetLibraryReader | null; readonly surface: SkinPreviewSurface; readonly setSurface: (surface: SkinPreviewSurface) => void; readonly storyPreview?: CanonicalProject | null; readonly layoutEditor?: LayoutEditorBinding | undefined; readonly componentState?: LayoutStatePreview | undefined; readonly activityTrial?: {sceneId:string; choiceId:string; board:import("@world-studio/project-domain").ActivityBoard}; readonly nativeContentPreview?: {id:string;state:WebNativeContentState} | undefined; readonly onEndPreview?: (() => void) | undefined; readonly fitHeight?: boolean; readonly readOnlyStage?: boolean; readonly appearanceWorkspace?: boolean; readonly compactExampleNote?: boolean; readonly openRequest?: number; readonly onOpenRequestConsumed?: (() => void) | undefined; readonly fixedSurface?: boolean; readonly allowStop?: boolean }) {
  const stageNavigable=!!stageObjects || !!phasePoint || !!layoutMotionStage || !!stageBurst || !!backgroundTransition || !!stageCamera || !!stagePath || !!stagePivot || !!stageShape || !!stagePlacement || !!stageArrangement;
  const stageDirect=!!stageObjects || !!phasePoint || !!stageBurst || !!backgroundTransition || !!stageCamera || !!stagePath || !!stagePivot || !!stageShape || !!stagePlacement || !!stageArrangement;
  const [placementSnap,setPlacementSnap]=useMotionViewState("stage-placement-snap",true);
  const [stageGrid,setStageGrid]=useMotionViewState(`stage-path-grid:${stagePath?.binding.unit ?? "px"}`,0),[stageAlign,setStageAlign]=useMotionViewState("stage-path-align",true);
  const [fallbackPathPoint,setFallbackPathPoint]=useMotionViewState<ExitPathPoint>("stage-path-selected-handle","end");
  const stagePathPoint=stagePath?.binding.point ?? fallbackPathPoint;
  const setStagePathPoint=(point:ExitPathPoint)=>{if(stagePath?.binding.onSelectPoint)stagePath.binding.onSelectPoint(point);else setFallbackPathPoint(point);};
  const [shapeMode,setShapeMode]=useMotionViewState<CharacterShapeHandle>("stage-shape-mode","offset"),[shapeSnap,setShapeSnap]=useMotionViewState("stage-shape-snap",true);
  const [poseHelpers,setPoseHelpers]=useMotionViewState("pose-edit-helpers",false);
  const [stagePivotSnap,setStagePivotSnap]=useMotionViewState("stage-pivot-snap",true);
  const testValuesCallback=useRef(onTestVariableValues);testValuesCallback.current=onTestVariableValues;
  const conditionalStatusLatest=useRef(onConditionalPerformanceStatus);conditionalStatusLatest.current=onConditionalPerformanceStatus;
  const eventReportsLatest=useRef(onReadingEventReports);eventReportsLatest.current=onReadingEventReports;
  const detailMetricsLatest=useRef(onDetailMetrics);detailMetricsLatest.current=onDetailMetrics;
  const previewId = useRef(`skin_preview_${Math.random().toString(36).slice(2)}`);
  const [runtime, setRuntime] = useState<{ javascript: string; css: string } | null>(null);
  const [media, setMedia] = useState<readonly { assetId: string; displayName: string; mimeType: string; url: string }[]>([]);
  const [assetError, setAssetError] = useState("");
  const [ownDevice, setOwnDevice] = useState("desktop"), [replay, setReplay] = useState(0), [expanded, setExpanded] = useState(false);
  const runtimePreviewId=resetProgressOnReplay?`${previewId.current}_replay_${replay}`:previewId.current;
  const [stopped, setStopped] = useState(false);
  useEffect(()=>{if(replayRequest){setStopped(false);setReplay(value=>value+1);}},[replayRequest]);
  useEffect(() => { if (storyReplay > 0) { setStopped(false); setReplay(value => value + 1); } }, [storyReplay]);
  const [layoutVariableValues, setLayoutVariableValues] = useState<WebLayoutVariableValues>({});
  const [layoutLiveValues, setLayoutLiveValues] = useState<WebLayoutVariableValues | undefined>();
  const layoutPreviewToken = useRef(""), layoutPreviewSerial = useRef(0);
  const layoutTestLatest = useRef<WebLayoutVariableValues>({});
  const layoutReadyToken = useRef(""), layoutTestPending = useRef(false), layoutTestRevision = useRef(0);
  useEffect(() => { layoutTestLatest.current = {}; layoutTestPending.current = false; layoutReadyToken.current = ""; setLayoutVariableValues({}); setLayoutLiveValues(undefined); layoutPreviewToken.current = ""; }, [project?.manifest.projectId,runtimePreviewId]);
  const backgroundLatest = useRef(backgroundTransition); backgroundLatest.current = backgroundTransition;
  const [backgroundPlaying,setBackgroundPlaying] = useState(false),[backgroundMotionPlaying,setBackgroundMotionPlaying]=useState(false);
  const focusReturn = useRef<HTMLElement | null>(null), expandTrigger = useRef<HTMLButtonElement>(null), previewHost = useRef<HTMLElement>(null);
  useEffect(() => {
    if (openRequest <= 0) return;
    const active = window.document.activeElement;
    focusReturn.current = active instanceof HTMLElement ? active : null;
    setExpanded(true);
    onOpenRequestConsumed?.();
  }, [openRequest, onOpenRequestConsumed]);
  const closeExpanded = (restoreFocus = true) => {
    setExpanded(false);
    if (!restoreFocus) return;
    requestAnimationFrame(() => {
      if (focusReturn.current?.isConnected) focusReturn.current.focus({ preventScroll: true });
      else expandTrigger.current?.focus({ preventScroll: true });
    });
  };
  const defaultViewportDevice = previewDevice ?? (readingObject ? readingDevice : undefined) ?? layoutEditor?.device;
  const device = defaultViewportDevice === undefined ? ownDevice : defaultViewportDevice === "mobile" ? "phone" : "desktop";
  const setDevice = (value: string) => {
    setOwnDevice(value);
    const next = value === "phone" ? "mobile" : "desktop";
    onPreviewDevice?.(next);
    if (readingObject) onReadingDevice?.(next);
    layoutEditor?.onDevice(next);
  };
  const followViewport = device === "phone" ? { width: 390, height: 740 } : { width: 960, height: 620 };
  const [viewportId, setViewportId] = useState<PreviewViewportId>(() => {
    const initial = initialViewport ?? followViewport;
    if (!onFlowLocation && !onlyViewportControls && initial.width === followViewport.width && initial.height === followViewport.height) return "follow";
    return PREVIEW_VIEWPORT_PRESETS.find(preset => preset.width === initial.width && preset.height === initial.height)?.id ?? "custom";
  });
  const [customViewport, setCustomViewport] = useState<PreviewViewportSize | null>(() => viewportId === "custom" ? initialViewport ?? null : null);
  useEffect(()=>{
    if(!requestedViewport)return;
    const {size}=requestedViewport;
    setCustomViewport(size);
    setViewportId(PREVIEW_VIEWPORT_PRESETS.find(row=>row.width===size.width&&row.height===size.height)?.id??"custom");
  },[requestedViewport]);
  const viewport = comparisonViewport ?? (viewportComparison
    ? (viewportId === "custom" ? customViewport : PREVIEW_VIEWPORT_PRESETS.find(preset => preset.id === viewportId)) ?? followViewport
    : followViewport);
  const { width: designWidth, height: designHeight } = viewport;
  const viewportDevice = webLayoutViewportDevice(designWidth, designHeight, !!customPageId || !!layoutEditor?.customPageId);
  const editingDevice = layoutEditor?.device ?? (readingObject ? readingDevice : undefined);
  const viewportAligned = !viewportComparison || editingDevice === undefined || editingDevice === viewportDevice;
  useEffect(() => { onViewportChange?.({ width: designWidth, height: designHeight }); }, [onViewportChange, designWidth, designHeight]);
  const editingBaseReadingLayout = layoutEditor?.surface === "reading" && !layoutEditor.viewportScoped;
  const readingRules = useMemo(() => editingBaseReadingLayout && project
    ? readWebPlayerAppearance(project)?.skin?.readingViewportRules : undefined, [editingBaseReadingLayout, project]);
  const activeReadingLayoutOverride = hasWebReadingViewportLayout(matchingWebLayoutViewportRule(readingRules, viewport));
  const activeViewportOverride = !!layoutEditor && (
    layoutEditor.page.components.some(row => matchingWebLayoutViewportRule(row.viewportRules, viewport))
    || !!layoutEditor.page.containers?.some(row => row.enabled && matchingWebLayoutViewportRule(row.viewportRules, viewport))
  );
  const choiceLayoutPicking = surface === "choice" && layoutEditor?.surface === "reading";
  const canPickChoicePreset = surface === "choice" && !!readingObject && !!onSelectReadingObject && !!onSelectChoiceOption && !!project
    && Object.values(project.scripts).some(script=>script.statements.some(row=>row.kind==="choice" && Array.isArray(row.options) && row.options.length>0));
  const canEditCanvas = viewportAligned && !choiceLayoutPicking
    && (!!layoutEditor?.containersOnly || !activeViewportOverride && !activeReadingLayoutOverride);
  const [pickingRequested, setPicking] = useState(false);
  const picking = viewportAligned && pickingRequested;
  const [choicePickMode,setChoicePickMode] = useState<"preset" | "batch">();
  const pickingChoicePreset = picking && choicePickMode === "preset";
  const activeChoiceBatch = picking && choicePickMode === "batch" ? choiceBatch : undefined;
  const pickingChoiceBatch = !!activeChoiceBatch;
  const canPickLayoutPreset = !!layoutEditor?.onTakePreset && !layoutEditor.selectionOnly && !layoutEditor.containersOnly;
  const objectWorkbench = layoutEditor?.objectWorkbench;
  const panelObjectWorkbench = !!objectWorkbench && !!layoutEditor && !layoutEditor.customPageId && webLayoutIsPanel(layoutEditor.surface);
  const [pickFreeObjects, setPickFreeObjects] = useState(false);
  const panelHasFreeObjects = panelObjectWorkbench && !!layoutEditor?.page.enabled && layoutEditor.page.components.length > 0;
  const pickNativeObjects = panelObjectWorkbench && (!panelHasFreeObjects || !pickFreeObjects);
  const playerObjectPicking = !objectWorkbench && picking;
  const [layoutPickingRequested, setLayoutPicking] = useState(false);
  const [layoutPickerTools, setLayoutPickerTools] = useState<HTMLDivElement | null>(null);
  const layoutPicking = canPickLayoutPreset && layoutPickingRequested;
  const layoutPickControl = useRef<HTMLButtonElement>(null);
  const workbenchPickControl = useRef<HTMLButtonElement>(null);
  const exitLayoutPicking = () => { setLayoutPicking(false); (objectWorkbench?workbenchPickControl:layoutPickControl).current?.focus({ preventScroll: true }); };
  const nativePickControl = useRef<HTMLButtonElement>(null);
  const choicePresetPickControl = useRef<HTMLButtonElement>(null);
  const choiceBatchPickControl = useRef<HTMLButtonElement>(null);
  const [ownEditing, setOwnEditing] = useState(false), [frameRevision, setFrameRevision] = useState(0);
  const editing = canEditCanvas && (layoutEditor?.editing ?? ownEditing);
  const setEditing = (value: boolean) => { setOwnEditing(value); layoutEditor?.onEditingChange?.(value); };
  const stopCanvasInteraction = () => { setPicking(false); setLayoutPicking(false); setEditing(false); };
  const selectViewport = (value: PreviewViewportId) => {
    if (value === "custom" && !customViewport) setCustomViewport({ width: designWidth, height: designHeight });
    setViewportId(value);
    stopCanvasInteraction();
  };
  useEffect(() => {
    if (!viewportAligned) setPicking(false);
    if (!canEditCanvas) {
      setOwnEditing(false);
      if (layoutEditor?.editing) layoutEditor.onEditingChange?.(false);
    }
  }, [viewportAligned, canEditCanvas, layoutEditor?.editing, layoutEditor?.onEditingChange]);
  useEffect(()=>{if(editing){setPicking(false);setLayoutPicking(false);}},[editing]);
  const frame = useRef<HTMLIFrameElement>(null), canvasHost = useRef<HTMLDivElement>(null), replayControl = useRef<HTMLButtonElement>(null);
  const bindFrame = useCallback((element: HTMLIFrameElement | null) => { if (frame.current !== element) { layoutReadyToken.current = ""; if (element) layoutTestPending.current = true; } frame.current = element; }, []);
  const flowDraft = useRef<{appearance:WebPlayerAppearance|null;assets:readonly JsonObject[];media:readonly unknown[]}|undefined>(undefined);
  const flowSelection = useRef(flowPicking);
  flowSelection.current = flowPicking;
  const sendFlowAppearance = () => {
    if (flowDraft.current === undefined || !layoutReadyToken.current || layoutReadyToken.current !== layoutPreviewToken.current) return;
    frame.current?.contentWindow?.postMessage({kind:"world-appearance-flow-style",token:layoutPreviewToken.current,projectId:runtimePreviewId,...flowDraft.current},"*");
  };
  const sendFlowPicking = () => {
    if (flowSelection.current === undefined || !layoutReadyToken.current || layoutReadyToken.current !== layoutPreviewToken.current) return;
    frame.current?.contentWindow?.postMessage({kind:"world-appearance-flow-picking",token:layoutPreviewToken.current,projectId:runtimePreviewId,active:flowSelection.current},"*");
  };
  useEffect(sendFlowPicking,[flowPicking]);
  useEffect(()=>{if(onFlowDocument)onFlowDocument(frame.current?.contentDocument??null);},[onFlowDocument,frameRevision]);
  useEffect(() => {
    if (!onFlowLocation) return;
    onFlowLocation(undefined);
    const frameDocument = frame.current?.contentDocument;
    if (!frameDocument || !frameRevision || stopped) return;
    const keys = ["data-appearance-flow-page","data-appearance-flow-custom-page","data-appearance-flow-save-intent","data-appearance-flow-save-view","data-appearance-flow-save-page","data-appearance-flow-gallery-asset"];
    let previous = "";
    const observer = new MutationObserver(sync);
    function sync() {
      const main = frameDocument?.querySelector<HTMLElement>("main.player-shell");
      const surface = main?.dataset.appearanceFlowPage;
      if (!main || !surface) return;
      const key = keys.map(name=>main.getAttribute(name)??"").join("|");
      if (key === previous) return;
      previous = key;
      observer.disconnect();
      observer.observe(main,{attributes:true,attributeFilter:keys});
      const { appearanceFlowCustomPage, appearanceFlowSaveIntent, appearanceFlowGalleryAsset, appearanceFlowSaveView: view, appearanceFlowSavePage: page } = main.dataset;
      const savePosition: AppearanceFlowLocation["savePosition"] = view === "manual" || view === "auto" || view === "quick" || view === "checkpoint" || view === "backup"
        ? { view, page: page === "1" ? 1 : 0 } : undefined;
      onFlowLocation?.({surface:surface as AppearanceFlowLocation["surface"],
        ...(appearanceFlowGalleryAsset?{galleryAssetId:appearanceFlowGalleryAsset}:{}),...(appearanceFlowCustomPage?{customPageId:appearanceFlowCustomPage}:{}),
        ...(appearanceFlowSaveIntent==="save"||appearanceFlowSaveIntent==="load"?{saveIntent:appearanceFlowSaveIntent}:{}), ...(savePosition ? { savePosition } : {}) });
    }
    observer.observe(frameDocument,{childList:true,subtree:true});
    sync();
    return () => observer.disconnect();
  }, [onFlowLocation,frameRevision,replay,stopped]);
  const characterTransport=useCharacterPlaybackControls(characterPlayback,replay,frame,layoutPreviewToken,previewId);
  const poseEditing=!!characterPlayback && !!(stageShape || stagePath || stagePivot || phasePoint);
  useEffect(()=>{if(poseEditing)characterTransport.change({playing:false});},[poseEditing]);
  const frameTime=phasePoint?.binding.time??stageShape?.binding.frame?.time;
  const posePaused=poseEditing && (frameTime === undefined || Math.abs((characterTransport.status?.time ?? -1)-frameTime)<.1) && !!characterTransport.status?.ready && !characterTransport.status.playing;
  const poseSample=poseEditing?`${characterTransport.status?.serial}:${characterTransport.status?.time}`:undefined;
  const effectLatest=useRef(stageEffectPreview);effectLatest.current=stageEffectPreview;
  const timingLatest = useRef(readingTiming?.value); timingLatest.current = readingTiming?.value;
  const playbackStatusLatest=useRef(onReadingPlaybackStatus);playbackStatusLatest.current=onReadingPlaybackStatus;
  const nativeTestLatest=useRef(readingObject?.motionTest);nativeTestLatest.current=readingObject?.motionTest;
  const nativeTestReady=useRef(""),nativeTestRevision=useRef(0);
  const sendNativeMotionTest=()=>{if(nativeTestLatest.current && nativeTestReady.current === layoutPreviewToken.current)frame.current?.contentWindow?.postMessage({kind:"world-reading-motion-test-set",token:layoutPreviewToken.current,projectId:runtimePreviewId,revision:++nativeTestRevision.current,value:nativeTestLatest.current},"*");};
  useEffect(sendNativeMotionTest,[JSON.stringify(readingObject?.motionTest),frameRevision]);
  const choiceTestLatest=useRef(readingObject?.choiceMotionTest);choiceTestLatest.current=readingObject?.choiceMotionTest;
  const choiceTestReady=useRef(""),choiceTestRevision=useRef(0);
  const sendChoiceMotionTest=()=>{if(choiceTestLatest.current && choiceTestReady.current === layoutPreviewToken.current)frame.current?.contentWindow?.postMessage({kind:"world-choice-motion-test-set",token:layoutPreviewToken.current,projectId:runtimePreviewId,revision:++choiceTestRevision.current,value:choiceTestLatest.current},"*");};
  useEffect(sendChoiceMotionTest,[JSON.stringify(readingObject?.choiceMotionTest),frameRevision]);
  const timingReady = useRef(""), timingSerial = useRef(0);
  const sendReadingTiming = () => { if (timingLatest.current && timingReady.current === layoutPreviewToken.current) frame.current?.contentWindow?.postMessage({ kind: "world-reading-timing-set", token: layoutPreviewToken.current, projectId: runtimePreviewId, revision: ++timingSerial.current, value: timingLatest.current }, "*"); };
  useEffect(sendReadingTiming, [JSON.stringify(readingTiming?.value), frameRevision]);
  const sendStageEffect=()=>{const options=effectLatest.current;if(options)frame.current?.contentWindow?.postMessage({kind:"world-stage-effect-preview",token:layoutPreviewToken.current,projectId:runtimePreviewId,...options},"*");};
  useEffect(sendStageEffect,[JSON.stringify(stageEffectPreview),frameRevision]);
  const sendBackground = () => { const options=backgroundLatest.current; if(options) frame.current?.contentWindow?.postMessage({kind:"world-background-preview",token:layoutPreviewToken.current,projectId:runtimePreviewId,sample:options.sample,replay:options.replay,appearance:options.appearance,appearanceMotion:options.appearanceMotion,appearanceMotionSample:options.appearanceMotionSample,appearanceMotionReplay:options.appearanceMotionReplay},"*"); };
  useEffect(sendBackground,[backgroundTransition?.sample,backgroundTransition?.replay,JSON.stringify(backgroundTransition?.appearance),JSON.stringify(backgroundTransition?.appearanceMotion),backgroundTransition?.appearanceMotionSample,backgroundTransition?.appearanceMotionReplay,frameRevision]);
  const sendTestValues = (values: WebLayoutVariableValues) => {
    if (!project || !frame.current?.contentWindow || layoutReadyToken.current !== layoutPreviewToken.current) { layoutTestPending.current = true; return; }
    frame.current.contentWindow.postMessage({ kind: "world-layout-set-test-values", token: layoutPreviewToken.current, projectId: runtimePreviewId, revision: ++layoutTestRevision.current, values: { ...webLayoutVariableValues(project.variables.variables), ...values } }, "*");
    layoutTestPending.current = false;
  };
  const performanceRequestLatest=useRef(testPerformanceEvent);performanceRequestLatest.current=testPerformanceEvent;
  const performanceSent=useRef('');
  const sendPerformanceEvent=()=>{
    const request=performanceRequestLatest.current,key=JSON.stringify([layoutPreviewToken.current,request]);
    if(!request||performanceSent.current===key||layoutReadyToken.current!==layoutPreviewToken.current)return;
    const values={...webLayoutVariableValues(project?.variables.variables??[]),...layoutTestLatest.current};
    frame.current?.contentWindow?.postMessage({kind:'world-reading-event-test',token:layoutPreviewToken.current,projectId:runtimePreviewId,revision:request.sequence,source:request.source,values,before:request.before,origin:request.origin,destination:request.destination},'*');performanceSent.current=key;
  };
  useEffect(()=>{if(testVariableValues!==undefined){const defaults=webLayoutVariableValues(project?.variables.variables??[]),same=JSON.stringify({...defaults,...layoutTestLatest.current})===JSON.stringify({...defaults,...testVariableValues});layoutTestLatest.current=testVariableValues;setLayoutLiveValues(undefined);setLayoutVariableValues(testVariableValues);if(!same)sendTestValues(testVariableValues);}},[JSON.stringify(testVariableValues),project?.manifest.projectId,runtimePreviewId]);
  useEffect(sendPerformanceEvent,[JSON.stringify(testPerformanceEvent),runtimePreviewId]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const message = event.data;
      if (!project || event.source !== frame.current?.contentWindow || message?.token !== layoutPreviewToken.current || message.projectId !== runtimePreviewId) return;
      if(message.kind==='world-reading-event-reports'){if(typeof message.run==='string'&&/^[a-z0-9]{1,24}$/u.test(message.run)&&isReadingEventReports(message.rows))eventReportsLatest.current?.(message.rows,isReadingEventExecutions(message.executions)?message.executions:[],message.run);return;}
      if(message.kind==='world-conditional-performance-status'){if(isConditionalPerformanceStatuses(message.rows))conditionalStatusLatest.current?.(message.rows);return;}
      if(message.kind==="world-custom-detail-metrics"){if(isCustomDetailMetrics(message.value))detailMetricsLatest.current?.(message.value);return;}
      if(message.kind==="world-reading-playback-status"){if(nativeTestLatest.current?.playback && isReadingPlaybackStatus(message.value) && message.value.serial===nativeTestLatest.current.serial && message.value.line===nativeTestLatest.current.line)playbackStatusLatest.current?.(message.value);return;}
      if(message.kind === "world-choice-motion-test-ready"){choiceTestReady.current=message.token;sendChoiceMotionTest();return;}
      if(message.kind === "world-reading-motion-test-ready"){nativeTestReady.current=message.token;sendNativeMotionTest();return;}
      if (message.kind === "world-reading-timing-ready") { timingReady.current = message.token; sendReadingTiming(); return; }
      if(message.kind==="world-stage-effect-preview-ready"){sendStageEffect();return;}
      if (message.kind === "world-background-preview-ready") { sendBackground(); return; }
      if (message.kind === "world-background-preview-state" && typeof message.playing === "boolean") { setBackgroundPlaying(message.playing); setBackgroundMotionPlaying(message.appearancePlaying===true); return; }
      if (message.kind === "world-layout-preview-ready") { layoutReadyToken.current = message.token; if (layoutTestPending.current) sendTestValues(layoutTestLatest.current); sendPerformanceEvent(); sendFlowAppearance(); sendFlowPicking(); return; }
      if (message.kind !== "world-layout-variable-values" || !message.values || typeof message.values !== "object" || Array.isArray(message.values)) return;
      if(layoutTestPending.current)return;
      const values = webLayoutVariableValues(project.variables.variables, message.values), defaults = webLayoutVariableValues(project.variables.variables);
      if (Object.keys(values).length !== Object.keys(defaults).length || Object.keys(message.values).length !== Object.keys(values).length) return;
      const differences = Object.fromEntries(Object.entries(values).filter(([id, value]) => value !== defaults[id]));
      layoutTestLatest.current = differences;
      testValuesCallback.current?.(values);
      setLayoutLiveValues(current => JSON.stringify(current) === JSON.stringify(differences) ? current : differences);
    };
    window.addEventListener("message", receive); return () => window.removeEventListener("message", receive);
  }, [project?.variables.variables,runtimePreviewId]);
  const motionPreview = layoutEditor?.motionPreview ?? componentState?.motionPreview ?? readingObject?.motionPreview, testingMotion = !!motionPreview;
  const motionScope = motionPreview?.effectIds ? `范围 ${motionPreview.effectIds.length} 项` : motionPreview?.effectId ? "所选单项" : "当前阶段";
  const testingTrigger = !!(layoutEditor?.triggerTest || componentState?.triggerTest);
  useEffect(() => { setOwnEditing(false); setPicking(false); setLayoutPicking(false); setPickFreeObjects(false); }, [surface, layoutEditor?.customPageId, !!layoutEditor, !!objectWorkbench]);
  const readingSelectionPicking=!!readingObject?.selectedTargets;
  useEffect(() => {
    if (!picking && !(objectWorkbench && layoutPicking)) return;
    const escape = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const owner = target?.closest("dialog[open]");
      if (event.key !== "Escape" || owner && owner !== dialog.current && !((readingSelectionPicking || pickingChoiceBatch) && previewHost.current?.contains(target))) return;
      event.preventDefault();
      event.stopPropagation();
      setPicking(false);
      if(objectWorkbench)setLayoutPicking(false);
      (objectWorkbench ? workbenchPickControl : pickingChoiceBatch ? choiceBatchPickControl : pickingChoicePreset ? choicePresetPickControl : nativePickControl).current?.focus({preventScroll:true});
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [picking,pickingChoicePreset,pickingChoiceBatch,readingSelectionPicking,!!objectWorkbench,layoutPicking]);
  const [previewDocument, setPreviewDocument] = useState({ html: "", replay: 0 });
  const document = previewDocument.replay === replay ? previewDocument.html : "";
  const [loadedDocument,setLoadedDocument]=useState(""),[preparing,setPreparing]=useState(false);
  const initialNativePickUsed=useRef(false);
  useEffect(()=>{
    if(startNativePicking&&!initialNativePickUsed.current&&document&&layoutEditor?.nativeBatch&&viewportAligned){
      initialNativePickUsed.current=true;
      setPicking(true);
    }
  },[startNativePicking,document,!!layoutEditor?.nativeBatch,viewportAligned]);
  const layoutPreviewBusy=(!!layoutEditor||!!customPageId||fixedSurface)&&!stageDirect&&!characterPlayback&&!readingObject&&!readingTiming&&!layoutMotionStage&&!!document&&!stopped&&(preparing||loadedDocument!==document);
  const locateId = locateLayoutComponent?.id, locateSurface = locateLayoutComponent?.surface;
  const isolationScope=customPageId?`[data-custom-page-canvas="${CSS.escape(customPageId)}"]`
    :locateSurface&&webLayoutIsPanel(locateSurface)?`[data-layout-panel-surface="${locateSurface}"]`:'.player-stage';
  const isolationSelectors=locateLayoutComponent?.hiddenAbove?.map(id=>
    `${isolationScope} [data-layout-component="${CSS.escape(id)}"]:not([data-layout-measuring])`).join(',');
  const isolationCss=isolationSelectors
    ? `:is(${isolationSelectors}){opacity:0!important;pointer-events:none!important}
       :is(${isolationSelectors}) *{pointer-events:none!important}`
    : '';
  useEffect(()=>{
    const content=frame.current?.contentDocument;
    if(!isolationCss||!content?.head||stopped)return;
    const style=content.createElement('style');
    style.dataset.previewLayerIsolation='';
    style.textContent=isolationCss;
    content.head.append(style);
    return ()=>style.remove();
  },[isolationCss,loadedDocument,frameRevision,stopped]);
  const [locateRequest,setLocateRequest] = useState(0);
  const [located,setLocated] = useState<{key:string; result:ReturnType<typeof inspectPreviewComponent>}>();
  const locateKey=JSON.stringify([locateId,locateSurface,customPageId,designWidth,designHeight,frameRevision,locateRequest]);
  useEffect(() => {
    const element = frame.current, content = element?.contentDocument;
    if (!locateId || !locateSurface || stopped || layoutPreviewBusy || !element || !content?.body || !document) return;
    const scope={surface:locateSurface,customPageId};
    let scheduled=0, revealed=false;
    const measure=()=>{
      scheduled=0;
      if(!revealed)revealed=!!revealPreviewComponent(element,scope,locateId);
      const result=inspectPreviewComponent(element,scope,locateId);
      if(result.visibility==='missing')revealed=false;
      setLocated(previous=>previous?.key===locateKey&&JSON.stringify(previous.result)===JSON.stringify(result)?previous:{key:locateKey,result});
    };
    const schedule=()=>{if(!scheduled)scheduled=requestAnimationFrame(measure);};
    const observer=new MutationObserver(schedule);
    observer.observe(content.body,{childList:true,subtree:true,attributes:true,attributeFilter:["style","class","data-layout-appearance-state"]});
    content.addEventListener("scroll",schedule,true);
    schedule();
    return ()=>{cancelAnimationFrame(scheduled);observer.disconnect();content.removeEventListener("scroll",schedule,true);};
  }, [locateId,locateSurface,customPageId,stopped,layoutPreviewBusy,document,locateKey]);
  const location=!stopped&&!layoutPreviewBusy&&located?.key===locateKey?located.result:undefined;
  const stageCanMultiPick = !!layoutEditor?.onBatchSelection && layoutEditor.page.components.length > 1;
  const stageMultiSelection = layoutPicking && stageCanMultiPick ? layoutEditor?.batchSelection : undefined;
  const stageMulti = stageMultiSelection !== undefined;
  const stageSelectedCount = layoutEditor?.page.components.filter(row => stageMultiSelection?.includes(row.id)).length ?? 0;
  const highlightObject = !!objectWorkbench && !layoutPicking && !picking && !editing && !layoutEditor?.selection.startsWith('native_');
  const canvasBinding = layoutPicking && layoutEditor ? {
    ...layoutEditor, device: viewportDevice, selectionOnly: true, onExitPresetPicking: exitLayoutPicking,
    componentsOnly: stageMulti || !!layoutEditor.componentsOnly,
    onSelect: stageMulti ? () => {} : layoutEditor.onSelect,
    batchSelection: stageMultiSelection, onBatchSelection: stageMulti ? layoutEditor.onBatchSelection : undefined,
    onArea: viewportAligned ? layoutEditor.onArea : undefined,
    onRenderedContainers: viewportAligned ? layoutEditor.onRenderedContainers : undefined,
  } : highlightObject && layoutEditor ? {...layoutEditor,highlightOnly:true} : layoutEditor;
  const presetComponent = layoutPicking ? layoutEditor?.page.components.find(component => component.id === layoutEditor.selection) : undefined;
  const titlePresetRegion = layoutPicking && layoutEditor?.titlePresetRegions && (layoutEditor.selection === "primary" || layoutEditor.selection === "secondary") ? layoutEditor.selection : undefined;
  const presetTarget = presetComponent ? { id: presetComponent.id, label: componentLabel(presetComponent) }
    : titlePresetRegion ? { id: titlePresetRegion, label: webLayoutRegionNames("title")[titlePresetRegion] } : undefined;
  const workbenchSelection = layoutEditor?.selection;
  const workbenchComponent = layoutEditor?.page.components.find(row => row.id === workbenchSelection);
  const workbenchComponentId = objectWorkbench ? workbenchComponent?.id : undefined;
  const workbenchSurface = layoutEditor?.surface;
  useEffect(() => {
    if (!workbenchComponentId || !workbenchSurface || stopped || layoutPreviewBusy) return;
    revealPreviewComponent(frame.current, {surface:workbenchSurface, ...(customPageId?{customPageId}:{})}, workbenchComponentId);
  },[workbenchComponentId,workbenchSurface,customPageId,stopped,layoutPreviewBusy,frameRevision]);
  const workbenchRegion = layoutEditor && !layoutEditor.customPageId && (workbenchSelection === 'primary' || workbenchSelection === 'secondary') ? workbenchSelection : undefined;
  const workbenchLabel = objectWorkbench?.nativeLabel ?? (workbenchComponent ? componentLabel(workbenchComponent)
    : workbenchRegion && layoutEditor ? webLayoutRegionNames(layoutEditor.surface)[workbenchRegion] : undefined);
  const workbenchBatchCount = layoutEditor?.batchSelection?.length ?? 0;
  const workbenchMulti = layoutEditor?.batchSelection !== undefined;
  const workbenchCanTakeSingle = !!(workbenchRegion && !panelObjectWorkbench || layoutEditor?.page.enabled && (workbenchComponent || objectWorkbench?.nativeLabel));
  const workbenchPreset = workbenchMulti
    ? workbenchBatchCount > 1 ? 'batch_presets' : undefined
    : workbenchCanTakeSingle ? workbenchSelection : undefined;
  const workbenchSelecting = layoutPicking || picking;
  const stageFrameReady=stageDirect && document.includes('data-world-stage-editor="true"') && loadedDocument === document;
  const readingStateKey = JSON.stringify(readingObject ? {...readingObject,motionTest:readingObject.motionTest ? true:undefined,choiceMotionTest:readingObject.choiceMotionTest ? true:undefined}:undefined);
  const layoutContentState=layoutEditor?.nativeContentScope;
  const previewContent=nativeContentPreview ?? (layoutEditor?.selection.startsWith('native_object:')&&layoutContentState&&layoutContentState!=='base'
    ? {id:layoutEditor.selection.slice(14),state:layoutContentState}
    : undefined);
  const saveLookSampleKey=saveLookSample?JSON.stringify(saveLookSample):"";
  const activityTrialKey=activityTrial ? JSON.stringify(activityTrial) : "";
  const nativeContentPreviewKey=previewContent?JSON.stringify(previewContent):"";
  // Hover, motion and condition samples need an in-frame override. A plain
  // workbench selection only moves the overlay and leaves the player alive.
  const plainSelection=layoutEditor&&(!!objectWorkbench||layoutEditor.selection.startsWith('native_'))&&(layoutEditor.visualState??'normal')==='normal'&&!layoutEditor.exitPreview&&!layoutEditor.emphasisPreview&&!layoutEditor.motionPreview&&!layoutEditor.triggerTest;
  const layoutStateKey = componentState && layoutEditor?.customPageId ? JSON.stringify(componentState) : layoutEditor ? plainSelection?"":JSON.stringify({ componentId: layoutEditor.selection, state: layoutEditor.visualState ?? "normal", exitPreview: layoutEditor.exitPreview, emphasisPreview: layoutEditor.emphasisPreview, motionPreview: layoutEditor.motionPreview, triggerTest: layoutEditor.triggerTest || undefined }) : componentState ? JSON.stringify(componentState) : "";
  const nativeSizeHelp = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const [width, setWidth] = useState(440), [availableHeight, setAvailableHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(() => typeof window === "undefined" ? 900 : window.innerHeight);
  useEffect(() => { const resize = () => setViewportHeight(window.innerHeight); window.addEventListener("resize", resize); return () => window.removeEventListener("resize", resize); }, []);
  const preview = useMemo(() => {
    const fullStory = storyPreview===undefined && appearanceSample && webLayoutIsAdditional(surface) ? project : storyPreview;
    if(fullStory!==undefined)return fullStory ? {...fullStory,manifest:{...fullStory.manifest,projectId:runtimePreviewId}} : null;
    return project ? skinPreviewProject(readingTiming?.baseProject ?? project, surface, runtimePreviewId,
      readingObject?.readingEnsemblePhase?"name":readingObject?.target, readingTiming?.text??readingSample,
      readingObject?.choiceScope,readingScope,readingStageContext,appearanceSample?.endingName) : null;
  }, [appearanceSample,runtimePreviewId,readingTiming ? readingTiming.baseProject : project, surface, storyPreview, readingObject?.target, !!readingObject?.readingEnsemblePhase, readingTiming?.text, readingSample,readingScope?.sceneId,readingScope?.textId,readingStageContext, readingObject?.choiceScope?.sceneId, readingObject?.choiceScope?.choiceId]);
  useEffect(() => { let active = true; void import("virtual:world-player-export").then(result => { if (active) setRuntime(result.default); }).catch(() => { if (active) setAssetError("播放器暂时无法加载，请刷新后重试。"); }); return () => { active = false; }; }, []);
  const mediaProject=preview??project;
  const appearance = mediaProject ? readWebPlayerAppearance(mediaProject) : null;
  const locationLayout=appearance?.skin?.layout;
  const locationPage=locateSurface&&(customPageId?locationLayout?.pages?.find(row=>row.id===customPageId)?.layout:locationLayout?.[locateSurface]);
  const locationSource=locationPage&&locationPage.components.find(row=>row.id===locateId);
  const effectiveLocation=location?.visibility==='missing'&&locationPage
    ? resolveWebLayoutViewport(locationPage,viewport,viewportDevice==='mobile').components.find(row=>row.id===locateId)
    : undefined;
  const locationHint=location?.visibility==='missing'
    ? effectiveLocation?.hidden ? locationSource?.hidden ? "此组件已隐藏" : "此画幅的规则隐藏了组件或所属容器"
      : effectiveLocation?.visibility && effectiveLocation.visibility!=='all' && effectiveLocation.visibility!==viewportDevice
        ? "此组件仅在另一种设备布局显示" : "当前画面未显示此组件，可检查显示条件和页面布局"
    : location?.visibility==='outside' ? "组件在可见区域外"
      : location?.visibility==='partial' ? "组件只有一部分在可见区域内"
        : location?.visibility==='visible' ? "当前画幅可见" : "";
  const issueNavigation=locateLayoutComponent?.issueNavigation;
  const blockerIds=location&&'coveredBy' in location?location.coveredBy??[]:[];
  const blockers=blockerIds.flatMap(id=>locationPage?.components.filter(row=>row.id===id)??[]);
  const clipIds=location&&'clipContainers' in location?location.clipContainers??[]:[];
  const clipContainers=clipIds.flatMap(id=>locationPage?.containers?.filter(row=>row.id===id)??[]);
  const componentRule=matchingWebLayoutViewportRule(locationSource?.viewportRules,viewport);
  const hiddenBy=effectiveLocation?.hidden&&locationPage&&locateId
    ? webLayoutContainerAncestors(locationPage,locateId).flatMap(container=>{
      const settings=viewportDevice==='mobile'?container.mobile??container.desktop:container.desktop;
      const rule=matchingWebLayoutViewportRule(container.viewportRules,viewport);
      return container.enabled&&settings.active&&rule?.patch.visibility==='hide'?[{container,rule}]:[];
    })
    : [];
  const sources:{location:LayoutIssueLocation;label:string}[]=[];
  for(const container of [...clipContainers,...hiddenBy.map(item=>item.container)]){
    sources.push({location:{kind:'container',id:container.id,viewport},label:`编辑容器 · ${container.name}`});
    const rule=matchingWebLayoutViewportRule(container.viewportRules,viewport);
    if(rule)sources.push({location:{kind:'viewport',id:container.id,ruleId:rule.id,viewport},label:`查看画幅规则 · ${rule.name}`});
  }
  if(locationSource&&effectiveLocation?.hidden&&componentRule?.patch.visibility==='hide'){
    sources.push({location:{kind:'viewport',id:locationSource.id,ruleId:componentRule.id,viewport},label:`查看画幅规则 · ${componentRule.name}`});
  }
  const availableSources=sources.filter(action=>issueNavigation?.canOpen(action.location));
  const issueButton=(action:typeof sources[number])=>{
    const {location:target,label}=action, ruleId=target.kind==='viewport'?target.ruleId:undefined;
    return <button key={JSON.stringify([target.kind,target.id,ruleId])} type="button" data-layout-issue-action={target.kind}
      data-layout-issue-id={target.id} data-layout-issue-rule={ruleId}
      onClick={event=>issueNavigation?.onOpen(target,event.currentTarget)}>{label}</button>;
  };
  const blockerActions=blockers.map(row=>({
    location:{kind:'component' as const,id:row.id,viewport,stack:blockerIds},
    label:`查看遮挡对象 · ${componentLabel(row)}`,
  })).filter(action=>issueNavigation?.canOpen(action.location));
  const firstBlocker=blockers[0];
  const overlapHint=blockerIds.length>1?`中部有 ${blockerIds.length} 个相叠对象`
    :firstBlocker?`中部被「${componentLabel(firstBlocker)}」挡住`:blockerIds.length?"中部被其他组件挡住":"";
  const sampleIds = appearanceSample?.mediaIds ?? (preview ? Object.values(preview.scripts).flatMap(script => script.statements.flatMap(item => {
    if (item.kind !== "direction") return [];
    const parameters = inspectDirectiveArguments(String(item.summary)).parameters;
    return [parameters.asset ?? "",parameters.transitionAsset ?? "",parameters.effectTextureAssetId ?? "",
      ...stageParticleBurstTextureIds(parameters.effectParticleBursts), ...sceneVoiceMarkerAssets(parameters.voiceMarkers)];
  })) : []);
  // Let the formal Player make the same locale-based automatic font selection as an export.
  const automaticFontIds = mediaProject && (appearance?.skin?.fonts.body ?? "inherit") === "inherit" ? webPlayerFontAssets(mediaProject).map(asset => String(asset.assetId ?? asset.id)) : [];
  const ids = new Set([itemFeedbackItem?.image ?? "", appearance?.coverAssetId ?? "", ...webStoryStartImageIds(appearance?.storyStarts), ...(appearance?.skin ? webPlayerSkinReferences(appearance.skin) : []), ...automaticFontIds, ...sampleIds, ...(itemFeedback?.stage?.cues.flatMap(cue=>itemFeedbackCueAssets(cue).filter(asset=>asset.type==="image").map(asset=>asset.id))??[]), ...(stageEffectPreview?stageEffectTextureIds(stageEffectPreview.settings):[]),...(stageEffectPreview?.from?stageEffectTextureIds(stageEffectPreview.from):[])].filter(Boolean));
  if (mediaProject && activityTrial) {
    const {board}=activityTrial;
    if(board.mapImage)ids.add(board.mapImage);
    for(const scene of board.scenery ?? []){
      if(scene.background)ids.add(scene.background);
      if(scene.portrait)ids.add(scene.portrait);
    }
    for(const contact of Object.values(board.contacts ?? {}))if(contact.portrait)ids.add(contact.portrait);
    for(const image of Object.values(board.categoryImages ?? {}))ids.add(image);
    if(board.shelfArt)for(const item of readSharedInventory(mediaProject).items)if(item.image)ids.add(item.image);
  }
  if (mediaProject) for (const { bodyAssetId, assetId } of layeredPortraitBindings(mediaProject)) {
    if (ids.has(bodyAssetId)) ids.add(assetId);
  }
  const previewTextIds = new Set(Object.values(preview?.scripts ?? {}).flatMap(script => script.statements
    .filter(row => row.kind === "dialogue" || row.kind === "narration").map(row => row.textId)));
  for (const asset of mediaProject?.assets.assets ?? []) {
    if (ids.has(String(asset.assetId ?? asset.id))) {
      const portrait = layeredPortraitOf(asset);
      if (portrait) for (const dependency of portraitPerformanceAssets(portrait)) ids.add(dependency);
      const model = externalPortraitOf(asset);
      if (model) ids.add(model.modelAssetId);
    }
    if (asset.kind === "audio" && typeof asset.voiceTextId === "string" && previewTextIds.has(asset.voiceTextId)) ids.add(String(asset.assetId ?? asset.id));
  }
  const assets = mediaProject?.assets.assets.filter(asset => ids.has(String(asset.assetId ?? asset.id))) ?? [];
  const assetKey = JSON.stringify(assets);
  const flowAssets = useAppearanceFlowAssets(flowAppearance, flowProject, assets, reader);
  flowDraft.current = flowAppearance!==undefined && flowAssets.ready ? {appearance:flowAppearance,assets:flowAssets.assets,media:flowAssets.media} : undefined;
  useEffect(sendFlowAppearance,[flowAppearance,flowAssets.ready,flowAssets.media]);
  useEffect(() => {
    let active = true; const urls: string[] = [];
    setMedia([]); setAssetError("");
    const load = async () => {
      if (assets.length && !reader) throw Error("请在已打开的工程中预览素材。");
      const previewBudget = 64 * 1024 * 1024;
      let remaining = previewBudget - assets.reduce((total, asset) => {
        const source = asset.source as JsonObject | undefined;
        return isExternalPortraitMime(source?.mimeType) ? total : total + Number(source?.byteLength ?? 0);
      }, 0);
      if (remaining < 0) throw Error("预览素材合计超过 64 MB，请缩小图片或字体后再预览。");
      const loaded = [];
      for (const asset of assets) {
        const source = asset.source as JsonObject | undefined;
        if (!source || typeof source.digest !== "string" || typeof source.mimeType !== "string") throw Error("预览素材信息不完整，请重新导入。");
        const optionalModel = isExternalPortraitMime(source.mimeType);
        const entry = { assetId: String(asset.assetId ?? asset.id), displayName: String(asset.displayName ?? asset.assetId), mimeType: source.mimeType };
        const bytes = optionalModel && Number(source.byteLength) > remaining ? null : await reader!.read(source.digest as BlobDigest).catch(error => {
          if (optionalModel) return null;
          throw error;
        });
        if (!active) return;
        if (!bytes || bytes.byteLength !== source.byteLength || await browserBlobDigest(bytes) !== source.digest) {
          if (optionalModel) {
            loaded.push({ ...entry, url: "" });
            continue;
          }
          throw Error(`素材“${String(asset.displayName ?? asset.assetId)}”缺失或已损坏，请重新导入。`);
        }
        if (!active) return;
        if (optionalModel) remaining -= bytes.byteLength;
        const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: source.mimeType })); urls.push(url);
        loaded.push({ ...entry, url });
      }
      if (active) setMedia(loaded);
    };
    void load().catch(error => { if (active) setAssetError((error as Error).message); });
    return () => { active = false; urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [assetKey, reader]);
  useEffect(() => {
    setPreparing(true);
    const timer = setTimeout(() => {
      if (!preview || !runtime || assetError || media.length !== assets.length) { setPreviewDocument({ html: "", replay });setPreparing(false); return; }
      const additional = webLayoutIsAdditional(surface);
      layoutPreviewToken.current = `${previewId.current}:${++layoutPreviewSerial.current}`; layoutReadyToken.current = ""; timingReady.current = "";nativeTestReady.current="";choiceTestReady.current=""; setLayoutLiveValues(undefined);
      const payload = JSON.stringify({ project: preview, mediaAssets: media, editorPreview: { ...(itemFeedback?{itemFeedback,itemFeedbackItem}:{}), ...(sceneRange?{sceneRange}:{}), ...(onFlowLocation?{appearanceFlow:true}:{}), ...(appearanceSample?{appearanceSample}:{}), ...(surface==="save"&&saveLookSampleKey?{saveLookSample:JSON.parse(saveLookSampleKey)}:{}), ...(surface==="save"&&savePreviewIntent?{initialSaveIntent:savePreviewIntent}:{}), ...(surface==="save"&&savePreviewPosition?{initialSavePosition:savePreviewPosition}:{}), ...(activityTrialKey ? {activityTrial:JSON.parse(activityTrialKey)} : {}),...(nativeContentPreviewKey?{nativeContentPreview:JSON.parse(nativeContentPreviewKey)}:{}),...(customPageId?{initialCustomPage:customPageId}:{}),...(customListItem?{initialCustomListItem:customListItem}:{}), ...(characterPlayback?{characterPlayback:characterTransport.initial()}:{}),...(readingScope && project?{readingLineContext:readingScopeTestContext(project,readingScope)}:{}),readingLineDraft:!!readingScope&&!respectReadingLineOverrides,readingLineBase,ignoreReadingLineOverrides:!respectReadingLineOverrides,useProjectTextReveal:respectReadingLineOverrides,...(readingTiming ? { readingTimingPreview: timingLatest.current } : {}), ...(readingObject ? { readingObject, readingObjectPicking: playerObjectPicking } : {}), ...(backgroundTransition ? {backgroundTransitionPreview: backgroundTransition} : {}), ...(stageEffectPreview?{stageEffectPreview}:{}), autoStart: !additional && !["title", "preferences", "credits"].includes(surface), layoutMotionPaused: editing || playerObjectPicking || !!layoutMotionStage, layoutVariableValues: layoutTestLatest.current, layoutVariablePreviewToken: layoutPreviewToken.current, ...(onReadingEventReports?{readingEventTrace:true}:{}), ...(readingEventStory?{readingEventStory:true}:{}), ...(layoutStateKey ? { layoutComponentState: JSON.parse(layoutStateKey) } : {}), ...(additional ? { initialPanel: "additional", ...(surface !== "additional" ? { initialAdditionalView: surface } : {}) } : !customPageId && Object.hasOwn(WEB_PLAYER_SCREEN_LABELS, surface) ? { initialPanel: surface } : {}) } }).replaceAll("<", "\\u003c");
      setPreviewDocument({ replay, html: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${runtime.css.replace(/<\/style/giu, "<\\/style")}${stageDirect?"[data-reading-object]{visibility:hidden!important}":""}</style></head><body${stageDirect?' data-world-stage-editor="true"':""}><div id="player-root"></div><script id="world-project" type="application/json">${payload}</script><script>${runtime.javascript.replace(/<\/script/giu, "<\\/script")}</script></body></html>` });
    }, 350);
    return () => clearTimeout(timer);
  }, [preview, appearanceSample, customPageId, customListItem?.pageId, customListItem?.listId, customListItem?.itemId, runtime, media, assetError, replay, !!onFlowLocation, surface==="save"?savePreviewIntent:undefined, savePreviewPosition, saveLookSampleKey, layoutStateKey,activityTrialKey,nativeContentPreviewKey, editing, readingStateKey, readingReplay, playerObjectPicking, stageDirect, backgroundTransition?.fromAssetId, !!readingTiming, !!layoutMotionStage,!!characterPlayback,respectReadingLineOverrides,readingEventStory,sceneRange,itemFeedback,itemFeedbackItem]);
  useEffect(() => {
    const element = holder.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    let scheduled = 0;
    const observer = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width ?? 440, height = entries[0]?.contentRect.height ?? 0;
      cancelAnimationFrame(scheduled);
      // The frame itself depends on these sizes. Commit after the observer's layout pass.
      scheduled = requestAnimationFrame(() => { setWidth(current => Math.abs(current - width) < .1 ? current : width); setAvailableHeight(current => Math.abs(current - height) < .1 ? current : height); });
    });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(scheduled); };
  }, [expanded, fitHeight]);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!expanded || !panel) return;
    panel.showModal();
    return () => { if (panel.open) panel.close(); };
  }, [expanded]);
  const scale = Math.min(1, width / designWidth, fitHeight && availableHeight > 0 ? availableHeight / designHeight : expanded ? Math.max(280, viewportHeight - 270) / designHeight : 1);
  const stageCanvas=useStageCanvasViewport({active:stageNavigable,host:canvasHost,width:Math.max(1,width),height:designHeight*scale,contentWidth:designWidth*scale,contentHeight:designHeight*scale,device,expanded});
  const flowViewport = !!onFlowLocation;
  const viewportTools = viewportComparison && <PreviewViewportControls value={viewportId} size={viewport} device={viewportDevice}
    editingDevice={editingDevice} allowFollow={!onFlowLocation && !onlyViewportControls}
    onSelect={selectViewport}
    onApply={size => { setCustomViewport(size); stopCanvasInteraction(); }}
    onMatchEditingDevice={() => { stopCanvasInteraction(); setDevice(viewportDevice === "mobile" ? "phone" : "desktop"); }}
    {...(appearanceWorkspace || flowViewport || viewportInHeader ? { dialogOptions: {
      followSize: followViewport, customSize: customViewport,
      resolveDevice: size => webLayoutViewportDevice(size.width, size.height, !!customPageId || !!layoutEditor?.customPageId),
      matchDevice: next => setDevice(next === "mobile" ? "phone" : "desktop")
    } } : {})} />;
  const stateExperiment = project && !hideStateExperiment && <LayoutStateExperiment project={project}
    summaryInDialog={appearanceWorkspace}
    components={customPageId ? customPageExperimentComponents(appearance?.skin?.layout?.pages ?? [], customPageId)
      : [...(appearance?.skin?.layout?.[surface === "choice" ? "reading" : surface]?.components ?? []), ...nativeContentExperimentComponents(appearance?.skin?.screens, surface)]}
    overrides={layoutLiveValues ?? layoutVariableValues}
    onChange={values => { layoutTestLatest.current = values; setLayoutLiveValues(undefined); setLayoutVariableValues(values); sendTestValues(values); }} />;
  const exampleNote = project && storyPreview === undefined && (surface === "reading" || surface === "choice") && <small className={compactExampleNote ? "skin-preview-example-note skin-preview-example-note--inline" : "skin-preview-example-note"}>{surface === "choice" && !Object.values(project.scripts).some(script => script.statements.some(row => row.kind === "choice")) ? "选项示例 · 仅供外观预览，不写入故事。" : readingObject?.target === "name" && !Object.values(project.scripts).some(script => script.statements.some(row => row.kind === "dialogue")) ? "姓名框示例 · 仅供外观预览，不添加角色或对白。" : surface === "reading" && !Object.values(project.scripts).some(script => script.statements.some(row => row.kind === "dialogue" || row.kind === "narration")) ? "阅读示例 · 仅供外观预览，不写入故事。" : "作品片段 · 静音预览。"}{readingObject?.target === "choice" && (readingObject.state !== "normal" || !!readingObject.motionPreview) ? " 状态展示中，点击不会跳转。" : ""}</small>;
  const content = <div className="skin-preview-content" data-pose-helpers={poseHelpers}>
    {!onFlowLocation && <header>
      {(!itemFeedback || expanded) && <div><strong>真实播放器预览</strong><small>{appearanceWorkspace ? customPageId && previewLabel ? `${previewLabel} · 静音` : "静音预览" : `${storyPreview !== undefined ? storyPreviewLabel ?? "当前动效草稿" : previewLabel ?? "当前外观草稿"} · 静音 · 不计入结局试玩`}</small></div>}
      {(appearanceWorkspace || viewportInHeader) && viewportTools}
      <button ref={expanded ? undefined : expandTrigger} type="button" aria-haspopup={expanded ? undefined : "dialog"} onClick={event => {
        if (expanded) closeExpanded();
        else { focusReturn.current = event.currentTarget; setExpanded(true); }
      }}>{expanded ? "收起预览" : "放大预览"}</button>
    </header>}
    {(!itemFeedback || expanded) && <div className="skin-preview-tools">
      {!onFlowLocation && !sceneRange && (storyPreview !== undefined ? <span>当前剧情片段</span> : fixedSurface ? appearanceWorkspace && customPageId ? null : <span>{customPageId?previewLabel??"自定义页面":({ title: "标题画面", reading: "阅读对白", choice: "分支选项", ...WEB_PLAYER_SCREEN_LABELS, ...WEB_ADDITIONAL_LAYOUT_LABELS } as Record<string, string>)[surface]} · 组件预览</span> : <select aria-label="外观预览页面" value={surface} onChange={event => setSurface(event.target.value as SkinPreviewSurface)}><option value="title">标题画面</option><option value="reading">阅读对白</option><option value="choice">分支选项</option>{Object.entries({ ...WEB_PLAYER_SCREEN_LABELS, ...WEB_ADDITIONAL_LAYOUT_LABELS }).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select>)}
      {!onFlowLocation && !onlyViewportControls && <select aria-label="外观预览设备" value={device} onChange={event => {
         if (viewportComparison) selectViewport("follow");
         setDevice(event.target.value);
       }}><option value="desktop">桌面</option><option value="phone">手机</option></select>}{!sceneRange&&<button ref={replayControl} type="button" onClick={() => { setStopped(false); if (onReplay) onReplay(); else setReplay(value => value + 1); }}>{onFlowLocation && !onlyViewportControls ? "从标题重新试玩" : layoutMotionStage ? "重新定位组件" : "重播效果"}</button>}
      {!onFlowLocation && !sceneRange && (allowStop || storyPreview !== undefined || layoutEditor) && <button type="button" disabled={stopped} onClick={() => { setStopped(true); stopCanvasInteraction(); }}>停止预览</button>}
      {!objectWorkbench&&!hideObjectPicker&&((readingObject && onSelectReadingObject)||(layoutEditor&&webLayoutIsPanel(layoutEditor.surface)&&!layoutEditor.customPageId)) && <button ref={nativePickControl} type="button" disabled={stopped || !document || !viewportAligned} aria-pressed={picking && !choicePickMode} onClick={() => { setPicking(!picking || !!choicePickMode); setChoicePickMode(undefined); setLayoutPicking(false); setEditing(false); }}>{picking && !choicePickMode ? "结束对象选择" : "从画面选择对象"}</button>}
      {!objectWorkbench && readingObject && onTakeReadingSelection && <button type="button" onClick={event=>{stopCanvasInteraction();onTakeReadingSelection(event.currentTarget,readingObject.target);}}>从舞台取用阅读组合</button>}
      {!objectWorkbench && canPickChoicePreset && <button ref={choicePresetPickControl} type="button" disabled={stopped || !document || !viewportAligned} aria-pressed={pickingChoicePreset} onClick={()=>{setPicking(!pickingChoicePreset);setChoicePickMode(pickingChoicePreset?undefined:"preset");setLayoutPicking(false);setEditing(false);}}>{pickingChoicePreset?"结束选项预设选择":"从画面取用选项预设"}</button>}
      {choiceBatch && <button ref={choiceBatchPickControl} type="button" disabled={stopped || !document || !viewportAligned} aria-pressed={pickingChoiceBatch}
        onClick={()=>{setPicking(!pickingChoiceBatch);setChoicePickMode(pickingChoiceBatch?undefined:"batch");setLayoutPicking(false);setEditing(false);}}>
        {pickingChoiceBatch ? "结束分支画面多选" : "从分支画面多选"}
      </button>}
      {!objectWorkbench && canPickLayoutPreset && <button ref={layoutPickControl} type="button" disabled={stopped || !document || layoutPreviewBusy}
        aria-pressed={layoutPicking} onClick={() => { setLayoutPicking(!layoutPicking); setPicking(false); setEditing(false); }}
        onKeyDown={event => { if (layoutPicking && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); exitLayoutPicking(); } }}>
        {layoutEditor?.titlePresetRegions ? layoutPicking ? "结束标题对象选择" : "从画面选择标题对象"
          : layoutPicking ? "结束组件选择" : "从画面选择组件"}
      </button>}
      {layoutEditor && (!(objectWorkbench || layoutEditor.titlePresetRegions) || layoutEditor.page.enabled) && !layoutEditor.selectionOnly && !choiceLayoutPicking && <button type="button" disabled={!canEditCanvas} aria-pressed={editing} onClick={() => { setEditing(!editing); setPicking(false); setLayoutPicking(false); }}>{editing ? "结束布局编辑" : "编辑预览布局"}</button>}
      {appearanceWorkspace && stateExperiment}
      {flowViewport && viewportTools}
      {compactExampleNote && exampleNote}
    </div>}
    {objectWorkbench && layoutEditor && <div className="page-object-action-bar" role="group" aria-label="画面对象操作">
      <button ref={workbenchPickControl} type="button" aria-pressed={workbenchSelecting}
        disabled={stopped||!document||layoutPreviewBusy||!viewportAligned||!!layoutEditor.customPageId&&!layoutEditor.page.components.length}
        onClick={()=>{
          if(workbenchSelecting){stopCanvasInteraction();return;}
          setEditing(false);setChoicePickMode(undefined);setPicking(pickNativeObjects);setLayoutPicking(!pickNativeObjects);
        }}>{workbenchSelecting?'结束画面选取':'画面选取'}</button>
      {panelHasFreeObjects&&<select value={pickFreeObjects?'free':'native'} aria-label="画面选取范围" onChange={event=>{
        const free=event.target.value==='free';setPickFreeObjects(free);
        if(workbenchSelecting){setPicking(!free);setLayoutPicking(free);}
      }}><option value="native">系统对象</option><option value="free">自由组件</option></select>}
      <div className="page-object-action-selection" role="status" title={workbenchLabel}>
        <small>当前对象</small><strong>{workbenchMulti?`已选 ${workbenchBatchCount} 个组件`:workbenchLabel??'请选择或添加对象'}</strong>
      </div>
      <div className="page-object-shortcuts">
        <button type="button" aria-haspopup="dialog" onClick={event=>objectWorkbench.onOpen('layers',event.currentTarget)}>图层定位</button>
        <button type="button" disabled={!workbenchLabel&&!workbenchMulti} onClick={event=>{
          if(expanded)closeExpanded(false);
          objectWorkbench.onOpen('properties',event.currentTarget);
        }}>编辑属性</button>
        <button type="button" aria-haspopup="dialog" disabled={!workbenchPreset}
          title={!workbenchPreset&&objectWorkbench.nativeLabel&&!layoutEditor.page.enabled?'先启用本页自由布局，即可取用原生预设。':undefined} onClick={event=>{
          if(workbenchPreset)layoutEditor.onTakePreset?.(workbenchPreset,event.currentTarget);
        }}>取用预设</button>
      </div>
      {!pickNativeObjects && stageCanMultiPick&&<button type="button" className="page-object-multi" aria-pressed={workbenchMulti}
        disabled={!workbenchSelecting} onClick={()=>layoutEditor.onBatchSelection?.(workbenchMulti?undefined:workbenchComponent?[workbenchComponent.id]:[])}>多选组件</button>}
    </div>}
    {!appearanceWorkspace && !flowViewport && !viewportInHeader && viewportTools}
    {activeReadingLayoutOverride && <small className="skin-preview-example-note">当前画幅的对白区和快捷栏由规则控制。打开「阅读按画幅覆盖」可编辑这一画幅。</small>}
    {activeViewportOverride && !layoutEditor?.containersOnly && <small className="skin-preview-example-note">当前画幅有覆盖规则，可从「按画幅覆盖」编辑该范围。</small>}
    {location&&<div className="layout-preset-location">
      <span role="status">{[
        location.visibility==='visible'&&overlapHint?'':locationHint,
        overlapHint,
        'stateName' in location&&location.stateName&&`条件外观「${location.stateName}」可覆盖基础参数`,
      ].filter(Boolean).join(' · ')}</span>
      {(location.visibility==='partial'||location.visibility==='outside')&&<button type="button" onClick={()=>setLocateRequest(request=>request+1)}>重新定位</button>}
      {blockerActions.length>1
        ? <details className="layout-preset-issue-path"><summary>遮挡对象 · {blockerActions.length} 个（由上到下）</summary>
          <div>{blockerActions.map(issueButton)}</div>
        </details>
        : blockerActions.map(issueButton)}
      {availableSources.length>0&&(availableSources.length>2||clipContainers.length>1||hiddenBy.length>1)
        ? <details className="layout-preset-issue-path"><summary>布局来源 · {clipContainers.length||hiddenBy.length} 层容器</summary>
          <div>{availableSources.map(issueButton)}</div>
        </details>
        : availableSources.map(issueButton)}
    </div>}
    {!objectWorkbench && layoutPicking && <div className="reading-object-pick-note" onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); exitLayoutPicking(); }
    }}>
      <div ref={setLayoutPickerTools}/>
      {stageCanMultiPick&&<button type="button" aria-pressed={stageMulti} onClick={()=>{
        layoutEditor?.onBatchSelection?.(stageMulti?undefined:presetComponent?[presetComponent.id]:[]);
      }}>多选画面组件</button>}
      <span role="status">{stageMulti ? `已选 ${stageSelectedCount} 个组件。点选框线可加入或移除选区。`
        : presetTarget ? `已选择「${presetTarget.label}」。` : "点选画面中的对象，滑动或滚动容器可查看下方内容。"}</span>
      {stageMulti ? <button type="button" data-stage-batch-preset disabled={stageSelectedCount<2}
        aria-label="舞台为选区取用预设" onClick={event=>layoutEditor?.onTakePreset?.("batch_presets",event.currentTarget)}>为选区取用预设</button>
      : presetTarget && <button type="button" data-layout-preset={presetTarget.id} data-stage-picker-preset
        aria-label={`舞台取用预设：${presetTarget.label}`}
        onClick={event => layoutEditor?.onTakePreset?.(presetTarget.id, event.currentTarget)}>取用预设</button>}
    </div>}
    {flowAssets.error && <p role="alert" className="skin-preview-note">{flowAssets.error}</p>}{previewNotice}
    {characterPlayback && (!stageDirect || poseEditing) && !stopped && !!preview && <CharacterPlaybackControls label={characterPlayback.label} transport={characterTransport} landmarks={characterPlayback.landmarks} compact={characterPlayback.compact}/>}{storyPathTools}
    {backgroundTransition && backgroundMotionPlaying && <p role="status" className="background-preview-playing">正在静音试播背景外观变化…</p>}
    {backgroundTransition && backgroundPlaying && <p role="status" className="background-preview-playing">正在静音试播背景转场…</p>}
    {stagePlacement && <div className="stage-path-snap-settings"><label><input type="checkbox" aria-label="人物站位吸附" checked={placementSnap} onChange={e=>setPlacementSnap(e.target.checked)}/>站位／锚点吸附 · 旋转15°</label><span>Alt自由调节 · Shift锁向／加速 · Esc取消拖动</span></div>}
    {phasePoint&&<div className="stage-path-snap-settings"><strong>{phasePoint.binding.label}</strong><span>{phasePoint.binding.group?`当前维度${phasePoint.binding.group.count}个选中点 · 跨维共${phasePoint.binding.group.total}点 · 松开一次更新`:'仅调整当前变化点'} · 方向键细调 · Alt自由拖动 · Esc取消</span><button type="button" onClick={phasePoint.binding.onEnd}>{phasePoint.binding.group?'结束多维选区舞台编辑':'结束选中点舞台编辑'}</button></div>}
    {stageShape && <div className="stage-path-snap-settings stage-shape-settings"><label>调整幅度<select aria-label="舞台动作幅度维度" disabled={!!stageShape.binding.axis || !!stageShape.binding.mode} value={stageShape.binding.mode ?? (stageShape.binding.axis?(stageShape.binding.axis === "x" || stageShape.binding.axis === "y"?"offset":stageShape.binding.axis):shapeMode)} onChange={e=>setShapeMode(e.target.value as CharacterShapeHandle)}><option value="offset">位移</option><option value="rotation">旋转</option><option value="scale">缩放</option></select></label><label><input type="checkbox" aria-label="动作幅度吸附" checked={shapeSnap} onChange={e=>setShapeSnap(e.target.checked)}/>幅度吸附</label><span>{stageShape.binding.axis?"仅修改当前轨道节点；其他维度保留":poseEditing?"彩框为当前姿态 · 修改本段幅度 · 松开写入":"彩框为本段峰值 · 松开写入 · Alt细调 · Esc取消"}</span></div>}
    {stagePivot && <div className="stage-path-snap-settings"><label><input type="checkbox" aria-label="动作中心吸附" checked={stagePivotSnap} onChange={event=>setStagePivotSnap(event.target.checked)}/>九宫格吸附</label><span>Alt自由拖动 · 方向键微调 · Home归中</span></div>}
    {stagePath && <div className="stage-path-snap-settings"><label>编辑点<select aria-label="舞台路径编辑点" value={stagePathPoint} onChange={event=>setStagePathPoint(event.target.value as ExitPathPoint)}><option value="end">本段终点</option><option value="control1">控制点1</option><option value="control2">控制点2</option></select></label><label>网格<select aria-label="路径网格步长" value={stageGrid} onChange={event=>setStageGrid(Number(event.target.value))}><option value={0}>关闭</option>{((stagePath.binding.unit ?? "px") === "px"?[1,4,8,16,32]:[.5,1,2,5,10]).map(v=><option value={v} key={v}>{v}{(stagePath.binding.unit ?? "px") === "px"?"px":"%"}</option>)}</select></label><label><input type="checkbox" aria-label="吸附路径关键点" checked={stageAlign} onChange={event=>setStageAlign(event.target.checked)}/>关键点吸附</label><span>Alt自由拖动 · Shift锁定方向</span></div>}
    {poseEditing && <p className="character-pose-edit-note" role="note">{!characterTransport.status?.ready?"正在载入暂停姿态…":posePaused?frameTime === undefined?"拖动修改本段，松开后在相同时间查看结果。":"只修改选中的姿态帧，松开后查看结果。":"播放时收起手柄，暂停后继续编辑。"}{frameTime !== undefined && !posePaused && <button type="button" onClick={()=>characterTransport.change({time:frameTime,playing:false})}>回到所选姿态帧</button>}<button type="button" aria-expanded={poseHelpers} onClick={()=>setPoseHelpers(v=>!v)}>{poseHelpers?"收起画布辅助":"画布辅助"}</button></p>}
    {(!poseEditing || poseHelpers) && stageCanvas.controls}
    {!objectWorkbench && picking && <div className="reading-object-pick-note"><span role="status">{activeChoiceBatch ? `已选 ${activeChoiceBatch.selected.length} 项。点选项增减选区，按 Esc 结束多选。` : (pickingChoicePreset?"点画面中的按钮或编号，打开该项的预设组合。":layoutEditor?.nativeBatch?"点画面中的框线加入或移除批量选择；内部文字和按钮可以分别选择。":readingSelectionPicking?"点画面中的框线加入或移除整类对象。":onSelectChoiceOption?"点按钮或编号直接编辑该选项；其他对象同步左侧参数。":"点画面中的框线选择对象，左侧同步显示参数。")+"框线仅用于编辑；结束选择后可继续试玩。按Esc结束。"}</span>
      {activeChoiceBatch && <button type="button" className="choice-stage-batch-apply" disabled={!activeChoiceBatch.selected.length || activeChoiceBatch.disabled} onClick={activeChoiceBatch.onTake}>取用所选选项的按钮样式</button>}
      {!readingObject&&layoutEditor?.onTakePreset&&!layoutEditor.nativeBatch&&layoutEditor.selection.startsWith('native_object:')&&<>
       <button type='button' onClick={event=>{
        setPicking(false);
        layoutEditor.onTakePreset?.('native_multi:'+layoutEditor.selection.slice(14),nativePickControl.current??event.currentTarget);
       }}>从舞台多选取用预设</button>
       <button type="button" onClick={event=>{
        setPicking(false);
        layoutEditor.onTakePreset?.('native_batch:'+layoutEditor.selection.slice(14),nativePickControl.current??event.currentTarget);
      }}>为整组取用原生预设</button></>}
      {layoutEditor?.nativeGroupComparison&&layoutEditor.onTakePreset&&layoutEditor.selection.startsWith('native_object:')&&<button type='button' onClick={event=>{
        setPicking(false);
        layoutEditor.onTakePreset?.('native_compare:'+layoutEditor.selection.slice(14),nativePickControl.current??event.currentTarget);
      }}>从舞台对照原生预设</button>}
    </div>}
    {(testingTrigger || testingMotion) && <div role="status" className="skin-preview-trigger-mode"><span>{layoutMotionStage ? "静止端点编辑：拖动画布手柄，或在右侧调整精确参数；当前组件不执行页面动作。" : testingMotion ? `动效试播中（${motionScope}）：所选组件暂不接收操作，可结束试播恢复。` : "本页触发测试中：所选组件只播放动效，暂不执行页面动作。"}</span>{onEndPreview && <button type="button" onClick={() => { onEndPreview(); requestAnimationFrame(() => replayControl.current?.focus()); }}>{testingMotion ? "结束动效试播" : "结束触发测试"}</button>}</div>}
    {!compactExampleNote && exampleNote}
    {!appearanceWorkspace && !readingObject && stateExperiment}
    {previewContent&&<p className='reading-object-pick-note' role='status'>内容状态试看：{WEB_NATIVE_CONTENT_STATES[previewContent.state]} · 当前对象不执行原生动作，返回通用内容后正常试玩。</p>}
    {editing&&layoutEditor?.selection.startsWith("native_object:")&&<div ref={nativeSizeHelp}/> }
    {layoutPreviewBusy&&<p role="status" className="skin-preview-preparing">正在更新静音预览…画面载入后可继续试玩。</p>}
    <div ref={holder} className="skin-preview-holder" style={appearanceWorkspace ? { "--skin-viewport-ratio": designWidth / designHeight } as CSSProperties : undefined}><div ref={canvasHost} {...stageCanvas.bindings} aria-busy={layoutPreviewBusy} inert={layoutPreviewBusy || readOnlyStage} className={`skin-preview-frame${stageNavigable?" stage-canvas-viewport":""}${stageCanvas.panning?" is-panning":""}`} style={{ height: designHeight * scale, width: stageNavigable?Math.max(1,width):designWidth * scale, marginInline: "auto" }}>
      {document && !stopped ? <iframe ref={bindFrame} key={`${viewportComparison ? "resizable" : device}:${replay}`} title="游戏界面真实预览" inert={!!saveLookSample || !!comparisonViewport || layoutPreviewBusy || !!conversationPicking || !!readingObject?.motionTest || !!readingObject?.choiceMotionTest || editing || picking || layoutPicking || stageDirect || !!characterPlayback || !!layoutMotionStage || (readingTiming?.picking || readingTiming?.range?.picking)} tabIndex={comparisonViewport || layoutPreviewBusy || !!conversationPicking || !!readingObject?.motionTest || !!readingObject?.choiceMotionTest || editing || picking || layoutPicking || stageDirect || !!characterPlayback || !!layoutMotionStage || (readingTiming?.picking || readingTiming?.range?.picking) ? -1 : 0} onLoad={event => {setLoadedDocument(event.currentTarget.srcdoc);setPreparing(false);setFrameRevision(value => value + 1);}} sandbox="allow-scripts allow-same-origin" srcDoc={document} style={{ width: designWidth, height: designHeight, transform: stageNavigable?`translate(${stageCanvas.transform.offsetX}px, ${stageCanvas.transform.offsetY}px) scale(${scale*stageCanvas.transform.zoom})`:`scale(${scale})`, transformOrigin: "top left", visibility:stageDirect && !stageFrameReady?"hidden":undefined, pointerEvents: saveLookSample || comparisonViewport || layoutPreviewBusy || !!conversationPicking || !!readingObject?.motionTest || !!readingObject?.choiceMotionTest || editing || picking || layoutPicking || stageDirect || !!characterPlayback || layoutMotionStage || (readingTiming?.picking || readingTiming?.range?.picking) ? "none" : undefined }} /> : <p role="status">{stopped ? "已停止预览，重播可查看当前草稿。" : assetError || (!project ? "修正参数后可继续预览。" : !preview ? storyPreview !== undefined ? "请先修正左侧动效与目标步骤。" : "先在故事中添加一段对白或选择，再预览这个页面。" : "正在准备静音预览…")}</p>}
    {stageDirect && !stageFrameReady && !stopped && <p className="stage-canvas-wait" role="status">正在准备静音编辑画布…</p>}
    {layoutMotionStage && document && loadedDocument === document && !stopped && <LayoutMotionStageCanvas frame={frame} host={canvasHost} revision={frameRevision} viewportKey={JSON.stringify(stageCanvas.transform)} binding={layoutMotionStage}/>}
    {stageBurst && stageFrameReady && !stopped && (stageBurst.kind==='batch'?<ParticleBurstBatchCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} binding={stageBurst}/>:<ParticleBurstStageCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} binding={stageBurst}/>)}
    {stagePath && stageFrameReady && !stopped && (!poseEditing || posePaused) && <CharacterStagePathCanvas sample={poseSample} frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} preview={stagePath} activePoint={stagePathPoint} onActivePoint={setStagePathPoint} snapSettings={{grid:stageGrid,align:stageAlign}} />}
    {stageObjects && stageFrameReady && !stopped && <PerformanceStageObjectCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} binding={stageObjects}/>}
    {stageArrangement && stageFrameReady && !stopped && <CharacterStageArrangementCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} binding={stageArrangement}/>}
    {stageBackground && stageFrameReady && !stopped && !backgroundPlaying && !backgroundMotionPlaying && <BackgroundStageCanvas frame={frame} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} binding={stageBackground}/>}
    {stageCamera && stageFrameReady && !stopped && <CameraStageCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} binding={stageCamera}/>}
    {stagePlacement && stageFrameReady && !stopped && <CharacterStagePlacementCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} preview={stagePlacement} snap={placementSnap}/> }
    {phasePoint && stageFrameReady && !stopped && posePaused && <CharacterPhasePointCanvas sample={poseSample} frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} preview={phasePoint}/>}
    {stageShape && stageFrameReady && !stopped && (!poseEditing || posePaused) && <CharacterStageShapeCanvas sample={poseSample} frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} preview={stageShape} mode={stageShape.binding.mode ?? (stageShape.binding.axis?(stageShape.binding.axis === "x" || stageShape.binding.axis === "y"?"offset":stageShape.binding.axis):shapeMode)} snap={shapeSnap}/>}
    {stagePivot && stageFrameReady && !stopped && (!poseEditing || posePaused) && <CharacterStagePivotCanvas sample={poseSample} frame={frame} host={canvasHost} revision={frameRevision} scale={scale} viewport={stageCanvas.transform} preview={stagePivot} snap={stagePivotSnap} />}
    {readingTiming && document && loadedDocument === document && !stopped && <ReadingTimingStageCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} binding={readingTiming} />}
    {picking && readingObject && onSelectReadingObject && document && !stopped && <PlayerReadingObjectCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} target={readingObject.target} selectedOptionId={selectedOptionId} selectedTargets={readingObject.selectedTargets} choicePresetsOnly={pickingChoicePreset} choiceBatch={activeChoiceBatch} onSelect={onSelectReadingObject} onTakePreset={onTakeReadingPreset?(target,trigger)=>{setPicking(false);onTakeReadingPreset(target,nativePickControl.current??trigger);}:undefined} onSelectChoice={onSelectChoiceOption && project ? (selection,trigger)=>{if(hasChoiceOption(project,selection.scope)){setPicking(false);onSelectChoiceOption(selection,(pickingChoicePreset?choicePresetPickControl:nativePickControl).current??trigger,pickingChoicePreset);}else onSelectReadingObject(selection.target);} : undefined} />}
    {layoutEditor&&webLayoutIsPanel(layoutEditor.surface)&&!layoutEditor.customPageId&&document&&!stopped&&<NativePageObjectCanvas key={layoutEditor.surface+":"+layoutEditor.device} helpHost={nativeSizeHelp} frame={frame} host={canvasHost} revision={frameRevision} scale={scale} surface={layoutEditor.surface as WebNativeRegionSurface} picking={picking} editing={editing} highlight={!!objectWorkbench} allowDefaultLayout={layoutEditor.selectionOnly||!!objectWorkbench} device={layoutEditor.device} sizing={layoutEditor.nativeSizing} batch={layoutEditor.nativeBatch} selection={layoutEditor.selection} onSelect={layoutEditor.onSelect} onTakePreset={!objectWorkbench&&layoutEditor.onTakePreset?(target,trigger)=>{setPicking(false);layoutEditor.onTakePreset?.(target,nativePickControl.current??trigger);}:undefined} onObjects={layoutEditor.onNativeObjects}/>}
    {conversationPicking && document && loadedDocument === document && !stopped && <ConversationObjectCanvas frame={frame} host={canvasHost} revision={frameRevision} scale={scale} picking={conversationPicking}/>}
    </div></div>
    {!appearanceWorkspace && readingObject && stateExperiment && <details className="skin-native-state-experiment"><summary>界面变量与条件试验</summary>{stateExperiment}</details>}
    {!stopped && canvasBinding && document && <PlayerLayoutCanvas key={viewportComparison ? `${designWidth}:${designHeight}` : undefined} geometryEnabled={layoutPicking || highlightObject || viewportAligned && (!canvasBinding.titlePresetRegions || canvasBinding.page.enabled)} editing={editing} binding={canvasBinding} frame={frame} host={canvasHost} revision={frameRevision} scale={scale} pickerControls={layoutPickerTools} />}
    <p className="skin-preview-note">使用正式播放器显示作品片段与页面。预览存档仅临时保留，完整剧情与结局进度请回到故事试玩。</p>
  </div>;
  return <aside ref={previewHost} data-item-feedback-preview={!!itemFeedback || undefined} data-appearance-workspace={appearanceWorkspace || undefined} data-expanded={expanded} className={`skin-preview${fitHeight ? " skin-preview--fit" : ""}`}>
    {expanded ? <dialog ref={dialog} className="skin-preview-dialog" aria-label="放大外观预览" onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      closeExpanded();
    }}>{content}</dialog> : content}
  </aside>;
}
