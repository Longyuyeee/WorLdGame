import type {WebLayoutContainerPreset,WebLayoutViewportSize} from '@world-studio/project-domain';
import {LayoutViewportRulesDialog} from './LayoutViewportRulesDialog';
import {LayoutComponentSizingFields} from './LayoutSizingFields';
import {webLayoutSizingRules,webLayoutViewportDevice,webLayoutWidthMode} from '@world-studio/project-domain';
import {pruneWebLayoutContainers,webLayoutContainerOwner} from '@world-studio/project-domain';
import {LayoutContainerDialog} from './LayoutContainerDialog';
import {LayoutArrangementDialog} from './LayoutArrangementDialog';
import {LayoutDeviceTransferDialog} from './LayoutDeviceTransferDialog';
import {LayoutComponentGroupDialog,type LayoutPresetComparisonDraft} from './LayoutComponentGroupDialog';
import {LayoutGroupBundleTools} from './LayoutGroupBundleTools';
import type {WebLayoutComponentGroup} from '@world-studio/project-domain';
import {LayoutBatchDialog} from './LayoutBatchDialog';
import {NativeGroupBundleTools,type NativeGroupTakeRange} from './NativeGroupBundleTools';
import {NativeLibraryGroupTakeDialog} from './NativeLibraryGroupTakeDialog';
import {NativePresetShelf,type NativePresetEntry} from './NativePresetShelf';
import {canCompareNativeObjectPresets,nativeGroupMemberSources,type NativeObjectPresetSource} from './native-object-reuse';
import {NativeObjectGroupDialog} from './NativeObjectGroupDialog';
import {nativeNavigationSelection} from './layout-object-navigation';
import {LayoutObjectNavigator} from './LayoutObjectNavigator';
import type {PageObjectRequest} from './page-object-workbench';
import {layoutObjectPart} from './layout-object-navigation';
import {ObjectEditingTaskBar,OBJECT_EDITING_TASKS,type ObjectEditingTaskId} from './ObjectEditingTaskBar';
import type {NativeObjectTask} from './native-task-device';
import {webNativeContentEditable} from '@world-studio/project-domain';
import type {WebNativeContentScope} from '@world-studio/project-domain';
import {NativeObjectBatchDialog,type NativePresetComparisonSeed,type NativePresetContinuation} from './NativeObjectBatchDialog';
import {NativePagePartSettings} from './NativePagePartSettings';
import {WEB_NATIVE_PART_LABELS} from '@world-studio/project-domain';
import {NativePageRegionSettings} from './NativePageRegionSettings';
import type {WebPlayerScreens,WebNativeRegionSurface,WebNativeObjectDescriptor} from '@world-studio/project-domain';
import {LayoutBoxFields} from './LayoutBoxFields';
import {copyLayoutTargetToDevice,inheritMobileLayoutTarget,type LayoutDeviceTransferMode} from './layout-device-authoring';
import {repairLayoutTarget} from './player-layout-edit';
import { LayoutMultiSelectionSettings } from "./LayoutMultiSelectionSettings";
import type { LayoutRect } from "@world-studio/player-shell/layout";
import { LayoutImageStateSettings } from "./LayoutImageStateSettings";
import { nextWebLayoutComponentId, readWebPlayerAppearance, WEB_LAYOUT_COMPONENT_LIMIT } from "@world-studio/project-domain";
import { LayoutMeterSettings } from "./LayoutMeterSettings";
import { defaultWebLayoutMeter } from "@world-studio/project-domain";
import { LayoutTextBindingSettings } from "./LayoutTextBindingSettings";
import { useEffect, useRef, useState } from "react";
import { defaultWebLayoutPair, defaultWebPageLayout, WEB_LAYOUT_SURFACE_LABELS, webLayoutRegionNames, webLayoutIsPanel, webLayoutIsAdditional, type CanonicalProject, type WebLayoutBox, type WebLayoutComponent, type WebPageLayout, type WebLayoutSurface, type WebPlayerLayout, type WebLayoutVisualState } from "@world-studio/project-domain";
import { ImageSelect } from "./PlayerSkinImageSettings";
import type { LayoutDevice } from "./player-layout-edit";
import { componentLabel, copyLayoutComponent, reorderLayoutComponent, updateLayoutComponent } from "./layout-component-authoring";
import { LayoutLayerList } from "./LayoutLayerList";
import { LayoutAppearanceEditor } from "./LayoutAppearanceStateSettings";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { LayoutComponentConditionSettings } from "./LayoutComponentConditionSettings";
import { ContextualItemButtonSettings } from "./ContextualItemButtonDialog";
import { ContextualChoiceButtonSettings } from "./ContextualChoiceButtonSettings";
import "./styles/contextual-item-button.css";
import { LayoutComponentActionSettings } from "./LayoutComponentActionSettings";
import { StudioIcon } from "./studio-icon";
import type { WebLayoutComponentTemplate, WebLayoutMotionTemplate } from "@world-studio/project-domain";
import { LayoutTemplateDialog } from "./LayoutTemplateDialog";
import { LayoutPresetTakeDialog, type LayoutPresetHistory, type LayoutPresetRecents, type LayoutPresetSelection } from "./LayoutPresetTakeDialog";
import type { LayoutIssueLocation, LayoutIssueNavigation } from "./PlayerLayoutCanvas";
import { LayoutInteractionPresetDialog } from "./LayoutInteractionPresetDialog";
import type { WebLayoutInteractionPreset, WebLayoutConditionTarget } from "@world-studio/project-domain";
import type { InteractionPresetUsage } from "./layout-interaction-presets";
import { applyLayoutTemplateMotion, applyLayoutTemplateStyle, insertLayoutTemplate } from "./layout-component-templates";
import "./styles/player-layout-settings.css";
import "./styles/layout-editor-workspace.css";
import { ComponentBundleTools } from "./ComponentBundleTools";
import type { ComponentImportPlan } from "./layout-component-bundle";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import type { AssetLibraryReader } from "./asset-library-card";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { WorkspaceDialog } from "./WorkspaceDialog";
const ignoreTransferBlocking = (_blocked: boolean) => {};
export interface LayoutPresetRequest {
  readonly target: string;
  readonly trigger: HTMLButtonElement;
  readonly surface: WebLayoutSurface;
  readonly customPageId?: string | undefined;
}

function LayoutSafetyDialog({ inset, customPage, surface, onApply, onClose }: {
  inset: number;
  customPage: boolean;
  surface: WebLayoutSurface;
  onApply(inset: number): void;
  onClose(): void;
}) {
  const [value, setValue] = useState(Number.isFinite(inset) ? String(inset) : "");
  const next = Number(value);
  const valid = Number.isInteger(next) && next >= 12 && next <= 40;
  return <WorkspaceDialog title="安全区与布局说明" className="layout-safety-dialog" initialFocusLabel="布局安全间距" onClose={onClose}>
    <form className="layout-safety-form" onSubmit={event => {
      event.preventDefault();
      if (valid && next !== inset) onApply(next);
    }}>
      <label>布局安全间距（px）
        <input aria-label="布局安全间距" type="number" min={12} max={40} step={1} required value={value} onChange={event => setValue(event.target.value)} />
      </label>
      <small>允许 12–40 px。应用后可在当前页面的预览里核对。</small>
      <p>{customPage
        ? "重叠组件按图层顺序显示。页面顶部保留返回和关闭入口。"
        : "主内容重叠时使用安全布局，冲突按钮并入操作区。默认开始、正文和返回入口保留。"}
        {!customPage && webLayoutIsPanel(surface) && surface !== "menu" && "本页自定义按钮用于返回，原有列表和确认操作由播放器负责。"}</p>
      <small>每页最多 {WEB_LAYOUT_COMPONENT_LIMIT} 个自定义组件。组件副本默认显示并解锁。</small>
      <footer>
        <button type="button" onClick={onClose}>取消</button>
        <button className="studio-primary" type="submit" disabled={!valid || next === inset}>应用安全间距</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}

