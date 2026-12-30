import { ReadingStatusSettings } from "./ReadingStatusSettings";
import { NarrationCardSettings } from "./NarrationCardSettings";
import type {VariableDocument} from '@world-studio/project-domain';
import { OrderedReadingText } from "@world-studio/player-shell/reading";
import {commitJointPerformance,type JointReadingHistory} from './joint-performance';
import {ReadingEventDialog} from './ReadingEventDialog';
import {SceneTimelineDialog} from './SceneTimelineDialog';
import {ReadingLineCustomizer} from "./ReadingLineCustomizer";
import {commitGroupEdit} from "./character-group-editing";
import { CharacterGroupPerformanceDialog } from "./CharacterGroupPerformanceDialog";
import { arrangementActors } from "./character-arrangement";
import { activeArrangementLocks, readCharacterArrangementLocks } from "./character-arrangement-locks";
import { motionObjectPreset } from "./motion-authoring";
import {ReadingSpeakerCustomizer} from "./ReadingSpeakerCustomizer";
import {ReadingLineBatchDialog} from "./ReadingLineBatchDialog";
import {copyReadingLinePerformances,removeCopiedReadingBindings,restoreCopiedReadingBindings,type ReadingLineValueUpdate} from "./reading-line-batch";
import type {WebReadingLineScope} from "@world-studio/project-domain";
import { ChoiceOptionCustomizer } from "./ChoiceOptionCustomizer";
import type { ChoiceObjectSelection } from "./choice-customization";
import { StageEffectDialog } from "./StageEffectDialog";
import { BACKGROUND_MOTION_PARAMETERS, BACKGROUND_APPEARANCE_PARAMETERS, backgroundEffectError } from "@world-studio/story-core";
import { memo, useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ROUTE_CARD_HEIGHT, ROUTE_CARD_WIDTH, routeConnectionPath } from "./route-canvas-geometry";
import { variableOptionLabels } from './variable-option-labels';
import { EditorThemeControl } from './editor-theme';
import { ASSET_KIND_LABELS, AssetLibraryPreview, type AssetLibraryReader } from './asset-library-card';
import { DirectionAssetPicker } from "./DirectionAssetPicker";
import { CharacterTargetFields } from "./CharacterTargetFields";
import { directionStageContext, type DirectionStageContext } from "./direction-stage-context";
import { TextBatchDialog } from "./TextBatchDialog";
import { MotionPresetDialog } from "./MotionPresetDialog";
import type { LayeredPortraitSave } from "./LayeredPortraitDialog";
import type { ExternalPortraitSave } from "./ExternalPortraitDialog";
import type { CommitCharacterBundle } from "./CharacterBundleDialog";
import { EXTERNAL_PORTRAIT_ENGINE_LABELS, EXTERNAL_PORTRAIT_MIMES, externalPortraitOf, isExternalPortrait, type ExternalPortrait, type JsonObject, isLayeredPortrait, isPortraitMouthMarks, layeredPortraitBindings, layeredPortraitDefaults, layeredPortraitOf, portraitLayerSource,
  portraitPerformanceAssets, writeLayeredPortraitDefault, writePortraitMouthCue } from "@world-studio/project-domain";
import { PerformanceArrangementDialog } from './PerformanceArrangementDialog';
import { CameraEffectDialog } from "./CameraEffectDialog";
import { BackgroundEffectDialog } from "./BackgroundEffectDialog";
import { BACKGROUND_TRANSITIONS, isBackgroundTransition } from "@world-studio/story-core";
import { MotionEffectEntry } from "./MotionEffectEntry";
import { applySkinImportPlan, type SkinImportPlan } from "./player-skin-bundle";
import { STORY_MOTION_PARAMETERS, storyMotionError } from "@world-studio/story-core";
import { describeDirection, directionActionLabel, directionParameterLabel } from "./direction-description";
import { WebReleaseGuide } from "./WebReleaseGuide";
import { NativePackageGuide } from "./NativePackageGuide";
import { WebReleaseReadiness, useWebReleaseInspection } from "./WebReleaseReadiness";
import { WebReleaseValidationError, type WebReleaseFinding } from "./web-release-readiness";
import { normalizeAudioVolume } from "./audio-volume";
import { StudioNavigation, type StudioPage } from './studio-navigation';
import { StudioIcon } from './studio-icon';
import { ProjectMenu } from './project-menu';
import { StoryCreateMenu } from './story-create-menu';
import type { EntityKind, ProjectStructureIntent } from './project-entity-dialog';
import { checkAssetSource, republishAssetEntry } from './asset-repair';
import { projectAssetUsages, type AssetUsageTarget } from './project-asset-usages';
import { resolveStoryAppearanceSource, type AppearanceLocation, type StoryAppearanceSource } from './appearance-navigation';
import type { SkinScopedTake, SkinScopedTakeMemory } from "./skin-scoped-transfer";
import type { ProductionLocation } from './production-navigation';
import { AssetReplacementReview } from './AssetReplacementReview';
import { AssetUsageBrowser } from './AssetUsageList';
import { AssetRepairDialog } from './AssetRepairDialog';
import { ConditionExpressionFields } from './condition-expression-fields';
import { ChoiceInspector } from "./ChoiceInspector";
import { CreateChoiceDialog } from "./CreateChoiceDialog";
import { choiceEditOperations, choiceInsertOperations, prepareBranchWithScenes, type BranchSceneDraft } from "./choice-edit";
import { VariableAssignmentFields } from "./ExpressionFields";
import { expressionProblem } from "./expression-edit";
import type { ExpressionValueType } from "@world-studio/story-language";
import { SceneFlowPanel } from './SceneFlowPanel';
import { RouteTargetPicker } from './RouteTargetPicker';
import { RouteReviewPanel } from './RouteReviewPanel';
import { routeReviewSourceHash, type RouteReviewTrace } from './route-review';
import { createWebDeliveryBundle } from "./web-delivery-bundle";
import { usePlaytestProgress, type PlaytestProgressState } from './use-playtest-progress';
import { PlaytestProgressPanel } from './PlaytestProgressPanel';
import { DeliveryRestoreWorkspace } from './DeliveryRestoreWorkspace';
import { DEFAULT_PUBLICATION_WORKFLOW, loadStudioWorkPosition, resumePublicationWorkflow, resumeWorkSelection, type PublicationWorkflow } from './studio-work-position';
import { useRememberStudioWorkPosition } from './use-studio-work-position';
import { usePlaytestNotes } from "./use-playtest-notes";
import { PlaytestNoteDialog, PlaytestReviewBoard } from "./PlaytestReview";
import { PlaytestReviewTask } from "./PlaytestReviewTask";
import { PreviewTranscript } from './PreviewTranscript';
import { WebCreditsDialog, creditsSummary } from './WebCreditsDialog';
import { WebAssetSourcesDialog } from './WebAssetSourcesDialog';
import { WebReleasePreparation } from './WebReleasePreparation';
import type { WebSourceReviewTarget } from './web-asset-source-workflow';
import { TextReplaceDialog } from './TextReplaceDialog';
import { BatchAssetImportDialog } from './BatchAssetImportDialog';
import { ProjectStartupGate } from './ProjectStartupGate';
import { usePageLeaveGuard } from './use-page-leave-guard';
import { batchFileKind, batchImportError, type BatchAssetResult } from './asset-batch-import';
import { DEFAULT_REVIEW_LIST, canConfirmReview, defaultReviewRange, nextPendingReview, reviewLocationExists, reviewNoteSignature, reviewRunIsCurrent, type ReviewListView, type ReviewRange, type ReviewRun, type ReviewStartResult, type ReviewTask } from "./playtest-review-task";
import { mergePlaytestNotes, noteReviewState, readPlaytestNotes, writePlaytestNotes, type PlaytestNote, type PlaytestNoteLocation } from "./playtest-notes";
import { projectSceneFlow } from '@world-studio/route-graph';
import { compileProject } from '@world-studio/project-compiler';
import {
  AssetBlobError,
  assetBackupRecordId,
  createAssetLifecycleManifest,
  createAssetIndex,
  ProjectPersistenceError,
  ProjectStoreError,
  CURRENT_PROJECT_SCHEMA_VERSION,
  loadProjectBackups,
  migrateProjectToCurrent,
  parseLosslessDicingPngDeliveryManifest,
  probeProjectVersion,
  restoreProjectBackup,
  saveProjectWithBackups,
  type ProjectBackup,
  type AssetImportInput,
  type AssetIndex,
  type AssetIndexEntry,
  type AssetKind,
  type AssetLifecycleManifest,
  type LosslessDicingDiscoveryReport,
  type ProjectSnapshot,
  type ProjectWriterLease
} from "@world-studio/project-persistence";
import {
  findScene,
  findStatement,
  predictStoryResources,
  type Character,
  type SceneResourceManifest,
  type StoryStatement
} from "@world-studio/story-core";
import { assignRouteSceneGroup, buildRouteGraphFromCompilation, buildRouteGraphIncremental, createRouteGraphIndex, deleteRouteGroup, locateRouteDiagnostic, queryRouteGraphWindow, renameRouteScene, resetRouteSceneLayout, reviewRouteToEnding, setRouteScenePosition, setRouteViewport, toggleRouteGroup, upsertRouteGroup, ROUTE_GRAPH_WINDOW_LIMIT, type RenameRouteSceneResult, type RouteNodeKind, type RouteProjectMutationResult, type RouteSceneNodeV1 } from "@world-studio/route-graph";
import {
  CAMERA_GEOMETRY_PARAMETERS,
  DIALOGUE_TEMPLATES,
  MAX_CAMERA_OFFSET,
  MAX_CAMERA_ROTATION,
  MAX_CAMERA_ZOOM,
  MAX_STAGE_Z,
  MAX_STAGE_ANCHOR,
  MAX_STAGE_PERCENT,
  MAX_STAGE_ROTATION,
  MAX_STAGE_SCALE,
  MAX_DIRECTIVE_BATCH_TARGETS,
  MIN_CAMERA_OFFSET,
  MIN_CAMERA_ROTATION,
  MIN_CAMERA_ZOOM,
  MIN_STAGE_Z,
  MIN_STAGE_ANCHOR,
  MIN_STAGE_PERCENT,
  MIN_STAGE_ROTATION,
  MIN_STAGE_SCALE,
  SAFE_STAGE_SLOT,
  STAGE_EASINGS,
  STAGE_TRANSITIONS,
  STAGE_MOVE_GEOMETRY_PARAMETERS,
  compileSceneResourceManifest,
  directiveActionRequiresAsset,
  directiveActionOptions,
  inspectDirectiveArguments,
  isStageEasing,
  isStageTransition,
  isDialogueTemplate,
  validateStageBezierMotionParameters,
  parseStory,
  resolveDirectiveAction,
  type DialogueTemplate,
  type StoryDocument
} from "@world-studio/story-language";
import { applyWebPlayerAppearance,readWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerSkin,semanticHash, type WebPlayerAppearance, type CanonicalProject } from "@world-studio/project-domain";
import {
  createGalSettingsApplicationV1,
  galAudioGainV1,
  galTextRevealDurationMillisecondsV1,
  type GalAudioBusV1
} from "@world-studio/gal-settings";
import type { StoryProject } from "@world-studio/story-core";
import {
  activeSourceSession,
  createProjectSnapshot,
  createStudioSession,
  createStudioSessionFromCanonical,
  hasPendingDraft,
  pendingDraftSceneIds,
  reduceStudioSession,
  restoreStudioSession,
  syncRestockScene,
  studioHistorySceneIds,
  type StudioAction,
  type StudioMode,
  type StudioSession
} from "./studio-session";
import { ScriptWorkspace } from "./ScriptWorkspace";
import { WritingTextInspector } from "./writing-text-inspector";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { BackupWorkspaceDialog } from "./BackupWorkspaceDialog";
import { useStorySkinTake } from "./story-skin-take";
import { WEB_READING_OBJECT_LABELS, type WebReadingLookTarget } from "@world-studio/project-domain";
import { IndexedDbProjectFileStore } from "./indexeddb-project-store";
import { createBrowserWriterLeaseOwnerId, markBrowserWriterLeaseOwnerHandoff, rememberBrowserWriterLeaseOwnerId } from "./writer-lease-owner";
import { WORKSPACE_MODES, workspaceModeDescriptor, type WorkspaceModeId } from "./workspace-modes";
import { MobileFocusWorkspace } from "./MobileFocusWorkspace";
import {
  EXPERIENCE_LEVELS,
  experienceLevelDescriptor,
  visibleEditorViews,
  visibleWorkspaceModes,
  type ExperienceLevelId
} from "./experience-level";
import {
  createWorkspaceContext,
  persistWorkspaceContext,
  restoreWorkspaceContext,
  workspaceContextProjection
} from "./workspace-context";
import { IndexedDbAssetRepository, type IndexedDbAssetImportResult } from "./indexeddb-asset-repository";
import {
  WEB_ASSET_IMPORT_MAX_BYTES,
  canonicalAssetId,
  readAssetFile
} from "./asset-file-import";
import { inspectAssetBytes, mediaInspectionToJson } from "./media-inspection-client";
import { generateThumbnailInWorker } from "./thumbnail-client";
import { analyzeDicingInWorker, buildDicingAtlasInWorker } from "./dicing-analysis-client";
import { resolveDicingRuntimeImageInWorker } from "./dicing-runtime-client";
import { RuntimeResourceScheduler } from "./runtime-resource-scheduler";
import { StoryResourceCoordinator } from "./story-resource-coordinator";
import type { EditorProjectCompilerState } from "./editor-project-compilation";
import { createProjectSearchIndex, searchProjectIndex, type ProjectSearchMatch } from "./project-search";
import { selectStageDirectionLane, selectStageDirectionRange, type StageDirectionCommand } from "./stage-selection";
import { createStageSearchIndex, searchStageIndex, type StageSearchMatch } from "./stage-search";
import { createStageWindow, moveStageWindow, revealStageIndex } from "./stage-window";
import {
  DEFAULT_PREVIEW_VIEWPORT_ID,
  MAX_PREVIEW_DIMENSION,
  MIN_PREVIEW_DIMENSION,
  PREVIEW_VIEWPORT_PRESETS,
  findPreviewViewportPreset,
  formatPreviewRatio,
  normalizePreviewDimension,
  type PreviewViewportProfileId
} from "./preview-viewport";
import {
  PREVIEW_SPEED_PROFILES,
  createPreviewTransportState,
  findPreviewSpeedProfile,
  previewStepDelayMs,
  previewStopReasonLabel,
  previewTransportBarrier,
  reducePreviewTransport,
  type PreviewSpeedId
} from "./preview-transport";
import {
  browserPreviewUrlFactory,
  compilePreviewStageTimeline,
  derivePreviewStagePlan,
  loadPreviewMedia,
  releasePreviewMedia,
  type LoadedPreviewMedia,
  type PreviewUrlFactory
} from "./preview-media-runtime";
import { createSequenceInsertPlan, duplicateSequencePlan, sequenceInsertionAnchor, sequenceMoveAfterId, sequenceRangeSelection, type SequenceInsertKind } from "./sequence-editor-model";
import { createStageSurfaceMetrics, mapClientPointToStage, type StageDesignPoint } from "./stage-surface";
import { createStagePlacementPatch } from "./stage-director";
import {
  deriveStageMoveKeyframeSeed,
  planStageMoveKeyframe,
  type StageMoveKeyframeSeed
} from "./stage-keyframe";
import {
  defaultStageMotionPathDraft,
  planStageMotionPath,
  stageMotionPathDirectiveArguments,
  type StageMotionPathDraft
} from "./stage-motion-path";
import {
  defaultStageBezierPathDraft,
  planStageBezierPath,
  type StageBezierPathDraft
} from "./stage-bezier-path";
import { formatStageTimelineTime, projectStageTimeline, stageTimelineLane } from "./stage-timeline";
import {
  createPreviewMediaHostState,
  previewMediaErrorCount,
  reducePreviewMediaHost,
  type PreviewMediaRole
} from "./preview-media-host";
import { createPreviewRenderFrame } from "./preview-render-host";
import { PreviewCanvasHost } from "./preview-canvas-host";
import { PreviewAudioLayer } from "./preview-audio-layer";
import { readPreviewAudioMuted, storePreviewAudioMuted } from "./preview-audio-preference";
import { deriveDialoguePresentation } from "./dialogue-presentation";
import { createFormalWebArtifact, createFormalWebDirectoryArtifact } from "./formal-web-export";
import { WebPublicationSettings, WebPublicationSummary, readWebPublication } from "./web-publication";
import { FirstTrialDialog } from "./FirstTrialDialog";
import { readTrial } from "./first-trial";
import { PublicationExportResult, type PublicationExport } from "./PublicationExportResult";
import { formatBytes } from "./format-bytes";
import { resumeStudioSession, type StudioContinuity } from "./studio-continuity";
import { previewStartTargetExists, resumePreviewContinuity, type PreviewContinuity } from "./preview-continuity";
import { deriveFormalPreviewStage } from "./formal-preview-stage";
import { losslessExportEnabled } from "./export-optimization";
import { atlasExportGroups } from "./atlas-export";
import { nativeAtlasEnabled } from "./native-atlas-export";
import { PublicationMaterialsDialog, PublicationOptimizationDialog } from "./PublicationOptionsDialogs";
import { WebSaveCompatibilitySettings } from "./WebSaveCompatibilitySettings";
import { NativeAtlasPreviewSession } from "./native-atlas-preview";
import { projectCanonicalForEditor, projectCanonicalFromStory, projectCanonicalWithAssetIndex, projectCanonicalWithStory } from "./canonical-project-adapter";
import { choiceOptionTarget, planRouteChoiceRetarget } from "./route-repair";
import {
  approveFormalPreviewBarrier,
  advanceFormalPreview,
  backFormalPreview,
  cancelFormalPreviewEffect,
  completeFormalPreviewEffect,
  createIdleFormalPreviewState,
  forwardFormalPreview,
  observeFormalPreview,
  runFormalPreviewToStatement,
  selectFormalPreviewChoice,
  startFormalPreview,
  stepOverFormalPreview,
  type FormalPreviewState
} from "./formal-preview-runtime";
import { updateFormalPreviewProject, type FormalPreviewHotUpdateResult } from "./formal-preview-hot-update";
import { MotionPreferenceControl } from "./MotionPreferenceControl";
import {
  effectiveMotionLevel,
  loadMotionPreference,
  storeMotionPreference,
  type MotionPreferenceId
} from "./motion-preference";
import { motionFrameAuditPasses, motionFrameAuditRequested, useMotionFrameAudit } from "./motion-frame-audit";
import { crossViewSyncAuditPasses, crossViewSyncAuditRequested, useCrossViewSyncAudit } from "./cross-view-sync-audit";
import { routeNodeNudge, type RouteNodeNudgeDirection } from "./input-equivalence";
import { ProductionWorkspace } from "./ProductionWorkspace";
import { DebugQaWorkspace, type ChecksView, type DebuggerSessionSnapshot } from "./DebugQaWorkspace";
import { SettingsWorkspace } from "./SettingsWorkspace";

type PersistenceStatus = "loading" | "migrating" | "readonly" | "blocked" | "conflict" |
  "unavailable" | "unsaved" | "dirty" | "saving" | "autosaving" | "saved" |
  "autosaved" | "restored" | "degraded" | "error";

type AssetVaultStatus = "loading" | "unavailable" | "ready" | "importing" |
  "success" | "cancelled" | "error";

type AssetImportPhase = "idle" | "reading" | "inspecting" | "committing" | "success" | "cancelled" | "error";

interface AssetImportViewState {
  readonly assetId?: string;
  readonly assetName?: string;
  readonly phase: AssetImportPhase;
  readonly progress: number;
  readonly detail: string;
  readonly errorCode?: string;
}

const IDLE_ASSET_IMPORT: AssetImportViewState = {
  phase: "idle",
  progress: 0,
  detail: "选择本机文件后，先在隔离检查边界验证签名与媒体预算，再原子发布 Blob 与 Asset Index。"
};

const WRITER_LEASE_TTL_MS = 12_000;
const WRITER_LEASE_HEARTBEAT_MS = 4_000;
const AUTOSAVE_DEBOUNCE_MS = 1_500;
const BACKUP_POLICY = { retention: 5 } as const;

interface PersistenceViewState {
  readonly status: PersistenceStatus;
  readonly revision: number;
  readonly detail?: string;
  readonly errorCode?: string;
  readonly backupCount?: number;
  readonly schemaVersion?: number;
  readonly projectTitle?: string;
}

export function persistenceFailure(error: unknown, revision: number): PersistenceViewState {
  const known = error instanceof ProjectStoreError || error instanceof ProjectPersistenceError || error instanceof AssetBlobError;
  const errorCode = known ? error.code : undefined;
  const message = error instanceof Error ? error.message : "本地存储操作失败";
  return {
    status: "error",
    revision,
    detail: errorCode === undefined ? message : `${errorCode} · ${message}`,
    ...(errorCode === undefined ? {} : { errorCode })
  };
}

export function persistenceErrorLabel(errorCode: string | undefined): string {
  if (errorCode === "LEASE_REQUIRED" || errorCode === "LEASE_LOST") return "另一窗口正在编辑";
  if (errorCode === "CORRUPT_BACKUP") return "备份需要检查";
  if (errorCode === "NO_SPACE") return "本机空间不足";
  if (errorCode === "PERMISSION_DENIED") return "无写入权限";
  if (errorCode === "BUSY") return "存储正忙";
  if (errorCode === "UNAVAILABLE") return "存储已断开";
  if (errorCode === "STALE_STORAGE_REVISION") return "保存版本冲突";
  if (errorCode?.startsWith("CORRUPT_") === true || errorCode === "INCOMPLETE_STAGED_TRANSACTION") {
    return "项目需要恢复";
  }
  return "保存失败";
}

function statementLabel(statement: StoryStatement): string {
  switch (statement.kind) {
    case "dialogue":
    case "narration":
      return statement.text;
    case "direction":
      return statement.summary;
    case "choice":
      return statement.prompt;
    case "end":
      return `结局 · ${statement.endingName}`;
    case "label": return statement.name;
    case "jump":
    case "call": return statement.targetLabel;
    case "return": return "返回";
    case "set": return `${statement.variable} = ${statement.expression}`;
    case "condition": return `${statement.expression} → ${statement.targetLabel}`;
    case "wait": return statement.duration;
    case "checkpoint": return `检查点 · ${statement.id}`;
  }
}

function statementKindLabel(statement: StoryStatement): string {
  switch (statement.kind) {
    case "dialogue":
      return "对白";
    case "narration": return "旁白";
    case "direction":
      return "演出";
    case "choice":
      return "选择";
    case "end":
      return "结局";
    case "label": return "标签";
    case "jump": return "跳转";
    case "call": return "调用";
    case "return": return "返回";
    case "set": return "变量";
    case "condition": return "条件";
    case "wait": return "等待";
    case "checkpoint": return "检查点";
  }
}

function findCharacter(
  characters: readonly Character[],
  characterId: string
): Character | undefined {
  return characters.find((character) => character.id === characterId);
}

interface CommonProps {
  readonly session: StudioSession;
  readonly dispatch: (action: StudioAction) => void|string|null;
}

interface WorkspaceHeaderProps extends CommonProps {
  readonly onOpenProject?: () => void | Promise<void>;
  readonly onReturnHome?: () => void | Promise<void>;
  readonly onExportProject?: () => void | Promise<void>;
  readonly mode: StudioMode;
  readonly workspaceMode: WorkspaceModeId;
  readonly experienceLevel: ExperienceLevelId;
  readonly motionPreference: MotionPreferenceId;
  readonly effectiveMotion: MotionPreferenceId;
  readonly systemReducedMotion: boolean;
  readonly inputDirty: boolean;
  readonly onModeChange: (mode: StudioMode) => void;
  readonly onWorkspaceModeChange: (mode: WorkspaceModeId) => void;
  readonly onExperienceLevelChange: (level: ExperienceLevelId) => void;
  readonly onMotionPreferenceChange: (preference: MotionPreferenceId) => void;
  readonly persistence: PersistenceViewState;
  readonly onSave: () => void;
  readonly onOpenBackups: () => void;
  readonly settingsOpen: boolean;
  readonly onOpenSettings: () => void;
}

interface WorkspaceNavigationProps {
  readonly mode: StudioMode;
  readonly workspaceMode: WorkspaceModeId;
  readonly experienceLevel: ExperienceLevelId;
  readonly inputDirty: boolean;
  readonly contextStatementId: string;
  readonly onModeChange: (mode: StudioMode) => void;
  readonly onWorkspaceModeChange: (mode: WorkspaceModeId) => void;
  readonly onExperienceLevelChange: (level: ExperienceLevelId) => void;
}

const workspaceControlLabels: Record<WorkspaceModeId, string> = {
  writer: "写作", director: "演出", flow: "故事路线", production: "素材制作",
  "debug-qa": "检查与调试", "mobile-focus": "移动专注", "quick-start": "快速写作"
};
const editorViewLabels: Record<StudioMode, string> = { sequence: "步骤", script: "脚本", flow: "路线" };

const WorkspaceNavigation = memo(function WorkspaceNavigation({
  mode,
  workspaceMode,
  experienceLevel,
  inputDirty,
  contextStatementId,
  onModeChange,
  onWorkspaceModeChange,
  onExperienceLevelChange
}: WorkspaceNavigationProps) {
  const visibleModeIds = visibleWorkspaceModes(
    experienceLevel,
    workspaceMode,
    WORKSPACE_MODES.map((candidate) => candidate.id)
  );
  const visibleViews = visibleEditorViews(experienceLevel, mode, Object.keys(editorViewLabels) as StudioMode[]);
  return (
    <div className="workspace-navigation">
      <h3>工作模式</h3>
      <nav className="workspace-mode-switcher" aria-label="工作模式" role="radiogroup">
        {WORKSPACE_MODES.filter((candidate) => visibleModeIds.includes(candidate.id)).map((candidate) => (
          <button
            type="button"
            role="radio"
            className={candidate.id === workspaceMode ? "workspace-mode-button is-active" : "workspace-mode-button"}
            key={candidate.id}
            aria-checked={candidate.id === workspaceMode}
            disabled={!candidate.available || (inputDirty && candidate.id !== workspaceMode)}
            title={inputDirty && candidate.id !== workspaceMode ? "请先提交或放弃当前输入" : candidate.summary}
            onClick={() => onWorkspaceModeChange(candidate.id)}
          >
            <span className={`workspace-mode-dot workspace-mode-dot--${candidate.id}`} aria-hidden="true" />
            {workspaceControlLabels[candidate.id]}
            {!candidate.available && <span className="workspace-mode-lock" aria-hidden="true">·</span>}
          </button>
        ))}
      </nav>
      <div className="workspace-navigation__lower">
        <h3>编辑复杂度</h3>
        <div className="experience-switcher" role="radiogroup" aria-label="编辑复杂度">
          {EXPERIENCE_LEVELS.map((candidate) => (
            <button
              type="button"
              role="radio"
              aria-checked={candidate.id === experienceLevel}
              className={candidate.id === experienceLevel ? "experience-button is-active" : "experience-button"}
              key={candidate.id}
              title={candidate.summary}
              onClick={() => onExperienceLevelChange(candidate.id)}
            >
              {candidate.id === "beginner" ? "入门" : "专业"}
            </button>
          ))}
          <output aria-live="polite">{experienceLevelDescriptor(experienceLevel).summary}</output>
        </div>
        <output className="workspace-mode-summary" aria-label="统一工作上下文" aria-live="polite">
          {workspaceModeDescriptor(workspaceMode).summary} · {contextStatementId}
        </output>
        <h3>编辑视图</h3>
        <nav className="mode-switcher" aria-label="编辑视图" role="tablist">
          {visibleViews.map((candidate) => (
            <button
              className={candidate === mode ? "mode-tab is-active" : "mode-tab"}
              key={candidate}
              onClick={() => onModeChange(candidate)}
              disabled={inputDirty}
              role="tab"
              aria-selected={candidate === mode}
            >
              <span className={`mode-dot mode-dot--${candidate}`} aria-hidden="true" />
              {editorViewLabels[candidate]}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
});

function WorkspaceHeader({
  mode,
  workspaceMode,
  experienceLevel,
  motionPreference,
  effectiveMotion,
  systemReducedMotion,
  session,
  inputDirty,
  onModeChange,
  onWorkspaceModeChange,
  onExperienceLevelChange,
  onMotionPreferenceChange,
  persistence,
  onSave,
  onOpenBackups,
  settingsOpen,
  onOpenSettings,
  onOpenProject,
  onReturnHome,
  onExportProject,
  dispatch
}: WorkspaceHeaderProps) {
  const [headerDialog, setHeaderDialog] = useState<"appearance" | "workspace" | "history" | null>(null);
  const sourceSession = activeSourceSession(session);
  const pendingDraft = hasPendingDraft(session);
  const backupsDisabled = ["loading", "saving", "autosaving", "unavailable"].includes(persistence.status);
  return (
    <header className="workspace-header">
      <div className="brand-lockup">
        <span className="brand-mark studio-logo" aria-hidden="true">W</span><strong className="brand-product">WorLd Studio</strong>
        {onOpenProject ? <ProjectMenu title={session.project.title} disabled={inputDirty || pendingDraftSceneIds(session).length > 0 || backupsDisabled} blockedReason={pendingDraftSceneIds(session).length > 0 ? "请先修复或丢弃脚本草稿，再切换项目。" : ["loading", "saving", "autosaving"].includes(persistence.status) ? "正在保存或恢复，请稍候。" : "请先应用或放弃当前输入，再切换项目。"} onStructure={onOpenProject} onBackups={onOpenBackups} backupsDisabled={backupsDisabled} {...(onReturnHome ? { onHome: onReturnHome } : {})} {...(onExportProject ? { onExport: onExportProject } : {})} /> : <div>
          <p className="eyebrow">创作工作区</p>
          <h1>{session.project.title}</h1>
        </div>}
      </div>

      <button type="button" className="editor-preferences-trigger" aria-label="编辑器设置" aria-haspopup="dialog" onClick={() => setHeaderDialog("appearance")}><StudioIcon name="settings" /><span>编辑器设置</span></button>
      {(headerDialog === "appearance" || headerDialog === "workspace") && <WorkspaceDialog title="编辑器设置" className="editor-preferences-dialog" onClose={() => setHeaderDialog(null)}>
        <nav className="editor-preferences-tabs" aria-label="编辑器设置分类">
          <button type="button" aria-pressed={headerDialog === "appearance"} onClick={() => setHeaderDialog("appearance")}>外观与动效</button>
          <button type="button" aria-pressed={headerDialog === "workspace"} onClick={() => setHeaderDialog("workspace")}>工作区</button>
        </nav>
        <div className="editor-preferences-content" key={headerDialog}>
          {headerDialog === "appearance" ? <div className="editor-preferences-appearance">
            <EditorThemeControl />
            <section className="editor-motion-settings" aria-label="界面动效">
              <h3>界面动效</h3>
              <MotionPreferenceControl preference={motionPreference} effectiveLevel={effectiveMotion} systemReducedMotion={systemReducedMotion} onChange={onMotionPreferenceChange} />
            </section>
            <div className="mobile-history-actions">
              <button type="button" disabled={sourceSession.history.length === 0 || pendingDraft || inputDirty} onClick={() => dispatch({ type: "undo" })}>撤销上一步</button>
              <button type="button" disabled={sourceSession.future.length === 0 || pendingDraft || inputDirty} onClick={() => dispatch({ type: "redo" })}>重做上一步</button>
            </div>
            {!onOpenProject && <button type="button" className="mobile-backup-entry" disabled={backupsDisabled} onClick={() => { setHeaderDialog(null); onOpenBackups(); }}>备份与恢复</button>}
          </div> : <WorkspaceNavigation
            mode={mode}
            workspaceMode={workspaceMode}
            experienceLevel={experienceLevel}
            inputDirty={inputDirty}
            contextStatementId={session.selectedStatementId}
            onModeChange={next => { onModeChange(next); setHeaderDialog(null); }}
            onWorkspaceModeChange={next => { onWorkspaceModeChange(next); setHeaderDialog(null); }}
            onExperienceLevelChange={onExperienceLevelChange}
          />}
        </div>
      </WorkspaceDialog>}

      <div className="history-actions" aria-label="脚本历史">
        <button
          className="icon-button"
          aria-label="撤销"
          title="撤销当前场景的写作修改；整批文字替换会一起撤销。不撤销结构管理修改。"
          disabled={sourceSession.history.length === 0 || pendingDraft || inputDirty}
          onClick={() => dispatch({ type: "undo" })}
        >
          ↶
        </button>
        <button
          className="icon-button"
          aria-label="重做"
          title="重做当前场景的写作修改；整批文字替换会一起重做。"
          disabled={sourceSession.future.length === 0 || pendingDraft || inputDirty}
          onClick={() => dispatch({ type: "redo" })}
        >
          ↷
        </button>
        <button type="button" className="history-boundary-trigger" aria-haspopup="dialog" onClick={() => setHeaderDialog("history")}>撤销范围</button>
        {headerDialog === "history" && <WorkspaceDialog title="撤销范围" className="history-boundary-dialog" onClose={() => setHeaderDialog(null)}>
          <p>撤销与重做作用于当前场景中已应用的写作修改。跨场景的整批文字替换会一起撤销。章节、场景、角色的结构修改由各自入口管理。重新打开工程时，从新的写作历史开始。</p>
          {session.historyBoundary && <p role="status">最近重建历史：{session.historyBoundary.resetSceneNames.join("、")}。{session.historyBoundary.reason}其他未受影响的场景仍保留原记录。</p>}
        </WorkspaceDialog>}
        <span className={pendingDraft ? "save-state is-draft" : inputDirty ? "save-state is-buffered" : "save-state"}>
          <span className="save-state__dot" aria-hidden="true" />
          {pendingDraft
            ? "错误草稿 · 未提交"
            : inputDirty
              ? "输入批次 · 未提交"
              : "修改已同步"}
        </span>
        <button
          type="button"
          className={settingsOpen ? "settings-open-button is-active" : "settings-open-button"}
          aria-pressed={settingsOpen}
          onClick={onOpenSettings}
          disabled={inputDirty}
        >
          游戏外观
        </button>
        <button
          className="backup-button"
          onClick={onOpenBackups}
          disabled={backupsDisabled}
        >
          备份 {persistence.backupCount ?? 0}/{BACKUP_POLICY.retention}
        </button>
        <button
          className={`local-save-button local-save-button--${persistence.status}`}
          disabled={inputDirty || persistence.status === "loading" || persistence.status === "saving" ||
            persistence.status === "autosaving" || persistence.status === "unavailable"}
          onClick={onSave}
          title={persistence.detail ?? "保存项目快照到本机"}
        >
          {persistence.status === "loading" ? "正在恢复"
            : persistence.status === "unavailable" ? "存储不可用"
              : persistence.status === "saving" ? "保存中…"
                : persistence.status === "autosaving" ? "自动保存中…"
                : persistence.status === "saved" ? `已保存 · s${persistence.revision}`
                  : persistence.status === "autosaved" ? `已自动保存 · s${persistence.revision}`
                  : persistence.status === "restored" ? `已恢复 · s${persistence.revision}`
                    : persistence.status === "degraded" ? "自动保存已暂停"
                    : persistence.status === "error" ? persistenceErrorLabel(persistence.errorCode)
                      : "保存到本机"}
        </button>
      </div>
    </header>
  );
}

interface SceneRailProps extends CommonProps {
  readonly disabled?: boolean;
  readonly floating?: boolean;
  readonly onSelectScene?: () => void;
  readonly assetIndex: AssetIndex;
  readonly assetStatus: AssetVaultStatus;
  readonly onOpenAssets: () => void;
  readonly onGlobalJump: (match: ProjectSearchMatch) => void;
}

function SceneRail({ session, dispatch, assetIndex, assetStatus, onOpenAssets, onGlobalJump, onSelectScene, disabled = false, floating = false }: SceneRailProps) {
  const [query, setQuery] = useState("");
  const [activeResult, setActiveResult] = useState(0);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchResults = useRef<HTMLDivElement>(null);
  const index = useMemo(() => createProjectSearchIndex(session.project), [session.project]);
  const result = useMemo(() => searchProjectIndex(index, query), [index, query]);
  const searching = result.query.length > 0;
  const resolvedResult = Math.min(activeResult, Math.max(0, result.matches.length - 1));
  const selectedMatch = result.matches[resolvedResult];
  const draftSceneCount = Object.entries(session.sourceDrafts).filter(([sceneId, source]) =>
    source !== session.sourceSessions[sceneId]?.committedSource
  ).length;
  const updateQuery = (value: string) => {
    setQuery(value);
    setActiveResult(0);
  };
  const close = () => {
    if (floating) updateQuery("");
    onSelectScene?.();
  };
  const selectScene = (sceneId: string) => {
    dispatch({ type: "select-scene", sceneId });
    close();
  };
  const jump = (match: ProjectSearchMatch | undefined) => {
    if (!match || disabled) return;
    if (floating && match.matchedBy === "scene") {
      selectScene(match.sceneId);
      return;
    }
    if (floating) updateQuery("");
    onGlobalJump(match);
  };
  const cycle = (direction: -1 | 1) => {
    if (result.matches.length === 0) return;
    const next = (resolvedResult + direction + result.matches.length) % result.matches.length;
    setActiveResult(next);
    if (!floating) jump(result.matches[next]);
  };
  useLayoutEffect(() => {
    if (!floating) return;
    searchResults.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [floating, resolvedResult, result.query]);

  return (
    <aside className="scene-rail" aria-label="场景列表" data-floating={floating}>
      <WorkspaceDialog inline={!floating} keepMounted title="场景列表" className="story-scenes-dialog" initialFocusLabel="全局搜索" onClose={close}>
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PROJECT</p>
          <h2>章节与场景</h2>
        </div>
        <span className="count-badge">{session.project.scenes.length}</span>
      </div>
      <form className="project-search" data-has-query={searching} role="search" aria-label="搜索全部场景" onSubmit={(event) => {
        event.preventDefault();
        jump(selectedMatch);
      }}>
        <div className="project-search__toolbar">
          <div className="project-search__field"><StudioIcon name="search" /><input
            ref={searchInput}
            type="search"
            aria-label="全局搜索"
            value={query}
            autoComplete="off"
            placeholder="搜索场景或对白"
            aria-controls={searching ? "project-search-results" : undefined}
            aria-describedby="project-search-status"
            onChange={(event) => updateQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "ArrowDown" && selectedMatch) { event.preventDefault(); cycle(1); }
              else if (event.key === "ArrowUp" && selectedMatch) { event.preventDefault(); cycle(-1); }
              else if (event.key === "Escape" && query) { event.preventDefault(); updateQuery(""); }
            }}
          />
            {floating && <button type="button" className="project-search__clear" aria-label="清空搜索" disabled={!query} onClick={() => {
              updateQuery("");
              searchInput.current?.focus({ preventScroll: true });
            }}>×</button>}
          </div>
          <div className="project-search__meta">
            <output id="project-search-status" aria-live="polite">{!searching
              ? (floating ? `${session.project.scenes.length} 个场景` : "搜索已提交工程")
              : selectedMatch ? `${resolvedResult + 1} / ${result.totalMatches} 项` : "没有全局匹配"}</output>
            {!floating && <span>{session.project.scenes.length} 场景</span>}
          </div>
          <div className="project-search__nav" aria-label="全局搜索结果导航">
            <button type="button" aria-label="上一个全局搜索结果" disabled={!selectedMatch} onClick={() => cycle(-1)}>↑</button>
            <button type="button" aria-label="下一个全局搜索结果" disabled={!selectedMatch} onClick={() => cycle(1)}>↓</button>
            <button type="submit" disabled={!selectedMatch || disabled}>打开</button>
          </div>
          {floating && draftSceneCount > 0 && <small className="project-search__drafts">{draftSceneCount} 个场景有未提交草稿，搜索使用已提交内容。</small>}
        </div>
        {searching && <div ref={searchResults} id="project-search-results" className="project-search__results" role="listbox" aria-label="全部场景搜索结果">
          {result.matches.map((match, matchIndex) => {
            const isScene = match.matchedBy === "scene";
            const startsGroup = !floating && (matchIndex === 0 || result.matches[matchIndex - 1]?.sceneId !== match.sceneId);
            return <div className="project-search__result" key={`${match.sceneId}:${match.statementId}:${match.matchedBy}`}>
              {startsGroup && <span className="project-search__scene">{String(match.sceneIndex + 1).padStart(2, "0")} · {match.sceneTitle}</span>}
              <button type="button" role="option" aria-selected={matchIndex === resolvedResult} disabled={disabled} onClick={() => { setActiveResult(matchIndex); jump(match); }}>
                <span aria-hidden="true">{floating ? <StudioIcon name={isScene ? "folder" : "script"} /> : `#${match.statementIndex + 1}`}</span>
                <strong title={floating && !isScene ? match.label : undefined}>{floating && isScene ? match.sceneTitle : match.label}</strong>
                {floating && <small>{isScene ? "场景" : `${match.sceneTitle} · 第 ${match.statementIndex + 1} 步`}</small>}
              </button>
            </div>;
          })}
          {result.matches.length === 0 && <p>尝试输入场景标题、对白片段或步骤 ID。</p>}
          {result.truncated && <p>显示前 {result.matches.length} 项，缩小搜索范围可查看更多匹配。</p>}
        </div>}
        {!floating && draftSceneCount > 0 && <small>{draftSceneCount} 个场景有未提交草稿，搜索使用已提交内容。</small>}
      </form>
      <div className="scene-list" hidden={floating && searching}>
        {session.project.scenes.map((scene, index) => (
          <button
            className={scene.id === session.activeSceneId ? "scene-item is-active" : "scene-item"}
            disabled={disabled}
            aria-current={scene.id === session.activeSceneId ? "true" : undefined}
            key={scene.id}
            onClick={() => selectScene(scene.id)}
          >
            <span className="scene-index">{String(index + 1).padStart(2, "0")}</span>
            <span>
              <strong>{scene.title}</strong>
              <small>{scene.statements.length} 个步骤</small>
            </span>
            {floating && scene.id === session.activeSceneId && <span className="scene-item__current" aria-hidden="true">当前场景</span>}
          </button>
        ))}
      </div>
      <div className="rail-card-stack">
        <button className="asset-vault-card" aria-label="打开资源保险库" onClick={onOpenAssets}>
          <div className="asset-vault-card__heading">
            <span className="asset-vault-card__mark" aria-hidden="true">◇</span>
            <span><strong>资源保险库</strong><small>S0.41 PROJECT · GLOBAL SEARCH</small></span>
          </div>
          <div className="asset-vault-card__rules">
            <span>签名验证</span><span>预算闸门</span><span>SHA-256 去重</span>
          </div>
          <p>{assetStatus === "ready" || assetStatus === "success" || assetStatus === "cancelled"
            ? `${assetIndex.assets.length} 项资源 · Index r${assetIndex.indexRevision} · 点击管理`
            : assetStatus === "importing" ? "正在读取并原子提交资源…"
            : assetStatus === "loading" ? "正在校验本地资源索引…"
              : assetStatus === "error" ? "资源索引需要检查 · 点击查看"
                : "本机资源存储不可用 · 点击查看原因"}</p>
        </button>
        <div className="rail-status">
          <span className="status-orb" aria-hidden="true" />
          <span>
            <strong>Source of Truth</strong>
            <small>权威脚本 → 投影 → 三视图</small>
          </span>
        </div>
      </div>
      </WorkspaceDialog>
    </aside>
  );
}

export function assetImportErrorLabel(errorCode: string | undefined): string {
  if (errorCode === "RESOURCE_LIMIT") return "媒体超过安全预算";
  if (errorCode === "UNSAFE_MEDIA") return "媒体结构不安全或已损坏";
  if (errorCode === "UNSUPPORTED_MEDIA_TYPE") return "暂不支持此媒体格式";
  if (errorCode === "MIME_MISMATCH") return "文件声明与真实内容不一致";
  if (errorCode === "INSPECTION_UNAVAILABLE") return "媒体检查服务暂不可用";
  if (errorCode === "NO_SPACE") return "本机资源空间不足";
  if (errorCode === "PERMISSION_DENIED") return "无法读取或保存该文件";
  if (errorCode === "LEASE_REQUIRED" || errorCode === "LEASE_LOST") return "资源写入权已失效";
  if (errorCode === "STALE_INDEX_REVISION") return "资源索引已更新，请重试";
  if (errorCode === "CORRUPT_BLOB") return "已有资源完整性异常";
  if (errorCode === "CANCELLED") return "导入已取消";
  if (errorCode === "UNAVAILABLE") return "本地资源存储不可用";
  return "资源导入失败";
}

function assetInspectionLabel(entry: AssetIndex["assets"][number]): string {
  const value = entry.preservedFields?.inspection;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "LEGACY · 未检查";
  const inspection = value as Record<string, unknown>;
  if (inspection.status !== "pass" || typeof inspection.format !== "string") return "UNKNOWN · 检查记录异常";
  const dimensions = typeof inspection.width === "number" && typeof inspection.height === "number"
    ? ` · ${inspection.width}×${inspection.height}`
    : "";
  const isolation = inspection.isolation === "svg-quarantine" ? " · 隔离" : "";
  return `PASS · ${inspection.format}${dimensions}${isolation}`;
}

function canBuildThumbnail(entry: AssetIndex["assets"][number]): boolean {
  const inspection = entry.preservedFields?.inspection;
  return typeof inspection === "object" && inspection !== null && !Array.isArray(inspection) &&
    (inspection as Record<string, unknown>).status === "pass" &&
    (entry.source.mimeType === "image/png" || entry.source.mimeType === "image/jpeg" || entry.source.mimeType === "image/webp");
}

function directionAssetName(statement: Extract<StoryStatement, { kind: "direction" }>, index: AssetIndex): string | undefined {
  const inspection = inspectDirectiveArguments(statement.summary);
  const assetId = inspection.parameters.asset;
  if (!assetId || inspection.duplicateKeys.includes("asset")) return undefined;
  return index.assets.find(entry => entry.assetId === assetId)?.displayName;
}

interface AssetVaultDialogProps {
  readonly reader: AssetLibraryReader | null;
  readonly initialAssetId?: string | null;
  readonly experienceLevel: ExperienceLevelId;
  readonly onCheckSource: (entry: AssetIndexEntry) => Promise<string>;
  readonly project: StoryProject;
  readonly canonicalProject: CanonicalProject;
  readonly navigationBlocked: boolean;
  readonly onOpenUsage: (target: AssetUsageTarget, assetId: string) => void;
  readonly onRename: (entry: AssetIndexEntry, name: string) => void;
  readonly onUndoAsset: () => void;
  readonly onRedoAsset: () => void;
  readonly canUndoAsset: boolean;
  readonly canRedoAsset: boolean;
  readonly index: AssetIndex;
  readonly lifecycle: AssetLifecycleManifest;
  readonly gcLocked: boolean;
  readonly gcLockReason: string;
  readonly lifecycleDetail: string;
  readonly dicingReport: LosslessDicingDiscoveryReport | null;
  readonly dicingAnalyzing: boolean;
  readonly dicingPublishingGroupId: string | null;
  readonly dicingRuntimeVerifyingGroupId: string | null;
  readonly runtimeSchedulingGroupId: string | null;
  readonly storyPredictionGroupId: string | null;
  readonly resourceCompilingGroupId: string | null;
  readonly status: AssetVaultStatus;
  readonly importState: AssetImportViewState;
  readonly createSuggestedId: (fileName: string) => string;
  readonly onClose: () => void;
  readonly onCancel: () => void;
  readonly onImport: (file: File, metadata: Omit<AssetImportInput, "bytes" | "mimeType">) => Promise<BatchAssetResult>;
  readonly onScan: () => void;
  readonly onSweep: () => void;
  readonly onRestore: (digest: AssetLifecycleManifest["trash"][number]["digest"]) => void;
  readonly onBuildSidecar: (assetId: string) => Promise<string>;
  readonly onBuildThumbnail: (assetId: string) => Promise<string>;
  readonly onAnalyzeDicing: () => void;
  readonly onCancelDicing: () => void;
  readonly onPublishDicingAtlas: (groupId: string) => void;
  readonly onVerifyDicingRuntime: (groupId: string) => void;
  readonly onVerifyRuntimeScheduling: (groupId: string) => void;
  readonly onVerifyStoryPrediction: (groupId: string) => void;
  readonly onVerifyResourceCompilation: (groupId: string) => void;
}

function AssetVaultDialog({
  reader,
  initialAssetId,
  experienceLevel,
  project, canonicalProject, navigationBlocked, onOpenUsage, onRename, onUndoAsset, onRedoAsset, canUndoAsset, canRedoAsset, onCheckSource,
  index,
  lifecycle,
  gcLocked,
  gcLockReason,
  lifecycleDetail,
  dicingReport,
  dicingAnalyzing,
  dicingPublishingGroupId,
  dicingRuntimeVerifyingGroupId,
  runtimeSchedulingGroupId,
  storyPredictionGroupId,
  resourceCompilingGroupId,
  status,
  importState,
  createSuggestedId,
  onClose,
  onCancel,
  onImport,
  onScan,
  onSweep,
  onRestore,
  onBuildSidecar,
  onBuildThumbnail,
  onAnalyzeDicing,
  onCancelDicing,
  onPublishDicingAtlas,
  onVerifyDicingRuntime,
  onVerifyRuntimeScheduling,
  onVerifyStoryPrediction,
  onVerifyResourceCompilation
}: AssetVaultDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const initialEntry = index.assets.find(item => item.assetId === initialAssetId);
  const [file, setFile] = useState<File | null>(null);
  const [assetId, setAssetId] = useState(initialEntry?.assetId ?? "");
  const [displayName, setDisplayName] = useState(initialEntry?.displayName ?? "");
  const [kind, setKind] = useState<AssetKind>(initialEntry?.kind ?? "other");
  const [editingAssetId, setEditingAssetId] = useState<string | null>(initialEntry?.assetId ?? null);
  const [assetEditOpen, setAssetEditOpen] = useState(false);
  const [vaultTool, setVaultTool] = useState<"references" | "maintenance" | "files" | null>(null);
  const [maintenanceView, setMaintenanceView] = useState<"recovery" | "dicing">("recovery");
  const [dicingDetailId, setDicingDetailId] = useState<string | null>(null);
  const maintenanceBody = useRef<HTMLDivElement>(null);
  const [fileUsage, setFileUsage] = useState<AssetIndexEntry>();
  const [fileQuery, setFileQuery] = useState("");
  const [fileToolsId, setFileToolsId] = useState<string>();
  const [fileWork, setFileWork] = useState<{ pending: boolean; message: string }>();
  const [replacementReviewOpen, setReplacementReviewOpen] = useState(false);
  const [sourceCheck, setSourceCheck] = useState<{ entry: AssetIndexEntry; message: string | null }>();
  const body = useRef<HTMLDivElement>(null);
  const assetFields = useRef<HTMLDivElement>(null);
  const fileList = useRef<HTMLDivElement>(null);
  const fileSearch = useRef<HTMLInputElement>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const importViewBeforeEdit = useRef<{ assetId: string; displayName: string; kind: AssetKind; scrollTop: number } | undefined>(undefined);
  useLayoutEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => { if (panel?.open) panel.close(); };
  }, []);
  useEffect(() => {
    const entry = index.assets.find(item => item.assetId === initialAssetId);
    if (entry) { setEditingAssetId(entry.assetId); setAssetId(entry.assetId); setDisplayName(entry.displayName); setKind(entry.kind); }
  }, [initialAssetId]);
  const usages = useMemo(() => projectAssetUsages(project, canonicalProject), [project, canonicalProject]);
  const usageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { assetId } of usages) counts.set(assetId, (counts.get(assetId) ?? 0) + 1);
    return counts;
  }, [usages]);
  const missingUsages = useMemo(() => {
    const assetIds = new Set(index.assets.map(entry => entry.assetId));
    return usages.filter(usage => !assetIds.has(usage.assetId));
  }, [index.assets, usages]);
  const importing = importState.phase === "reading" || importState.phase === "inspecting" || importState.phase === "committing";
  const storageReady = status === "ready" || status === "success" || status === "cancelled";
  const selectedExisting = index.assets.find((entry) => entry.assetId === assetId);
  const selectedUsages = selectedExisting ? usages.filter(usage => usage.assetId === selectedExisting.assetId) : [];
  const viewingAsset = editingAssetId === null ? undefined : selectedExisting;
  const fromLibraryCard = !!viewingAsset && viewingAsset.assetId === initialAssetId;
  const jumpBlocked = importing || navigationBlocked || file !== null || !!selectedExisting && displayName.trim() !== selectedExisting.displayName;
  const showImportStatus = importState.phase !== "idle" && (!importState.assetId || importState.assetId === assetId);
  useLayoutEffect(() => {
    if (showImportStatus && assetFields.current) assetFields.current.scrollTop = assetFields.current.scrollHeight;
  }, [showImportStatus, importState.phase]);
  const closeAssetEdit = () => {
    const trigger = editTrigger.current;
    editTrigger.current = null;
    const previous = importViewBeforeEdit.current;
    importViewBeforeEdit.current = undefined;
    setFile(null);
    setAssetEditOpen(false);
    setReplacementReviewOpen(false);
    if (fromLibraryCard && viewingAsset) {
      setDisplayName(viewingAsset.displayName);
    } else {
      setEditingAssetId(null);
      setAssetId(previous?.assetId ?? "");
      setDisplayName(previous?.displayName ?? "");
      setKind(previous?.kind ?? "other");
    }
    requestAnimationFrame(() => {
      if (body.current && previous) body.current.scrollTop = previous.scrollTop;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else if (trigger) fileSearch.current?.focus({ preventScroll: true });
    });
  };
  const sourceCount = lifecycle.nodes.filter((node) => node.role === "source").length;
  const derivativeCount = lifecycle.nodes.length - sourceCount;
  const eligibleCount = lifecycle.quarantine.filter((entry) => entry.sweepAfterMs <= Date.now()).length;
  const dicingCandidateCount = index.assets.filter(canBuildThumbnail).length;
  const closeVaultTool = () => {
    setVaultTool(null);
    setMaintenanceView("recovery");
    setDicingDetailId(null);
  };
  const openMaintenanceView = (view: typeof maintenanceView) => {
    setMaintenanceView(view);
    if (maintenanceBody.current) maintenanceBody.current.scrollTop = 0;
  };
  const dicingDetail = dicingReport?.candidateGroups.find(group => group.groupId === dicingDetailId);
  const groupBusy = dicingPublishingGroupId !== null || dicingRuntimeVerifyingGroupId !== null ||
    runtimeSchedulingGroupId !== null || storyPredictionGroupId !== null || resourceCompilingGroupId !== null;
  const searchFiles = (value: string) => {
    setFileQuery(value);
    if (fileList.current) fileList.current.scrollTop = 0;
  };
  const normalizedFileQuery = fileQuery.normalize("NFKC").trim().toLowerCase();
  const visibleFiles = vaultTool === "files" && normalizedFileQuery
    ? index.assets.filter(entry => [entry.displayName, entry.assetId].some(value => value.normalize("NFKC").toLowerCase().includes(normalizedFileQuery)))
    : index.assets;
  const fileToolsEntry = fileToolsId ? index.assets.find(entry => entry.assetId === fileToolsId) : undefined;
  const runFileTool = (assetId: string, build: (id: string) => Promise<string>, message: string) => {
    const request = { pending: true, message };
    setFileWork(request);
    void build(assetId).then(result => {
      setFileWork(current => current === request ? { pending: false, message: result } : current);
    });
  };
  const verifySource = (entry: AssetIndexEntry) => {
    const request = { entry, message: null };
    setSourceCheck(request);
    const finish = (message: string) => setSourceCheck(current => current === request ? { entry, message } : current);
    void onCheckSource(entry).then(finish, () => finish("读取源文件时遇到问题，请重试。"));
  };
  const editExisting = (entry: AssetIndexEntry, trigger: HTMLButtonElement) => {
    editTrigger.current = trigger;
    importViewBeforeEdit.current = { assetId, displayName, kind, scrollTop: body.current?.scrollTop ?? 0 };
    setEditingAssetId(entry.assetId);
    setAssetId(entry.assetId);
    setDisplayName(entry.displayName);
    setKind(entry.kind);
    setAssetEditOpen(true);
  };

  const chooseFile = (selected: File | null) => {
    setFile(selected);
    if (selected === null) return;
    if (editingAssetId !== null) return;
    setAssetId(createSuggestedId(selected.name));
    setDisplayName(selected.name.replace(/\.[^.]+$/, ""));
    setKind(batchFileKind(selected));
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (file === null || assetId.trim().length === 0 || displayName.trim().length === 0 || importing) return;
    const submitted = file;
    void onImport(file, { assetId: assetId.trim(), displayName: displayName.trim(), kind, tags: selectedExisting?.tags ?? [], ...(selectedExisting?.preservedFields === undefined ? {} : { preservedFields: selectedExisting.preservedFields }) }).then(result => {
      if (result.status === 'success') setFile(current => current === submitted ? null : current);
    });
  };

  const assetOverview = fromLibraryCard && viewingAsset && <section className="asset-detail-overview" aria-label="当前素材预览">
    <div className="asset-detail-visual"><AssetLibraryPreview entry={viewingAsset} reader={reader} compact /></div>
    <div className="asset-detail-summary">
      <h3>{viewingAsset.displayName}</h3>
      <dl><div><dt>文件大小</dt><dd>{formatBytes(viewingAsset.source.byteLength)}</dd></div><div><dt>文件类型</dt><dd>{viewingAsset.source.mimeType}</dd></div><div><dt>媒体检查</dt><dd>{assetInspectionLabel(viewingAsset)}</dd></div></dl>
      <div className="asset-detail-usage-entry">
        <span>{selectedUsages.length} 处使用位置</span>
        <button type="button" aria-haspopup="dialog" onClick={() => setFileUsage(viewingAsset)}>查看使用位置</button>
      </div>
    </div>
  </section>;

  return (
      <dialog ref={dialog} className="asset-dialog asset-vault-dialog" data-card-detail={fromLibraryCard}
        data-experience-level={experienceLevel} aria-labelledby="asset-dialog-title"
        onKeyDown={event => {
          if (event.key === "Escape" && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault();
        }}
        onCancel={event => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          if (!importing) onClose();
        }}>
        <div className="asset-dialog__heading">
          <div>
            <h2 id="asset-dialog-title">{fromLibraryCard ? "素材详情" : "素材管理"}</h2>
          </div>
          <div className="asset-dialog__summary">
            {!fromLibraryCard && <span>{index.assets.length} 项素材</span>}
            <button type="button" className="icon-button" aria-label="关闭资源保险库" disabled={importing} onClick={onClose}>×</button>
          </div>
        </div>
        <div ref={body} className="asset-vault-body" data-has-selection={fromLibraryCard} data-preview-only={fromLibraryCard}>
        {fromLibraryCard && assetOverview}

        {vaultTool === "references" && <AssetRepairDialog usages={missingUsages} jumpBlocked={jumpBlocked} onClose={closeVaultTool}
          onOpenUsage={onOpenUsage} historyActions={<>
            <button type="button" disabled={!storageReady || importing || !canUndoAsset} onClick={onUndoAsset}>撤销最近资源更新</button>
            <button type="button" disabled={!storageReady || importing || !canRedoAsset} onClick={onRedoAsset}>重做最近资源更新</button>
          </>} />}
        {vaultTool === "maintenance" && <WorkspaceDialog title="高级资源维护与优化" className="asset-maintenance-dialog" onClose={closeVaultTool}>
          <nav className="asset-maintenance-tabs" aria-label="资源维护视图">
            <button type="button" aria-pressed={maintenanceView === "recovery"} onClick={() => openMaintenanceView("recovery")}>回收与恢复</button>
            <button type="button" aria-pressed={maintenanceView === "dicing"} onClick={() => openMaintenanceView("dicing")}>图集优化</button>
          </nav>
          <div ref={maintenanceBody} className="asset-maintenance-content" role="region" aria-label={maintenanceView === "recovery" ? "回收与恢复" : "图集优化"} tabIndex={0}>
            {maintenanceView === "recovery" ? <section aria-label="资源生命周期">
              <div className="asset-maintenance-heading">
                <h3>资源血缘与安全回收</h3>
                <small>Lifecycle r{lifecycle.lifecycleRevision}</small>
              </div>
              <dl className="asset-lifecycle__metrics">
                <div><dt>源文件</dt><dd><strong>{sourceCount}</strong></dd></div>
                <div><dt>派生文件</dt><dd><strong>{derivativeCount}</strong></dd></div>
                <div><dt>保护根</dt><dd><strong>{lifecycle.roots.length}</strong></dd></div>
                <div><dt>隔离候选</dt><dd><strong>{lifecycle.quarantine.length}</strong></dd></div>
                <div><dt>可恢复</dt><dd><strong>{lifecycle.trash.length}</strong></dd></div>
              </dl>
              {gcLocked && <p className="asset-maintenance-lock" role="status">{gcLockReason}</p>}
              <p>安全扫描登记候选。隔离满 24 小时后可移入可恢复区，并保留 7 天恢复期。</p>
              <section aria-label="可恢复资源">
                <h4>可恢复资源</h4>
                {lifecycle.trash.length === 0 ? <p>当前没有可恢复的资源。</p> : <ul className="asset-maintenance-trash">
                  {lifecycle.trash.map(entry => <li key={entry.digest}>
                    <div><code>{entry.digest.slice(7, 19)}…</code><small>{formatBytes(entry.byteLength)} · {new Date(entry.purgeAfterMs).toLocaleDateString()} 前可恢复</small></div>
                    <button type="button" disabled={!storageReady || importing} onClick={() => onRestore(entry.digest)}>恢复</button>
                  </li>)}
                </ul>}
              </section>
            </section> : <section aria-label="无损切图候选分析">
              <h3>跨图片重复块分析</h3>
              {dicingReport === null ? <p>{dicingAnalyzing ? "正在查找可合并的重复图片块。" : "分析可无损合并的重复块，找出适合生成图集的图片。"}</p> : <>
                <div className="asset-maintenance-report">
                  <strong>{dicingReport.candidateGroups.length > 0 ? `发现 ${dicingReport.candidateGroups.length} 个严格相似组` : "没有安全的自动分组"}</strong>
                  <small>已评估 {dicingReport.evaluatedImageCount} 张 · 相似度阈值 {(dicingReport.minSharedTileRatio * 100).toFixed(0)}% · {dicingReport.unassignedAssetIds.length} 张保持独立</small>
                </div>
                {dicingReport.candidateGroups.length > 0 && <ul className="asset-maintenance-groups" aria-label="图集候选组">
                  {dicingReport.candidateGroups.map(group => {
                    const names = group.assetIds.slice(0, 2)
                      .map(assetId => index.assets.find(entry => entry.assetId === assetId)?.displayName ?? assetId)
                      .join("、");
                    return <li key={group.groupId}>
                      <div>
                        <strong>{names}{group.assetIds.length > 2 && " 等"}</strong>
                        <small>{group.assetIds.length} 张图片 · 最低相似度 {(group.minimumPairSimilarity * 100).toFixed(1)}%</small>
                      </div>
                      <button type="button" aria-haspopup="dialog" onClick={() => setDicingDetailId(group.groupId)}>查看候选详情</button>
                    </li>;
                  })}
                </ul>}
                <code className="asset-maintenance-digest">{dicingReport.discoveryDigest.slice(7, 19)}… · 自动分组摘要</code>
              </>}
            </section>}
          </div>
          <footer className="asset-maintenance-footer">
            <div className="asset-maintenance-status" role="status" tabIndex={0}>{!dicingDetail && <>
              <strong>最近操作 · </strong><span>{lifecycleDetail}</span>
            </>}</div>
            <div className="asset-maintenance-actions">
              {maintenanceView === "recovery" ? <>
                <button type="button" className="studio-primary" disabled={!storageReady || importing || gcLocked} onClick={onScan}>安全扫描</button>
                <button type="button" disabled={!storageReady || importing || gcLocked || eligibleCount === 0} onClick={onSweep}>
                  移入可恢复区{eligibleCount > 0 ? ` · ${eligibleCount}` : ""}
                </button>
              </> : dicingAnalyzing
                ? <button type="button" onClick={onCancelDicing}>取消分析</button>
                : <button type="button" className="studio-primary" disabled={!storageReady || importing || groupBusy || dicingCandidateCount < 2} onClick={onAnalyzeDicing}>
                    分析候选 · {dicingCandidateCount}
                  </button>}
            </div>
          </footer>
        </WorkspaceDialog>}
        {vaultTool === "maintenance" && dicingDetail && <WorkspaceDialog title="图集候选详情" location={dicingDetail.groupId} closeLabel="返回"
          className="asset-dicing-detail-dialog" onClose={() => setDicingDetailId(null)}>
          <div className="asset-maintenance-content" role="region" aria-label="候选报告" tabIndex={0}>
            <h3>{dicingDetail.report.decision === "adopt" ? "建议生成图集" : "保持独立图片"}</h3>
            <dl className="asset-dicing-detail-data">
              <dt>素材 ID</dt><dd>{dicingDetail.assetIds.join(" · ")}</dd>
              <dt>最低相似度</dt><dd>{(dicingDetail.minimumPairSimilarity * 100).toFixed(1)}%</dd>
              <dt>重复情况</dt><dd>{dicingDetail.report.repeatedPlacementCount} 重复放置 · {dicingDetail.report.duplicateDecodedImageCount} 重复源</dd>
              <dt>估算收益</dt><dd>{dicingDetail.report.netSavingsBytes > 0 ? `RGBA 代理节省 ${(dicingDetail.report.netSavingsRatio * 100).toFixed(1)}%` : "无净收益"}</dd>
              <dt>重建验证</dt><dd><code>{dicingDetail.report.planDigest.slice(7, 19)}…</code> · 逐字节重建 PASS</dd>
            </dl>
            {dicingDetail.report.decision === "adopt" && <div className="asset-dicing-detail-actions" role="group" aria-label="图集发布与验证">
              <button type="button" className="studio-primary" disabled={!storageReady || importing || groupBusy} onClick={() => onPublishDicingAtlas(dicingDetail.groupId)}>
                {dicingPublishingGroupId === dicingDetail.groupId ? "正在编码复决策…" : "编码并复决策发布"}
              </button>
              <button type="button" disabled={!storageReady || importing || groupBusy} onClick={() => onVerifyDicingRuntime(dicingDetail.groupId)}>
                {dicingRuntimeVerifyingGroupId === dicingDetail.groupId ? "正在验证 Loader…" : "验证 Runtime Loader"}
              </button>
              <button type="button" disabled={!storageReady || importing || groupBusy} onClick={() => onVerifyRuntimeScheduling(dicingDetail.groupId)}>
                {runtimeSchedulingGroupId === dicingDetail.groupId ? "正在执行内存门禁…" : "验证内存调度"}
              </button>
              <button type="button" disabled={!storageReady || importing || groupBusy} onClick={() => onVerifyStoryPrediction(dicingDetail.groupId)}>
                {storyPredictionGroupId === dicingDetail.groupId ? "正在验证剧情预测…" : "验证剧情预测"}
              </button>
              <button type="button" disabled={!storageReady || importing || groupBusy} onClick={() => onVerifyResourceCompilation(dicingDetail.groupId)}>
                {resourceCompilingGroupId === dicingDetail.groupId ? "正在编译资源清单…" : "验证资源编译"}
              </button>
            </div>}
          </div>
          <footer className="asset-maintenance-footer">
            <div className="asset-maintenance-status" role="status" tabIndex={0}>{lifecycleDetail}</div>
          </footer>
        </WorkspaceDialog>}
        {(!fromLibraryCard || assetEditOpen) && <WorkspaceDialog inline={!assetEditOpen} title="改名或替换文件" className="asset-vault-edit-dialog"
          location={viewingAsset?.displayName ?? ""} blocked={importing} onClose={closeAssetEdit}>
        <form className="asset-import-form" aria-label={assetEditOpen ? "编辑素材文件" : "导入单个文件"} onSubmit={submit}>
          <div ref={assetFields} className="asset-edit-fields">
            {!assetEditOpen && <h3>导入单个文件</h3>}
            <label className="asset-file-picker">
              <span>{file === null ? selectedExisting ? "选择文件替换此素材" : "选择图片、音频、视频、字体或 GLB 模型" : file.name}</span>
              <small>{file ? `${formatBytes(file.size)} · ${file.type || "application/octet-stream"}` : `单个文件最大 ${formatBytes(WEB_ASSET_IMPORT_MAX_BYTES)}`}</small>
              <input
                aria-label="选择资源文件"
                type="file"
                accept="image/*,audio/*,video/*,.woff,.woff2,.ttf,.otf,.glb,model/gltf-binary"
                disabled={!storageReady || importing}
                onChange={(event) => { chooseFile(event.target.files?.[0] ?? null); event.currentTarget.value = ""; }}
              />
            </label>
            <div className="asset-metadata-grid">
              <label className="asset-display-name"><span>显示名称</span><input aria-label="资源显示名称" value={displayName} disabled={importing} onChange={(event) => setDisplayName(event.target.value)} /></label>
              <label><span>素材 ID</span><input aria-label="资源 Asset ID" value={assetId} disabled={importing || editingAssetId !== null} onChange={(event) => setAssetId(event.target.value)} /></label>
              <label><span>素材类型</span><select aria-label="资源类型" value={kind} disabled={importing || editingAssetId !== null} onChange={(event) => setKind(event.target.value as AssetKind)}>
                <option value="background">背景</option><option value="character">角色</option><option value="cg">CG</option>
                <option value="audio">音频</option><option value="video">视频</option><option value="font">字体</option>
                <option value="ui">UI</option><option value="other">其他</option>
              </select></label>
            </div>
            {selectedExisting && <div className="asset-edit-impact">
              <span>{selectedUsages.length > 0 ? `替换会更新 ${selectedUsages.length} 处引用` : "素材库中的文件会更新"}</span>
              <div>
                <button type="button" aria-haspopup="dialog" disabled={importing} onClick={() => setReplacementReviewOpen(true)}>查看替换影响</button>
                {!fromLibraryCard && <button type="button" aria-haspopup="dialog" disabled={importing} onClick={() => setFileUsage(selectedExisting)}>查看使用位置</button>}
              </div>
            </div>}
            {showImportStatus && <div className={`asset-import-status asset-import-status--${importState.phase}`} aria-live="polite">
              {importState.assetName && <small>操作对象：{importState.assetName}</small>}
              <div><strong>{importState.phase === "reading" ? "正在读取文件"
                : importState.phase === "inspecting" ? "正在执行媒体安全检查"
                : importState.phase === "committing" ? "正在校验并原子提交"
                  : importState.phase === "success" ? "资源导入完成"
                    : importState.phase === "cancelled" ? "导入已取消"
                      : importState.phase === "error" ? assetImportErrorLabel(importState.errorCode)
                        : "准备导入"}</strong><span>{Math.round(importState.progress * 100)}%</span></div>
              <progress value={importState.progress} max={1} aria-label="资源导入进度" />
              <p>{importState.detail}</p>
            </div>}
          </div>
          <div className="asset-import-actions">
            {editingAssetId === null && file !== null && !importing && <button type="button" onClick={() => setFile(null)}>清除所选文件</button>}
            {editingAssetId !== null && <button type="button" disabled={!storageReady || importing || !selectedExisting || !displayName.trim() || displayName.trim() === selectedExisting.displayName} onClick={() => selectedExisting && onRename(selectedExisting, displayName.trim())}>仅保存资源名称</button>}
            {importing ? <button type="button" className="danger-button" onClick={onCancel}>取消导入</button> : null}
            <button type="submit" disabled={!storageReady || file === null || assetId.trim().length === 0 || displayName.trim().length === 0 || importing}>
              {selectedExisting === undefined ? "导入到资源保险库" : "更新此资源"}
            </button>
          </div>
        </form>
        </WorkspaceDialog>}

        {!fromLibraryCard && <nav className="asset-vault-tools" aria-labelledby="asset-vault-tools-heading">
          <h3 id="asset-vault-tools-heading">素材维护工具</h3>
          <button type="button" aria-haspopup="dialog" aria-labelledby="asset-vault-references-label" disabled={importing} onClick={() => setVaultTool("references")}>
            <StudioIcon name="route" /><span><strong id="asset-vault-references-label">素材引用与恢复{missingUsages.length > 0 ? ` · ${missingUsages.length} 处缺失` : ""}</strong><small>定位缺失引用，撤销或重做文件更新。</small></span>
          </button>
          <button type="button" aria-haspopup="dialog" aria-labelledby="asset-vault-files-label" disabled={importing} onClick={() => setVaultTool("files")}>
            <StudioIcon name="folder" /><span><strong id="asset-vault-files-label">文件信息与维护 · {index.assets.length} 项素材</strong><small>改名、替换或校验源文件。</small></span>
          </button>
          <button type="button" aria-haspopup="dialog" aria-labelledby="asset-vault-maintenance-label" disabled={importing} onClick={() => setVaultTool("maintenance")}>
            <StudioIcon name="settings" /><span><strong id="asset-vault-maintenance-label">高级资源维护与优化</strong><small>管理衍生文件与图集。</small></span>
          </button>
        </nav>}
        {vaultTool === "files" && <WorkspaceDialog title="文件信息与维护" className="asset-vault-tool-dialog asset-files-dialog" onClose={closeVaultTool}>
          <div className="asset-files-toolbar" role="search" aria-label="查找素材文件">
            <label><StudioIcon name="search" /><input ref={fileSearch} type="search" aria-label="搜索素材文件" placeholder="搜索素材名称或 ID"
              value={fileQuery} autoComplete="off" onChange={event => searchFiles(event.target.value)} /></label>
            <output aria-live="polite">{normalizedFileQuery ? `${visibleFiles.length} / ${index.assets.length} 项` : `${index.assets.length} 项素材`}</output>
            {file && !assetEditOpen && <p className="asset-files-hint">导入或清除当前选择后，可改名或替换已有素材。</p>}
          </div>
          <div ref={fileList} className="asset-files-list" role="region" aria-label="已导入资源" tabIndex={0}>
            {visibleFiles.length === 0 && <p className="asset-files-empty">{index.assets.length === 0 ? "还没有导入素材。" : "没有匹配的素材。"}</p>}
            {visibleFiles.map(entry => (
              <article className="asset-file-row" key={entry.assetId} data-asset-id={entry.assetId}>
                <span className="asset-file-row__kind" data-kind={entry.kind}>{ASSET_KIND_LABELS[entry.kind]}</span>
                <div className="asset-file-row__name"><strong title={entry.displayName}>{entry.displayName}</strong><code title={entry.assetId}>{entry.assetId}</code></div>
                <span className="asset-file-row__stats">{formatBytes(entry.source.byteLength)} · {assetInspectionLabel(entry)}</span>
                <div className="asset-file-row__actions">
                  <button type="button" aria-haspopup="dialog" disabled={importing} onClick={() => verifySource(entry)}>验证源文件</button>
                  <button type="button" disabled={!storageReady || importing || file !== null} aria-haspopup="dialog" aria-label={`编辑资源：${entry.assetId}`} onClick={event => editExisting(entry, event.currentTarget)}>改名 / 替换</button>
                  <button type="button" aria-haspopup="dialog" onClick={() => setFileUsage(entry)}>使用位置 · {usageCounts.get(entry.assetId) ?? 0}</button>
                  <button type="button" aria-haspopup="dialog" aria-label={`更多文件工具：${entry.displayName}`} onClick={() => setFileToolsId(entry.assetId)}>更多</button>
                </div>
              </article>
            ))}
          </div>
        </WorkspaceDialog>}
        {fileToolsEntry && <WorkspaceDialog title="文件工具" location={fileToolsEntry.displayName} closeLabel="返回"
          className="asset-vault-tool-dialog asset-file-operation" onClose={() => {
            setFileWork(undefined);
            setFileToolsId(undefined);
          }}>
          <div className="asset-file-operation__body">
            <dl>
              <dt>素材 ID</dt><dd>{fileToolsEntry.assetId}</dd>
              <dt>文件大小</dt><dd>{formatBytes(fileToolsEntry.source.byteLength)}</dd>
              <dt>源文件摘要</dt><dd><code>{fileToolsEntry.source.digest}</code></dd>
            </dl>
            {fileWork && <p role="status">{fileWork.message}</p>}
          </div>
          <footer className="asset-file-operation__actions">
            <button type="button" disabled={!storageReady || importing || fileWork?.pending || !canBuildThumbnail(fileToolsEntry)}
              onClick={() => runFileTool(fileToolsEntry.assetId, onBuildThumbnail, "正在生成缩略图…")}>生成缩略图</button>
            <button type="button" disabled={!storageReady || importing || fileWork?.pending}
              onClick={() => runFileTool(fileToolsEntry.assetId, onBuildSidecar, "正在生成 Sidecar…")}>生成 Sidecar</button>
          </footer>
        </WorkspaceDialog>}
        {sourceCheck && <WorkspaceDialog title="校验源文件" location={sourceCheck.entry.displayName} closeLabel="返回" className="asset-vault-tool-dialog asset-file-operation" onClose={() => setSourceCheck(undefined)}>
          <div className="asset-file-operation__body">
            <p role="status">{sourceCheck.message ?? "正在读取并校验源文件…"}</p>
            <dl><dt>文件大小</dt><dd>{formatBytes(sourceCheck.entry.source.byteLength)}</dd><dt>素材标识</dt><dd>{sourceCheck.entry.assetId}</dd></dl>
          </div>
          <footer className="asset-file-operation__actions">
            <button type="button" disabled={sourceCheck.message === null} onClick={() => verifySource(sourceCheck.entry)}>重新校验</button>
          </footer>
        </WorkspaceDialog>}
        {replacementReviewOpen && selectedExisting && <WorkspaceDialog title="替换影响" location={selectedExisting.displayName} closeLabel="返回" className="asset-vault-tool-dialog asset-impact-dialog" onClose={() => setReplacementReviewOpen(false)}>
          <AssetReplacementReview file={file} usages={selectedUsages} />
        </WorkspaceDialog>}
        {fileUsage && <WorkspaceDialog title="素材使用位置" location={fileUsage.displayName} className="asset-vault-tool-dialog asset-usage-dialog" onClose={() => setFileUsage(undefined)}>
          {jumpBlocked && <p className="asset-usage-blocked" role="status">跳转前请先保存或放弃正在编辑的内容。</p>}
          <AssetUsageBrowser key={fileUsage.assetId} usages={usages.filter(usage => usage.assetId === fileUsage.assetId)} disabled={jumpBlocked} onOpen={onOpenUsage} />
          {fileUsage.kind === 'font' && <div className="asset-usage-font">
            <button type="button" disabled={jumpBlocked} onClick={() => onOpenUsage({ kind: 'appearance', location: { page: 'fonts', focusLabel: '正文字体' } }, fileUsage.assetId)}>设置游戏字体</button>
          </div>}
        </WorkspaceDialog>}
        </div>
        {fromLibraryCard && <footer className="asset-detail-actions">
          <button type="button" className="studio-primary" aria-haspopup="dialog" disabled={!storageReady || importing} onClick={event => {
            editTrigger.current = event.currentTarget;
            setAssetEditOpen(true);
          }}>改名或替换文件</button>
        </footer>}
      </dialog>
  );
}

type StagePresetRequest = { readonly sceneId: string; readonly statementId: string } & (
  { readonly kind: "background" } | { readonly kind: "character"; readonly objectId: string } |
  { readonly kind: "character-group"; readonly slots: readonly [string, ...string[]]; readonly returnTo: HTMLButtonElement | null }
);

interface SequenceViewProps extends CommonProps {
  readonly stagePresetRequest?: StagePresetRequest | undefined;
  readonly onCloseStagePreset?: (() => void) | undefined;
  readonly editingShortcutsEnabled?: boolean;
  readonly canonicalProject?: CanonicalProject;
  readonly onMotionProjectChange?: (project: CanonicalProject, detail?: string, restockScene?: string) => void;
  readonly onImportStageTexture?: (file: File) => Promise<string>;
  readonly onImportStorySkin?: import("./PlayerSkinBundleTools").CommitSkinImport;
  readonly onImportReadingFont?: (file:File) => Promise<string>;
  readonly onImportPerformanceAsset?: (file: File,kind:'background'|'character'|'audio'|'ui') => Promise<string>;
  readonly onSaveLayeredPortrait?: (value: LayeredPortraitSave) => Promise<string>;
  readonly onSaveExternalPortrait?: (value: ExternalPortraitSave) => Promise<string>;
  readonly onImportCharacterBundle?: CommitCharacterBundle;
  readonly inputDirty: boolean;
  readonly assetReader?: AssetLibraryReader | null;
  readonly onEditItemCommand?: (statementId: string, optionId: string) => void;
  readonly onCreateEntity?: (kind: Exclude<EntityKind, "chapter">) => void;
  readonly onApplyBranchScenes: (action: Extract<StudioAction, { type: "p0-batch" }>, scenes: readonly BranchSceneDraft[]) => void;
  readonly stageExpanded?: boolean;
  readonly createCommandId: () => string;
  readonly createEntityId: (prefix: string) => string;
  readonly onInputDirtyChange: (dirty: boolean) => void;
  readonly assetIndex: AssetIndex;
  readonly variableIds: readonly string[];
  readonly variableDefaults?: Readonly<Record<string, string>>;
  readonly variableTypes?: Readonly<Record<string, "boolean" | "number" | "string">>;
  readonly variableNames: Readonly<Record<string,string>>;
  readonly variableDisplayNames: Readonly<Record<string, string>>;
  readonly requestedFocusStatementId: string | null;
  readonly requestedStepEdit?: "step" | { readonly optionId: string } | undefined;
  readonly skinTakeMemory?: SkinScopedTakeMemory | undefined;
  readonly onRequestedFocusHandled: () => void;
  readonly runtimeRouteTrace: RuntimeRouteTrace;
}

type DirectionForm = Record<string, string>;
type DirectionCommand = "background" | "show" | "camera" | "audio" | "textbox";
type BatchDirectionParameter = "transition" | "duration" | "easing" | "transitionAsset" | "expression" | "position" | "x" | "y" | "scale" | "zoom" | "rotation" | "anchorX" | "anchorY" | "loop" | "volume" | "fade" | "template";

const BATCH_DIRECTION_PARAMETERS: Readonly<Record<DirectionCommand, readonly BatchDirectionParameter[]>> = {
  background: ["transition", "duration", "transitionAsset"],
  show: ["expression", "position", "x", "y", "scale", "rotation", "anchorX", "anchorY", "transition", "duration", "easing", "transitionAsset"],
  camera: ["x", "y", "zoom", "rotation", "duration", "easing"],
  audio: ["loop", "volume", "fade", "transitionAsset"],
  textbox: ["template"]
};

const BATCH_PARAMETER_LABELS: Readonly<Record<BatchDirectionParameter, string>> = {
  transition: "过渡",
  duration: "时长",
  easing: "移动缓动",
  transitionAsset: "过渡资源",
  expression: "表情",
  position: "位置",
  x: "水平位置",
  y: "垂直位置",
  scale: "缩放",
  zoom: "镜头倍率",
  rotation: "旋转",
  anchorX: "水平锚点",
  anchorY: "垂直锚点",
  loop: "循环",
  volume: "音量",
  fade: "淡入/淡出",
  template: "文本模板"
};

function compatibleDirectionAssets(
  command: DirectionCommand,
  assets: readonly AssetIndexEntry[]
): readonly AssetIndexEntry[] {
  return assets.filter((entry) => {
    if (command === "background") return entry.kind === "background" || entry.kind === "cg";
    if (command === "show") return entry.kind === "character";
    return command === "audio" && entry.kind === "audio";
  });
}

function validOptionalStageNumber(form: DirectionForm, key: string, minimum: number, maximum: number): boolean {
  const source = form[key];
  return source === undefined || source.length === 0 ||
    /^-?\d+(?:\.\d+)?$/.test(source) && Number(source) >= minimum && Number(source) <= maximum;
}

interface DirectionInspectorProps {
  readonly statement: Extract<StoryStatement, { readonly kind: "direction" }>;
  readonly assetIndex: AssetIndex;
  readonly disabled: boolean;
  readonly createCommandId: () => string;
  readonly dispatch: (action: StudioAction) => void;
  readonly assetReader?: AssetLibraryReader | null;
  readonly onDirtyChange?: (dirty: boolean) => void;
  readonly stageContext?: DirectionStageContext;
}

export function DirectionInspector({
  statement,
  assetIndex,
  disabled,
  createCommandId,
  dispatch,
  assetReader = null,
  onDirtyChange = () => {},
  stageContext = { characters: [], newSlot: "actor_1" }
}: DirectionInspectorProps) {
  const inspection = inspectDirectiveArguments(statement.summary);
  const [form, setForm] = useState<DirectionForm>(() => ({ ...inspection.parameters }));
  const [baseline, setBaseline] = useState(() => JSON.stringify(inspection.parameters));
  const [notice, setNotice] = useState("");
  const dirty = JSON.stringify(form) !== baseline;
  useEffect(() => { onDirtyChange(dirty); }, [dirty]);
  useEffect(() => () => onDirtyChange(false), []);
  const action = resolveDirectiveAction(statement.command, form.action);
  const assetRequired = action !== undefined && directiveActionRequiresAsset(statement.command, action);
  const characterGeometryActive = statement.command === "show" && (action === "show" || action === "move");
  const cameraMoveActive = statement.command === "camera" && action === "move";
  const visualTransitionActive = (statement.command === "background" && (action === "set" || action === "clear")) ||
    statement.command === "show" && (characterGeometryActive || action === "hide");
  const durationActive = visualTransitionActive || statement.command === "camera" || statement.command === "audio" && action === "play";
  const compatibleAssets = compatibleDirectionAssets(statement.command, assetIndex.assets);
  const assetId = form.asset ?? "";
  const assetKnown = !assetRequired || compatibleAssets.some((entry) => entry.assetId === assetId);
  const transitionAsset = form.transitionAsset ?? "";
  const transitionAssetKnown = !assetRequired || transitionAsset.length === 0 || assetIndex.assets.some((entry) => entry.assetId === transitionAsset);
  const duration = statement.command === "audio" ? (form.fade ?? "") : (form.duration ?? "");
  const durationValid = !durationActive || duration.length === 0 || /^\d+(?:\.\d+)?(?:ms|s)$/.test(duration);
  const volumeValid = !assetRequired || statement.command !== "audio" || form.volume === undefined || form.volume.length === 0 ||
    normalizeAudioVolume(form.volume) !== null;
  const busValid = statement.command !== "audio" || ["voice", "bgm", "sfx", "ambient"].includes(form.bus ?? "");
  const slot = form.slot ?? "primary";
  const slotValid = statement.command !== "show" || SAFE_STAGE_SLOT.test(slot);
  const z = form.z === undefined || form.z.length === 0 ? 0 : Number(form.z);
  const zValid = !characterGeometryActive || Number.isInteger(z) && z >= MIN_STAGE_Z && z <= MAX_STAGE_Z;
  const geometryValid = !characterGeometryActive || [
    validOptionalStageNumber(form, "x", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT),
    validOptionalStageNumber(form, "y", MIN_STAGE_PERCENT, MAX_STAGE_PERCENT),
    validOptionalStageNumber(form, "scale", MIN_STAGE_SCALE, MAX_STAGE_SCALE),
    validOptionalStageNumber(form, "rotation", MIN_STAGE_ROTATION, MAX_STAGE_ROTATION),
    validOptionalStageNumber(form, "anchorX", MIN_STAGE_ANCHOR, MAX_STAGE_ANCHOR),
    validOptionalStageNumber(form, "anchorY", MIN_STAGE_ANCHOR, MAX_STAGE_ANCHOR)
  ].every(Boolean);
  const bezierError = statement.command === "show" && action === "move" ? validateStageBezierMotionParameters(form) : undefined;
  const cameraGeometryValid = !cameraMoveActive || [
    validOptionalStageNumber(form, "x", MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET),
    validOptionalStageNumber(form, "y", MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET),
    validOptionalStageNumber(form, "zoom", MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM),
    validOptionalStageNumber(form, "rotation", MIN_CAMERA_ROTATION, MAX_CAMERA_ROTATION)
  ].every(Boolean);
  const moveHasGeometry = action !== "move" || (statement.command === "camera" ? CAMERA_GEOMETRY_PARAMETERS : STAGE_MOVE_GEOMETRY_PARAMETERS).some((key) => (form[key] ?? "").trim().length > 0);
  const easingValid = statement.command !== "camera" && action !== "move" || form.easing === undefined || form.easing.length === 0 || isStageEasing(form.easing);
  const transitionValid = form.transition === undefined || form.transition.length === 0 || (statement.command === "background" ? isBackgroundTransition(form.transition) : isStageTransition(form.transition));
  const templateValid = statement.command !== "textbox" || action === "reset" || action === "motion" || isDialogueTemplate(form.template ?? "");
  const motionError = storyMotionError(statement.command, action ?? "", form);
  const canApply = !disabled && !(statement.command === "background" && backgroundEffectError(Object.fromEntries(Object.entries(form).filter(([, value]) => value !== "")))) && !motionError && inspection.duplicateKeys.length === 0 && action !== undefined && assetKnown && busValid && slotValid && zValid && templateValid &&
    geometryValid && bezierError === undefined && cameraGeometryValid && moveHasGeometry && easingValid && transitionValid && transitionAssetKnown && durationValid && volumeValid;

  const setField = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const fieldPatch = (keys: readonly string[]) => Object.fromEntries(
    keys.map((key) => [key, (form[key] ?? "").trim() || null])
  );
  const keys = statement.command === "background"
    ? ["action", "asset", "transition", "transitionAsset", "duration", "easing", "transitionDirection", "transitionColor", "transitionDistance", "transitionMaskSoftness", "transitionMaskInvert", ...Object.values(BACKGROUND_APPEARANCE_PARAMETERS), ...BACKGROUND_MOTION_PARAMETERS]
    : statement.command === "show"
      ? ["action", "asset", "slot", "z", "expression", "position", "x", "y", "scale", "rotation", "anchorX", "anchorY", "curve", "control1X", "control1Y", "control2X", "control2Y", "transition", "transitionAsset", "duration", "easing", ...STORY_MOTION_PARAMETERS]
      : statement.command === "camera"
        ? ["action", "x", "y", "zoom", "rotation", "duration", "easing"]
        : statement.command === "textbox" ? ["action", "template", ...STORY_MOTION_PARAMETERS] : ["action", "asset", "bus", "loop", "volume", "fade", "transitionAsset"];
  const inactiveResourcePatch = statement.command === "background"
    ? { asset: null }
    : statement.command === "show"
      ? action === "move"
        ? { asset: null, expression: null, transitionAsset: null }
        : action === "hide"
          ? { asset: null, z: null, expression: null, position: null, x: null, y: null, scale: null, rotation: null, anchorX: null, anchorY: null, curve: null, control1X: null, control1Y: null, control2X: null, control2Y: null, transitionAsset: null, easing: null }
          : { asset: null, z: null, expression: null, position: null, x: null, y: null, scale: null, rotation: null, anchorX: null, anchorY: null, curve: null, control1X: null, control1Y: null, control2X: null, control2Y: null, transition: null, transitionAsset: null, duration: null }
      : statement.command === "camera"
        ? action === "reset" ? { x: null, y: null, zoom: null, rotation: null } : {}
        : statement.command === "textbox" ? action === "reset" || action === "motion" ? { template: null } : {} : { asset: null, loop: null, volume: null, fade: null, transitionAsset: null };

  return (
    <form className="direction-inspector" onSubmit={(event) => {
      event.preventDefault();
      if (!canApply) return;
      try { dispatch({
        type: "patch-direction",
        commandId: createCommandId(),
        statementId: statement.id,
        parameters: {
          ...fieldPatch(keys),
          ...(statement.command === "audio" && assetRequired ? { volume: form.volume?.trim() ? normalizeAudioVolume(form.volume) : null } : {}),
          action: action ?? null,
          ...(statement.command === "show" && action === "show" ? { easing: null, curve: null, control1X: null, control1Y: null, control2X: null, control2Y: null } : {}),
          ...(!assetRequired && form.motion !== "fade-out" ? inactiveResourcePatch : {})
        },
        removeLegacyPositional: inspection.positional.length > 0
      }); setBaseline(JSON.stringify(form)); setNotice(""); }
      catch (error) { setNotice((error as Error).message); }
    }}>
      <div className="direction-inspector__hero">
        <span className={`direction-command direction-command--${statement.command}`}><StudioIcon name={statement.command === "show" ? "characters" : statement.command === "audio" ? "audio" : statement.command === "camera" ? "director" : "assets"} /></span>
        <div>
          <strong>{describeDirection(statement, assetIndex)}</strong>
          <small>调整后应用，立即在舞台预览中查看</small>
        </div>
      </div>

      {form.motion && <p role={motionError ? "alert" : "status"}>{motionError || "此步包含剧情动效，可通过“动效预设”预览和调整。"}</p>}
      {inspection.positional.length > 0 && (
        <div className="migration-notice" role="status">
          <strong>检测到旧式描述</strong>
          <span>{inspection.positional.join(" ")}</span>
          <small>应用时会明确迁移为类型化参数；未知 key=value 与插件元数据继续保留。</small>
        </div>
      )}
      {inspection.duplicateKeys.length > 0 && (
        <p className="direction-error" role="alert">重复参数需要先在 Script 中处理：{inspection.duplicateKeys.join("、")}</p>
      )}

      <div className="direction-field">
        <label htmlFor={`direction-action-${statement.id}`}>动作</label>
        <select id={`direction-action-${statement.id}`} aria-label="演出动作" value={action ?? ""} disabled={disabled} onChange={(event) => setField("action", event.target.value)}>
          {directiveActionOptions(statement.command).filter(option => option !== "effect" && (option !== "motion" || action === "motion")).map((option) => <option key={option} value={option}>{directionActionLabel(statement.command, option)}</option>)}
        </select>
      </div>

      {statement.command === "textbox" && action === "set" && <div className="direction-field">
        <label htmlFor={`direction-template-${statement.id}`}>文本模板</label>
        <select id={`direction-template-${statement.id}`} aria-label="文本框模板" value={form.template ?? "adv"} disabled={disabled} onChange={(event) => setField("template", event.target.value)}>
          {DIALOGUE_TEMPLATES.map((template) => <option key={template} value={template}>{template.toUpperCase()}</option>)}
        </select>
        {!templateValid && <small className="is-error">仅支持 ADV、NVL 或 Bubble</small>}
      </div>}

      {assetRequired && <div className="direction-field direction-field--wide">
        <DirectionAssetPicker modalBrowser assets={compatibleAssets} value={assetId} disabled={disabled} label="演出主资源" reader={assetReader} onChange={value => setField("asset", value)} />
        <small className={assetId.length > 0 && !assetKnown ? "is-error" : ""}>
          {compatibleAssets.length === 0
            ? "还没有适合这项演出的素材，请在素材页导入"
            : assetId.length === 0
              ? `${compatibleAssets.length} 个兼容资源可选`
              : assetKnown ? "资源类型与索引均已验证" : "该 ID 不存在或资源类型不兼容"}
        </small>
      </div>}

      {visualTransitionActive && (
        <div className="direction-field">
          <label htmlFor={`direction-transition-${statement.id}`}>过渡</label>
          <select id={`direction-transition-${statement.id}`} aria-label="演出过渡" value={form.transition ?? ""} disabled={disabled} onChange={(event) => setField("transition", event.target.value)}>
            <option value="">无</option>{(statement.command === "background" ? BACKGROUND_TRANSITIONS : STAGE_TRANSITIONS).map((transition) => <option key={transition} value={transition}>{directionParameterLabel(transition)}</option>)}
          </select>
          {!transitionValid && <small className="is-error">仅支持 fade、dissolve 或 slide</small>}
        </div>
      )}
      {statement.command === "show" && <>
        <CharacterTargetFields context={stageContext} index={assetIndex} value={slot} action={action ?? "show"} disabled={disabled} label="角色槽位" onChange={value => setField("slot", value)} />
        {!slotValid && <small className="is-error">角色位置标识需以字母或下划线开头，只能使用字母、数字、下划线或连字符。</small>}
        {characterGeometryActive && <div className="direction-field"><label htmlFor={`direction-z-${statement.id}`}>层级</label><input id={`direction-z-${statement.id}`} aria-label="角色层级" type="number" min={MIN_STAGE_Z} max={MAX_STAGE_Z} value={form.z ?? ""} disabled={disabled} placeholder="0" onChange={(event) => setField("z", event.target.value)} />{!zValid && <small className="is-error">范围 {MIN_STAGE_Z}–{MAX_STAGE_Z}</small>}</div>}
        {assetRequired && <div className="direction-field"><label htmlFor={`direction-expression-${statement.id}`}>表情</label><input id={`direction-expression-${statement.id}`} aria-label="角色表情" value={form.expression ?? ""} disabled={disabled} placeholder="smile" onChange={(event) => setField("expression", event.target.value)} /></div>}
        {characterGeometryActive && <div className="direction-field"><label htmlFor={`direction-position-${statement.id}`}>位置</label><select id={`direction-position-${statement.id}`} aria-label="角色位置" value={form.position ?? ""} disabled={disabled} onChange={(event) => setField("position", event.target.value)}><option value="">默认</option><option value="left">左</option><option value="center">中</option><option value="right">右</option></select></div>}
        {characterGeometryActive && <details className="direction-advanced"><summary>精细位置、缩放与锚点</summary><div className="direction-geometry" aria-label="角色舞台几何">
          <div className="direction-field"><label htmlFor={`direction-x-${statement.id}`}>X（%）</label><input id={`direction-x-${statement.id}`} aria-label="角色水平位置" type="number" min={MIN_STAGE_PERCENT} max={MAX_STAGE_PERCENT} step="0.1" value={form.x ?? ""} disabled={disabled} placeholder="50" onChange={(event) => setField("x", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`direction-y-${statement.id}`}>Y（%）</label><input id={`direction-y-${statement.id}`} aria-label="角色垂直位置" type="number" min={MIN_STAGE_PERCENT} max={MAX_STAGE_PERCENT} step="0.1" value={form.y ?? ""} disabled={disabled} placeholder="100" onChange={(event) => setField("y", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`direction-scale-${statement.id}`}>缩放</label><input id={`direction-scale-${statement.id}`} aria-label="角色缩放" type="number" min={MIN_STAGE_SCALE} max={MAX_STAGE_SCALE} step="0.01" value={form.scale ?? ""} disabled={disabled} placeholder="1" onChange={(event) => setField("scale", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`direction-rotation-${statement.id}`}>旋转（°）</label><input id={`direction-rotation-${statement.id}`} aria-label="角色旋转" type="number" min={MIN_STAGE_ROTATION} max={MAX_STAGE_ROTATION} step="0.1" value={form.rotation ?? ""} disabled={disabled} placeholder="0" onChange={(event) => setField("rotation", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`direction-facing-${statement.id}`}>立绘朝向</label>
            <select id={`direction-facing-${statement.id}`} value={form.facing ?? (action === "move" ? "" : "original")} disabled={disabled} onChange={event => setField("facing", event.target.value)}>
              {action === "move" && <option value="">沿用人物朝向</option>}<option value="original">原图朝向</option><option value="mirror">水平翻转</option>
            </select></div>
          <div className="direction-field"><label htmlFor={`direction-anchor-x-${statement.id}`}>锚点 X</label><input id={`direction-anchor-x-${statement.id}`} aria-label="角色水平锚点" type="number" min={MIN_STAGE_ANCHOR} max={MAX_STAGE_ANCHOR} step="0.01" value={form.anchorX ?? ""} disabled={disabled} placeholder="0.5" onChange={(event) => setField("anchorX", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`direction-anchor-y-${statement.id}`}>锚点 Y</label><input id={`direction-anchor-y-${statement.id}`} aria-label="角色垂直锚点" type="number" min={MIN_STAGE_ANCHOR} max={MAX_STAGE_ANCHOR} step="0.01" value={form.anchorY ?? ""} disabled={disabled} placeholder="1" onChange={(event) => setField("anchorY", event.target.value)} /></div>
          {!geometryValid && <small className="is-error">位置 0–100，缩放 0.1–4，旋转 -360–360，锚点 0–1</small>}
        </div></details>}
        {action === "move" && !moveHasGeometry && <small className="is-error">Move 至少需要一个位置、缩放、旋转、锚点或层级参数</small>}
        {action === "move" && <div className="direction-field"><label htmlFor={`direction-curve-${statement.id}`}>空间路径</label><select id={`direction-curve-${statement.id}`} aria-label="角色空间路径" value={form.curve ?? ""} disabled={disabled} onChange={(event) => {
          const curve = event.target.value;
          setForm((current) => curve === "" ? { ...current, curve: "", control1X: "", control1Y: "", control2X: "", control2Y: "" } : { ...current, curve });
        }}><option value="">直线</option><option value="bezier">三次贝塞尔</option></select></div>}
        {action === "move" && form.curve === "bezier" && <div className="direction-geometry" aria-label="贝塞尔控制点参数">
          {(["control1X", "control1Y", "control2X", "control2Y"] as const).map((key, index) => <div className="direction-field" key={key}><label htmlFor={`direction-${key}-${statement.id}`}>{`控制点 ${index < 2 ? 1 : 2} ${key.endsWith("X") ? "X" : "Y"}`}</label><input id={`direction-${key}-${statement.id}`} aria-label={`角色贝塞尔控制点 ${index < 2 ? 1 : 2} ${key.endsWith("X") ? "X" : "Y"}`} type="number" min={MIN_STAGE_PERCENT} max={MAX_STAGE_PERCENT} step="0.1" value={form[key] ?? ""} disabled={disabled} onChange={(event) => setField(key, event.target.value)} /></div>)}
          {bezierError !== undefined && <small className="is-error">{bezierError}</small>}
        </div>}
        {action === "move" && <div className="direction-field"><label htmlFor={`direction-easing-${statement.id}`}>移动缓动</label><select id={`direction-easing-${statement.id}`} aria-label="移动缓动" value={form.easing ?? ""} disabled={disabled} onChange={(event) => setField("easing", event.target.value)}><option value="">Linear（兼容默认）</option>{STAGE_EASINGS.filter((value) => value !== "linear").map((value) => <option key={value} value={value}>{value}</option>)}</select>{!easingValid && <small className="is-error">请选择冻结的缓动曲线</small>}</div>}
      </>}
      {statement.command === "camera" && <>
        {cameraMoveActive && <div className="direction-geometry direction-geometry--camera" aria-label="镜头构图参数">
          <div className="direction-field"><label htmlFor={`camera-x-${statement.id}`}>偏移 X（%）</label><input id={`camera-x-${statement.id}`} aria-label="镜头水平偏移" type="number" min={MIN_CAMERA_OFFSET} max={MAX_CAMERA_OFFSET} step="0.1" value={form.x ?? ""} disabled={disabled} placeholder="0" onChange={(event) => setField("x", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`camera-y-${statement.id}`}>偏移 Y（%）</label><input id={`camera-y-${statement.id}`} aria-label="镜头垂直偏移" type="number" min={MIN_CAMERA_OFFSET} max={MAX_CAMERA_OFFSET} step="0.1" value={form.y ?? ""} disabled={disabled} placeholder="0" onChange={(event) => setField("y", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`camera-zoom-${statement.id}`}>倍率</label><input id={`camera-zoom-${statement.id}`} aria-label="镜头倍率" type="number" min={MIN_CAMERA_ZOOM} max={MAX_CAMERA_ZOOM} step="0.05" value={form.zoom ?? ""} disabled={disabled} placeholder="1" onChange={(event) => setField("zoom", event.target.value)} /></div>
          <div className="direction-field"><label htmlFor={`camera-rotation-${statement.id}`}>旋转（°）</label><input id={`camera-rotation-${statement.id}`} aria-label="镜头旋转" type="number" min={MIN_CAMERA_ROTATION} max={MAX_CAMERA_ROTATION} step="0.1" value={form.rotation ?? ""} disabled={disabled} placeholder="0" onChange={(event) => setField("rotation", event.target.value)} /></div>
          {!cameraGeometryValid && <small className="is-error">偏移 -100–100，倍率 0.5–3，旋转 -30–30</small>}
        </div>}
        {cameraMoveActive && !moveHasGeometry && <small className="is-error">Camera Move 至少需要一个构图参数</small>}
        <div className="direction-field"><label htmlFor={`camera-easing-${statement.id}`}>镜头缓动</label><select id={`camera-easing-${statement.id}`} aria-label="镜头缓动" value={form.easing ?? ""} disabled={disabled} onChange={(event) => setField("easing", event.target.value)}><option value="">Linear（兼容默认）</option>{STAGE_EASINGS.filter((value) => value !== "linear").map((value) => <option key={value} value={value}>{value}</option>)}</select>{!easingValid && <small className="is-error">请选择冻结的缓动曲线</small>}</div>
      </>}
      {statement.command === "audio" && <>
        <div className="direction-field"><label htmlFor={`direction-bus-${statement.id}`}>音轨</label><select id={`direction-bus-${statement.id}`} aria-label="音频总线" value={form.bus ?? ""} disabled={disabled} onChange={(event) => setField("bus", event.target.value)}><option value="">请选择</option><option value="voice">角色配音</option><option value="bgm">背景音乐</option><option value="sfx">音效</option><option value="ambient">环境声音</option></select></div>
        {assetRequired && <><div className="direction-field"><label htmlFor={`direction-loop-${statement.id}`}>循环</label><select id={`direction-loop-${statement.id}`} aria-label="音频循环" value={form.loop ?? ""} disabled={disabled} onChange={(event) => setField("loop", event.target.value)}><option value="">默认</option><option value="true">开启</option><option value="false">关闭</option></select></div>
        <div className="direction-field"><label htmlFor={`direction-volume-${statement.id}`}>音量 0–1</label><input id={`direction-volume-${statement.id}`} aria-label="音频音量" inputMode="decimal" value={form.volume ?? ""} disabled={disabled} placeholder="1" onChange={(event) => setField("volume", event.target.value)} />{!volumeValid && <small role="alert">音量需要在 0–1 之间，最多三位小数。</small>}</div></>}
      </>}
      {durationActive && <div className="direction-field">
        <label htmlFor={`direction-duration-${statement.id}`}>{statement.command === "audio" ? "淡入/淡出" : statement.command === "camera" ? "镜头时长" : "时长"}</label>
        <input id={`direction-duration-${statement.id}`} aria-label="演出时长" value={duration} disabled={disabled} placeholder="300ms / 0.5s" onChange={(event) => setField(statement.command === "audio" ? "fade" : "duration", event.target.value)} />
        {!durationValid && <small className="is-error">必须带 ms 或 s 单位</small>}
      </div>}
      {assetRequired && <details className="direction-advanced"><summary>高级过渡素材</summary><div className="direction-field direction-field--wide">
        <label htmlFor={`direction-transition-asset-${statement.id}`}>过渡资源（可选）</label>
        <input id={`direction-transition-asset-${statement.id}`} aria-label="过渡资源" list={`transition-assets-${statement.id}`} value={transitionAsset} disabled={disabled} placeholder="可选 Asset ID" onChange={(event) => setField("transitionAsset", event.target.value)} />
        <datalist id={`transition-assets-${statement.id}`}>{assetIndex.assets.map((entry) => <option key={entry.assetId} value={entry.assetId}>{entry.displayName}</option>)}</datalist>
        {!transitionAssetKnown && <small className="is-error">过渡资源不在 Asset Index 中</small>}
      </div></details>}
      <div className="direction-inspector__actions">
        {dirty && <button type="button" disabled={disabled} onClick={() => { setForm({ ...inspection.parameters }); setBaseline(JSON.stringify(inspection.parameters)); setNotice(""); }}>放弃演出修改</button>}
        <span>{inspection.duplicateKeys.length === 0 ? "未知参数保持原样" : "提交已锁定"}</span>
        <button type="submit" disabled={!canApply}>
          {inspection.positional.length > 0 ? "迁移旧描述并应用" : "应用演出参数"}
        </button>
      </div>
      {(!geometryValid || !transitionAssetKnown) && <p role="alert">精细位置或高级过渡素材需要修正，请展开对应参数后检查。</p>}
      {notice && <p role="alert">{notice}</p>}
    </form>
  );
}

interface BatchDirectionPanelProps {
  readonly statements: readonly Extract<StoryStatement, { readonly kind: "direction" }>[];
  readonly sceneDirections: readonly Extract<StoryStatement, { readonly kind: "direction" }>[];
  readonly selectionPositions: readonly number[];
  readonly assetIndex: AssetIndex;
  readonly disabled: boolean;
  readonly createCommandId: () => string;
  readonly dispatch: (action: StudioAction) => void;
  readonly onSelectSameCommand: () => void;
  readonly onClearSelection: () => void;
  readonly onSelectLane: (command: StageDirectionCommand) => void;
  readonly onFillRange: () => void;
  readonly selectionNotice: string | null;
}

function BatchDirectionPanel({ statements, sceneDirections, selectionPositions, assetIndex, disabled, createCommandId, dispatch, onSelectSameCommand, onClearSelection, onSelectLane, onFillRange, selectionNotice }: BatchDirectionPanelProps) {
  const command = statements[0]?.command;
  const sameCommand = command !== undefined && statements.every((statement) => statement.command === command);
  const withinLimit = statements.length <= MAX_DIRECTIVE_BATCH_TARGETS;
  const sameCommandSceneCount = command === undefined ? 0 : sceneDirections.filter((statement) => statement.command === command).length;
  const canSelectSameCommand = command !== undefined && sameCommandSceneCount <= MAX_DIRECTIVE_BATCH_TARGETS;
  const parameters = command === undefined ? [] : BATCH_DIRECTION_PARAMETERS[command];
  const [parameter, setParameter] = useState<BatchDirectionParameter>(parameters[0] ?? "transition");
  const [mode, setMode] = useState<"set" | "remove">("set");
  const [value, setValue] = useState("");
  const tokenValid = /^[^\s=@()]+$/.test(value) && value.length <= 256;
  const valueValid = mode === "remove" || (
    parameter === "transition" ? (STAGE_TRANSITIONS as readonly string[]).includes(value) :
      parameter === "easing" ? isStageEasing(value) :
      parameter === "position" ? ["left", "center", "right"].includes(value) :
        parameter === "x" || parameter === "y" ? /^-?\d+(?:\.\d+)?$/.test(value) && Number(value) >= (command === "camera" ? MIN_CAMERA_OFFSET : MIN_STAGE_PERCENT) && Number(value) <= (command === "camera" ? MAX_CAMERA_OFFSET : MAX_STAGE_PERCENT) :
          parameter === "scale" ? /^\d+(?:\.\d+)?$/.test(value) && Number(value) >= MIN_STAGE_SCALE && Number(value) <= MAX_STAGE_SCALE :
            parameter === "zoom" ? /^\d+(?:\.\d+)?$/.test(value) && Number(value) >= MIN_CAMERA_ZOOM && Number(value) <= MAX_CAMERA_ZOOM :
            parameter === "rotation" ? /^-?\d+(?:\.\d+)?$/.test(value) && Number(value) >= (command === "camera" ? MIN_CAMERA_ROTATION : MIN_STAGE_ROTATION) && Number(value) <= (command === "camera" ? MAX_CAMERA_ROTATION : MAX_STAGE_ROTATION) :
              parameter === "anchorX" || parameter === "anchorY" ? /^\d+(?:\.\d+)?$/.test(value) && Number(value) >= MIN_STAGE_ANCHOR && Number(value) <= MAX_STAGE_ANCHOR :
        parameter === "loop" ? ["true", "false"].includes(value) :
          parameter === "duration" || parameter === "fade" ? /^\d+(?:\.\d+)?(?:ms|s)$/.test(value) :
            parameter === "volume" ? /^\d+(?:\.\d+)?$/.test(value) && Number(value) >= 0 && Number(value) <= 1 :
              parameter === "transitionAsset" ? assetIndex.assets.some((entry) => entry.assetId === value) :
                parameter === "template" ? isDialogueTemplate(value) : tokenValid
  );
  const inspectedTargets = statements.map((statement) => ({
    statement,
    inspection: inspectDirectiveArguments(statement.summary)
  }));
  const targetValue = mode === "remove" ? undefined : value;
  const conflictCount = inspectedTargets.filter(({ inspection }) => inspection.duplicateKeys.includes(parameter)).length;
  const unchangedCount = valueValid ? inspectedTargets.filter(({ inspection }) => inspection.parameters[parameter] === targetValue).length : 0;
  const changedCount = valueValid ? statements.length - unchangedCount - conflictCount : 0;
  const canApply = !disabled && statements.length >= 2 && withinLimit && sameCommand && valueValid && conflictCount === 0 && changedCount > 0;
  const positionSummary = selectionPositions.length <= 6
    ? selectionPositions.map((position) => `#${position}`).join("、")
    : `#${selectionPositions[0]}–#${selectionPositions[selectionPositions.length - 1]}`;
  const changeParameter = (next: BatchDirectionParameter) => {
    setParameter(next);
    setValue("");
  };

  return (
    <form className="batch-direction" aria-label="批量演出参数" onSubmit={(event) => {
      event.preventDefault();
      if (!canApply) return;
      dispatch({
        type: "patch-directions",
        commandId: createCommandId(),
        statementIds: statements.map((statement) => statement.id),
        parameters: { [parameter]: mode === "remove" ? null : value }
      });
    }}>
      <div className="batch-direction__heading">
        <div><span className="eyebrow">ATOMIC BATCH</span><strong>{statements.length} 个 Cue · 单步撤销</strong></div>
        <span className={sameCommand ? `direction-command direction-command--${command}` : "direction-command"}>{sameCommand ? `@${command}` : command === undefined ? "尚未选择" : "类型不一致"}</span>
      </div>
      <div className="batch-direction__selection" aria-label="批量选择范围">
        <span><strong>{statements.length}</strong> 已选</span>
        <span>{positionSummary.length > 0 ? `场景步骤 ${positionSummary}` : "尚未选择 Cue"}</span>
        <div>
          <button type="button" disabled={disabled || !canSelectSameCommand} onClick={onSelectSameCommand}>选择本场景同类</button>
          <button type="button" disabled={disabled || statements.length < 2 || !sameCommand} onClick={onFillRange}>填充首尾范围</button>
          <button type="button" disabled={disabled || statements.length === 0} onClick={onClearSelection}>清空选择</button>
        </div>
      </div>
      <div className="batch-direction__lanes" aria-label="按轨道选择演出">
        <span>按轨道替换选择</span>
        <button type="button" disabled={disabled} onClick={() => onSelectLane("background")}>BG · {sceneDirections.filter((item) => item.command === "background").length}</button>
        <button type="button" disabled={disabled} onClick={() => onSelectLane("show")}>CHAR · {sceneDirections.filter((item) => item.command === "show").length}</button>
        <button type="button" disabled={disabled} onClick={() => onSelectLane("camera")}>CAM · {sceneDirections.filter((item) => item.command === "camera").length}</button>
        <button type="button" disabled={disabled} onClick={() => onSelectLane("audio")}>AUDIO · {sceneDirections.filter((item) => item.command === "audio").length}</button>
        <button type="button" disabled={disabled} onClick={() => onSelectLane("textbox")}>TEXT · {sceneDirections.filter((item) => item.command === "textbox").length}</button>
      </div>
      {selectionNotice !== null && <p className="batch-direction__notice" role="status" aria-live="polite">{selectionNotice}</p>}
      {!canSelectSameCommand && command !== undefined && <p className="direction-error" role="alert">本场景共有 {sameCommandSceneCount} 个 @{command} Cue，超过单批上限，未自动截断选择。</p>}
      {!withinLimit ? (
        <p className="direction-error" role="alert">单次最多修改 {MAX_DIRECTIVE_BATCH_TARGETS} 个 Cue；当前选择不会被部分修改。</p>
      ) : statements.length < 2 ? (
        <p className="batch-direction__hint">{command === undefined ? "请选择至少两个同类 Cue 后再预检。" : `再选择至少一个 @${command} Cue 后才能批量提交。`}</p>
      ) : !sameCommand ? (
        <p className="direction-error" role="alert">批量参数只允许同一种演出类型；当前选择不会被部分修改。</p>
      ) : (
        <div className="batch-direction__fields">
          <label><span>参数</span><select aria-label="批量演出参数名" value={parameter} disabled={disabled} onChange={(event) => changeParameter(event.target.value as BatchDirectionParameter)}>{parameters.map((item) => <option key={item} value={item}>{BATCH_PARAMETER_LABELS[item]}</option>)}</select></label>
          <label><span>操作</span><select aria-label="批量演出参数操作" value={mode} disabled={disabled} onChange={(event) => setMode(event.target.value as "set" | "remove")}><option value="set">设置</option><option value="remove">移除</option></select></label>
          {mode === "set" && <label className="batch-direction__value"><span>值</span>{parameter === "transition" ? <select aria-label="批量演出参数值" value={value} disabled={disabled} onChange={(event) => setValue(event.target.value)}><option value="">请选择</option><option value="fade">Fade</option><option value="dissolve">Dissolve</option><option value="slide">Slide</option></select> : parameter === "easing" ? <select aria-label="批量演出参数值" value={value} disabled={disabled} onChange={(event) => setValue(event.target.value)}><option value="">请选择</option>{STAGE_EASINGS.map((item) => <option key={item} value={item}>{item}</option>)}</select> : parameter === "template" ? <select aria-label="批量演出参数值" value={value} disabled={disabled} onChange={(event) => setValue(event.target.value)}><option value="">请选择</option>{DIALOGUE_TEMPLATES.map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}</select> : parameter === "position" ? <select aria-label="批量演出参数值" value={value} disabled={disabled} onChange={(event) => setValue(event.target.value)}><option value="">请选择</option><option value="left">左</option><option value="center">中</option><option value="right">右</option></select> : parameter === "loop" ? <select aria-label="批量演出参数值" value={value} disabled={disabled} onChange={(event) => setValue(event.target.value)}><option value="">请选择</option><option value="true">开启</option><option value="false">关闭</option></select> : <input aria-label="批量演出参数值" list={parameter === "transitionAsset" ? "batch-transition-assets" : undefined} value={value} disabled={disabled} placeholder={parameter === "duration" || parameter === "fade" ? "300ms / 0.5s" : parameter === "volume" ? "0–1" : "输入单 token"} onChange={(event) => setValue(event.target.value)} />}{parameter === "transitionAsset" && <datalist id="batch-transition-assets">{assetIndex.assets.map((entry) => <option key={entry.assetId} value={entry.assetId}>{entry.displayName}</option>)}</datalist>}</label>}
          <button type="submit" disabled={!canApply}>原子应用 {changedCount} 项修改</button>
        </div>
      )}
      {statements.length >= 2 && sameCommand && valueValid && <div className="batch-direction__preflight" role="status" aria-live="polite">
        <span aria-label={`${changedCount} 将修改`}><strong>{changedCount}</strong> 将修改</span>
        <span aria-label={`${unchangedCount} 已一致`}><strong>{unchangedCount}</strong> 已一致</span>
        <span aria-label={`${conflictCount} 冲突`} className={conflictCount > 0 ? "is-conflict" : undefined}><strong>{conflictCount}</strong> 冲突</span>
      </div>}
      <small>{conflictCount > 0 ? "检测到重复参数；真实提交会整批拒绝，请先在 Script 中消除歧义。" : mode === "remove" ? "移除只影响所选参数，未知参数与原始排版保持不变。" : value.length > 0 && !valueValid ? "值未通过类型或资源索引校验。" : changedCount === 0 && valueValid && statements.length >= 2 ? "全部目标已经一致，不会创建空 revision。" : "任一目标失败则整批零写入。"}</small>
    </form>
  );
}

interface DirectionInsertPanelProps {
  readonly stageContext: DirectionStageContext;
  readonly insertionLabel: string;
  readonly command: DirectionCommand;
  readonly afterId: string;
  readonly assetIndex: AssetIndex;
  readonly assetReader?: AssetLibraryReader | null;
  readonly disabled: boolean;
  readonly createCommandId: () => string;
  readonly createEntityId: (prefix: "stmt" | "txt") => string;
  readonly dispatch: (action: StudioAction) => void;
  readonly onClose: () => void;
}

export function DirectionInsertPanel({ stageContext, insertionLabel, command, afterId, assetIndex, assetReader = null, disabled, createCommandId, createEntityId, dispatch, onClose }: DirectionInsertPanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel?.open) panel?.showModal();
    return () => { if (panel?.open) panel.close(); };
  }, []);
  const parameterLabels: Readonly<Record<string, string>> = { set: "切换", clear: "清除", show: "显示", hide: "隐藏", move: "移动", reset: "恢复默认", play: "播放", stop: "停止", pause: "暂停", resume: "继续", fade: "渐变", dissolve: "叠化", slide: "滑动", linear: "匀速", "ease-in": "缓入", "ease-out": "缓出", "ease-in-out": "缓入缓出" };
  const defaultAction = resolveDirectiveAction(command, undefined)!;
  const [action, setAction] = useState(defaultAction);
  const [asset, setAsset] = useState("");
  const [slot, setSlot] = useState(stageContext.newSlot);
  const [z, setZ] = useState("0");
  const [x, setX] = useState(command === "camera" ? "0" : "50");
  const [y, setY] = useState(command === "camera" ? "0" : "100");
  const [zoom, setZoom] = useState("1.15");
  const [rotation, setRotation] = useState("0");
  const [duration, setDuration] = useState("600ms");
  const [easing, setEasing] = useState("ease-in-out");
  const [transition, setTransition] = useState("");
  const [bus, setBus] = useState("bgm");
  const [loop,setLoop] = useState(true);
  const [volume, setVolume] = useState("0.6");
  const [notice, setNotice] = useState("");
  const [position, setPosition] = useState("center");
  const [template, setTemplate] = useState<DialogueTemplate>("adv");
  const compatibleAssets = compatibleDirectionAssets(command, assetIndex.assets);
  const assetRequired = directiveActionRequiresAsset(command, action);
  const moveActive = command === "show" && action === "move";
  const cameraMoveActive = command === "camera" && action === "move";
  const assetValid = !assetRequired || compatibleAssets.some((entry) => entry.assetId === asset);
  const slotValid = command !== "show" || SAFE_STAGE_SLOT.test(slot);
  const zNumber = Number(z);
  const zValid = command !== "show" || !assetRequired || Number.isInteger(zNumber) && zNumber >= MIN_STAGE_Z && zNumber <= MAX_STAGE_Z;
  const moveGeometryValid = !moveActive || [x, y].every((value) => /^\d+(?:\.\d+)?$/.test(value) && Number(value) >= MIN_STAGE_PERCENT && Number(value) <= MAX_STAGE_PERCENT);
  const cameraGeometryValid = !cameraMoveActive || [
    validOptionalStageNumber({ x }, "x", MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET),
    validOptionalStageNumber({ y }, "y", MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET),
    validOptionalStageNumber({ zoom }, "zoom", MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM),
    validOptionalStageNumber({ rotation }, "rotation", MIN_CAMERA_ROTATION, MAX_CAMERA_ROTATION)
  ].every(Boolean);
  const durationValid = command !== "camera" && !(command === "background" && transition.length > 0) || /^\d+(?:\.\d+)?(?:ms|s)$/.test(duration);
  const transitionValid = transition.length === 0 || (command === "background" ? isBackgroundTransition(transition) : (STAGE_TRANSITIONS as readonly string[]).includes(transition));
  const templateValid = command !== "textbox" || action === "reset" || isDialogueTemplate(template);
  const volumeValid = command !== "audio" || !assetRequired || normalizeAudioVolume(volume) !== null;
  const canSubmit = !disabled && assetValid && slotValid && zValid && moveGeometryValid && cameraGeometryValid && durationValid && transitionValid && templateValid && volumeValid;
  const commandLabel = command === "background" ? "背景" : command === "show" ? "角色" : command === "camera" ? "镜头" : command === "textbox" ? "文本框" : "音频";

  return (
    <dialog ref={dialog} className="entity-edit-dialog direction-create-dialog" aria-label={`添加${commandLabel}演出`} onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onClose();
    }}>
    <form className={`direction-insert direction-insert--${command}`} aria-label={`新增${commandLabel}演出`} onSubmit={(event) => {
      event.preventDefault();
      if (!canSubmit) return;
      const parameters: Record<string, string> = { action };
      if (assetRequired) parameters.asset = asset;
      if (command === "background" && transition.length > 0) {
        parameters.transition = transition;
        parameters.duration = duration;
      }
      if (command === "show") {
        parameters.slot = slot;
        if (assetRequired) { parameters.z = z; parameters.position = position; }
        if (moveActive) {
          parameters.x = x;
          parameters.y = y;
          parameters.transition = "slide";
          parameters.duration = "300ms";
          parameters.easing = easing;
        } else if (action === "hide") {
          parameters.transition = "fade";
          parameters.duration = "300ms";
        }
      }
      if (command === "audio") {
        parameters.bus = bus;
        if (assetRequired) {
          parameters.loop = String(loop);
          parameters.volume = normalizeAudioVolume(volume)!;
        }
      }
      if (command === "camera") {
        parameters.duration = duration;
        parameters.easing = easing;
        if (cameraMoveActive) Object.assign(parameters, { x, y, zoom, rotation });
      }
      if (command === "textbox" && action === "set") parameters.template = template;
      try { dispatch({ type: "insert-direction", commandId: createCommandId(), afterId, statementId: createEntityId("stmt"), command, parameters }); onClose(); }
      catch (error) { setNotice((error as Error).message); }
    }}>
      <div className="direction-insert__heading">
        <div><span className="entity-symbol"><StudioIcon name={command === "camera" ? "director" : "assets"} /></span><strong>新增{commandLabel}演出</strong></div>
        <button type="button" aria-label="关闭演出插入面板" onClick={onClose}>×</button>
      </div>
      <p className="direction-insertion-context">{insertionLabel}</p>
      <details><summary>技术信息</summary><p>插入位置：<code>{afterId}</code></p></details>
      <div className="direction-insert__fields">
        <label><span>动作</span><select aria-label="新增演出动作" value={action} disabled={disabled} onChange={(event) => { const next = event.target.value as typeof action; setAction(next); if (command === "show") setSlot(next === "show" ? stageContext.newSlot : stageContext.characters.length === 1 ? stageContext.characters[0]?.slot ?? "" : ""); }}>{directiveActionOptions(command).filter(value => value !== "motion" && value !== "effect").map((value) => <option key={value} value={value}>{directionActionLabel(command, value)}</option>)}</select></label>
        {assetRequired && <DirectionAssetPicker assets={compatibleAssets} value={asset} disabled={disabled} label="新增演出资源" reader={assetReader} onChange={setAsset} />}
        {command === "show" && <CharacterTargetFields context={stageContext} index={assetIndex} value={slot} action={action} disabled={disabled} label="新增角色槽位" onChange={setSlot} />}
        {command === "show" && assetRequired && <label><span>层级</span><input aria-label="新增角色层级" type="number" min={MIN_STAGE_Z} max={MAX_STAGE_Z} value={z} disabled={disabled} onChange={(event) => setZ(event.target.value)} /></label>}
        {command === "show" && assetRequired && <label><span>画面位置</span><select aria-label="新增角色位置" value={position} disabled={disabled} onChange={event => setPosition(event.target.value)}><option value="left">左侧</option><option value="center">中央</option><option value="right">右侧</option></select></label>}
        {moveActive && <><label><span>X（%）</span><input aria-label="新增移动水平位置" type="number" min={MIN_STAGE_PERCENT} max={MAX_STAGE_PERCENT} step="0.1" value={x} disabled={disabled} onChange={(event) => setX(event.target.value)} /></label><label><span>Y（%）</span><input aria-label="新增移动垂直位置" type="number" min={MIN_STAGE_PERCENT} max={MAX_STAGE_PERCENT} step="0.1" value={y} disabled={disabled} onChange={(event) => setY(event.target.value)} /></label><label><span>缓动</span><select aria-label="新增移动缓动" value={easing} disabled={disabled} onChange={(event) => setEasing(event.target.value)}>{STAGE_EASINGS.map((value) => <option key={value} value={value}>{parameterLabels[value] ?? value}</option>)}</select></label></>}
        {cameraMoveActive && <><label><span>偏移 X（%）</span><input aria-label="新增镜头水平偏移" type="number" min={MIN_CAMERA_OFFSET} max={MAX_CAMERA_OFFSET} step="0.1" value={x} disabled={disabled} onChange={(event) => setX(event.target.value)} /></label><label><span>偏移 Y（%）</span><input aria-label="新增镜头垂直偏移" type="number" min={MIN_CAMERA_OFFSET} max={MAX_CAMERA_OFFSET} step="0.1" value={y} disabled={disabled} onChange={(event) => setY(event.target.value)} /></label><label><span>倍率</span><input aria-label="新增镜头倍率" type="number" min={MIN_CAMERA_ZOOM} max={MAX_CAMERA_ZOOM} step="0.05" value={zoom} disabled={disabled} onChange={(event) => setZoom(event.target.value)} /></label><label><span>旋转</span><input aria-label="新增镜头旋转" type="number" min={MIN_CAMERA_ROTATION} max={MAX_CAMERA_ROTATION} step="0.1" value={rotation} disabled={disabled} onChange={(event) => setRotation(event.target.value)} /></label></>}
        {command === "background" && <><label><span>转场</span><select aria-label="新增背景转场" value={transition} disabled={disabled} onChange={(event) => setTransition(event.target.value)}><option value="">无</option>{BACKGROUND_TRANSITIONS.map((value) => <option key={value} value={value}>{parameterLabels[value] ?? value}</option>)}</select></label>{transition.length > 0 && <label><span>时长</span><input aria-label="新增背景转场时长" value={duration} disabled={disabled} onChange={(event) => setDuration(event.target.value)} /></label>}</>}
        {command === "camera" && <><label><span>时长</span><input aria-label="新增镜头时长" value={duration} disabled={disabled} onChange={(event) => setDuration(event.target.value)} /></label><label><span>缓动</span><select aria-label="新增镜头缓动" value={easing} disabled={disabled} onChange={(event) => setEasing(event.target.value)}>{STAGE_EASINGS.map((value) => <option key={value} value={value}>{parameterLabels[value] ?? value}</option>)}</select></label></>}
        {command === "audio" && <label><span>音轨</span><select aria-label="新增音频总线" value={bus} disabled={disabled} onChange={(event) => { const value = event.target.value; setBus(value); setLoop(value === "bgm" || value === "ambient"); }}><option value="voice">角色配音</option><option value="bgm">背景音乐</option><option value="sfx">音效</option><option value="ambient">环境声音</option></select></label>}
        {command === "audio" && assetRequired && <label><span>音量</span><input aria-label="新增音频音量" type="number" min="0" max="1" step="0.001" value={volume} disabled={disabled} onChange={event => setVolume(event.target.value)} /></label>}
        {command === 'audio' && assetRequired && <label><input type="checkbox" aria-label="循环播放音频" checked={loop} disabled={disabled} onChange={event=>setLoop(event.target.checked)}/>循环播放（适合背景音乐）</label>}
        {command === "textbox" && action === "set" && <label><span>模板</span><select aria-label="新增文本框模板" value={template} disabled={disabled} onChange={(event) => setTemplate(event.target.value as DialogueTemplate)}>{DIALOGUE_TEMPLATES.map((value) => <option key={value} value={value}>{value.toUpperCase()}</option>)}</select></label>}
      </div>
      {notice && <p role="alert">{notice}</p>}
      {!volumeValid && <p role="alert">音量需要在 0–1 之间，最多三位小数。</p>}
      {!assetValid && <small className="is-error">请选择适合当前演出的素材</small>}
      {!slotValid && <small className="is-error">槽位必须是稳定标识符</small>}
      {!zValid && <small className="is-error">层级必须是 {MIN_STAGE_Z}–{MAX_STAGE_Z} 的整数</small>}
      {!moveGeometryValid && <small className="is-error">移动位置必须在 0–100 之间</small>}
      {!cameraGeometryValid && <small className="is-error">镜头偏移 -100–100，倍率 0.5–3，旋转 -30–30</small>}
      {!durationValid && <small className="is-error">转场或镜头时长必须带 ms 或 s 单位</small>}
      <div className="direction-insert__actions"><span>添加后会自动选中新步骤，故事与预览同步更新</span><button type="submit" disabled={!canSubmit}>插入演出</button></div>
    </form>
    </dialog>
  );
}

interface StageKeyframeInsertPanelProps {
  readonly seed: StageMoveKeyframeSeed;
  readonly disabled: boolean;
  readonly createCommandId: () => string;
  readonly createEntityId: (prefix: "stmt" | "txt") => string;
  readonly dispatch: (action: StudioAction) => void;
  readonly onClose: () => void;
}

function StageKeyframeInsertPanel({ seed, disabled, createCommandId, createEntityId, dispatch, onClose }: StageKeyframeInsertPanelProps) {
  const [draft, setDraft] = useState(() => ({
    z: String(seed.z), x: String(seed.x), y: String(seed.y), scale: String(seed.scale), rotation: String(seed.rotation),
    anchorX: String(seed.anchorX), anchorY: String(seed.anchorY), duration: seed.duration, easing: seed.easing
  }));
  const plan = planStageMoveKeyframe(seed, draft);
  const set = (field: keyof typeof draft, value: string) => setDraft((current) => ({ ...current, [field]: value }));
  const message = plan.ok ? "将写入稳定 ID 的 @show action=move，并自动选中新步骤。" :
    plan.code === "NO_GEOMETRY_CHANGE" ? "请调整至少一个舞台几何值；不会创建空关键帧。" :
      plan.code === "INVALID_DURATION" ? "时长必须是正数，并使用 ms 或 s。" :
        plan.code === "INVALID_EASING" ? "请选择受支持的缓动曲线。" :
          "几何值超出舞台边界；位置 0–100、缩放 0.1–4、锚点 0–1。";
  return <form className="direction-insert keyframe-insert" aria-label="新增角色关键帧" onSubmit={(event) => {
    event.preventDefault();
    if (!plan.ok || disabled) return;
    dispatch({ type: "insert-direction", commandId: createCommandId(), afterId: seed.sourceStatementId, statementId: createEntityId("stmt"), command: "show", parameters: plan.parameters });
    onClose();
  }}>
    <div className="direction-insert__heading">
      <div><span className="track-command track-command--show">KF</span><strong>下一角色关键帧</strong></div>
      <button type="button" aria-label="关闭关键帧插入面板" onClick={onClose}>×</button>
    </div>
    <div className="keyframe-insert__path" aria-label="关键帧插入路径"><code>{seed.sourceStatementId}</code><span>→</span><strong>{seed.slot} · NEW KEYFRAME</strong></div>
    <div className="direction-insert__fields keyframe-insert__fields">
      <label><span>X（%）</span><input aria-label="关键帧水平位置" type="number" min={MIN_STAGE_PERCENT} max={MAX_STAGE_PERCENT} step="0.1" value={draft.x} disabled={disabled} onChange={(event) => set("x", event.target.value)} /></label>
      <label><span>Y（%）</span><input aria-label="关键帧垂直位置" type="number" min={MIN_STAGE_PERCENT} max={MAX_STAGE_PERCENT} step="0.1" value={draft.y} disabled={disabled} onChange={(event) => set("y", event.target.value)} /></label>
      <label><span>缩放</span><input aria-label="关键帧缩放" type="number" min={MIN_STAGE_SCALE} max={MAX_STAGE_SCALE} step="0.01" value={draft.scale} disabled={disabled} onChange={(event) => set("scale", event.target.value)} /></label>
      <label><span>旋转</span><input aria-label="关键帧旋转" type="number" min={MIN_STAGE_ROTATION} max={MAX_STAGE_ROTATION} step="0.1" value={draft.rotation} disabled={disabled} onChange={(event) => set("rotation", event.target.value)} /></label>
      <label><span>锚点 X</span><input aria-label="关键帧水平锚点" type="number" min={MIN_STAGE_ANCHOR} max={MAX_STAGE_ANCHOR} step="0.01" value={draft.anchorX} disabled={disabled} onChange={(event) => set("anchorX", event.target.value)} /></label>
      <label><span>锚点 Y</span><input aria-label="关键帧垂直锚点" type="number" min={MIN_STAGE_ANCHOR} max={MAX_STAGE_ANCHOR} step="0.01" value={draft.anchorY} disabled={disabled} onChange={(event) => set("anchorY", event.target.value)} /></label>
      <label><span>层级</span><input aria-label="关键帧层级" type="number" min={MIN_STAGE_Z} max={MAX_STAGE_Z} step="1" value={draft.z} disabled={disabled} onChange={(event) => set("z", event.target.value)} /></label>
      <label><span>时长</span><input aria-label="关键帧时长" value={draft.duration} disabled={disabled} onChange={(event) => set("duration", event.target.value)} /></label>
      <label className="keyframe-insert__easing"><span>缓动</span><select aria-label="关键帧缓动" value={draft.easing} disabled={disabled} onChange={(event) => set("easing", event.target.value)}>{STAGE_EASINGS.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
    </div>
    <p className={plan.ok ? "keyframe-insert__status" : "keyframe-insert__status is-error"} role="status">{message}</p>
    <div className="direction-insert__actions"><span>单一权威脚本 · 可撤销 · Preview/Runtime 同语义</span><button type="submit" disabled={disabled || !plan.ok}>插入关键帧</button></div>
  </form>;
}

function StageMotionPathPanel({ seed, disabled, createCommandId, createEntityId, dispatch, onClose }: StageKeyframeInsertPanelProps) {
  const [draft, setDraft] = useState<StageMotionPathDraft>(() => defaultStageMotionPathDraft(seed));
  const [activePoint, setActivePoint] = useState<keyof StageMotionPathDraft>("waypoint");
  const plan = planStageMotionPath(seed, draft);
  const setPoint = (point: keyof StageMotionPathDraft, field: keyof StageMotionPathDraft["waypoint"], value: string) => {
    setDraft((current) => ({ ...current, [point]: { ...current[point], [field]: value } }));
  };
  const plotted = (point: keyof StageMotionPathDraft) => ({
    x: Math.min(100, Math.max(0, Number(draft[point].x) || 0)),
    y: Math.min(100, Math.max(0, Number(draft[point].y) || 0))
  });
  const waypoint = plotted("waypoint");
  const destination = plotted("destination");
  const message = plan.ok ? "将原子写入两个连续、稳定 ID 的 Move 关键帧；路径本身不另存模型。" :
    plan.code === "EMPTY_FIRST_SEGMENT" ? "路径第一段不能停留在当前角色位置。" :
      plan.code === "EMPTY_SECOND_SEGMENT" ? "终点必须不同于路径点。" :
        plan.code === "INVALID_WAYPOINT" ? "路径点坐标、时长或缓动无效。" : "终点坐标、时长或缓动无效。";
  return <form className="direction-insert keyframe-insert motion-path-insert" aria-label="新增角色运动路径" onSubmit={(event) => {
    event.preventDefault();
    if (!plan.ok || disabled) return;
    const waypointId = createEntityId("stmt");
    const destinationId = createEntityId("stmt");
    dispatch({
      type: "p0-batch",
      commandId: createCommandId(),
      operations: [
        { kind: "insert", afterId: seed.sourceStatementId, node: { kind: "directive", command: "show", id: waypointId, argumentsRaw: stageMotionPathDirectiveArguments(plan.segments[0].parameters) } },
        { kind: "insert", afterId: waypointId, node: { kind: "directive", command: "show", id: destinationId, argumentsRaw: stageMotionPathDirectiveArguments(plan.segments[1].parameters) } }
      ],
      selectedStatementId: destinationId
    });
    onClose();
  }}>
    <div className="direction-insert__heading">
      <div><span className="track-command track-command--show">PATH</span><strong>两段角色运动路径</strong></div>
      <button type="button" aria-label="关闭运动路径面板" onClick={onClose}>×</button>
    </div>
    <div className="motion-path-editor">
      <svg
        viewBox="0 0 100 100"
        className="motion-path-editor__canvas"
        aria-label={`运动路径画布，当前编辑${activePoint === "waypoint" ? "路径点" : "终点"}`}
        onPointerDown={(event: ReactPointerEvent<SVGSVGElement>) => {
          if (disabled) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = Math.min(100, Math.max(0, (event.clientX - bounds.left) / bounds.width * 100));
          const y = Math.min(100, Math.max(0, (event.clientY - bounds.top) / bounds.height * 100));
          setPoint(activePoint, "x", x.toFixed(1));
          setPoint(activePoint, "y", y.toFixed(1));
        }}
      >
        <defs><linearGradient id="motion-path-gradient"><stop stopColor="#79e6ff"/><stop offset="0.5" stopColor="#c58cff"/><stop offset="1" stopColor="#ff75b7"/></linearGradient></defs>
        <path d={`M ${seed.x} ${seed.y} L ${waypoint.x} ${waypoint.y} L ${destination.x} ${destination.y}`} />
        <circle className="is-source" cx={seed.x} cy={seed.y} r="2.4" />
        <circle className={activePoint === "waypoint" ? "is-active" : ""} cx={waypoint.x} cy={waypoint.y} r="3" />
        <circle className={activePoint === "destination" ? "is-active" : ""} cx={destination.x} cy={destination.y} r="3" />
      </svg>
      <div className="motion-path-editor__legend"><span>START {seed.x}/{seed.y}</span><strong>{seed.slot}</strong><small>点击画布设置当前节点</small></div>
    </div>
    <div className="motion-path-points">
      {(["waypoint", "destination"] as const).map((point, index) => <fieldset key={point} data-active={activePoint === point}>
        <legend><button type="button" aria-pressed={activePoint === point} onClick={() => setActivePoint(point)}>{index === 0 ? "01 · 路径点" : "02 · 终点"}</button></legend>
        <label><span>X（%）</span><input aria-label={`${index === 0 ? "路径点" : "终点"}水平位置`} type="number" min={0} max={100} step="0.1" value={draft[point].x} disabled={disabled} onFocus={() => setActivePoint(point)} onChange={(event) => setPoint(point, "x", event.target.value)} /></label>
        <label><span>Y（%）</span><input aria-label={`${index === 0 ? "路径点" : "终点"}垂直位置`} type="number" min={0} max={100} step="0.1" value={draft[point].y} disabled={disabled} onFocus={() => setActivePoint(point)} onChange={(event) => setPoint(point, "y", event.target.value)} /></label>
        <label><span>时长</span><input aria-label={`${index === 0 ? "路径点" : "终点"}移动时长`} value={draft[point].duration} disabled={disabled} onFocus={() => setActivePoint(point)} onChange={(event) => setPoint(point, "duration", event.target.value)} /></label>
        <label><span>缓动</span><select aria-label={`${index === 0 ? "路径点" : "终点"}缓动`} value={draft[point].easing} disabled={disabled} onFocus={() => setActivePoint(point)} onChange={(event) => setPoint(point, "easing", event.target.value)}>{STAGE_EASINGS.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      </fieldset>)}
    </div>
    <p className={plan.ok ? "keyframe-insert__status" : "keyframe-insert__status is-error"} role="status">{message}</p>
    <div className="direction-insert__actions"><span>一次事务 · 两个 Canonical Move · Runtime/Preview 同语义</span><button type="submit" disabled={disabled || !plan.ok}>创建运动路径</button></div>
  </form>;
}

function StageBezierPathPanel({ seed, disabled, createCommandId, createEntityId, dispatch, onClose }: StageKeyframeInsertPanelProps) {
  const [draft, setDraft] = useState<StageBezierPathDraft>(() => defaultStageBezierPathDraft(seed));
  const [activePoint, setActivePoint] = useState<"control1" | "control2" | "destination">("destination");
  const plan = planStageBezierPath(seed, draft);
  const set = (field: keyof StageBezierPathDraft, value: string) => setDraft((current) => ({ ...current, [field]: value }));
  const point = (x: string, y: string) => ({ x: Math.min(100, Math.max(0, Number(x) || 0)), y: Math.min(100, Math.max(0, Number(y) || 0)) });
  const control1 = point(draft.control1X, draft.control1Y);
  const control2 = point(draft.control2X, draft.control2Y);
  const destination = point(draft.x, draft.y);
  const message = plan.ok ? "将写入一个稳定 ID 的 Move；空间贝塞尔与时间缓动相互独立。" :
    plan.code === "INVALID_CONTROL_POINT" ? "两个控制点都必须位于 0–100 的舞台范围。" :
      plan.code === "INVALID_DESTINATION" ? "终点必须位于 0–100 的舞台范围。" :
        plan.code === "EMPTY_PATH" ? "终点不能与当前角色位置相同。" : "时长或缓动无效。";
  const selectPoint = (next: typeof activePoint, x: number, y: number) => {
    setActivePoint(next);
    if (next === "control1") { set("control1X", x.toFixed(1)); set("control1Y", y.toFixed(1)); }
    else if (next === "control2") { set("control2X", x.toFixed(1)); set("control2Y", y.toFixed(1)); }
    else { set("x", x.toFixed(1)); set("y", y.toFixed(1)); }
  };
  return <form className="direction-insert keyframe-insert motion-path-insert bezier-path-insert" aria-label="新增贝塞尔角色路径" onSubmit={(event) => {
    event.preventDefault();
    if (!plan.ok || disabled) return;
    dispatch({ type: "insert-direction", commandId: createCommandId(), afterId: seed.sourceStatementId, statementId: createEntityId("stmt"), command: "show", parameters: plan.parameters });
    onClose();
  }}>
    <div className="direction-insert__heading">
      <div><span className="track-command track-command--show">BÉZIER</span><strong>三次贝塞尔角色路径</strong></div>
      <button type="button" aria-label="关闭贝塞尔路径面板" onClick={onClose}>×</button>
    </div>
    <div className="motion-path-editor">
      <svg viewBox="0 0 100 100" className="motion-path-editor__canvas" aria-label={`贝塞尔路径画布，当前编辑${activePoint}`} onPointerDown={(event: ReactPointerEvent<SVGSVGElement>) => {
        if (disabled) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        selectPoint(activePoint, Math.min(100, Math.max(0, (event.clientX - bounds.left) / bounds.width * 100)), Math.min(100, Math.max(0, (event.clientY - bounds.top) / bounds.height * 100)));
      }}>
        <defs><linearGradient id="bezier-path-gradient"><stop stopColor="#67e8f9"/><stop offset="0.5" stopColor="#a78bfa"/><stop offset="1" stopColor="#fb7185"/></linearGradient></defs>
        <g className="bezier-guides"><path d={`M ${seed.x} ${seed.y} L ${control1.x} ${control1.y}`} /><path d={`M ${destination.x} ${destination.y} L ${control2.x} ${control2.y}`} /></g>
        <path className="bezier-curve" d={`M ${seed.x} ${seed.y} C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${destination.x} ${destination.y}`} />
        <circle className="is-source" cx={seed.x} cy={seed.y} r="2.4" />
        <circle className={activePoint === "control1" ? "is-active is-control" : "is-control"} cx={control1.x} cy={control1.y} r="2.7" />
        <circle className={activePoint === "control2" ? "is-active is-control" : "is-control"} cx={control2.x} cy={control2.y} r="2.7" />
        <circle className={activePoint === "destination" ? "is-active" : ""} cx={destination.x} cy={destination.y} r="3" />
      </svg>
      <div className="motion-path-editor__legend"><span>START {seed.x}/{seed.y}</span><strong>{seed.slot}</strong><small>选择节点后点击画布定位</small></div>
    </div>
    <div className="bezier-path-fields">
      {(["control1", "control2", "destination"] as const).map((name, index) => {
        const xKey = name === "control1" ? "control1X" : name === "control2" ? "control2X" : "x";
        const yKey = name === "control1" ? "control1Y" : name === "control2" ? "control2Y" : "y";
        const label = name === "destination" ? "终点" : `控制点 ${index + 1}`;
        return <fieldset key={name} data-active={activePoint === name}><legend><button type="button" aria-pressed={activePoint === name} onClick={() => setActivePoint(name)}>{label}</button></legend>
          <label><span>X</span><input aria-label={`贝塞尔${label} X`} type="number" min="0" max="100" step="0.1" value={draft[xKey]} onFocus={() => setActivePoint(name)} onChange={(event) => set(xKey, event.target.value)} /></label>
          <label><span>Y</span><input aria-label={`贝塞尔${label} Y`} type="number" min="0" max="100" step="0.1" value={draft[yKey]} onFocus={() => setActivePoint(name)} onChange={(event) => set(yKey, event.target.value)} /></label>
        </fieldset>;
      })}
      <label><span>时长</span><input aria-label="贝塞尔移动时长" value={draft.duration} onChange={(event) => set("duration", event.target.value)} /></label>
      <label><span>时间缓动</span><select aria-label="贝塞尔时间缓动" value={draft.easing} onChange={(event) => set("easing", event.target.value)}>{STAGE_EASINGS.map((value) => <option key={value}>{value}</option>)}</select></label>
    </div>
    <p className={plan.ok ? "keyframe-insert__status" : "keyframe-insert__status is-error"} role="status">{message}</p>
    <div className="direction-insert__actions"><span>单一 Canonical Move · Canvas/Runtime 同语义</span><button type="submit" disabled={disabled || !plan.ok}>创建贝塞尔路径</button></div>
  </form>;
}

function isCharacterMoveCue(statement: StoryStatement): boolean {
  if (statement.kind !== "direction" || statement.command !== "show") return false;
  const inspected = inspectDirectiveArguments(statement.summary);
  return inspected.duplicateKeys.length === 0 && inspected.positional.length === 0 && resolveDirectiveAction("show", inspected.parameters.action) === "move";
}

interface SequenceInspectorProps { readonly statement: Exclude<StoryStatement,{readonly kind:"dialogue"|"narration"|"direction"|"choice"}>;readonly disabled:boolean;readonly onDirtyChange:(dirty:boolean)=>void;readonly characterIds:readonly string[];readonly targetNames:Readonly<Record<string,string>>;readonly targetIds:readonly string[];readonly variableNames:Readonly<Record<string,string>>;readonly variableIds:readonly string[];readonly variableTypes:Readonly<Record<string,"boolean"|"number"|"string">>;readonly createCommandId:()=>string;readonly dispatch:(action:StudioAction)=>void; }
function SequenceInspector({statement,disabled,onDirtyChange,targetNames,targetIds,variableIds,variableNames,variableTypes,createCommandId,dispatch}:SequenceInspectorProps){
  const form = useRef<HTMLFormElement>(null);
  const baseline = useRef("");
  const [dirty, setDirty] = useState(false);
  const [resetSerial, setResetSerial] = useState(0);
  const [error, setError] = useState("");
  const signature = (overrides: Readonly<Record<string,string>> = {}) => form.current ? JSON.stringify([...new FormData(form.current).entries()].map(([key, value]) => [key, overrides[key] ?? value])) : "";
  const markDirty = (overrides: Readonly<Record<string,string>> = {}) => { const next = signature(overrides) !== baseline.current; setDirty(next); onDirtyChange(next); setError(""); };
  useEffect(() => { form.current?.reset(); baseline.current = signature(); setDirty(false); onDirtyChange(false); setError(""); }, [statement, resetSerial]);
  useEffect(() => () => onDirtyChange(false), []);
  if(statement.kind==="return")return <div className="readonly-step">返回调用方；该语句没有可编辑参数。</div>;
  const submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const data=new FormData(event.currentTarget),value=(name:string)=>String(data.get(name)??"").trim();let patch:Readonly<Record<string,unknown>>={};
    if (disabled) return;
    if (statement.kind === "set" || statement.kind === "condition") {
      const symbols: Readonly<Record<string, ExpressionValueType>> = Object.fromEntries(variableIds.map(id => [id, variableTypes[id] ?? "unknown"]));
      const problem = expressionProblem(value("expression"), symbols, statement.kind === "condition" ? "boolean" : variableTypes[value("variable")] ?? "unknown");
      if (problem) { setError(problem); return; }
    }
    if(statement.kind==="label")patch={name:value("name")};
    else if(statement.kind==="jump"||statement.kind==="call")patch={targetLabel:value("target")};
    else if(statement.kind==="set")patch={variable:value("variable"),expressionRaw:value("expression")};
    else if(statement.kind==="condition")patch={expressionRaw:value("expression"),targetLabel:value("target")};
    else if(statement.kind==="wait")patch={durationRaw:value("duration")};
    else patch={nameRaw:JSON.stringify(value("ending"))};
    dispatch({type:"p0-update",commandId:createCommandId(),statementId:statement.id,patch});
  };
  return <form key={`${statement.id}:${statementLabel(statement)}:${resetSerial}`} ref={form} onChange={() => markDirty()} className="sequence-inspector" aria-label={`${statementKindLabel(statement)}类型化参数`} onSubmit={submit}>
    {statement.kind==="label"&&<label><span>标签稳定名</span><input name="name" defaultValue={statement.name} required pattern="[A-Za-z_][A-Za-z0-9_.-]*" disabled={disabled}/></label>}
    {(statement.kind==="jump"||statement.kind==="call")&&<label><span>接下来进入</span><select name="target" defaultValue={statement.targetLabel} disabled={disabled}>{[...new Set([statement.targetLabel,...targetIds])].map((id)=><option key={id} value={id}>{targetNames[id] ?? `失效目标 · ${id}`}</option>)}</select></label>}
    {statement.kind === "set" && <VariableAssignmentFields variable={statement.variable} expression={statement.expression} variableIds={variableIds} variableNames={variableNames} variableTypes={variableTypes} disabled={disabled} onDraftChange={(expression, variable) => markDirty({ expression, variable })} />}
    {statement.kind==="condition"&&<><ConditionExpressionFields expression={statement.expression} variableIds={variableIds} variableNames={variableNames} variableTypes={variableTypes} disabled={disabled} onDraftChange={expression => markDirty({ expression })}/><label><span>成立时目标</span><select name="target" defaultValue={statement.targetLabel} disabled={disabled}>{[...new Set([statement.targetLabel,...targetIds])].map((id)=><option key={id} value={id}>{targetNames[id] ?? `失效目标 · ${id}`}</option>)}</select></label><small className="condition-flow-hint">条件成立时进入所选场景或标签；不成立时继续下一个步骤。</small></>}
    {statement.kind==="wait"&&<label><span>等待时长</span><input name="duration" defaultValue={statement.duration} required pattern="[0-9]+(?:\.[0-9]+)?(?:ms|s)" disabled={disabled}/></label>}
    {statement.kind==="end"&&<label><span>结局名称</span><input name="ending" defaultValue={statement.endingName} required disabled={disabled}/></label>}
    <button type="submit" disabled={disabled}>应用修改</button>{dirty && <button type="button" onClick={() => { setResetSerial(value => value + 1); setDirty(false); onDirtyChange(false); }}>放弃修改</button>}<small>{dirty ? "参数有未应用的修改。请先应用或放弃，再切换场景或添加内容。" : "应用修改后，故事和预览会同步更新。"}</small>{error && <p role="alert">{error}</p>}
  </form>;
}

function SequenceView({
  stagePresetRequest,
  onCloseStagePreset,
  editingShortcutsEnabled = true,
  session,
  dispatch,
  createCommandId,
  createEntityId,
  onInputDirtyChange,
  assetIndex,
  assetReader = null,
  inputDirty,
  variableIds,
  variableDefaults,
  variableTypes,
  variableNames,
  variableDisplayNames,
  requestedFocusStatementId,
  requestedStepEdit,
  skinTakeMemory,
  onRequestedFocusHandled,
  runtimeRouteTrace,
  stageExpanded = true,
  onEditItemCommand,
  onCreateEntity,
  onApplyBranchScenes,
  canonicalProject,
  onMotionProjectChange,
  onImportStageTexture,
  onImportPerformanceAsset,
  onSaveLayeredPortrait,
  onSaveExternalPortrait,
  onImportCharacterBundle,
  onImportStorySkin,
  onImportReadingFont
}: SequenceViewProps) {
  const scene = findScene(session.project, session.activeSceneId);
  const choiceAppearance=canonicalProject?readWebPlayerAppearance(canonicalProject) ?? DEFAULT_WEB_PLAYER_APPEARANCE:DEFAULT_WEB_PLAYER_APPEARANCE;
  const selected = findStatement(session.project, scene.id, session.selectedStatementId);
  const stagePreset = stagePresetRequest?.sceneId === scene.id ? stagePresetRequest : undefined;
  const characterStagePreset = stagePreset?.kind === "character" ? stagePreset : undefined;
  const backgroundStagePreset = stagePreset?.kind === "background" ? stagePreset : undefined;
  const groupStagePreset = stagePreset?.kind === "character-group" ? stagePreset : undefined;
  useEffect(() => {
    if (!groupStagePreset) return;
    onInputDirtyChange(true);
    return () => onInputDirtyChange(false);
  }, [groupStagePreset, onInputDirtyChange]);
  const motionStatementId = characterStagePreset?.statementId ?? selected.id;
  const backgroundStatementId = backgroundStagePreset?.statementId ?? selected.id;
  const selectedIndex = scene.statements.findIndex((statement) => statement.id === selected.id);
  const previousAnchor =
    selectedIndex <= 1 ? scene.id : (scene.statements[selectedIndex - 2]?.id ?? scene.id);
  const nextStatement = scene.statements[selectedIndex + 1];
  const pendingDraft = hasPendingDraft(session);
  const [insertCommand, setInsertCommand] = useState<DirectionCommand | null>(null);
  const [textBatchOpen, setTextBatchOpen] = useState(false);
  const [createChoiceOpen,setCreateChoiceOpen]=useState(false);
  const [statementEditorOpen, setStatementEditorOpen] = useState(false);
  const [writerToolsOpen, setWriterToolsOpen] = useState(false);
  const [sceneTimelineOpen,setSceneTimelineOpen]=useState(false);
  const sceneTimelineTrigger=useRef<HTMLButtonElement>(null);
  const openSceneTimeline=(trigger:HTMLButtonElement)=>{
    sceneTimelineTrigger.current=trigger;
    setSceneTimelineOpen(true);
  };
  const closeSceneTimeline=()=>{
    setSceneTimelineOpen(false);
    requestAnimationFrame(()=>sceneTimelineTrigger.current?.focus({preventScroll:true}));
  };
  const [writerToolsPage, setWriterToolsPage] = useState<"structure" | "performance" | "timeline">("structure");
  const [directorToolsOpen, setDirectorToolsOpen] = useState(false);
  const [directorToolPage, setDirectorToolPage] = useState<"commands" | "search">("commands");
  const directorSearchInput = useRef<HTMLInputElement>(null);
  const [directorBatchOpen, setDirectorBatchOpen] = useState(false);
  const directorToolsTrigger = useRef<HTMLButtonElement>(null);
  const statementEditorTrigger = useRef<HTMLButtonElement | null>(null);
  const writerToolsTrigger = useRef<HTMLButtonElement | null>(null);
  const [motionPresetOpen, setMotionPresetOpen] = useState(false);
  const [cameraEffectOpen, setCameraEffectOpen] = useState(false);
  const [performanceOpen,setPerformanceOpen]=useState(false),[performanceDirty,setPerformanceDirty]=useState(false);
  const [backgroundEffectOpen, setBackgroundEffectOpen] = useState(false);
  const [stageEffectOpen,setStageEffectOpen]=useState(false);
  const [motionObjectId, setMotionObjectId] = useState<string | undefined>();
  const [keyframeInsertOpen, setKeyframeInsertOpen] = useState(false);
  const [motionPathOpen, setMotionPathOpen] = useState(false);
  const [bezierPathOpen, setBezierPathOpen] = useState(false);
  const [draggedDirectionId, setDraggedDirectionId] = useState<string | null>(null);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedDirectionIds, setSelectedDirectionIds] = useState<readonly string[]>([]);
  const [rangeAnchorId, setRangeAnchorId] = useState<string | null>(null);
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const [readingCustomization,setReadingCustomization]=useState<{scope:WebReadingLineScope;text:string;mode?:"speaker"}|null>(null),readingCustomizationReturn=useRef<HTMLButtonElement|null>(null);
  const [readingAppearanceHistory,setReadingAppearanceHistory]=useState<{before:WebPlayerAppearance;after:WebPlayerAppearance;beforeVariables?:VariableDocument;afterVariables?:VariableDocument;applied:boolean;kind?:"speaker"|"batch"}|null>(null);
  const [readingEventOpen,setReadingEventOpen]=useState(false),[readingEventHistory,setReadingEventHistory]=useState<{before:{appearance:WebPlayerAppearance;variables:CanonicalProject['variables']};after:{appearance:WebPlayerAppearance;variables:CanonicalProject['variables']};scripts:string;applied:boolean}|null>(null);
  const readingEventHistoryMatches=!!canonicalProject&&!!readingEventHistory&&JSON.stringify(canonicalProject.scripts)===readingEventHistory.scripts&&JSON.stringify([choiceAppearance,canonicalProject.variables])===JSON.stringify([readingEventHistory.applied?readingEventHistory.after.appearance:readingEventHistory.before.appearance,readingEventHistory.applied?readingEventHistory.after.variables:readingEventHistory.before.variables]);
  const [readingBatch,setReadingBatch]=useState<{scope:WebReadingLineScope;targets:readonly WebReadingLineScope[]}|null>(null);
  const readingHistoryLabel=readingAppearanceHistory?.kind==="speaker"?"默认演出":readingAppearanceHistory?.kind==="batch"?"批量演出":"本句演出";
  const ReadingCustomizer=readingCustomization?.mode==="speaker"?ReadingSpeakerCustomizer:ReadingLineCustomizer;
  const readingHistoryMatches=readingAppearanceHistory && JSON.stringify(choiceAppearance)===JSON.stringify(readingAppearanceHistory.applied?readingAppearanceHistory.after:readingAppearanceHistory.before)&&(!readingAppearanceHistory.afterVariables||JSON.stringify(canonicalProject?.variables)===JSON.stringify(readingAppearanceHistory.applied?readingAppearanceHistory.afterVariables:readingAppearanceHistory.beforeVariables));
  const closeReadingCustomization=()=>{setReadingCustomization(null);requestAnimationFrame(()=>readingCustomizationReturn.current?.isConnected && readingCustomizationReturn.current.focus({preventScroll:true}));};
  const [choiceCustomization,setChoiceCustomization]=useState<ChoiceObjectSelection|null>(null);
  const choiceCustomizationReturn=useRef<HTMLButtonElement|null>(null);
  const [choiceAppearanceHistory,setChoiceAppearanceHistory]=useState<{before:WebPlayerAppearance;after:WebPlayerAppearance;applied:boolean}|null>(null);
  const choiceHistoryMatches=choiceAppearanceHistory && JSON.stringify(choiceAppearance)===JSON.stringify(choiceAppearanceHistory.applied?choiceAppearanceHistory.after:choiceAppearanceHistory.before);
  const closeChoiceCustomization=()=>{setChoiceCustomization(null);requestAnimationFrame(()=>choiceCustomizationReturn.current?.isConnected && choiceCustomizationReturn.current.focus({preventScroll:true}));};
  type BranchLocation = { sceneId: string; statementId: string; optionId: string; focus?: "edit" };
  const [branchPath, setBranchPath] = useState<readonly BranchLocation[]>([]);
  const [branchReturnFocus, setBranchReturnFocus] = useState<BranchLocation | null>(null);
  const [focusSceneHeading, setFocusSceneHeading] = useState(false);
  const sceneHeading = useRef<HTMLHeadingElement>(null);
  const sequencePanel = useRef<HTMLElement>(null);
  const branchOrigin = branchPath.at(-1);
  const branchOriginScene = session.project.scenes.find(item => item.id === branchOrigin?.sceneId);
  const branchOriginChoice = branchOriginScene?.statements.find(item => item.id === branchOrigin?.statementId && item.kind === "choice");
  const branchOriginOption = branchOriginChoice?.kind === "choice" ? branchOriginChoice.options.find(option => option.id === branchOrigin?.optionId) : undefined;
  const [stageWindowStart, setStageWindowStart] = useState(0);
  const [stageSearchQuery, setStageSearchQuery] = useState("");
  const [activeStageSearchResult, setActiveStageSearchResult] = useState(0);
  const [pendingStageFocusId, setPendingStageFocusId] = useState<string | null>(null);
  const [sequenceInsertKind,setSequenceInsertKind]=useState<SequenceInsertKind>("dialogue");
  const [insertBefore,setInsertBefore]=useState(false);
  const [sequenceMultiSelect,setSequenceMultiSelect]=useState(false);
  const [sequenceSelectedIds,setSequenceSelectedIds]=useState<readonly string[]>([]);
  const [sequenceRangeAnchor,setSequenceRangeAnchor]=useState<string|null>(null);
  const [collapsedStatementIds,setCollapsedStatementIds]=useState<readonly string[]>([]);
  const [inspectorDirty, setInspectorDirty] = useState(false);
  const [pendingWritingFocusId, setPendingWritingFocusId] = useState<string | null>(null);
  const textStatements = scene.statements.filter(item => item.kind === "dialogue" || item.kind === "narration");
  const textPosition = textStatements.findIndex(item => item.id === selected.id);
  const selectedReadingScope=useMemo(()=>{const row=canonicalProject?.scripts[scene.id]?.statements.find(row=>row.id===selected.id && (row.kind==="dialogue" || row.kind==="narration"));return typeof row?.textId==="string"?{sceneId:scene.id,textId:row.textId}:undefined;},[canonicalProject?.scripts[scene.id],scene.id,selected.id]);
  const storySkinSource: StoryAppearanceSource | undefined = selectedReadingScope ? { kind: "line", scope: selectedReadingScope }
    : selected.kind === "choice" ? { kind: "choice", sceneId: scene.id, choiceId: selected.id } : undefined;
  const storySkinTake = useStorySkinTake(canonicalProject, assetReader, onImportStorySkin, storySkinSource, skinTakeMemory,
    onMotionProjectChange, pendingDraft || inspectorDirty);
  useEffect(()=>{onInputDirtyChange(inspectorDirty || performanceDirty || !!choiceCustomization || !!readingCustomization || !!readingBatch || readingEventOpen || storySkinTake.loading);},[!!choiceCustomization,!!readingCustomization,!!readingBatch,inspectorDirty,performanceDirty,readingEventOpen,storySkinTake.loading]);
  const takeLineSkin = storySkinTake.start && selectedReadingScope ? (trigger: HTMLButtonElement) => {
    const roles: WebReadingLookTarget[] = ["dialogue", "text", "indicator"];
    if (selected.kind === "dialogue") roles.splice(2, 0, "name");
    storySkinTake.start?.({ type: "line", scope: selectedReadingScope,
      objects: roles.map(target => ({ target, label: WEB_READING_OBJECT_LABELS[target] })) }, trigger);
  } : undefined;
  const stageWindow = createStageWindow(scene.statements.length, stageWindowStart);
  const visibleStatements = scene.statements.slice(stageWindow.start, stageWindow.end);
  const selectedInStageWindow = selectedIndex >= stageWindow.start && selectedIndex < stageWindow.end;
  const stageSearchIndex = useMemo(() => createStageSearchIndex(scene.statements), [scene.statements]);
  const stageSearch = useMemo(() => searchStageIndex(stageSearchIndex, stageSearchQuery), [stageSearchIndex, stageSearchQuery]);
  const resolvedStageSearchResult = Math.min(activeStageSearchResult, Math.max(0, stageSearch.matches.length - 1));
  const selectedSearchMatch = stageSearch.matches[resolvedStageSearchResult];
  const keyframeSeed = useMemo(() => deriveStageMoveKeyframeSeed(scene.statements, selectedIndex), [scene.statements, selectedIndex]);
  const runtimeCurrentStatementId = runtimeRouteTrace.active && runtimeRouteTrace.currentSceneId === scene.id
    ? runtimeRouteTrace.currentStatementId
    : null;
  const runtimeCurrentIndex = runtimeCurrentStatementId === null
    ? -1
    : scene.statements.findIndex((statement) => statement.id === runtimeCurrentStatementId);
  const stageTimeline = useMemo(() => projectStageTimeline(scene.statements), [scene.statements]);
  const timelineFollowsRuntime = runtimeCurrentIndex >= 0;
  const timelinePlayheadIndex = timelineFollowsRuntime ? runtimeCurrentIndex : selectedIndex;
  const timelinePlayheadCue = stageTimeline.cues[timelinePlayheadIndex];
  const syntaxNodes=activeSourceSession(session).committedDocument.nodes;
  const protectedTimelineIds=useMemo(()=>new Set(syntaxNodes.flatMap(node=>node.kind==='wait'&&node.trailingMetadata.trim()&&node.id?[node.id]:[])),[syntaxNodes]);
  const sequenceReferences={characterIds:session.project.characters.map((item)=>item.id),sceneIds:session.project.scenes.map((item)=>item.id),labelIds:syntaxNodes.flatMap((item)=>item.kind==="label"?[item.name]:[]),variableIds:[...new Set([...variableIds,...syntaxNodes.flatMap((item)=>item.kind==="set"?[item.variable]:[])])],assetIds:assetIndex.assets.map((item)=>item.assetId),...(variableDefaults ? {variableDefaults} : {}),...(variableTypes ? {variableTypes} : {})};
  const sequenceInsertRequirement = sequenceInsertKind === "dialogue" && sequenceReferences.characterIds.length === 0
    ? "还没有角色。先创建一位角色，就可以写对白。"
    : (sequenceInsertKind === "set" || sequenceInsertKind === "condition") && sequenceReferences.variableIds.length === 0
      ? "还没有变量。先创建变量，用来记录故事状态。"
      : null;
  const targetIds=[...new Set([...sequenceReferences.labelIds,...sequenceReferences.sceneIds])];
  const sceneTitleCounts = new Map<string, number>();
  for (const scene of session.project.scenes) sceneTitleCounts.set(scene.title, (sceneTitleCounts.get(scene.title) ?? 0) + 1);
  const targetNames:Readonly<Record<string,string>>=Object.fromEntries([
    ...session.project.scenes.map(item=>[item.id, `场景：${item.title}${(sceneTitleCounts.get(item.title) ?? 0) > 1 ? ` · ${item.id}` : ''}`]),
    ...sequenceReferences.labelIds.map(id=>[id, `当前场景标签：${id}`])
  ]);
  const selectedSequenceIds=sequenceMultiSelect?sequenceSelectedIds:[selected.id];
  const selectedReadingTargets=()=>canonicalProject?(canonicalProject.scripts[scene.id]?.statements ?? []).flatMap(row=>selectedSequenceIds.includes(String(row.id)) && (row.kind==="dialogue" || row.kind==="narration") && typeof row.textId==="string"?[{sceneId:scene.id,textId:row.textId}]:[]):[];
  const openReadingBatch=(trigger:HTMLButtonElement)=>{const targets=selectedReadingTargets(),scope=selectedReadingScope ?? targets[0];if(!scope)return;readingCustomizationReturn.current=trigger;setReadingBatch({scope,targets:sequenceMultiSelect?targets:[]});};
  const insertionAnchor=sequenceInsertionAnchor(scene.statements,scene.id,selected.id,insertBefore);
  const lastStep=scene.statements.at(-1);
  const branchEnding=lastStep?.kind==="end" &&
    (selected.id===lastStep.id || !insertBefore && scene.statements.at(-2)?.id===selected.id) ? lastStep : undefined;
  const applyBranchBatch = (action: Extract<StudioAction, { type: "p0-batch" }>, newScenes: readonly BranchSceneDraft[]) => {
    if (newScenes.length > 0) { onApplyBranchScenes(action, newScenes); return; }
    const candidate = reduceStudioSession(session, action);
    if (candidate.notice.tone === "error" || activeSourceSession(candidate).revision === activeSourceSession(session).revision)
      throw new Error(candidate.notice.detail);
    dispatch(action);
  };
  const insertPlan=(plan:ReturnType<typeof createSequenceInsertPlan>,readingCopies?:Extract<StudioAction,{type:"p0-batch"}>["readingCopies"])=>{const first=plan[0]?.node,selectedStatementId=first===undefined?undefined:first.kind==="dialogue"||first.kind==="narration"?first.statementId:first.id;dispatch({type:"p0-batch",commandId:createCommandId(),operations:plan.map((step)=>({kind:"insert" as const,afterId:step.afterId,node:step.node})),...(selectedStatementId===undefined?{}:{selectedStatementId}),...(readingCopies?{readingCopies}:{})});};
  const choiceChildren=(statement:StoryStatement)=>statement.kind==="choice"?statement.options.map((item)=>item.id):[];
  const requestSequenceInsert=()=>{
    if (inspectorDirty || sequenceMultiSelect) return;
    if(sequenceInsertKind==="choice")setCreateChoiceOpen(true);
    else if(sequenceInsertKind==='background'||sequenceInsertKind==='show'||sequenceInsertKind==='audio'||sequenceInsertKind==='camera'||sequenceInsertKind==='textbox') setInsertCommand(sequenceInsertKind);
    else {
      insertPlan(createSequenceInsertPlan(sequenceInsertKind,insertionAnchor,sequenceReferences,createEntityId));
      setWriterToolsOpen(false);
      setStatementEditorOpen(true);
    }
  };
  const duplicateSelected=()=>{const plan=duplicateSequencePlan(selected,insertionAnchor,createEntityId),node=plan[0]?.node;insertPlan(plan,selectedReadingScope && node && (node.kind==="dialogue" || node.kind==="narration") && typeof node.textId==="string"?[{from:selectedReadingScope,to:{sceneId:scene.id,textId:node.textId}}]:undefined);};
  const deleteSelected=()=>{const ids=scene.statements.filter((item)=>selectedSequenceIds.includes(item.id)).flatMap((item)=>[item.id,...choiceChildren(item)]);dispatch({type:"p0-batch",commandId:createCommandId(),operations:ids.map((statementId)=>({kind:"delete" as const,statementId}))});setSequenceSelectedIds([]);};
  const moveStatement=(statement:StoryStatement,direction:-1|1)=>{const afterId=sequenceMoveAfterId(scene.statements,scene.id,statement.id,direction);if(afterId===undefined)return;const operations=[{kind:"move" as const,statementId:statement.id,afterId}];if(statement.kind==="choice"){let anchor=statement.id;for(const option of statement.options){operations.push({kind:"move" as const,statementId:option.id,afterId:anchor});anchor=option.id;}}dispatch({type:"p0-batch",commandId:createCommandId(),operations,selectedStatementId:statement.id});};
  const moveSelected=(direction:-1|1)=>moveStatement(selected,direction);
  const canMoveDirectionLeft = !multiSelectMode && selected.kind === "direction" && selectedIndex > 0 && !pendingDraft;
  const canMoveDirectionRight = !multiSelectMode && selected.kind === "direction" && nextStatement !== undefined && nextStatement.kind !== "end" && !pendingDraft;
  const selectedDirections = scene.statements.filter(
    (statement): statement is Extract<StoryStatement, { readonly kind: "direction" }> =>
      statement.kind === "direction" && selectedDirectionIds.includes(statement.id)
  );
  const sceneDirections = scene.statements.filter(
    (statement): statement is Extract<StoryStatement, { readonly kind: "direction" }> => statement.kind === "direction"
  );
  const selectionPositions = scene.statements.flatMap((statement, index) =>
    selectedDirectionIds.includes(statement.id) ? [index + 1] : []
  );
  const moveDirection = (statementId: string, afterId: string) => dispatch({
    type: "move-direction",
    commandId: createCommandId(),
    statementId,
    afterId
  });
  const deleteDirection = (statementId: string) => dispatch({
    type: "delete-direction",
    commandId: createCommandId(),
    statementId
  });
  const jumpToStageSearchMatch = (match: StageSearchMatch | undefined) => {
    if (match === undefined || draggedDirectionId !== null) return;
    setDirectorToolsOpen(false);
    setStageWindowStart(revealStageIndex(stageWindow, match.index).start);
    setPendingStageFocusId(match.statementId);
    dispatch({ type: "select-statement", statementId: match.statementId });
  };
  const cycleStageSearchResult = (direction: -1 | 1) => {
    if (stageSearch.matches.length === 0 || draggedDirectionId !== null) return;
    const next = (activeStageSearchResult + direction + stageSearch.matches.length) % stageSearch.matches.length;
    setActiveStageSearchResult(next);
    if (!directorToolsOpen) jumpToStageSearchMatch(stageSearch.matches[next]);
  };
  const toggleMultiSelect = () => {
    const next = !multiSelectMode;
    setMultiSelectMode(next);
    setSelectedDirectionIds(next && selected.kind === "direction" ? [selected.id] : []);
    setRangeAnchorId(next && selected.kind === "direction" ? selected.id : null);
    setSelectionNotice(null);
  };
  const selectionFailureLabel = (code: "SELECTION_TARGET_NOT_FOUND" | "SELECTION_MIXED_COMMANDS" | "SELECTION_LIMIT") =>
    code === "SELECTION_MIXED_COMMANDS" ? "范围首尾必须是同一种演出类型；选择保持不变。" :
      code === "SELECTION_LIMIT" ? `选择超过 ${MAX_DIRECTIVE_BATCH_TARGETS} 个 Cue；未进行截断。` :
        "范围锚点已经失效；请重新点选起点。";
  const toggleDirectionSelection = (statementId: string, rangeRequested: boolean) => {
    if (rangeRequested && rangeAnchorId !== null) {
      const result = selectStageDirectionRange(sceneDirections, rangeAnchorId, statementId, MAX_DIRECTIVE_BATCH_TARGETS);
      if (!result.ok) {
        setSelectionNotice(selectionFailureLabel(result.error.code));
        return;
      }
      setSelectedDirectionIds(result.statementIds);
      setSelectionNotice(`已从范围锚点选择 ${result.statementIds.length} 个 @${result.command} Cue。`);
      return;
    }
    setRangeAnchorId(statementId);
    setSelectionNotice(null);
    setSelectedDirectionIds((current) => current.includes(statementId)
      ? current.filter((item) => item !== statementId)
      : [...current, statementId]);
  };
  useEffect(() => {
    setMultiSelectMode(false);
    setSelectedDirectionIds([]);
    setRangeAnchorId(null);
    setSelectionNotice(null);
    setStageWindowStart(revealStageIndex(createStageWindow(scene.statements.length, 0), selectedIndex).start);
    setStageSearchQuery("");
    setActiveStageSearchResult(0);
    setPendingStageFocusId(current => current === selected.id ? current : null);
    setSequenceMultiSelect(false);setSequenceSelectedIds([]);setSequenceRangeAnchor(null);setCollapsedStatementIds([]);
  }, [scene.id]);
  useLayoutEffect(() => {
    if (!stageExpanded && sequencePanel.current) sequencePanel.current.scrollTop = 0;
  }, [scene.id, stageExpanded]);
  useLayoutEffect(() => {
    if (!focusSceneHeading) return;
    sceneHeading.current?.focus();
    setFocusSceneHeading(false);
  }, [focusSceneHeading]);
  useEffect(() => { setKeyframeInsertOpen(false); }, [selected.id]);
  useEffect(() => {
    setActiveStageSearchResult(0);
  }, [stageSearchQuery, stageSearch.totalMatches]);
  useEffect(() => {
    setStageWindowStart((current) => revealStageIndex(
      createStageWindow(scene.statements.length, current),
      selectedIndex
    ).start);
  }, [scene.statements.length, selectedIndex]);
  useEffect(() => {
    if (runtimeCurrentIndex < 0) return;
    setStageWindowStart((current) => revealStageIndex(
      createStageWindow(scene.statements.length, current),
      runtimeCurrentIndex
    ).start);
  }, [scene.statements.length, runtimeCurrentIndex]);
  useEffect(() => {
    const valid = new Set(scene.statements.filter((statement) => statement.kind === "direction").map((statement) => statement.id));
    setSelectedDirectionIds((current) => current.filter((statementId) => valid.has(statementId)));
    setRangeAnchorId((current) => current !== null && valid.has(current) ? current : null);
  }, [scene.statements]);
  useLayoutEffect(() => {
    if (pendingStageFocusId === null || document.querySelector("dialog[open]")) return;
    const target = document.getElementById(`statement-card-${pendingStageFocusId}`);
    if (target instanceof HTMLElement) {
      target.focus();
      setPendingStageFocusId(null);
    }
  }, [pendingStageFocusId, selected.id, stageWindow.start]);
  useLayoutEffect(() => {
    // The fallback inspector is replaced when a bounded card window moves.
    // Focus only the final mounted input, not that temporary copy.
    if (pendingWritingFocusId !== selected.id || !selectedInStageWindow || (!stageExpanded && !statementEditorOpen)) return;
    const target = document.getElementById(`writing-text-${pendingWritingFocusId}`);
    if (target instanceof HTMLTextAreaElement) {
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: "nearest" });
      setPendingWritingFocusId(null);
    }
  }, [pendingWritingFocusId, selected.id, stageWindow.start, statementEditorOpen, stageExpanded]);
  useLayoutEffect(() => {
    if (requestedFocusStatementId === null || requestedFocusStatementId !== selected.id) return;
    setStageWindowStart(revealStageIndex(stageWindow, selectedIndex).start);
    if (requestedStepEdit) setStatementEditorOpen(true);
    if (requestedStepEdit === "step" && (selected.kind === "dialogue" || selected.kind === "narration")) setPendingWritingFocusId(requestedFocusStatementId);
    else if (typeof requestedStepEdit === "object") setBranchReturnFocus({
      sceneId: scene.id, statementId: requestedFocusStatementId, optionId: requestedStepEdit.optionId, focus: "edit",
    });
    else if (!requestedStepEdit) setPendingStageFocusId(requestedFocusStatementId);
    onRequestedFocusHandled();
  }, [requestedFocusStatementId, requestedStepEdit, selected.id, selectedIndex, stageExpanded]);
  useEffect(() => {
    if (!editingShortcutsEnabled) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229 || !event.altKey || pendingDraft || inspectorDirty || textBatchOpen || document.querySelector("dialog[open]")) return;
      const command = event.key === "1" ? "background" : event.key === "2" ? "show" : event.key === "3" ? "audio" : event.key === "4" ? "camera" : event.key === "5" ? "textbox" : null;
      if (command === null) return;
      event.preventDefault();
      setInsertCommand(command);
    };
    globalThis.addEventListener("keydown", shortcut);
    return () => globalThis.removeEventListener("keydown", shortcut);
  }, [editingShortcutsEnabled, pendingDraft, inspectorDirty, textBatchOpen]);
  useEffect(() => {
    if (!editingShortcutsEnabled || sequenceMultiSelect) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (!document.querySelector("dialog[open]") && !pendingDraft && !inspectorDirty && !textBatchOpen &&
        sequenceInsertRequirement === null && event.ctrlKey && event.key === "Enter") {
        event.preventDefault();
        requestSequenceInsert();
      }
    };
    globalThis.addEventListener("keydown", shortcut);
    return () => globalThis.removeEventListener("keydown", shortcut);
  }, [editingShortcutsEnabled, sequenceMultiSelect, pendingDraft, inspectorDirty, textBatchOpen, sequenceInsertKind,
    sequenceInsertRequirement, insertionAnchor, session.project, assetIndex]);

  const stepAppearanceHistory = <>
      {choiceAppearanceHistory && canonicalProject && onMotionProjectChange && <section className="choice-customization-history" aria-label="本项自定义历史"><strong>{choiceAppearanceHistory.applied?"已采用本项自定义":"已撤销本项自定义"}</strong><button type="button" disabled={!choiceHistoryMatches || !choiceAppearanceHistory.applied || !!choiceCustomization || inspectorDirty} onClick={()=>{onMotionProjectChange(applyWebPlayerAppearance(canonicalProject,choiceAppearanceHistory.before));setChoiceAppearanceHistory({...choiceAppearanceHistory,applied:false});}}>撤销本项自定义</button><button type="button" disabled={!choiceHistoryMatches || choiceAppearanceHistory.applied || !!choiceCustomization || inspectorDirty} onClick={()=>{onMotionProjectChange(applyWebPlayerAppearance(canonicalProject,choiceAppearanceHistory.after));setChoiceAppearanceHistory({...choiceAppearanceHistory,applied:true});}}>重做本项自定义</button><small>{choiceHistoryMatches?"只撤销最近一次自定义，刚写的文字和分支顺序保留；随后保存工程。":"外观已有其他调整，请在对应编辑入口继续修改。"}</small></section>}
      {readingAppearanceHistory && canonicalProject && onMotionProjectChange && <section className="choice-customization-history" aria-label={`${readingHistoryLabel}历史`}><strong>{`${readingAppearanceHistory.applied?"已采用":"已撤销"}${readingHistoryLabel}`}</strong><button type="button" disabled={!readingHistoryMatches || !readingAppearanceHistory.applied || !!readingCustomization || !!readingBatch || inspectorDirty} onClick={()=>{onMotionProjectChange(applyWebPlayerAppearance(readingAppearanceHistory.beforeVariables?{...canonicalProject,variables:readingAppearanceHistory.beforeVariables}:canonicalProject,readingAppearanceHistory.before));setReadingAppearanceHistory({...readingAppearanceHistory,applied:false});}}>{`撤销${readingHistoryLabel}`}</button><button type="button" disabled={!readingHistoryMatches || readingAppearanceHistory.applied || !!readingCustomization || !!readingBatch || inspectorDirty} onClick={()=>{onMotionProjectChange(applyWebPlayerAppearance(readingAppearanceHistory.afterVariables?{...canonicalProject,variables:readingAppearanceHistory.afterVariables}:canonicalProject,readingAppearanceHistory.after));setReadingAppearanceHistory({...readingAppearanceHistory,applied:true});}}>{`重做${readingHistoryLabel}`}</button><small>{readingHistoryMatches?"可撤销最近一次演出与方案库修改；当前正文保留，随后保存工程。":"外观已有其他调整，请重新进入本句编辑。"}</small></section>}
      {readingEventHistory&&canonicalProject&&onMotionProjectChange&&<section className="choice-customization-history" aria-label="条件演出历史"><strong>{readingEventHistory.applied?'已采用条件演出':'已撤销条件演出'}</strong><button type="button" disabled={!readingEventHistoryMatches||!readingEventHistory.applied||readingEventOpen||inspectorDirty} onClick={()=>{onMotionProjectChange(applyWebPlayerAppearance({...canonicalProject,variables:readingEventHistory.before.variables},readingEventHistory.before.appearance));setReadingEventHistory({...readingEventHistory,applied:false});}}>撤销条件演出与新变量</button><button type="button" disabled={!readingEventHistoryMatches||readingEventHistory.applied||readingEventOpen||inspectorDirty} onClick={()=>{onMotionProjectChange(applyWebPlayerAppearance({...canonicalProject,variables:readingEventHistory.after.variables},readingEventHistory.after.appearance));setReadingEventHistory({...readingEventHistory,applied:true});}}>重做条件演出与新变量</button></section>}
  </>;
  const selectedInspector = (<div className="inline-inspector">
        <div className="inspector-label-row">
          {selected.kind === "dialogue" ? (
            <label htmlFor={`writing-text-${selected.id}`}>对白内容</label>
          ) : (
            <span className="inspector-title">编辑{statementKindLabel(selected)}</span>
          )}
          <span className="step-type-label">{statementKindLabel(selected)}</span>
        </div>
        {(selected.kind === "dialogue" || selected.kind === "narration" || selected.kind === "choice") && storySkinTake.status}
        {(selected.kind==="narration" || selected.kind==="dialogue") && canonicalProject && onMotionProjectChange &&
          <ReadingStatusSettings key={`reading-status-${selected.id}`} project={canonicalProject} sceneId={scene.id} textId={selected.textId}
            disabled={pendingDraft || inspectorDirty || storySkinTake.disabled}
            onApply={updated=>onMotionProjectChange(updated,"阅读状态已更新，等待保存工程。")}/>}
        {selected.kind === "narration" && canonicalProject && onMotionProjectChange && <NarrationCardSettings key={`card-${selected.id}`}
          project={canonicalProject} sceneId={scene.id} textId={selected.textId} text={selected.text}
          reader={assetReader ?? null} findBackground={() => {
            const background = derivePreviewStagePlan(scene.statements, selectedIndex).background;
            return assetIndex.assets.find(asset => asset.assetId === background?.assetId);
          }}
          disabled={pendingDraft || inspectorDirty || storySkinTake.disabled}
          onApply={project => onMotionProjectChange(project, "旁白画面已更新，等待保存工程。")}/>}
        {selected.kind === "dialogue" || selected.kind === "narration" ? (
          <WritingTextInspector key={selected.id} statement={selected} characters={session.project.characters} disabled={pendingDraft || storySkinTake.disabled} onSkinTake={takeLineSkin} position={textPosition + 1} total={textStatements.length} onDirtyChange={dirty => { setInspectorDirty(dirty); onInputDirtyChange(dirty || performanceDirty || !!readingCustomization || !!readingBatch || readingEventOpen); }} onCustomizeEvents={canonicalProject&&onMotionProjectChange&&selectedReadingScope?trigger=>{readingCustomizationReturn.current=trigger;setReadingEventOpen(true);}:undefined} onCustomizeBatch={canonicalProject && onMotionProjectChange && selectedReadingScope?openReadingBatch:undefined} hasCustomPerformance={!!selectedReadingScope && !!choiceAppearance.skin?.readingLinePerformances?.some(row=>row.sceneId===selectedReadingScope.sceneId && row.textId===selectedReadingScope.textId)} hasSpeakerPerformance={!!choiceAppearance.skin?.readingSpeakerPerformances?.some(row=>row.speakerId===(selected.kind==="dialogue"?selected.speakerId:null))} onCustomizeSpeaker={canonicalProject && onMotionProjectChange && selectedReadingScope?(trigger,text)=>{readingCustomizationReturn.current=trigger;setReadingCustomization({scope:selectedReadingScope,text,mode:"speaker"});}:undefined} onCustomize={canonicalProject && onMotionProjectChange && selectedReadingScope?(trigger,text)=>{readingCustomizationReturn.current=trigger;setReadingCustomization({scope:selectedReadingScope,text});}:undefined}
            onCommit={text => {
              const action: StudioAction = selected.kind === "dialogue"
                ? { type: "patch-dialogue", commandId: createCommandId(), statementId: selected.id, text }
                : { type: "p0-update", commandId: createCommandId(), statementId: selected.id, patch: { textRaw: JSON.stringify(text) } };
              const candidate = reduceStudioSession(session, action);
              if (candidate.notice.tone === "error") return candidate.notice.detail;
              dispatch(action); return null;
            }}
            onEscapeWhenClean={() => { if (!inspectorDirty && !storySkinTake.loading) closeStatementEditor(); }}
            onSpeakerChange={speakerId => dispatch({ type: "p0-update", commandId: createCommandId(), statementId: selected.id, patch: { speakerId } })}
            onNavigate={direction => {
              const target = textStatements[textPosition + direction];
              if (!target) return;
              setPendingWritingFocusId(target.id);
              dispatch({ type: "select-statement", statementId: target.id });
            }}
          />
        ) : selected.kind === "direction" ? (
          <details key={selected.id} open={stageExpanded} className="step-properties"><summary>编辑演出 · {describeDirection(selected, assetIndex)}</summary>
          {selected.command==="camera"&&inspectDirectiveArguments(selected.summary).parameters.action==="effect"?<button type="button" disabled={pendingDraft} onClick={()=>setStageEffectOpen(true)}>调整舞台效果图层</button>:<DirectionInspector
            stageContext={directionStageContext(scene.statements, selectedIndex, session.project.scenes.flatMap(item => item.statements))}
            key={`${selected.id}:${selected.summary}`}
            statement={selected}
            assetIndex={assetIndex}
            disabled={pendingDraft}
            createCommandId={createCommandId}
            assetReader={assetReader}
            onDirtyChange={dirty => { setInspectorDirty(dirty); onInputDirtyChange(dirty); }}
            dispatch={action => {
              const candidate = reduceStudioSession(session, action);
              if (candidate.notice.tone === "error") throw new Error(candidate.notice.detail);
              dispatch(action);
            }}
          />
          }<details className="direction-source-details"><summary>查看脚本参数</summary><code>@{selected.command} {selected.summary}</code></details>
          </details>
        ) : selected.kind === "choice" ? <ChoiceInspector key={selected.id} statement={selected} scenes={session.project.scenes} project={canonicalProject} reader={assetReader} sceneId={scene.id} variables={session.project.variables ?? []} disabled={pendingDraft || storySkinTake.disabled} createId={createEntityId}
          onItemCommand={onEditItemCommand ? optionId => onEditItemCommand(selected.id, optionId) : undefined}
          onTestimonyChange={onMotionProjectChange ? project => onMotionProjectChange(project, "盘问操作已更新，等待保存工程。") : undefined}
          onInterjectionChange={onMotionProjectChange ? project => onMotionProjectChange(project, "选中后演出已更新，等待保存工程。") : undefined}
          onStageQuestionChange={onMotionProjectChange ? (project,sceneId) => onMotionProjectChange(project, "分支画面已更新，等待保存工程。",sceneId) : undefined}
          onBranchInvestigationChange={onMotionProjectChange ? project => onMotionProjectChange(project, "调查画面已更新，等待保存工程。") : undefined}
          onSkinTake={storySkinTake.start ? (options, trigger) => {
            storySkinTake.start?.({ type: "choice", objects: options.flatMap(option => {
              const scope = { sceneId: scene.id, choiceId: selected.id, optionId: option.id };
              return [{ target: "choice" as const, scope, label: option.label },
                { target: "choiceNumber" as const, scope, label: option.label + " · 编号" }];
            }) }, trigger);
          } : undefined} onDirtyChange={dirty => { setInspectorDirty(dirty); onInputDirtyChange(dirty || !!choiceCustomization); }} onCustomize={canonicalProject && onMotionProjectChange ? (optionId,trigger)=>{choiceCustomizationReturn.current=trigger;setChoiceCustomization({target:"choice",scope:{sceneId:scene.id,choiceId:selected.id,optionId}});}:undefined}
          returnOptionId={(stageExpanded || selectedInStageWindow) && branchReturnFocus?.sceneId === scene.id && branchReturnFocus.statementId === selected.id ? branchReturnFocus.optionId : undefined}
          returnFocus={branchReturnFocus?.focus}
          onReturnFocusHandled={() => setBranchReturnFocus(null)}
          onApply={(draft, newScenes = []) => applyBranchBatch({
            type: "p0-batch", commandId: createCommandId(), selectedStatementId: selected.id,
            operations: choiceEditOperations(selected, draft, [...sequenceReferences.sceneIds, ...newScenes.map(target => target.id)])
          }, newScenes)}
          onOpenTarget={(sceneId, optionId) => {
            setBranchPath(path => [...path, { sceneId: scene.id, statementId: selected.id, optionId }]);
            setFocusSceneHeading(true);
            setStatementEditorOpen(false);
            dispatch({ type: "select-scene", sceneId });
          }} /> : <SequenceInspector statement={selected} disabled={pendingDraft} onDirtyChange={dirty => { setInspectorDirty(dirty); onInputDirtyChange(dirty); }} characterIds={sequenceReferences.characterIds} targetIds={targetIds} targetNames={targetNames} variableIds={sequenceReferences.variableIds} variableNames={variableNames} variableTypes={variableTypes ?? {}} createCommandId={createCommandId} dispatch={dispatch}/>}
        {storySkinTake.history}
        {stepAppearanceHistory}
        <p className="field-help">
          点击下方步骤编辑内容。对白和旁白停止输入或失焦后自动应用；其他参数需应用或放弃修改。
        </p>
      </div>);
  const displayStatement = (statement: StoryStatement) => {
    if (statement.kind === "direction") return describeDirection(statement, assetIndex);
    let label = statementLabel(statement);
    for (const [id, name] of Object.entries(variableDisplayNames)) label = label.replaceAll(id, name);
    for (const asset of assetIndex.assets) label = label.replaceAll(asset.assetId, asset.displayName);
    if (statement.kind === "jump" || statement.kind === "call") label = session.project.scenes.find(item => item.id === statement.targetLabel)?.title ?? statement.targetLabel;
    return label;
  };
  const openWriterTools = (trigger: HTMLButtonElement) => {
    writerToolsTrigger.current = trigger;
    setWriterToolsPage("structure");
    setWriterToolsOpen(true);
  };
  const focusEditedCard = () => {
    const id = selected.id;
    requestAnimationFrame(() => {
      const card = document.getElementById(`statement-card-${id}`);
      if (card) card.focus({ preventScroll: true });
      else sceneHeading.current?.focus({ preventScroll: true });
    });
  };
  const closeStatementEditor = () => {
    setStatementEditorOpen(false);
    const trigger = statementEditorTrigger.current;
    statementEditorTrigger.current = null;
    if (trigger) requestAnimationFrame(() => {
      if (trigger.isConnected && !trigger.disabled) trigger.focus({ preventScroll: true });
      else focusEditedCard();
    });
    else focusEditedCard();
  };
  const closeWriterTools = () => {
    setWriterToolsOpen(false);
    requestAnimationFrame(() => writerToolsTrigger.current?.focus({ preventScroll: true }));
  };
  const selectSequenceCards = () => {
    if (!sequenceMultiSelect) {
      setSequenceMultiSelect(true);
      setSequenceSelectedIds([selected.id]);
      setSequenceRangeAnchor(selected.id);
    }
    setWriterToolsOpen(false);
    focusEditedCard();
  };
  const finishSequenceSelection = () => {
    setSequenceMultiSelect(false);
    setSequenceSelectedIds([]);
    setSequenceRangeAnchor(null);
    focusEditedCard();
  };
  const openDirectorStep = (trigger: HTMLButtonElement) => {
    statementEditorTrigger.current = trigger;
    setStatementEditorOpen(true);
  };
  const closeDirectorTools = () => {
    setDirectorToolsOpen(false);
    requestAnimationFrame(() => directorToolsTrigger.current?.focus({ preventScroll: true }));
  };
  useLayoutEffect(() => {
    if (stageExpanded && directorToolsOpen && directorToolPage === "search") directorSearchInput.current?.focus({ preventScroll: true });
  }, [stageExpanded, directorToolsOpen, directorToolPage]);
  const TrackTools = stageExpanded ? "div" : "details";
  const stageTrack = (
      <section key={stageExpanded ? "director" : "writer"} className="stage-track" aria-label="图形化演出轨道" data-window-size={stageWindow.size} data-rendered-statements={visibleStatements.length}>
        {(!stageExpanded || directorToolsOpen) && <WorkspaceDialog inline={!stageExpanded} title="添加与整理演出" location={scene.title} className="director-tools-dialog" onClose={closeDirectorTools}>
        <TrackTools className="director-tools">
          {!stageExpanded && <summary>添加与整理演出<span>背景、角色、镜头与运动</span></summary>}
          {stageExpanded && <div className="director-tools__sections" role="group" aria-label="演出工具分区">
            <button type="button" aria-pressed={directorToolPage === "commands"} onClick={() => setDirectorToolPage("commands")}>演出操作</button>
            <button type="button" aria-pressed={directorToolPage === "search"} onClick={() => setDirectorToolPage("search")}>定位步骤</button>
          </div>}
        {!stageExpanded || directorToolPage === "commands" ? <div className="stage-track__heading">
          <div className="stage-track__tools">
            <div className="stage-track__actions" aria-label="当前演出指令操作">
              <button type="button" aria-label="演出左移" disabled={!canMoveDirectionLeft} onClick={() => {
                if (selected.kind === "direction") moveDirection(selected.id, previousAnchor);
              }}>←</button>
              <button type="button" aria-label="演出右移" disabled={!canMoveDirectionRight} onClick={() => {
                if (selected.kind === "direction" && nextStatement !== undefined) moveDirection(selected.id, nextStatement.id);
              }}>→</button>
              <button type="button" aria-label="复制演出" disabled={multiSelectMode || selected.kind !== "direction" || pendingDraft} onClick={() => {
                if (selected.kind === "direction") dispatch({ type: "duplicate-direction", commandId: createCommandId(), statementId: selected.id, newStatementId: createEntityId("stmt") });
              }}>复制</button>
              <button type="button" aria-label={multiSelectMode ? "结束演出多选" : "开始演出多选"} aria-pressed={multiSelectMode} disabled={pendingDraft || inspectorDirty || (stageExpanded && sequenceMultiSelect)} onClick={() => { toggleMultiSelect(); if (stageExpanded) closeDirectorTools(); }}>{multiSelectMode ? `${selectedDirectionIds.length} 已选` : "多选"}</button>
              <button type="button" className="is-danger" aria-label="删除演出" disabled={multiSelectMode || selected.kind !== "direction" || pendingDraft} onClick={() => {
                if (selected.kind === "direction") deleteDirection(selected.id);
              }}>删除</button>
            </div>
            <div className="stage-track__insert" aria-label="新增演出指令">
              {([['background', '＋ 背景', 'Alt+1'], ['show', '＋ 角色', 'Alt+2'], ['audio', '＋ 音频', 'Alt+3'], ['camera', '＋ 镜头', 'Alt+4'], ['textbox', '＋ 文本框', 'Alt+5']] as const).map(([command, label, shortcut]) => <button key={command} type="button" aria-keyshortcuts={shortcut} disabled={pendingDraft || inspectorDirty} onClick={() => { setKeyframeInsertOpen(false); setMotionPathOpen(false); setBezierPathOpen(false); setInsertCommand(command); }}>{label}</button>)}
              <button type="button" className="stage-keyframe-button" disabled={pendingDraft || inspectorDirty || multiSelectMode || !keyframeSeed.ok} title={keyframeSeed.ok ? "从当前角色状态创建下一关键帧" : "请先选择舞台上有效的角色 Show 或 Move Cue"} onClick={() => { setInsertCommand(null); setMotionPathOpen(false); setBezierPathOpen(false); setKeyframeInsertOpen(true); }}>＋ 关键帧</button>
              <button type="button" className="stage-motion-path-button" disabled={pendingDraft || inspectorDirty || multiSelectMode || !keyframeSeed.ok} title={keyframeSeed.ok ? "从当前角色状态创建两段运动路径" : "请先选择舞台上有效的角色 Show 或 Move Cue"} onClick={() => { setInsertCommand(null); setKeyframeInsertOpen(false); setBezierPathOpen(false); setMotionPathOpen(true); }}>＋ 路径</button>
              <button type="button" className="stage-bezier-path-button" disabled={pendingDraft || inspectorDirty || multiSelectMode || !keyframeSeed.ok} title={keyframeSeed.ok ? "创建单一三次贝塞尔角色路径" : "请先选择舞台上有效的角色 Show 或 Move Cue"} onClick={() => { setInsertCommand(null); setKeyframeInsertOpen(false); setMotionPathOpen(false); setBezierPathOpen(true); }}>＋ 贝塞尔</button>
            </div>
          </div>
        </div> : null}
        {(!stageExpanded || directorToolPage === "search") && <form className="stage-search" role="search" aria-label="搜索当前场景步骤" data-has-query={stageSearch.query.length > 0} onSubmit={(event: FormEvent) => {
          event.preventDefault();
          jumpToStageSearchMatch(selectedSearchMatch);
        }}>
          <label htmlFor="stage-step-search">定位步骤</label>
          <div className="stage-search__input">
            <span aria-hidden="true">⌕</span>
            <input
              ref={directorSearchInput}
              id="stage-step-search"
              type="search"
              value={stageSearchQuery}
              placeholder="搜索步骤或对白"
              autoComplete="off"
              aria-controls="stage-search-results"
              aria-describedby="stage-search-status"
              onChange={(event) => setStageSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  cycleStageSearchResult(1);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  cycleStageSearchResult(-1);
                } else if (event.key === "Escape" && stageSearchQuery) {
                  event.preventDefault();
                  setStageSearchQuery("");
                }
              }}
            />
          </div>
          <output id="stage-search-status" aria-live="polite">
            {stageSearch.query.length === 0 ? "输入后搜索已提交场景" : stageSearch.totalMatches === 0 ? "没有匹配步骤" : `${resolvedStageSearchResult + 1} / ${stageSearch.totalMatches} 项`}
          </output>
          <div className="stage-search__nav" aria-label="搜索结果导航">
            <button type="button" aria-label="上一个搜索结果" disabled={stageSearch.matches.length === 0 || draggedDirectionId !== null} onClick={() => cycleStageSearchResult(-1)}>↑</button>
            <button type="submit" disabled={selectedSearchMatch === undefined || draggedDirectionId !== null}>跳转</button>
            <button type="button" aria-label="下一个搜索结果" disabled={stageSearch.matches.length === 0 || draggedDirectionId !== null} onClick={() => cycleStageSearchResult(1)}>↓</button>
          </div>
          {stageSearch.query.length > 0 && <div id="stage-search-results" className="stage-search__results" role="listbox" aria-label="当前场景搜索结果">
            {stageSearch.matches.map((match, resultIndex) => (
              <button
                type="button"
                role="option"
                aria-selected={resultIndex === resolvedStageSearchResult}
                disabled={draggedDirectionId !== null}
                key={match.statementId}
                onClick={() => {
                  setActiveStageSearchResult(resultIndex);
                  jumpToStageSearchMatch(match);
                }}
              >
                <span>#{match.index + 1}</span><strong>{match.label}</strong><code>{match.statementId}</code>
              </button>
            ))}
            {stageSearch.matches.length === 0 && <p>尝试输入 #65、stmt_… 或对白片段</p>}
            {stageSearch.truncated && <p>仅展示前 {stageSearch.matches.length} 项，结果总数仍完整统计。</p>}
          </div>}
          {pendingDraft && <small>当前 Script 草稿尚未提交；搜索继续使用最后一次有效场景。</small>}
        </form>}
        </TrackTools>
        </WorkspaceDialog>}
        <div className="stage-track__window" role="group" aria-label="演出轨道可视窗口" data-windowed={stageWindow.hasPrevious || stageWindow.hasNext}>
          <button type="button" aria-label="上一段演出步骤" disabled={!stageWindow.hasPrevious || draggedDirectionId !== null} onClick={() => setStageWindowStart(moveStageWindow(stageWindow, -1).start)}>← 上一段</button>
          <output aria-live="polite">步骤 {stageWindow.total === 0 ? 0 : stageWindow.start + 1}–{stageWindow.end} / {stageWindow.total}</output>
          <button type="button" aria-label="下一段演出步骤" disabled={!stageWindow.hasNext || draggedDirectionId !== null} onClick={() => setStageWindowStart(moveStageWindow(stageWindow, 1).start)}>下一段 →</button>
          <button type="button" aria-label="定位当前演出步骤" disabled={selectedInStageWindow || draggedDirectionId !== null} onClick={() => setStageWindowStart(revealStageIndex(stageWindow, selectedIndex).start)}>定位当前</button>
          <small>窗口外选择仍保留 · 拖放仅限当前窗口</small>
        </div>
        <div className="stage-timeline-transport" role="group" aria-label="时间线播放头" data-playhead-source={timelineFollowsRuntime ? "runtime" : "selection"}>
          <div>
            <span>{timelineFollowsRuntime ? "试玩" : "编辑"}</span>
            <strong>{formatStageTimelineTime(timelinePlayheadCue?.startMilliseconds ?? 0)}</strong>
            <small>{`第 ${timelinePlayheadIndex + 1} 步 · ${statementKindLabel(scene.statements[timelinePlayheadIndex] ?? selected)}`}</small>
          </div>
          <input
            type="range"
            aria-label="时间线播放头位置"
            min={0}
            max={Math.max(0, scene.statements.length - 1)}
            step={1}
            value={Math.max(0, timelinePlayheadIndex)}
            disabled={timelineFollowsRuntime || pendingDraft || scene.statements.length <= 1}
            onChange={(event) => {
              const statement = scene.statements[Number(event.target.value)];
              if (statement !== undefined) dispatch({ type: "select-statement", statementId: statement.id });
            }}
          />
          <output>{formatStageTimelineTime(timelinePlayheadCue?.startMilliseconds ?? 0)} / {formatStageTimelineTime(stageTimeline.totalDurationMilliseconds)}</output>
        </div>
        <div className="stage-track__scroll">
          <div className="stage-timeline-ruler stage-lane" aria-label="时间标尺">
            <span className="stage-lane__label">TIME</span>
            <div className="stage-lane__steps">
              {stageTimeline.cues.slice(stageWindow.start, stageWindow.end).map((cue) => (
                <button
                  type="button"
                  className={cue.statementIndex === timelinePlayheadIndex ? "stage-timeline-tick is-playhead" : "stage-timeline-tick"}
                  key={cue.statementId}
                  aria-label={`时间标记 ${formatStageTimelineTime(cue.startMilliseconds)}，步骤 ${cue.statementIndex + 1}`}
                  disabled={timelineFollowsRuntime || pendingDraft}
                  onClick={() => { if (!inspectorDirty) dispatch({ type: "select-statement", statementId: cue.statementId }); }}
                >
                  <span>{formatStageTimelineTime(cue.startMilliseconds)}</span>
                  <small>{cue.durationMilliseconds}ms</small>
                </button>
              ))}
            </div>
          </div>
          {(["background", "character", "camera", "audio", "text", "story"] as const)
            .filter(lane => !stageExpanded || visibleStatements.some(statement => stageTimelineLane(statement) === lane))
            .map((lane) => (
            <div className={`stage-lane stage-lane--${lane}`} key={lane}>
              <span className="stage-lane__label">{lane === "background" ? "背景" : lane === "character" ? "角色" : lane === "camera" ? "镜头" : lane === "audio" ? "音频" : lane === "text" ? "文本" : "故事"}</span>
              <div className="stage-lane__steps">
                {visibleStatements.map((statement, visibleIndex) => {
                  const index = stageWindow.start + visibleIndex;
                  return stageTimelineLane(statement) === lane ? (
                  <button
                    type="button"
                    key={statement.id}
                    draggable={statement.kind === "direction" && !pendingDraft && !multiSelectMode}
                    data-dragging={draggedDirectionId === statement.id ? "true" : undefined}
                    className={`${statement.id === selected.id ? "stage-cue is-active" : "stage-cue"}${selectedDirectionIds.includes(statement.id) ? " is-batch-selected" : ""}${index === timelinePlayheadIndex ? " is-playhead" : ""}`}
                    aria-label={`轨道步骤 ${index + 1}：${statementLabel(statement)}`}
                    aria-pressed={multiSelectMode && statement.kind === "direction" ? selectedDirectionIds.includes(statement.id) : undefined}
                    aria-keyshortcuts={statement.kind === "direction" ? multiSelectMode ? "Shift+Space" : "Alt+ArrowLeft Alt+ArrowRight Delete" : undefined}
                    onClick={(event) => {
                      if (inspectorDirty) return;
                      if (multiSelectMode && statement.kind === "direction") toggleDirectionSelection(statement.id, event.shiftKey);
                      else dispatch({ type: "select-statement", statementId: statement.id });
                    }}
                    onDoubleClick={stageExpanded && !multiSelectMode && !sequenceMultiSelect ? event => {
                      if (!inspectorDirty) openDirectorStep(event.currentTarget);
                    } : undefined}
                    onDragStart={(event) => {
                      if (statement.kind !== "direction" || pendingDraft) return;
                      setDraggedDirectionId(statement.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", statement.id);
                    }}
                    onDragEnd={() => setDraggedDirectionId(null)}
                    onDragOver={(event) => {
                      const carriesDirection = draggedDirectionId !== null || event.dataTransfer.types.includes("text/plain");
                      if (carriesDirection && draggedDirectionId !== statement.id) {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const sourceId = draggedDirectionId ?? event.dataTransfer.getData("text/plain");
                      setDraggedDirectionId(null);
                      if (sourceId.length > 0 && sourceId !== statement.id) moveDirection(sourceId, statement.id);
                    }}
                    onKeyDown={(event) => {
                      if (statement.kind !== "direction" || pendingDraft) return;
                      if (multiSelectMode) {
                        if (event.shiftKey && (event.key === " " || event.key === "Enter")) {
                          event.preventDefault();
                          toggleDirectionSelection(statement.id, true);
                          return;
                        }
                        if (event.key === "Delete" || event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) event.preventDefault();
                        return;
                      }
                      if (event.altKey && event.key === "ArrowLeft" && index > 0) {
                        event.preventDefault();
                        const anchor = index <= 1 ? scene.id : (scene.statements[index - 2]?.id ?? scene.id);
                        moveDirection(statement.id, anchor);
                      } else if (event.altKey && event.key === "ArrowRight" && scene.statements[index + 1] !== undefined && scene.statements[index + 1]?.kind !== "end") {
                        event.preventDefault();
                        moveDirection(statement.id, scene.statements[index + 1]!.id);
                      } else if (event.key === "Delete") {
                        event.preventDefault();
                        deleteDirection(statement.id);
                      }
                    }}
                  >
                    <span>{String(index + 1).padStart(2, "0")}</span><strong>{statement.kind === "direction" ? directionAssetName(statement, assetIndex) ?? `@${statement.command}` : statementKindLabel(statement)}</strong>{isCharacterMoveCue(statement) && <em className="stage-cue__keyframe">KF</em>}
                  </button>
                ) : <span className={`stage-cue stage-cue--empty${index === timelinePlayheadIndex ? " is-playhead" : ""}`} aria-hidden="true" key={`${statement.id}:empty`} />;
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
  );
  const batchPanel = multiSelectMode && <BatchDirectionPanel
        key={`${scene.id}:${selectedDirections[0]?.command ?? "empty"}:${selectedDirections.every((item) => item.command === selectedDirections[0]?.command) ? "same" : "mixed"}`}
        statements={selectedDirections}
        sceneDirections={sceneDirections}
        selectionPositions={selectionPositions}
        assetIndex={assetIndex}
        disabled={pendingDraft || inspectorDirty}
        createCommandId={createCommandId}
        dispatch={dispatch}
        onSelectSameCommand={() => {
          const command = selectedDirections[0]?.command;
          if (command === undefined) return;
          const ids = sceneDirections.filter((statement) => statement.command === command).map((statement) => statement.id);
          if (ids.length <= MAX_DIRECTIVE_BATCH_TARGETS) {
            setSelectedDirectionIds(ids);
            setSelectionNotice(`已选择本场景全部 ${ids.length} 个 @${command} Cue。`);
          }
        }}
        onClearSelection={() => {
          setSelectedDirectionIds([]);
          setRangeAnchorId(null);
          setSelectionNotice("已清空选择；权威脚本没有变化。");
        }}
        onSelectLane={(command) => {
          const result = selectStageDirectionLane(sceneDirections, command, MAX_DIRECTIVE_BATCH_TARGETS);
          if (!result.ok) {
            setSelectionNotice(selectionFailureLabel(result.error.code));
            return;
          }
          setSelectedDirectionIds(result.statementIds);
          setRangeAnchorId(result.statementIds[0] ?? null);
          setSelectionNotice(result.statementIds.length === 0 ? "该轨道没有 Cue；选择已清空。" : `已选择该轨道全部 ${result.statementIds.length} 个 Cue。`);
        }}
        onFillRange={() => {
          const selectedInScene = sceneDirections.filter((statement) => selectedDirectionIds.includes(statement.id));
          const first = selectedInScene[0];
          const last = selectedInScene[selectedInScene.length - 1];
          if (first === undefined || last === undefined) return;
          const result = selectStageDirectionRange(sceneDirections, first.id, last.id, MAX_DIRECTIVE_BATCH_TARGETS);
          if (!result.ok) {
            setSelectionNotice(selectionFailureLabel(result.error.code));
            return;
          }
          setSelectedDirectionIds(result.statementIds);
          setRangeAnchorId(first.id);
          setSelectionNotice(`已填充首尾范围，共 ${result.statementIds.length} 个 @${result.command} Cue。`);
        }}
        selectionNotice={selectionNotice}
      />;
  return (
    <section ref={sequencePanel} key={stageExpanded ? "director" : "writer"} className="authoring-panel view-enter" data-stage-expanded={stageExpanded} aria-labelledby="sequence-heading">
      <div className="panel-heading authoring-heading">
        <div>
          <h2 id="sequence-heading" tabIndex={-1} ref={sceneHeading}>{scene.title}</h2>
          <p className="scene-intro" aria-live={sequenceMultiSelect ? "polite" : undefined}>{sequenceMultiSelect
            ? `已选 ${selectedSequenceIds.length} 步`
            : stageExpanded
            ? `第 ${selectedIndex + 1} 步 · ${statementKindLabel(selected)}`
            : `${scene.statements.filter(item => item.kind === "dialogue" || item.kind === "narration").length} 段文字 · ${scene.statements.filter(item => item.kind === "choice").length} 处分支`}</p>
        </div>
        {stageExpanded ? <div className="director-heading-actions">
          {multiSelectMode
            ? <button className="studio-primary" type="button" aria-haspopup="dialog" disabled={inspectorDirty} onClick={() => setDirectorBatchOpen(true)}>批量编辑 · {selectedDirections.length} 项</button>
            : sequenceMultiSelect
              ? <button type="button" onClick={finishSequenceSelection}>结束步骤多选</button>
              : <button className="studio-primary" type="button" aria-haspopup="dialog" disabled={inspectorDirty} onClick={event => openDirectorStep(event.currentTarget)}>编辑当前步骤</button>}
          {canonicalProject&&<button type="button" aria-haspopup="dialog" disabled={pendingDraft||inspectorDirty} onClick={event=>openSceneTimeline(event.currentTarget)}>场景时间轴</button>}
          <button ref={directorToolsTrigger} type="button" aria-haspopup="dialog" disabled={inspectorDirty} onClick={() => { setDirectorToolPage("commands"); setDirectorToolsOpen(true); }}>添加与整理演出</button>
          <button type="button" aria-haspopup="dialog" disabled={pendingDraft || inspectorDirty} onClick={event => openWriterTools(event.currentTarget)}>场景工具</button>
        </div> : sequenceMultiSelect ? <div className="writer-heading-actions">
          <button type="button" onClick={finishSequenceSelection}>结束多选</button>
          <button type="button" className="studio-primary" aria-haspopup="dialog" onClick={event => openWriterTools(event.currentTarget)}>整理所选</button>
        </div> : <div className="writer-heading-actions">
          <button className="studio-primary" type="button" aria-haspopup="dialog" disabled={pendingDraft || inspectorDirty} onClick={() => setTextBatchOpen(true)}>添加成段文字</button>
          <button type="button" aria-haspopup="dialog" disabled={pendingDraft || inspectorDirty || inputDirty} onClick={() => setCreateChoiceOpen(true)}>添加分支</button>
          <button type="button" aria-haspopup="dialog" disabled={pendingDraft || inspectorDirty} onClick={event => openWriterTools(event.currentTarget)}>场景工具</button>
        </div>}
      </div>
      {branchOrigin && branchOriginOption && <div className="choice-return" aria-label="分支写作返回入口">
        <StudioIcon name="route" /><span>{branchOriginScene?.title} · {branchOriginOption.label}</span>
        <button type="button" disabled={inputDirty || pendingDraft || inspectorDirty} onClick={() => {
          setBranchPath(path => path.slice(0, -1));
          setBranchReturnFocus(branchOrigin);
          setStatementEditorOpen(true);
          setCollapsedStatementIds(ids => ids.filter(id => id !== branchOrigin.statementId));
          dispatch({ type: "select-project-result", sceneId: branchOrigin.sceneId, statementId: branchOrigin.statementId });
        }}>返回分支<StudioIcon name="back" /></button>
      </div>}

      {runtimeRouteTrace.active && <div
        className={runtimeRouteTrace.active ? "sequence-runtime-trace is-active" : "sequence-runtime-trace"}
        role="status"
        aria-label="Sequence 运行步骤高亮"
      >
        <span aria-hidden="true">◆</span>
        {runtimeCurrentIndex >= 0 ? (
          <span>试玩到第 <strong>{runtimeCurrentIndex + 1}</strong> 步 · {statementKindLabel(scene.statements[runtimeCurrentIndex]!)}</span>
        ) : runtimeRouteTrace.active && runtimeRouteTrace.currentSceneId !== scene.id ? (
          <span>正在试玩 · <strong>{session.project.scenes.find(item => item.id === runtimeRouteTrace.currentSceneId)?.title ?? "其他场景"}</strong></span>
        ) : runtimeRouteTrace.active ? (
          <span>正在处理演出，完成后继续故事</span>
        ) : (
          <span>写作中 · 点击步骤编辑，完整试玩时会标出故事位置</span>
        )}
      </div>}

      {writerToolsOpen && <WorkspaceDialog title="场景工具" location={sequenceMultiSelect ? `${scene.title} · 已选 ${selectedSequenceIds.length} 步` : `${scene.title} · 第 ${selectedIndex + 1} 步`} className="scene-tools-dialog" onClose={closeWriterTools}>
      <div className="scene-tools-dialog__sections" role="group" aria-label="场景工具分区">
        <button type="button" aria-pressed={writerToolsPage === "structure"} onClick={() => setWriterToolsPage("structure")}>插入与整理内容</button>
        <button type="button" aria-pressed={writerToolsPage === "performance"} onClick={() => setWriterToolsPage("performance")}>场景演出</button>
        {!stageExpanded && <button type="button" aria-pressed={writerToolsPage === "timeline"} onClick={() => setWriterToolsPage("timeline")}>演出时间线</button>}
      </div>
      <div key={writerToolsPage} className="scene-tools-dialog__content" role="region" aria-label="场景工具内容" tabIndex={0}>
      {writerToolsPage === "performance" && <>
      {!stageExpanded&&canonicalProject&&<button type="button" aria-haspopup="dialog" disabled={pendingDraft||inspectorDirty} onClick={event=>openSceneTimeline(event.currentTarget)}>场景时间轴</button>}
      <div className="direction-quick-actions" aria-label="场景演出快捷操作">{([ ["background", "背景", "assets"], ["show", "角色", "characters"], ["audio", "声音", "audio"], ["camera", "镜头", "director"], ["textbox", "对白框", "appearance"] ] as const).map(([command, label, icon]) => <button key={command} type="button" data-command={command} aria-haspopup="dialog" disabled={inputDirty || pendingDraft || inspectorDirty} onClick={() => setInsertCommand(command)}><StudioIcon name={icon} />添加{label}</button>)}</div>
      {canonicalProject && onMotionProjectChange && <div className="performance-entry"><button type="button" aria-haspopup="dialog" disabled={inputDirty || pendingDraft || inspectorDirty || !["dialogue","narration"].includes(selected.kind)} title="选择一句对白或旁白，再安排它之前的完整演出" onClick={()=>setPerformanceOpen(true)}>🎬 整段演出编排</button><small>背景、人物、镜头、舞台与文字效果一起安排时间、静音试看和复用</small></div>}
      {canonicalProject && onMotionProjectChange && <MotionEffectEntry project={canonicalProject} statements={scene.statements} selectedId={selected.id} disabled={inputDirty || pendingDraft || inspectorDirty} onOpenStageEffect={()=>setStageEffectOpen(true)} onOpenBackground={() => setBackgroundEffectOpen(true)} onOpenCamera={() => setCameraEffectOpen(true)} onOpen={objectId => { setMotionObjectId(objectId); setMotionPresetOpen(true); }} />}
      </>}
      {writerToolsPage === "structure" && <>
      {stageExpanded && !sequenceMultiSelect && <div className="writer-heading-actions">
        <button type="button" aria-haspopup="dialog" disabled={pendingDraft || inspectorDirty} onClick={() => setTextBatchOpen(true)}>添加成段文字</button>
        <button type="button" aria-haspopup="dialog" disabled={pendingDraft || inspectorDirty || inputDirty} onClick={() => setCreateChoiceOpen(true)}>添加分支</button>
      </div>}
      <div className="scene-tools-structure" role="group" aria-label="对白结构工具">
        {!sequenceMultiSelect && <section className="scene-tools-structure__group" aria-label="插入语句">
          <div className="statement-toolbar">
            <label className="sequence-insert">
              <span>插入语句</span>
              <select aria-label="插入 P0 语句类型" value={sequenceInsertKind} disabled={pendingDraft || inspectorDirty}
                onChange={event => setSequenceInsertKind(event.target.value as SequenceInsertKind)}>
                {([
                  ["dialogue", "对白"], ["narration", "旁白"], ["choice", "两选项选择"], ["label", "标签"],
                  ["jump", "跳转"], ["call", "调用"], ["return", "返回"], ["set", "设置变量"], ["condition", "条件分支"],
                  ["wait", "等待"], ["end", "结局"], ["background", "背景"], ["show", "角色演出"], ["camera", "镜头"],
                  ["audio", "音频"], ["textbox", "文本框模板"],
                ] as const).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
            </label>
            <button type="button" className="studio-primary" aria-keyshortcuts="Control+Enter"
              disabled={pendingDraft || inspectorDirty || sequenceInsertRequirement !== null} onClick={requestSequenceInsert}>＋ 插入</button>
            <label><input type="checkbox" checked={insertBefore} disabled={pendingDraft || inspectorDirty}
              onChange={event => setInsertBefore(event.target.checked)} />插入到当前步骤之前</label>
          </div>
          {sequenceInsertRequirement !== null && <p className="sequence-insert-requirement" role="status">
            {sequenceInsertRequirement}
            {onCreateEntity && <button type="button" disabled={pendingDraft || inspectorDirty}
              onClick={() => onCreateEntity(sequenceInsertKind === "dialogue" ? "character" : "variable")}>
              {sequenceInsertKind === "dialogue" ? "创建角色" : "创建变量"}
            </button>}
          </p>}
        </section>}
        <section className="scene-tools-structure__group" aria-labelledby="scene-tools-order-title">
          <h3 id="scene-tools-order-title">{sequenceMultiSelect ? `整理已选 ${selectedSequenceIds.length} 步` : "整理当前步骤"}</h3>
          <div className="statement-toolbar">
            <button type="button" disabled={pendingDraft || inspectorDirty || (stageExpanded && multiSelectMode)}
              onClick={selectSequenceCards}>{sequenceMultiSelect ? "继续选择" : "多选步骤"}</button>
            {!sequenceMultiSelect && <>
              <button type="button" title="复制对白／旁白时一并保留本句独立演出；角色默认继续继承。"
                disabled={pendingDraft || inspectorDirty} onClick={duplicateSelected}>复制</button>
              <button type="button" aria-label="语句上移"
                disabled={pendingDraft || inspectorDirty || sequenceMoveAfterId(scene.statements, scene.id, selected.id, -1) === undefined}
                onClick={() => moveSelected(-1)}>上移</button>
              <button type="button" aria-label="语句下移"
                disabled={pendingDraft || inspectorDirty || sequenceMoveAfterId(scene.statements, scene.id, selected.id, 1) === undefined}
                onClick={() => moveSelected(1)}>下移</button>
            </>}
            {sequenceMultiSelect && canonicalProject && onMotionProjectChange && <button type="button"
              disabled={pendingDraft || inspectorDirty || !selectedReadingTargets().length}
              onClick={event => openReadingBatch(event.currentTarget)}>套用正文与反馈</button>}
            <button type="button" disabled={selectedSequenceIds.length === 0}
              onClick={() => setCollapsedStatementIds(current => [...new Set([...current, ...selectedSequenceIds])])}>折叠</button>
            <button type="button" disabled={selectedSequenceIds.length === 0}
              onClick={() => setCollapsedStatementIds(current => current.filter(id => !selectedSequenceIds.includes(id)))}>展开</button>
            <button type="button" className="danger-button" disabled={pendingDraft || inspectorDirty || selectedSequenceIds.length === 0}
              onClick={deleteSelected}>删除所选</button>
          </div>
        </section>
      </div>

      <div className="statement-toolbar statement-toolbar--legacy" aria-label="对白快捷工具">
        <button
          disabled={selected.kind !== "dialogue" || pendingDraft}
          onClick={() => {
            if (selected.kind !== "dialogue") return;
            dispatch({
              type: "insert-dialogue",
              commandId: createCommandId(),
              afterId: selected.id,
              statementId: createEntityId("stmt"),
              textId: createEntityId("txt"),
              speakerId: selected.speakerId,
              text: "新对白"
            });
          }}
        >
          ＋ 插入对白
        </button>
        <button
          aria-label="对白上移"
          disabled={selected.kind !== "dialogue" || selectedIndex === 0 || pendingDraft}
          onClick={() =>
            dispatch({
              type: "move-dialogue",
              commandId: createCommandId(),
              statementId: selected.id,
              afterId: previousAnchor
            })
          }
        >
          ↑
        </button>
        <button
          aria-label="对白下移"
          disabled={selected.kind !== "dialogue" || nextStatement === undefined || pendingDraft}
          onClick={() => {
            if (nextStatement === undefined) return;
            dispatch({
              type: "move-dialogue",
              commandId: createCommandId(),
              statementId: selected.id,
              afterId: nextStatement.id
            });
          }}
        >
          ↓
        </button>
        <button
          className="danger-button"
          disabled={selected.kind !== "dialogue" || pendingDraft}
          onClick={() =>
            dispatch({
              type: "delete-dialogue",
              commandId: createCommandId(),
              statementId: selected.id
            })
          }
        >
          删除
        </button>
      </div>

      </>}
      {writerToolsPage === "timeline" && !stageExpanded && <>
        {canonicalProject&&<button type="button" aria-haspopup="dialog" disabled={pendingDraft||inspectorDirty} onClick={event=>openSceneTimeline(event.currentTarget)}>场景时间轴</button>}
        {stageTrack}{batchPanel}</>}
      </div>
      </WorkspaceDialog>}

      {stageExpanded && stageTrack}
      {sceneTimelineOpen&&canonicalProject&&<SceneTimelineDialog key={scene.id} project={canonicalProject} scene={scene}
        protectedIds={protectedTimelineIds} initialId={selected.id} reader={assetReader} createId={createEntityId} onClose={closeSceneTimeline}
        onLibraryChange={onMotionProjectChange}
        onReading={onMotionProjectChange ? (trigger, textId, text) => {
          readingCustomizationReturn.current = trigger;
          setReadingCustomization({ scope: { sceneId: scene.id, textId }, text });
        } : undefined}
        onSavePortrait={onSaveLayeredPortrait} onImportPortrait={onImportPerformanceAsset ? file => onImportPerformanceAsset(file, "character") : undefined}
        onLocate={id=>{
          closeSceneTimeline();
          if(writerToolsOpen)closeWriterTools();
          dispatch({type:"select-statement",statementId:id});
          const index=scene.statements.findIndex(row=>row.id===id);
          if(index>=0)setStageWindowStart(revealStageIndex(stageWindow,index).start);
        }}
        onApply={(operations,id)=>{
          if(operations.length){
            const action:StudioAction={type:"p0-batch",commandId:createCommandId(),operations,selectedStatementId:id};
            const candidate=reduceStudioSession(session,action);
            if(candidate.notice.tone==="error"||hasPendingDraft(candidate))throw Error(candidate.notice.detail);
            const error=dispatch(action);
            if(typeof error==="string")throw Error(error);
          }
          closeSceneTimeline();
        }}/>}
      {stageExpanded && directorBatchOpen && multiSelectMode && <WorkspaceDialog title="批量编辑演出" location={scene.title}
        className="director-step-dialog" onClose={() => setDirectorBatchOpen(false)}>
        {batchPanel}
        <div className="director-dialog-actions"><button type="button" onClick={() => { setDirectorBatchOpen(false); toggleMultiSelect(); }}>结束多选</button></div>
      </WorkspaceDialog>}

      {storySkinTake.content}
      {readingEventOpen&&canonicalProject&&onMotionProjectChange&&<ReadingEventDialog project={canonicalProject} skin={choiceAppearance.skin??{...defaultWebPlayerSkin(choiceAppearance.theme,choiceAppearance.accent),libraryOnly:readWebPlayerAppearance(canonicalProject)?'base':'native'}} scope={selectedReadingScope} reader={assetReader} onClose={()=>{setReadingEventOpen(false);requestAnimationFrame(()=>readingCustomizationReturn.current?.isConnected&&readingCustomizationReturn.current.focus({preventScroll:true}));}} onApply={plan=>{const appearance={...choiceAppearance,skin:plan.skin};setReadingEventHistory({before:{appearance:choiceAppearance,variables:canonicalProject.variables},after:{appearance,variables:plan.variables},scripts:JSON.stringify(canonicalProject.scripts),applied:true});onMotionProjectChange(applyWebPlayerAppearance({...canonicalProject,variables:plan.variables},appearance));}}/>}
      {readingCustomization && canonicalProject && onMotionProjectChange && <ReadingCustomizer onImportFont={onImportReadingFont} project={canonicalProject} skin={choiceAppearance.skin ?? {...defaultWebPlayerSkin(choiceAppearance.theme,choiceAppearance.accent),libraryOnly:readWebPlayerAppearance(canonicalProject)?"base":"native"}} reader={assetReader} scope={readingCustomization.scope} text={readingCustomization.text} onClose={closeReadingCustomization} onApply={(skin,transaction?:"batch")=>{const after={...choiceAppearance,skin};setReadingAppearanceHistory({before:choiceAppearance,after,applied:true,...(transaction?{kind:transaction}:readingCustomization.mode==="speaker"?{kind:"speaker" as const}:{})});onMotionProjectChange(applyWebPlayerAppearance(canonicalProject,after));}}/>}
      {readingBatch && canonicalProject && onMotionProjectChange && <ReadingLineBatchDialog project={canonicalProject} scope={readingBatch.scope} initialTargets={readingBatch.targets} reader={assetReader} onRecipeProjectChange={onMotionProjectChange} onClose={()=>{setReadingBatch(null);requestAnimationFrame(()=>readingCustomizationReturn.current?.isConnected && readingCustomizationReturn.current.focus({preventScroll:true}));}} onApply={skin=>{const after={...choiceAppearance,skin};setReadingAppearanceHistory({before:choiceAppearance,after,applied:true,kind:"batch"});onMotionProjectChange(applyWebPlayerAppearance(canonicalProject,after));}}/>}
      {choiceCustomization && canonicalProject && onMotionProjectChange && <ChoiceOptionCustomizer buttonTransfer={onImportStorySkin ? {project:canonicalProject,commit:onImportStorySkin} : undefined} project={canonicalProject} skin={choiceAppearance.skin ?? defaultWebPlayerSkin(choiceAppearance.theme,choiceAppearance.accent)} reader={assetReader} selection={choiceCustomization} onClose={closeChoiceCustomization} onApply={skin=>{const after={...choiceAppearance,skin};setChoiceAppearanceHistory({before:choiceAppearance,after,applied:true});onMotionProjectChange(applyWebPlayerAppearance(canonicalProject,after));}}/>}
      {performanceOpen && canonicalProject && onMotionProjectChange && <PerformanceArrangementDialog key={`performance:${scene.id}:${selected.id}`} project={canonicalProject} statements={scene.statements} selectedId={selected.id} sceneId={scene.id} reader={assetReader} assetIndex={assetIndex} onImportTexture={onImportStageTexture} onImportAsset={onImportPerformanceAsset} onEditEvents={trigger=>{readingCustomizationReturn.current=trigger;setReadingEventOpen(true);}} onEditReading={trigger=>{if(selectedReadingScope){readingCustomizationReturn.current=trigger;setReadingCustomization({scope:selectedReadingScope,text:selected.kind==="dialogue"||selected.kind==="narration"?selected.text:""});}}} createId={createEntityId} onProjectChange={onMotionProjectChange} onClose={()=>setPerformanceOpen(false)} onDirtyChange={setPerformanceDirty} onImportReadingFont={onImportReadingFont} onApply={(operations,skin,variables)=>{if(skin&&!operations.length){const after={...choiceAppearance,skin};setReadingAppearanceHistory({before:choiceAppearance,after,applied:true,...(variables?{beforeVariables:canonicalProject.variables,afterVariables:variables}:{})});onMotionProjectChange(applyWebPlayerAppearance(variables?{...canonicalProject,variables}:canonicalProject,after));return;}const action:StudioAction={type:"p0-batch",commandId:createCommandId(),operations,selectedStatementId:selected.id,...(skin?{jointReadingEdit:{skin,...(variables?{variables}:{})}}:{})};const candidate=reduceStudioSession(session,action);if(candidate.notice.tone==="error"||hasPendingDraft(candidate))throw Error(candidate.notice.detail);const error=dispatch(action);if(typeof error==="string")throw Error(error);}}/>}
      {(motionPresetOpen || characterStagePreset) && canonicalProject && onMotionProjectChange && <MotionPresetDialog key={`${scene.id}:${motionStatementId}`} project={canonicalProject} statements={scene.statements} selectedId={motionStatementId} sceneId={scene.id} initialObjectId={characterStagePreset?.objectId ?? motionObjectId} reader={assetReader} assetIndex={assetIndex} createId={createEntityId} onSaveLayeredPortrait={onSaveLayeredPortrait} onSaveExternalPortrait={onSaveExternalPortrait} onImportCharacterBundle={onImportCharacterBundle} onImportPortraitLayer={onImportPerformanceAsset ? file => onImportPerformanceAsset(file, "character") : undefined} onProjectChange={onMotionProjectChange} onClose={() => { if (characterStagePreset) onCloseStagePreset?.(); else setMotionPresetOpen(false); }} onDirtyChange={onInputDirtyChange} onApply={(operations,groupPerformanceEdit) => {
        const action: StudioAction = { type: "p0-batch", commandId: createCommandId(), operations, selectedStatementId: selected.id,...(groupPerformanceEdit?{groupPerformanceEdit}:{}) };
        const candidate = reduceStudioSession(session, action);
        if (candidate.notice.tone === "error" || hasPendingDraft(candidate)) throw new Error(candidate.notice.detail);
        if (activeSourceSession(candidate).revision === activeSourceSession(session).revision) return;
        const error=dispatch(action);if(typeof error==="string")throw Error(error);
      }} />}
      {groupStagePreset && canonicalProject && onMotionProjectChange && <CharacterGroupPerformanceDialog
        key={`stage-group:${scene.id}:${groupStagePreset.statementId}`} project={canonicalProject} statements={scene.statements}
        selectedId={groupStagePreset.statementId} sceneId={scene.id} initialSlot={groupStagePreset.slots[0]} initialSlots={groupStagePreset.slots}
        sourceMotion={motionObjectPreset(scene.statements, groupStagePreset.statementId, {
          id: `character:${groupStagePreset.slots[0]}`, label: "舞台人物", target: "character", slot: groupStagePreset.slots[0],
        }).motion} reader={assetReader} createId={createEntityId} onProjectChange={onMotionProjectChange} onClose={() => onCloseStagePreset?.()}
        onApply={(operations, groupPerformanceEdit) => {
          const error = dispatch({ type: "p0-batch", commandId: createCommandId(), operations,
            selectedStatementId: groupStagePreset.statementId, ...(groupPerformanceEdit ? { groupPerformanceEdit } : {}) });
          if (typeof error === "string") throw Error(error);
        }} />}
      {cameraEffectOpen && canonicalProject && onMotionProjectChange && <CameraEffectDialog key={`camera:${scene.id}:${selected.id}`} project={canonicalProject} statements={scene.statements} selectedId={selected.id} sceneId={scene.id} reader={assetReader} createId={createEntityId} onProjectChange={onMotionProjectChange} onClose={() => setCameraEffectOpen(false)} onDirtyChange={onInputDirtyChange} onApply={operations => {
        const action: StudioAction = { type: "p0-batch", commandId: createCommandId(), operations, selectedStatementId: selected.id };
        const candidate = reduceStudioSession(session, action);
        if (candidate.notice.tone === "error" || hasPendingDraft(candidate)) throw new Error(candidate.notice.detail);
        dispatch(action);
      }} />}
      {stageEffectOpen&&canonicalProject&&onMotionProjectChange&&<StageEffectDialog assetIndex={assetIndex} onImportTexture={onImportStageTexture} key={`stage-effect:${scene.id}:${selected.id}`} project={canonicalProject} statements={scene.statements} selectedId={selected.id} sceneId={scene.id} reader={assetReader} createId={createEntityId} onProjectChange={onMotionProjectChange} onClose={()=>setStageEffectOpen(false)} onDirtyChange={onInputDirtyChange} onApply={operations=>{
        const action:StudioAction={type:"p0-batch",commandId:createCommandId(),operations,selectedStatementId:selected.id};const candidate=reduceStudioSession(session,action);if(candidate.notice.tone==="error"||hasPendingDraft(candidate))throw Error(candidate.notice.detail);dispatch(action);
      }}/>}
      {(backgroundEffectOpen || backgroundStagePreset) && canonicalProject && onMotionProjectChange && <BackgroundEffectDialog key={`background:${scene.id}:${backgroundStatementId}`} project={canonicalProject} statements={scene.statements} selectedId={backgroundStatementId} sceneId={scene.id} reader={assetReader} assetIndex={assetIndex} createId={createEntityId} onProjectChange={onMotionProjectChange} startAtEffect={!!backgroundStagePreset} onClose={() => { if (backgroundStagePreset) onCloseStagePreset?.(); else setBackgroundEffectOpen(false); }} onDirtyChange={onInputDirtyChange} onApply={operations => {
        const action: StudioAction = { type: "p0-batch", commandId: createCommandId(), operations, selectedStatementId: selected.id };
        const candidate = reduceStudioSession(session, action);
        if (candidate.notice.tone === "error" || hasPendingDraft(candidate)) throw new Error(candidate.notice.detail);
        dispatch(action);
      }} />}
      {createChoiceOpen&&<CreateChoiceDialog sceneId={scene.id} scenes={session.project.scenes} project={canonicalProject} createId={createEntityId}
        ending={branchEnding?{name:branchEnding.endingName,placeholder:["Ending","未命名结局"].includes(branchEnding.endingName)}:undefined}
        onClose={()=>setCreateChoiceOpen(false)}
        onInsert={(draft,replaceEnding,newScenes)=>{
          const id=createEntityId("stmt");
          const action:StudioAction={type:"p0-batch",commandId:createCommandId(),selectedStatementId:id,
            operations:choiceInsertOperations(id,insertionAnchor,{...draft,options:draft.options.map(option=>({...option,id:createEntityId("option")}))},
              [...sequenceReferences.sceneIds, ...newScenes.map(target => target.id)],replaceEnding?branchEnding?.id:undefined)};
          applyBranchBatch(action,newScenes);
          setCreateChoiceOpen(false);
          setPendingStageFocusId(id);
        }}/>}
      {textBatchOpen && <TextBatchDialog characters={session.project.characters} assets={assetIndex.assets} reader={assetReader} afterId={insertionAnchor} createId={createEntityId}
        onDirtyChange={onInputDirtyChange} onClose={() => setTextBatchOpen(false)} onApply={(operations, selectedStatementId) => {
          const action: StudioAction = { type: "p0-batch", commandId: createCommandId(), operations, selectedStatementId };
          const candidate = reduceStudioSession(session, action);
          if (activeSourceSession(candidate).revision === activeSourceSession(session).revision) throw new Error(candidate.notice.detail);
          dispatch(action);
        }} />}
      {insertCommand !== null && <DirectionInsertPanel
        key={`${insertCommand}:${selected.id}`}
        command={insertCommand}
        stageContext={directionStageContext(scene.statements, insertionAnchor === scene.id ? 0 : scene.statements.findIndex(item => item.id === selected.id) + (insertBefore || selected.kind === "end" ? 0 : 1), session.project.scenes.flatMap(item => item.statements))}
        insertionLabel={`${scene.title} · ${insertionAnchor === scene.id ? "在场景开头" : insertBefore || selected.kind === "end" ? "在当前步骤之前" : "在当前步骤之后"}插入`}
        afterId={insertionAnchor}
        assetIndex={assetIndex}
        assetReader={assetReader}
        disabled={pendingDraft || inspectorDirty}
        createCommandId={createCommandId}
        createEntityId={createEntityId}
        dispatch={action => { const candidate = reduceStudioSession(session, action); if (candidate.notice.tone === "error") throw new Error(candidate.notice.detail); dispatch(action); }}
        onClose={() => setInsertCommand(null)}
      />}

      {keyframeInsertOpen && keyframeSeed.ok && <WorkspaceDialog title="新增角色关键帧" location={scene.title} className="director-step-dialog" onClose={() => setKeyframeInsertOpen(false)}><StageKeyframeInsertPanel
        key={keyframeSeed.seed.sourceStatementId}
        seed={keyframeSeed.seed}
        disabled={pendingDraft || inspectorDirty}
        createCommandId={createCommandId}
        createEntityId={createEntityId}
        dispatch={dispatch}
        onClose={() => setKeyframeInsertOpen(false)}
      /></WorkspaceDialog>}

      {motionPathOpen && keyframeSeed.ok && <WorkspaceDialog title="新增角色运动路径" location={scene.title} className="director-step-dialog" onClose={() => setMotionPathOpen(false)}><StageMotionPathPanel
        key={keyframeSeed.seed.sourceStatementId}
        seed={keyframeSeed.seed}
        disabled={pendingDraft || inspectorDirty}
        createCommandId={createCommandId}
        createEntityId={createEntityId}
        dispatch={dispatch}
        onClose={() => setMotionPathOpen(false)}
      /></WorkspaceDialog>}

      {bezierPathOpen && keyframeSeed.ok && <WorkspaceDialog title="新增贝塞尔路径" location={scene.title} className="director-step-dialog" onClose={() => setBezierPathOpen(false)}><StageBezierPathPanel
        key={keyframeSeed.seed.sourceStatementId}
        seed={keyframeSeed.seed}
        disabled={pendingDraft || inspectorDirty}
        createCommandId={createCommandId}
        createEntityId={createEntityId}
        dispatch={dispatch}
        onClose={() => setBezierPathOpen(false)}
      /></WorkspaceDialog>}


      {statementEditorOpen &&
        <WorkspaceDialog title={selected.kind === "choice" ? "编辑分支" : `编辑${statementKindLabel(selected)}`}
          className={stageExpanded ? "director-step-dialog" : "writing-step-dialog"}
          location={`${scene.title} · 第 ${selectedIndex + 1} 步`} blocked={inspectorDirty || storySkinTake.loading} onClose={closeStatementEditor}>
          {selectedInspector}
          {(selected.kind === "dialogue" || selected.kind === "narration") && <div className="writer-dialog-history" aria-label="写作撤销与重做">
            <button type="button" disabled={activeSourceSession(session).history.length === 0 || inspectorDirty || pendingDraft}
              onClick={() => dispatch({ type: "undo" })}>撤销写作修改</button>
            <button type="button" disabled={activeSourceSession(session).future.length === 0 || inspectorDirty || pendingDraft}
              onClick={() => dispatch({ type: "redo" })}>重做写作修改</button>
          </div>}
        </WorkspaceDialog>}

      {!stageExpanded && (stageWindow.hasPrevious || stageWindow.hasNext) && <nav className="writer-list-pages" aria-label="故事步骤分页">
        <button type="button" disabled={!stageWindow.hasPrevious} onClick={() => setStageWindowStart(stageWindow.start - stageWindow.size)}>上一组</button>
        <span>{stageWindow.start + 1}–{stageWindow.end} / {stageWindow.total}</span>
        <button type="button" disabled={!stageWindow.hasNext} onClick={() => setStageWindowStart(stageWindow.start + stageWindow.size)}>下一组</button>
      </nav>}

      <div className="statement-list" aria-label={`剧情步骤，当前显示 ${stageWindow.start + 1} 至 ${stageWindow.end}，共 ${stageWindow.total} 步`}>
        {visibleStatements.map((statement, visibleIndex) => {
          const index = stageWindow.start + visibleIndex;
          const runtimeCurrent = statement.id === runtimeCurrentStatementId;
          const directionMultiSelect = stageExpanded && multiSelectMode;
          return (
          <article key={statement.id} className={`statement-entry statement-entry--${statement.kind}${statement.id === selected.id ? " is-active" : ""}`} >
          <button
            id={`statement-card-${statement.id}`}
            disabled={inspectorDirty || (directionMultiSelect && statement.kind !== "direction")}
            key={statement.id}
            className={[
              `statement-card statement-card--${statement.kind}`,
              statement.id === session.selectedStatementId ? "is-active" : "",
              runtimeCurrent ? "is-runtime-current" : ""
            ].filter(Boolean).join(" ")}
            onClick={event => {
              if (directionMultiSelect) {
                if (statement.kind === "direction") toggleDirectionSelection(statement.id, event.shiftKey);
                return;
              }
              dispatch({ type: "select-statement", statementId: statement.id });
              if (sequenceMultiSelect) {
                if (event.shiftKey && sequenceRangeAnchor !== null) setSequenceSelectedIds(sequenceRangeSelection(scene.statements, sequenceRangeAnchor, statement.id));
                else {
                  setSequenceRangeAnchor(statement.id);
                  setSequenceSelectedIds(current => current.includes(statement.id) ? current.filter(id => id !== statement.id) : [...current, statement.id]);
                }
              } else {
                if (stageExpanded) statementEditorTrigger.current = event.currentTarget;
                setStatementEditorOpen(true);
                if (statement.kind === "dialogue" || statement.kind === "narration") setPendingWritingFocusId(statement.id);
              }
            }}
            aria-haspopup={!sequenceMultiSelect && !directionMultiSelect ? "dialog" : undefined}
            aria-pressed={directionMultiSelect && statement.kind === "direction" ? selectedDirectionIds.includes(statement.id) : sequenceMultiSelect ? sequenceSelectedIds.includes(statement.id) : undefined}
            aria-current={runtimeCurrent ? "step" : undefined}
            data-runtime-current={runtimeCurrent}
            aria-label={`选择${statementKindLabel(statement)}：${statement.kind === "direction" ? displayStatement(statement) : statementLabel(statement)}`}
            aria-keyshortcuts={directionMultiSelect ? "Shift+Space" : "Alt+ArrowUp Alt+ArrowDown Delete Shift+Space"}
            onKeyDown={(event)=>{
              if (pendingDraft) return;
              if (directionMultiSelect) {
                if (statement.kind === "direction" && event.shiftKey && event.key === " ") {
                  event.preventDefault();
                  toggleDirectionSelection(statement.id, true);
                }
                return;
              }
              if(sequenceMultiSelect&&event.shiftKey&&(event.key===" "||event.key==="Enter")){event.preventDefault();const ids=sequenceRangeAnchor===null?[statement.id]:sequenceRangeSelection(scene.statements,sequenceRangeAnchor,statement.id);setSequenceSelectedIds(ids);return;}
              if(!sequenceMultiSelect&&event.altKey&&event.key==="ArrowUp"){event.preventDefault();moveStatement(statement,-1);}else if(!sequenceMultiSelect&&event.altKey&&event.key==="ArrowDown"){event.preventDefault();moveStatement(statement,1);}else if(event.key==="Delete"){event.preventDefault();deleteSelected();}
            }}
          >
            <span className={`statement-avatar statement-avatar--${statement.kind}`} aria-hidden="true">{statement.kind === "dialogue" ? (session.project.characters.find(character => character.id === statement.speakerId)?.displayName ?? "?").slice(0, 1) : <StudioIcon name={statement.kind === "direction" ? "director" : statement.kind === "choice" ? "route" : statement.kind === "set" ? "variables" : statement.kind === "end" ? "checks" : "write"} />}</span>
            <span className="statement-content">
              <span className="statement-meta"><strong>{statement.kind === "dialogue" ? session.project.characters.find(character => character.id === statement.speakerId)?.displayName ?? "缺失角色" : statementKindLabel(statement)}</strong><span className="statement-order">{String(index + 1).padStart(2, "0")}</span></span>
              <span className="statement-copy">{collapsedStatementIds.includes(statement.id) ? "已折叠" : displayStatement(statement)}</span>
              {statement.kind === "choice" && !collapsedStatementIds.includes(statement.id) && <span className="statement-options">{statement.options.map(option => <span key={option.id}><span aria-hidden="true">→</span>{option.label}<small>{session.project.scenes.find(item => item.id === option.targetSceneId)?.title ?? "目标待设置"}</small></span>)}</span>}
            </span>
            {sequenceMultiSelect && !stageExpanded && <span className="writer-card-selection" aria-hidden="true">
              {sequenceSelectedIds.includes(statement.id) && <StudioIcon name="checks" />}
            </span>}
            {!sequenceMultiSelect && !directionMultiSelect && <span className="writer-card-edit" aria-hidden="true">编辑</span>}
          </button>
          </article>
        );
        })}
      </div>

      {!stageExpanded && <button type="button" className="add-story-content" aria-haspopup="dialog" disabled={pendingDraft || inspectorDirty}
        onClick={event => openWriterTools(event.currentTarget)}>＋ 添加内容</button>}

    </section>
  );
}

interface FlowViewProps extends CommonProps {
  readonly reviewTrace: RouteReviewTrace | null;
  readonly reviewBlocked: boolean;
  readonly canonicalProject: CanonicalProject;
  readonly runtimeRouteTrace: RuntimeRouteTrace;
  readonly routeCompiler?: EditorProjectCompilerState;
  readonly hasLocalChanges: boolean;
  readonly trustedChangedSceneIds?: readonly string[];
  readonly createCommandId: () => string;
  readonly onOpenSequence: (sceneId: string, statementId?: string, edit?: boolean) => void;
  readonly onRenameScene: (sceneId: string, title: string) => RenameRouteSceneResult;
  readonly onSetScenePosition: (sceneId: string, x: number, y: number) => RouteProjectMutationResult;
  readonly onResetSceneLayout: (sceneId: string) => RouteProjectMutationResult;
  readonly onUpsertGroup: (groupId: string, title: string) => RouteProjectMutationResult;
  readonly onToggleGroup: (groupId: string) => RouteProjectMutationResult;
  readonly onDeleteGroup: (groupId: string) => RouteProjectMutationResult;
  readonly onAssignGroup: (sceneId: string, groupId?: string) => RouteProjectMutationResult;
  readonly onSetViewport: (x: number, y: number, zoom: number) => RouteProjectMutationResult;
}

export interface RuntimeRouteTrace {
  readonly review?: RouteReviewTrace;
  readonly active: boolean;
  readonly currentSceneId: string | null;
  readonly currentStatementId: string | null;
  readonly visitedSceneIds: readonly string[];
  readonly visitedEdgeIds: readonly string[];
}

export function runtimeRouteAnchorSceneId(trace: RuntimeRouteTrace, selectedSceneId: string): string {
  return trace.active && trace.currentSceneId !== null ? trace.currentSceneId : selectedSceneId;
}

const IDLE_RUNTIME_ROUTE_TRACE: RuntimeRouteTrace = {
  active: false,
  currentSceneId: null,
  currentStatementId: null,
  visitedSceneIds: [],
  visitedEdgeIds: []
};

const compilerCacheLabels = {
  unsupported: "宿主不支持缓存",
  miss: "缓存未命中",
  hit: "缓存命中",
  corrupt: "缓存损坏后重建",
  incompatible: "缓存版本不兼容后重建",
  "inventory-mismatch": "文件清单变化后重建",
  "source-mismatch": "源正文变化后重建"
} as const;

type RouteDialog = "filters" | "tools" | "scene" | "connections" | "diagnostics";
const EMPTY_ROUTE_FILTERS = { chapter: "", kind: "" as "" | RouteNodeKind, group: "" };
const ROUTE_EDGE_COLORS = {
  default: "var(--wg-color-border-strong)",
  selected: "var(--studio-accent)",
  reviewed: "var(--studio-amber)",
  visited: "var(--studio-teal)"
} as const;

function FlowView({ session, dispatch, canonicalProject, runtimeRouteTrace, reviewTrace, reviewBlocked, routeCompiler, hasLocalChanges, trustedChangedSceneIds, createCommandId, onOpenSequence, onRenameScene, onSetScenePosition, onResetSceneLayout, onUpsertGroup, onToggleGroup, onDeleteGroup, onAssignGroup, onSetViewport }: FlowViewProps) {
  const canonicalHash = useMemo(() => hasLocalChanges ? undefined : semanticHash(canonicalProject), [canonicalProject, hasLocalChanges]);
  const compilerAligned = routeCompiler !== undefined && routeCompiler.projectHash === canonicalHash;
  const incrementalProjection = useMemo(() => !compilerAligned && routeCompiler !== undefined ? buildRouteGraphIncremental(canonicalProject, routeCompiler.compilation.cache, trustedChangedSceneIds) : undefined, [canonicalProject, compilerAligned, routeCompiler, trustedChangedSceneIds]);
  const flowAnalysis = useMemo(() => compilerAligned ? routeCompiler.compilation : incrementalProjection?.analysis ?? compileProject(canonicalProject, "debug"), [canonicalProject, compilerAligned, incrementalProjection, routeCompiler]);
  const graph = useMemo(() => buildRouteGraphFromCompilation(canonicalProject, flowAnalysis), [canonicalProject, flowAnalysis]);
  const compilerStatus = compilerAligned
    ? `${compilerCacheLabels[routeCompiler.cacheStatus]} · ${routeCompiler.compilation.stats.compiledSceneIds.length} 编译 / ${routeCompiler.compilation.stats.reusedSceneIds.length} 复用`
    : incrementalProjection === undefined ? "未接入宿主缓存 · 内存全量编译" : `存在未保存改动 · 内存增量分析 · ${incrementalProjection.analysis.stats.compiledSceneIds.length} 编译 / ${incrementalProjection.analysis.stats.reusedSceneIds.length} 复用`;
  const routeIndex = useMemo(() => createRouteGraphIndex(graph), [graph]);
  const [query, setQuery] = useState("");
  const [chapterFilter,setChapterFilter]=useState("");
  const [kindFilter,setKindFilter]=useState<""|RouteNodeKind>("");
  const [groupFilter,setGroupFilter]=useState("");
  const [filterDraft, setFilterDraft] = useState(EMPTY_ROUTE_FILTERS);
  const [dialog, setDialog] = useState<RouteDialog | null>(null);
  const [toolMenuOpen, setToolMenuOpen] = useState(false);
  const [sceneSection, setSceneSection] = useState<"flow" | "layout">("flow");
  const [toolsSection, setToolsSection] = useState<"layout" | "ending" | "review">("layout");
  const dialogTrigger = useRef<HTMLButtonElement | null>(null);
  const locatedScene = useRef<string | null>(null);
  const [windowOffset, setWindowOffset] = useState<number | undefined>(undefined);
  const [endingSceneId, setEndingSceneId] = useState("");
  const [endingCandidateIndex, setEndingCandidateIndex] = useState(0);
  const [endingRouteStep, setEndingRouteStep] = useState(0);
  const [selectedSceneId, setSelectedSceneId] = useState(session.activeSceneId);
  const selected = graph.nodes.find((node) => node.id === selectedSceneId) ?? graph.nodes[0];
  const sceneFlow = useMemo(() => selected === undefined ? [] : projectSceneFlow(flowAnalysis, selected.id), [flowAnalysis, selected]);
  const stepTitles = useMemo(() => {
    const names: Record<string, string> = { dialogue: "对白", narration: "旁白", direction: "演出", choice: "选择", condition: "条件", jump: "跳转", call: "调用", return: "返回", label: "标签", end: "结局", set: "赋值", wait: "等待", checkpoint: "检查点" };
    const sceneNames = new Map(session.project.scenes.map((scene) => [scene.id, scene.title]));
    const facts = new Map(graph.nodes.flatMap((node) => node.facts.map((fact) => [fact.id, fact] as const)));
    return new Map(session.project.scenes.flatMap((scene) => {
      const localLabels = new Set(scene.statements.flatMap((statement) => statement.kind === "label" ? [statement.name] : []));
      return scene.statements.map((statement) => {
        let title = `${names[statement.kind] ?? statement.kind} · ${statementLabel(statement)}`;
        if (statement.kind === "condition") title = facts.get(statement.id)?.label ?? title;
        if (statement.kind === "end") title = statementLabel(statement);
        if (statement.kind === "jump" || statement.kind === "call") title = `${names[statement.kind]} · ${localLabels.has(statement.targetLabel) ? statement.targetLabel : sceneNames.get(statement.targetLabel) ?? statement.targetLabel}`;
        return [statement.id, title] as const;
      });
    }));
  }, [session.project, graph]);
  const [title, setTitle] = useState(selected?.title ?? "");
  const [layoutX, setLayoutX] = useState(selected?.layout.x ?? 0);
  const [layoutY, setLayoutY] = useState(selected?.layout.y ?? 0);
  const [selectedGroupId,setSelectedGroupId]=useState(selected?.layout.groupId??"");
  const [newGroupId,setNewGroupId]=useState("");
  const [newGroupTitle,setNewGroupTitle]=useState("");
  const [viewportX,setViewportX]=useState(graph.viewport.x);
  const [viewportY,setViewportY]=useState(graph.viewport.y);
  const [viewportZoom,setViewportZoom]=useState(graph.viewport.zoom);
  const [editResult, setEditResult] = useState<{ readonly tone: "success" | "error"; readonly text: string } | null>(null);
  const [repairTargets, setRepairTargets] = useState<Readonly<Record<string, string>>>({});
  const [repairEdgeId, setRepairEdgeId] = useState("");
  const [repairEditorOpen, setRepairEditorOpen] = useState(false);
  const [repairError, setRepairError] = useState("");
  const [pendingRepair, setPendingRepair] = useState<{ readonly sourceSceneId: string; readonly optionId: string; readonly previousTargetSceneId: string; readonly targetSceneId: string } | null>(null);
  const runtimeVisitedScenes = useMemo(() => new Set(runtimeRouteTrace.visitedSceneIds), [runtimeRouteTrace.visitedSceneIds]);
  const runtimeVisitedEdges = useMemo(() => new Set(runtimeRouteTrace.visitedEdgeIds), [runtimeRouteTrace.visitedEdgeIds]);
  const runtimeCurrentTitle = graph.nodes.find((node) => node.id === runtimeRouteTrace.currentSceneId)?.title ?? runtimeRouteTrace.currentSceneId;
  const endingNodes = useMemo(() => graph.nodes.filter((node) => node.facts.some((item) => item.kind === "ending")), [graph]);
  const endingRouteReview = useMemo(() => endingSceneId === "" ? null : reviewRouteToEnding(graph, endingSceneId), [endingSceneId, graph]);
  const endingCandidate = endingRouteReview?.candidates[endingCandidateIndex] ?? endingRouteReview?.candidates[0];
  const reviewedSceneIds = useMemo(() => new Set(endingCandidate?.sceneIds ?? []), [endingCandidate]);
  const reviewedEdgeIds = useMemo(() => new Set(endingCandidate?.edgeIds ?? []), [endingCandidate]);
  const endingRouteAnchorSceneId = endingCandidate?.sceneIds[endingRouteStep];
  const routeWindowAnchorSceneId = endingSceneId !== "" && endingRouteAnchorSceneId !== undefined
    ? endingRouteAnchorSceneId
    : runtimeRouteAnchorSceneId(runtimeRouteTrace, selectedSceneId);
  useEffect(() => setTitle(selected?.title ?? ""), [selected?.id, selected?.title]);
  useEffect(() => { setLayoutX(selected?.layout.x ?? 0);setLayoutY(selected?.layout.y ?? 0); }, [selected?.id, selected?.layout.x, selected?.layout.y]);
  useEffect(()=>setSelectedGroupId(selected?.layout.groupId??""),[selected?.id,selected?.layout.groupId]);
  useEffect(()=>{setViewportX(graph.viewport.x);setViewportY(graph.viewport.y);setViewportZoom(graph.viewport.zoom);},[graph.viewport.x,graph.viewport.y,graph.viewport.zoom]);
  useEffect(() => setWindowOffset(undefined), [query,chapterFilter,kindFilter,groupFilter]);
  useEffect(() => setSelectedSceneId(session.activeSceneId), [session.activeSceneId]);
  useLayoutEffect(() => {
    if (dialog !== null) return;
    const node = locatedScene.current ? document.getElementById(`route-node-${locatedScene.current}`) : null;
    locatedScene.current = null;
    const trigger = dialogTrigger.current;
    dialogTrigger.current = null;
    if (node) node.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    (node ?? trigger)?.focus({ preventScroll: true });
  }, [dialog]);
  useEffect(() => {
    if (!runtimeRouteTrace.active || runtimeRouteTrace.currentSceneId === null) return;
    setSelectedSceneId(runtimeRouteTrace.currentSceneId);
    setWindowOffset(undefined);
  }, [runtimeRouteTrace.active, runtimeRouteTrace.currentSceneId]);
  useEffect(() => {
    if (pendingRepair === null) return;
    const actualTarget = choiceOptionTarget(session.project, pendingRepair.sourceSceneId, pendingRepair.optionId);
    if (actualTarget === pendingRepair.targetSceneId) {
      setEditResult({ tone: "success", text: `路线目标已提交 · ${pendingRepair.previousTargetSceneId}→${pendingRepair.targetSceneId} · 请保存并用正式 Runtime 复核` });
      setPendingRepair(null);
      setRepairEditorOpen(false);
      return;
    }
    if (session.notice.tone === "error") {
      setRepairError(`路线修复失败关闭 · ${session.notice.detail}`);
      setPendingRepair(null);
    }
  }, [pendingRepair, session.notice, session.project]);
  const routeWindow = useMemo(() => queryRouteGraphWindow(routeIndex, {
    query,
    ...(chapterFilter===""?{}:{chapterId:chapterFilter}),
    ...(kindFilter===""?{}:{kind:kindFilter}),
    ...(groupFilter===""?{}:{groupId:groupFilter==="__ungrouped__"?null:groupFilter}),
    ...(windowOffset === undefined ? { anchorSceneId: routeWindowAnchorSceneId } : { offset: windowOffset })
  }), [query,chapterFilter,kindFilter,groupFilter,routeIndex, routeWindowAnchorSceneId, windowOffset]);
  const visibleNodes = routeWindow.nodes;
  const visibleNodesById = useMemo(() => new Map(visibleNodes.map(node => [node.id, node])), [visibleNodes]);
  const arrowMarkerId = useId();
  const routeCanvasRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [canvasMode, setCanvasMode] = useState<"fit" | "manual">("fit");
  const [canvasZoom, setCanvasZoom] = useState<number | null>(null);
  useEffect(() => {
    const canvas = routeCanvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect) setCanvasSize({ width: rect.width, height: rect.height });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { setCanvasZoom(null); setCanvasMode(graph.viewport.x === 0 && graph.viewport.y === 0 && graph.viewport.zoom === 1 ? "fit" : "manual"); }, [graph.viewport.x, graph.viewport.y, graph.viewport.zoom]);
  const { left, top, right, bottom } = useMemo(() => visibleNodes.length === 0
    ? { left: 0, top: 0, right: ROUTE_CARD_WIDTH, bottom: ROUTE_CARD_HEIGHT }
    : {
      left: Math.min(...visibleNodes.map(node => node.layout.x)),
      top: Math.min(...visibleNodes.map(node => node.layout.y)),
      right: Math.max(...visibleNodes.map(node => node.layout.x + ROUTE_CARD_WIDTH)),
      bottom: Math.max(...visibleNodes.map(node => node.layout.y + ROUTE_CARD_HEIGHT))
    }, [visibleNodes]);
  const fittedZoom = canvasSize.width > 0 ? Math.max(0.5, Math.min(1, (canvasSize.width - 48) / (right - left), (canvasSize.height - 48) / (bottom - top))) : graph.viewport.zoom;
  const routeZoom = canvasZoom ?? (canvasMode === "fit" ? fittedZoom : graph.viewport.zoom);
  const fitInsetX = Math.max(24, (canvasSize.width - (right - left) * routeZoom) / 2);
  const fitInsetY = Math.max(24, (canvasSize.height - (bottom - top) * routeZoom) / 2);
  const routeX = canvasMode === "fit" && canvasSize.width > 0 ? left * routeZoom - fitInsetX : graph.viewport.x;
  const routeY = canvasMode === "fit" && canvasSize.height > 0 ? top * routeZoom - fitInsetY : graph.viewport.y;
  const cameraTargetId = endingRouteAnchorSceneId ?? (runtimeRouteTrace.active ? runtimeRouteTrace.currentSceneId : null);
  const alignFitCanvas = useEffectEvent(() => {
    const canvas = routeCanvasRef.current;
    if (!canvas || canvasMode !== "fit" || !canvasSize.width || !canvasSize.height) return;
    const target = visibleNodesById.get(cameraTargetId ?? selectedSceneId);
    const centerX = target ? (target.layout.x + ROUTE_CARD_WIDTH / 2 - left) * routeZoom + 24 : 24;
    const centerY = target ? (target.layout.y + ROUTE_CARD_HEIGHT / 2 - top) * routeZoom + 24 : 24;
    canvas.scrollLeft = Math.max(0, Math.min((right - left) * routeZoom + 48 - canvasSize.width, centerX - canvasSize.width / 2));
    canvas.scrollTop = Math.max(0, Math.min((bottom - top) * routeZoom + 48 - canvasSize.height, centerY - canvasSize.height / 2));
  });
  useLayoutEffect(() => { alignFitCanvas(); }, [canvasMode, canvasSize.width, canvasSize.height, left, top, right, bottom, routeZoom, cameraTargetId]);
  const sceneTitles = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node.title])), [graph.nodes]);
  const selectedOutgoingEdges = selected === undefined ? [] : graph.edges.filter((edge)=>edge.sourceSceneId===selected.id);
  const choiceStatementIds = new Set(selected?.facts.filter((fact) => fact.kind === "choice").map((fact) => fact.id));
  const repairableEdges = selectedOutgoingEdges.filter((edge) => choiceStatementIds.has(edge.statementId));
  const repairEdge = repairableEdges.find((edge)=>edge.id===repairEdgeId) ?? repairableEdges[0];
  const saveTitle = () => {
    if (selected === undefined) return;
    const result = onRenameScene(selected.id, title);
    if (!result.ok) {
      setEditResult({ tone: "error", text: `${result.error.code} · ${result.error.message}` });
      return;
    }
    setEditResult({ tone: "success", text: "场景名称已更新。" });
  };
  const saveLayout = () => {
    if (selected === undefined) return;
    const result = onSetScenePosition(selected.id, layoutX, layoutY);
    if (!result.ok) { setEditResult({ tone: "error", text: `${result.error.code} · ${result.error.message}` });return; }
    setEditResult({ tone: "success", text: "节点位置已保存。" });
  };
  const resetLayout = () => {
    if (selected === undefined) return;
    const result = onResetSceneLayout(selected.id);
    if (!result.ok) { setEditResult({ tone: "error", text: `${result.error.code} · ${result.error.message}` });return; }
    setEditResult({ tone: "success", text: "已恢复节点的自动布局。" });
  };
  const commitMutation=(result:RouteProjectMutationResult,success:string)=>{if(!result.ok){setEditResult({tone:"error",text:`${result.error.code} · ${result.error.message}`});return false;}setEditResult({tone:"success",text:success});return true;};
  const createGroup=()=>{if(commitMutation(onUpsertGroup(newGroupId,newGroupTitle),"路线分组已保存。")){setNewGroupId("");setNewGroupTitle("");}};
  const assignGroup=()=>{if(selected!==undefined)commitMutation(onAssignGroup(selected.id,selectedGroupId===""?undefined:selectedGroupId),"节点分组已保存。");};
  const saveViewport=()=>commitMutation(onSetViewport(viewportX,viewportY,viewportZoom),"路线视口已保存。");
  const moveNode=(node:RouteSceneNodeV1,dx:number,dy:number)=>commitMutation(onSetScenePosition(node.id,node.layout.x+dx,node.layout.y+dy),"节点位置已提交 · 支持撤销与重开");
  const nudgeNode=(node:RouteSceneNodeV1,direction:RouteNodeNudgeDirection)=>{const delta=routeNodeNudge(direction);moveNode(node,delta.dx,delta.dy);};
  const nudgeSelected=(direction:RouteNodeNudgeDirection)=>{if(selected!==undefined)nudgeNode(selected,direction);};
  const applyChoiceTarget=(sourceSceneId:string,optionId:string,currentTargetSceneId:string)=>{
    const targetSceneId=repairTargets[optionId]??currentTargetSceneId;
    if(session.activeSceneId!==sourceSceneId){setRepairError("请先重新选中来源场景，再修改这条连接。");return;}
    const result=planRouteChoiceRetarget(session.project,sourceSceneId,optionId,targetSceneId);
    if(!result.ok){setRepairError(`${result.code} · ${result.message}`);return;}
    setPendingRepair({sourceSceneId,optionId,previousTargetSceneId:result.plan.previousTargetSceneId,targetSceneId});
    dispatch({type:"p0-batch",commandId:createCommandId(),operations:[result.plan.operation],selectedStatementId:result.plan.choiceStatementId});
  };
  const focusRouteScene = (sceneId: string) => {
    if (!graph.nodes.some((node) => node.id === sceneId)) return;
    setEndingSceneId("");setEndingCandidateIndex(0);setEndingRouteStep(0);
    setQuery("");setChapterFilter("");setKindFilter("");setGroupFilter("");setWindowOffset(undefined);
    setSelectedSceneId(sceneId);setEditResult(null);
    if (dialog !== null) {
      locatedScene.current = sceneId;
      setToolMenuOpen(false);
      setDialog(null);
    }
    dispatch({ type: "select-scene", sceneId });
  };
  const focusEndingRouteStep = (step: number) => {
    if (endingCandidate === undefined) return;
    const nextStep = Math.max(0, Math.min(endingCandidate.sceneIds.length - 1, step));
    const sceneId = endingCandidate.sceneIds[nextStep];
    if (sceneId === undefined) return;
    setEndingRouteStep(nextStep);
    setWindowOffset(undefined);
    setSelectedSceneId(sceneId);
    setEditResult(null);
    dispatch({ type: "select-scene", sceneId });
  };
  const selectEnding = (sceneId: string) => {
    setEndingSceneId(sceneId);
    setEndingCandidateIndex(0);
    setQuery("");setChapterFilter("");setKindFilter("");setGroupFilter("");setWindowOffset(undefined);
    if (sceneId === "") return;
    const review = reviewRouteToEnding(graph, sceneId);
    const candidate = review.candidates[0];
    const step = Math.max(0, (candidate?.sceneIds.length ?? 1) - 1);
    setEndingRouteStep(step);
    const focusSceneId = candidate?.sceneIds[step] ?? sceneId;
    setSelectedSceneId(focusSceneId);
    dispatch({ type: "select-scene", sceneId: focusSceneId });
  };
  const selectEndingCandidate = (index: number) => {
    const candidate = endingRouteReview?.candidates[index];
    if (candidate === undefined) return;
    setEndingCandidateIndex(index);
    setEndingRouteStep(candidate.sceneIds.length - 1);
    setWindowOffset(undefined);
    const sceneId = candidate.sceneIds.at(-1)!;
    setSelectedSceneId(sceneId);
    dispatch({ type: "select-scene", sceneId });
  };
  const activeFilterCount = [chapterFilter, kindFilter, groupFilter].filter(Boolean).length;
  const openDialog = (next: RouteDialog, trigger: HTMLButtonElement) => {
    dialogTrigger.current = trigger;
    setEditResult(null);
    if (next === "filters") setFilterDraft({ chapter: chapterFilter, kind: kindFilter, group: groupFilter });
    if (next === "scene") {
      setSceneSection("flow");
      setTitle(selected?.title ?? "");
      setLayoutX(selected?.layout.x ?? 0);
      setLayoutY(selected?.layout.y ?? 0);
      setSelectedGroupId(selected?.layout.groupId ?? "");
      setRepairEditorOpen(false);
      setRepairTargets({});
    }
    if (next === "tools") {
      setViewportX(graph.viewport.x);
      setViewportY(graph.viewport.y);
      setViewportZoom(graph.viewport.zoom);
    }
    setDialog(next);
  };
  const closeRouteDialog = () => { setDialog(null); setEditResult(null); };
  const openRepair = () => {
    setRepairEdgeId("");
    setRepairTargets({});
    setRepairError("");
    setRepairEditorOpen(true);
  };
  const closeRepair = () => {
    setRepairEditorOpen(false);
  };
  const editFeedback = editResult && <p className={`route-edit-result route-edit-result--${editResult.tone}`} role={editResult.tone === "error" ? "alert" : "status"}>{editResult.text}</p>;

  const secondaryTools = <>
    <button type="button" className="route-secondary-tool" aria-haspopup="dialog" onClick={event => openDialog("tools", event.currentTarget)}>布局与评审</button>
    <button type="button" className="route-secondary-tool" aria-haspopup="dialog" onClick={event => openDialog("connections", event.currentTarget)}>连接 {routeWindow.edges.length}</button>
    <button type="button" className="route-secondary-tool" aria-haspopup="dialog" data-has-errors={graph.diagnostics.some(item => item.severity === "error")} onClick={event => openDialog("diagnostics", event.currentTarget)}>诊断 {graph.diagnostics.length}</button>
  </>;

  return (
    <section className="flow-panel route-workspace" aria-labelledby="flow-heading">
      <header className="route-topbar">
        <h2 id="flow-heading">故事路线</h2>
        <div className="route-toolbar">
          <label className="route-query"><StudioIcon name="search" /><input type="search" aria-label="搜索路线图" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索场景、标签或结局" /></label>
          <div className="route-tools-actions">
            <button type="button" aria-haspopup="dialog" data-filtered={activeFilterCount > 0} onClick={event => openDialog("filters", event.currentTarget)}>筛选{activeFilterCount > 0 ? ` ${activeFilterCount}` : ""}</button>
            <button type="button" className="route-more-trigger" aria-haspopup="dialog" onClick={() => setToolMenuOpen(true)}>路线工具</button>
            {secondaryTools}
          </div>
        </div>
      </header>
      {toolMenuOpen && <WorkspaceDialog title="路线工具" location={`${graph.nodes.length} 场景 · ${graph.edges.length} 连接`} className="route-dialog route-dialog--compact" onClose={() => setToolMenuOpen(false)}>
        <div className="route-tool-menu">{secondaryTools}</div>
      </WorkspaceDialog>}
      {dialog === "filters" && <WorkspaceDialog title="路线筛选" className="route-dialog route-dialog--compact route-filter-dialog" onClose={closeRouteDialog}>
        <form className="route-filter-form" onSubmit={event => {
          event.preventDefault(); setChapterFilter(filterDraft.chapter); setKindFilter(filterDraft.kind); setGroupFilter(filterDraft.group); closeRouteDialog();
        }}>
          <div className="route-filter-fields">
            <label>章节<select aria-label="路线章节过滤" value={filterDraft.chapter} onChange={event => setFilterDraft({ ...filterDraft, chapter: event.target.value })}><option value="">全部章节</option>{graph.chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}</select></label>
            <label>节点类型<select aria-label="路线节点类型过滤" value={filterDraft.kind} onChange={event => setFilterDraft({ ...filterDraft, kind: event.target.value as "" | RouteNodeKind })}><option value="">全部类型</option><option value="entry">入口</option><option value="scene">普通场景</option><option value="ending">结局</option></select></label>
            <label>视觉分组<select aria-label="路线分组过滤" value={filterDraft.group} onChange={event => setFilterDraft({ ...filterDraft, group: event.target.value })}><option value="">全部分组</option><option value="__ungrouped__">未分组</option>{graph.groups.map(group => <option key={group.groupId} value={group.groupId}>{group.title}</option>)}</select></label>
          </div>
          <div className="route-dialog-actions">
            <button type="button" disabled={!filterDraft.chapter && !filterDraft.kind && !filterDraft.group} onClick={() => setFilterDraft(EMPTY_ROUTE_FILTERS)}>清除筛选</button>
            <button type="submit" className="studio-primary">应用筛选</button>
          </div>
        </form>
      </WorkspaceDialog>}
      <div className="route-tools-surface" hidden={dialog !== "tools"}>
      <WorkspaceDialog title="布局与评审" className="route-dialog route-tools-dialog" keepMounted inline={dialog !== "tools"} onClose={closeRouteDialog}>
      <nav className="route-dialog-tabs" aria-label="布局与评审分区">
        {([["layout", "布局"], ["ending", "结局路线"], ["review", "评审与交接"]] as const).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={toolsSection === id} onClick={() => { setEditResult(null); setToolsSection(id); }}>{label}</button>)}
      </nav>
      <div className="route-dialog-content">
      <div hidden={toolsSection !== "review"}><RouteReviewPanel project={canonicalProject} graph={graph} trace={reviewTrace} blocked={reviewBlocked} onOpen={onOpenSequence} /></div>
      <div hidden={toolsSection !== "layout"} className="route-layout-toolbar" aria-label="路线布局工具">
        <div className="route-group-create"><label><span>分组 ID</span><input aria-label="新路线分组 ID" value={newGroupId} onChange={(event)=>setNewGroupId(event.target.value)} placeholder="group_route" /></label><label><span>分组名称</span><input aria-label="新路线分组名称" value={newGroupTitle} onChange={(event)=>setNewGroupTitle(event.target.value)} placeholder="路线名称" /></label><button type="button" onClick={createGroup}>创建路线分组</button></div>
        <div className="route-groups" aria-label="路线分组列表">{graph.groups.map((group)=><span className="route-group-chip" key={group.groupId}><button type="button" aria-label={`${group.collapsed?"展开":"折叠"}分组：${group.title}`} aria-pressed={group.collapsed} onClick={()=>commitMutation(onToggleGroup(group.groupId),group.collapsed?"路线分组已展开":"路线分组已折叠")}>{group.collapsed?"＋":"−"} {group.title} · {graph.nodes.filter((node)=>node.layout.groupId===group.groupId).length}</button><button type="button" aria-label={`删除分组：${group.title}`} onClick={()=>commitMutation(onDeleteGroup(group.groupId),"路线分组已删除 · 节点已解除视觉分组")}>×</button></span>)}{graph.groups.length===0&&<span>尚无自定义分组</span>}</div>
        <div className="route-viewport-controls"><label><span>视口 X</span><input type="number" aria-label="路线视口 X" value={viewportX} onChange={(event)=>setViewportX(event.currentTarget.valueAsNumber)} /></label><label><span>视口 Y</span><input type="number" aria-label="路线视口 Y" value={viewportY} onChange={(event)=>setViewportY(event.currentTarget.valueAsNumber)} /></label><label><span>缩放</span><input type="number" min="0.5" max="2" step="0.25" aria-label="路线视口缩放" value={viewportZoom} onChange={(event)=>setViewportZoom(event.currentTarget.valueAsNumber)} /></label><button type="button" onClick={saveViewport}>保存路线视口</button></div>
      </div>
      <section hidden={toolsSection !== "ending"} className="route-ending-review" aria-label="指定结局路线审阅">
        <div>
          <p className="eyebrow">ENDING ROUTE REVIEW</p>
          <label><span>目标结局</span><select aria-label="审阅结局路线" value={endingSceneId} onChange={(event)=>selectEnding(event.target.value)}><option value="">选择一个结局</option>{endingNodes.map((node)=><option key={node.id} value={node.id}>{node.title} · {node.id}</option>)}</select></label>
        </div>
        {endingRouteReview !== null && <>
          <div className={`route-ending-review__status route-ending-review__status--${endingRouteReview.status}`} role="status" aria-label="结局路线审阅状态">
            {endingRouteReview.status === "found"
              ? `已找到 ${endingRouteReview.candidates.length} 条候选路线${endingRouteReview.truncated ? "（已达安全上限）" : ""} · 忽略 ${endingRouteReview.ignoredDanglingEdgeCount} 条悬空连接`
              : endingRouteReview.status === "unreachable" ? "目标结局从项目入口不可达" : "目标不是有效结局场景"}
          </div>
          {endingCandidate !== undefined && <div className="route-ending-review__controls">
            <label><span>候选路线</span><select aria-label="结局候选路线" value={endingCandidateIndex} onChange={(event)=>selectEndingCandidate(Number(event.target.value))}>{endingRouteReview.candidates.map((candidate,index)=><option key={candidate.candidateId} value={index}>路线 {index+1} · {candidate.sceneIds.length} 场景</option>)}</select></label>
            <button type="button" aria-label="上一个审阅路线节点" disabled={endingRouteStep<=0} onClick={()=>focusEndingRouteStep(endingRouteStep-1)}>← 上一步</button>
            <span role="status" aria-label="结局路线步骤">{endingRouteStep+1} / {endingCandidate.sceneIds.length}</span>
            <button type="button" aria-label="下一个审阅路线节点" disabled={endingRouteStep>=endingCandidate.sceneIds.length-1} onClick={()=>focusEndingRouteStep(endingRouteStep+1)}>下一步 →</button>
          </div>}
        </>}
      </section>
      {dialog === "tools" && editFeedback}
      </div>
      </WorkspaceDialog>
      </div>
      <div className="route-window-controls" aria-label="路线局部窗口" data-windowed={routeWindow.hasPrevious || routeWindow.hasNext}>
        <button type="button" aria-label="上一段路线场景" disabled={!routeWindow.hasPrevious} onClick={() => setWindowOffset(Math.max(0, routeWindow.start - ROUTE_GRAPH_WINDOW_LIMIT))}>← 上一段</button>
        <span role="status" aria-label="路线窗口范围">{routeWindow.totalMatches === 0 ? "0 / 0" : `${routeWindow.start + 1}–${routeWindow.end} / ${routeWindow.totalMatches}`}</span>
        <button type="button" aria-label="下一段路线场景" disabled={!routeWindow.hasNext} onClick={() => setWindowOffset(routeWindow.end)}>下一段 →</button>
        <small>最多挂载 {ROUTE_GRAPH_WINDOW_LIMIT} 个节点 · 当前相关连接 {routeWindow.edges.length}/{routeWindow.totalLocalEdges}</small>
      </div>
      <div className="flow-canvas">
        {dialog === null && editFeedback && <div className="route-canvas-feedback">{editFeedback}</div>}
        <div className="route-canvas-toolbar">
          <div className="route-selection">
            <div><small>当前场景</small><strong title={selected?.title}>{selected?.title ?? "未选择"}</strong></div>
            <button type="button" aria-haspopup="dialog" disabled={!selected} onClick={event => openDialog("scene", event.currentTarget)}>查看场景详情</button>
          </div>
          <div className="route-summary" aria-label="路线图统计"><span>{graph.nodes.length} 场景</span><span>{graph.edges.length} 连接</span></div>
          <div className={runtimeRouteTrace.active ? "route-runtime-trace is-active" : "route-runtime-trace"} role="status" aria-label="运行路线高亮">
            {runtimeRouteTrace.active
              ? <>试玩中 · 当前：<strong>{runtimeCurrentTitle ?? "未知场景"}</strong> · 已访问 {runtimeVisitedScenes.size} 场景 · 已走连接 {runtimeVisitedEdges.size}</>
              : "Runtime 未运行 · 启动试玩后将在此投影当前、已访问和已走连接"}
          </div>
          <div className="route-canvas-controls" aria-label="路线画布缩放">
            <button type="button" aria-label="缩小路线图" disabled={routeZoom <= 0.5} onClick={() => setCanvasZoom(Math.max(0.5, routeZoom - 0.1))}>−</button>
            <output>{Math.round(routeZoom * 100)}%</output>
            <button type="button" aria-label="放大路线图" disabled={routeZoom >= 2} onClick={() => setCanvasZoom(Math.min(2, routeZoom + 0.1))}>＋</button>
            <button type="button" onClick={() => {
              const canvas = routeCanvasRef.current;
              if (canvas) { canvas.scrollLeft = 0; canvas.scrollTop = 0; }
              setCanvasMode("fit"); setCanvasZoom(null);
            }}>适应画布</button>
          </div>
        </div>
        <div ref={routeCanvasRef} className="flow-grid" aria-label="路线场景节点" tabIndex={0} onDragOver={(event)=>event.preventDefault()} onDrop={(event)=>{
          event.preventDefault();
          const sceneId = event.dataTransfer.getData("text/plain");
          const canvas = event.currentTarget, rect = canvas.getBoundingClientRect();
          if (sceneId !== "") commitMutation(onSetScenePosition(sceneId,
            (event.clientX - rect.left + canvas.scrollLeft + routeX) / routeZoom,
            (event.clientY - rect.top + canvas.scrollTop + routeY) / routeZoom), "节点位置已保存。");
        }}>
          <div className="flow-grid__surface" aria-label="路线画布表面" style={{transform:`translate(${-routeX}px, ${-routeY}px) scale(${routeZoom})`} as CSSProperties}>
          <svg className="route-connections-svg" aria-hidden="true">
            <defs>{Object.entries(ROUTE_EDGE_COLORS).map(([tone, color]) =>
              <marker key={tone} id={`${arrowMarkerId}-${tone}`} markerWidth="11" markerHeight="11" refX="10" refY="5.5" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 0L11 5.5L0 11Z" fill={color} />
              </marker>
            )}</defs>
            {routeWindow.edges.map(edge => {
              const source = visibleNodesById.get(edge.sourceSceneId);
              const target = visibleNodesById.get(edge.targetSceneId);
              if (!source || !target || edge.status !== "valid") return null;
              const tone = runtimeRouteTrace.active && runtimeVisitedEdges.has(edge.id) ? "visited" : reviewedEdgeIds.has(edge.id) ? "reviewed"
                : selectedSceneId === source.id || selectedSceneId === target.id ? "selected" : "default";
              return <path key={edge.id} data-edge-source={source.id} data-edge-target={target.id}
                d={routeConnectionPath(source, target, visibleNodes)} fill="none" stroke={ROUTE_EDGE_COLORS[tone]}
                strokeWidth={tone === "default" ? 2 : 3} strokeLinejoin="round" markerEnd={`url(#${arrowMarkerId}-${tone})`} />;
            })}
          </svg>
          {visibleNodes.map((node, index) => {
            const runtimeCurrent = runtimeRouteTrace.active && node.id === runtimeRouteTrace.currentSceneId;
            const runtimeVisited = runtimeRouteTrace.active && runtimeVisitedScenes.has(node.id);
            const routeReviewed = reviewedSceneIds.has(node.id);
            const className = [
              `route-node route-node--${node.kind}`,
              node.id === selectedSceneId ? "is-active" : "",
              routeReviewed ? "is-route-reviewed" : "",
              runtimeVisited ? "is-runtime-visited" : "",
              runtimeCurrent ? "is-runtime-current" : ""
            ].filter(Boolean).join(" ");
            return (
            <button
              key={node.id}
              id={`route-node-${node.id}`}
              className={className}
              style={{ "--node-order": index, "--route-x": `${node.layout.x}px`, "--route-y": `${node.layout.y}px` } as CSSProperties}
              aria-label={`路线场景：${node.title} · ${node.id}`}
              aria-pressed={node.id === selectedSceneId}
              aria-current={runtimeCurrent ? "step" : undefined}
              aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
              data-runtime-visited={runtimeVisited}
              data-route-reviewed={routeReviewed}
              data-route-group={node.layout.groupId}
              draggable
              onDragStart={(event)=>{event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",node.id);}}
              onKeyDown={(event)=>{if(!event.altKey)return;if(event.key==="ArrowLeft"){event.preventDefault();nudgeNode(node,"left");}else if(event.key==="ArrowRight"){event.preventDefault();nudgeNode(node,"right");}else if(event.key==="ArrowUp"){event.preventDefault();nudgeNode(node,"up");}else if(event.key==="ArrowDown"){event.preventDefault();nudgeNode(node,"down");}}}
              onClick={() => {
                if (routeWindow.hasPrevious || routeWindow.hasNext) setWindowOffset(routeWindow.start);
                setSelectedSceneId(node.id);
                setEditResult(null);
                dispatch({ type: "select-scene", sceneId: node.id });
              }}
              onDoubleClick={() => onOpenSequence(node.id)}
            >
              <span className="route-node__kind">
                {node.kind === "entry" ? "入口" : node.kind === "ending" ? "结局" : "场景"}
              </span>
              <strong>{node.title}</strong>
              <code>{node.id}</code>
              <span className="route-node__chapter">{graph.chapters.find((chapter) => chapter.id === node.chapterId)?.title ?? "未分组"}</span>
              <span className="route-node__facts">{node.facts.length === 0 ? "无控制流事实" : node.facts.map((item) => `${item.kind}:${item.label}${item.targetLabel === undefined ? "" : `→${item.targetLabel}`}`).join(" · ")}</span>
              {runtimeCurrent ? <span className="route-node__runtime-state">当前运行</span> : runtimeVisited ? <span className="route-node__runtime-state">已访问</span> : null}
              {routeReviewed && <span className="route-node__review-state">结局路线</span>}
            </button>
            );
          })}
          {visibleNodes.length === 0 && <p className="route-empty">没有匹配的路线场景。试试其他关键词或调整筛选。</p>}
          </div>
        </div>
      </div>
      {dialog === "connections" && <WorkspaceDialog title="场景连接" location={`${routeWindow.edges.length} 条连接`} className="route-dialog" onClose={closeRouteDialog}>
        <div className="edge-list" aria-label="路线连接">
          <small>连接根据剧本计算。条件、选项和调用返回会影响实际走向，请通过试玩确认。</small>
          {routeWindow.edges.map((edge) => {
            const runtimeVisited = runtimeRouteTrace.active && runtimeVisitedEdges.has(edge.id);
            const routeReviewed = reviewedEdgeIds.has(edge.id);
            return (
            <div className={["edge-row",runtimeVisited?"is-runtime-visited":"",routeReviewed?"is-route-reviewed":""].filter(Boolean).join(" ")} key={edge.id} data-testid={`route-edge-${edge.id}`} data-runtime-visited={runtimeVisited} data-route-reviewed={routeReviewed}>
              <div className="route-edge-path">
                <strong title={edge.sourceSceneId}>{sceneTitles.get(edge.sourceSceneId) ?? edge.sourceSceneId}</strong><StudioIcon name="arrow" />
                {edge.status === "valid"
                  ? <button type="button" className="edge-row__target" aria-label={`定位路线目标：${edge.label} · ${edge.targetSceneId}`} onClick={() => focusRouteScene(edge.targetSceneId)}>{sceneTitles.get(edge.targetSceneId) ?? edge.targetSceneId}</button>
                  : <span>{edge.targetSceneId} · 目标缺失</span>}
              </div>
              <button type="button" className="route-edge-edit" aria-label={`修改连接：${edge.label} · ${edge.statementId}`} onClick={() => onOpenSequence(edge.sourceSceneId, edge.statementId, true)}>{edge.label} · 修改</button>
              {runtimeVisited && <em className="edge-row__runtime-state">已走过</em>}
              {routeReviewed && <em className="edge-row__review-state">结局路线</em>}
            </div>
            );
          })}
          {routeWindow.edgesTruncated && <p className="route-empty">当前相关连接超过局部上限；请缩小搜索或切换窗口。</p>}
        </div>
      </WorkspaceDialog>}
      {selected !== undefined && dialog === "scene" && <WorkspaceDialog title="场景详情" location={selected.title} className="route-dialog route-scene-dialog" onClose={closeRouteDialog}>
        <nav className="route-dialog-tabs" aria-label="场景详情分区">
          <button type="button" aria-pressed={sceneSection === "flow"} onClick={() => { setEditResult(null); setSceneSection("flow"); }}>内部走向</button>
          <button type="button" aria-pressed={sceneSection === "layout"} onClick={() => { setEditResult(null); setSceneSection("layout"); }}>布局与属性</button>
        </nav>
        <div className="route-dialog-content">
        <div className="route-scene-flow" hidden={sceneSection !== "flow"}>
        <SceneFlowPanel key={selected.id} steps={sceneFlow} titles={stepTitles} sceneTitles={sceneTitles} sceneId={selected.id} onOpen={onOpenSequence} />
        {(selectedOutgoingEdges.length > 0 || selected.facts.some(fact => fact.targetLabel !== undefined || fact.kind === "call" || fact.kind === "return" || fact.kind === "condition")) && <div className="route-target-navigation" aria-label="控制流目标导航">
          <span>跳转、条件与分支</span>
          {selected.facts.filter((fact) => fact.kind === "call" || fact.kind === "return").map((fact) => <div key={`call-${fact.id}`}>
            <p>{fact.label}</p>
            <button type="button" aria-label={`修改控制语句：${fact.id}`} onClick={() => onOpenSequence(selected.id, fact.id, true)}>修改{fact.kind === "call" ? "调用" : "返回"}</button>
            {fact.continuationStatementId !== undefined && <button type="button" aria-label={`定位调用后续：${fact.id}`} onClick={() => onOpenSequence(selected.id, fact.continuationStatementId)}>查看返回后继续的位置</button>}
          </div>)}
          {selected.facts.filter((fact) => fact.kind === "condition").map((fact) => <button type="button" key={`condition-${fact.id}`} aria-label={`修改条件：${fact.id}`} onClick={() => onOpenSequence(selected.id, fact.id, true)}>{fact.label} · 修改条件</button>)}
          {selected.facts.filter((fact)=>fact.targetLabel!==undefined).map((fact)=>{const target=selected.facts.find((candidate)=>candidate.kind==="label"&&candidate.label===fact.targetLabel);return <button type="button" key={fact.id} disabled={target===undefined} aria-label={`打开标签目标：${fact.targetLabel}`} onClick={()=>{if(target!==undefined)onOpenSequence(selected.id,target.id);}}>{fact.kind} → {fact.targetLabel}{target===undefined?" · 缺失":""}</button>;})}
          {selectedOutgoingEdges.map((edge)=><button type="button" key={edge.id} disabled={edge.status!=="valid"} aria-label={`定位场景目标：${edge.label} · ${edge.targetSceneId}`} onClick={()=>focusRouteScene(edge.targetSceneId)}>{edge.label} → {sceneTitles.get(edge.targetSceneId) ?? edge.targetSceneId}{edge.status==="dangling"?" · 悬空":""}</button>)}
          {repairEdge !== undefined && <button type="button" className="route-target-repair-toggle" aria-haspopup="dialog" onClick={openRepair}>修改分支去向</button>}
        </div>}
        </div>
        <div className="route-inspector" hidden={sceneSection !== "layout"}>
        <div className="route-identity"><small>场景 ID</small><code>{selected.id}</code></div>
        <label><span>场景名称</span><input aria-label="路线场景名称" value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label><span>节点 X</span><input type="number" aria-label="路线节点 X" value={layoutX} onChange={event => setLayoutX(event.currentTarget.valueAsNumber)} /></label>
        <label><span>节点 Y</span><input type="number" aria-label="路线节点 Y" value={layoutY} onChange={event => setLayoutY(event.currentTarget.valueAsNumber)} /></label>
        <label><span>所属分组</span><select aria-label="节点所属分组" value={selectedGroupId} onChange={event => setSelectedGroupId(event.target.value)}><option value="">不分组</option>{graph.groups.map(group => <option key={group.groupId} value={group.groupId}>{group.title}</option>)}</select></label>
        <div className="route-nudge" aria-label="节点键盘与触控移动"><button type="button" aria-label="节点左移 24" onClick={()=>nudgeSelected("left")}>←</button><button type="button" aria-label="节点上移 24" onClick={()=>nudgeSelected("up")}>↑</button><button type="button" aria-label="节点下移 24" onClick={()=>nudgeSelected("down")}>↓</button><button type="button" aria-label="节点右移 24" onClick={()=>nudgeSelected("right")}>→</button><small>Alt＋方向键亦可移动</small></div>
        <div className="route-inspector__actions"><button type="button" onClick={saveTitle}>保存场景名称</button><button type="button" onClick={saveLayout}>保存节点布局</button><button type="button" onClick={assignGroup}>保存节点分组</button><button type="button" onClick={resetLayout}>重建自动布局</button></div>
        </div>
        {editFeedback}
        </div>
        <footer className="route-dialog-actions"><button type="button" className="studio-primary" onClick={() => onOpenSequence(selected.id)}>进入写作</button></footer>
        {repairEdge !== undefined && repairEditorOpen && <WorkspaceDialog title="修改分支去向" location={selected.title}
          className="route-dialog route-repair-dialog" initialFocusLabel="选择待修复路线连接" blocked={pendingRepair !== null} onClose={closeRepair}>
          <div className="route-repair-form" aria-label="编辑分支去向">
            <label><span>选择要修改的选项</span><select aria-label="选择待修复路线连接" value={repairEdge.id} disabled={pendingRepair !== null} onChange={(event) => { setRepairEdgeId(event.target.value); setRepairError(""); }}>{repairableEdges.map((edge) => <option key={edge.id} value={edge.id}>{edge.label} · {edge.id}</option>)}</select></label>
            <RouteTargetPicker key={repairEdge.id} scenes={session.project.scenes} sourceSceneId={selected.id} currentTargetId={repairEdge.targetSceneId} targetId={repairTargets[repairEdge.id] ?? repairEdge.targetSceneId} disabled={pendingRepair !== null} onSelect={(id) => { setRepairTargets((current) => ({ ...current, [repairEdge.id]: id })); setRepairError(""); }} />
            <label><span>目标场景 ID</span><input aria-label={`修改选择目标：${repairEdge.label}`} list={`route-repair-targets-${selected.id}`} value={repairTargets[repairEdge.id] ?? repairEdge.targetSceneId} disabled={pendingRepair !== null} onChange={event => { setRepairTargets({ ...repairTargets, [repairEdge.id]: event.target.value }); setRepairError(""); }} /></label>
            <datalist id={`route-repair-targets-${selected.id}`}>{visibleNodes.map((node) => <option key={node.id} value={node.id}>{node.title}</option>)}</datalist>
            {repairError && <p className="route-edit-result route-edit-result--error" role="alert">{repairError}</p>}
            <footer className="route-dialog-actions route-repair-actions">
              <button type="button" disabled={pendingRepair !== null} onClick={closeRepair}>取消</button>
              <button type="button" className="studio-primary" aria-label={`应用选择目标：${repairEdge.label}`} disabled={(repairTargets[repairEdge.id] ?? repairEdge.targetSceneId) === repairEdge.targetSceneId || pendingRepair !== null} onClick={() => applyChoiceTarget(repairEdge.sourceSceneId, repairEdge.id, repairEdge.targetSceneId)}>应用目标</button>
            </footer>
          </div>
        </WorkspaceDialog>}
      </WorkspaceDialog>}
      {dialog === "diagnostics" && <WorkspaceDialog title="路线诊断" className="route-dialog" onClose={closeRouteDialog}>
      <section className="route-diagnostics" aria-label="Route Compiler 诊断">
        <p className="route-compiler-cache" role="status" aria-label="Route Compiler 缓存状态">{compilerStatus}</p>
        {graph.diagnostics.length === 0 ? <p>未发现路线问题。</p> : <ul>{graph.diagnostics.map((item, index) => {const location=locateRouteDiagnostic(graph,item);const statementExists=location.status==="located"&&location.statementId!==undefined&&session.project.scenes.find((scene)=>scene.id===location.sceneId)?.statements.some((statement)=>statement.id===location.statementId)===true;return <li key={`${item.code}:${item.sceneId ?? "project"}:${item.statementId ?? index}`}><div><code>{item.code}</code><span>{item.message}</span></div><div className="route-diagnostics__actions"><button type="button" disabled={location.status!=="located"} aria-label={`定位诊断：${item.code} · ${item.sceneId??"全局"}`} onClick={()=>{if(location.status==="located")focusRouteScene(location.sceneId!);}}>定位场景</button>{statementExists&&<button type="button" aria-label={`进入诊断内容：${item.code} · ${item.statementId}`} onClick={()=>onOpenSequence(location.sceneId!,location.statementId)}>进入内容</button>}</div></li>;})}</ul>}
      </section>
      </WorkspaceDialog>}
    </section>
  );
}

type PreviewPlaytestRequest = { readonly serial: number; readonly target: NonNullable<Parameters<typeof startFormalPreview>[1]> };

interface PreviewPanelProps extends CommonProps {
  readonly onOpenStagePreset?: ((request: StagePresetRequest) => void) | undefined;
  readonly onReturnToRoutes?: (() => void) | undefined;
  readonly onPublicationIconFocusConsumed?: () => void;
  readonly focusMode?: boolean;
  readonly onFocusModeChange?: (value: boolean, trigger?: HTMLButtonElement) => void;
  readonly floating?: boolean;
  readonly directorDock?: boolean;
  readonly followPlaytestScene?: boolean;
  readonly publicationWorkflow?: PublicationWorkflow;
  readonly onPublicationWorkflowChange?: (workflow: PublicationWorkflow) => void;
  readonly beforeDeliverySave?: (signal: AbortSignal) => Promise<boolean>;
  readonly deliveryReviewNotes?: readonly PlaytestNote[];
  readonly reviewNotesError?: string;
  readonly revisionTarget?: { readonly sceneId: string; readonly statementId: string } | null;
  readonly onRevise?: (location: PlaytestNoteLocation) => void;
  readonly onRecordIssue?: (location: PlaytestNoteLocation) => void;
  readonly onFinishRevision?: () => void;
  readonly reviewDialogOpen?: boolean;
  readonly playtestRequest?: PreviewPlaytestRequest | null;
  readonly onPlaytestRequestHandled?: (result: ReviewStartResult) => void;
  readonly pendingReviewNotes?: number;
  readonly onOpenReviewNotes?: () => void;
  readonly initialPublicationStep?: number;
  readonly initialPublicationFormat?: PublicationWorkflow['format'];
  readonly reviewTrace?: RouteReviewTrace | null;
  readonly playtestProgress?: PlaytestProgressState;
  readonly onRestartPlaytest?: (format: PublicationWorkflow['format']) => void;
  readonly onReleaseFix?: (finding: WebReleaseFinding, format: PublicationWorkflow['format']) => void;
  readonly onReleaseReview?: (route: boolean, format: PublicationWorkflow['format']) => void;
  readonly continuity?: PreviewContinuity | undefined;
  readonly onContinuityChange?: ((continuity: PreviewContinuity) => void) | undefined;
  readonly hidden?: boolean;
  readonly onDraftChange?: (dirty: boolean) => void;
  readonly publicationOnly?: boolean;
  readonly onPublicationChange: (project: CanonicalProject) => void;
  readonly createCommandId: () => string;
  readonly inputDirty: boolean;
  readonly assetIndex: AssetIndex;
  readonly assetRepository: IndexedDbAssetRepository | null;
  readonly canonicalProject: CanonicalProject;
  readonly onRouteTraceChange: (trace: RuntimeRouteTrace) => void;
}

function browserDevicePixelRatio(): number {
  return typeof window === "undefined" ? 1 : window.devicePixelRatio;
}

function useDevicePixelRatio(): number {
  const [ratio, setRatio] = useState(browserDevicePixelRatio);
  useEffect(() => {
    const update = () => setRatio(browserDevicePixelRatio());
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);
  return ratio;
}

function PreviewPanel({ onOpenStagePreset, onReturnToRoutes, onPublicationIconFocusConsumed, focusMode = false, onFocusModeChange, floating = false, directorDock = false, followPlaytestScene = true, publicationWorkflow, onPublicationWorkflowChange, beforeDeliverySave, deliveryReviewNotes = [], reviewNotesError = '', revisionTarget = null, onRevise, onRecordIssue, onFinishRevision, reviewDialogOpen = false, playtestRequest = null, onPlaytestRequestHandled, pendingReviewNotes = 0, onOpenReviewNotes, session, dispatch, createCommandId, inputDirty, assetIndex, assetRepository, canonicalProject, onRouteTraceChange, onPublicationChange, publicationOnly = false, onDraftChange, hidden = false, continuity, onContinuityChange, initialPublicationStep = 0, initialPublicationFormat = "html", reviewTrace = null, playtestProgress, onRestartPlaytest, onReleaseFix, onReleaseReview }: PreviewPanelProps) {
  const focusToggle = useRef<HTMLButtonElement>(null);
  const [pickStagePreset, setPickStagePreset] = useState(false);
  const [groupStagePick, setGroupStagePick] = useState<{ lineId: string; sceneId: string; slots: readonly string[] }>();
  const stagePresetTrigger = useRef<HTMLButtonElement>(null);
  const projectRunBlocked = inputDirty || pendingDraftSceneIds(session).length > 0;
  const [publicationSettingsDirty, setPublicationSettingsDirty] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState<WebSourceReviewTarget | null>(null);
  const [publicationDialog, setPublicationDialog] = useState<"metadata" | "icon" | "materials" | "optimization" | "preparation" | "guide" | "native" | "trial" | "result" | null>(null);
  const publicationPage = useRef<HTMLElement>(null);
  const publicationMetadataTrigger = useRef<HTMLButtonElement>(null);
  const publicationBuildTrigger = useRef<HTMLButtonElement>(null);
  const publicationDeliveryTrigger = useRef<HTMLButtonElement>(null);
  const publicationDirty = publicationSettingsDirty || creditsOpen || sourcesOpen !== null;
  const [localPublicationWorkflow, setLocalPublicationWorkflow] = useState<PublicationWorkflow>(() => ({ ...DEFAULT_PUBLICATION_WORKFLOW, step: initialPublicationStep, format: initialPublicationFormat }));
  const workflow = publicationWorkflow ?? localPublicationWorkflow;
  const updateWorkflow = (patch: Partial<PublicationWorkflow>) => (onPublicationWorkflowChange ?? setLocalPublicationWorkflow)({ ...workflow, ...patch });
  const { includeProductionBundle, includeReviewNotes, includePlaytestProgress, step: publicationStep, format: publicationFormat } = workflow;
  const setPublicationStep = (value: number) => updateWorkflow({ step: value });
  const setPublicationFormat = (value: PublicationWorkflow['format']) => updateWorkflow({ format: value });
  const trialTrigger = useRef<HTMLButtonElement>(null);
  const previousPublicationLocation = useRef({ step: publicationStep, dialog: publicationDialog });
  useLayoutEffect(() => {
    const previous = previousPublicationLocation.current;
    previousPublicationLocation.current = { step: publicationStep, dialog: publicationDialog };
    if (previous.step !== publicationStep) {
      const stepBody = publicationPage.current?.querySelector<HTMLElement>(".publication-step-panel:not([hidden]) > .publication-step-body");
      if (stepBody) stepBody.scrollTop = 0;
      if (publicationDialog === null) stepBody?.querySelector("h3")?.focus({ preventScroll: true });
      return;
    }
    if (publicationDialog !== null) return;
    if ((previous.dialog === "metadata" || previous.dialog === "icon") && publicationStep === 0) {
      publicationMetadataTrigger.current?.focus({ preventScroll: true });
    }
    if (previous.dialog === "trial") trialTrigger.current?.focus({ preventScroll: true });
    if (previous.dialog === "result") {
      const trigger = publicationStep === 2 ? publicationBuildTrigger.current : publicationStep === 3 ? publicationDeliveryTrigger.current : null;
      const heading = publicationPage.current?.querySelector<HTMLElement>(".publication-step-panel:not([hidden]) .publication-step-body > h3");
      (trigger ?? heading)?.focus({ preventScroll: true });
    }
  }, [publicationStep, publicationDialog]);
  useLayoutEffect(() => {
    if (publicationOnly && onPublicationIconFocusConsumed) {
      setPublicationDialog("icon");
      onPublicationIconFocusConsumed();
    }
  }, [publicationOnly, onPublicationIconFocusConsumed]);
  useEffect(() => { onDraftChange?.(publicationDirty); }, [publicationDirty, onDraftChange]);
  useEffect(() => () => onDraftChange?.(false), [onDraftChange]);
  const [viewportProfileId, setViewportProfileId] = useState<PreviewViewportProfileId>(
    DEFAULT_PREVIEW_VIEWPORT_ID
  );
  const [customViewport, setCustomViewport] = useState({ width: 1920, height: 1080 });
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [previewMuted, setPreviewMuted] = useState(readPreviewAudioMuted);
  const [previewSettingsOpen, setPreviewSettingsOpen] = useState(false);
  const [previewTool, setPreviewTool] = useState<"start" | "commands" | null>(null);
  const previewSettingsInDialog = directorDock || floating;
  const mutePreview = (muted: boolean) => { setPreviewMuted(muted); storePreviewAudioMuted(muted); };
  const [lastStagePoint, setLastStagePoint] = useState<StageDesignPoint | null>(null);
  const [stageDirectorMessage, setStageDirectorMessage] = useState<string | null>(null);
  const devicePixelRatio = useDevicePixelRatio();
  const [resumption, releaseResumption] = useState<ReturnType<typeof resumePreviewContinuity> | null>(() => resumePreviewContinuity(canonicalProject, assetIndex, continuity));
  const [previewSource, setPreviewSource] = useState(() => ({ project: resumption!.continuity.project, assetIndex: resumption!.continuity.assetIndex }));
  useEffect(() => { releaseResumption(null); }, []);
  const [transport, transportDispatch] = useReducer(
    reducePreviewTransport,
    undefined,
    createPreviewTransportState
  );
  const [playable, setPlayable] = useState<FormalPreviewState>(() => resumption!.continuity.playable);
  const [runtimeDetailsOpen, setRuntimeDetailsOpen] = useState(() => resumption!.continuity.detailsOpen);
  const [resumed, setResumed] = useState(() => resumption!.resumed);
  const [hotUpdate, setHotUpdate] = useState<Exclude<FormalPreviewHotUpdateResult, { readonly kind: "unchanged" }> | null>(() => resumption!.update);
  const [webBuild, setWebBuild] = useState<PublicationExport | null>(null);
  const [webBuilding, setWebBuilding] = useState(false);
  const [webBuildPhase, setWebBuildPhase] = useState("正在打包当前游戏…");
  const webBuildGeneration = useRef(0);
  const webBuildController = useRef<AbortController | null>(null);
  const [webBuildError, setWebBuildError] = useState<string | null>(null);
  const releaseInspection = useWebReleaseInspection(canonicalProject, assetRepository, publicationOnly && publicationStep === 2, projectRunBlocked || publicationDirty);
  const playableActive = playable.status !== "idle";
  const presentationProject = playableActive ? previewSource.project : canonicalProject;
  const presentationIndex = playableActive ? previewSource.assetIndex : assetIndex;
  const presentationStory = useMemo(() => projectCanonicalForEditor(presentationProject).project, [presentationProject]);
  const settingsApplication = useMemo(() => createGalSettingsApplicationV1(presentationProject.settings, "web"), [presentationProject.settings]);
  const restartRequired = hotUpdate?.kind === "restart-required";
  const revisionEditing = revisionTarget !== null;
  const playbackBlocked = restartRequired || projectRunBlocked || revisionEditing || reviewDialogOpen;
  const handledPlaytestRequest = useRef<number | null>(null);
  const [reviewSerial, setReviewSerial] = useState<number | null>(null);
  const startTargetExists = previewStartTargetExists(canonicalProject, playable);
  useEffect(() => { onContinuityChange?.({ ...previewSource, playable, detailsOpen: runtimeDetailsOpen, revisionTarget }); }, [onContinuityChange, previewSource, playable, runtimeDetailsOpen, revisionTarget]);
  const previewObservation = observeFormalPreview(playable);
  useEffect(() => {
    onRouteTraceChange(playableActive ? {
      active: true,
      currentSceneId: playable.sceneId,
      currentStatementId: previewObservation.current?.statementId ?? null,
      visitedSceneIds: playable.visitedSceneIds,
      visitedEdgeIds: playable.visitedRouteEdgeIds,
      ...(playable.reviewSourceHash === null || playable.buildId === null ? {} : { review: {
        sourceHash: playable.reviewSourceHash, buildId: playable.buildId, status: playable.status, startKind: playable.startTarget?.kind ?? "unknown", reviewSerial,
        playtestSourceHash: playable.playtestSourceHash, endingId: playable.runtimeState?.terminal.kind === 'ended' ? playable.runtimeState.terminal.endingId : null, endingSceneId: playable.status === 'ended' ? playable.sceneId : null,
        endingName: playable.endingName ?? null, sceneIds: playable.visitedSceneIds, statementIds: playable.visitedStatementIds, choiceIds: playable.visitedRouteEdgeIds
      } })
    } : IDLE_RUNTIME_ROUTE_TRACE);
  }, [onRouteTraceChange, playable.sceneId, playable.visitedRouteEdgeIds, playable.visitedSceneIds, playable.visitedStatementIds, playable.reviewSourceHash, playable.buildId, playable.status, playable.startTarget, playable.endingName, playable.playtestSourceHash, playable.runtimeState?.terminal, playableActive, previewObservation.current?.statementId, reviewSerial]);
  const selectedPreset = findPreviewViewportPreset(viewportProfileId);
  const viewport = viewportProfileId === "custom" ? {
    id: "custom" as const,
    label: "自定义尺寸",
    ratioLabel: formatPreviewRatio(customViewport.width, customViewport.height),
    width: customViewport.width,
    height: customViewport.height,
    orientation: customViewport.width >= customViewport.height ? "landscape" as const : "portrait" as const
  } : selectedPreset;
  const stageSurface = createStageSurfaceMetrics(
    viewport.width,
    viewport.height,
    Math.min(devicePixelRatio, settingsApplication.display.maximumDevicePixelRatio)
  );
  const previewSceneId = playableActive && playable.sceneId !== null ? playable.sceneId : session.activeSceneId;
  const previewIndex = playableActive ? playable.statementIndex : session.previewIndex;
  const scene = findScene(presentationStory, previewSceneId);
  const statement = scene.statements[previewIndex];
  if (statement === undefined) throw new Error(`Preview index is outside scene: ${previewIndex}`);
  const previewChoiceOptions=statement.kind === "choice" ? playable.status === "waiting-choice" && playable.runtimeState?.pendingChoice?.instructionId === statement.id ? playable.runtimeState.pendingChoice.options.map(option=>({id:option.optionId,label:option.label,disabled:!!option.disabled,disabledReason:option.disabledReason})) : statement.options.map(option=>({id:option.id,label:option.label,disabled:false,disabledReason:undefined})) : [];
  const sourceSession = activeSourceSession(session);
  const pendingDraft = hasPendingDraft(session);
  const showBufferedNotice = inputDirty && session.notice.tone !== "error";
  const transportBlocked = pendingDraft || inputDirty || playableActive;
  const transportBarrier = previewTransportBarrier(
    statement,
    previewIndex,
    scene.statements.length,
    transportBlocked
  );
  const speedProfile = findPreviewSpeedProfile(transport.speedId);
  const previousTransportSceneId = useRef(session.activeSceneId);
  const stageTimeline = useMemo(
    () => compilePreviewStageTimeline(scene.statements, settingsApplication.ui.defaultTextboxTemplate),
    [scene.statements, settingsApplication.ui.defaultTextboxTemplate]
  );
  const hostCommitPending = previewObservation.pendingEffect !== null || previewObservation.pendingBarrier !== null;
  const committedPreviewIndex = playableActive && hostCommitPending ? previewIndex - 1 : previewIndex;
  const formalStagePlan = useMemo(() => deriveFormalPreviewStage(playable, settingsApplication.ui.defaultTextboxTemplate), [playable, settingsApplication.ui.defaultTextboxTemplate]);
  const sourceStagePlan = playableActive ? formalStagePlan : committedPreviewIndex < 0
    ? derivePreviewStagePlan([], 0, settingsApplication.ui.defaultTextboxTemplate)
    : stageTimeline[committedPreviewIndex] ?? derivePreviewStagePlan([], 0, settingsApplication.ui.defaultTextboxTemplate);
  const portraitDefaults = useMemo(() => layeredPortraitDefaults(layeredPortraitBindings(presentationProject), previewSceneId),
    [presentationProject.assets, presentationProject.characters, presentationProject.scenes, previewSceneId]);
  const stagePlan = useMemo(() => {
    if (!sourceStagePlan.characters.some(layer => portraitDefaults.has(layer.assetId))) return sourceStagePlan;
    const characters = sourceStagePlan.characters.map(layer => ({
      ...layer, assetId: portraitDefaults.get(layer.assetId) ?? layer.assetId,
    }));
    return { ...sourceStagePlan, characters, resourceKey: JSON.stringify([sourceStagePlan.resourceKey, characters.map(layer => layer.assetId)]) };
  }, [sourceStagePlan, portraitDefaults]);
  const dialoguePresentation = deriveDialoguePresentation(scene.statements, committedPreviewIndex, stagePlan.dialogueTemplate);
  const dialogueText = dialoguePresentation.lines.find(line => line.statementId === statement.id)?.text ?? "";
  const dialogueRevealDuration = dialogueText === "" ? 0 : galTextRevealDurationMillisecondsV1(settingsApplication, dialogueText);
  const voiceScheduled = stagePlan.audio.some((layer) => layer.bus === "voice" && layer.playback === "playing");
  const urlFactory = useMemo<PreviewUrlFactory>(browserPreviewUrlFactory, []);
  const [mediaView, mediaViewDispatch] = useReducer(
    reducePreviewMediaHost,
    stagePlan.resourceKey,
    createPreviewMediaHostState
  );
  const mediaGenerationRef = useRef(0);

  useEffect(() => {
    if (!playableActive) return;
    const result = updateFormalPreviewProject(canonicalProject, playable);
    if (result.kind === "unchanged") {
      setPreviewSource(previous => ({ ...previous, project: canonicalProject, assetIndex }));
      setHotUpdate(previous => previous?.kind === "restart-required" ? null : previous);
      return;
    }
    if (result.kind === "applied") setPlayable(result.state);
    if (result.kind === "applied") setPreviewSource(previous => ({ ...previous, project: canonicalProject, assetIndex }));
    setHotUpdate(result);
  }, [canonicalProject, playableActive]);

  useEffect(() => {
    const { designWidth: width, designHeight: height } = settingsApplication.display;
    const selected = findPreviewViewportPreset(viewportProfileId);
    if (viewportProfileId !== "custom" && selected.width === width && selected.height === height) return;
    setCustomViewport({ width, height });
    setViewportProfileId("custom");
  }, [settingsApplication.display.designHeight, settingsApplication.display.designWidth]);

  useEffect(() => () => webBuild?.dispose(), [webBuild]);
  const atlasPreview = useMemo(() => new NativeAtlasPreviewSession(), []);
  useEffect(() => () => atlasPreview.clear(), [atlasPreview]);
  useEffect(() => {
    webBuildGeneration.current += 1;
    webBuildController.current?.abort();
    setWebBuild(null);
    setWebBuilding(false);
    setWebBuildError(null);
    return () => { webBuildGeneration.current += 1; webBuildController.current?.abort(); };
  }, [canonicalProject, projectRunBlocked, publicationFormat, includeProductionBundle, includeReviewNotes, includeProductionBundle && includeReviewNotes ? deliveryReviewNotes : null, includeProductionBundle && includeReviewNotes ? reviewNotesError : null, includePlaytestProgress, includeProductionBundle && includePlaytestProgress ? playtestProgress?.completions : null, includeProductionBundle && includePlaytestProgress ? playtestProgress?.error : null]);

  useEffect(() => {
    const controller = new AbortController();
    const generation = mediaGenerationRef.current + 1;
    mediaGenerationRef.current = generation;
    let owned: LoadedPreviewMedia | undefined;
    const requiresRepository = stagePlan.background !== undefined || stagePlan.characters.length > 0 || stagePlan.audio.length > 0;
    mediaViewDispatch({ type: "begin", generation, planKey: stagePlan.resourceKey });
    if (assetRepository === null && requiresRepository) {
      mediaViewDispatch({
        type: "ready",
        generation,
        planKey: stagePlan.resourceKey,
        media: {
          planKey: stagePlan.resourceKey,
          characters: [],
          audio: [],
          errors: [...stagePlan.diagnostics, "Preview Asset repository is unavailable"],
          objectUrls: []
        }
      });
      return () => controller.abort();
    }
    const reader = assetRepository ?? { read: async () => null };
    void loadPreviewMedia(stagePlan, presentationIndex, reader, urlFactory, controller.signal)
      .then(media => atlasPreview.attach(media, presentationProject, reader, controller.signal))
      .then((media) => {
        if (controller.signal.aborted || generation !== mediaGenerationRef.current) {
          releasePreviewMedia(media, urlFactory);
          return;
        }
        owned = media;
        mediaViewDispatch({ type: "ready", generation, planKey: stagePlan.resourceKey, media });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (controller.signal.aborted) return;
        mediaViewDispatch({
          type: "failed",
          generation,
          planKey: stagePlan.resourceKey,
          errors: [...stagePlan.diagnostics, error instanceof Error ? error.message : "Preview media load failed"]
        });
      });
    return () => {
      controller.abort();
      if (owned !== undefined) releasePreviewMedia(owned, urlFactory);
    };
  }, [presentationIndex, assetRepository, stagePlan.resourceKey, urlFactory, presentationProject]);

  const loadedMedia = mediaView.status === "ready" && mediaView.planKey === stagePlan.resourceKey && mediaView.media.planKey === stagePlan.resourceKey
    ? mediaView.media
    : undefined;
  const reportRuntimeMediaError = (
    role: PreviewMediaRole,
    layer: { readonly statementId: string; readonly assetId: string }
  ) => mediaViewDispatch({
    type: "runtime-error",
    generation: mediaView.generation,
    planKey: stagePlan.resourceKey,
    error: { role, statementId: layer.statementId, assetId: layer.assetId, code: "decode-failed" }
  });
  const renderFrame = createPreviewRenderFrame(mediaView, stagePlan.resourceKey);
  const canPickStagePreset = Boolean(onOpenStagePreset && !hidden && !projectRunBlocked && !playableActive && transport.mode !== "playing" &&
    (renderFrame.background || renderFrame.characters.some(character => !character.exiting)));
  const pickingStagePreset = pickStagePreset && canPickStagePreset;
  const isStageLine = statement.kind === "dialogue" || statement.kind === "narration";
  const stageGroupSlots = useMemo(() => {
    if (!pickingStagePreset || !isStageLine) return [];
    try {
      const actors = arrangementActors(canonicalProject, scene.statements, statement.id);
      const locked = activeArrangementLocks(readCharacterArrangementLocks(canonicalProject), scene.id, actors);
      return actors.filter(actor => !locked.includes(actor.slot)).map(actor => actor.slot);
    } catch { return []; }
  }, [pickingStagePreset, isStageLine, canonicalProject, scene.id, scene.statements, statement.id]);
  const stageCharacters = renderFrame.characters.filter(character => !character.exiting);
  const eligibleGroupCharacters = stageCharacters.filter(character => stageGroupSlots.includes(character.slot ?? "primary"));
  const canPickStageGroup = eligibleGroupCharacters.length > 1;
  const stageGroup = pickingStagePreset && canPickStageGroup && groupStagePick?.sceneId === scene.id && groupStagePick.lineId === statement.id
    ? groupStagePick : undefined;
  const pickedGroupSlots = stageGroup?.slots.filter(slot => eligibleGroupCharacters.some(character => (character.slot ?? "primary") === slot)) ?? [];
  const closeStagePicker = () => { setPickStagePreset(false); setGroupStagePick(undefined); };
  useEffect(() => { closeStagePicker(); }, [scene.id, statement.id, canPickStagePreset]);
  const openStagePreset = (request: StagePresetRequest) => {
    if (document.activeElement?.closest(".stage-preset-choices")) stagePresetTrigger.current?.focus({ preventScroll: true });
    closeStagePicker();
    onOpenStagePreset?.(request);
  };
  const pickBackgroundPreset = () => {
    if (!pickingStagePreset || stageGroup || !renderFrame.background) return;
    openStagePreset({ kind: "background", sceneId: scene.id, statementId: renderFrame.background.statementId });
  };
  const selectStageCharacter = (statementId: string) => {
    if (pickingStagePreset) {
      const character = stageCharacters.find(row => row.statementId === statementId);
      if (character) {
        const slot = character.slot ?? "primary";
        if (stageGroup) {
          if (!stageGroupSlots.includes(slot)) return;
          const slots = pickedGroupSlots.includes(slot) ? pickedGroupSlots.filter(picked => picked !== slot)
            : pickedGroupSlots.length < 24 ? [...pickedGroupSlots, slot] : pickedGroupSlots;
          setGroupStagePick({ ...stageGroup, slots });
          return;
        }
        const targetId = isStageLine ? statement.id : statementId;
        openStagePreset({ kind: "character", sceneId: scene.id, statementId: targetId, objectId: `character:${slot}` });
      }
      return;
    }
    if (!inputDirty && !playableActive) dispatch({ type: "select-statement", statementId });
  };
  const mediaErrorCount = previewMediaErrorCount(mediaView);
  const selectedStageStatement = scene.statements.find((candidate) => candidate.id === session.selectedStatementId);
  const placeOnStage = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pickingStagePreset) return;
    const target = event.target as HTMLElement;
    if (target.closest("button, input, select, textarea, .stage-chrome") !== null) return;
    const point = mapClientPointToStage(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect(), viewport.width, viewport.height);
    if (point === null) {
      setStageDirectorMessage("画布坐标无效，未修改剧情");
      return;
    }
    setLastStagePoint(point);
    if (stagePlan.camera !== undefined && (stagePlan.camera.x !== 0 || stagePlan.camera.y !== 0 || stagePlan.camera.zoom !== 1 || stagePlan.camera.rotation !== 0)) {
      setStageDirectorMessage("镜头构图生效时角色点选定位已锁定；请先选择 Camera Reset，避免写入屏幕坐标而污染舞台坐标");
      return;
    }
    if (playableActive || pendingDraft || inputDirty || selectedStageStatement === undefined) {
      setStageDirectorMessage(playableActive ? "正式 Runtime 运行中，画布编辑已锁定" : "请先提交草稿并选择角色 Show/Move 演出");
      return;
    }
    const placement = createStagePlacementPatch(selectedStageStatement, point, viewport.width, viewport.height);
    if (!placement.ok) {
      setStageDirectorMessage(placement.message);
      return;
    }
    dispatch({
      type: "patch-direction",
      commandId: createCommandId(),
      statementId: placement.statementId,
      parameters: placement.parameters
    });
    setStageDirectorMessage(`${placement.slot} 已定位到 X ${placement.xPercent}% · Y ${placement.yPercent}%`);
  };

  useEffect(() => {
    if (previousTransportSceneId.current === session.activeSceneId) return;
    previousTransportSceneId.current = session.activeSceneId;
    transportDispatch({ type: "reset" });
  }, [session.activeSceneId]);

  useEffect(() => {
    if (!followPlaytestScene || hidden || revisionEditing || playtestRequest !== null || !playableActive || playable.sceneId === null || restartRequired || !session.project.scenes.some(scene => scene.id === playable.sceneId)) return;
    if (session.activeSceneId !== playable.sceneId) {
      dispatch({ type: "select-scene", sceneId: playable.sceneId });
    }
  }, [dispatch, followPlaytestScene, hidden, playable.sceneId, playableActive, session.activeSceneId, session.project.scenes, restartRequired, revisionEditing, playtestRequest]);

  useEffect(() => {
    if ((!playableActive && !hidden) || transport.mode !== "playing") return;
    transportDispatch({ type: "pause", reason: "manual" });
  }, [hidden, playableActive, transport.mode]);

  useEffect(() => {
    if (!transportBlocked && transport.stopReason === "blocked") {
      transportDispatch({ type: "reset" });
    }
  }, [transportBlocked, transport.stopReason]);

  useEffect(() => {
    if (hidden || transport.mode !== "playing") return;
    if (transportBarrier !== undefined) {
      transportDispatch({ type: "pause", reason: transportBarrier });
      return;
    }
    const timer = setTimeout(() => {
      dispatch({ type: "step-preview", direction: 1 });
    }, previewStepDelayMs(statement, transport.speedId));
    return () => clearTimeout(timer);
  }, [
    dispatch,
    hidden,
    session.activeSceneId,
    statement.id,
    transport.mode,
    transport.speedId,
    transportBarrier
  ]);

  const togglePlayback = () => {
    if (playableActive) return;
    if (transport.mode === "playing") {
      transportDispatch({ type: "pause", reason: "manual" });
      return;
    }
    if (transportBarrier !== undefined) {
      transportDispatch({ type: "pause", reason: transportBarrier });
      return;
    }
    transportDispatch({ type: "play" });
  };

  const stepPreview = (direction: -1 | 1) => {
    if (playableActive) return;
    transportDispatch({ type: "pause", reason: "manual-step" });
    dispatch({ type: "step-preview", direction });
  };

  const beginPlayablePreview = (target: PreviewPlaytestRequest["target"] = { kind: "entry" }) => {
    if (projectRunBlocked) return;
    setPreviewTool(null);
    setReviewSerial(null);
    onFinishRevision?.();
    transportDispatch({ type: "reset" });
    setHotUpdate(null);
    setResumed(false);
    setPreviewSource({ project: canonicalProject, assetIndex });
    setPlayable(startFormalPreview(canonicalProject, target));
  };

  const restartPlayablePreview = () => {
    if (projectRunBlocked) return;
    setReviewSerial(null);
    onFinishRevision?.();
    transportDispatch({ type: "reset" });
    setHotUpdate(null);
    setResumed(false);
    setPreviewSource({ project: canonicalProject, assetIndex });
    setPlayable(startFormalPreview(canonicalProject, startTargetExists ? playable.startTarget ?? { kind: "entry" } : { kind: "entry" }));
  };

  const exitPlayablePreview = () => {
    setReviewSerial(null);
    onFinishRevision?.();
    setHotUpdate(null);
    setResumed(false);
    setPlayable(createIdleFormalPreviewState());
  };

  useEffect(() => {
    if (!playtestRequest || projectRunBlocked || handledPlaytestRequest.current === playtestRequest.serial) return;
    handledPlaytestRequest.current = playtestRequest.serial;
    transportDispatch({ type: "reset" }); setHotUpdate(null); setResumed(false); setPreviewSource({ project: canonicalProject, assetIndex });
    const started = startFormalPreview(canonicalProject, playtestRequest.target);
    setPlayable(started); setReviewSerial(playtestRequest.serial);
    onPlaytestRequestHandled?.({ serial: playtestRequest.serial, sourceHash: started.reviewSourceHash, started: started.status !== 'error' && started.status !== 'idle' });
  }, [playtestRequest, projectRunBlocked, canonicalProject, assetIndex, onPlaytestRequestHandled]);

  const preparePlayableWeb = async () => {
    const directory = publicationFormat !== 'html', websiteOnly = publicationFormat === 'website';
    if (projectRunBlocked || publicationDirty || webBuilding || !releaseInspection.ready) return;
    webBuildController.current?.abort();
    const controller = new AbortController(); webBuildController.current = controller;
    const generation = ++webBuildGeneration.current;
    setWebBuild(null);
    setWebBuildError(null);
    setWebBuilding(true); setWebBuildPhase(includeProductionBundle ? "正在保存当前工程…" : "正在打包当前游戏…");
    setPublicationDialog("result");
    try {
      if (includeProductionBundle && includeReviewNotes && reviewNotesError) throw Error("校订记录尚未完整读取或保存。请在检查页核对或备份原记录，或取消附带校订记录后生成。");
      if (includeProductionBundle && includePlaytestProgress && playtestProgress?.error) throw Error("试玩进度尚未完整读取或保存。请在检查页重试，或取消附带试玩进度后生成。");
      if (includeProductionBundle && beforeDeliverySave && !await beforeDeliverySave(controller.signal)) throw Error("工程尚未保存成功，请检查保存状态后重新生成制作交付包。");
      controller.signal.throwIfAborted();
      setWebBuildPhase("正在生成游戏文件…");
      const { default: runtime } = await import("virtual:world-player-export");
      const reader = assetRepository ?? { read: async () => null };
      const artifact = directory
        ? await createFormalWebDirectoryArtifact(canonicalProject, reader, runtime, controller.signal, atlasPreview.verification.verify, websiteOnly ? 'website' : 'local')
        : await createFormalWebArtifact(canonicalProject, reader, runtime, controller.signal, atlasPreview.verification.verify);
      const production = includeProductionBundle ? await createWebDeliveryBundle(canonicalProject, assetIndex, reader, artifact, includeReviewNotes ? deliveryReviewNotes : null, controller.signal, label => { if (generation === webBuildGeneration.current) setWebBuildPhase(label); }, includePlaytestProgress ? playtestProgress?.completions ?? [] : null) : null;
      if (generation !== webBuildGeneration.current) return;
      const contents = "archive" in artifact ? new Uint8Array(artifact.archive) : artifact.html;
      const game = new Blob([contents], { type: directory ? "application/zip" : "text/html;charset=utf-8" });
      const href = URL.createObjectURL(game);
      const trial = !directory && firstTrial ? {
        plan: firstTrial, game, digest: artifact.projectDigest, name: publicationInfo.name, version: publicationInfo.version,
      } : undefined;
      let productionHref: string | null = null;
      try { productionHref = production ? URL.createObjectURL(new Blob([new Uint8Array(production.archive)], { type: "application/zip" })) : null; } catch (error) { URL.revokeObjectURL(href); throw error; }
      setWebBuild({ ...(trial ? { trial } : {}), filename: artifact.filename, byteLength: artifact.byteLength, projectDigest: artifact.projectDigest, optimizationReport: artifact.optimizationReport, directory, websiteOnly, href, ...(production && productionHref ? { production: { href: productionHref, filename: production.filename, byteLength: production.byteLength, notesIncluded: includeReviewNotes, progressIncluded: includePlaytestProgress } } : {}), dispose: () => { URL.revokeObjectURL(href); if (productionHref) URL.revokeObjectURL(productionHref); } });
    } catch (error) {
      if (generation === webBuildGeneration.current) {
        if (error instanceof WebReleaseValidationError) {
          releaseInspection.receiveBuildFailure(error.findings);
          setWebBuildError("生成前发现文件或工程问题。请打开检查详情修复后重试。");
        } else setWebBuildError(error instanceof Error ? error.message : String(error));
      }
    } finally {
      if (generation === webBuildGeneration.current) setWebBuilding(false);
    }
  };

  const cancelWebBuild = () => {
    webBuildController.current?.abort();
    webBuildGeneration.current++;
    setWebBuilding(false);
    setWebBuildError("构建已取消，可以重新生成。");
  };

  const playableSceneTitle = presentationProject.scenes.find(item => item.id === playable.sceneId)?.title ?? scene.title;
  const playableStatus = playable.status === "waiting-choice"
    ? `请选择路线 · 已经过 ${playable.visitedSceneIds.length} 个场景`
    : playable.status === "waiting-effect"
      ? "演出等待确认 · 请在下方完成或取消"
      : playable.status === "waiting-barrier"
        ? "操作需要确认 · 请查看下方说明"
    : playable.status === "ended"
      ? `流程完成：${playable.endingName ?? "未命名结局"}`
      : playable.status === "error"
        ? `流程中止：${playable.error ?? "未知错误"}`
        : playable.status === "paused"
          ? `已暂停 · ${playableSceneTitle}`
          : `试玩中 · ${playableSceneTitle} · 已走 ${playable.visitedStatementIds.length} 个步骤`;
  const reconciliationOperationCount = (previewObservation.reconciliation?.compensations.length ?? 0) + (previewObservation.reconciliation?.replayEffects.length ?? 0);
  const historyStatus = previewObservation.history?.transient
    ? "正在定位选中步骤"
    : previewObservation.reconciliation === null
      ? "当前位置已记录"
      : reconciliationOperationCount === 0
        ? "已恢复历史位置"
        : `已恢复历史位置与演出（${reconciliationOperationCount} 项）`;

  const currentRevisionLocation: PlaytestNoteLocation | null = playable.sceneId && previewObservation.current?.statementId && playable.reviewSourceHash ? { sceneId: playable.sceneId, statementId: previewObservation.current.statementId, sceneTitle: playableSceneTitle, excerpt: String(presentationProject.scripts[playable.sceneId]?.statements.find(item => item.id === previewObservation.current?.statementId)?.text ?? presentationProject.scripts[playable.sceneId]?.statements.find(item => item.id === previewObservation.current?.statementId)?.prompt ?? "").slice(0, 400), sourceHash: playable.reviewSourceHash } : null;
  const revisionLocationExists = currentRevisionLocation !== null && canonicalProject.scripts[currentRevisionLocation.sceneId]?.statements.some(item => item.id === currentRevisionLocation.statementId) === true;
  const transportStatus = playableActive
    ? "完整流程试玩接管中"
    : transport.mode === "playing"
      ? `运行中 · ${speedProfile.label}`
      : previewStopReasonLabel(transport.stopReason ?? transportBarrier);
  const publicationInfo = readWebPublication(canonicalProject);
  const firstTrial = readTrial(canonicalProject);
  const publicationFormatName = publicationFormat === "html" ? "单文件 HTML" : publicationFormat === "website" ? "网站上传 ZIP" : "网页目录 ZIP";
  const openStart = () => setPreviewTool("start");
  const openDetails = () => setRuntimeDetailsOpen(true);
  const startStep = previewTool === "start" ? scene.statements.findIndex(item => item.id === session.selectedStatementId) + 1 : 0;
  const muteControl = <label className="preview-safe-toggle" title="只影响本机编辑器预览；会记住选择。"><input type="checkbox" aria-label="预览静音" checked={previewMuted} onChange={event => mutePreview(event.target.checked)} />{floating ? "静音" : "预览静音"}</label>;
  const detailsTrigger = <button type="button" className="preview-details-trigger" aria-haspopup="dialog" data-error={playable.status === "error"} onClick={openDetails}>调试详情</button>;
  const content = <>
      {!publicationOnly && <>
      {floating && <div className="preview-overlay-toolbar" aria-label="试玩工具">
        {muteControl}
        <button type="button" aria-haspopup="dialog" onClick={() => setPreviewSettingsOpen(true)}>预览设置</button>
        <button type="button" aria-haspopup="dialog" disabled={playableActive || projectRunBlocked} onClick={openStart}>选择试玩起点</button>
        {detailsTrigger}
      </div>}
      <div className="preview-stage-area">
      <div className="panel-heading">
        <div><p className="eyebrow">LIVE PREVIEW</p><h2 id="preview-heading">即时预览</h2></div>
        {directorDock && <div className="director-preview-actions">
          {muteControl}
          <button type="button" aria-haspopup="dialog" onClick={() => setPreviewSettingsOpen(true)}>预览设置</button>
        </div>}
        <button ref={focusToggle} id="preview-focus-toggle" type="button" className="preview-focus-toggle" title={focusMode ? '返回原来的编辑布局与校订任务，不重新启动试玩。' : '收起编辑区和任务详情，查看舞台与正文。'} aria-pressed={focusMode} onClick={event => onFocusModeChange?.(!focusMode, event.currentTarget)}>{focusMode ? '返回编辑布局' : '专注预览'}</button>
        <span className={pendingDraft ? "live-badge is-locked" : inputDirty ? "live-badge is-buffered" : "live-badge"}>
          {pendingDraft ? "LOCKED" : inputDirty ? "BUFFER" : "LIVE"}
        </span>
      </div>
      {(!previewSettingsInDialog || previewSettingsOpen) && <WorkspaceDialog inline={!previewSettingsInDialog} title="预览设置" className="director-settings-dialog" onClose={() => setPreviewSettingsOpen(false)}>
      <div className="preview-size-toolbar">
        <label htmlFor="preview-viewport-profile">预览尺寸</label>
        <select
          id="preview-viewport-profile"
          value={viewportProfileId}
          onChange={(event) => setViewportProfileId(event.target.value as PreviewViewportProfileId)}
        >
          {PREVIEW_VIEWPORT_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.ratioLabel} · {preset.label}
            </option>
          ))}
          <option value="custom">自定义 · 精确尺寸</option>
        </select>
        <span>{viewport.width} × {viewport.height}</span>
        <label className="preview-safe-toggle"><input type="checkbox" checked={showSafeArea} onChange={(event) => setShowSafeArea(event.target.checked)} />安全区</label>
        {!previewSettingsInDialog && muteControl}
      </div>
      {viewportProfileId === "custom" && (
        <div className="preview-custom-size" aria-label="自定义预览尺寸">
          <label>
            <span>宽</span>
            <input
              aria-label="自定义预览宽度"
              type="number"
              min={MIN_PREVIEW_DIMENSION}
              max={MAX_PREVIEW_DIMENSION}
              value={customViewport.width}
              onChange={(event) => setCustomViewport((current) => ({
                ...current,
                width: normalizePreviewDimension(event.target.valueAsNumber, current.width)
              }))}
            />
          </label>
          <span aria-hidden="true">×</span>
          <label>
            <span>高</span>
            <input
              aria-label="自定义预览高度"
              type="number"
              min={MIN_PREVIEW_DIMENSION}
              max={MAX_PREVIEW_DIMENSION}
              value={customViewport.height}
              onChange={(event) => setCustomViewport((current) => ({
                ...current,
                height: normalizePreviewDimension(event.target.valueAsNumber, current.height)
              }))}
            />
          </label>
          <output aria-label="自定义预览比例">{viewport.ratioLabel}</output>
        </div>
      )}
      </WorkspaceDialog>}
      <div className="stage-director-strip" role="status" data-stage-director={playableActive ? "locked" : "ready"}
        data-placement-relevant={stageDirectorMessage !== null || (selectedStageStatement?.kind === "direction" && selectedStageStatement.command === "show")}>
        <strong>舞台定位</strong>
        <span>{stageDirectorMessage ?? "选中角色演出后，点击舞台设置角色位置。"}</span>
      </div>
      {onOpenStagePreset && <div className="stage-preset-actions" onKeyDown={event => {
        if (event.key !== "Escape" || !pickingStagePreset) return;
        event.preventDefault();
        event.stopPropagation();
        closeStagePicker();
        stagePresetTrigger.current?.focus({ preventScroll: true });
      }}>
        <button type="button" ref={stagePresetTrigger} aria-disabled={!canPickStagePreset} aria-pressed={pickingStagePreset}
          title="在舞台上选立绘或背景，打开预设和静音预览"
          onClick={() => { if (canPickStagePreset) { if (pickingStagePreset) closeStagePicker(); else setPickStagePreset(true); } }}>从舞台取用预设</button>
        {pickingStagePreset && <div className="stage-preset-choices" role="group" aria-label="可取用预设的舞台对象">
          {canPickStageGroup && <button type="button" aria-pressed={!!stageGroup} onClick={() => setGroupStagePick(stageGroup ? undefined : { sceneId: scene.id, lineId: statement.id, slots: [] })}>多选立绘</button>}
          {!stageGroup && renderFrame.background && <button type="button" aria-haspopup="dialog" onClick={pickBackgroundPreset}>背景转场</button>}
          {(stageGroup ? eligibleGroupCharacters : stageCharacters).map(character => <button type="button" key={character.slot ?? "primary"}
            aria-pressed={stageGroup ? pickedGroupSlots.includes(character.slot ?? "primary") : undefined}
            aria-haspopup={stageGroup ? undefined : "dialog"} onClick={() => selectStageCharacter(character.statementId)}>
            {assetIndex.assets.find(asset => asset.assetId === character.assetId)?.displayName ?? character.assetId} · {character.slot ?? "primary"}
          </button>)}
          {stageGroup && <button type="button" className="studio-primary" aria-haspopup="dialog" disabled={pickedGroupSlots.length < 2} onClick={() => {
            const [first, ...rest] = pickedGroupSlots;
            if (first && rest.length) openStagePreset({ kind: "character-group", sceneId: scene.id, statementId: statement.id,
              slots: [first, ...rest], returnTo: stagePresetTrigger.current });
          }}>取用预设 · {pickedGroupSlots.length} 人</button>}
        </div>}
      </div>}
      <div className="stage-viewport">
        <div
          className={`stage-preview stage-preview--${viewport.orientation}`}
          data-testid="preview-stage"
          data-picking-stage-preset={pickingStagePreset || undefined}
          data-preview-profile={viewport.id}
          data-preview-width={viewport.width}
          data-preview-height={viewport.height}
          data-stage-surface="design-pixels"
          data-stage-dpr={stageSurface.effectiveDpr}
          data-stage-requested-dpr={stageSurface.requestedDpr}
          data-stage-pixel-width={stageSurface.pixelWidth}
          data-stage-pixel-height={stageSurface.pixelHeight}
          data-stage-resolution-limited={stageSurface.resolutionLimited}
          data-host-commit-pending={hostCommitPending}
          data-settings-platform="web"
          data-settings-application={settingsApplication.version}
          data-settings-quality={settingsApplication.display.quality}
          data-settings-safe-area={settingsApplication.display.safeArea}
          data-settings-orientation={settingsApplication.display.orientation}
          data-settings-text-cps={settingsApplication.text.charactersPerSecond}
          data-settings-text-minimum={settingsApplication.text.minimumDisplayMilliseconds}
          data-settings-text-punctuation={settingsApplication.text.punctuationDelayMilliseconds}
          data-settings-allow-hold={settingsApplication.advance.allowHold}
          data-settings-wait-for-voice={settingsApplication.advance.waitForVoice}
          data-settings-input-pointer={settingsApplication.input.pointer}
          data-settings-input-keyboard={settingsApplication.input.keyboard}
          data-settings-input-touch={settingsApplication.input.touch}
          data-settings-input-gamepad={settingsApplication.input.gamepad}
          data-settings-high-contrast={settingsApplication.accessibility.highContrast}
          data-settings-reduce-motion={settingsApplication.accessibility.reduceMotion}
          data-settings-reduce-flashing={settingsApplication.accessibility.reduceFlashing}
          data-settings-audio-master={settingsApplication.resolved.values.audio.master}
          data-settings-audio-bgm={settingsApplication.resolved.values.audio.bgm}
          data-settings-audio-voice={settingsApplication.resolved.values.audio.voice}
          data-settings-audio-sfx={settingsApplication.resolved.values.audio.sfx}
          data-settings-audio-ambient={settingsApplication.resolved.values.audio.ambient}
          data-settings-audio-ui={settingsApplication.resolved.values.audio.ui}
          data-settings-audio-voice-ducking={settingsApplication.resolved.values.audio.voiceDucking}
          data-settings-stage-duration={settingsApplication.stage.defaultDurationMilliseconds}
          data-settings-stage-easing={settingsApplication.stage.defaultEasing}
          data-settings-choice-layout={settingsApplication.choice.layout}
          data-settings-choice-numbers={settingsApplication.choice.showOptionNumbers}
          data-settings-textbox-default={settingsApplication.ui.defaultTextboxTemplate}
          data-settings-input-hints={settingsApplication.ui.showInputHints}
          data-settings-audio-resume={settingsApplication.audio.resumeAfterInterruption}
          data-text-reveal-duration={dialogueRevealDuration}
          onPointerDown={placeOnStage}
          onClick={pickingStagePreset ? event => {
            if (!(event.target as HTMLElement).closest("button, input, select, textarea, .stage-chrome")) pickBackgroundPreset();
          } : undefined}
          onKeyDown={pickingStagePreset ? event => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            closeStagePicker();
            stagePresetTrigger.current?.focus({ preventScroll: true });
          } : undefined}
          style={{
            "--preview-aspect": `${viewport.width} / ${viewport.height}`,
            "--preview-design-ratio": viewport.width / viewport.height,
            "--gal-font-scale": settingsApplication.text.fontScale,
            "--gal-message-opacity": settingsApplication.text.messageWindowOpacity,
            "--gal-line-height": settingsApplication.text.lineHeight,
            "--gal-letter-spacing": `${settingsApplication.text.letterSpacingEm}em`,
            "--gal-text-reveal-duration": `${dialogueRevealDuration}ms`
          } as CSSProperties}
        >
          <div className="stage-chrome">
            <span>{scene.title}</span>
            <span className="stage-chrome__metrics">
              <span>{viewport.ratioLabel} · Balanced</span>
              <small>
                DPR {stageSurface.effectiveDpr.toFixed(2)}
                {lastStagePoint === null ? "" : ` · ${Math.round(lastStagePoint.x)},${Math.round(lastStagePoint.y)}`}
              </small>
            </span>
          </div>
          {showSafeArea && settingsApplication.display.safeArea === "system" && <div className="stage-safe-area" data-testid="preview-safe-area" aria-hidden="true" />}
          <PreviewCanvasHost
            frame={renderFrame}
            designWidth={viewport.width}
            designHeight={viewport.height}
            pixelWidth={stageSurface.pixelWidth}
            pixelHeight={stageSurface.pixelHeight}
            selectedStatementId={session.selectedStatementId}
            pickedCharacterSlots={stageGroup ? pickedGroupSlots : undefined}
            onSelect={selectStageCharacter}
            onStagePoint={setLastStagePoint}
            onRuntimeError={reportRuntimeMediaError}
            defaultDurationMilliseconds={settingsApplication.stage.defaultDurationMilliseconds}
            defaultEasing={settingsApplication.stage.defaultEasing}
          />
          <div className="stage-audio-stack" aria-live="polite">
            {loadedMedia?.audio.map((layer) => {
              const playback = playbackBlocked || hidden ? "paused" : stagePlan.audio.find((candidate) => candidate.bus === layer.bus)?.playback ?? layer.playback;
              return <PreviewAudioLayer
                key={`${layer.bus}:${layer.statementId}:${layer.url}`}
                layer={{ ...layer, playback }}
                muted={previewMuted}
                appliedVolume={galAudioGainV1(
                  settingsApplication,
                  (["bgm", "voice", "sfx", "ambient", "ui"].includes(layer.bus) ? layer.bus : "sfx") as GalAudioBusV1,
                  layer.volume,
                  voiceScheduled
                )}
                onDecodeError={() => reportRuntimeMediaError("audio", layer)}
              />;
            })}
          </div>
          {mediaView.status === "loading" && <div className="stage-media-loading" role="status">正在验证预览资源…</div>}
          {loadedMedia !== undefined && mediaErrorCount > 0 && (
            <div className="stage-media-errors" role="status" data-runtime-errors={mediaView.runtimeErrors.length}>
              <strong>安全占位</strong><span>{mediaErrorCount} 项资源未执行</span>
              <details><summary>查看预览问题</summary><ul>
                {loadedMedia.errors.map((error, index) => <li key={`load-${index}`}>{error}</li>)}
                {mediaView.runtimeErrors.map((error, index) => <li key={`decode-${index}`}>{error.statementId}：{error.assetId} · {error.role} 解码失败，请检查原素材。</li>)}
              </ul></details>
            </div>
          )}
        </div>
      </div>
          <PreviewTranscript sceneId={scene.id} statementId={statement.id} template={dialoguePresentation.template} highContrast={settingsApplication.accessibility.highContrast} reduceMotion={settingsApplication.accessibility.reduceMotion} style={{
            '--gal-font-scale': settingsApplication.text.fontScale,
            '--gal-line-height': settingsApplication.text.lineHeight,
            '--gal-letter-spacing': `${settingsApplication.text.letterSpacingEm}em`,
            '--gal-text-reveal-duration': `${dialogueRevealDuration}ms`
          } as CSSProperties}>
            {(statement.kind === "dialogue" || statement.kind === "narration") && <div key={`${statement.id}:${dialogueRevealDuration}`} className={`dialogue-presentation dialogue-presentation--${dialoguePresentation.template}`} data-dialogue-template={dialoguePresentation.template}>
              {dialoguePresentation.lines.map((item) => {
                const character = item.speakerId === undefined ? undefined : findCharacter(presentationStory.characters, item.speakerId);
                return <div className="dialogue-presentation__line" key={item.statementId}>
                  <span className="speaker-name" style={{ "--speaker-color": character?.color ?? "#8B7CFF" } as CSSProperties}>{character?.displayName ?? (item.speakerId === undefined ? "旁白" : "未知角色")}</span>
                  <p>{item.statementId === statement.id && dialogueRevealDuration > 0
                    ? <OrderedReadingText key={item.text} text={item.text} locale="und" duration={dialogueRevealDuration}/>
                    : item.text}</p>
                </div>;
              })}
            </div>}
            {statement.kind === "direction" && <div className="stage-note"><span>演出预览</span><strong>{describeDirection(statement, presentationIndex)}</strong></div>}
            {statement.kind === "wait" && <div className="stage-note"><span>等待</span><strong>{statement.duration} ms</strong></div>}
            {statement.kind === "choice" && (
              <div className="choice-preview" data-choice-layout={settingsApplication.choice.layout}>
                <strong>{statement.prompt}</strong>
                {previewChoiceOptions.map((option, optionIndex) => playable.status === "waiting-choice"
                  ? <button key={option.id} type="button" disabled={playbackBlocked || option.disabled} onClick={() => setPlayable(selectFormalPreviewChoice(playable, option.id))} aria-label={`选择路线：${option.label}`}>{settingsApplication.choice.showOptionNumbers && <b data-choice-number aria-hidden="true">{optionIndex + 1}</b>}{option.label}{option.disabled && <small>{option.disabledReason ?? "尚未满足选择条件"}</small>}</button>
                  : <span key={option.id}>{settingsApplication.choice.showOptionNumbers && <b data-choice-number aria-hidden="true">{optionIndex + 1}</b>}{option.label}</span>)}
                {playable.status === "waiting-choice" && !previewChoiceOptions.some(option=>!option.disabled) && <p role="status">当前没有可选项，请返回修改条件或读取先前进度。</p>}
              </div>
            )}
            {statement.kind === "end" && <div className="ending-preview"><span>ENDING</span><strong>{statement.endingName}</strong></div>}
          </PreviewTranscript>
      </div>
      <div className="preview-session-area">
      {resumed && playableActive && <p className="preview-resume-notice" role="status" aria-label="试玩接续状态">已接续上次试玩，当前位置、选择和历史均已保留。</p>}
      <div hidden={playableActive} className="preview-control-dock" aria-label="预览核心控制">
        <div className="preview-transport">
          <button aria-label="上一步" onClick={() => stepPreview(-1)} disabled={playableActive || previewIndex === 0}>←</button>
          <div><strong>{previewIndex + 1} / {scene.statements.length}</strong><small>{statementKindLabel(statement)} · {statement.id}</small></div>
          <button aria-label="下一步" onClick={() => stepPreview(1)} disabled={playableActive || previewIndex === scene.statements.length - 1}>→</button>
        </div>
        <div className="preview-playback" aria-label="预览运行控制">
          <button
            className={transport.mode === "playing" ? "preview-playback__toggle is-playing" : "preview-playback__toggle"}
            onClick={togglePlayback}
            disabled={transport.mode !== "playing" && transportBarrier !== undefined}
            aria-label={transport.mode === "playing" ? "暂停预览" : "开始预览"}
          >
            <span aria-hidden="true">{transport.mode === "playing" ? "Ⅱ" : "▶"}</span>
            {transport.mode === "playing" ? "暂停" : "运行"}
          </button>
          <label>
            <span>测试倍率</span>
            <select
              aria-label="预览测试倍率"
              value={transport.speedId}
              onChange={(event) => transportDispatch({
                type: "set-speed",
                speedId: event.target.value as PreviewSpeedId
              })}
            >
              {PREVIEW_SPEED_PROFILES.map((profile) => (
                <option key={profile.id} value={profile.id}>{profile.label}</option>
              ))}
            </select>
          </label>
          <output className={`preview-playback__status preview-playback__status--${transport.mode}`} aria-live="polite">
            {transportStatus}
          </output>
        </div>
      </div>
      <div className={`playable-preview playable-preview--${playable.status}`} aria-label="完整流程试玩">
        <div>
          <strong>{playableActive && playable.startTarget?.kind !== "entry" ? "局部内容试玩" : "完整故事试玩"}</strong>
          <small aria-live="polite">{playableActive ? playableStatus : "从故事开头出发，体验选择与结局。"}</small>
          {playableActive && playable.startTarget?.kind !== "entry" && <small>从默认变量启动，完整路线仍需从故事入口确认。</small>}
        </div>
        {!playableActive && <div className="preview-launch-actions">
          <button type="button" className="studio-primary" onClick={() => beginPlayablePreview()} disabled={projectRunBlocked}>试玩完整流程</button>
          {!floating && <button type="button" aria-haspopup="dialog" disabled={projectRunBlocked} onClick={openStart}>选择试玩起点</button>}
        </div>}
        {(playable.status === "ended" || playable.status === "error") && (
          <>
            {onReturnToRoutes && <button type="button" className="studio-primary" disabled={projectRunBlocked} onClick={onReturnToRoutes}>返回路线试玩</button>}
            <button type="button" onClick={restartPlayablePreview} disabled={projectRunBlocked}>重新试玩</button>
          </>
        )}
        {playableActive && currentRevisionLocation && onRevise && <button type="button" disabled={projectRunBlocked || revisionEditing || !revisionLocationExists} onClick={() => onRevise(currentRevisionLocation)}>修改当前内容</button>}
        {playableActive && currentRevisionLocation && onRecordIssue && <button type="button" disabled={projectRunBlocked || reviewDialogOpen} onClick={() => onRecordIssue(currentRevisionLocation)}>记录问题</button>}
        {playableActive && <button type="button" className="playable-preview__secondary" onClick={exitPlayablePreview}>退出试玩</button>}
      </div>
      {playableActive && playable.status !== "error" && (
        <div className="runtime-debug-actions" aria-label="Runtime 调试控制" role="group">
          <div className="runtime-debug-actions__history">
            <strong>试玩记录 {previewObservation.history?.cursor ?? 0}/{previewObservation.history?.length ?? 0}</strong>
            <small>{historyStatus}</small>
          </div>
          <button type="button" onClick={() => setPlayable(backFormalPreview(playable))} disabled={playbackBlocked || !previewObservation.history?.canBack} aria-label="Runtime 后退一步">← 回退</button>
          <button type="button" onClick={() => setPlayable(forwardFormalPreview(playable))} disabled={playbackBlocked || !previewObservation.history?.canForward} aria-label="Runtime 前进一步">前进 →</button>
          <button className="preview-continue-story" type="button" onClick={() => setPlayable(advanceFormalPreview(playable))} disabled={playbackBlocked || playable.status !== "presenting" && playable.status !== "paused"}>继续故事</button>
          <button className="preview-commands-trigger" type="button" aria-haspopup="dialog" onClick={() => setPreviewTool("commands")}>更多调试操作</button>
        </div>
      )}
      {playableActive && (previewObservation.pendingEffect !== null || previewObservation.pendingBarrier !== null || previewObservation.effectHost.operationCount > 0) && (
        <details className="preview-effect-details" open={previewObservation.pendingEffect !== null || previewObservation.pendingBarrier !== null}><summary>{previewObservation.pendingEffect !== null ? "演出等待确认" : previewObservation.pendingBarrier !== null ? "操作需要确认" : "演出运行详情"}</summary><section className="runtime-effect-host" aria-label="Runtime Effect Host">
          <header>
            <div><span aria-hidden="true">◆</span><strong>Effect / Stage Host</strong></div>
            <small>{previewObservation.effectHost.activeChannels.length} active · {previewObservation.effectHost.operationCount} operations</small>
          </header>
          {previewObservation.pendingEffect !== null && (
            <div className="runtime-effect-host__request" data-host-state="awaited">
              <div><strong>等待演出完成</strong><code>{previewObservation.pendingEffect.descriptorId}</code></div>
              <p>{previewObservation.pendingEffect.kind} · {previewObservation.pendingEffect.channel} · scope {previewObservation.pendingEffect.cancellationScope}</p>
              <div className="runtime-effect-host__actions">
                <button type="button" disabled={playbackBlocked} onClick={() => setPlayable(completeFormalPreviewEffect(playable))}>完成本次演出</button>
                <button type="button" disabled={playbackBlocked} className="is-secondary" onClick={() => setPlayable(cancelFormalPreviewEffect(playable))}>安全取消</button>
              </div>
            </div>
          )}
          {previewObservation.pendingBarrier !== null && (
            <div className="runtime-effect-host__request runtime-effect-host__request--barrier" data-host-state="barrier">
              <div><strong>不可逆边界</strong><code>{previewObservation.pendingBarrier.descriptorId}</code></div>
              <p>{previewObservation.pendingBarrier.reason}</p>
              <div className="runtime-effect-host__actions">
                <button type="button" disabled={playbackBlocked} onClick={() => setPlayable(approveFormalPreviewBarrier(playable))}>理解并批准</button>
                <button type="button" className="is-secondary" onClick={exitPlayablePreview}>拒绝并退出试玩</button>
              </div>
            </div>
          )}
          {previewObservation.pendingEffect === null && previewObservation.pendingBarrier === null && (
            <p className="runtime-effect-host__settled"><span aria-hidden="true">✓</span> Host 已协调 · last {previewObservation.effectHost.lastOperation ?? "none"}{previewObservation.effectHost.checkpointId === null ? "" : ` · ${previewObservation.effectHost.checkpointId.slice(0, 12)}`}</p>
          )}
        </section></details>
      )}
      {playableActive && hotUpdate !== null && (
        <section className={`runtime-hot-update runtime-hot-update--${hotUpdate.kind}`} aria-label="Runtime 热更新" aria-live="polite">
          {hotUpdate.kind === "applied" ? (
            <>
              <header><div><span aria-hidden="true">↻</span><strong>修改已同步到试玩</strong></div></header>
              <p>当前位置、历史和已选路线保持不变。</p>
            </>
          ) : (
            <>
              <header><div><span aria-hidden="true">!</span><strong>需要明确重启试玩</strong></div></header>
              <p>当前画面与诊断保留旧构建，已暂停剧情操作；不会把新脚本拼接进旧试玩。</p>
              <ul>{hotUpdate.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
              <div className="runtime-hot-update__actions">
                {!startTargetExists && <p>原启动场景或语句已删除，请从新的故事入口重新试玩。</p>}
                <button type="button" onClick={restartPlayablePreview} disabled={projectRunBlocked}>{startTargetExists ? "以当前启动目标重启" : "从故事入口重新试玩"}</button>
                <button type="button" className="is-secondary" onClick={exitPlayablePreview}>退出试玩并保留编辑</button>
              </div>
            </>
          )}
        </section>
      )}
      {!floating && detailsTrigger}
      {previewTool === "start" && !playableActive && <WorkspaceDialog title="选择试玩起点" className="preview-tool-dialog preview-start-dialog" onClose={() => setPreviewTool(null)}>
        <div className="preview-tool-choices" aria-label="Runtime 启动位置" role="group">
          <p>每次开始都会使用工程默认变量。</p>
          <button type="button" aria-label="从故事入口开始" disabled={projectRunBlocked} onClick={() => beginPlayablePreview()}><strong>从故事入口开始</strong><small>体验完整路线与结局</small></button>
          <button type="button" aria-label="从当前场景运行" disabled={projectRunBlocked} onClick={() => beginPlayablePreview({ kind: "scene", sceneId: session.activeSceneId })}><strong>从当前场景运行</strong><small>{scene.title}</small></button>
          <button type="button" aria-label="从当前语句运行" disabled={projectRunBlocked || startStep === 0} onClick={() => beginPlayablePreview({ kind: "statement", sceneId: session.activeSceneId, statementId: session.selectedStatementId })}><strong>从当前语句运行</strong><small>{scene.title} · 第 {startStep} 步</small></button>
        </div>
      </WorkspaceDialog>}
      {previewTool === "commands" && playableActive && <WorkspaceDialog title="更多调试操作" className="preview-tool-dialog" onClose={() => setPreviewTool(null)}>
        <div className="preview-tool-choices">
          <button type="button" onClick={() => { setPreviewTool(null); setPlayable(stepOverFormalPreview(playable)); }} disabled={playbackBlocked || playable.status !== "presenting" && playable.status !== "paused"}>执行下一步</button>
          <button type="button" onClick={() => { setPreviewTool(null); setPlayable(runFormalPreviewToStatement(playable, session.activeSceneId, session.selectedStatementId)); }} disabled={playbackBlocked}>运行到选中步骤</button>
        </div>
      </WorkspaceDialog>}
      {!hidden && runtimeDetailsOpen && <WorkspaceDialog title="调试详情" location={playableActive ? playableSceneTitle : scene.title} className="preview-tool-dialog preview-runtime-dialog" onClose={() => setRuntimeDetailsOpen(false)}>
      <section className={`runtime-inspector runtime-inspector--${playable.status}`} aria-label="Runtime 状态检查器">
        <header className="runtime-inspector__header">
          <div><span className="runtime-inspector__pulse" aria-hidden="true" /><strong>Preview Session</strong><small>正式 Runtime 状态观察</small></div>
          <div className="runtime-inspector__metrics">
            <span>r{previewObservation.stateRevision ?? "—"}</span>
            <span>{previewObservation.logicalTimeMilliseconds ?? 0} ms</span>
            <span>h{previewObservation.history?.cursor ?? "—"}/{previewObservation.history?.length ?? "—"}</span>
          </div>
        </header>
        <div className="runtime-inspector__current">
          <span>当前 IR / Statement</span>
          {previewObservation.current === null
            ? <strong>启动完整流程后显示精确位置</strong>
            : <><strong>{previewObservation.current.opcode ?? "unknown"} · {previewObservation.current.instructionId}</strong><code>{previewObservation.current.sceneId} / {previewObservation.current.statementId ?? "unmapped"} #{previewObservation.current.statementIndex ?? "—"}</code></>}
        </div>
        <div className="runtime-inspector__grid">
          <section aria-label="Runtime 变量">
            <div className="runtime-inspector__section-title"><strong>变量</strong><span>{previewObservation.variables.length}</span></div>
            {previewObservation.variables.length === 0
              ? <p>暂无 Runtime 变量</p>
              : <ul>{previewObservation.variables.map((variable) => <li key={variable.id}><code>{variable.id}</code><span>{variable.type}</span><strong>{variable.value === null ? "null" : String(variable.value)}</strong></li>)}</ul>}
          </section>
          <section aria-label="Runtime 调用栈">
            <div className="runtime-inspector__section-title"><strong>调用栈</strong><span>{previewObservation.callStack.length}</span></div>
            {previewObservation.callStack.length === 0
              ? <p>栈为空 · 当前位于顶层场景</p>
              : <ol>{previewObservation.callStack.map((frame) => <li key={`${frame.depth}:${frame.sceneId}:${frame.instructionIndex}`}><span>#{frame.depth + 1}</span><code>{frame.sceneId} · {frame.statementId ?? frame.instructionId ?? frame.instructionIndex}</code></li>)}</ol>}
          </section>
        </div>
        <section className="runtime-inspector__diagnostics" aria-label="Runtime 结构化诊断">
          <div className="runtime-inspector__section-title"><strong>结构化诊断</strong><span>{previewObservation.diagnostics.length}</span></div>
          {previewObservation.diagnostics.length === 0
            ? <p><span aria-hidden="true">✓</span> 当前 Session 无诊断</p>
            : <ul>{previewObservation.diagnostics.map((diagnostic, index) => <li className={`runtime-inspector__diagnostic--${diagnostic.severity}`} key={`${diagnostic.code}:${index}`}><strong>{diagnostic.code}</strong><span>{diagnostic.origin}</span><p>{diagnostic.message}</p><code>{diagnostic.sceneId ?? "global"} / {diagnostic.statementId ?? diagnostic.instructionId ?? "unmapped"}</code></li>)}</ul>}
        </section>
      </section>
      </WorkspaceDialog>}
      </div>
      </>}
      {publicationOnly && <div className="publication-content">
      <header className="publication-heading"><h2 id="publication-heading">发布游戏</h2><span className="publication-platform-tag"><StudioIcon name="appearance" />Web 游戏</span></header>
      <nav className="publication-steps" aria-label="发布流程">
        {["作品信息", "导出方式", "生成游戏", "试玩与部署"].map((label, index) => <button key={label} type="button" aria-current={publicationStep === index ? "step" : undefined} disabled={publicationDirty && publicationStep !== index} onClick={() => setPublicationStep(index)}><span aria-hidden="true">{index + 1}</span><strong>{label}</strong></button>)}
      </nav>
      <div className="publication-main">
          <section className="publication-step-panel publication-step-panel--info" hidden={publicationStep !== 0} aria-label="作品发布信息">
            <div className="publication-step-body">
              <h3 tabIndex={-1}>作品信息</h3>
              <div className="publication-info-layout">
                <WebPublicationSummary project={canonicalProject} reader={assetRepository} editButton={publicationMetadataTrigger} disabled={publicationDirty || projectRunBlocked} onEdit={() => setPublicationDialog("metadata")} />
                <div className="publication-tool-list">
                  <section className="publication-tool" aria-label="作品制作名单">
                    <span className="publication-tool__icon" data-tone="violet"><StudioIcon name="characters" /></span>
                    <div><strong>制作名单与致谢</strong><p>{creditsSummary(canonicalProject)}</p></div>
                    <button type="button" aria-haspopup="dialog" disabled={publicationDirty || projectRunBlocked} onClick={() => setCreditsOpen(true)}>编辑制作名单</button>
                  </section>
                  <div className="publication-tool">
                    <span className="publication-tool__icon" data-tone="blue"><StudioIcon name="folder" /></span>
                    <div><strong>发布更新</strong><p>上传上一版工程，核对旧存档能否继续使用。</p></div>
                    <WebSaveCompatibilitySettings project={canonicalProject} dirty={publicationDirty || projectRunBlocked} onChange={onPublicationChange} />
                  </div>
                  <div className="publication-tool">
                    <span className="publication-tool__icon" data-tone="teal"><StudioIcon name="checks" /></span>
                    <div><strong>许可与上线准备</strong><p>核对素材来源、校订记录和结局。</p></div>
                    <button type="button" aria-haspopup="dialog" onClick={() => setPublicationDialog("preparation")}>查看准备事项</button>
                  </div>
                </div>
              </div>
            </div>
            <div className="publication-step-actions"><button className="studio-primary publication-next" type="button" disabled={publicationDirty} onClick={() => setPublicationStep(1)}>继续：导出方式 →</button></div>
          </section>
          <section className="publication-step-panel" hidden={publicationStep !== 1} aria-label="选择导出方式">
            <div className="publication-step-body">
              <h3 tabIndex={-1}>选择导出格式</h3>
              <fieldset className="publication-formats"><legend className="sr-only">游戏导出格式</legend>
                <label className={publicationFormat === "html" ? "is-selected" : ""}><input type="radio" name="publication-format" value="html" checked={publicationFormat === "html"} onChange={() => setPublicationFormat("html")} /><span className="publication-tool__icon" data-tone="violet" aria-hidden="true"><StudioIcon name="script" /></span><span><strong>单文件 HTML</strong><small>下载后直接打开试玩。</small></span></label>
                <label className={publicationFormat === "directory" ? "is-selected" : ""}><input type="radio" name="publication-format" value="directory" checked={publicationFormat === "directory"} onChange={() => setPublicationFormat("directory")} /><span className="publication-tool__icon" data-tone="blue" aria-hidden="true"><StudioIcon name="folder" /></span><span><strong>网页目录 ZIP</strong><small>独立素材 · 附部署检查工具。</small></span></label>
                <label className={publicationFormat === "website" ? "is-selected" : ""}><input type="radio" name="publication-format" value="website" checked={publicationFormat === "website"} onChange={() => setPublicationFormat("website")} /><span className="publication-tool__icon" data-tone="teal" aria-hidden="true"><StudioIcon name="publish" /></span><span><strong>网站上传 ZIP</strong><small>解压后上传到静态网站。</small></span></label>
              </fieldset>
              <div className="publication-tool-list publication-format-tools">
                <div className="publication-tool">
                  <span className="publication-tool__icon" data-tone="blue"><StudioIcon name="publish" /></span>
                  <div><strong>Windows 和 Android</strong><p>用同一个游戏 HTML 制作 EXE 便携包或 APK。</p></div>
                  <button type="button" aria-haspopup="dialog" onClick={() => setPublicationDialog("native")}>制作应用包</button>
                </div>
                <section className="publication-tool publication-tool--delivery" aria-label="制作交付选项">
                  <span className="publication-tool__icon" data-tone="teal"><StudioIcon name="folder" /></span>
                  <div>
                    <label><input type="checkbox" aria-label="同时生成制作交付包" checked={includeProductionBundle} disabled={projectRunBlocked || webBuilding || publicationDirty} onChange={event => updateWorkflow({ includeProductionBundle: event.target.checked })} /><strong>制作交付包</strong></label>
                    <p aria-live="polite">{includeProductionBundle ? `已启用 · 随包附带 ${Number(includeReviewNotes) + Number(includePlaytestProgress)} 类作者资料` : "未启用"}</p>
                  </div>
                  <button type="button" aria-haspopup="dialog" disabled={projectRunBlocked || webBuilding || publicationDirty} onClick={() => setPublicationDialog("materials")}>配置交付包</button>
                </section>
                <div className="publication-tool">
                  <span className="publication-tool__icon" data-tone="violet"><StudioIcon name="settings" /></span>
                  <div><strong>素材优化</strong><p>{nativeAtlasEnabled(canonicalProject) ? "原生 Atlas" : atlasExportGroups(canonicalProject).length ? "Atlas 兼容导出" : losslessExportEnabled(canonicalProject) ? "安全 PNG 无损优化" : "原素材导出"}</p></div>
                  <button type="button" aria-haspopup="dialog" disabled={projectRunBlocked || webBuilding || publicationDirty} onClick={() => setPublicationDialog("optimization")}>高级设置</button>
                </div>
                <div className="publication-tool">
                  <span className="publication-tool__icon" data-tone="teal"><StudioIcon name="checks" /></span>
                  <div><strong>首次试玩</strong><p>{publicationFormat !== "html" ? "切换到单文件 HTML 后可分发。" :
                    firstTrial ? `已配置 · ${firstTrial.steps.length} 个观察环节` : "分开下载玩家包和观察表。"}</p></div>
                  <button type="button" aria-haspopup="dialog" disabled={projectRunBlocked || webBuilding || publicationDirty}
                    ref={trialTrigger} onClick={() => setPublicationDialog("trial")}>配置首次试玩</button>
                </div>
              </div>
            </div>
            <div className="publication-step-actions"><button type="button" onClick={() => setPublicationStep(0)}>← 作品信息</button><button className="studio-primary" type="button" onClick={() => setPublicationStep(2)}>继续：生成游戏 →</button></div>
          </section>
          <section className="publication-step-panel publication-generation" hidden={publicationStep !== 2} aria-label="生成可运行的游戏">
            <div className="publication-step-body">
              <h3 tabIndex={-1}>检查并生成游戏</h3>
              <div className="publication-generation-layout">
                <div className="publication-generation-checks">
                  {publicationStep === 2 && <WebReleaseReadiness project={canonicalProject} inspection={releaseInspection} blocked={projectRunBlocked || publicationDirty} busy={webBuilding} trace={reviewTrace} progress={playtestProgress} onRestartPreview={() => onRestartPlaytest?.(publicationFormat)} onOpen={finding => {
                    if (finding.target !== "publication") { onReleaseFix?.(finding, publicationFormat); return; }
                    setPublicationStep(0);
                    if (finding.code === "WEB_CREDITS_INVALID") setCreditsOpen(true);
                    else setPublicationDialog(finding.code === "WEB_PUBLICATION_ICON_INVALID" ? "icon" : "metadata");
                  }} onPreview={() => onReleaseReview?.(false, publicationFormat)} onRoutes={() => onReleaseReview?.(true, publicationFormat)} />}
                  <div className="publication-tool">
                    <span className="publication-tool__icon" data-tone="amber"><StudioIcon name="checks" /></span>
                    <div><strong>许可与上线准备</strong><p>{pendingReviewNotes > 0 ? `${pendingReviewNotes} 条试玩问题仍待跟进` : "按需核对素材来源、校订记录与结局。"}</p></div>
                    <button type="button" aria-haspopup="dialog" onClick={() => setPublicationDialog("preparation")}>查看准备事项</button>
                  </div>
                </div>
                <section className="publication-package" aria-label="待生成的游戏">
                  <span className="publication-package__mark" aria-hidden="true"><StudioIcon name="publish" /></span>
                  <div><strong>{publicationInfo.name}</strong><dl>
                    <dt>发布版本</dt><dd>{publicationInfo.version}</dd>
                    <dt>导出格式</dt><dd>{publicationFormatName}</dd>
                    <dt>作品内容</dt><dd>{session.project.scenes.length} 个场景 · {assetIndex.assets.length} 项素材</dd>
                    {includeProductionBundle && <><dt>附加文件</dt><dd>制作交付包</dd></>}
                  </dl></div>
                </section>
              </div>
            </div>
            <div className="publication-step-actions">
              <button type="button" onClick={() => setPublicationStep(1)}>← 导出方式</button>
              <button ref={publicationBuildTrigger} className="studio-primary publication-build" type="button" aria-haspopup="dialog"
                aria-label={webBuilding || webBuild ? undefined : publicationFormat === "html" ? "构建试玩 HTML" : publicationFormat === "website" ? "构建网站上传 ZIP" : "构建目录 ZIP"}
                onClick={() => { if (webBuilding || webBuild) setPublicationDialog("result"); else void preparePlayableWeb(); }}
                disabled={publicationDirty || (!webBuilding && !webBuild && (projectRunBlocked || !releaseInspection.ready))}>
                {webBuilding ? "查看生成进度" : webBuild ? "查看导出结果" : releaseInspection.checking ? "正在检查…" : publicationFormat === "website" ? "生成网站上传包" : "生成游戏文件"}
              </button>
            </div>
          </section>
          <section className="publication-step-panel" hidden={publicationStep !== 3} aria-label="试玩与部署">
            <div className="publication-step-body">
              <h3 tabIndex={-1}>试玩与部署</h3>
              <div className="publication-deployment-layout">
                {publicationStep === 3 && webBuild ? <PublicationExportResult build={webBuild} format={publicationFormatName} disabled={publicationDirty} /> : <div className="publication-download-file publication-result-summary" data-status={webBuilding ? "pending" : webBuildError ? "failed" : "empty"}>
                  <span className="publication-tool__icon" data-tone="teal"><StudioIcon name="import" /></span>
                  <div aria-live="polite">
                    <strong>{webBuilding ? "正在生成游戏文件" : webBuildError ? "本次生成未完成" : "尚未生成游戏文件"}</strong>
                    <small>{webBuilding || webBuildError ? publicationFormatName : "请先完成检查并生成游戏。"}</small>
                  </div>
                  {webBuilding || webBuildError
                    ? <button ref={publicationDeliveryTrigger} type="button" className="studio-primary" aria-haspopup="dialog" disabled={publicationDirty} onClick={() => setPublicationDialog("result")}>{webBuilding ? "查看生成进度" : "查看生成详情"}</button>
                    : <button type="button" onClick={() => setPublicationStep(2)}>前往生成游戏</button>}
                </div>}
                <div className="publication-tool-list publication-deployment-tools">
                  <div className="publication-tool">
                    <span className="publication-tool__icon" data-tone="blue"><StudioIcon name="appearance" /></span>
                    <div><strong>试玩与部署指南</strong><p>查看当前导出格式的打开方法和上传步骤。</p></div>
                    <button type="button" aria-haspopup="dialog" onClick={() => setPublicationDialog("guide")}>查看指南</button>
                  </div>
                  <div className="publication-tool">
                    <span className="publication-tool__icon" data-tone="teal"><StudioIcon name="checks" /></span>
                    <div><strong>许可与上线准备</strong><p>核对素材来源、校订记录和结局。</p></div>
                    <button type="button" aria-haspopup="dialog" onClick={() => setPublicationDialog("preparation")}>查看准备事项</button>
                  </div>
                </div>
              </div>
            </div>
            <div className="publication-step-actions"><button type="button" onClick={() => setPublicationStep(2)}>← 生成游戏</button><button type="button" onClick={() => setPublicationStep(1)}>更换导出方式</button></div>
          </section>
      </div>
      {(publicationDialog === "metadata" || publicationDialog === "icon") && <WebPublicationSettings
        project={canonicalProject} reader={assetRepository} focusIcon={publicationDialog === "icon"}
        onChange={onPublicationChange} onDirtyChange={setPublicationSettingsDirty}
        onClose={() => { setPublicationSettingsDirty(false); setPublicationDialog(null); }} />}
      {publicationDialog === "result" && <WorkspaceDialog className="publication-dialog publication-dialog--result"
        title={webBuilding ? "正在生成游戏" : webBuild ? webBuild.websiteOnly ? "网站上传包已生成" : "游戏已生成" : "本次生成未完成"}
        location={`${publicationInfo.name} · ${publicationFormatName}`} onClose={() => setPublicationDialog(null)}>
        <div className="publication-result-content">
          {webBuilding ? <div className="publication-progress">
            <p role="status">{webBuildPhase}</p><progress aria-label="正在生成游戏" />
          </div> : webBuild
            ? <PublicationExportResult build={webBuild} format={publicationFormatName} disabled={publicationDirty} focusDownload />
            : <p className="publication-error" role="alert">{webBuildError ?? "请按当前发布设置重新生成。"}</p>}
        </div>
        <footer className="publication-dialog-actions">
          {webBuilding ? <button type="button" onClick={cancelWebBuild}>取消本次构建</button>
            : publicationStep === 2 ? <>
              <button type="button" className={webBuild ? undefined : "studio-primary"} disabled={projectRunBlocked || publicationDirty || !releaseInspection.ready} onClick={() => void preparePlayableWeb()}>重新生成</button>
              {webBuild && <button type="button" onClick={() => { setPublicationDialog(null); setPublicationStep(3); }}>继续：试玩与部署 →</button>}
            </> : webBuild
              ? <button type="button" onClick={() => setPublicationDialog(null)}>返回试玩与部署</button>
              : <button type="button" onClick={() => { setPublicationDialog(null); setPublicationStep(2); }}>返回生成游戏</button>}
        </footer>
      </WorkspaceDialog>}
      {creditsOpen && <WebCreditsDialog project={canonicalProject} onApply={onPublicationChange} onClose={() => setCreditsOpen(false)} />}
      {publicationDialog === "materials" && <PublicationMaterialsDialog current={workflow} noteCount={deliveryReviewNotes.length} progressCount={playtestProgress?.completions.length} notesError={reviewNotesError} progressError={playtestProgress?.error}
        onApply={options => { updateWorkflow(options); setPublicationDialog(null); }} onClose={() => setPublicationDialog(null)} />}
      {publicationDialog === "trial" && <FirstTrialDialog project={canonicalProject}
        onApply={next => { onPublicationChange(next); setPublicationDialog(null); }} onClose={() => setPublicationDialog(null)} />}
      {publicationDialog === "optimization" && <PublicationOptimizationDialog project={canonicalProject} reader={assetRepository} build={webBuild}
        onApply={next => { onPublicationChange(next); setPublicationDialog(null); }} onClose={() => setPublicationDialog(null)} />}
      {publicationDialog === "preparation" && <WorkspaceDialog title="许可与上线准备" className="publication-dialog web-release-preparation-dialog" onClose={() => setPublicationDialog(null)}>
        <WebReleasePreparation project={canonicalProject} review={{ notes: deliveryReviewNotes, completions: playtestProgress?.completions ?? null, notesError: reviewNotesError, progressError: playtestProgress?.error }} onReview={onOpenReviewNotes} onPlaytest={() => onRestartPlaytest?.(publicationFormat)} disabled={projectRunBlocked || publicationDirty || webBuilding} onOpen={target => setSourcesOpen(target ?? {})} />
      </WorkspaceDialog>}
      {publicationDialog === "native" && <NativePackageGuide onClose={() => setPublicationDialog(null)} onChooseHtml={() => { setPublicationFormat("html"); setPublicationDialog(null); }} />}
      {publicationDialog === "guide" && <WorkspaceDialog title="试玩与部署指南" location={publicationFormatName} className="publication-dialog web-release-guide-dialog" onClose={() => setPublicationDialog(null)}>
        <WebReleaseGuide format={publicationFormat} ready={webBuild !== null} productionReady={webBuild?.production !== undefined} />
      </WorkspaceDialog>}
      {sourcesOpen && <WebAssetSourcesDialog project={canonicalProject} assetIndex={assetIndex} reader={assetRepository} initialAssetId={sourcesOpen.assetId} initialStatus={sourcesOpen.status} onApply={onPublicationChange} onClose={() => setSourcesOpen(null)} onReplace={assetId => {
        setSourcesOpen(null); onReleaseFix?.({ severity: "warning", code: "WEB_ASSET_SOURCE_REPLACE", title: "替换待核对素材", message: "", target: "assets", assetId }, publicationFormat);
      }} />}
      </div>}
      {!publicationOnly && <>
      <div className={`diagnostic-card diagnostic-card--${showBufferedNotice ? "draft" : session.notice.tone}`} aria-live="polite">
        <span className="diagnostic-icon" aria-hidden="true">{showBufferedNotice ? "…" : session.notice.tone === "success" ? "✓" : session.notice.tone === "draft" ? "!" : "×"}</span>
        <div>
          <strong>{showBufferedNotice ? "输入批次尚未提交" : session.notice.title}</strong>
          <p>{showBufferedNotice ? "预览保持已应用的内容。文字停止输入、失焦或按 Ctrl/Cmd+S 后提交；演出参数请点击应用或放弃修改。" : session.notice.detail}</p>
        </div>
      </div>
      <div className="transaction-strip">
        <span>r{sourceSession.revision}</span><span>semantic {sourceSession.semanticRevision}</span><span>{sourceSession.tombstones.length} tombstone</span>
      </div>
      {sourceSession.tombstones.length > 0 && (
        <div className="tombstone-list" aria-label="已删除步骤记录">
          <p className="eyebrow">TOMBSTONES</p>
          {sourceSession.tombstones.slice(-3).map((item) => <code key={item.statementId}>{item.statementId}</code>)}
        </div>
      )}
      </>}
  </>;
  return (
    <aside ref={publicationOnly ? publicationPage : undefined} hidden={hidden} data-floating={floating} data-director-docked={directorDock} className={publicationOnly ? "preview-panel publication-page" : "preview-panel"} aria-labelledby={publicationOnly ? "publication-heading" : "preview-heading"} onKeyDown={event => {
      if (!focusMode || event.defaultPrevented || event.key !== 'Escape' || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || document.querySelector('dialog[open]') || (event.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"]')) return;
      event.preventDefault(); event.stopPropagation(); onFocusModeChange?.(false); focusToggle.current?.focus();
    }}>
      {publicationOnly ? content : (
        <WorkspaceDialog keepMounted inline={!floating} title="试玩预览" location={playableActive ? playableSceneTitle : scene.title}
          className="story-preview-dialog" closeLabel="返回编辑布局" onClose={() => onFocusModeChange?.(false)}>
          {content}
        </WorkspaceDialog>
      )}
    </aside>
  );
}

export interface AppProps {
  readonly onOpenProject?: (sceneId?: string, intent?: ProjectStructureIntent, continuity?: StudioContinuity) => void;
  readonly continuity?: StudioContinuity;
  readonly preferInitialProject?: boolean;
  readonly onReturnHome?: () => void;
  readonly onExportProject?: (project: CanonicalProject) => Promise<void>;
  readonly initialProject?: CanonicalProject;
  readonly initialSceneId?: string;
  readonly initialPreviewOpen?: boolean;
  readonly workspaceReferenceId?: string;
  readonly routeCompiler?: EditorProjectCompilerState;
  readonly initialDeliveryReview?: string | undefined;
  readonly initialDeliveryProgress?: string | undefined;
  readonly onDeliveryProgressConsumed?: () => void;
  readonly onDeliveryReviewConsumed?: () => void;
  readonly onProjectChange?: (project: StoryProject) => void;
  readonly onProjectSave?: (project: StoryProject) => Promise<void>;
  readonly onCanonicalProjectSave?: (project: CanonicalProject) => Promise<void>;
  readonly onCanonicalProjectChange?: (project: CanonicalProject) => void;
  readonly autosaveDebounceMs?: number;
}

function useStoryViewport(query: string) {
  const [matches, setMatches] = useState(() => globalThis.matchMedia?.(query).matches ?? false);
  useLayoutEffect(() => {
    const media = globalThis.matchMedia?.(query);
    if (!media) return;
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, [query]);
  return matches;
}
export function App({ workspaceReferenceId, initialDeliveryReview, onDeliveryReviewConsumed, initialDeliveryProgress, onDeliveryProgressConsumed, initialProject, initialSceneId, initialPreviewOpen = true, continuity, preferInitialProject = false, routeCompiler, onProjectChange, onProjectSave, onCanonicalProjectSave, onCanonicalProjectChange, onOpenProject, onReturnHome, onExportProject, autosaveDebounceMs = AUTOSAVE_DEBOUNCE_MS }: AppProps = {}) {
  const [session, baseDispatch] = useReducer(reduceStudioSession, initialProject, (project) => {
    if (project !== undefined && continuity !== undefined) return resumeStudioSession(project, continuity, initialSceneId);
    const created = project === undefined ? createStudioSession() : createStudioSessionFromCanonical(project);
    return initialSceneId !== undefined && created.project.scenes.some(scene=>scene.id===initialSceneId)
      ? reduceStudioSession(created,{type:"select-scene",sceneId:initialSceneId}) : created;
  });
  const [appearanceLocation, setAppearanceLocation] = useState<AppearanceLocation>();
  const [productionLocation, setProductionLocation] = useState<ProductionLocation>();
  const [publicationIconRequested, setPublicationIconRequested] = useState(false);
  const [assetUsageReturn, setAssetUsageReturn] = useState<string | null>(null);
  const [canonicalBase, setCanonicalBase] = useState<CanonicalProject>(() => initialProject ?? projectCanonicalFromStory(session.project, "n32-editor-preview"));
  const [assetIndex, setAssetIndex] = useState<AssetIndex>(createAssetIndex);
  const previewCanonicalProject = useMemo(
    () => projectCanonicalWithAssetIndex(projectCanonicalWithStory(canonicalBase, session.project), assetIndex),
    [assetIndex, canonicalBase, session.project]
  );
  const notesStore = usePlaytestNotes(previewCanonicalProject.manifest.projectId);
  const noteSourceHash = useMemo(() => routeReviewSourceHash(previewCanonicalProject), [previewCanonicalProject]);
  const pendingReviewNotes = notesStore.notes.filter(note => noteReviewState(note, noteSourceHash) !== "verified").length;
  const [noteDialog, setNoteDialog] = useState<{ location: PlaytestNoteLocation; note: PlaytestNote | null } | null>(null);
  const [noteFileError, setNoteFileError] = useState("");
  const [incomingReview, setIncomingReview] = useState(initialDeliveryReview ?? null);
  const [incomingProgress, setIncomingProgress] = useState(initialDeliveryProgress ?? null);
  const [revisionTarget, setRevisionTarget] = useState<{ sceneId: string; statementId: string } | null>(continuity?.preview?.revisionTarget ?? null);
  const [playtestRequest, setPlaytestRequest] = useState<PreviewPlaytestRequest | null>(null);
  const playtestSerial = useRef(0);
  const previewCanonicalProjectRef = useRef(previewCanonicalProject);
  previewCanonicalProjectRef.current = previewCanonicalProject;
  const projectStorageId = initialProject?.manifest.projectId ?? "prj_twilight_broadcast";
  const lifecycleHosted = initialProject !== undefined;
  const [loadedWorkPosition] = useState(() => loadStudioWorkPosition(workspaceReferenceId, projectStorageId));
  const [workPositionReady, setWorkPositionReady] = useState(false);
  const [activeReview, setActiveReview] = useState<ReviewTask | null>(loadedWorkPosition.value?.reviewTask ?? null);
  const [checksView, setChecksView] = useState<ChecksView>(activeReview ? "review" : "issues");
  const debuggerSession = useRef<DebuggerSessionSnapshot | null>(null);
  const [canReturnToRoutes, setCanReturnToRoutes] = useState(false);
  const routeStartButton = useRef<HTMLButtonElement>(null);
  const [reviewListView, setReviewListView] = useState<ReviewListView>(loadedWorkPosition.value?.reviewList ?? DEFAULT_REVIEW_LIST);
  const [reviewRun, setReviewRun] = useState<ReviewRun | null>(null);
  const receiveReviewStart = useCallback((result: ReviewStartResult) => {
    setPlaytestRequest(current => current?.serial === result.serial ? null : current);
    setReviewRun(current => current?.serial === result.serial && current.sourceHash === result.sourceHash ? { ...current, started: result.started } : current);
  }, []);
  const canonicalVariableDefaults = useMemo(() => Object.fromEntries((canonicalBase.variables.variables ?? []).map(item => [String(item.id), JSON.stringify(item.defaultValue)])), [canonicalBase.variables]);
  const canonicalVariableTypes = useMemo(() => Object.fromEntries((canonicalBase.variables.variables ?? []).map(item => [String(item.id), item.type as "boolean" | "number" | "string"])), [canonicalBase.variables]);
  const canonicalVariableIds = useMemo(() => canonicalBase.variables.variables.flatMap((item) =>
    typeof item.id === "string" ? [item.id] : []) ?? [], [canonicalBase.variables]);
  const canonicalVariableNames = useMemo(() => variableOptionLabels(canonicalBase.variables.variables ?? []), [canonicalBase.variables]);
  const canonicalVariableDisplayNames = useMemo(() => Object.fromEntries((canonicalBase.variables.variables ?? []).flatMap(variable => typeof variable.id === "string" ? [[variable.id, typeof variable.name === "string" ? variable.name : variable.id]] : [])), [canonicalBase.variables]);
  const [mode, setMode] = useState<StudioMode>("sequence");
  const [settingsOpen, setSettingsOpen] = useState(loadedWorkPosition.value?.page === "appearance");
  useEffect(() => { if (!settingsOpen) setAppearanceLocation(undefined); }, [settingsOpen]);
  const [publishOpen, setPublishOpen] = useState(loadedWorkPosition.value?.page === "publish");
  const [publicationWorkflow, setPublicationWorkflow] = useState<PublicationWorkflow>(() => resumePublicationWorkflow(loadedWorkPosition.value?.publication ?? DEFAULT_PUBLICATION_WORKFLOW));
  const [releaseReturnFormat, setReleaseReturnFormat] = useState<PublicationWorkflow['format'] | null>(loadedWorkPosition.value?.releaseReturnFormat ?? null);
  const [pageDirty, setPageDirty] = useState(false);
  const [textReplaceOpen, setTextReplaceOpen] = useState(false);
  const [projectDraftDialogOpen, setProjectDraftDialogOpen] = useState(false);
  const [batchAssetOpen, setBatchAssetOpen] = useState(false);
  const [structureError, setStructureError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(continuity?.previewOpen ?? loadedWorkPosition.value?.previewOpen ?? initialPreviewOpen);
  const [previewFocus, setPreviewFocus] = useState(false);
  // Launcher releases its handoff when App reports its source; Preview mounts
  // only after persistence is ready, so retain the initial handoff locally.
  const [initialPreviewContinuity, releasePreviewContinuity] = useState(continuity?.preview);
  const previewContinuityRef = useRef(continuity?.preview);
  const receivePreviewContinuity = useCallback((preview: PreviewContinuity) => { previewContinuityRef.current = preview; releasePreviewContinuity(undefined); }, []);
  const [scenesOpen, setScenesOpen] = useState(false);
  const [productionSection, setProductionSection] = useState<"assets" | "localization" | "collections">(loadedWorkPosition.value?.productionSection ?? "assets");
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceModeId>("writer");
  const shortWriting = useStoryViewport("(max-height: 480px)");
  const compactWriting = useStoryViewport("(max-width: 1199px)") || shortWriting;
  const compactScenes = useStoryViewport("(max-width: 959px)");
  const routeWorkspace = mode === "flow";
  const scriptWorkspace = mode === "script";
  const directorWorkspace = workspaceMode === "director" && mode === "sequence";
  const [stagePresetRequest, setStagePresetRequest] = useState<StagePresetRequest>();
  const closeStagePreset = () => {
    const group = stagePresetRequest?.kind === "character-group" ? stagePresetRequest : undefined;
    setStagePresetRequest(undefined);
    if (group) {
      setInputDirty(false);
      const trigger = group.returnTo;
      requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus({ preventScroll: true }); });
    }
  };
  const previewUsesDialog = routeWorkspace || scriptWorkspace || (workspaceMode === "writer" && compactWriting) || (directorWorkspace && compactScenes);
  const previewDocked = previewOpen && !previewUsesDialog;
  const previewDialogOpen = (workspaceMode === "writer" || routeWorkspace || directorWorkspace) && previewFocus && !settingsOpen && !publishOpen;
  const sceneListUsesDialog = compactScenes || (workspaceMode === "writer" && shortWriting) || routeWorkspace || scriptWorkspace || directorWorkspace;
  const scenesDialogOpen = sceneListUsesDialog && scenesOpen;
  const previewToggle = useRef<HTMLButtonElement>(null);
  const sceneToggle = useRef<HTMLButtonElement>(null);
  const previewInvoker = useRef<HTMLElement | null>(null);
  const wasPreviewDialogOpen = useRef(false);
  const wasScenesDialogOpen = useRef(false);
  useLayoutEffect(() => {
    if (wasPreviewDialogOpen.current && !previewDialogOpen) {
      const target = previewInvoker.current;
      (target?.isConnected && !target.closest("[hidden]") ? target : previewToggle.current)?.focus({ preventScroll: true });
      previewInvoker.current = null;
    }
    wasPreviewDialogOpen.current = previewDialogOpen;
  }, [previewDialogOpen]);
  useLayoutEffect(() => {
    if (wasScenesDialogOpen.current && !scenesDialogOpen && sceneListUsesDialog) sceneToggle.current?.focus({ preventScroll: true });
    wasScenesDialogOpen.current = scenesDialogOpen;
    if (!sceneListUsesDialog && scenesOpen) setScenesOpen(false);
  }, [scenesDialogOpen, sceneListUsesDialog, scenesOpen]);
  const openPreviewDialog = (trigger?: HTMLElement) => {
    previewInvoker.current = trigger ?? null;
    setPreviewFocus(true);
  };
  const showWritingPreview = () => {
    if (compactWriting) openPreviewDialog();
    else setPreviewOpen(true);
  };
  const workspaceGrid = useRef<HTMLElement>(null);
  useLayoutEffect(() => { if (workspaceGrid.current) { workspaceGrid.current.scrollTop = 0; workspaceGrid.current.scrollLeft = 0; } }, [workspaceMode, mode, settingsOpen, publishOpen, productionSection, checksView]);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevelId>("pro");
  const [motionPreference, setMotionPreference] = useState<MotionPreferenceId>(() => {
    try { return loadMotionPreference(globalThis.localStorage); } catch { return "simplified"; }
  });
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const effectiveMotion = effectiveMotionLevel(motionPreference, systemReducedMotion);
  const motionFrameAudit = useMotionFrameAudit(
    typeof globalThis.location !== "undefined" && motionFrameAuditRequested(globalThis.location.search),
    `${mode}:${workspaceMode}:${effectiveMotion}`
  );
  const crossViewSyncAudit = useCrossViewSyncAudit(
    typeof globalThis.location !== "undefined" && crossViewSyncAuditRequested(globalThis.location.search),
    activeSourceSession(session).revision
  );
  const [workspaceContextStatus, setWorkspaceContextStatus] = useState<"session" | "restored" | "missing" | "invalid">("session");
  const modeRef = useRef(mode);
  const workspaceModeRef = useRef(workspaceMode);
  const experienceLevelRef = useRef(experienceLevel);
  modeRef.current = mode;
  workspaceModeRef.current = workspaceMode;
  experienceLevelRef.current = experienceLevel;
  useEffect(() => {
    if (typeof globalThis.matchMedia !== "function") return;
    const query = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReducedMotion(query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    query.addListener?.(update);
    return () => query.removeListener?.(update);
  }, []);
  useEffect(() => {
    try { storeMotionPreference(globalThis.localStorage, motionPreference); } catch { /* local preference is fail-soft */ }
  }, [motionPreference]);
  const selectWorkspaceMode = useCallback((nextMode: WorkspaceModeId) => {
    const descriptor = workspaceModeDescriptor(nextMode);
    if (!descriptor.available) return;
    setWorkspaceMode(nextMode);
    setMode(descriptor.defaultView);
    setSettingsOpen(false);
  }, []);
  const [runtimeRouteTrace, setRuntimeRouteTrace] = useState<RuntimeRouteTrace>(IDLE_RUNTIME_ROUTE_TRACE);
  const [reviewTrace, setReviewTrace] = useState<RouteReviewTrace | null>(null);
  const playtestProgress = usePlaytestProgress(previewCanonicalProject, reviewTrace);
  const receiveRouteTrace = useCallback((trace: RuntimeRouteTrace) => {
    setRuntimeRouteTrace(trace);
    if (trace.review !== undefined) setReviewTrace(trace.review);
    else if (trace.active) setReviewTrace(null); // A failed new build is not the previous run.
  }, []);
  const [requestedFocusStatementId, setRequestedFocusStatementId] = useState<string | null>(null);
  const [requestedScriptLine, setRequestedScriptLine] = useState<number | null>(null);
  const clearRequestedScriptLine = useCallback(() => setRequestedScriptLine(null), []);
  const [requestedStepEdit, setRequestedStepEdit] = useState<"step" | { readonly optionId: string }>();
  const [recentSkinTake, setRecentSkinTake] = useState<SkinScopedTake>();
  const skinTakeMemory = { recent: recentSkinTake, update: setRecentSkinTake };
  const [inputDirty, setInputDirty] = useState(false);
  const storageAvailable = typeof globalThis.indexedDB !== "undefined";
  const assetIndexRef = useRef(assetIndex);
  assetIndexRef.current = assetIndex;
  const [assetLifecycle, setAssetLifecycle] = useState<AssetLifecycleManifest>(() =>
    createAssetLifecycleManifest(createAssetIndex(), Date.now())
  );
  const [assetLifecycleDetail, setAssetLifecycleDetail] = useState("血缘清单已校验；没有执行不可逆删除。");
  const [dicingReport, setDicingReport] = useState<LosslessDicingDiscoveryReport | null>(null);
  const [dicingAnalyzing, setDicingAnalyzing] = useState(false);
  const [dicingPublishingGroupId, setDicingPublishingGroupId] = useState<string | null>(null);
  const [dicingRuntimeVerifyingGroupId, setDicingRuntimeVerifyingGroupId] = useState<string | null>(null);
  const [runtimeSchedulingGroupId, setRuntimeSchedulingGroupId] = useState<string | null>(null);
  const [storyPredictionGroupId, setStoryPredictionGroupId] = useState<string | null>(null);
  const [resourceCompilingGroupId, setResourceCompilingGroupId] = useState<string | null>(null);
  const [assetBackupAuditReady, setAssetBackupAuditReady] = useState(false);
  const [linkedAssetBackupIds, setLinkedAssetBackupIds] = useState<readonly string[]>([]);
  const [unlinkedAssetBackupIds, setUnlinkedAssetBackupIds] = useState<readonly string[]>([]);
  const [assetStatus, setAssetStatus] = useState<AssetVaultStatus>(
    storageAvailable ? "loading" : "unavailable"
  );
  const [assetImportState, setAssetImportState] = useState<AssetImportViewState>(IDLE_ASSET_IMPORT);
  const [assetPanelOpen, setAssetPanelOpen] = useState(false);
  const assetLibraryOrigin = useRef<HTMLButtonElement | null>(null);
  const [initialAssetId, setInitialAssetId] = useState<string | null>(null);
  const [assetUpdateHistory, setAssetUpdateHistory] = useState<{ before: AssetIndexEntry; after: AssetIndexEntry; undone: boolean } | null>(null);
  const assetRepositoryRef = useRef<IndexedDbAssetRepository | null>(null);
  const assetImportAbortRef = useRef<AbortController | null>(null);
  const dicingAnalysisAbortRef = useRef<AbortController | null>(null);
  const assetFileSerial = useRef(0);
  const [persistence, setPersistence] = useState<PersistenceViewState>(() =>
    storageAvailable ? { status: "loading", revision: 0 } : { status: "unavailable", revision: 0 }
  );
  const storeRef = useRef<IndexedDbProjectFileStore | null>(null);
  const leaseRef = useRef<ProjectWriterLease | null>(null);
  const [leaseOwnerId] = useState(createBrowserWriterLeaseOwnerId);
  const [leaseRetry, setLeaseRetry] = useState(0);
  const storageRevision = useRef(0);
  const persistedSnapshotRef = useRef<ProjectSnapshot | null>(null);
  const saveSerial = useRef(0);
  const saveInFlight = useRef(false);
  const activeSavePromise = useRef<Promise<boolean> | null>(null);
  const autosaveSuspended = useRef(false);
  const editGeneration = useRef(0);
  const savedEditGeneration = useRef(0);
  const routeChangedSceneIds = useRef<Set<string> | null>(new Set());
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const onProjectChangeRef = useRef(onProjectChange);
  const onProjectSaveRef = useRef(onProjectSave);
  const onCanonicalProjectSaveRef = useRef(onCanonicalProjectSave);
  onProjectChangeRef.current = onProjectChange;
  onProjectSaveRef.current = onProjectSave;
  onCanonicalProjectSaveRef.current = onCanonicalProjectSave;
  const [editVersion, setEditVersion] = useState(0);
  const [backupPanelOpen, setBackupPanelOpen] = useState(false);
  const [backups, setBackups] = useState<readonly ProjectBackup[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupLoadError, setBackupLoadError] = useState<string | null>(null);
  usePageLeaveGuard(inputDirty || pageDirty || pendingDraftSceneIds(session).length > 0 || assetStatus === 'importing' ||
    editGeneration.current !== savedEditGeneration.current || ['dirty', 'saving', 'autosaving'].includes(persistence.status));

  const restoreSessionAndContext = useCallback((snapshot: ProjectSnapshot, restoredSession: StudioSession) => {
    const resolution = restoreWorkspaceContext(snapshot, restoredSession);
    setWorkspaceMode(resolution.context.workspaceMode);
    setMode(resolution.context.editorView);
    setExperienceLevel(resolution.context.experienceLevel);
    if (resolution.context.workspaceMode !== "director" || resolution.context.editorView !== "sequence") {
      setRequestedFocusStatementId(resolution.context.statementId);
    }
    setWorkspaceContextStatus(resolution.status);
    return resolution.session;
  }, []);

  useEffect(() => {
    if (workPositionReady || ['loading', 'migrating', 'blocked', 'readonly', 'conflict', 'unavailable'].includes(persistence.status)) return;
    const last = loadedWorkPosition.value;
    if (last) {
      // An explicit scene chosen while managing structure takes precedence.
      const explicitScene = preferInitialProject && initialSceneId !== undefined;
      const page = explicitScene ? 'story' : last.page;
      setPublishOpen(page === 'publish'); setSettingsOpen(page === 'appearance');
      if (!explicitScene) { setWorkspaceMode(last.workspaceMode); setMode(last.editorView); }
      if (page === 'assets') { setWorkspaceMode('production'); setMode('sequence'); }
      else if (page === 'checks') { setWorkspaceMode('debug-qa'); setMode('flow'); }
      else if (page === 'story' && ['production', 'debug-qa'].includes(explicitScene ? workspaceModeRef.current : last.workspaceMode)) { setWorkspaceMode('writer'); setMode('sequence'); }
      if (!explicitScene) {
        const restored = resumeWorkSelection(sessionRef.current, last);
        baseDispatch({ type: 'restore-session', session: restored });
        if (last.workspaceMode !== "director" || last.editorView !== "sequence") setRequestedFocusStatementId(restored.selectedStatementId);
      }
    }
    setWorkPositionReady(true);
  }, [persistence.status, workPositionReady, loadedWorkPosition, preferInitialProject, initialSceneId]);

  useEffect(() => {
    if (lifecycleHosted) onProjectChangeRef.current?.(session.project);
  }, [lifecycleHosted, session.project]);

  const commandSerial = useRef(continuity?.commandSerial ?? 0);
  const jointReadingHistory=useRef(new Map<string,JointReadingHistory>());
  const readingCopyHistory=useRef(new Map<string,{targets:readonly WebReadingLineScope[];beforeSelection:string;afterSelection:string;restore?:readonly ReadingLineValueUpdate[]}>());
  const entitySerial = useRef(continuity?.entitySerial ?? 0);
  const markStoryEdited = (sceneIds: readonly string[]) => {
    for (const id of sceneIds) routeChangedSceneIds.current?.add(id);
    editGeneration.current += 1;
    setEditVersion(value => value + 1);
    setPersistence(current => ['unavailable', 'conflict', 'readonly', 'blocked', 'loading', 'migrating', 'saving', 'autosaving', 'degraded'].includes(current.status) ? current : { status: 'dirty', revision: current.revision, ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount }) });
  };
  const dispatch = (action: StudioAction):string|null => {
    const editsStory = [
      "edit-script", "patch-dialogue", "patch-direction", "patch-directions", "insert-dialogue", "insert-direction", "duplicate-direction", "delete-dialogue",
      "move-dialogue", "delete-direction", "move-direction", "p0-insert", "p0-update", "p0-delete", "p0-move", "p0-batch", "format-script", "discard-draft", "undo", "redo"
    ].includes(action.type);
    if (editsStory) crossViewSyncAudit.begin(action.type, sessionRef.current.selectedStatementId, activeSourceSession(sessionRef.current).revision);
    if(action.type==="p0-batch" && action.groupPerformanceEdit){
      const current=sessionRef.current;
      try{const applied=commitGroupEdit(previewCanonicalProjectRef.current,current,action);setCanonicalBase(applied.project);onCanonicalProjectChange?.(applied.project);baseDispatch({type:"restore-session",session:applied.session});markStoryEdited([current.activeSceneId]);return null;}
      catch(error){const detail=(error as Error).message;baseDispatch({type:"restore-session",session:{...current,notice:{tone:"error",title:"多人演出尚未应用",detail}}});return detail;}
    }
    const jointCommand=action.type==='p0-batch'&&action.jointReadingEdit?action.commandId:action.type==='undo'||action.type==='redo'?activeSourceSession(sessionRef.current)[action.type==='undo'?'history':'future'].at(-1)?.commandId:undefined,jointRecord=jointCommand?jointReadingHistory.current.get(jointCommand):undefined;
    if(action.type==='p0-batch'&&action.jointReadingEdit||jointRecord&&(action.type==='undo'||action.type==='redo')){
      const current=sessionRef.current;
      try{const result=commitJointPerformance(previewCanonicalProjectRef.current,current,action,jointRecord);if(jointCommand)jointReadingHistory.current.set(jointCommand,result.history);if(jointReadingHistory.current.size>256)jointReadingHistory.current.delete(jointReadingHistory.current.keys().next().value!);setCanonicalBase(result.project);onCanonicalProjectChange?.(result.project);baseDispatch({type:'restore-session',session:result.session});markStoryEdited([current.activeSceneId]);return null;}
      catch(error){const detail=(error as Error).message;baseDispatch({type:'restore-session',session:{...current,notice:{tone:'error',title:'舞台与阅读均未修改',detail}}});return detail;}
    }
    const copyCommand=action.type==="p0-batch" && action.readingCopies?.length?action.commandId:action.type==="undo" || action.type==="redo"?activeSourceSession(sessionRef.current)[action.type==="undo"?"history":"future"].at(-1)?.commandId:undefined,copyRecord=copyCommand?readingCopyHistory.current.get(copyCommand):undefined;
    if(action.type==="p0-batch" && action.readingCopies?.length || copyRecord && (action.type==="undo" || action.type==="redo")){
      const current=sessionRef.current,next=reduceStudioSession(current,action);if(next.notice.tone==="error"){baseDispatch({type:"restore-session",session:next});return next.notice.detail;}
      try{let project=projectCanonicalWithStory(previewCanonicalProjectRef.current,next.project);if(action.type==="p0-batch" && action.readingCopies){project=copyReadingLinePerformances(project,action.readingCopies);readingCopyHistory.current.set(action.commandId,{targets:action.readingCopies.map(row=>row.to),beforeSelection:current.selectedStatementId,afterSelection:next.selectedStatementId});if(readingCopyHistory.current.size>256)readingCopyHistory.current.delete(readingCopyHistory.current.keys().next().value!);}else if(copyRecord && copyCommand){if(action.type==="undo"){const removed=removeCopiedReadingBindings(project,copyRecord.targets);project=removed.project;readingCopyHistory.current.set(copyCommand,{...copyRecord,restore:removed.restore});}else project=restoreCopiedReadingBindings(project,copyRecord.restore ?? []);}
        const restored=copyRecord && (action.type==="undo" || action.type==="redo")?reduceStudioSession(next,{type:"select-statement",statementId:action.type==="undo"?copyRecord.beforeSelection:copyRecord.afterSelection}):next;
        setCanonicalBase(project);onCanonicalProjectChange?.(project);baseDispatch({type:"restore-session",session:restored});markStoryEdited([current.activeSceneId]);return null;
      }catch(error){const message=(error as Error).message;baseDispatch({type:"restore-session",session:{...current,notice:{tone:"error",title:"复制演出事务未应用",detail:message}}});return message;}
    }
    baseDispatch(action);
    if (editsStory) {
      markStoryEdited(action.type === 'undo' || action.type === 'redo' ? studioHistorySceneIds(sessionRef.current, action.type) : [sessionRef.current.activeSceneId]);
    }
    return null;
  };
  const createCommandId = () => `cmd_ui_${++commandSerial.current}`;
  const commitTextAction = (action: Extract<StudioAction, { type: 'replace-project-text' | 'undo' | 'redo' }>): string | null => {
    if (inputDirty || pageDirty || pendingDraftSceneIds(sessionRef.current).length) return '请先应用或处理当前草稿。';
    if((action.type==="undo" || action.type==="redo") && (readingCopyHistory.current.has(activeSourceSession(sessionRef.current)[action.type==="undo"?"history":"future"].at(-1)?.commandId ?? "")||jointReadingHistory.current.has(activeSourceSession(sessionRef.current)[action.type==="undo"?"history":"future"].at(-1)?.commandId ?? "")))return dispatch(action);
    const current = sessionRef.current, next = reduceStudioSession(current, action);
    if (next.notice.tone === 'error') return next.notice.detail;
    const sceneIds = action.type === 'replace-project-text' ? [...new Set(action.plan.matches.map(row => row.sceneId))] : studioHistorySceneIds(current, action.type);
    crossViewSyncAudit.begin(action.type, current.selectedStatementId, activeSourceSession(current).revision);
    baseDispatch({ type: 'restore-session', session: next }); markStoryEdited(sceneIds); return null;
  };
  const createEntityId = (prefix: string) => {
    const used = new Set<string>();
    for (const scene of sessionRef.current.project.scenes) {
      used.add(scene.id);
      for (const statement of scene.statements) {
        used.add(statement.id);
        if (statement.kind === "dialogue" || statement.kind === "narration") used.add(statement.textId);
        if (statement.kind === "choice") for (const option of statement.options) used.add(option.id);
      }
    }
    for (const sourceSession of Object.values(sessionRef.current.sourceSessions)) {
      for (const tombstone of sourceSession.tombstones) {
        used.add(tombstone.statementId);
        if (tombstone.kind === "dialogue") used.add(tombstone.textId);
      }
    }
    let candidate: string;
    do candidate = `${prefix}_ui_${++entitySerial.current}`; while (used.has(candidate));
    return candidate;
  };
  const applyBranchScenes: SequenceViewProps["onApplyBranchScenes"] = (action, scenes) => {
    const current = sessionRef.current;
    const prepared = prepareBranchWithScenes(previewCanonicalProjectRef.current, current, scenes, action, createCommandId, createEntityId);
    crossViewSyncAudit.begin(action.type, current.selectedStatementId, activeSourceSession(current).revision);
    setCanonicalBase(prepared.project);
    onCanonicalProjectChange?.(prepared.project);
    baseDispatch({ type: "restore-session", session: prepared.session });
    markStoryEdited([current.activeSceneId, ...scenes.map(scene => scene.id)]);
  };
  const renameSceneFromRouteMap = (sceneId: string, title: string): RenameRouteSceneResult => {
    const result = renameRouteScene(previewCanonicalProject, createCommandId(), sceneId, title);
    if (!result.ok) return result;
    routeChangedSceneIds.current?.add(sceneId);
    setCanonicalBase(result.project);
    const nextSession = createStudioSessionFromCanonical(result.project);
    const selectedScene = nextSession.project.scenes.find((item) => item.id === sceneId);
    baseDispatch({
      type: "restore-session",
      session: selectedScene === undefined ? nextSession : {
        ...nextSession,
        activeSceneId: sceneId,
        selectedStatementId: selectedScene.statements[0]?.id ?? nextSession.selectedStatementId
      }
    });
    editGeneration.current += 1;
    setEditVersion((value) => value + 1);
    setPersistence((current) => current.status === "unavailable" || current.status === "conflict" || current.status === "readonly" || current.status === "blocked" || current.status === "loading" || current.status === "migrating"
      ? current
      : { status: "dirty", revision: current.revision, ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount }) });
    return result;
  };
  const applyRouteLayoutMutation = (result: RouteProjectMutationResult): RouteProjectMutationResult => {
    if (!result.ok) return result;
    setCanonicalBase(result.project);
    onCanonicalProjectChange?.(result.project);
    editGeneration.current += 1;
    setEditVersion((value) => value + 1);
    setPersistence((current) => current.status === "unavailable" || current.status === "conflict" || current.status === "readonly" || current.status === "blocked" || current.status === "loading" || current.status === "migrating"
      ? current
      : { status: "dirty", revision: current.revision, ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount }) });
    return result;
  };
  const setScenePositionFromRouteMap = (sceneId: string, x: number, y: number) => applyRouteLayoutMutation(setRouteScenePosition(previewCanonicalProject, createCommandId(), sceneId, x, y));
  const resetSceneLayoutFromRouteMap = (sceneId: string) => applyRouteLayoutMutation(resetRouteSceneLayout(previewCanonicalProject, createCommandId(), sceneId));
  const upsertRouteGroupFromMap=(groupId:string,title:string)=>applyRouteLayoutMutation(upsertRouteGroup(previewCanonicalProject,createCommandId(),groupId,title));
  const toggleRouteGroupFromMap=(groupId:string)=>applyRouteLayoutMutation(toggleRouteGroup(previewCanonicalProject,createCommandId(),groupId));
  const deleteRouteGroupFromMap=(groupId:string)=>applyRouteLayoutMutation(deleteRouteGroup(previewCanonicalProject,createCommandId(),groupId));
  const assignRouteSceneGroupFromMap=(sceneId:string,groupId?:string)=>applyRouteLayoutMutation(assignRouteSceneGroup(previewCanonicalProject,createCommandId(),sceneId,groupId));
  const setRouteViewportFromMap=(x:number,y:number,zoom:number)=>applyRouteLayoutMutation(setRouteViewport(previewCanonicalProject,createCommandId(),x,y,zoom));
  const applyCanonicalProjectMutation = (project: CanonicalProject, detail: string, restockScene?: string) => {
    if (restockScene) {
      const session=syncRestockScene(sessionRef.current,project,restockScene,createCommandId());
      baseDispatch({type:"restore-session",session});
      routeChangedSceneIds.current?.add(restockScene);
    }
    // Metadata editors can now add variables without rebuilding the writing session.
    // Keep its projection in sync so the next preview/save does not restore old definitions.
    const variables=projectCanonicalForEditor(project).project.variables??[];
    if(JSON.stringify(variables)!==JSON.stringify(sessionRef.current.project.variables??[]))baseDispatch({type:'set-project-variables',variables});
    setCanonicalBase(project);
    onCanonicalProjectChange?.(project);
    editGeneration.current += 1;
    setEditVersion((value) => value + 1);
    // A newer metadata edit must not expose save/leave controls before the active
    // transaction settles. Its generation will leave the newer content dirty.
    setPersistence((current) => current.status === "unavailable" || current.status === "conflict" || current.status === "readonly" || current.status === "blocked" || current.status === "loading" || current.status === "migrating" || current.status === "saving" || current.status === "autosaving"
      ? current
      : { status: "dirty", revision: current.revision, ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount }), detail });
  };
  const applySettingsProject = (project: CanonicalProject) => applyCanonicalProjectMutation(project, "设置 ChangeSet 已进入 Canonical Project，等待保存。");

  useEffect(() => {
    if (!storageAvailable) return;
    let cancelled = false;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let conflictRetry: ReturnType<typeof setTimeout> | undefined;
    const store = new IndexedDbProjectFileStore(globalThis.indexedDB, projectStorageId);
    const assetRepository = new IndexedDbAssetRepository(globalThis.indexedDB, projectStorageId);
    setPersistence({ status: "loading", revision: storageRevision.current });
    setAssetStatus("loading");

    const loseLease = (detail: string) => {
      store.activateWriterLease(null);
      assetRepository.activateWriterLease(null);
      leaseRef.current = null;
      storeRef.current = null;
      assetRepositoryRef.current = null;
      assetImportAbortRef.current?.abort();
      assetImportAbortRef.current = null;
      dicingAnalysisAbortRef.current?.abort();
      dicingAnalysisAbortRef.current = null;
      setAssetStatus("error");
      setPersistence({
        status: "conflict",
        revision: storageRevision.current,
        detail,
        errorCode: "LEASE_LOST"
      });
    };

    const start = async () => {
      const acquisition = await store.acquire(
        leaseOwnerId,
        Date.now(),
        WRITER_LEASE_TTL_MS
      );
      if (cancelled) {
        if (acquisition.status === "acquired") await store.release(acquisition.lease).catch(() => false);
        return;
      }
      if (acquisition.status === "held") {
        const retryDelayMs = Math.max(100, acquisition.holderExpiresAtMs - Date.now() + 100);
        setPersistence({
          status: "conflict",
          revision: storageRevision.current,
          detail: `另一编辑窗口持有写入权，最迟于 ${new Date(acquisition.holderExpiresAtMs).toLocaleTimeString()} 释放；届时将自动重试。`,
          errorCode: "LEASE_REQUIRED"
        });
        conflictRetry = setTimeout(() => {
          if (!cancelled) setLeaseRetry((value) => value + 1);
        }, retryDelayMs);
        return;
      }

      rememberBrowserWriterLeaseOwnerId(acquisition.lease.ownerId);
      leaseRef.current = acquisition.lease;
      store.activateWriterLease(acquisition.lease);
      assetRepository.activateWriterLease(acquisition.lease);
      storeRef.current = store;
      assetRepositoryRef.current = assetRepository;
      heartbeat = setInterval(() => {
        const activeLease = leaseRef.current;
        if (activeLease === null || cancelled) return;
        void store.renew(activeLease, Date.now(), WRITER_LEASE_TTL_MS).then((renewal) => {
          if (cancelled) return;
          if (renewal.status === "lost") {
            loseLease("本窗口的编辑租约已失效。请确认其他窗口后重试获取编辑权。");
            return;
          }
          leaseRef.current = renewal.lease;
          store.activateWriterLease(renewal.lease);
          assetRepository.activateWriterLease(renewal.lease);
        }).catch((error: unknown) => {
          if (cancelled) return;
          const failure = persistenceFailure(error, storageRevision.current);
          loseLease(failure.detail ?? "无法续约本窗口的编辑权。");
        });
      }, WRITER_LEASE_HEARTBEAT_MS);

      const probe = await probeProjectVersion(store);
      if (cancelled) return;
      if (probe.status === "future") {
        if (heartbeat !== undefined) clearInterval(heartbeat);
        heartbeat = undefined;
        const activeLease = leaseRef.current;
        store.activateWriterLease(null);
        assetRepository.activateWriterLease(null);
        leaseRef.current = null;
        storeRef.current = null;
        assetRepositoryRef.current = null;
        if (activeLease !== null) await store.release(activeLease).catch(() => false);
        if (cancelled) return;
        setPersistence({
          status: "readonly",
          revision: probe.storageRevision ?? 0,
          schemaVersion: probe.schemaVersion,
          ...(probe.title === undefined ? {} : { projectTitle: probe.title }),
          errorCode: "UNSUPPORTED_FUTURE_SCHEMA",
          detail: `项目使用 schema ${probe.schemaVersion}，当前编辑器仅支持到 schema ${CURRENT_PROJECT_SCHEMA_VERSION}。版本探测没有执行恢复、迁移或写入。`
        });
        return;
      }
      if (probe.status === "legacy") {
        setPersistence({
          status: "migrating",
          revision: probe.storageRevision ?? 0,
          schemaVersion: probe.schemaVersion,
          ...(probe.title === undefined ? {} : { projectTitle: probe.title }),
          detail: `正在为 schema ${probe.schemaVersion} 创建原始快照并执行连续迁移…`
        });
      }
      const migration = await migrateProjectToCurrent(store, {
        transactionId: `migration_to_v${CURRENT_PROJECT_SCHEMA_VERSION}_${++saveSerial.current}`,
        nowMs: Date.now()
      });
      const snapshot = migration?.snapshot ?? null;
      try {
        const restoreResolution = await assetRepository.resolveBackupRestoreIntent(snapshot?.storageRevision ?? 0);
        if (cancelled) return;
        setAssetIndex(restoreResolution.index);
        setAssetLifecycle(restoreResolution.manifest);
        setAssetStatus("ready");
      } catch (error) {
        if (cancelled) return;
        const code = error instanceof AssetBlobError ? error.code : undefined;
        setAssetStatus("error");
        setAssetImportState({
          phase: "error",
          progress: 0,
          detail: error instanceof Error ? error.message : "资源索引加载失败。",
          ...(code === undefined ? {} : { errorCode: code })
        });
        throw error;
      }
      if (cancelled) return;
      if (snapshot === null) {
        persistedSnapshotRef.current = null;
        try {
          const reconciliation = await assetRepository.reconcileBackupSnapshots([]);
          if (cancelled) return;
          setAssetLifecycle(reconciliation.manifest);
          setLinkedAssetBackupIds(reconciliation.linkedRecordIds);
          setUnlinkedAssetBackupIds(reconciliation.unlinkedRecordIds);
          setAssetBackupAuditReady(true);
        } catch {
          if (cancelled) return;
          setAssetBackupAuditReady(false);
        }
        setPersistence({ status: "unsaved", revision: 0, backupCount: 0 });
      } else {
        let backupCount = 0;
        let backupWarning: string | undefined;
        try {
          const loadedBackups = await loadProjectBackups(store, BACKUP_POLICY);
          backupCount = loadedBackups.length;
          setBackups(loadedBackups);
          const reconciliation = await assetRepository.reconcileBackupSnapshots(loadedBackups);
          setAssetLifecycle(reconciliation.manifest);
          setLinkedAssetBackupIds(reconciliation.linkedRecordIds);
          setUnlinkedAssetBackupIds(reconciliation.unlinkedRecordIds);
          setAssetBackupAuditReady(true);
        } catch (error) {
          setAssetBackupAuditReady(false);
          backupWarning = error instanceof Error ? `项目已恢复，但备份索引需要检查：${error.message}` :
            "项目已恢复，但备份索引需要检查。";
        }
        if (cancelled) return;
        // Explicit ZIP imports and structure returns own the fresh source. An older
        // local snapshot of the same Project ID must not replace the imported text.
        // Ordinary reopen/recovery keeps the existing snapshot restoration contract.
        let contextSnapshot = snapshot;
        let restoredSource: StudioSession;
        if (preferInitialProject && lifecycleHosted) {
          if (snapshot.projectId !== sessionRef.current.project.id) throw new Error("本地快照属于其他工程，无法合并。");
          restoredSource = sessionRef.current;
          const context = restoreWorkspaceContext(snapshot, restoredSource).context;
          if (initialSceneId !== undefined && context.sceneId !== initialSceneId) {
            contextSnapshot = persistWorkspaceContext(snapshot, { ...context, sceneId: restoredSource.activeSceneId, statementId: restoredSource.selectedStatementId });
          }
        } else restoredSource = restoreStudioSession(snapshot, sessionRef.current.project);
        const restored = restoreSessionAndContext(contextSnapshot, restoredSource);
        persistedSnapshotRef.current = snapshot;
        storageRevision.current = snapshot.storageRevision;
        baseDispatch({ type: "restore-session", session: restored });
        if (!preferInitialProject || !lifecycleHosted) savedEditGeneration.current = editGeneration.current;
        setPersistence({
          status: preferInitialProject && lifecycleHosted ? "dirty" : "restored",
          revision: snapshot.storageRevision,
          backupCount,
          schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
          detail: backupWarning ?? (migration?.status === "migrated"
            ? `已从 schema ${migration.fromSchemaVersion} 安全迁移到 ${migration.toSchemaVersion}；原始文件归档于 ${migration.archivePath}；保留 ${migration.preservedUnknownFieldCount} 个未知字段。`
            : "项目 schema 与存储修订已校验。"),
          ...(backupWarning === undefined ? {} : { errorCode: "CORRUPT_BACKUP" })
        });
      }
    };

    void start().catch(async (error: unknown) => {
      if (cancelled) return;
      if (heartbeat !== undefined) clearInterval(heartbeat);
      heartbeat = undefined;
      const activeLease = leaseRef.current;
      store.activateWriterLease(null);
      assetRepository.activateWriterLease(null);
      leaseRef.current = null;
      storeRef.current = null;
      assetRepositoryRef.current = null;
      if (activeLease !== null) await store.release(activeLease).catch(() => false);
      if (cancelled) return;
      const failure = persistenceFailure(error, storageRevision.current);
      setPersistence({ ...failure, status: "blocked" });
    });

    const releaseOnPageHide = (event: PageTransitionEvent) => {
      const activeLease = leaseRef.current;
      if (!event.persisted && activeLease !== null) markBrowserWriterLeaseOwnerHandoff(activeLease.ownerId);
      store.activateWriterLease(null);
      assetRepository.activateWriterLease(null);
      if (storeRef.current === store) storeRef.current = null;
      if (assetRepositoryRef.current === assetRepository) assetRepositoryRef.current = null;
      leaseRef.current = null;
      assetImportAbortRef.current?.abort();
      assetImportAbortRef.current = null;
      dicingAnalysisAbortRef.current?.abort();
      dicingAnalysisAbortRef.current = null;
      if (event.persisted) {
        setPersistence({
          status: "conflict",
          revision: storageRevision.current,
          detail: "页面从后台缓存恢复后必须重新验证编辑权。",
          errorCode: "LEASE_REQUIRED"
        });
      } else if (activeLease !== null) {
        void store.release(activeLease).catch(() => undefined);
      }
    };
    const reacquireAfterPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaseRetry((value) => value + 1);
    };
    globalThis.addEventListener("pagehide", releaseOnPageHide);
    globalThis.addEventListener("pageshow", reacquireAfterPageShow);
    return () => {
      cancelled = true;
      if (heartbeat !== undefined) clearInterval(heartbeat);
      if (conflictRetry !== undefined) clearTimeout(conflictRetry);
      globalThis.removeEventListener("pagehide", releaseOnPageHide);
      globalThis.removeEventListener("pageshow", reacquireAfterPageShow);
      const activeLease = leaseRef.current;
      if (activeLease !== null) markBrowserWriterLeaseOwnerHandoff(activeLease.ownerId);
      leaseRef.current = null;
      if (storeRef.current === store) storeRef.current = null;
      store.activateWriterLease(null);
      if (assetRepositoryRef.current === assetRepository) assetRepositoryRef.current = null;
      assetRepository.activateWriterLease(null);
      assetImportAbortRef.current?.abort();
      assetImportAbortRef.current = null;
      dicingAnalysisAbortRef.current?.abort();
      dicingAnalysisAbortRef.current = null;
      if (activeLease !== null) void store.release(activeLease).catch(() => false);
    };
  }, [storageAvailable, leaseRetry, projectStorageId]);

  const handleBlockingStoreFailure = (
    error: unknown,
    store: IndexedDbProjectFileStore,
    operationLabel: string
  ): boolean => {
    if (!(error instanceof ProjectStoreError) && !(error instanceof AssetBlobError)) return false;
    if (error.code === "LEASE_REQUIRED" || error.code === "LEASE_LOST") {
      store.activateWriterLease(null);
      assetRepositoryRef.current?.activateWriterLease(null);
      assetRepositoryRef.current = null;
      leaseRef.current = null;
      storeRef.current = null;
      setPersistence({
        status: "conflict",
        revision: storageRevision.current,
        detail: `${operationLabel}期间编辑权已失效；未写入不受保护的数据。请重试获取编辑权。`,
        errorCode: error.code
      });
      return true;
    }
    if (error.code === "NO_SPACE" || error.code === "PERMISSION_DENIED") {
      autosaveSuspended.current = true;
      setPersistence((current) => ({
        status: "degraded",
        revision: storageRevision.current,
        ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount }),
        errorCode: error.code,
        detail: `${error.code} · ${operationLabel}已停止，最后有效项目未被覆盖。释放空间或恢复权限后可手动重试。`
      }));
      return true;
    }
    return false;
  };

  const saveToLocal = (reason: "manual" | "auto" = "manual") => {
    const store = storeRef.current;
    const assetRepository = assetRepositoryRef.current;
    if (store === null || inputDirty || saveInFlight.current ||
        (reason === "auto" && autosaveSuspended.current)) return Promise.resolve(false);
    const currentSnapshot = persistedSnapshotRef.current;
    const projectAtSaveStart = sessionRef.current.project;
    const canonicalProjectAtSaveStart = previewCanonicalProjectRef.current;
    if (currentSnapshot !== null && assetRepository === null) {
      setPersistence((current) => ({
        status: "degraded",
        revision: storageRevision.current,
        ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount }),
        errorCode: "UNAVAILABLE",
        detail: "资源备份协调器不可用；为避免创建缺少资源保护根的备份，本次保存未执行。"
      }));
      return Promise.resolve(false);
    }
    saveInFlight.current = true;
    if (reason === "manual") autosaveSuspended.current = false;
    const generation = editGeneration.current;
    const nextRevision = storageRevision.current + 1;
    const snapshot = persistWorkspaceContext(
      createProjectSnapshot(
        sessionRef.current,
        nextRevision,
        persistedSnapshotRef.current
      ),
      createWorkspaceContext(sessionRef.current, workspaceModeRef.current, modeRef.current, experienceLevelRef.current)
    );
    const transactionId = `${reason}_save_${nextRevision}_${++saveSerial.current}`;
    const nowMs = Date.now();
    setPersistence((current) => ({
      status: reason === "auto" ? "autosaving" : "saving",
      revision: storageRevision.current,
      ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount })
    }));
    const stageBackup = currentSnapshot === null
      ? Promise.resolve(null)
      : assetRepository!.stageBackupSnapshot(
          currentSnapshot.storageRevision % BACKUP_POLICY.retention,
          currentSnapshot.storageRevision,
          nowMs
        );
    const saveTask = stageBackup.then((staged) => {
      if (staged !== null) setAssetLifecycle(staged.manifest);
      return saveProjectWithBackups(store, snapshot, {
        transactionId,
        expectedStorageRevision: storageRevision.current,
        backupPolicy: BACKUP_POLICY,
        nowMs
      });
    }).then(async () => {
      // The local snapshot has committed even when saving the canonical workspace fails.
      // Retrying must use that committed storage revision to avoid a stale-write error.
      persistedSnapshotRef.current = snapshot;
      storageRevision.current = nextRevision;
      if (onCanonicalProjectSaveRef.current !== undefined) await onCanonicalProjectSaveRef.current(canonicalProjectAtSaveStart);
      else await onProjectSaveRef.current?.(projectAtSaveStart);
      let verifiedBackups = backups;
      let backupWarning: string | undefined;
      try {
        verifiedBackups = await loadProjectBackups(store, BACKUP_POLICY);
        setBackups(verifiedBackups);
        if (assetRepository !== null) {
          const reconciliation = await assetRepository.reconcileBackupSnapshots(verifiedBackups);
          setAssetLifecycle(reconciliation.manifest);
          setLinkedAssetBackupIds(reconciliation.linkedRecordIds);
          setUnlinkedAssetBackupIds(reconciliation.unlinkedRecordIds);
          setAssetBackupAuditReady(true);
        }
      } catch (error) {
        setAssetBackupAuditReady(false);
        backupWarning = error instanceof Error
          ? `项目已保存，但备份校验失败：${error.message}`
          : "项目已保存，但备份校验失败。";
      }
      const backupCount = verifiedBackups.length;
      const changedDuringSave = editGeneration.current !== generation;
      savedEditGeneration.current = generation;
      setPersistence({
        status: changedDuringSave ? "dirty" : reason === "auto" ? "autosaved" : "saved",
        revision: nextRevision,
        backupCount,
        detail: backupWarning ?? (changedDuringSave
          ? "保存期间又发生了编辑，新的内容仍在等待自动保存。"
          : `${reason === "auto" ? "自动" : "手动"}保存已校验；保留 ${backupCount}/${BACKUP_POLICY.retention} 个轮换备份。`),
        ...(backupWarning === undefined ? {} : { errorCode: "CORRUPT_BACKUP" })
      });
      return !changedDuringSave;
    }).catch((error: unknown) => {
      if (handleBlockingStoreFailure(error, store, reason === "auto" ? "自动保存" : "手动保存")) return false;
      setPersistence(persistenceFailure(error, storageRevision.current));
      return false;
    }).finally(() => {
      saveInFlight.current = false; activeSavePromise.current = null;
    });
    activeSavePromise.current = saveTask;
    return saveTask;
  };

  useEffect(() => {
    if (inputDirty || persistence.status !== "dirty" || autosaveSuspended.current) return;
    const timer = setTimeout(() => saveToLocal("auto"), autosaveDebounceMs);
    return () => clearTimeout(timer);
  }, [autosaveDebounceMs, editVersion, inputDirty, persistence.status]);

  const openBackups = () => {
    const store = storeRef.current;
    setBackupPanelOpen(true);
    setBackupLoadError(null);
    if (store === null) { setBackupLoadError("本机存储暂时不可用，无法读取备份。"); return; }
    setBackupsLoading(true);
    void loadProjectBackups(store, BACKUP_POLICY).then((items) => {
      setBackups(items);
      setPersistence((current) => ({ ...current, backupCount: items.length }));
      const repository = assetRepositoryRef.current;
      if (repository !== null) return repository.reconcileBackupSnapshots(items).then((reconciliation) => {
        setAssetLifecycle(reconciliation.manifest);
        setLinkedAssetBackupIds(reconciliation.linkedRecordIds);
        setUnlinkedAssetBackupIds(reconciliation.unlinkedRecordIds);
        setAssetBackupAuditReady(true);
      });
      setAssetBackupAuditReady(false);
      return undefined;
    }).catch((error: unknown) => {
      setBackupLoadError(error instanceof Error ? error.message : String(error));
      if (handleBlockingStoreFailure(error, store, "备份恢复")) return;
      setPersistence(persistenceFailure(error, storageRevision.current));
    }).finally(() => setBackupsLoading(false));
  };

  const restoreBackup = async (backup: ProjectBackup) => {
    const store = storeRef.current;
    const assetRepository = assetRepositoryRef.current;
    const currentSnapshot = persistedSnapshotRef.current;
    if (store === null || assetRepository === null || currentSnapshot === null) throw new Error("本机工程暂时不可用，无法恢复备份。");
    if (inputDirty || pageDirty || pendingDraftSceneIds(sessionRef.current).length || saveInFlight.current) throw new Error("请先处理未应用的编辑或等待保存完成，再恢复备份。");
    saveInFlight.current = true;
    const backupRecordId = assetBackupRecordId(backup.slot, backup.sourceStorageRevision);
    const restoresAssets = linkedAssetBackupIds.includes(backupRecordId);
    const nextRevision = storageRevision.current + 1;
    setPersistence((current) => ({
      status: "saving",
      revision: storageRevision.current,
      ...(current.backupCount === undefined ? {} : { backupCount: current.backupCount }),
      detail: restoresAssets
        ? `正在把备份 s${backup.sourceStorageRevision} 的剧情与资源索引一致恢复为新的 s${nextRevision}…`
        : `正在把旧备份 s${backup.sourceStorageRevision} 仅恢复剧情为新的 s${nextRevision}…`
    }));
    const nowMs = Date.now();
    const prepareRestore = restoresAssets
      ? assetRepository.prepareBackupRestore(backup.slot, backup.sourceStorageRevision, storageRevision.current)
      : Promise.resolve(null);
    return prepareRestore.then(() => assetRepository.stageBackupSnapshot(
      currentSnapshot.storageRevision % BACKUP_POLICY.retention,
      currentSnapshot.storageRevision,
      nowMs
    )).then((staged) => {
      setAssetLifecycle(staged.manifest);
      return restoreProjectBackup(store, backup.slot, {
        transactionId: `restore_${nextRevision}_${++saveSerial.current}`,
        expectedStorageRevision: storageRevision.current,
        backupPolicy: BACKUP_POLICY,
        nowMs
      });
    }).then(async (result) => {
      if (restoresAssets) {
        const committed = await assetRepository.commitBackupRestore(result.snapshot.storageRevision);
        setAssetIndex(committed.index);
        setAssetLifecycle(committed.manifest);
      }
      const restored = restoreSessionAndContext(
        result.snapshot,
        restoreStudioSession(result.snapshot, sessionRef.current.project)
      );
      persistedSnapshotRef.current = result.snapshot;
      storageRevision.current = result.snapshot.storageRevision;
      editGeneration.current += 1;
      savedEditGeneration.current = editGeneration.current;
      baseDispatch({ type: "restore-session", session: restored });
      const items = await loadProjectBackups(store, BACKUP_POLICY);
      const reconciliation = await assetRepository.reconcileBackupSnapshots(items);
      setAssetLifecycle(reconciliation.manifest);
      setLinkedAssetBackupIds(reconciliation.linkedRecordIds);
      setUnlinkedAssetBackupIds(reconciliation.unlinkedRecordIds);
      setAssetBackupAuditReady(true);
      setBackups(items);
      setPersistence({
        status: "restored",
        revision: result.snapshot.storageRevision,
        backupCount: items.length,
        detail: restoresAssets
          ? `已把备份 s${backup.sourceStorageRevision} 的剧情与资源索引一致恢复为新的 s${result.snapshot.storageRevision}；被替换版本仍在轮换备份中。`
          : `已把旧备份 s${backup.sourceStorageRevision} 仅恢复剧情为新的 s${result.snapshot.storageRevision}；资源索引保持当前版本。`
      });
    }).catch((error: unknown) => {
      setPersistence(persistenceFailure(error, storageRevision.current));
      throw error;
    }).finally(() => {
      saveInFlight.current = false;
    });
  };

  const cancelAssetImport = () => assetImportAbortRef.current?.abort();
  const closeAssetPanel = () => {
    if (assetImportAbortRef.current !== null) {
      assetImportAbortRef.current.abort();
      return;
    }
    if (dicingAnalysisAbortRef.current !== null) {
      dicingAnalysisAbortRef.current.abort();
      return;
    }
    setAssetPanelOpen(false);
    const origin = assetLibraryOrigin.current;
    assetLibraryOrigin.current = null;
    if (origin) requestAnimationFrame(() => {
      const target = origin.isConnected ? origin : workspaceGrid.current?.querySelector<HTMLInputElement>('.asset-library-search input');
      target?.focus({ preventScroll: true });
    });
  };
  const publishAssetUpdate = (result: Pick<IndexedDbAssetImportResult, "index" | "lifecycle">, transform?: (project: CanonicalProject) => CanonicalProject) => {
    assetIndexRef.current = result.index;
    setAssetIndex(result.index);
    setAssetLifecycle(result.lifecycle);
    const next = projectCanonicalWithAssetIndex(
      projectCanonicalWithStory(previewCanonicalProjectRef.current, sessionRef.current.project), result.index
    );
    applyCanonicalProjectMutation(transform ? transform(next) : next, "资源更新已进入工程，请保存以保持剧情与资源备份一致。");
  };
  const importSkinToProject = async (plan: SkinImportPlan, signal: AbortSignal): Promise<CanonicalProject> => {
    if (activeSavePromise.current) await activeSavePromise.current;
    signal.throwIfAborted();
    const repository = assetRepositoryRef.current, current = previewCanonicalProjectRef.current;
    if (!repository || assetImportAbortRef.current) throw Error("当前没有素材写入权或另一个导入尚未完成，请稍后重试。");
    if (current.manifest.projectId !== plan.baseProjectId || JSON.stringify(current.assets) !== plan.baseAssets || JSON.stringify(current.ui.preservedFields?.webPlayerAppearance ?? null) !== plan.baseAppearance) throw Error(`工程素材或外观已变化，请重新检查并预览${plan.contentKind === "component" ? "组件" : plan.contentKind === "composition" ? "资料组合" : plan.contentKind === "native-group" ? "内部组合" : plan.contentKind === "layout-group" ? "自由组合" : plan.contentKind === "reading-group" ? "阅读组合" : plan.contentKind === "reading-toolbar" ? "快捷栏预设" : plan.contentKind === "button-look" ? "按钮模板" : plan.contentKind === "reading-text-presets" ? "正文效果预设" : "皮肤"}；没有覆盖新版本。`);
    // Validate credits/references before starting the single fenced asset transaction.
    const candidate = applySkinImportPlan({ ...current, assets: plan.previewProject.assets }, plan);
    const controller = new AbortController(), abort = () => controller.abort(); signal.addEventListener("abort", abort, { once: true });
    assetImportAbortRef.current = controller; setAssetStatus("importing");
    try {
      const result = await repository.importNewAssets(plan.inputs, { expectedIndexRevision: assetIndexRef.current.indexRevision, maxBytes: WEB_ASSET_IMPORT_MAX_BYTES, signal: controller.signal });
      const next = projectCanonicalWithAssetIndex(candidate, result.index);
      assetIndexRef.current = result.index; setAssetIndex(result.index); setAssetLifecycle(result.lifecycle); setAssetUpdateHistory(null); setAssetStatus("success");
      // A completed transaction is success even if a late cancel arrives afterwards.
      applyCanonicalProjectMutation(next, plan.contentKind === "component" ? "组件、素材与来源已一起进入工程，请保存到本机。" : plan.contentKind === "composition" ? "资料组合、变量和所需素材已一起进入工程，请保存到本机。" : plan.contentKind === "native-group" ? "内部组合与所需素材已一起进入工程，请保存到本机。" : plan.contentKind === "layout-group" ? "自由组合与所需素材已一起进入工程，请保存到本机。" : plan.contentKind === "reading-group" ? "阅读组合与所需素材已一起进入工程，请保存到本机。" : plan.contentKind === "reading-toolbar" ? "快捷栏预设与所需素材已进入工程，请保存到本机。" : plan.contentKind === "button-look" ? "按钮模板与所需素材已进入工程，请保存到本机。" : plan.contentKind === "reading-text-presets" ? "正文预设包已进入工程，请保存到本机。" : "皮肤、素材与来源已一起进入工程，请保存到本机。");
      return next;
    } catch (error) {
      setAssetStatus("ready");
      if (error instanceof AssetBlobError && ["LEASE_REQUIRED", "LEASE_LOST"].includes(error.code)) {
        repository.activateWriterLease(null); assetRepositoryRef.current = null; storeRef.current?.activateWriterLease(null); storeRef.current = null; leaseRef.current = null;
        setPersistence({ status: "conflict", revision: storageRevision.current, detail: "导入期间编辑权失效，素材批次已回滚，请恢复编辑权后重试。", errorCode: error.code });
      }
      throw error;
    } finally { signal.removeEventListener("abort", abort); if (assetImportAbortRef.current === controller) assetImportAbortRef.current = null; }
  };
  const importCharacterBundle: CommitCharacterBundle = async (plan, signal) => {
    if (!plan.inputs.length && !plan.assetId) return;
    if (activeSavePromise.current) await activeSavePromise.current;
    signal.throwIfAborted();
    const repository = assetRepositoryRef.current, current = previewCanonicalProjectRef.current;
    if (!repository || assetImportAbortRef.current) throw Error("当前没有素材写入权或另一个导入尚未完成，请稍后重试。");
    if (current.manifest.projectId !== plan.baseProjectId || JSON.stringify(current.assets) !== plan.baseAssets) throw Error("工程素材已变化，请重新生成角色包预览。");
    if (!plan.inputs.length) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener("abort", abort, { once: true });
    assetImportAbortRef.current = controller;
    setAssetStatus("importing");
    try {
      const result = await repository.importNewAssets(plan.inputs, {
        expectedIndexRevision: assetIndexRef.current.indexRevision, maxBytes: WEB_ASSET_IMPORT_MAX_BYTES, signal: controller.signal,
      });
      publishAssetUpdate(result);
      setAssetStatus("success");
      setAssetUpdateHistory(null);
    } catch (error) {
      setAssetStatus("ready");
      if (error instanceof AssetBlobError && ["LEASE_REQUIRED", "LEASE_LOST"].includes(error.code)) {
        repository.activateWriterLease(null); assetRepositoryRef.current = null;
        storeRef.current?.activateWriterLease(null); storeRef.current = null; leaseRef.current = null;
        setPersistence({ status: "conflict", revision: storageRevision.current, detail: "导入角色包期间编辑权已失效，请恢复后重试。", errorCode: error.code });
      }
      throw error;
    } finally {
      signal.removeEventListener("abort", abort);
      if (assetImportAbortRef.current === controller) assetImportAbortRef.current = null;
    }
  };
  const updateAssetMetadata = async (entry: AssetIndexEntry, historyDirection?: "undo" | "redo") => {
    const setImportView = (state: AssetImportViewState) => setAssetImportState({ ...state, assetId: entry.assetId, assetName: entry.displayName });
    const repository = assetRepositoryRef.current;
    if (repository === null || assetImportAbortRef.current !== null) return;
    const current = assetIndexRef.current.assets.find((asset) => asset.assetId === entry.assetId);
    if (current === undefined) return;
    const expected = historyDirection === undefined ? current : historyDirection === "undo" ? assetUpdateHistory?.after : assetUpdateHistory?.before;
    if (expected === undefined || JSON.stringify(current) !== JSON.stringify(expected)) {
      setImportView({ phase: "error", progress: 0, detail: "资源已发生其他变化，请重新选择资源；未覆盖新版本。" }); return;
    }
    const controller = new AbortController();
    assetImportAbortRef.current = controller;
    setAssetStatus("importing");
    setImportView({ phase: "committing", progress: 0.5, detail: "正在验证旧文件并原子更新资源…" });
    try {
      const result = await republishAssetEntry(repository, entry, assetIndexRef.current.indexRevision, controller.signal);
      publishAssetUpdate(result);
      setAssetUpdateHistory(historyDirection === undefined ? { before: current, after: result.entry, undone: false } : (history) => history === null ? null : { ...history, undone: historyDirection === "undo" });
      setAssetStatus("success");
      setImportView({ phase: "success", progress: 1, detail: `${historyDirection === "undo" ? "已撤销" : historyDirection === "redo" ? "已重做" : "名称已更新"} · ${entry.assetId} · 稳定 ID 与剧情引用保持不变。` });
    } catch (error) {
      setAssetStatus("ready");
      setImportView({ phase: "error", progress: 0, detail: error instanceof Error ? error.message : "资源更新失败，原版本未覆盖。" });
    } finally {
      if (assetImportAbortRef.current === controller) assetImportAbortRef.current = null;
    }
  };
  const importAssetFile = async (
    file: File,
    metadata: Omit<AssetImportInput, "bytes" | "mimeType">,
    newOnly = false,
    transform?: (project: CanonicalProject) => CanonicalProject,
  ): Promise<BatchAssetResult> => {
    const setImportView = (state: AssetImportViewState) => setAssetImportState({ ...state, assetId: metadata.assetId, assetName: metadata.displayName });
    const repository = assetRepositoryRef.current;
    if (repository === null || assetImportAbortRef.current !== null) {
      setAssetStatus("error");
      setImportView({
        phase: "error",
        progress: 0,
        detail: "当前窗口没有有效的资源写入权；请重新获取编辑权后再试。",
        errorCode: "LEASE_REQUIRED"
      });
      return { status: 'error', halt: true, message: '当前没有素材写入权，请恢复工程编辑权后重试。' };
    }
    const previousEntry = assetIndexRef.current.assets.find((entry) => entry.assetId === metadata.assetId);
    if (newOnly && previousEntry) return { status: 'error', message: '这个素材标识已存在，本项未覆盖。请重新选择文件生成新条目。' };
    if (previousEntry !== undefined && previousEntry.kind !== metadata.kind) {
      setImportView({ phase: "error", progress: 0, detail: "替换文件必须保留原资源类型；不同用途请导入为新资源，再修改演出引用。" }); return { status: 'error', message: '替换文件必须保留原资源类型。' };
    }
    const controller = new AbortController();
    assetImportAbortRef.current = controller;
    setAssetStatus("importing");
    setImportView({ phase: "reading", progress: 0, detail: `正在读取 ${file.name}…` });
    return readAssetFile(file, {
      maxBytes: WEB_ASSET_IMPORT_MAX_BYTES,
      signal: controller.signal,
      onProgress: (progress) => setImportView({
        phase: "reading",
        progress: progress.ratio * 0.78,
        detail: `已读取 ${formatBytes(progress.loadedBytes)} / ${formatBytes(progress.totalBytes)}`
      })
    }).then(async (bytes) => {
      const declaredMimeType = (file.type || "application/octet-stream").toLowerCase();
      setImportView({ phase: "inspecting", progress: 0.8, detail: "正在隔离 Worker 中核对文件签名、结构与媒体预算…" });
      const inspected = await inspectAssetBytes(bytes, declaredMimeType, metadata.kind, controller.signal);
      if (newOnly && assetIndexRef.current.assets.some(entry => entry.assetId === metadata.assetId)) throw Error('素材已发生变化，本项没有覆盖已有文件。请重新选择文件。');
      setImportView({
        phase: "committing",
        progress: 0.88,
        detail: `${inspected.report.format} 检查通过${inspected.report.isolation === "svg-quarantine" ? "（保持 SVG 隔离）" : ""}；正在计算 SHA-256…`
      });
      const result = await repository.importAsset({
        ...metadata,
        mimeType: inspected.report.detectedMimeType,
        bytes: inspected.bytes,
        preservedFields: {
          ...(metadata.preservedFields ?? {}),
          inspection: mediaInspectionToJson(inspected.report)
        }
      }, {
        expectedIndexRevision: assetIndexRef.current.indexRevision,
        maxBytes: WEB_ASSET_IMPORT_MAX_BYTES,
        signal: controller.signal,
        onPhase: (phase) => setImportView({
          phase: "committing",
          progress: phase === "blob-ready" ? 0.92 : 0.97,
          detail: phase === "blob-ready"
            ? "Blob 已校验，正在准备原子 Index 发布…"
            : "正在提交 writer-fenced IndexedDB 事务…"
        })
      });
      publishAssetUpdate(result, transform);
      setAssetUpdateHistory(previousEntry === undefined || transform ? null : { before: previousEntry, after: result.entry, undone: false });
      setAssetStatus("success");
      setImportView({
        phase: "success",
        progress: 1,
        detail: result.blobStatus === "existing"
          ? `媒体检查通过并复用相同 SHA-256 Blob；${result.entry.assetId} 已写入 Index r${result.index.indexRevision}。`
          : `媒体检查通过；新 Blob 与 ${result.entry.assetId} 已原子写入 Index r${result.index.indexRevision}。`
      });
      return { status: 'success' as const, message: result.blobStatus === 'existing' ? '已导入，复用相同文件内容。' : '已通过媒体检查并导入。' };
    }).catch((error: unknown) => {
      const code = error instanceof AssetBlobError ? error.code : undefined;
      const wasCancelled = code === "CANCELLED" || controller.signal.aborted;
      const fatal = code === "LEASE_REQUIRED" || code === "LEASE_LOST" ||
        code === "CORRUPT_BLOB" || code === "UNSUPPORTED_INDEX_SCHEMA" ||
        code === "UNAVAILABLE" || code === "IO_FAILURE" || code === "INSPECTION_UNAVAILABLE";
      setAssetStatus(wasCancelled ? "cancelled" : fatal ? "error" : "ready");
      setImportView({
        phase: wasCancelled ? "cancelled" : "error",
        progress: 0,
        detail: error instanceof Error ? error.message : "资源导入失败；现有 Blob 与 Index 未被修改。",
        ...(code === undefined ? {} : { errorCode: code })
      });
      if (code === "LEASE_REQUIRED" || code === "LEASE_LOST") {
        repository.activateWriterLease(null);
        assetRepositoryRef.current = null;
        storeRef.current?.activateWriterLease(null);
        storeRef.current = null;
        leaseRef.current = null;
        setPersistence({
          status: "conflict",
          revision: storageRevision.current,
          detail: "资源导入期间编辑权已失效；Blob 与 Index 事务已回滚。",
          errorCode: code
        });
      }
      return { status: wasCancelled ? 'cancelled' as const : 'error' as const, halt: fatal, message: wasCancelled ? '本项已停止，未完成的写入不计为导入成功。' : batchImportError(code, error instanceof Error ? error.message : '导入失败，请重试。') };
    }).finally(() => {
      if (assetImportAbortRef.current === controller) assetImportAbortRef.current = null;
    });
  };

  const importNewFont = async (file: File, tag: string) => {
    const base = canonicalAssetId(file.name, ++assetFileSerial.current);
    let assetId = base, suffix = 1;
    while (assetIndexRef.current.assets.some(asset => asset.assetId === assetId)) assetId = `${base}_${suffix++}`;
    const displayName = file.name.replace(/\.[^.]+$/u, "").trim() || "导入字体";
    const result = await importAssetFile(file, { assetId, displayName, kind: "font", tags: [tag] }, true);
    if (result.status !== "success") throw Error(result.message);
    return assetId;
  };

  const saveLayeredPortrait = async (value: LayeredPortraitSave) => {
    const current = previewCanonicalProjectRef.current;
    const available = new Set(current.assets.assets.filter(portraitLayerSource).map(asset => String(asset.assetId ?? asset.id)));
    if (!isLayeredPortrait(value.portrait)) throw Error("请修正动态表演的图层对应和时间参数。");
    const required = [...value.portrait.layers.map(layer => layer.assetId), ...portraitPerformanceAssets(value.portrait)];
    if (required.some(id => !available.has(id))) throw Error("图层素材已变化，请重新选择图片。");
    if (value.line && value.line.marks) {
      const line = current.scripts[value.sceneId]?.statements.find(row => row.kind === "dialogue" && row.textId === value.line?.textId);
      if (!line || line.speakerId !== value.portrait.performance?.mouth?.speakerId || !isPortraitMouthMarks(value.line.marks)) {
        throw Error("本句的说话角色或口型标记已变化，请重新确认。");
      }
    }
    const previous = current.assets.assets.find(asset => (asset.assetId ?? asset.id) === value.assetId);
    if (value.assetId && (!previous || layeredPortraitOf(previous)?.bodyAssetId !== value.portrait.bodyAssetId)) {
      throw Error("原表情已变化，请重新打开分层立绘。");
    }
    const assetId = value.assetId || createEntityId("portrait");
    if (!current.scenes.some(scene => scene.id === value.sceneId)) throw Error("场景已变化，请重新打开分层立绘。");
    const result = await importAssetFile(value.file, {
      assetId, displayName: value.name, kind: "character", tags: ["分层立绘"],
      preservedFields: { layeredPortrait: value.portrait },
    }, !previous, project => {
      const withDefault = writeLayeredPortraitDefault(project, value.portrait.bodyAssetId, assetId, value.asDefault);
      const withScene = writeLayeredPortraitDefault(withDefault, value.portrait.bodyAssetId, assetId, value.inScene, value.sceneId);
      return value.line ? writePortraitMouthCue(withScene, { sceneId: value.sceneId, textId: value.line.textId, portraitAssetId: assetId }, value.line.marks) : withScene;
    });
    if (result.status !== "success") throw Error(result.message);
    return assetId;
  };

  const saveExternalPortrait = async (value: ExternalPortraitSave) => {
    if (activeSavePromise.current) await activeSavePromise.current;
    const repository = assetRepositoryRef.current, current = previewCanonicalProjectRef.current;
    if (!repository || assetImportAbortRef.current) throw Error("当前没有素材写入权或另一个导入尚未完成，请稍后重试。");
    const entries = new Map(current.assets.assets.map(asset => [String(asset.assetId ?? asset.id), asset]));
    const body = entries.get(value.bodyAssetId), fallback = entries.get(value.fallbackAssetId);
    if (!body || !portraitLayerSource(body) || !fallback || (!portraitLayerSource(fallback) && value.fallbackAssetId !== value.assetId)
      || !current.scenes.some(scene => scene.id === value.sceneId)) throw Error("舞台底图、替代图或场景已变化，请重新打开外部动态立绘。");
    const previous = entries.get(value.assetId), model = entries.get(value.modelAssetId);
    const saved = previous && externalPortraitOf(previous);
    const mimeType = EXTERNAL_PORTRAIT_MIMES[value.engine], engineLabel = EXTERNAL_PORTRAIT_ENGINE_LABELS[value.engine];
    if (value.archive ? !!value.assetId : saved?.modelAssetId !== value.modelAssetId || saved?.bodyAssetId !== value.bodyAssetId
      || saved.engine !== value.engine || (model?.source as JsonObject | undefined)?.mimeType !== mimeType) throw Error("模型素材已变化，请重新打开或导入 ZIP。");
    const assetId = value.assetId || createEntityId("actor_model");
    const modelAssetId = value.archive ? createEntityId("actor_files") : value.modelAssetId;
    const externalPortrait: ExternalPortrait = { schemaVersion: 1, engine: value.engine, bodyAssetId: value.bodyAssetId, modelAssetId,
      fallbackAssetId: value.fallbackAssetId, width: value.width, height: value.height, performance: value.performance };
    if (!isExternalPortrait(externalPortrait)) throw Error("模型的动作或参数超出可保存范围。");
    const metadata = { assetId, displayName: value.name, kind: "character" as const, tags: ["动态立绘", engineLabel], preservedFields: { externalPortrait } };
    const applyScope = (project: CanonicalProject) => value.scope === "scene" || value.scope === "default"
      ? writeLayeredPortraitDefault(project, value.bodyAssetId, assetId, true, value.scope === "scene" ? value.sceneId : undefined) : project;
    if (!value.archive) {
      const result = await importAssetFile(value.poster, metadata, false, applyScope);
      if (result.status !== "success") throw Error(result.message);
      return assetId;
    }
    const controller = new AbortController();
    assetImportAbortRef.current = controller;
    setAssetStatus("importing");
    try {
      const bytes = await readAssetFile(value.poster, { maxBytes: WEB_ASSET_IMPORT_MAX_BYTES, signal: controller.signal });
      const inspected = await inspectAssetBytes(bytes, "image/png", "character", controller.signal);
      const result = await repository.importNewAssets([
        { assetId: modelAssetId, displayName: `${value.modelName} · 模型文件`, kind: "other", tags: [engineLabel], mimeType, bytes: value.archive },
        { ...metadata, mimeType: inspected.report.detectedMimeType, bytes: inspected.bytes,
          preservedFields: { externalPortrait, inspection: mediaInspectionToJson(inspected.report) } },
      ], { expectedIndexRevision: assetIndexRef.current.indexRevision, maxBytes: WEB_ASSET_IMPORT_MAX_BYTES, signal: controller.signal });
      publishAssetUpdate(result, applyScope);
      setAssetUpdateHistory(null);
      setAssetStatus("success");
      return assetId;
    } catch (error) {
      setAssetStatus("ready");
      if (error instanceof AssetBlobError && ["LEASE_REQUIRED", "LEASE_LOST"].includes(error.code)) {
        repository.activateWriterLease(null); assetRepositoryRef.current = null;
        storeRef.current?.activateWriterLease(null); storeRef.current = null; leaseRef.current = null;
        setPersistence({ status: "conflict", revision: storageRevision.current, detail: "保存动态立绘时编辑权已失效，请恢复后重试。", errorCode: error.code });
      }
      throw error;
    } finally {
      if (assetImportAbortRef.current === controller) assetImportAbortRef.current = null;
    }
  };

  const runAssetLifecycleOperation = async (operation: "scan" | "sweep" | "restore", digest?: AssetLifecycleManifest["trash"][number]["digest"]) => {
    const repository = assetRepositoryRef.current;
    if (repository === null) return;
    setAssetLifecycleDetail(operation === "scan" ? "正在计算保护根可达性…" : operation === "sweep" ? "正在原子移动合格候选…" : "正在校验并恢复 Blob…");
    try {
      if (operation === "scan") {
        const result = await repository.planGarbageCollection();
        setAssetLifecycle(result.manifest);
        setAssetLifecycleDetail(result.affectedDigests.length === 0
          ? "扫描完成：所有 Blob 均受当前、历史或显式保护根保护。"
          : `扫描完成：${result.affectedDigests.length} 个不可达 Blob 已进入 24 小时隔离观察；尚未移动任何数据。`);
      } else if (operation === "sweep") {
        const result = await repository.sweepGarbageCollection();
        setAssetLifecycle(result.manifest);
        setAssetLifecycleDetail(`已将 ${result.affectedDigests.length} 个候选原子移入可恢复区；原位置不再占用活跃资源空间。`);
      } else if (digest !== undefined) {
        const manifest = await repository.restoreTrash(digest);
        setAssetLifecycle(manifest);
        setAssetLifecycleDetail("Blob 已校验并恢复；临时恢复根会阻止它立即再次进入隔离。");
      }
    } catch (error) {
      setAssetLifecycleDetail(error instanceof Error ? `操作未执行：${error.message}` : "生命周期操作未执行。");
    }
  };

  const buildAssetSidecar = async (assetId: string) => {
    const repository = assetRepositoryRef.current;
    if (repository === null) return "素材库暂不可用，重新打开工程后可重试。";
    setAssetLifecycleDetail(`正在为 ${assetId} 生成确定性资源清单…`);
    let detail: string;
    try {
      const result = await repository.buildMetadataSidecar(assetId);
      setAssetLifecycle(result.manifest);
      detail = result.blobStatus === "existing"
        ? `${assetId} 的 Sidecar 已按相同 recipe 精确复用；没有产生重复 Blob。`
        : `${assetId} 的 Sidecar 已原子发布，并登记 Derivative 父图与 Build 根。`;
    } catch (error) {
      detail = error instanceof Error ? `派生任务未发布：${error.message}` : "派生任务未发布。";
    }
    setAssetLifecycleDetail(detail);
    return detail;
  };

  const buildAssetThumbnail = async (assetId: string) => {
    const repository = assetRepositoryRef.current;
    const entry = assetIndex.assets.find((candidate) => candidate.assetId === assetId);
    if (repository === null || entry === undefined) return "暂时无法读取素材，请检查源文件后重试。";
    setAssetLifecycleDetail(`正在隔离 Worker 中解码并缩放 ${assetId}…`);
    let detail: string;
    try {
      const source = await repository.read(entry.source.digest);
      if (source === null) throw new AssetBlobError("CORRUPT_BLOB", "read", entry.source.digest, "缩略图源 Blob 不存在");
      const generated = await generateThumbnailInWorker(source, entry.source.mimeType, 320);
      const result = await repository.publishThumbnail(assetId, entry.source.digest, generated);
      setAssetLifecycle(result.manifest);
      detail = result.blobStatus === "existing"
        ? `${assetId} 的 320px PNG 缩略图已复用相同输出；未产生重复 Blob。`
        : `${assetId} 的 320px PNG 缩略图已从隔离 Worker 原子发布，并登记来源血缘。`;
    } catch (error) {
      detail = error instanceof Error ? `缩略图未发布：${error.message}` : "缩略图未发布。";
    }
    setAssetLifecycleDetail(detail);
    return detail;
  };

  const analyzeDicingCandidates = async () => {
    const repository = assetRepositoryRef.current;
    if (repository === null || dicingAnalysisAbortRef.current !== null) return;
    const candidates = assetIndex.assets.filter(canBuildThumbnail).slice(0, 32);
    if (candidates.length < 2) return;
    const controller = new AbortController();
    dicingAnalysisAbortRef.current = controller;
    setDicingAnalyzing(true);
    setDicingReport(null);
    setAssetLifecycleDetail(`正在隔离 Worker 中解码 ${candidates.length} 张图片并执行精确切块重建…`);
    try {
      const inputs = await Promise.all(candidates.map(async (entry) => {
        const bytes = await repository.read(entry.source.digest);
        if (bytes === null) throw new AssetBlobError("CORRUPT_BLOB", "read", entry.source.digest, "Dicing 源 Blob 不存在");
        return { assetId: entry.assetId, mimeType: entry.source.mimeType, bytes };
      }));
      const report = await analyzeDicingInWorker(inputs, 64, controller.signal);
      setDicingReport(report);
      const adopted = report.candidateGroups.filter((group) => group.report.decision === "adopt");
      setAssetLifecycleDetail(report.candidateGroups.length === 0
        ? `自动分组完成：${report.evaluatedImageCount} 张图片没有形成满足严格两两阈值的安全组；全部保持独立。`
        : `自动分组完成：发现 ${report.candidateGroups.length} 组，其中 ${adopted.length} 组通过 RGBA 代理收益门；尚未发布 Atlas。`);
    } catch (error) {
      setAssetLifecycleDetail(error instanceof AssetBlobError && error.code === "CANCELLED"
        ? "Dicing 候选分析已取消；没有发布或修改任何资源。"
        : error instanceof Error ? `Dicing 候选分析未完成：${error.message}` : "Dicing 候选分析未完成。");
    } finally {
      if (dicingAnalysisAbortRef.current === controller) dicingAnalysisAbortRef.current = null;
      setDicingAnalyzing(false);
    }
  };

  const publishDicingAtlas = async (groupId: string) => {
    const repository = assetRepositoryRef.current;
    const group = dicingReport?.candidateGroups.find((candidate) => candidate.groupId === groupId);
    if (repository === null || group === undefined || group.report.decision !== "adopt" || dicingPublishingGroupId !== null) return;
    setDicingPublishingGroupId(groupId);
    setAssetLifecycleDetail(`正在隔离 Worker 中生成 ${groupId}、编码无损 PNG，并按实际字节复决策…`);
    try {
      const entries = group.assetIds.map((assetId) => assetIndex.assets.find((entry) => entry.assetId === assetId));
      if (entries.some((entry) => entry === undefined)) throw new AssetBlobError("STALE_INDEX_REVISION", "index", groupId, "Dicing 组成员已变化");
      const completeEntries = entries as AssetIndex["assets"];
      const inputs = await Promise.all(completeEntries.map(async (entry) => {
        const bytes = await repository.read(entry.source.digest);
        if (bytes === null) throw new AssetBlobError("CORRUPT_BLOB", "read", entry.source.digest, "Dicing 源 Blob 不存在");
        return { assetId: entry.assetId, mimeType: entry.source.mimeType, bytes };
      }));
      const artifact = await buildDicingAtlasInWorker(inputs, group.assetIds, group.report.planDigest, group.report.cellSize);
      if (artifact.decision.decision !== "adopt") {
        setAssetLifecycleDetail(`${groupId} 编码后无净收益：源文件 ${artifact.decision.sourceEncodedBytes} B，PNG Pages＋Manifest ${artifact.decision.publicationBytes} B；保持 Original，未进入发布事务。`);
        return;
      }
      const result = await repository.publishDicingAtlas({
        groupId,
        expectedPlanDigest: group.report.planDigest,
        sources: completeEntries.map((entry) => ({ assetId: entry.assetId, sourceDigest: entry.source.digest })),
        deliveryManifestJson: artifact.deliveryManifestJson,
        pages: artifact.pages
      });
      setAssetLifecycle(result.manifest);
      setAssetLifecycleDetail(result.blobStatus === "existing"
        ? `${groupId} 已按相同 PNG recipe 精确复用；Manifest 与 ${result.pageDigests.length} 个 Atlas Page 未产生重复 Blob。`
        : `${groupId} 已原子发布 Manifest 与 ${result.pageDigests.length} 个无损 PNG Atlas Page，共创建 ${result.createdBlobCount} 个内容寻址派生 Blob；实际净节省 ${result.decision.netSavingsBytes} B，Original 保持受保护。`);
    } catch (error) {
      setAssetLifecycleDetail(error instanceof Error ? `Atlas 未发布：${error.message}` : "Atlas 未发布；事务已回滚。");
    } finally {
      setDicingPublishingGroupId(null);
    }
  };

  const verifyDicingRuntime = async (groupId: string) => {
    const repository = assetRepositoryRef.current;
    const group = dicingReport?.candidateGroups.find((candidate) => candidate.groupId === groupId);
    if (repository === null || group === undefined || dicingRuntimeVerifyingGroupId !== null) return;
    setDicingRuntimeVerifyingGroupId(groupId);
    setAssetLifecycleDetail(`正在受控 Runtime Worker 中验证 ${groupId} 的派生加载与 Original 回退…`);
    try {
      const assetId = group.assetIds[0]!;
      const entry = assetIndex.assets.find((candidate) => candidate.assetId === assetId);
      if (entry === undefined) throw new AssetBlobError("STALE_INDEX_REVISION", "read", assetId, "Runtime 验证源已变化");
      const originalBytes = await repository.read(entry.source.digest);
      if (originalBytes === null) throw new AssetBlobError("CORRUPT_BLOB", "read", entry.source.digest, "当前 Original 不存在");
      let publication;
      try { publication = await repository.loadDicingRuntimePublication(groupId); } catch { publication = null; }
      const resolution = await resolveDicingRuntimeImageInWorker({
        assetId,
        originalMimeType: entry.source.mimeType,
        originalBytes,
        ...(publication === null ? {} : {
          deliveryManifestJson: publication.deliveryManifestJson,
          encodedPages: publication.encodedPages.map((page) => ({ pageId: page.pageId, bytes: page.bytes }))
        })
      });
      setAssetLifecycleDetail(resolution.strategy === "atlas"
        ? `${groupId} Runtime Loader PASS：${assetId} 已从受验证 Atlas 重建 ${resolution.width}×${resolution.height} RGBA；当前 Original 身份匹配。`
        : `${groupId} Runtime Loader SAFE FALLBACK：派生原因 ${resolution.reason}；已返回当前 Original ${resolution.width}×${resolution.height} RGBA。`);
    } catch (error) {
      setAssetLifecycleDetail(error instanceof Error ? `Runtime Loader 无法解析当前 Original：${error.message}` : "Runtime Loader 无法解析当前 Original。");
    } finally {
      setDicingRuntimeVerifyingGroupId(null);
    }
  };

  const verifyRuntimeScheduling = async (groupId: string) => {
    const repository = assetRepositoryRef.current;
    const group = dicingReport?.candidateGroups.find((candidate) => candidate.groupId === groupId);
    if (repository === null || group === undefined || runtimeSchedulingGroupId !== null) return;
    setRuntimeSchedulingGroupId(groupId);
    setAssetLifecycleDetail(`正在用并发上限、RGBA 硬预算、引用保护与 LRU 验证 ${groupId}…`);
    try {
      const publication = await repository.loadDicingRuntimePublication(groupId);
      if (publication === null) throw new AssetBlobError("DERIVATIVE_UNAVAILABLE", "read", groupId, "Runtime publication is unavailable");
      const manifest = parseLosslessDicingPngDeliveryManifest(publication.deliveryManifestJson);
      const targets = group.assetIds.map((assetId) => {
        const entry = assetIndex.assets.find((candidate) => candidate.assetId === assetId);
        const image = manifest.layoutManifest.images.find((candidate) => candidate.assetId === assetId);
        if (entry === undefined || image === undefined) throw new AssetBlobError("STALE_INDEX_REVISION", "read", assetId, "Runtime scheduling target changed");
        return { entry, reservedBytes: image.width * image.height * 4 };
      });
      const residentBudget = Math.max(...targets.map((target) => target.reservedBytes));
      const scheduler = new RuntimeResourceScheduler<Awaited<ReturnType<typeof resolveDicingRuntimeImageInWorker>>>({
        maxConcurrentLoads: 2,
        maxResidentBytes: residentBudget
      });
      let atlasLoads = 0;
      let fallbackLoads = 0;
      for (const target of targets) {
        const lease = await scheduler.acquire({
          key: target.entry.assetId,
          priority: atlasLoads === 0 && fallbackLoads === 0 ? "critical" : "scene",
          reservedBytes: target.reservedBytes,
          load: async (signal) => {
            const originalBytes = await repository.read(target.entry.source.digest);
            if (signal.aborted) throw new AssetBlobError("CANCELLED", "read", target.entry.assetId, "Runtime scheduling was cancelled");
            if (originalBytes === null) throw new AssetBlobError("CORRUPT_BLOB", "read", target.entry.source.digest, "Current Original is missing");
            const resolution = await resolveDicingRuntimeImageInWorker({
              assetId: target.entry.assetId,
              originalMimeType: target.entry.source.mimeType,
              originalBytes,
              deliveryManifestJson: publication.deliveryManifestJson,
              encodedPages: publication.encodedPages.map((page) => ({ pageId: page.pageId, bytes: page.bytes })),
              maxDecodedPixels: target.reservedBytes / 4
            });
            return { value: resolution, byteLength: resolution.rgba.byteLength };
          }
        });
        if (lease.value.strategy === "atlas") atlasLoads += 1;
        else fallbackLoads += 1;
        lease.release();
      }
      const beforePressure = scheduler.snapshot();
      const afterPressure = scheduler.handleMemoryPressure();
      setAssetLifecycleDetail(`${groupId} MEMORY SCHEDULER PASS：${targets.length} 个目标（Atlas ${atlasLoads} / Original ${fallbackLoads}）；` +
        `峰值计账 ${formatBytes(beforePressure.peakAccountedBytes)} / 硬预算 ${formatBytes(residentBudget)}，LRU 回收 ${afterPressure.evictions}，` +
        `压力清理后驻留 ${formatBytes(afterPressure.residentBytes)}、任务 ${afterPressure.activeLoads + afterPressure.queuedLoads}。`);
    } catch (error) {
      setAssetLifecycleDetail(error instanceof Error ? `内存调度门禁失败：${error.message}` : "内存调度门禁失败。");
    } finally {
      setRuntimeSchedulingGroupId(null);
    }
  };

  const verifyStoryPrediction = async (groupId: string) => {
    const repository = assetRepositoryRef.current;
    const group = dicingReport?.candidateGroups.find((candidate) => candidate.groupId === groupId);
    if (repository === null || group === undefined || group.assetIds.length < 2 || storyPredictionGroupId !== null) return;
    setStoryPredictionGroupId(groupId);
    setAssetLifecycleDetail(`正在用显式 Scene Resource Manifest 验证 ${groupId} 的分支公共预取、回滚与画廊引用…`);
    let coordinator: StoryResourceCoordinator<Awaited<ReturnType<typeof resolveDicingRuntimeImageInWorker>>> | null = null;
    try {
      const publication = await repository.loadDicingRuntimePublication(groupId);
      if (publication === null) throw new AssetBlobError("DERIVATIVE_UNAVAILABLE", "read", groupId, "Runtime publication is unavailable");
      const delivery = parseLosslessDicingPngDeliveryManifest(publication.deliveryManifestJson);
      const project = sessionRef.current.project;
      const entrySceneId = project.entrySceneId;
      const firstAssetId = group.assetIds[0]!;
      const branchAssetId = group.assetIds[1]!;
      const resourceManifest: SceneResourceManifest = {
        schemaVersion: 1,
        scenes: project.scenes.map((scene) => ({
          sceneId: scene.id,
          assetIds: scene.id === entrySceneId ? [firstAssetId] : [branchAssetId]
        }))
      };
      const targetById = new Map(group.assetIds.map((assetId) => {
        const entry = assetIndex.assets.find((candidate) => candidate.assetId === assetId);
        const image = delivery.layoutManifest.images.find((candidate) => candidate.assetId === assetId);
        if (entry === undefined || image === undefined) throw new AssetBlobError("STALE_INDEX_REVISION", "read", assetId, "Story prediction target changed");
        return [assetId, { entry, reservedBytes: image.width * image.height * 4 }] as const;
      }));
      const residentBudget = [...targetById.values()].reduce((total, target) => total + target.reservedBytes, 0);
      const scheduler = new RuntimeResourceScheduler<Awaited<ReturnType<typeof resolveDicingRuntimeImageInWorker>>>({
        maxConcurrentLoads: 2,
        maxResidentBytes: residentBudget
      });
      coordinator = new StoryResourceCoordinator(scheduler);
      const resolveDescriptor = (assetId: string) => {
        const target = targetById.get(assetId);
        if (target === undefined) throw new AssetBlobError("DERIVATIVE_UNAVAILABLE", "read", assetId, "Asset is absent from the verified prediction profile");
        return { reservedBytes: target.reservedBytes, load: async (signal: AbortSignal) => {
          const originalBytes = await repository.read(target.entry.source.digest);
          if (signal.aborted) throw new AssetBlobError("CANCELLED", "read", assetId, "Story prediction was superseded");
          if (originalBytes === null) throw new AssetBlobError("CORRUPT_BLOB", "read", target.entry.source.digest, "Current Original is missing");
          const resolution = await resolveDicingRuntimeImageInWorker({
            assetId,
            originalMimeType: target.entry.source.mimeType,
            originalBytes,
            deliveryManifestJson: publication.deliveryManifestJson,
            encodedPages: publication.encodedPages.map((page) => ({ pageId: page.pageId, bytes: page.bytes })),
            maxDecodedPixels: target.reservedBytes / 4
          });
          return { value: resolution, byteLength: resolution.rgba.byteLength };
        } };
      };

      const entryPlan = predictStoryResources(project, resourceManifest, entrySceneId);
      const entryReport = await coordinator.transition(entryPlan, resolveDescriptor);
      await coordinator.waitForIdle();
      const branchCommonCount = entryPlan.resources.filter((item) => item.reason === "branch-common").length;
      const galleryPlan = predictStoryResources(project, resourceManifest, entrySceneId, { galleryAssetIds: [branchAssetId] });
      await coordinator.transition(galleryPlan, resolveDescriptor);
      const galleryReferences = coordinator.snapshot().galleryReferences;
      await coordinator.transition(entryPlan, resolveDescriptor);
      await coordinator.waitForIdle();
      const targetSceneId = entryPlan.outgoingSceneIds[0];
      if (targetSceneId === undefined) throw new Error("Sample Story Graph has no outgoing scene");
      const targetPlan = predictStoryResources(project, resourceManifest, targetSceneId, { rollbackSceneIds: [entrySceneId] });
      await coordinator.transition(targetPlan, resolveDescriptor);
      const beforePressure = coordinator.snapshot();
      const afterPressure = coordinator.handleMemoryPressure();
      const disposed = coordinator.dispose();
      setAssetLifecycleDetail(`${groupId} STORY PREDICTION PASS：当前 ${targetSceneId} · 分支公共预取 ${branchCommonCount} · ` +
        `入口预取任务 ${entryReport.scheduledPrefetches} · 回滚引用 ${beforePressure.rollbackReferences} · 画廊临时引用 ${galleryReferences}；` +
        `低内存后保留当前 ${afterPressure.currentReferences}、回滚 ${afterPressure.rollbackReferences}，最终驻留 ${formatBytes(disposed.scheduler.residentBytes)}、任务 ${disposed.scheduler.activeLoads + disposed.scheduler.queuedLoads}。`);
    } catch (error) {
      coordinator?.dispose();
      setAssetLifecycleDetail(error instanceof Error ? `剧情资源预测门禁失败：${error.message}` : "剧情资源预测门禁失败。");
    } finally {
      setStoryPredictionGroupId(null);
    }
  };

  const verifyResourceCompilation = (groupId: string) => {
    const group = dicingReport?.candidateGroups.find((candidate) => candidate.groupId === groupId);
    if (group === undefined || group.assetIds.length < 2 || resourceCompilingGroupId !== null) return;
    setResourceCompilingGroupId(groupId);
    setAssetLifecycleDetail(`正在把当前剧情的类型化演出命令编译为 ${groupId} 的 Scene Resource Manifest…`);
    try {
      const project = sessionRef.current.project;
      const entryAssetId = group.assetIds[0]!;
      const branchAssetId = group.assetIds[1]!;
      const documents: Record<string, StoryDocument> = {};
      let typedDirectionCount = 0;
      let transitionDependencyCount = 0;
      for (const scene of project.scenes) {
        const sourceSession = sessionRef.current.sourceSessions[scene.id];
        if (sourceSession === undefined) throw new Error(`Missing canonical source for ${scene.id}`);
        const backgroundAssetId = scene.id === project.entrySceneId ? entryAssetId : branchAssetId;
        const typedSource = sourceSession.committedSource.replace(
          /^@background\s+.*?\s+@id\(([^)]+)\)\s*$/m,
          (_line, statementId: string) => `@background asset=${backgroundAssetId}${scene.id === project.entrySceneId ? " transition=fade" : ` transition=fade transitionAsset=${entryAssetId}`} @id(${statementId})`
        );
        typedDirectionCount += typedSource.match(/^@(background|show|camera|audio|textbox)\b/gm)?.length ?? 0;
        transitionDependencyCount += typedSource.match(/\btransitionAsset=/g)?.length ?? 0;
        documents[scene.id] = parseStory(typedSource);
      }
      const result = compileSceneResourceManifest(project, documents, { knownAssetIds: assetIndex.assets.map((entry) => entry.assetId) });
      if (!result.ok) throw new Error(`${result.diagnostics[0]?.code ?? "COMPILATION_FAILED"} · ${result.diagnostics[0]?.message ?? "Resource compilation failed"}`);
      const plan = predictStoryResources(project, result.compilation.manifest, project.entrySceneId);
      const sceneAssetCount = new Set(result.compilation.manifest.scenes.flatMap((scene) => scene.assetIds)).size;
      const statementWindowCount = result.compilation.timelines.reduce((total, timeline) => total + timeline.statements.length, 0);
      const branchCommonCount = plan.resources.filter((resource) => resource.reason === "branch-common").length;
      setAssetLifecycleDetail(`${groupId} RESOURCE COMPILER PASS：${result.compilation.manifest.scenes.length} 场景 · ` +
        `${statementWindowCount} 语句窗口 · ${typedDirectionCount} 条类型化演出 · ${sceneAssetCount} 个已验证 Asset；` +
        `转场依赖 ${transitionDependencyCount} · 分支公共预取 ${branchCommonCount} · 未从描述文字猜测资源。`);
    } catch (error) {
      setAssetLifecycleDetail(error instanceof Error ? `资源清单编译门禁失败：${error.message}` : "资源清单编译门禁失败。");
    } finally {
      setResourceCompilingGroupId(null);
    }
  };

  const studioPage: StudioPage = publishOpen ? "publish" : settingsOpen ? "appearance" : workspaceMode === "production" ? "assets" : workspaceMode === "debug-qa" ? "checks" : "story";
  const workPosition = useRememberStudioWorkPosition({ schemaVersion: 1, projectId: projectStorageId, referenceId: workspaceReferenceId ?? '', page: studioPage, workspaceMode, editorView: mode, sceneId: session.activeSceneId, statementId: session.selectedStatementId, productionSection, previewOpen, publication: publicationWorkflow, releaseReturnFormat, reviewTask: activeReview, reviewList: reviewListView }, workspaceReferenceId !== undefined && workPositionReady && !['loading', 'migrating', 'blocked', 'readonly', 'conflict', 'unavailable'].includes(persistence.status), loadedWorkPosition.error);

  const restoringWorkPosition = workspaceReferenceId !== undefined && !workPositionReady && !["unavailable", "blocked", "readonly", "conflict"].includes(persistence.status);
  if (persistence.status === "loading" || persistence.status === "migrating" || restoringWorkPosition) {
    return <ProjectStartupGate phase={persistence.status === "migrating" ? "migrating" : persistence.status === "loading" ? "loading" : "position"} onHome={onReturnHome} />;
  }
  if (persistence.status === "readonly" || persistence.status === "blocked" || persistence.status === "conflict") {
    return <ProjectStartupGate phase={persistence.status} detail={persistence.detail} schemaVersion={persistence.schemaVersion} projectTitle={persistence.projectTitle} onRetry={() => setLeaseRetry(value => value + 1)} onHome={onReturnHome} />;
  }

  const workspaceContext = createWorkspaceContext(session, workspaceMode, mode, experienceLevel);
  const contextProjection = workspaceContextProjection(workspaceContext);
  const openStudioPage = (page: StudioPage) => {
    setAssetUsageReturn(null);
    setCanReturnToRoutes(false);
    if (page === "publish" && !publishOpen) {
      setPublicationWorkflow(current => releaseReturnFormat === null ? resumePublicationWorkflow(current) : { ...current, step: 2, format: releaseReturnFormat });
      setReleaseReturnFormat(null);
    }
    setSettingsOpen(page === "appearance"); setPublishOpen(page === "publish"); setScenesOpen(false);
    if (page !== "story") setPreviewFocus(false);
    if (page === "assets") selectWorkspaceMode("production");
    else if (page === "checks") selectWorkspaceMode("debug-qa");
    else if (page === "story" && (workspaceMode === "production" || workspaceMode === "debug-qa")) selectWorkspaceMode("writer");
  };
  const openChecks = (view: ChecksView) => {
    setChecksView(view);
    openStudioPage("checks");
  };
  const openReleaseFix = (finding: WebReleaseFinding, format: PublicationWorkflow['format']) => {
    setReleaseReturnFormat(format);
    if (finding.target === "checks") openChecks("issues");
    else openStudioPage(finding.target === "publication" ? "publish" : finding.target);
    if (finding.target === "assets") {
      setProductionSection("assets"); setInitialAssetId(finding.assetId ?? null); setAssetPanelOpen(true);
    } else if (finding.target === "story" && finding.sceneId !== undefined) {
      const scene = session.project.scenes.find(scene => scene.id === finding.sceneId);
      if (scene) {
        if (scene.statements.some(statement => statement.id === finding.statementId)) {
          setRequestedStepEdit("step"); setRequestedFocusStatementId(finding.statementId!);
          dispatch({ type: "select-project-result", sceneId: scene.id, statementId: finding.statementId! });
        } else dispatch({ type: "select-scene", sceneId: scene.id });
        setWorkspaceMode("writer"); setMode(pendingDraftSceneIds(session).includes(scene.id) ? "script" : "sequence");
      }
    }
  };
  const openReleaseReview = (route: boolean, format: PublicationWorkflow['format']) => {
    setReleaseReturnFormat(format); openStudioPage("story");
    setWorkspaceMode(route ? "flow" : "writer"); setMode(route ? "flow" : "sequence");
    if (route) { setPreviewOpen(false); setPreviewFocus(false); }
    else showWritingPreview();
  };
  const openStoryAppearanceSource = (source: StoryAppearanceSource) => {
    if (inputDirty || pageDirty || pendingDraftSceneIds(session).length) return false;
    const location = resolveStoryAppearanceSource(previewCanonicalProjectRef.current, source);
    if (!location || !session.project.scenes.find(scene => scene.id === location.sceneId)?.statements.some(row => row.id === location.statementId)) return false;
    setRevisionTarget(null);
    openStudioPage("story");
    setWorkspaceMode("writer");
    setMode("sequence");
    setPreviewFocus(false);
    setPreviewOpen(false);
    setRequestedStepEdit(source.kind === "choice" && source.optionId ? { optionId: source.optionId } : "step");
    setRequestedFocusStatementId(location.statementId);
    dispatch({ type: "select-project-result", ...location, origin: "playtest" });
    return true;
  };
  const restartWorkPlaytest = (returnToRoutes = false) => {
    setRevisionTarget(null); openStudioPage('story'); setWorkspaceMode('writer'); setMode('sequence'); showWritingPreview();
    setCanReturnToRoutes(returnToRoutes);
    setPlaytestRequest({ serial: ++playtestSerial.current, target: { kind: 'entry' } });
  };
  const returnToRoutes = () => {
    openChecks("routes");
    setPreviewOpen(false);
    requestAnimationFrame(() => routeStartButton.current?.focus({ preventScroll: true }));
  };
  const openProjectStructure = async (intent?: ProjectStructureIntent) => {
    setStructureError(null);
    if (!await saveToLocal()) throw new Error("当前内容尚未保存成功，请检查保存状态后重试。");
    onOpenProject?.(sessionRef.current.activeSceneId, intent, {
      session: sessionRef.current, commandSerial: commandSerial.current, entitySerial: entitySerial.current,
      preview: previewContinuityRef.current, previewOpen
    });
  };
  const createStoryEntity = (kind: Exclude<EntityKind, "chapter">) => {
    void openProjectStructure({ create: kind }).catch(reason => setStructureError(reason instanceof Error ? reason.message : String(reason)));
  };
  const openRevision = (location: PlaytestNoteLocation, noteId?: string) => {
    if (inputDirty || pageDirty || pendingDraftSceneIds(session).length) return;
    const matching = notesStore.notes.filter(note => note.sceneId === location.sceneId && note.statementId === location.statementId && noteReviewState(note, noteSourceHash) !== 'verified');
    const selected = noteId ?? matching.find(note => note.id === activeReview?.noteId)?.id ?? (matching.length === 1 ? matching[0]!.id : undefined);
    const selectedNote = notesStore.notes.find(note => note.id === selected);
    setActiveReview(selectedNote ? { noteId: selectedNote.id, phase: 'editing', range: activeReview?.noteId === selectedNote.id ? activeReview.range ?? defaultReviewRange(selectedNote) : defaultReviewRange(selectedNote) } : null); setReviewRun(null); setNoteFileError(''); setStructureError(null);
    const target = session.project.scenes.find(scene => scene.id === location.sceneId)?.statements.find(item => item.id === location.statementId);
    if (!target) { setRevisionTarget(null); if (selected) openStudioPage("story"); else setStructureError("原内容已删除，校订记录仍保留。"); return; }
    setRevisionTarget({ sceneId: location.sceneId, statementId: location.statementId }); openStudioPage("story"); setSettingsOpen(false); setPublishOpen(false); setWorkspaceMode(target.kind === "direction" ? "director" : "writer"); setMode("sequence"); setPreviewOpen(false); setPreviewFocus(false);
    setRequestedStepEdit("step"); setRequestedFocusStatementId(location.statementId); dispatch({ type: "select-project-result", sceneId: location.sceneId, statementId: location.statementId });
  };
  const reviewBlocked = inputDirty || pageDirty || pendingDraftSceneIds(session).length > 0;
  const activeReviewNote = notesStore.notes.find(note => note.id === activeReview?.noteId);
  const nextReview = activeReview ? nextPendingReview(notesStore.notes, activeReview.noteId, noteSourceHash) : null;
  const reviewCanConfirm = !!activeReviewNote && canConfirmReview(previewCanonicalProject, activeReviewNote, reviewRun, reviewTrace, noteSourceHash);
  const reviewRunCurrent = !!activeReviewNote && reviewRunIsCurrent(previewCanonicalProject, activeReviewNote, reviewRun, reviewTrace, noteSourceHash);
  const startNoteReview = (note: PlaytestNote, markFixed = false, range: ReviewRange = defaultReviewRange(note)) => {
    if (reviewBlocked) return;
    if (!reviewLocationExists(previewCanonicalProject, note)) { setNoteFileError('原内容已删除，记录仍保留。'); return; }
    const updated = markFixed && note.status === 'open' ? { ...note, status: 'fixed' as const, updatedAt: Math.max(Date.now(), note.updatedAt), checkedSourceHash: null } : note;
    if (updated !== note && !notesStore.commit(notesStore.notes.map(item => item.id === note.id ? updated : item))) return;
    const serial = ++playtestSerial.current;
    setActiveReview({ noteId: note.id, phase: 'retesting', range }); setReviewRun({ serial, noteId: note.id, noteSignature: reviewNoteSignature(updated), sourceHash: noteSourceHash, started: false, range }); setReviewTrace(null); setNoteFileError('');
    setRevisionTarget(null); openStudioPage('story'); setWorkspaceMode('writer'); setMode('sequence'); showWritingPreview();
    setPlaytestRequest({ serial, target: range === 'entry' ? { kind: 'entry' } : range === 'scene' ? { kind: 'scene', sceneId: note.sceneId } : { kind: 'statement', sceneId: note.sceneId, statementId: note.statementId } });
  };
  const confirmNoteReview = () => {
    if (reviewBlocked || !activeReviewNote || !canConfirmReview(previewCanonicalProjectRef.current, activeReviewNote, reviewRun, reviewTrace)) { setNoteFileError('本次复测尚未到达问题位置或内容已变化，请重新复测后再确认。'); return; }
    const updated: PlaytestNote = { ...activeReviewNote, status: 'verified', checkedSourceHash: noteSourceHash, updatedAt: Math.max(Date.now(), activeReviewNote.updatedAt) };
    if (notesStore.commit(notesStore.notes.map(note => note.id === updated.id ? updated : note))) { setReviewRun(null); setNoteFileError(''); }
  };
  const resumeRevisionPreview = () => { setRevisionTarget(null); openStudioPage('story'); setWorkspaceMode('writer'); setMode('sequence'); showWritingPreview(); };

  const exportNotes = () => { try { const url = URL.createObjectURL(new Blob([writePlaytestNotes(previewCanonicalProject.manifest.projectId, notesStore.notes)], { type: "application/json" })); const link = document.createElement("a"); link.href = url; link.download = "playtest-notes.worldreview"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setNoteFileError(""); } catch (error) { setNoteFileError((error as Error).message); } };
  const importNotes = async (file: File) => { try { if (file.size > 2 * 1024 * 1024) throw Error("记录文件超过 2 MB。"); const imported = readPlaytestNotes(await file.text(), previewCanonicalProject.manifest.projectId); if (notesStore.commit(mergePlaytestNotes(notesStore.notes, imported))) setNoteFileError(""); } catch (error) { setNoteFileError((error as Error).message); } };
  const draftSceneIds = pendingDraftSceneIds(session);
  const showingScript = studioPage === "story" && mode === "script";
  return (
    <div
      className="app-shell"
      data-workspace-mode={workspaceMode}
      data-studio-page={studioPage}
      data-route-workspace={routeWorkspace && studioPage === "story"}
      data-director-workspace={directorWorkspace && studioPage === "story"}
      data-source-revision={activeSourceSession(session).revision}
      data-preview-open={previewDocked}
      data-preview-focus={previewFocus && !previewDialogOpen && previewDocked && workspaceMode !== "writer" && studioPage === "story"}
      data-scenes-open={scenesOpen}
      data-scene-list-dialog={sceneListUsesDialog}
      data-editor-view={mode}
      data-experience-level={experienceLevel}
      data-motion-preference={motionPreference}
      data-motion-level={effectiveMotion}
      data-system-reduced-motion={systemReducedMotion}
      data-motion-frame-status={motionFrameAudit.status}
      data-motion-frame-samples={motionFrameAudit.samples}
      data-motion-frame-p95={motionFrameAudit.p95Milliseconds ?? ""}
      data-motion-frame-max={motionFrameAudit.maxMilliseconds ?? ""}
      data-motion-frame-over-budget={motionFrameAudit.overBudgetFrames}
      data-motion-frame-result={motionFrameAudit.status === "complete" ? (motionFrameAuditPasses(motionFrameAudit) ? "pass" : "fail") : motionFrameAudit.status}
      data-sync-audit-status={crossViewSyncAudit.result.status}
      data-sync-audit-action={crossViewSyncAudit.result.action}
      data-sync-audit-statement-id={crossViewSyncAudit.result.statementId}
      data-sync-audit-source-revision={crossViewSyncAudit.result.sourceRevision}
      data-sync-audit-projected-revision={crossViewSyncAudit.result.projectedRevision}
      data-sync-audit-duration={crossViewSyncAudit.result.durationMilliseconds ?? ""}
      data-sync-audit-result={crossViewSyncAudit.result.status === "complete" ? (crossViewSyncAuditPasses(crossViewSyncAudit.result) ? "pass" : "fail") : crossViewSyncAudit.result.status}
      data-context-scene-id={workspaceContext.sceneId}
      data-context-statement-id={contextProjection.selectionId}
      data-inspector-object-id={contextProjection.inspectorObjectId}
      data-runtime-scene-id={contextProjection.runtimeSceneId}
      data-runtime-statement-id={contextProjection.runtimeStatementId}
      data-context-restore-status={workspaceContextStatus}
      data-settings-open={settingsOpen}
      data-testid="workspace-shell"
    >
      <WorkspaceHeader
        {...(onOpenProject === undefined ? {} : { onOpenProject: () => openProjectStructure() })}
        {...(onReturnHome === undefined ? {} : { onReturnHome: async () => { if (!await saveToLocal()) throw new Error("项目尚未保存成功，请检查保存状态后重试。"); onReturnHome(); } })}
        {...(onExportProject === undefined ? {} : { onExportProject: async () => { if (!await saveToLocal()) throw new Error("项目尚未保存成功，请检查保存状态后重试。"); await onExportProject(previewCanonicalProjectRef.current); } })}
        mode={mode}
        workspaceMode={workspaceMode}
        experienceLevel={experienceLevel}
        motionPreference={motionPreference}
        effectiveMotion={effectiveMotion}
        systemReducedMotion={systemReducedMotion}
        session={session}
        inputDirty={inputDirty || pageDirty}
        onModeChange={(nextMode) => {
          if (inputDirty || pageDirty) return;
          openStudioPage("story");
          if (workspaceMode === "production" || workspaceMode === "debug-qa" || workspaceMode === "mobile-focus") selectWorkspaceMode(nextMode === "flow" ? "flow" : "writer");
          setMode(nextMode);
        }}
        onWorkspaceModeChange={(next) => { if (inputDirty || pageDirty) return; setPublishOpen(false); selectWorkspaceMode(next); }}
        onExperienceLevelChange={setExperienceLevel}
        onMotionPreferenceChange={setMotionPreference}
        persistence={persistence}
        onSave={() => saveToLocal("manual")}
        onOpenBackups={openBackups}
        settingsOpen={settingsOpen}
        onOpenSettings={() => { setPublishOpen(false); setSettingsOpen((value) => !value); }}
        dispatch={dispatch}
      />
      {workPosition.error && <div className="work-position-notice" role="status"><span>{workPosition.error}</span><button type="button" onClick={workPosition.retry}>重新记住当前位置</button></div>}
      <StudioNavigation page={studioPage} disabled={inputDirty || pageDirty} onChange={openStudioPage} />
      {assetUsageReturn && <div className="asset-usage-return" role="region" aria-label="素材使用位置返回入口"><span>查看或修改完成后，继续管理这份素材。</span><button type="button" disabled={inputDirty || pageDirty || assetPanelOpen} onClick={() => { setInitialAssetId(assetUsageReturn); setAssetPanelOpen(true); }}>返回素材：{assetIndex.assets.find(asset => asset.assetId === assetUsageReturn)?.displayName ?? assetUsageReturn}</button></div>}
      {releaseReturnFormat !== null && studioPage !== "publish" && <div className="release-return" role="region" aria-label="作品生成返回入口"><StudioIcon name="publish" /><span>修复或试玩完成后，继续生成作品。</span><button type="button" disabled={inputDirty || pageDirty || assetPanelOpen} onClick={() => openStudioPage("publish")}>返回生成游戏<StudioIcon name="arrow" /></button></div>}
      {revisionTarget !== null && activeReview === null && <div className="playtest-revision-return" role="region" aria-label="校订返回试玩"><StudioIcon name="write" /><span>正在校订 · {session.project.scenes.find(scene => scene.id === revisionTarget.sceneId)?.title ?? "原场景"}。完成修改后可返回试玩。</span><button type="button" disabled={inputDirty || pageDirty || assetPanelOpen || pendingDraftSceneIds(session).length > 0} onClick={resumeRevisionPreview}>返回试玩</button></div>}
      {studioPage === 'story' && activeReview && <PlaytestReviewTask
        task={activeReview} note={activeReviewNote} project={previewCanonicalProject} sourceHash={noteSourceHash}
        blocked={reviewBlocked} canConfirm={reviewCanConfirm} runCurrent={reviewRunCurrent}
        canResume={revisionTarget !== null && previewContinuityRef.current?.playable.status !== 'idle' && previewContinuityRef.current !== undefined}
        hasNext={nextReview !== null} error={notesStore.error || noteFileError}
        onRangeChange={range => { if (!reviewBlocked) { setActiveReview({ ...activeReview, range, phase: 'editing' }); setReviewRun(null); setNoteFileError(''); } }}
        onEdit={() => { if (activeReviewNote) openRevision(activeReviewNote, activeReviewNote.id); }}
        onShowPreview={() => {
          if (workspaceMode === "writer" || directorWorkspace) openPreviewDialog(document.activeElement instanceof HTMLElement ? document.activeElement : undefined);
          else { setPreviewOpen(true); setPreviewFocus(true); requestAnimationFrame(() => document.getElementById('preview-focus-toggle')?.focus()); }
        }}
        onReplay={() => { if (activeReviewNote) startNoteReview(activeReviewNote, true, activeReview.range ?? defaultReviewRange(activeReviewNote)); }}
        onConfirm={confirmNoteReview} onNext={() => { if (nextReview) openRevision(nextReview, nextReview.id); }}
        onList={() => { setRevisionTarget(null); openChecks("review"); }} onResume={resumeRevisionPreview}
        onClose={() => { setActiveReview(null); setReviewRun(null); setRevisionTarget(null); setNoteFileError(''); }}
      />}
      {(incomingReview !== null || incomingProgress !== null) && <DeliveryRestoreWorkspace project={previewCanonicalProject} notesRaw={incomingReview} progressRaw={incomingProgress} notes={notesStore.notes} notesError={notesStore.error} progress={playtestProgress} disabled={reviewBlocked}
        onMergeNotes={notes => { if (!notesStore.commit(notes)) return false; onDeliveryReviewConsumed?.(); setIncomingReview(null); setNoteFileError(''); openChecks("review"); return true; }}
        onKeepNotes={() => { onDeliveryReviewConsumed?.(); setIncomingReview(null); setNoteFileError(''); }}
        onMergeProgress={() => { onDeliveryProgressConsumed?.(); setIncomingProgress(null); openChecks("routes"); }}
        onKeepProgress={() => { onDeliveryProgressConsumed?.(); setIncomingProgress(null); }}
      />}
      {noteDialog && <PlaytestNoteDialog key={noteDialog.note?.id ?? "new"} location={noteDialog.location} note={noteDialog.note} error={notesStore.error || noteFileError} onClose={() => setNoteDialog(null)} onSave={(text, category) => { if (noteDialog.note && JSON.stringify(notesStore.notes.find(item => item.id === noteDialog.note?.id)) !== JSON.stringify(noteDialog.note)) { setNoteFileError("此记录已在其他窗口修改或删除，请重新核对；当前输入仍保留。"); return; } const now = Math.max(Date.now(), noteDialog.note?.updatedAt ?? 0); const note: PlaytestNote = noteDialog.note ? { ...noteDialog.note, text, category, updatedAt: now, ...(text !== noteDialog.note.text || category !== noteDialog.note.category ? { status: "open" as const, checkedSourceHash: null } : {}) } : { ...noteDialog.location, id: crypto.randomUUID(), text, category, status: "open", checkedSourceHash: null, createdAt: now, updatedAt: now }; if (notesStore.commit(noteDialog.note ? notesStore.notes.map(item => item.id === note.id ? note : item) : [...notesStore.notes, note])) setNoteDialog(null); }} />}
      {pageDirty && !publishOpen && !settingsOpen && <p className="workspace-draft-hint" role="status">有尚未应用的修改，请先应用或放弃，再离开此页面。</p>}
      {structureError && <p className="workspace-draft-hint" role="alert">{structureError}</p>}
      {studioPage === "story" && <nav className="studio-context-nav story-context-nav" aria-label="故事工作区">
        {([['writer', 'sequence', '写作'], ['director', 'sequence', '演出'], ['flow', 'flow', '路线'], ['writer', 'script', '脚本']] as const).map(([workspace, view, label]) => (
          <button type="button" className="story-mode-tab" key={label} aria-current={mode === view && (view === "flow" || workspaceMode === workspace) ? "page" : undefined} disabled={inputDirty}
            onClick={() => {
              selectWorkspaceMode(workspace);
              setMode(view);
              setPreviewFocus(false);
              if (workspace === "director") {
                setPreviewOpen(true);
                requestAnimationFrame(() => {
                  const panel = workspaceGrid.current?.querySelector<HTMLElement>('.authoring-panel[data-stage-expanded="true"]');
                  if (panel) panel.scrollTop = 0;
                });
              } else if (view === "flow") setPreviewOpen(false);
            }}>
            <StudioIcon name={label === "写作" ? "write" : label === "演出" ? "director" : label === "路线" ? "route" : "script"} />{label}
          </button>
        ))}
        <button ref={sceneToggle} type="button" className="scene-toggle" aria-haspopup="dialog" aria-expanded={scenesDialogOpen} onClick={() => setScenesOpen(true)}>场景列表</button>
        <button type="button" aria-haspopup="dialog" disabled={inputDirty || pageDirty || pendingDraftSceneIds(session).length > 0} onClick={() => setTextReplaceOpen(true)}><StudioIcon name="search" />查找替换</button>
        {onOpenProject && <StoryCreateMenu hasPlayableCases={previewCanonicalProject.chapters.some(c => !!c.preservedFields?.interactiveCaseV1)} disabled={inputDirty || pageDirty || pendingDraftSceneIds(session).length > 0 || ["loading", "saving", "autosaving", "unavailable"].includes(persistence.status)} onCreate={kind => openProjectStructure({ create: kind, ...((kind === "case-link" || kind === "story-events" || kind === "shared-items" || kind === "item-commands") && session.selectedStatementId ? { statementId: session.selectedStatementId } : {}) })} />}
        <button ref={previewToggle} type="button" className="preview-toggle" aria-pressed={previewDocked || previewDialogOpen}
          aria-haspopup={previewUsesDialog ? "dialog" : undefined} onClick={event => {
            if (previewUsesDialog) { openPreviewDialog(event.currentTarget); return; }
            const opening = !previewOpen;
            setPreviewOpen(opening);
            if (!opening) setPreviewFocus(false);
            if (window.innerWidth < 960) {
              if (opening) requestAnimationFrame(() => document.getElementById("preview-heading")?.closest("aside")?.scrollIntoView({ block: "start" }));
              else if (workspaceGrid.current) workspaceGrid.current.scrollTop = 0;
            }
          }}>{previewDocked ? "收起预览" : "打开预览"}</button>
      </nav>}
      {textReplaceOpen && <TextReplaceDialog session={session} onApply={plan => commitTextAction({ type: 'replace-project-text', commandId: createCommandId(), plan })} onHistory={direction => commitTextAction({ type: direction })} onLocate={row => { setTextReplaceOpen(false); openStudioPage('story'); setWorkspaceMode('writer'); setMode('sequence'); setPreviewOpen(false); setRequestedFocusStatementId(row.statementId); dispatch({ type: 'select-project-result', sceneId: row.sceneId, statementId: row.statementId }); }} onClose={() => setTextReplaceOpen(false)} />}
      {studioPage === "assets" && <nav className="studio-context-nav" aria-label="素材工作区">{([['assets', '素材库'], ['localization', '翻译与配音'], ['collections', '附加内容']] as const).map(([value, label]) => <button type="button" key={value} aria-current={productionSection === value ? "page" : undefined} disabled={inputDirty || pageDirty} onClick={() => { setProductionLocation(undefined); setAssetUsageReturn(null); setProductionSection(value); }}>{label}</button>)}</nav>}
      {draftSceneIds.length > 0 && !showingScript && <section aria-label="待修复脚本草稿" className="project-script-drafts-notice">
        <span role="status">{draftSceneIds.length} 个脚本草稿待修复</span>
        <button type="button" aria-haspopup="dialog" onClick={() => setProjectDraftDialogOpen(true)}>草稿列表</button>
      </section>}
      {projectDraftDialogOpen && <WorkspaceDialog title="待修复脚本草稿" className="script-diagnostics-dialog" onClose={() => setProjectDraftDialogOpen(false)}>
        <div className="script-diagnostics">
          <p>修复或丢弃草稿后，可运行、调试和构建游戏。当前草稿会随工程在本机保存。</p>
          {draftSceneIds.length === 0 ? <p>没有待修复的草稿。</p> : <ul>{draftSceneIds.map(sceneId => {
            const title = session.project.scenes.find(scene => scene.id === sceneId)?.title ?? sceneId;
            return <li key={sceneId}>
              <strong>{title}</strong>
              <button type="button" aria-label={`修复草稿：${title}`} disabled={inputDirty || pageDirty} onClick={() => {
                setProjectDraftDialogOpen(false);
                openStudioPage("story"); setWorkspaceMode("writer"); setMode("script");
                dispatch({ type: "select-scene", sceneId });
                requestAnimationFrame(() => workspaceGrid.current?.querySelector<HTMLTextAreaElement>(".script-editor")?.focus({ preventScroll: true }));
              }}>修复草稿</button>
            </li>;
          })}</ul>}
        </div>
      </WorkspaceDialog>}
      {experienceLevel === "beginner" && <nav className="author-task-navigation" aria-label="创作任务">
        <span>当前场景：{session.project.scenes.find((scene) => scene.id === session.activeSceneId)?.title}</span>
        <button type="button" disabled={inputDirty} onClick={() => { setSettingsOpen(false); setWorkspaceMode("writer"); setMode("sequence"); }}>继续写作</button>
        <button type="button" disabled={inputDirty} onClick={() => setAssetPanelOpen(true)}>管理素材</button>
        <button type="button" disabled={inputDirty} onClick={() => selectWorkspaceMode("flow")}>查看分支走向</button>
        <button type="button" disabled={inputDirty} onClick={() => selectWorkspaceMode("debug-qa")}>检查与修复问题</button>
        <button type="button" disabled={inputDirty} onClick={() => { setSettingsOpen(false); setWorkspaceMode("writer"); setMode("script"); }}>编辑脚本</button>
        <small>{inputDirty ? "请先提交或放弃当前输入，再切换任务或保存。" : "写作页可试玩完整流程；顶部保存到本机。备份或迁移工程请使用左上角项目菜单中的导出工程 ZIP。"}</small>
      </nav>}
      <main ref={workspaceGrid} className="workspace-grid" data-workspace-mode={workspaceMode} data-settings-open={settingsOpen}>
        {publishOpen ? <PreviewPanel publicationOnly {...(publicationIconRequested ? { onPublicationIconFocusConsumed: () => setPublicationIconRequested(false) } : {})} beforeDeliverySave={async signal => { if (activeSavePromise.current) await activeSavePromise.current; if (signal.aborted) return false; return saveToLocal("manual"); }} deliveryReviewNotes={notesStore.notes} reviewNotesError={notesStore.error} pendingReviewNotes={pendingReviewNotes} onOpenReviewNotes={() => { setReleaseReturnFormat(publicationWorkflow.format); openChecks("review"); }} publicationWorkflow={publicationWorkflow} onPublicationWorkflowChange={setPublicationWorkflow} reviewTrace={reviewTrace} playtestProgress={playtestProgress} onRestartPlaytest={format => { setReleaseReturnFormat(format); restartWorkPlaytest(); }} onReleaseFix={openReleaseFix} onReleaseReview={openReleaseReview} onDraftChange={setPageDirty} session={session} dispatch={dispatch} createCommandId={createCommandId} inputDirty={inputDirty} assetIndex={assetIndex} assetRepository={assetRepositoryRef.current} canonicalProject={previewCanonicalProject} onRouteTraceChange={receiveRouteTrace} onPublicationChange={applySettingsProject} /> : settingsOpen ? <>
          <SettingsWorkspace
            appearanceLocation={appearanceLocation}
            onImportSkin={importSkinToProject}
            onImportFont={file => importNewFont(file, "界面字体")}
            onOpenStorySource={openStoryAppearanceSource}
            skinTakeMemory={skinTakeMemory}
            assetReader={assetRepositoryRef.current}
            onOpenAssets={() => { setInitialAssetId(null); setAssetPanelOpen(true); }}
            onDraftChange={setPageDirty}
            project={previewCanonicalProject}
            saveStatus={persistence.status}
            {...(persistence.detail === undefined ? {} : { saveDetail: persistence.detail })}
            onProjectChange={applySettingsProject}
            onSave={() => saveToLocal("manual")}
            onClose={() => setSettingsOpen(false)}
          />
        </> : workspaceMode === "production" ? (
          <ProductionWorkspace
            onDraftChange={setPageDirty}
            location={productionLocation}
            onBatchImport={() => setBatchAssetOpen(true)}
            section={productionSection}
            reader={assetRepositoryRef.current}
            onOpenAsset={(id, trigger) => { assetLibraryOrigin.current = trigger; setInitialAssetId(id); setAssetPanelOpen(true); }}
            project={previewCanonicalProject}
            index={assetIndex}
            lifecycle={assetLifecycle}
            dicingReport={dicingReport}
            storageStatus={assetStatus}
            onOpenPipeline={origin => {
              assetLibraryOrigin.current = origin ?? null;
              setInitialAssetId(null);
              setAssetPanelOpen(true);
            }}
            onProjectChange={(project) => applyCanonicalProjectMutation(project, "本地化变更已进入 Canonical Project，等待保存。")}
          />
        ) : workspaceMode === "debug-qa" ? (
          <DebugQaWorkspace
            key={previewCanonicalProject.manifest.projectId}
            view={checksView}
            onViewChange={setChecksView}
            sourceHash={noteSourceHash}
            debuggerSession={debuggerSession}
            routes={<PlaytestProgressPanel project={previewCanonicalProject} progress={playtestProgress} trace={reviewTrace}
              showEndingOverview startButtonRef={routeStartButton}
              blocked={inputDirty || pageDirty || pendingDraftSceneIds(session).length > 0}
              onStart={() => restartWorkPlaytest(true)} onRoutes={() => { openStudioPage("story"); setWorkspaceMode("flow"); setMode("flow"); setPreviewOpen(false); }} />}
            review={<PlaytestReviewBoard project={previewCanonicalProject} notes={notesStore.notes} sourceHash={noteSourceHash}
              blocked={inputDirty || pageDirty || pendingDraftSceneIds(session).length > 0}
              error={notesStore.error || noteFileError} view={reviewListView} onViewChange={setReviewListView}
              {...(activeReview ? { focusNoteId: activeReview.noteId } : {})}
              onOpen={note => openRevision(note, note.id)} onReplay={note => startNoteReview(note)}
              onEdit={note => { setNoteFileError(""); setNoteDialog({ location: note, note }); }}
              onStatus={(note, status) => notesStore.commit(notesStore.notes.map(item => item.id === note.id ? { ...item, status, updatedAt: Math.max(Date.now(), item.updatedAt), checkedSourceHash: status === "verified" ? noteSourceHash : null } : item))}
              onDelete={note => notesStore.commit(notesStore.notes.filter(item => item.id !== note.id))}
              onCommitTrial={next => { setNoteFileError(""); return notesStore.commit(next); }}
              onExport={exportNotes} onImport={file => void importNotes(file)} />}
            project={previewCanonicalProject}
            runBlocked={inputDirty || pendingDraftSceneIds(session).length > 0}
            diagnostics={session.diagnostics}
            selectedSceneId={session.activeSceneId}
            selectedStatementId={session.selectedStatementId}
            onProjectChange={(project) => applyCanonicalProjectMutation(project, "QA 诊断抑制已进入 Canonical Project，等待保存。")}
            onOpenSource={(sceneId, statementId, line) => {
              const openScript = line !== undefined || pendingDraftSceneIds(session).includes(sceneId);
              if (statementId === undefined) dispatch({ type: "select-scene", sceneId });
              else {
                if (!openScript) setRequestedFocusStatementId(statementId);
                dispatch({ type: "select-project-result", sceneId, statementId });
              }
              setRequestedScriptLine(line ?? null);
              openStudioPage("story");
              setWorkspaceMode("writer");
              setMode(openScript ? "script" : "sequence");
            }}
          />
        ) : workspaceMode === "mobile-focus" ? (
          <MobileFocusWorkspace
            session={session}
            dispatch={dispatch}
            createCommandId={createCommandId}
            onInputDirtyChange={setInputDirty}
          />
        ) : <>
          <SceneRail
          disabled={inputDirty}
          floating={scenesDialogOpen}
          onSelectScene={() => setScenesOpen(false)}
          session={session}
          dispatch={dispatch}
          assetIndex={assetIndex}
          assetStatus={assetStatus}
          onOpenAssets={() => { setScenesOpen(false); setAssetPanelOpen(true); }}
          onGlobalJump={(match) => {
            if (inputDirty) { setStructureError("请先应用或放弃当前输入，再切换场景。"); return; }
            setScenesOpen(false);
            setMode("sequence");
            setRequestedFocusStatementId(match.statementId);
            dispatch({ type: "select-project-result", sceneId: match.sceneId, statementId: match.statementId });
          }}
        />
        {mode === "sequence" ? (
          <SequenceView stagePresetRequest={directorWorkspace ? stagePresetRequest : undefined} onCloseStagePreset={closeStagePreset} onImportStorySkin={importSkinToProject} onImportReadingFont={file => importNewFont(file, "阅读搭配")} onSaveLayeredPortrait={saveLayeredPortrait} onSaveExternalPortrait={saveExternalPortrait} onImportCharacterBundle={importCharacterBundle} onImportPerformanceAsset={async (file,kind) => {
            const base=canonicalAssetId(file.name,++assetFileSerial.current);let assetId=base,suffix=1;
            while(assetIndexRef.current.assets.some(a=>a.assetId===assetId))assetId=`${base.slice(0,110)}_${suffix++}`;
            const result=await importAssetFile(file,{assetId,displayName:file.name.replace(/\.[^.]+$/u,""),kind,tags:["演出方案"]},true);
            if(result.status!=="success")throw Error(result.message);return assetId;
          }} onImportStageTexture={async file => {
            const base=canonicalAssetId(file.name,++assetFileSerial.current);let assetId=base,suffix=1;
            while(assetIndexRef.current.assets.some(a=>a.assetId===assetId))assetId=`${base.slice(0,110)}_${suffix++}`;
            const result=await importAssetFile(file,{assetId,displayName:file.name.replace(/\.[^.]+$/u,""),kind:"ui",tags:["舞台特效"]},true);
            if(result.status!=="success")throw Error(result.message);return assetId;
          }} editingShortcutsEnabled={!previewDialogOpen && (!previewFocus || !previewDocked)} canonicalProject={previewCanonicalProject} onMotionProjectChange={(project, detail, sceneId) => applyCanonicalProjectMutation(project, detail ?? "动效预设已更新，等待保存工程。",sceneId)} inputDirty={inputDirty} assetReader={assetRepositoryRef.current} onApplyBranchScenes={applyBranchScenes} {...(onOpenProject ? { onCreateEntity: createStoryEntity, onEditItemCommand: (statementId: string, optionId: string) => { void openProjectStructure({create:"item-commands", statementId, optionId}).catch(reason => setStructureError(reason instanceof Error ? reason.message : String(reason))); } } : {})} stageExpanded={workspaceMode === "director"} session={session} dispatch={dispatch} createCommandId={createCommandId} createEntityId={createEntityId} onInputDirtyChange={setInputDirty} assetIndex={assetIndex} variableDefaults={canonicalVariableDefaults} variableTypes={canonicalVariableTypes} variableIds={canonicalVariableIds} variableNames={canonicalVariableNames} variableDisplayNames={canonicalVariableDisplayNames} requestedFocusStatementId={requestedFocusStatementId} requestedStepEdit={requestedStepEdit} skinTakeMemory={skinTakeMemory} onRequestedFocusHandled={() => { setRequestedFocusStatementId(null); setRequestedStepEdit(undefined); }} runtimeRouteTrace={runtimeRouteTrace} />
        ) : mode === "script" ? (
          <ScriptWorkspace session={session} dispatch={dispatch} createCommandId={createCommandId} inputDirty={inputDirty} onInputDirtyChange={setInputDirty}
            draftCount={draftSceneIds.length} onOpenDrafts={() => setProjectDraftDialogOpen(true)} requestedLine={requestedScriptLine} onRequestedLineHandled={clearRequestedScriptLine} />
        ) : (
          <FlowView
            session={session}
            dispatch={dispatch}
            canonicalProject={previewCanonicalProject}
            runtimeRouteTrace={runtimeRouteTrace}
            reviewTrace={reviewTrace}
            reviewBlocked={inputDirty || pendingDraftSceneIds(session).length > 0}
            {...(routeCompiler===undefined?{}:{routeCompiler})}
            hasLocalChanges={editGeneration.current > 0}
            {...(routeChangedSceneIds.current===null?{}:{trustedChangedSceneIds:[...routeChangedSceneIds.current]})}
            createCommandId={createCommandId}
            onRenameScene={renameSceneFromRouteMap}
            onSetScenePosition={setScenePositionFromRouteMap}
            onResetSceneLayout={resetSceneLayoutFromRouteMap}
            onUpsertGroup={upsertRouteGroupFromMap}
            onToggleGroup={toggleRouteGroupFromMap}
            onDeleteGroup={deleteRouteGroupFromMap}
            onAssignGroup={assignRouteSceneGroupFromMap}
            onSetViewport={setRouteViewportFromMap}
            onOpenSequence={(sceneId, statementId, edit) => {
              if (statementId === undefined) dispatch({ type: "select-scene", sceneId });
              else {
                setRequestedFocusStatementId(statementId);
                setRequestedStepEdit(edit ? "step" : undefined);
                dispatch({ type: "select-project-result", sceneId, statementId });
              }
              setWorkspaceMode("writer"); setMode("sequence");
            }}
          />
        )}
          {<PreviewPanel onOpenStagePreset={directorWorkspace ? setStagePresetRequest : undefined} onReturnToRoutes={canReturnToRoutes ? returnToRoutes : undefined} focusMode={!previewDialogOpen && workspaceMode !== "writer" && previewFocus} floating={previewDialogOpen} directorDock={directorWorkspace && previewDocked && !previewDialogOpen} followPlaytestScene={workspaceMode !== "writer"} onFocusModeChange={(focused, trigger) => { if (focused && (workspaceMode === "writer" || directorWorkspace)) openPreviewDialog(trigger); else setPreviewFocus(focused); }} revisionTarget={revisionTarget} onRevise={openRevision} onRecordIssue={location => { setNoteFileError(""); setNoteDialog({ location, note: null }); }} onFinishRevision={() => { setRevisionTarget(null); setReviewRun(null); }} reviewDialogOpen={noteDialog !== null || textReplaceOpen} playtestRequest={playtestRequest} onPlaytestRequestHandled={receiveReviewStart} hidden={!previewDocked && !previewDialogOpen} continuity={initialPreviewContinuity ?? previewContinuityRef.current} onContinuityChange={receivePreviewContinuity} session={session} dispatch={dispatch} createCommandId={createCommandId} inputDirty={inputDirty} assetIndex={assetIndex} assetRepository={assetRepositoryRef.current} canonicalProject={previewCanonicalProject} onRouteTraceChange={receiveRouteTrace} onPublicationChange={applySettingsProject} />}
        </>}
      </main>
      <footer className="workspace-footer">
        <span>本地优先</span><span>无账户</span><span>schema {CURRENT_PROJECT_SCHEMA_VERSION}</span><span>备份 {persistence.backupCount ?? 0}/{BACKUP_POLICY.retention}</span><span className="footer-accent">S0.41 PROJECT · GLOBAL SEARCH</span>
      </footer>
      {backupPanelOpen && <BackupWorkspaceDialog projectTitle={session.project.title} revision={persistence.revision}
        backups={backups} linkedIds={linkedAssetBackupIds} loading={backupsLoading} loadError={backupLoadError}
        blocked={inputDirty || pageDirty || pendingDraftSceneIds(session).length > 0 || saveInFlight.current}
        onClose={() => setBackupPanelOpen(false)} onRestore={restoreBackup} />}
      {batchAssetOpen && <BatchAssetImportDialog
        index={assetIndex}
        ready={['ready', 'success', 'cancelled'].includes(assetStatus)}
        phase={assetImportState.phase === 'reading' ? '正在读取文件…'
          : assetImportState.phase === 'inspecting' ? '正在检查文件是否完整、能否使用…'
            : assetImportState.phase === 'committing' ? '正在保存这项素材…' : '正在准备下一项…'}
        createId={fileName => canonicalAssetId(fileName, ++assetFileSerial.current)}
        onImport={(file, metadata) => importAssetFile(file, metadata, true)}
        onCancel={cancelAssetImport}
        onClose={() => setBatchAssetOpen(false)}
        onInspect={(assetId, origin) => {
          assetLibraryOrigin.current = origin;
          setBatchAssetOpen(false);
          setInitialAssetId(assetId);
          setAssetPanelOpen(true);
        }}
      />}
      {assetPanelOpen && (
        <AssetVaultDialog
          reader={assetRepositoryRef.current}
          initialAssetId={initialAssetId}
          experienceLevel={experienceLevel}
          onCheckSource={(entry) => assetRepositoryRef.current === null ? Promise.resolve("资源仓库不可用，请重新打开工程后重试。") : checkAssetSource(assetRepositoryRef.current, entry)}
          project={session.project}
          canonicalProject={previewCanonicalProject}
          navigationBlocked={inputDirty || pageDirty}
          onOpenUsage={(target, assetId) => {
            if (inputDirty || pageDirty) return;
            assetLibraryOrigin.current = null;
            closeAssetPanel();
            if (target.kind === 'story') {
              openStudioPage('story'); dispatch({ type: 'select-project-result', sceneId: target.sceneId, statementId: target.statementId });
              setRequestedFocusStatementId(target.statementId); setWorkspaceMode('writer'); setMode(pendingDraftSceneIds(session).includes(target.sceneId) ? 'script' : 'sequence');
            } else if (target.kind === 'appearance') {
              setAppearanceLocation({ ...target.location }); openStudioPage('appearance');
            } else if (target.kind === 'publication') {
              setPublicationIconRequested(true);
              openStudioPage('publish'); setPublicationWorkflow(current => ({ ...current, step: 0 }));
            } else {
              setProductionLocation({ ...target.location }); openStudioPage('assets'); setProductionSection(target.section);
            }
            setAssetUsageReturn(assetId);
          }}
          onRename={(entry, name) => void updateAssetMetadata({ ...entry, displayName: name })}
          canUndoAsset={assetUpdateHistory !== null && !assetUpdateHistory.undone}
          canRedoAsset={assetUpdateHistory !== null && assetUpdateHistory.undone}
          onUndoAsset={() => { if (assetUpdateHistory) void updateAssetMetadata(assetUpdateHistory.before, "undo"); }}
          onRedoAsset={() => { if (assetUpdateHistory) void updateAssetMetadata(assetUpdateHistory.after, "redo"); }}
          index={assetIndex}
          lifecycle={assetLifecycle}
          gcLocked={!assetBackupAuditReady || unlinkedAssetBackupIds.length > 0}
          gcLockReason={!assetBackupAuditReady
            ? "正在核对项目备份与资源保护根；完成前安全回收保持锁定。"
            : `检测到 ${unlinkedAssetBackupIds.length} 份尚未携带资源快照的旧备份。为避免误删其依赖 Blob，安全回收已锁定。`}
          lifecycleDetail={assetLifecycleDetail}
          dicingReport={dicingReport}
          dicingAnalyzing={dicingAnalyzing}
          dicingPublishingGroupId={dicingPublishingGroupId}
          dicingRuntimeVerifyingGroupId={dicingRuntimeVerifyingGroupId}
          runtimeSchedulingGroupId={runtimeSchedulingGroupId}
          storyPredictionGroupId={storyPredictionGroupId}
          resourceCompilingGroupId={resourceCompilingGroupId}
          status={assetStatus}
          importState={assetImportState}
          createSuggestedId={(fileName) => canonicalAssetId(fileName, ++assetFileSerial.current)}
          onClose={closeAssetPanel}
          onCancel={cancelAssetImport}
          onImport={importAssetFile}
          onScan={() => void runAssetLifecycleOperation("scan")}
          onSweep={() => void runAssetLifecycleOperation("sweep")}
          onRestore={(digest) => void runAssetLifecycleOperation("restore", digest)}
          onBuildSidecar={buildAssetSidecar}
          onBuildThumbnail={buildAssetThumbnail}
          onAnalyzeDicing={() => void analyzeDicingCandidates()}
          onCancelDicing={() => dicingAnalysisAbortRef.current?.abort()}
          onPublishDicingAtlas={(groupId) => void publishDicingAtlas(groupId)}
          onVerifyDicingRuntime={(groupId) => void verifyDicingRuntime(groupId)}
          onVerifyRuntimeScheduling={(groupId) => void verifyRuntimeScheduling(groupId)}
          onVerifyStoryPrediction={(groupId) => void verifyStoryPrediction(groupId)}
          onVerifyResourceCompilation={verifyResourceCompilation}
        />
      )}
    </div>
  );
}