export function PlayerLayoutSettings({ previewViewport,presetPreviewSurface,presetRequest,presetHistory,onTitleRegionPreset,objectWorkbench,onPresetRequestHandled,containerEditingAllowed=true,containerPresets,nativeContentScope,onNativeContentScope,nativeObjects=[],screens,onScreensChange,onPreviewNativeStyle,canvasEditing=false,onCanvasEditingChange,value, surface, project, onChange,isolatedGroup=false,isolatedLabel,embedded=false,initialTask, selection, customPage=false,customPageId,boundActionIds=[],onRespondToButton,setSelection, device, setDevice, batchSelection, onBatchSelection, onTakeButtonStyles, layoutArea, visualState, onVisualStateChange, onPreviewExit, onPreviewEmphasis, emphasisPreviewMode, onPreviewMotion, templates, onTemplatesChange,componentGroups=[],onComponentGroupsChange, motionPresets = [], onMotionPresetsChange, interactionPresets = [], onInteractionPresetsChange, onInteractionLocate, requestedInteraction, requestedTemplateId, requestedStyleState, requestedContent, onOpenAssets, previewContext, reader = null, onImportComponent, importBlocked = false, onTransferBlockingChange }: {
  embedded?: boolean;
  previewViewport?:WebLayoutViewportSize|undefined;
  presetPreviewSurface?:"choice"|undefined;
  containerPresets?:readonly WebLayoutContainerPreset[]|undefined;
  presetRequest?: LayoutPresetRequest | undefined;
  presetHistory?: LayoutPresetHistory | undefined;
  onTitleRegionPreset?: ((region: "primary" | "secondary", trigger: HTMLButtonElement) => void) | undefined;
  objectWorkbench?: { request: PageObjectRequest | undefined; onHandled: () => void;
    onRegionPreset?: ((region: 'primary'|'secondary', trigger: HTMLButtonElement) => void) | undefined } | undefined;
  onPresetRequestHandled?: (() => void) | undefined;
  onTakeButtonStyles?: ((ids: readonly string[]) => void) | undefined;
  isolatedGroup?:boolean;isolatedLabel?:string|undefined;initialTask?:ObjectEditingTaskId;
  nativeContentScope?:WebNativeContentScope|undefined;onNativeContentScope?:((scope:WebNativeContentScope)=>void)|undefined;nativeObjects?:readonly import('@world-studio/project-domain').WebNativeObjectDescriptor[];screens?:WebPlayerScreens|undefined;onScreensChange?:((value:WebPlayerScreens,reportAdoption?:boolean)=>void)|undefined;onPreviewNativeStyle?:((screens:WebPlayerScreens|undefined,label:string)=>void)|undefined;canvasEditing?:boolean;onCanvasEditingChange?:((active:boolean)=>void)|undefined;boundActionIds?:readonly string[];onRespondToButton?:((id:string,trigger:HTMLButtonElement)=>void)|undefined;customPage?:boolean;customPageId?:string|undefined; value: WebPlayerLayout; surface: WebLayoutSurface; project: CanonicalProject; onChange: (value: WebPlayerLayout, containerPresets?: readonly WebLayoutContainerPreset[], reportAdoption?: boolean) => void;
  selection: string; setSelection: (value: string) => void; device: LayoutDevice; setDevice: (value: LayoutDevice) => void;
  batchSelection?: readonly string[] | undefined; onBatchSelection?: ((ids: readonly string[] | undefined) => void) | undefined; layoutArea?: LayoutRect | undefined;
  visualState?: WebLayoutVisualState; onVisualStateChange?: (value: WebLayoutVisualState) => void; onPreviewExit?: ((enabled: boolean) => void) | undefined; onPreviewEmphasis?: ((mode: "effect" | "triggers" | "normal") => void) | undefined; emphasisPreviewMode?: "effect" | "triggers" | "normal"; onPreviewMotion?: ((request: LayoutMotionPreview | undefined) => void) | undefined;
  motionPresets?: readonly WebLayoutMotionTemplate[]; onMotionPresetsChange?: ((rows: readonly WebLayoutMotionTemplate[]) => void) | undefined;
  containerEditingAllowed?:boolean;
  componentGroups?:readonly WebLayoutComponentGroup[];onComponentGroupsChange?:((groups:readonly WebLayoutComponentGroup[])=>void)|undefined;
  templates: readonly WebLayoutComponentTemplate[]; onTemplatesChange: (value: readonly WebLayoutComponentTemplate[]) => void; requestedTemplateId?: string | undefined;
  requestedStyleState?: WebLayoutVisualState | undefined; requestedContent?: boolean | undefined; onOpenAssets?: (() => void) | undefined;
  previewContext?: CanonicalProject | null; reader?: AssetLibraryReader | null; onImportComponent?: CommitSkinImport | undefined; importBlocked?: boolean;
  onTransferBlockingChange?: ((blocked: boolean) => void) | undefined;
  interactionPresets?: readonly WebLayoutInteractionPreset[]; onInteractionPresetsChange?: ((rows: readonly WebLayoutInteractionPreset[]) => void) | undefined;
  onInteractionLocate?: ((usage: InteractionPresetUsage) => void) | undefined; requestedInteraction?: InteractionPresetUsage | undefined;
}) {
  const appearanceProject = previewContext ?? project, batch = batchSelection !== undefined && !!onBatchSelection;
  const page = value[surface] ?? defaultWebPageLayout(surface), label = isolatedGroup?(isolatedLabel??"组合成员"):customPage?"自定义页面":WEB_LAYOUT_SURFACE_LABELS[surface], names = webLayoutRegionNames(surface);
  const selected = page.components.find(row => row.id === selection), target = selected ? selection : selection === "secondary" ? "secondary" : "primary";
  const pair = device === "mobile" ? page.mobile ?? defaultWebLayoutPair(surface, true) : page.desktop;
  const box = selected ? device === "mobile" ? selected.mobile ?? selected.desktop : selected.desktop : pair[target as "primary" | "secondary"];
  const [task, setTask] = useState<ObjectEditingTaskId>(initialTask??"layout"), [localState, setLocalState] = useState<WebLayoutVisualState>("normal");
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [libraryMode, setLibraryMode] = useState<"save" | "browse" | "take" | null>(null), [templateNotice, setTemplateNotice] = useState("");
  const [presetTarget, setPresetTarget] = useState("");
  const presetOrigin = useRef("");
  type IssueEntry={origin:'single'|'batch';location:LayoutIssueLocation;trigger:HTMLButtonElement;dialog:HTMLDialogElement|null};
  const [relatedPreset,setRelatedPreset]=useState<IssueEntry&{activeId:string;stack:readonly string[]}>();
  const relatedDrafts=useRef(new Map<string,LayoutPresetComparisonDraft>());
  const [presetContinuation,setPresetContinuation] = useState<LayoutPresetSelection>();
  const [recentPresets, setRecentPresets] = useState<LayoutPresetRecents>({});
  const [groupPurpose, setGroupPurpose] = useState<WebLayoutConditionTarget>();
  const [interactionOpen, setInteractionOpen] = useState(false), interactionEntry = useRef<HTMLButtonElement>(null);
  const closeInteractions = () => { setInteractionOpen(false); requestAnimationFrame(() => interactionEntry.current?.focus({ preventScroll: true })); };
  const [receivedTemplateId, setReceivedTemplateId] = useState<string | undefined>(), [exportRequest, setExportRequest] = useState<WebLayoutComponentTemplate | null>(null);
  const libraryEntry = useRef<HTMLButtonElement>(null), libraryReturn = useRef<HTMLButtonElement | null>(null);
  const closeLibrary = (preferLayer = false) => {
    const trigger = libraryReturn.current;
    const movedTarget = libraryMode === "take" && presetTarget !== presetOrigin.current ? presetTarget : undefined;
    setLibraryMode(null);
    setReceivedTemplateId(undefined);
    relatedDrafts.current.clear();
    requestAnimationFrame(() => {
      const stageTarget = trigger?.dataset.layoutPreset;
      const doc = trigger?.ownerDocument;
      const layerTarget = movedTarget ?? trigger?.dataset.layerPreset ?? stageTarget;
      const layer = layerTarget ? libraryEntry.current?.closest(".layout-workspace")?.querySelector<HTMLButtonElement>(`[data-layer-preset="${CSS.escape(layerTarget)}"]`) : null;
      if (movedTarget) {
        (layer ?? doc?.querySelector<HTMLButtonElement>(`[data-layout-preset="${CSS.escape(movedTarget)}"]`) ?? libraryEntry.current)?.focus({ preventScroll: true });
        return;
      }
      if (trigger?.hasAttribute("data-stage-picker-preset")) {
        trigger.focus({ preventScroll: true });
        if (doc?.activeElement === trigger) return;
      }
      // A changed draft can rebuild the player iframe and remove the stage handle.
      if (stageTarget && preferLayer) {
        layer?.focus({ preventScroll: true });
        if (layer && doc?.activeElement === layer) return;
      }
      trigger?.focus({ preventScroll: true });
      if (trigger && doc?.activeElement === trigger) return;
      const stage = stageTarget ? doc?.querySelector<HTMLButtonElement>(`[data-layout-preset="${CSS.escape(stageTarget)}"]`) : null;
      (stage ?? layer ?? libraryEntry.current)?.focus({ preventScroll: true });
    });
  };
  const [componentGroupOpen,setComponentGroupOpen]=useState(false),componentGroupEntry=useRef<HTMLButtonElement>(null);
  const [groupBundleTransfer,setGroupBundleTransfer]=useState(false);
  const [presetIssue,setPresetIssue]=useState<IssueEntry>();
  const issueViewport=presetIssue?.location.viewport;
  const issueDevice=issueViewport?webLayoutViewportDevice(issueViewport.width,issueViewport.height,!!customPageId):device;
  const [viewportRulesOpen,setViewportRulesOpen]=useState<"rules"|"excerpt"|null>(null);
  const viewportRulesEntry=useRef<HTMLButtonElement>(null), viewportRulesReturn=useRef<HTMLButtonElement>(null);
  const openViewportRules=(mode:"rules"|"excerpt",trigger:HTMLButtonElement)=>{
    viewportRulesReturn.current=trigger;
    setViewportRulesOpen(mode);
  };
  const closeViewportRules=(applied=false)=>{
    setViewportRulesOpen(null);
    if(finishPresetIssue(applied))return;
    requestAnimationFrame(()=>{
      const trigger=viewportRulesReturn.current;
      (trigger?.isConnected?trigger:viewportRulesEntry.current)?.focus({preventScroll:true});
    });
  };
  const activeComponentTask=useRef<HTMLButtonElement>(null);
  const propertyAnchor = useRef<HTMLHeadingElement>(null), enableLayout = useRef<HTMLInputElement>(null);
  const focusObjectProperties = () => {
    requestAnimationFrame(() => {
      const anchor = page.enabled ? propertyAnchor.current : enableLayout.current;
      if (!anchor) return;
      anchor.scrollIntoView?.({ block: 'start', inline: 'nearest' });
      anchor.focus({ preventScroll: true });
    });
  };
  const objectRequest = objectWorkbench?.request, onObjectRequestHandled = objectWorkbench?.onHandled;
  useEffect(() => {
    if (objectRequest?.destination !== 'properties') return;
    focusObjectProperties();
    onObjectRequestHandled?.();
  }, [objectRequest, onObjectRequestHandled, page.enabled]);
  const closeComponentGroup=(editMember=false)=>{
    setComponentGroupOpen(false);
    requestAnimationFrame(()=>{
      if(editMember&&activeComponentTask.current)activeComponentTask.current.focus();
      else componentGroupEntry.current?.focus({preventScroll:true});
    });
  };
  const [layoutBatchOpen,setLayoutBatchOpen]=useState(false),layoutBatchEntry=useRef<HTMLButtonElement>(null);
  const [layoutBatchPreset,setLayoutBatchPreset]=useState(false),layoutBatchReturn=useRef<HTMLButtonElement>(null);
  const openLayoutBatch=(trigger:HTMLButtonElement,preset=false)=>{
    layoutBatchReturn.current=trigger;
    relatedDrafts.current.clear();
    setLayoutBatchPreset(preset);
    setLayoutBatchOpen(true);
  };
  const [containerOpen,setContainerOpen]=useState(false),[containerTarget,setContainerTarget]=useState<string>();
  const containerEntry=useRef<HTMLButtonElement>(null),containerReturn=useRef<HTMLButtonElement>(null);
  const containerFocusTarget=useRef<string|undefined>(undefined);
  const [containerPreset,setContainerPreset]=useState(false);
  const [containerBatchIds,setContainerBatchIds]=useState<readonly string[]>();
  const openContainer=(id:string|undefined,trigger:HTMLButtonElement,preset=false,ids?:readonly string[])=>{
    setContainerBatchIds(ids);
    setContainerPreset(preset);
    containerReturn.current=trigger;
    containerFocusTarget.current=undefined;
    setContainerTarget(id);
    setContainerOpen(true);
  };
  const closeContainer=(editMember=false,applied=false)=>{
    setContainerOpen(false);
    if(finishPresetIssue(applied))return;
    requestAnimationFrame(()=>{
      if(editMember&&activeComponentTask.current){
        activeComponentTask.current.focus();
        return;
      }
      const target=containerFocusTarget.current;
      if(target&&target!==containerTarget){
        const layer=containerEntry.current?.closest('.layout-workspace')?.querySelector<HTMLButtonElement>(`[data-layer-container-preset="${CSS.escape(target)}"]`);
        layer?.focus({preventScroll:true});
        if(layer&&layer.ownerDocument.activeElement===layer)return;
      }
      const trigger=containerReturn.current?.isConnected?containerReturn.current:containerEntry.current;
      trigger?.focus({preventScroll:true});
    });
  };
  const [arrangementOpen,setArrangementOpen]=useState(false),arrangementEntry=useRef<HTMLButtonElement>(null);
  const closeArrangement=()=>{setArrangementOpen(false);requestAnimationFrame(()=>arrangementEntry.current?.isConnected&&arrangementEntry.current.focus({preventScroll:true}));};
  const [deviceTransfer, setDeviceTransfer] = useState<{ ids: readonly string[]; from: LayoutDevice; mode: LayoutDeviceTransferMode }>();
  const deviceTransferTrigger = useRef<HTMLButtonElement>(null);
  const openDeviceTransfer = (trigger: HTMLButtonElement, ids: readonly string[], mode: LayoutDeviceTransferMode = 'all') => {
    deviceTransferTrigger.current = trigger;
    setDeviceTransfer({ ids, from: mode === 'inherit' ? 'desktop' : device, mode });
  };
  const closeDeviceTransfer = () => {
    setDeviceTransfer(undefined);
    requestAnimationFrame(() => {
      const trigger = deviceTransferTrigger.current;
      const fallback = trigger?.closest('.layout-device-tools, .layout-multi-settings')?.querySelector<HTMLButtonElement>('[data-device-transfer-entry]');
      (trigger?.disabled ? fallback : trigger)?.focus({ preventScroll: true });
    });
  };
  const closeLayoutBatch=(applied=false)=>{
    const trigger=layoutBatchReturn.current;
    setLayoutBatchOpen(false);
    relatedDrafts.current.clear();
    requestAnimationFrame(()=>{
      const layer=layoutBatchEntry.current?.closest('.layout-workspace')?.querySelector<HTMLButtonElement>('[data-layer-batch-preset]');
      if((!applied||!layoutBatchPreset||trigger?.hasAttribute('data-stage-batch-preset'))&&trigger?.isConnected){
        trigger.focus({preventScroll:true});
        if(trigger.ownerDocument.activeElement===trigger)return;
      }
      (layoutBatchPreset?layer??layoutBatchEntry.current:layoutBatchEntry.current)?.focus({preventScroll:true});
    });
  };
  const restoreIssueEntry=(entry:IssueEntry)=>{
    const {dialog,location,trigger}=entry;
    const focus=()=>{
      if(!dialog?.open)return true;
      const rule=location.kind==='viewport'?`[data-layout-issue-rule="${CSS.escape(location.ruleId)}"]`:'';
      const button=trigger.isConnected?trigger:dialog.querySelector<HTMLButtonElement>(`[data-layout-issue-action="${location.kind}"][data-layout-issue-id="${CSS.escape(location.id)}"]${rule}`);
      button?.closest('details')?.setAttribute('open','');
      button?.focus({preventScroll:true});
      return !!button&&dialog.ownerDocument.activeElement===button;
    };
    requestAnimationFrame(()=>{
      if(focus()||!dialog)return;
      const fallback=dialog.querySelector<HTMLElement>('[aria-label="预设来源"], .layout-preset-targets button[aria-pressed="true"]')
        ??dialog.querySelector<HTMLElement>('button,select');
      fallback?.focus({preventScroll:true});
      const doc=dialog.ownerDocument;
      // Rebuilding the preview can temporarily remove the diagnostic action.
      const observer=new MutationObserver(()=>{
        const active=doc.activeElement;
        if(!dialog.open||active!==fallback&&active!==doc.body||focus())stop();
      });
      const timeout=window.setTimeout(()=>stop(),3000);
      const stop=()=>{observer.disconnect();window.clearTimeout(timeout);};
      observer.observe(dialog,{subtree:true,childList:true});
    });
  };
  const closeRelatedPreset=()=>{
    if(!relatedPreset)return;
    setRelatedPreset(undefined);
    restoreIssueEntry(relatedPreset);
  };
  const selectRelatedPreset=(id:string)=>{
    setRelatedPreset(current=>current?.stack.includes(id)?{...current,activeId:id}:current);
  };
  const finishPresetIssue=(applied:boolean)=>{
    if(!presetIssue)return false;
    setPresetIssue(undefined);
    if(!applied){
      restoreIssueEntry(presetIssue);
      return true;
    }
    // The comparison is based on the old layout snapshot. Reopening compares
    // the same preset with the newly adopted layout.
    if(presetIssue.origin==='single')closeLibrary(true);
    else closeLayoutBatch(true);
    return true;
  };
  const issueNavigation=(origin:'single'|'batch'):LayoutIssueNavigation=>({
    canOpen:location=>{
      if(location.kind==='component')return page.components.some(row=>row.id===location.id);
      const container=page.containers?.find(row=>row.id===location.id);
      if(location.kind==='container')return containerEditingAllowed&&!!container;
      const target=container??page.components.find(row=>row.id===location.id);
      return target?.viewportRules?.some(rule=>rule.id===location.ruleId)??false;
    },
    onOpen:(location,trigger)=>{
      const entry={origin,location,trigger,dialog:trigger.closest('dialog')};
      if(location.kind==='component'){
        const stack=location.stack?.includes(location.id)?location.stack:[location.id];
        setRelatedPreset({...entry,activeId:location.id,stack});
        return;
      }
      setPresetIssue(entry);
      if(location.kind==='viewport')openViewportRules('rules',trigger);
      else openContainer(location.id,trigger);
    },
  });
  const [nativeBatchOpen,setNativeBatchOpen]=useState(false),nativeBatchEntry=useRef<HTMLButtonElement>(null),nativeBatchReturn=useRef<HTMLElement|null>(null),[nativeBatchIds,setNativeBatchIds]=useState<readonly string[]|undefined>(),[nativeBatchFocus,setNativeBatchFocus]=useState<string|undefined>(),[nativePresetId,setNativePresetId]=useState<string>();
  const [nativePresetSelection,setNativePresetSelection]=useState(false);
  const [nativeBatchStart,setNativeBatchStart]=useState<{source?:NativeObjectPresetSource;pick?:boolean}>();
  const nativePresetOrigin=useRef<string|undefined>(undefined);
  const nativeGroupTakeRanges=useRef(new Map<string,NativeGroupTakeRange>());
  const [nativePresetImportOpen,setNativePresetImportOpen]=useState(false);
  const [nativeLibraryEntry,setNativeLibraryEntry]=useState<NativePresetEntry>();
  const [nativeLibrarySeed,setNativeLibrarySeed]=useState<NativePresetComparisonSeed>();
  const nativeLibraryRecent=useRef(new Map<string,NativeObjectPresetSource>());
  const [nativeLibraryTakeOpen,setNativeLibraryTakeOpen]=useState(false),nativeLibraryTakeEntry=useRef<HTMLButtonElement>(null);
  const [nativeLibraryContinuationSource,setNativeLibraryContinuationSource]=useState<NativeObjectPresetSource>();
  const [nativePresetContinuation,setNativePresetContinuation]=useState<NativePresetContinuation>();
  const [nativeGroupOpen,setNativeGroupOpen]=useState(false),[nativeGroupPreferred,setNativeGroupPreferred]=useState<string|undefined>(),[nativeGroupTransfer,setNativeGroupTransfer]=useState(false),[nativeGroupIds,setNativeGroupIds]=useState<readonly string[]>([]),nativeGroupReturn=useRef<HTMLElement|null>(null),nativeGroupEntry=useRef<HTMLButtonElement>(null);
  const [nativeGroupStart,setNativeGroupStart]=useState<{viewport:WebLayoutViewportSize|undefined;excludeSuggestedIds?:readonly string[]|undefined}>();
  const closeNativeGroup=()=>{setNativeGroupOpen(false);requestAnimationFrame(()=>{const button=nativeGroupReturn.current?.isConnected?nativeGroupReturn.current:nativeGroupEntry.current;button?.focus({preventScroll:true});});};
  const closeNativeBatch=(applied=false)=>{
    const target=nativePresetId,trigger=nativeBatchReturn.current,continued=target!==nativePresetOrigin.current;
    setNativeBatchOpen(false);
    setNativeLibraryTakeOpen(false);
    setNativeLibraryEntry(undefined);
    setNativeLibrarySeed(undefined);
    setNativePresetId(undefined);
    setNativeBatchStart(undefined);
    requestAnimationFrame(()=>{
      const layer=target?nativeBatchEntry.current?.closest('.layout-workspace')?.querySelector<HTMLButtonElement>(`[data-native-layer-preset="${CSS.escape(target)}"]`):null;
      if(target&&(applied||continued)){
        layer?.focus({preventScroll:true});
        if(layer&&layer.ownerDocument.activeElement===layer)return;
      }
      (trigger?.isConnected?trigger:nativeBatchEntry.current)?.focus({preventScroll:true});
    });
  };
  const editingLayoutDialog = !!(nativeBatchOpen||nativeGroupOpen||nativeGroupTransfer||layoutBatchOpen||componentGroupOpen||groupBundleTransfer||arrangementOpen||containerOpen||viewportRulesOpen||deviceTransfer);
  useEffect(()=>{if(editingLayoutDialog)onTransferBlockingChange?.(true);return()=>{if(editingLayoutDialog)onTransferBlockingChange?.(false);};},[editingLayoutDialog,onTransferBlockingChange]);
  const nativeRegion=!!screens&&!!onScreensChange&&!customPage&&webLayoutIsPanel(surface);
  const nativeId=nativeRegion&&selection.startsWith('native_object:')?selection.slice(14):undefined;
  const objectRows:readonly WebNativeObjectDescriptor[]=[...nativeObjects,...Object.entries(screens?.objects?.[surface as WebNativeRegionSurface]??{}).filter(([id])=>!nativeObjects.some(r=>r.id===id)).map(([id,row])=>({id,part:row.part,label:row.label}))];
  const nativeObject=nativeId?objectRows.find(r=>r.id===nativeId):undefined;
  const nativePresetTarget=objectRows.find(row=>row.id===nativePresetId);
  const groupRangeKey=(row:WebNativeObjectDescriptor)=>JSON.stringify([surface,row.part,Object.keys(row.contentSources??{}).sort()]);
  const nativeGroupRangeKey=nativePresetTarget?groupRangeKey(nativePresetTarget):"";
  const libraryTakeTargets=nativePresetTarget?nativeObjects.filter(row=>groupRangeKey(row)===nativeGroupRangeKey):[];
  const currentLibraryTarget=libraryTakeTargets.findIndex(row=>row.id===nativePresetId);
  const nextLibraryTarget=currentLibraryTarget>=0?libraryTakeTargets[currentLibraryTarget+1]:undefined;
  const canCompareNativePresets=(row:WebNativeObjectDescriptor)=>previewContext!==null&&canCompareNativeObjectPresets(screens,row);
  const libraryTakeAvailable=!!nativePresetTarget&&screens?.objectGroups?.some(group=>nativeGroupMemberSources(group,nativePresetTarget).length);
  const nativePart=nativeObject?.part??(nativeRegion?layoutObjectPart(selection):undefined);
  const nativeTasks=OBJECT_EDITING_TASKS.filter(row=>['content','layout','style','reuse'].includes(row.id)&&(row.id!=='content'||webNativeContentEditable(nativePart??''))).map(row=>row.id==='content'?{...row,description:'编辑文字、变量与图标，原生按钮动作保持。'}:row);
  const activeTask = nativePart?(nativeTasks.some(row=>row.id===task)?task:webNativeContentEditable(nativePart)?'content':'layout'):selected||nativeRegion&&task==='style' ? task : "layout", state = visualState ?? localState;
  useEffect(() => { setLocalState("normal"); setGroupPurpose(undefined); }, [selection]);
  useEffect(() => { if (requestedTemplateId) setLibraryMode("browse"); }, [requestedTemplateId]);
  useEffect(() => { if (requestedStyleState) setTask("style"); else if (requestedContent) setTask("content"); }, [requestedStyleState, requestedContent, selection]);
  useEffect(() => { if (requestedInteraction?.surface === surface && requestedInteraction.componentId === selection) setTask(requestedInteraction.purpose ? "conditions" : "content"); }, [requestedInteraction, surface, selection]);
  const setState = (next: WebLayoutVisualState) => { setLocalState(next); onVisualStateChange?.(next); };
  const selectObject=(id:string)=>{setSelection(id);onBatchSelection?.(undefined);setState('normal');onNativeContentScope?.('base');onPreviewNativeStyle?.(undefined,'');onPreviewMotion?.(undefined);onPreviewExit?.(false);onPreviewEmphasis?.('normal');onCanvasEditingChange?.(false);};
  const openPreset = (id: string, trigger: HTMLButtonElement) => {
    if (!page.components.some(row => row.id === id)) return;
    libraryReturn.current = trigger;
    presetOrigin.current = id;
    relatedDrafts.current.clear();
    setPresetContinuation(undefined);
    setPresetTarget(id);
    setSelection(id);
    setLibraryMode("take");
  };
  const openNativePreset=(id:string,trigger:HTMLButtonElement,entry?:NativePresetEntry)=>{
    const target=objectRows.find(row=>row.id===id);
    if(!nativeRegion||!page.enabled||!target||entry?.mode==='compare'&&!canCompareNativePresets(target))return;
    nativeBatchReturn.current=trigger;
    nativePresetOrigin.current=id;
    setNativePresetSelection(false);
    setNativeLibraryEntry(entry);
    setNativeLibrarySeed(undefined);
    setNativeLibraryTakeOpen(!!entry);
    setNativeLibraryContinuationSource(undefined);
    setNativePresetContinuation(undefined);
    setNativePresetId(id);
    setNativeBatchFocus(id);
    setNativeBatchIds([id]);
    setSelection('native_object:'+id);
    setNativeBatchOpen(true);
  };
  const canTakeObjectPreset = (id:string) => {
    if (batch) return (batchSelection?.length ?? 0) > 1;
    if (page.components.some(row => row.id === id)) return page.enabled;
    if (id === 'primary' || id === 'secondary') return !customPage && !!objectWorkbench?.onRegionPreset;
    return page.enabled && nativeRegion && id.startsWith('native_object:') && objectRows.some(row => row.id === id.slice(14));
  };
  const takeObjectPreset = (id:string, trigger:HTMLButtonElement) => {
    if (!canTakeObjectPreset(id)) return;
    if (batch) openLayoutBatch(trigger,true);
    else if (id === 'primary' || id === 'secondary') objectWorkbench?.onRegionPreset?.(id,trigger);
    else if (id.startsWith('native_object:')) openNativePreset(id.slice(14),trigger);
    else openPreset(id,trigger);
  };
  useEffect(() => {
    if (!presetRequest) return;
    if (presetRequest.surface === surface && presetRequest.customPageId === customPageId) {
      if (presetRequest.target.startsWith('native_batch:')) {
        const id=presetRequest.target.slice(13);
        if(page.enabled&&objectRows.some(row=>row.id===id)){
          openNativeBatch(nativeNavigationSelection(objectRows,id,'family'),id,true,presetRequest.trigger);
        }
      }else if(presetRequest.target.startsWith('native_multi:')){
        const id=presetRequest.target.slice('native_multi:'.length);
        if(page.enabled&&objectRows.some(row=>row.id===id))openNativeBatch([id],id,true,presetRequest.trigger,{pick:true});
      }else if(presetRequest.target.startsWith('native_compare:'))openNativePreset(presetRequest.target.slice('native_compare:'.length),presetRequest.trigger,{mode:'compare'});
      else if (presetRequest.target.startsWith('native_object:')) openNativePreset(presetRequest.target.slice(14),presetRequest.trigger);
      else if(presetRequest.target==='batch_presets'){
        if((batchSelection?.length??0)>1)openLayoutBatch(presetRequest.trigger,true);
      }else openPreset(presetRequest.target,presetRequest.trigger);
    }
    onPresetRequestHandled?.();
  }, [presetRequest]);
  const openNativeBatch=(ids:readonly string[],focus:string,preset=false,trigger?:HTMLElement,start?:{source?:NativeObjectPresetSource;pick?:boolean})=>{setNativeBatchStart(start);setNativePresetSelection(preset);nativeBatchReturn.current=trigger??(document.activeElement instanceof HTMLElement?document.activeElement:null);setNativeBatchIds(ids);setNativeBatchFocus(focus||undefined);onPreviewNativeStyle?.(undefined,'');onNativeContentScope?.('base');onCanvasEditingChange?.(false);setNativeBatchOpen(true);};
  const openNativeGroup=(ids:readonly string[])=>{setNativeGroupStart(undefined);nativeGroupReturn.current=document.activeElement instanceof HTMLElement?document.activeElement:null;setNativeGroupIds(ids);onPreviewNativeStyle?.(undefined,'');onNativeContentScope?.('base');onCanvasEditingChange?.(false);setNativeGroupOpen(true);};
  const setPage = (patch: Partial<Pick<WebPageLayout, "enabled" | "inset" | "desktop" | "mobile" | "components" | "containers">>) => onChange({ ...value, [surface]: pruneWebLayoutContainers({ ...page, ...patch }) });
  const applyPage = (next: WebPageLayout,presets?:readonly WebLayoutContainerPreset[],reportAdoption=false) => {
    const layout={ ...value, [surface]: pruneWebLayoutContainers(next) };
    if(reportAdoption)onChange(layout,presets,true);
    else if(presets)onChange(layout,presets);
    else onChange(layout);
  };
  const selectedOwner=selected?webLayoutContainerOwner(page,selected.id,true,device):undefined;
  const batchOwner=batchSelection?.map(id=>webLayoutContainerOwner(page,id,true,device)).find(Boolean);
  const adoptLayout=(next:WebPageLayout,ids:readonly string[],nextTask:ObjectEditingTaskId,keepBatch:boolean,presets?:readonly WebLayoutContainerPreset[])=>{
    const focus=ids.includes(selection)?selection:ids[0];
    const fallback=next.components.some(row=>row.id===selection)||selection==='secondary'?selection:'primary';
    applyPage(next,presets);
    selectObject(focus??fallback);
    if(keepBatch)onBatchSelection?.(ids);
    setTask(nextTask);
  };
  const adoptGroup=(next:WebPageLayout,ids:readonly string[],keepBatch=false)=>{
    adoptLayout(next,ids,'content',keepBatch);
    closeComponentGroup(!keepBatch&&ids.length>0);
    setTemplateNotice(keepBatch?'已采用组合并选中本次成员。':'已采用组合，可直接编辑当前组件或整步撤销。');
  };
  const adoptContainer=(next:WebPageLayout,ids:readonly string[],keepBatch=false,presets?:readonly WebLayoutContainerPreset[])=>{
    if(presets&&!ids.length)applyPage(next,presets);
    else adoptLayout(next,ids,'layout',keepBatch,presets);
    closeContainer(!containerPreset&&!keepBatch&&ids.length>0,true);
    setTemplateNotice(presets?'已采用容器预设草稿，可整步撤销。':keepBatch?'已采用容器规则并选中本次成员。':'已采用容器规则，可整步撤销。');
  };
  const changeComponent = (patch: Parameters<typeof updateLayoutComponent>[2]) => applyPage(updateLayoutComponent(page, target, patch));
  const changeBox = (patch: Partial<Pick<WebLayoutBox, "anchor" | "x" | "y" | "width" | "height">>) => {
    if (selected?.locked) return;
    if (selected) changeComponent({ [device === "mobile" ? "mobile" : "desktop"]: { ...box, ...patch } });
    else setPage({ [device === "mobile" ? "mobile" : "desktop"]: { ...pair, [target]: { ...box, ...patch } } });
  };
  const returnLabel = webLayoutIsAdditional(surface) ? surface === "additional" ? "返回游戏" : "返回附加内容总览" : surface === "ending" ? "回到标题" : "返回原页面";
  const add = (kind: WebLayoutComponent["kind"]) => {
    const id = nextWebLayoutComponentId(page.components);
    if (!id || page.components.length >= WEB_LAYOUT_COMPONENT_LIMIT) return;
    const component: WebLayoutComponent = { id, kind, text: kind === "text" ? "写给玩家的一句话" : kind === "image" ? "装饰图片" : webLayoutIsPanel(surface) ? returnLabel : "打开玩家设置", assetId: "", action: webLayoutIsPanel(surface) ? "resume" : "preferences", fit: "contain", desktop: { anchor: "middle-left", x: 0, y: 0, width: 24, height: 16 }, mobile: null };
    if (kind !== "button") Object.assign(component, { layer: "foreground" });
    if (kind === "text" && customPage) {
      const authoredPage = readWebPlayerAppearance(appearanceProject)?.skin?.layout?.pages?.find(row => row.id === customPageId);
      const color = Number.parseInt((authoredPage?.background ?? "#f4f2fa").slice(1), 16);
      const channels = [color >> 16, (color >> 8) & 255, color & 255].map(channel => {
        const normalized = channel / 255;
        return normalized <= .04045 ? normalized / 12.92 : ((normalized + .055) / 1.055) ** 2.4;
      });
      const lightBackground = .2126 * channels[0]! + .7152 * channels[1]! + .0722 * channels[2]! > .18;
      Object.assign(component, { appearance: { normal: {
        color: lightBackground ? "#141a2a" : "#f9f8ff",
        ...(authoredPage?.backgroundAssetId ? { background: authoredPage.background, padding: 8, radius: 8 } : {}),
      } } });
    }
    if (kind === "meter") { const variable = project.variables.variables.find(row => row.type === "number"); Object.assign(component, { name: "数值进度条", text: "数值暂不可用", layer: "foreground", meter: defaultWebLayoutMeter(String(variable?.id ?? "")), desktop: { anchor: "top-left", x: 0, y: 32, width: 36, height: 12 } }); }
    setPage({ components: [...page.components, component] }); selectObject(id); setTask("content");
  };
  const index = page.components.findIndex(row => row.id === target);
  const presetObject = page.components.find(row => row.id === presetTarget);
  const relatedObjects=(relatedPreset?.stack??[]).flatMap(id=>page.components.filter(row=>row.id===id));
  const relatedIndex=relatedObjects.findIndex(row=>row.id===relatedPreset?.activeId);
  const relatedObject=relatedObjects[relatedIndex],nextRelated=relatedObjects[relatedIndex+1];
  const receiveComponent = (plan: ComponentImportPlan) => {
    if (plan.placedId) {
      setSelection(plan.placedId);
      setTask("content");
      setState("normal");
    } else setReceivedTemplateId(plan.templateId);
  };
  const applyTemplateDraft = (next: WebPageLayout) => {
    applyPage(next,undefined,true);
    onBatchSelection?.(undefined);
    setTask("style");
    setState("normal");
    setTemplateNotice("");
  };
  const adoptTemplatePage = (next: WebPageLayout, ids: readonly string[]) => {
    applyTemplateDraft(next);
    if (ids[0]) setSelection(ids[0]);
    closeLibrary(true);
  };
  return <details className="skin-layout-settings layout-workspace" data-embedded={embedded || undefined} open={embedded || componentGroupOpen || page.enabled || !!libraryMode || interactionOpen || !!requestedTemplateId}><summary hidden={embedded}>{label}自由组件与响应式布局</summary>
    {!customPage&&<label className="skin-layout-check"><input ref={enableLayout} type="checkbox" aria-label={`启用${label}自由布局`} checked={page.enabled} onChange={event => setPage({ enabled: event.target.checked })} />启用{label}自由布局</label>}
    {!isolatedGroup&&<LayoutObjectNavigator page={page} surface={surface} objects={objectRows} liveIds={new Set(nativeObjects.map(row=>row.id))} native={nativeRegion} custom={customPage} selection={selection} onSelect={selectObject} onNativeBatch={nativeRegion?openNativeBatch:undefined} onNativePreset={nativeRegion?openNativePreset:undefined} onNativeCompare={nativeObject&&canCompareNativePresets(nativeObject)?(id,trigger)=>openNativePreset(id,trigger,{mode:'compare'}):undefined} onTitleRegionPreset={onTitleRegionPreset} onNativeGroup={nativeRegion?openNativeGroup:undefined} onComponentBatch={batch?undefined:onBatchSelection} onOpenContainer={containerEditingAllowed?openContainer:undefined} batchDisabled={!page.enabled} workbench={objectWorkbench?{request:objectRequest,onHandled:onObjectRequestHandled,focusProperties:focusObjectProperties,canTakePreset:canTakeObjectPreset,takePreset:takeObjectPreset}:undefined}/>}
    {nativeRegion&&<div className='native-batch-entry'><button ref={nativeBatchEntry} type='button' disabled={!page.enabled||!objectRows.length} onClick={()=>openNativeBatch(nativeObject?[nativeObject.id]:[],nativeObject?.id??'')}>批量编辑原生对象</button><button type='button' disabled={!page.enabled||!objectRows.length} onClick={()=>openNativeBatch(nativeObject?[nativeObject.id]:[],nativeObject?.id??'',true)}>批量取用原生预设</button><button ref={nativeGroupEntry} type='button' disabled={!page.enabled} onClick={()=>openNativeGroup(nativeObject?nativeNavigationSelection(objectRows,nativeObject.id,'family'):[])}>内部组合库 · {screens?.objectGroups?.length??0}</button><small>{page.enabled?'从当前对象开始，或用上方同组／整组入口一次选好范围。':'启用本页自由布局后，可从真实页面选择对象并批量编辑。'}</small></div>}
    {!nativePart&&<p>先选对象，再编辑内容、位置、外观或动效；桌面和手机使用同一套操作。</p>}{onCanvasEditingChange&&!nativePart&&<button type='button' aria-pressed={canvasEditing} onClick={()=>{if(!page.enabled)setPage({enabled:true});setTask('layout');onCanvasEditingChange(!canvasEditing);}}>{canvasEditing?'结束画面布局编辑':'在画面中移动与缩放'}</button>}
    <div className="layout-library-entry" hidden={!!nativePart||isolatedGroup}><button ref={libraryEntry} type="button" onClick={event => { libraryReturn.current = event.currentTarget; setLibraryMode("browse"); }}><StudioIcon name="assets" />组件库 · 内置与我的工程</button><button type="button" disabled={!selected || batch} onClick={event => { libraryReturn.current = event.currentTarget; setLibraryMode("save"); }}>将所选组件存为模板</button>{onInteractionPresetsChange && <button ref={interactionEntry} type="button" onClick={() => setInteractionOpen(true)}><StudioIcon name="settings" />条件与动作库</button>}</div>
    {onComponentGroupsChange&&<div className='layout-library-entry'><button ref={componentGroupEntry} type='button' onClick={()=>setComponentGroupOpen(true)}><StudioIcon name='folder'/>自由组件组合库 · {componentGroups.length}</button></div>}
    {!isolatedGroup&&onComponentGroupsChange&&<LayoutGroupBundleTools initialViewport={previewViewport}
     initialIds={batchSelection??(selected?[selected.id]:[])} project={project} groups={componentGroups}
     reader={reader} surface={surface} customPageId={customPageId} boundActionIds={boundActionIds}
     blocked={importBlocked} onCommit={onImportComponent} onBlockingChange={setGroupBundleTransfer}
     onImported={plan=>{if(plan.placedIds[0]){selectObject(plan.placedIds[0]);setTask('content');}}}/>}
    {nativeRegion&&<NativeGroupBundleTools project={project} groups={screens?.objectGroups??[]} reader={reader} objects={objectRows} surface={surface as WebNativeRegionSurface} initialIds={nativeObject?nativeNavigationSelection(objectRows,nativeObject.id,'family'):[]} device={device} blocked={importBlocked} onCommit={onImportComponent} onBlockingChange={setNativeGroupTransfer} onImported={plan=>setNativeGroupPreferred(plan.group.id)}/>}
    <div hidden={!!nativePart||isolatedGroup}><ComponentBundleTools initialViewport={previewViewport} project={project} component={batch ? undefined : selected} surface={surface} customPageId={customPageId} boundActionIds={boundActionIds} reader={reader} importBlocked={importBlocked} onCommit={onImportComponent} onBlockingChange={onTransferBlockingChange ?? ignoreTransferBlocking} exportRequest={exportRequest} onImported={receiveComponent} /></div>
    {interactionOpen && onInteractionPresetsChange && <LayoutInteractionPresetDialog project={appearanceProject} previewProject={previewContext === undefined ? project : previewContext} reader={reader} target={batch ? undefined : selected} surface={surface} library={interactionPresets} initialKind={activeTask === "content" ? "actions" : "condition"} onLibraryChange={onInteractionPresetsChange} onApply={(component, purpose) => { changeComponent({ conditions: component.conditions, interaction: component.interaction }); setTask(purpose ? "conditions" : "content"); setGroupPurpose(purpose); setState("normal"); setTemplateNotice("已套用这次条件／动作内容，可撤销；库中原组与其他组件保留。"); }} onLocate={onInteractionLocate} onClose={closeInteractions} />}
    {templateNotice && <p role="status" className="layout-library-notice">{templateNotice}</p>}
    {libraryMode === "take" && presetObject && <LayoutPresetTakeDialog key={presetObject.id} target={presetObject} issueNavigation={issueNavigation('single')}
      templates={templates} page={page} surface={surface} customPageId={customPageId} project={appearanceProject}
      previewBlocked={previewContext === null} previewSurface={presetPreviewSurface} initialViewport={previewViewport} boundActionIds={boundActionIds} reader={reader}
      importTools={onImportComponent && <ComponentBundleTools fromPreset initialViewport={previewViewport}
        project={project} component={presetObject} surface={surface} customPageId={customPageId} boundActionIds={boundActionIds}
        reader={reader} importBlocked={importBlocked} onCommit={onImportComponent}
        onBlockingChange={onTransferBlockingChange ?? ignoreTransferBlocking}
        onImported={plan=>{
          receiveComponent(plan);
          closeLibrary();
          setTemplateNotice(plan.placedId ? `已取用「${plan.templateName}」的所选类别，请保存工程。` : `「${plan.templateName}」已存入组件库，可再次选中对象取用。`);
        }}/>}
      recent={(presetHistory?.recent ?? recentPresets)[presetObject.kind]} onAdopted={entry=>{
        if (presetHistory) presetHistory.remember(presetObject.kind, entry);
        else setRecentPresets(previous=>({...previous,[presetObject.kind]:entry}));
      }}
      continuation={presetContinuation} onMove={(id,selection,applied)=>{
        if (applied) applyTemplateDraft(applied);
        setPresetContinuation(selection);
        setPresetTarget(id);
        setSelection(id);
      }} onTemplatesChange={onTemplatesChange} onApply={adoptTemplatePage} onClose={closeLibrary}/>}
    {(libraryMode === "browse" || libraryMode === "save") && <LayoutTemplateDialog initialViewport={previewViewport} page={page} customPageId={customPageId} boundActionIds={boundActionIds} onAdoptPage={adoptTemplatePage} motionPresets={motionPresets} onMotionPresetsChange={onMotionPresetsChange} library={templates} source={batch ? undefined : selected} surface={surface} project={appearanceProject} previewProject={previewContext === undefined ? project : previewContext} reader={reader} initialSave={libraryMode === "save"} initialId={receivedTemplateId ?? requestedTemplateId} initialState={requestedStyleState} initialEdit={!!requestedTemplateId} full={page.components.length >= WEB_LAYOUT_COMPONENT_LIMIT} onChange={onTemplatesChange} onClose={closeLibrary} onExport={template => { closeLibrary(); setExportRequest({ ...template }); }} onInsert={(template, action) => {
      const inserted = insertLayoutTemplate(page, surface, template, action); applyPage(inserted.page); setSelection(inserted.selection); setTask("content"); setState("normal"); closeLibrary(); setTemplateNotice(`已插入“${template.name}”。请确认内容与动作；应用外观并保存工程后保留。`);
    }} onReuse={component => { changeComponent({ conditions: component.conditions, interaction: component.interaction }); setTask(component.interaction ? "content" : "conditions"); setState("normal"); closeLibrary(); setTemplateNotice("已应用所选条件与点击变量操作，可撤销；应用外观并保存工程后保留。"); }} onStyle={template => { applyPage(applyLayoutTemplateStyle(page, target, template)); setTask("style"); setState("normal"); closeLibrary(); setTemplateNotice(`已套用“${template.name}”的样式，文字、图片、动作和位置保持。可撤销。`); }} onMotion={template => { applyPage(applyLayoutTemplateMotion(page, target, template)); setTask("motion"); setState("normal"); closeLibrary(); setTemplateNotice(`已套用“${template.name}”的动效，内容、样式、动作和位置保持。可撤销。`); }} />}
    <fieldset disabled={!page.enabled} className="layout-workspace-controls"><legend>编辑{label}{customPage?"":"页面"}</legend>
      <div className='layout-batch-entry'><button ref={viewportRulesEntry} type='button' disabled={!page.components.length&&!page.containers?.length} onClick={event=>openViewportRules("rules",event.currentTarget)}>按画幅覆盖</button>{containerEditingAllowed&&<button ref={containerEntry} type='button' onClick={event=>openContainer(undefined,event.currentTarget)}>容器与自动布局 · {page.containers?.length??0}</button>}<button ref={layoutBatchEntry} type='button' disabled={!page.components.length} onClick={event=>openLayoutBatch(event.currentTarget)}><StudioIcon name='appearance'/>共同编辑组件</button><button ref={arrangementEntry} type='button' disabled={!page.components.length} onClick={()=>setArrangementOpen(true)}>共同排版与间距</button><p>多选对象、指定字段，先比较再采用；支持状态、双端位置与模板外观取用。</p>{batchOwner&&<p>选区含容器自动排版成员，自由移动会跳过。{containerEditingAllowed&&<button type='button' onClick={event=>openContainer(batchOwner.id,event.currentTarget)}>编辑选区所属容器</button>}</p>}</div>
      {!isolatedGroup&&<details className='layout-page-directory' open={!nativePart||batch||undefined}><summary>页面图层与添加组件</summary><div className="layout-add-actions" hidden={isolatedGroup}>{([["meter", "添加进度条组件", "meter"], ["text", "添加文字组件", "write"], ["image", "添加图片组件", "assets"], ["button", "添加功能按钮", "plus"]] as const).map(([kind, name, icon]) => <button type="button" key={kind} disabled={page.components.length >= WEB_LAYOUT_COMPONENT_LIMIT} onClick={() => add(kind)}><StudioIcon name={icon} />{name}</button>)}</div>
      <LayoutLayerList onTakeButtonStyles={onTakeButtonStyles} onTakePreset={openPreset} onTitleRegionPreset={onTitleRegionPreset} onTakeBatchPreset={trigger=>openLayoutBatch(trigger,true)} onOpenContainer={containerEditingAllowed?openContainer:undefined} onTakeContainerBatch={containerEditingAllowed?(ids,trigger)=>openContainer(ids[0],trigger,true,ids):undefined} customPage={customPage} page={page} surface={surface} selection={nativePart?selection:target} onSelect={selectObject} onChange={applyPage} batchSelection={batchSelection} onBatchSelection={onBatchSelection} /></details>}
      {objectWorkbench&&<h4 ref={propertyAnchor} className="layout-object-property-anchor" tabIndex={-1}>对象属性</h4>}
      <label className="layout-device-choice">调整设备<select aria-label="布局调整设备" value={device} onChange={event => setDevice(event.target.value as LayoutDevice)}><option value="desktop">桌面</option><option value="mobile">手机与窄屏</option></select></label>
      {!batch&&!nativePart&&<div className='layout-device-tools' aria-label='当前对象的设备布局'>
        <strong>{device==='mobile'?'手机':'桌面'} · {selected?componentLabel(selected):names[target as 'primary'|'secondary']}</strong>
        <small>{selected?(device==='mobile'&&selected.mobile===null?'位置跟随桌面':'当前端独立位置'):(device==='mobile'&&page.mobile===null?'原生区域使用手机安全布局':'当前端独立区域')}</small>
        <button type='button' data-device-transfer-entry aria-haspopup={selected?'dialog':undefined} disabled={!!selected?.locked} onClick={event=>{
          if(selected)openDeviceTransfer(event.currentTarget,[selected.id]);
          else { applyPage(copyLayoutTargetToDevice(page,surface,target,device)); setTemplateNotice('已复制当前对象的位置与尺寸到'+(device==='mobile'?'桌面':'手机')+'，可一次撤销。'); }
        }}>将当前对象布局复制到{device==='mobile'?'桌面':'手机'}</button>
        {device==='mobile'&&<button type='button' aria-haspopup={selected?'dialog':undefined} disabled={!!selected?.locked||(selected?selected.mobile===null:page.mobile===null)} onClick={event=>{
          if(selected)openDeviceTransfer(event.currentTarget,[selected.id],'inherit');
          else { applyPage(inheritMobileLayoutTarget(page,target)); setTemplateNotice('两组原生区域已恢复手机安全布局，附加组件保留。'); }
        }}>{selected?'手机组件恢复跟随桌面':'手机两组区域恢复自动布局'}</button>}
        {!customPage&&<button type='button' disabled={!!selected?.locked||!layoutArea} onClick={()=>{if(layoutArea){const next=repairLayoutTarget(page,surface,device,target,layoutArea);if(next)applyPage(next);}}}>为当前对象寻找可用位置</button>}
      </div>}
      {batch ? <LayoutMultiSelectionSettings onArrange={()=>setArrangementOpen(true)} onTransfer={(trigger,mode)=>openDeviceTransfer(trigger,batchSelection!,mode)} page={page} surface={surface} device={device} ids={batchSelection!} onSelection={onBatchSelection!} area={layoutArea} project={appearanceProject} onChange={applyPage} /> : <>
      {!selected&&!nativePart&&<div className="layout-selected-heading"><strong>{customPage?'选择或添加一个组件':names[target as 'primary'|'secondary']}</strong><small>系统内容区</small></div>}
      {selected && <><label>组件名称<input aria-label="组件名称" value={selected.name ?? ""} maxLength={60} placeholder="留空时使用组件文字" onChange={event => changeComponent({ name: event.target.value || undefined })} /></label>
        <div className="layout-component-actions" hidden={isolatedGroup}><button type="button" disabled={page.components.length >= WEB_LAYOUT_COMPONENT_LIMIT} onClick={() => { const copy = copyLayoutComponent(page, target); if (copy) { applyPage(copy.page); setSelection(copy.selection); setState("normal"); } }}>复制所选组件</button><button type="button" disabled={!!selected.locked || index === 0} onClick={() => applyPage(reorderLayoutComponent(page, target, -1))}>前移组件顺序</button><button type="button" disabled={!!selected.locked || index === page.components.length - 1} onClick={() => applyPage(reorderLayoutComponent(page, target, 1))}>后移组件顺序</button><button type="button" disabled={!!selected.locked} onClick={() => { setPage({ components: page.components.filter(row => row.id !== target) }); setSelection("primary"); }}>删除所选组件</button></div>
        <ObjectEditingTaskBar tasks={OBJECT_EDITING_TASKS.filter(row=>row.id!=='reuse')} value={activeTask} label='组件属性任务' activeButtonRef={activeComponentTask} objectName={componentLabel(selected)} scope={activeTask==='layout'?(device==='mobile'?'手机位置':'桌面位置'):'外观、内容与动效适用于两端'} onChange={id=>{setTask(id);onPreviewMotion?.(undefined);onPreviewExit?.(false);onPreviewEmphasis?.('normal');if(id!=='layout')onCanvasEditingChange?.(false);setState('normal');}}/>
      </>}
      {nativeRegion&&!selected&&!nativePart&&<nav className='layout-property-nav' aria-label='原生区域编辑任务'><button type='button' aria-pressed={activeTask==='layout'} onClick={()=>setTask('layout')}>位置与尺寸</button><button type='button' aria-pressed={activeTask==='style'} onClick={()=>setTask('style')}>外观与字体</button></nav>}
      {nativeRegion&&!selected&&nativePart&&<ObjectEditingTaskBar tasks={nativeTasks} value={activeTask} label='原生对象属性任务' objectName={nativeObject?.label??WEB_NATIVE_PART_LABELS[nativePart]} scope={device==='mobile'?'手机覆盖 · 未设置字段继续继承':'共用设置 · 手机可独立覆盖'} onChange={id=>{setTask(id);setState('normal');onNativeContentScope?.('base');onPreviewNativeStyle?.(undefined,'');if(id!=='layout')onCanvasEditingChange?.(false);}}/>}
      {nativeRegion&&!selected&&nativeObject&&activeTask==='reuse'&&<NativePresetShelf screens={screens!} target={nativeObject}
       recent={nativeLibraryRecent.current.get(groupRangeKey(nativeObject))} disabled={!page.enabled||previewContext===null}
       onOpen={(entry,trigger)=>openNativePreset(nativeObject.id,trigger,entry)}
       onBatch={(source,trigger)=>openNativeBatch([nativeObject.id],nativeObject.id,true,trigger,{source})}/>}
      {nativeRegion&&!selected&&(nativePart?<NativePagePartSettings task={activeTask as NativeObjectTask} contentScope={nativeContentScope} onContentScope={onNativeContentScope} objects={objectRows} onSelectObject={id=>selectObject('native_object:'+id)} onPreviewStyle={onPreviewNativeStyle} sizeEditing={canvasEditing} onEditSize={nativeObject&&onCanvasEditingChange?()=>{if(!page.enabled)setPage({enabled:true});setState('normal');onCanvasEditingChange(!canvasEditing);}:undefined} object={nativeObject} screens={screens!} surface={surface as WebNativeRegionSurface} part={nativePart} device={device} state={state} onState={setState} project={appearanceProject} onChange={onScreensChange!} onOpenAssets={onOpenAssets}/>:activeTask==='style'?<NativePageRegionSettings screens={screens!} surface={surface as WebNativeRegionSurface} region={target as 'primary'|'secondary'} device={device} project={appearanceProject} onChange={onScreensChange!} onOpenAssets={onOpenAssets}/>:null)}
      <section hidden={!!nativePart||activeTask !== "layout"||customPage&&!selected} className="layout-property-section" aria-label="组件位置与尺寸">
        {selected && selected.kind !== "button" && !customPage && <label>与系统界面的前后关系<select aria-label="组件前后层级" value={selected.layer ?? "background"} onChange={event => changeComponent({ layer: event.target.value as "background" | "foreground" })}><option value="background">背景装饰 · 位于系统面板后</option><option value="foreground">前景内容 · 显示在系统面板上</option></select><small>文字和图片仍不拦截点击；前景组件按图层列表顺序叠放。</small></label>}
        {selected?.locked && <p>位置已锁定。仍可修改内容和外观；先在图层中解锁，再移动、调整尺寸或删除。</p>}
        {device === "mobile" && <label className="skin-layout-check"><input type="checkbox" aria-label="手机独立布局" disabled={!!selected?.locked} checked={selected ? selected.mobile !== null : page.mobile !== null} onChange={event => selected ? changeComponent({ mobile: event.target.checked ? { ...selected.desktop } : null }) : setPage({ mobile: event.target.checked ? defaultWebLayoutPair(surface, true) : null })} />为手机单独调整</label>}
        <small>{device === "mobile" ? selected ? "未单独调整时继承桌面位置；首次调整会建立手机覆盖。" : "未单独调整时，手机使用正文和入口优先的安全布局。" : "位置以实际页面为边界，百分比尺寸会适配不同画幅。"}</small>
        {selectedOwner?<p role='note'>由“{selectedOwner.name}”自动排版。可在容器中调整成员尺寸、顺序和内边距。{containerEditingAllowed&&<button type='button' onClick={event=>openContainer(selectedOwner.id,event.currentTarget)}>编辑所属容器</button>}</p>:<LayoutBoxFields box={box} contentWidth={!!selected&&webLayoutWidthMode(webLayoutSizingRules(selected,device==='mobile'))!=='box'} contentHeight={!!selected&&webLayoutSizingRules(selected,device==='mobile').heightMode==='content'} locked={!!selected?.locked} onChange={changeBox}/>}
        {selected&&<LayoutComponentSizingFields component={selected} device={device} onChange={sizing=>changeComponent({sizing})}/>}
        {batchSelection?.some(id=>webLayoutContainerOwner(page,id,true,device))&&<p>多选中的容器成员跳过自由位置编辑，可在容器工作台整体调整。</p>}
      </section>
      {selected && <><section hidden={activeTask !== "content"} className="layout-property-section" aria-label="组件内容与动作">
        <label>{selected.kind === "image" ? selected.imageStates ? "回退图片说明" : "图片说明" : selected.textBinding || selected.kind === "meter" ? "变量不可用时的回退文字" : "组件文字"}<textarea aria-label="组件文字" rows={2} maxLength={selected.kind === "button" ? 48 : 200} value={selected.text} onChange={event => changeComponent({ text: event.target.value })} /></label>
        {selected.kind === "text" && <button type="button" disabled={!!selected.locked}
          onClick={event=>openViewportRules("excerpt",event.currentTarget)}>设置窄屏摘录</button>}
        {selected.kind === "meter" && <LayoutMeterSettings component={selected} project={project} onChange={next => changeComponent({ meter: next.meter })} />}
        {(selected.kind === "text" || selected.kind === "button") && <LayoutTextBindingSettings component={selected} project={project} onChange={next => changeComponent({ textBinding: next.textBinding })} />}
        {selected.kind === "image" && <><ImageSelect project={project} label="组件图片" value={selected.assetId} onChange={assetId => changeComponent({ assetId })} /><label>组件图片适配<select aria-label="组件图片适配" value={selected.fit} onChange={event => changeComponent({ fit: event.target.value as "cover" | "contain" })}><option value="contain">完整显示</option><option value="cover">填满区域</option></select></label></>}
        {selected.kind === "image" && <LayoutImageStateSettings component={selected} project={project} onChange={next => changeComponent({ imageStates: next.imageStates })} />}
        {selected.kind === "button" && boundActionIds.includes(selected.id)&&<p role='note'>这是条目操作槽。实际文字、条件与效果由来源条目的“道具与操作”或“联系人与关系”提供；这里编辑外观、布局和动效，组件文字只作占位。</p>}{selected.kind === "button" && !boundActionIds.includes(selected.id) && <LayoutComponentActionSettings component={selected} project={appearanceProject} surface={surface}
          binding={isolatedGroup ? undefined : { customPageLabel: customPage ? readWebPlayerAppearance(appearanceProject)?.skin?.layout?.pages?.find(row => row.id === customPageId)?.name ?? label : undefined }}
          onLinkPerformance={onRespondToButton&&page.enabled&&!selected.hidden?trigger=>onRespondToButton(selected.id,trigger):undefined} eventOrigin={customPage || surface === "reading" ? (readWebPlayerAppearance(appearanceProject)?.skin?.layout?.pages?.find(row => row.id === customPageId)?.name ?? label) : undefined} onChange={next => changeComponent({ action: next.action, interaction: next.interaction,navigation:next.navigation })} />}
        {surface === "reading" && !isolatedGroup && selected.kind === "button" &&
          <ContextualItemButtonSettings key={selected.id} component={selected} project={project}
            onApply={(itemCommandIds, itemCommandOnly) => changeComponent({ itemCommandIds, itemCommandOnly })} />}
        {surface === "reading" && !isolatedGroup && selected.kind === "button" &&
          <ContextualChoiceButtonSettings key={`choice:${selected.id}`} component={selected} project={project}
            onApply={(choiceBindings, choiceBindingsOnly) => changeComponent({ choiceBindings, choiceBindingsOnly })} />}
        <label>组件显示设备<select aria-label="组件显示设备" value={selected.visibility ?? "all"} onChange={event => changeComponent({ visibility: event.target.value as "all" | "desktop" | "mobile" })}><option value="all">桌面与手机都显示</option><option value="desktop">仅桌面显示</option><option value="mobile">仅手机显示</option></select></label>
        <small>图层中的隐藏对所有设备生效。图片和文字不拦截剧情操作；布局顺序也用于键盘访问。</small>
      </section><section hidden={activeTask !== "style"} className="layout-property-section" aria-label="组件外观与状态">{activeTask === "style" && !libraryMode && <LayoutAppearanceEditor key={selected.id} component={selected} state={state} onState={setState} onChange={next => changeComponent({ appearance: next.appearance, appearanceStates: next.appearanceStates })} project={appearanceProject} onOpenAssets={onOpenAssets} />}</section><section hidden={activeTask !== "conditions"} className="layout-property-section" aria-label="组件状态与条件">{activeTask === "conditions" && <LayoutComponentConditionSettings initialTarget={groupPurpose ?? (requestedInteraction?.componentId === selected.id ? requestedInteraction.purpose : selected.motion?.emphasis?.condition?.target)} component={selected} project={project} onChange={conditions => changeComponent({ conditions })} onEditSelected={() => { setTask("style"); setState("selected"); }} />}</section><section hidden={activeTask !== "motion"} className="layout-property-section" aria-label="组件动效与触发"><LayoutComponentMotionSettings previewContext={{project:previewContext === undefined?project:previewContext,reader,surface}} onEditConditions={() => { setTask("conditions"); setState("normal"); onPreviewMotion?.(undefined); onPreviewEmphasis?.("normal"); }} motionPresets={motionPresets} onMotionPresetsChange={onMotionPresetsChange} component={selected} onPreviewMotion={onPreviewMotion} onPreviewState={setState} onPreviewExit={onPreviewExit} onPreviewEmphasis={onPreviewEmphasis} emphasisPreviewMode={emphasisPreviewMode ?? "normal"} onChange={motion => changeComponent({ motion })} /></section></>}
      {!selected && !customPage && <small>此区域承载播放器原生内容。文字、图片和按钮风格可在本页其他设置中调整；自定义组件可在图层中独立编辑。</small>}
      </>}
      <button type="button" className="layout-safety-trigger" aria-haspopup="dialog" onClick={() => setSafetyOpen(true)}>安全区与布局说明</button>
      {safetyOpen && <LayoutSafetyDialog inset={page.inset} customPage={customPage} surface={surface}
        onApply={inset => { setPage({ inset }); setSafetyOpen(false); }} onClose={() => setSafetyOpen(false)} />}
    </fieldset>
    {!isolatedGroup&&<><button type="button" onClick={() => { onChange({ ...value, [surface]: {...defaultWebPageLayout(surface),...(customPage?{enabled:true}:{})} }); setSelection("primary"); }}>{customPage?"清空页面组件":"恢复本页默认布局"}</button><small>{customPage?"移除当前页面组件，保留页面名称、背景和入口；可撤销。":"关闭本页自由布局并移除自定义组件；可撤销，其他页面保留。"}</small></>}
    {nativeGroupOpen&&nativeRegion&&<NativeObjectGroupDialog screens={screens!} objects={objectRows} surface={surface as WebNativeRegionSurface} initialIds={nativeGroupIds} initialGroupId={nativeGroupPreferred} initialDevice={device} initialViewport={nativeGroupStart?.viewport??previewViewport} excludeSuggestedIds={nativeGroupStart?.excludeSuggestedIds} project={appearanceProject} reader={reader} onChange={onScreensChange!} onClose={closeNativeGroup}/>}
    {componentGroupOpen&&onComponentGroupsChange&&<LayoutComponentGroupDialog initialViewport={previewViewport} page={page} surface={surface} customPageId={customPageId} project={appearanceProject} reader={reader} library={componentGroups} initialIds={batchSelection??(selected?[selected.id]:[])} boundActionIds={boundActionIds} onLibrary={onComponentGroupsChange} onClose={()=>closeComponentGroup()} onApply={adoptGroup} onApplyAndSelect={onBatchSelection?(next,ids)=>adoptGroup(next,ids,true):undefined}/>}
    {viewportRulesOpen&&<LayoutViewportRulesDialog initialPage={page} initialTarget={presetIssue?.location.id??selection} initialDevice={issueDevice} initialViewport={issueViewport??previewViewport}
      initialRuleId={presetIssue?.location.kind==='viewport'?presetIssue.location.ruleId:undefined} fromPresetReview={!!presetIssue} initialExcerpt={viewportRulesOpen==="excerpt"}
      project={appearanceProject} surface={surface} customPageId={customPageId} reader={reader}
      onClose={()=>closeViewportRules()} onApply={next=>{
        applyPage(next);
        closeViewportRules(true);
        setTemplateNotice('已采用画幅规则，可整步撤销。');
      }}/>}
    {containerOpen&&<LayoutContainerDialog page={page} surface={surface} customPageId={customPageId} project={appearanceProject} reader={reader} initialIds={batchSelection??(selected?[selected.id]:[])} initialDevice={issueDevice} initialContainerId={containerTarget} initialContainerIds={containerBatchIds} initialPreset={containerPreset} initialViewport={issueViewport??previewViewport} fromPresetReview={!!presetIssue} initialLibrary={containerPresets} onPresetTargetChange={id=>{containerFocusTarget.current=id;}} onClose={()=>closeContainer()} onApply={(next,ids,presets)=>adoptContainer(next,ids,false,presets)} onApplyAndSelect={onBatchSelection?(next,ids,presets)=>adoptContainer(next,ids,true,presets):undefined}/>}
    {arrangementOpen&&<LayoutArrangementDialog page={page} surface={surface} customPageId={customPageId} project={appearanceProject} reader={reader} initialIds={batchSelection??(selected?[selected.id]:[])} initialDevice={device} onClose={closeArrangement} onApply={(next,ids)=>{applyPage(next);if(ids[0])setSelection(ids[0]);onBatchSelection?.(ids);closeArrangement();setTemplateNotice('已采用共同排版，可一次撤销；当前选区可继续保存到组合库复用。');}}/>}
    {deviceTransfer&&<LayoutDeviceTransferDialog page={page} project={appearanceProject} surface={surface} customPageId={customPageId} reader={reader}
      ids={deviceTransfer.ids} initialDevice={deviceTransfer.from} initialMode={deviceTransfer.mode} onClose={closeDeviceTransfer} onApply={(next,to)=>{
        applyPage(next);
        closeDeviceTransfer();
        setTemplateNotice(`已采用到${to==='mobile'?'手机':'桌面'}布局，可一次撤销。`);
      }}/>}
    {layoutBatchOpen&&<LayoutBatchDialog page={page} surface={surface} customPageId={customPageId} project={appearanceProject} reader={reader} initialIds={batchSelection??(selected?[selected.id]:[])} initialDevice={device} initialPreset={layoutBatchPreset} issueNavigation={layoutBatchPreset?issueNavigation('batch'):undefined} previewSurface={layoutBatchPreset?presetPreviewSurface:undefined} previewBlocked={layoutBatchPreset&&previewContext===null} initialViewport={previewViewport} templates={templates} onClose={()=>closeLayoutBatch()} onApply={next=>{applyPage(next,undefined,layoutBatchPreset);closeLayoutBatch(true);setTemplateNotice(layoutBatchPreset?'已采用选区预设，可一次撤销。':'已采用组件共同修改，可一次撤销；应用外观并保存工程后保留。');}}/>}
    {relatedObject&&relatedPreset&&<LayoutPresetTakeDialog key={'related:'+relatedObject.id} target={relatedObject}
      templates={templates} page={page} surface={surface} customPageId={customPageId} project={appearanceProject}
      previewBlocked={previewContext===null} previewSurface={presetPreviewSurface} initialViewport={relatedPreset.location.viewport}
      boundActionIds={boundActionIds} reader={reader} recent={(presetHistory?.recent??recentPresets)[relatedObject.kind]}
      related={{draft:relatedDrafts.current.get(relatedObject.id),selectedInBatch:relatedPreset.origin==='batch'&&!!batchSelection?.includes(relatedObject.id),
        remember:draft=>{relatedDrafts.current.set(relatedObject.id,draft);},
        targets:relatedObjects.map(row=>({id:row.id,label:componentLabel(row)})),onSelectTarget:selectRelatedPreset,
        onApplyNext:nextRelated?next=>{applyPage(next,undefined,true);selectRelatedPreset(nextRelated.id);}:undefined}}
      onAdopted={entry=>{
        if(presetHistory)presetHistory.remember(relatedObject.kind,entry);
        else setRecentPresets(previous=>({...previous,[relatedObject.kind]:entry}));
      }} onTemplatesChange={onTemplatesChange}
      onApply={next=>{applyPage(next,undefined,true);closeRelatedPreset();}} onClose={closeRelatedPreset}/>}
    {nativeBatchOpen&&nativeRegion&&!nativeLibraryEntry&&<NativeObjectBatchDialog key={nativePresetId ?? 'batch'} continuation={nativePresetContinuation} onMovePreset={(id,resume,applied)=>{
      if(applied)onScreensChange!(applied,true);
      setNativePresetContinuation(resume);setNativePresetId(id);setNativeBatchFocus(id);setNativeBatchIds([id]);setSelection('native_object:'+id);
    }} presetTarget={nativePresetTarget} presetSelection={nativePresetSelection} initialSource={nativeBatchStart?.source} startPicking={nativeBatchStart?.pick} initialViewport={previewViewport} screens={screens!} objects={objectRows} surface={surface as WebNativeRegionSurface} initialId={nativeBatchFocus} initialIds={nativeBatchIds} initialDevice={device} project={appearanceProject} reader={reader} importOpen={nativePresetImportOpen||nativeLibraryTakeOpen}
      onCompareStyle={nativePresetTarget&&canCompareNativePresets(nativePresetTarget)?seed=>{setNativeLibrarySeed(seed);setNativeLibraryTakeOpen(true);}:undefined}
      importTools={nativePresetTarget&&<div className='native-preset-source-actions'>
       <button ref={nativeLibraryTakeEntry} type='button' disabled={!libraryTakeAvailable||previewContext===null}
        onClick={()=>{setNativeLibraryContinuationSource(undefined);setNativeLibraryTakeOpen(true);}}>取用工程库里的组合</button>
       {onImportComponent&&<NativeGroupBundleTools project={project} groups={screens?.objectGroups??[]} reader={reader} objects={objectRows}
        surface={surface as WebNativeRegionSurface} initialIds={[]} device={device} initialViewport={previewViewport} presetTarget={nativePresetTarget}
        blocked={importBlocked} onCommit={onImportComponent} onBlockingChange={setNativePresetImportOpen}
        rememberedRange={nativeGroupTakeRanges.current.get(nativeGroupRangeKey)}
        onRememberRange={range=>nativeGroupTakeRanges.current.set(nativeGroupRangeKey,range)} onImported={plan=>{
          setNativeGroupPreferred(plan.group.id);
          setTemplateNotice(plan.purpose==="apply"?`已取用「${plan.group.name}」的所选范围，请保存工程。`:`「${plan.group.name}」已存入内部组合库。`);
          closeNativeBatch(plan.purpose==="apply");
        }}/>}

      </div>}
      onSaveRecipe={(next,name)=>{onScreensChange!(next);closeNativeBatch();setTemplateNotice(`「${name}」已存入原生配方库。`);}}
      selectionTransferTools={nativePresetSelection&&onImportComponent?({ids,objects,groupId,device:selectionDevice,getViewport})=>
       <NativeGroupBundleTools fromSelection initialGroupId={groupId} project={project} groups={screens?.objectGroups??[]} reader={reader}
        objects={objects.filter(object=>ids.includes(object.id))} surface={surface as WebNativeRegionSurface} initialIds={ids}
        device={selectionDevice} getInitialViewport={getViewport} blocked={importBlocked} onCommit={onImportComponent}
        onBlockingChange={setNativePresetImportOpen} onImported={plan=>{
         setNativeGroupPreferred(plan.group.id);
         setTemplateNotice(plan.purpose==='update'?`「${plan.group.name}」已局部更新，可整步撤销。`:
          plan.purpose==='apply'?`已取用「${plan.group.name}」的所选范围，请保存工程。`:`「${plan.group.name}」已存入内部组合库。`);
         closeNativeBatch(plan.purpose==='apply');
        }}/>:undefined}
      onSaveSelectionRecipe={(next,group)=>{onScreensChange!(next);setNativeGroupPreferred(group.id);setTemplateNotice('「'+group.name+'」已存入选区配方，可在内部组合库跨页面取用。');}}
      onTakeSelectionRecipe={(id,ids,viewport,excludeSuggestedIds)=>{
       const trigger=nativeBatchReturn.current;
       closeNativeBatch();setNativeGroupPreferred(id);setNativeGroupIds(ids);setNativeGroupStart({viewport,excludeSuggestedIds});
       nativeGroupReturn.current=trigger;setNativeGroupOpen(true);
      }}
      onClose={()=>closeNativeBatch()} onApply={next=>{onScreensChange!(next,!!nativePresetTarget||nativePresetSelection);closeNativeBatch(true);}}/>}
    {nativeBatchOpen&&nativeRegion&&nativePresetTarget&&nativeLibraryTakeOpen&&<NativeLibraryGroupTakeDialog key={'native-library:'+nativePresetTarget.id} startComparing={nativeLibraryEntry?.mode==='compare'||!!nativeLibrarySeed} startEditing={nativeLibraryEntry?.mode==='edit'} screens={screens!} target={nativePresetTarget} surface={surface as WebNativeRegionSurface}
        project={appearanceProject} reader={reader} initialDevice={nativeLibrarySeed?.take.device??device} initialViewport={nativeLibrarySeed?.viewport??previewViewport} initialTake={nativeLibrarySeed?.take} initialVisualState={state} initialContentState={nativeContentScope}
        preferredGroupId={nativeGroupPreferred} rememberedRange={nativeGroupTakeRanges.current.get(nativeGroupRangeKey)}
        preferredSource={nativeLibraryEntry?.source??(nativeLibrarySeed?{kind:'style',id:nativeLibrarySeed.styleId}:nativeLibraryContinuationSource)} recentSource={nativeLibraryRecent.current.get(nativeGroupRangeKey)}
        nextTarget={nextLibraryTarget?.label}
        onClose={()=>{
          if(nativeLibraryEntry){closeNativeBatch();return;}
          const trigger=nativeLibrarySeed?.trigger;
          setNativeLibrarySeed(undefined);setNativeLibraryTakeOpen(false);
          requestAnimationFrame(()=>(trigger?.isConnected?trigger:nativeLibraryTakeEntry.current)?.focus({preventScroll:true}));
        }}
        onLibraryChange={(next,notice)=>{
          onScreensChange!(next);
          setNativeLibraryEntry(current=>current??{mode:'take'});
          setTemplateNotice(notice);
        }}
        onApply={(next,range,source,continueToNext)=>{
          nativeGroupTakeRanges.current.set(nativeGroupRangeKey,range);
          nativeLibraryRecent.current.set(nativeGroupRangeKey,source);
          if(source.kind==='group')setNativeGroupPreferred(source.id);
          onScreensChange!(next,true);
          if(continueToNext&&nextLibraryTarget){
            const id=nextLibraryTarget.id;
            setNativeLibraryContinuationSource(source);
            setNativePresetId(id);setNativeBatchFocus(id);setNativeBatchIds([id]);setSelection('native_object:'+id);
          }else closeNativeBatch(true);
        }}/>}
  </details>;
}
