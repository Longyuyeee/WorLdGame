import type { WebReadingToolbarFlow } from "@world-studio/project-domain";
import { webButtonLookPreviewId, type WebSaveButtonSample } from "@world-studio/project-domain";
import { useLayoutComponentMotion } from "./use-layout-component-motion";
import { ReadingToolbarButton } from "./ReadingToolbarButton";
import {NativeObjectStructure,nativeContentPreviewBlocks,type NativeContentPreview} from './NativeObjectStructure';
import {WEB_NATIVE_REGION_SURFACES} from '@world-studio/project-domain';
import {nativeObject} from './native-object';
import {nativePartStyles,nativePartPreviewBlocks,playerButtonLookStyles} from './native-part-styles';
import {hasWebReadingViewportLayout,resolveWebReadingDeviceSkin,resolveWebReadingViewportLayout,resolveWebReadingViewportSkin} from '@world-studio/project-domain';
import {isWebReadingEventSource,type WebReadingEventSource,type ReadingEventSignal,type ReadingEventUsage} from '@world-studio/project-domain';
import {useConditionalStageClock} from './use-conditional-stage-clock';
import {conditionalStagePresentation} from './conditional-stage-presentation';
import {useReadingEvents} from './use-reading-events';
import {useReadingEventExecution,type ReadingEventView} from './use-reading-event-execution';
import {resolveReadingEvents} from '@world-studio/project-domain';
import {usePlayerTimedWait} from './use-player-timed-wait';
import {resolveCustomItemOrigin} from '@world-studio/project-domain';
import {webCustomPageTrail,type WebLayoutNavigation} from '@world-studio/project-domain';
import {PlayerCustomPage} from './PlayerCustomPage';
import {useReadingContext} from "./use-reading-context";
import {defaultWebPlayerSkin,resolveWebReadingPerformanceSkin,webReadingSpeakerPerformance,webReadingLinePerformance,resolveWebReadingEnsembleMotion} from "@world-studio/project-domain";
import { resolveWebChoiceOptionLook } from "@world-studio/project-domain";
import { useChoiceMotionTest } from "./use-choice-motion-test";
import { useChoiceInteractionState } from "./use-choice-interaction-state";
import { useReadingMotionTest } from "./use-reading-motion-test";
import {useCharacterPlaybackPreview,type CharacterPlaybackCommand} from "./character-playback-preview";
import { PlayerReadingWindow } from "./PlayerReadingWindow";
import { PlayerChoiceDecoration } from "./PlayerChoiceDecoration";
import { useReadingTimingPreview, type ReadingTimingPreview } from "./use-reading-timing-preview";
import { useReadingChoiceFeedback } from "./use-reading-choice-feedback";
import { PlayerChoiceButton } from "./PlayerChoiceButton";
import { resolveWebChoiceOptionButtonStateMotion } from "@world-studio/project-domain";
import "./reading-choice-feedback.css";
import { PlayerReadingIndicator, readingIndicatorLabel, readingChoiceNumber } from "./PlayerReadingIndicator";
import { readingGlyphs, readingRevealPlan, readingRevealPhraseMatches, readingPartHasInk, readingTextEntranceStyle, readingTextEntranceTiming, ReadingTextGlyphs } from "./reading-text-reveal";
import { readingObjectProps, type ReadingObjectPreview } from "./player-reading-objects";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { focusPlayerReturn } from "./PlayerLayoutExcerpt";
import { releaseAnimationsOnDetach } from "./owned-animations";
import { storyMotionStyle } from "./story-motion-style";
import "./story-motion.css";
import { RecoverySessionError, RecoverySessionRunner } from "./recovery-session-client";
import { useStoryAdvance } from './use-story-advance';
import { usePlaybackAdvance } from './use-playback-advance';
import { useReadingResume } from './use-reading-resume';
import { useReplayReadingReturn } from './use-replay-reading-return';
import { useSessionRead } from './use-session-read';
import { notifyPlayerAutoVoiceFailure, startPlayerAutoClock } from "./auto-playback-clock";
import { useSceneVoiceClock } from "./use-scene-voice-clock";
import { useSceneCameraClock } from "./use-scene-camera-clock";
import { seekScenePreviewStart, type ScenePlaybackPosition, type SceneRangePreview, type SceneVoicePosition } from "./scene-playback-position";
import { readPlayerReadingPace, storePlayerReadingPace, readingMillisecondsPerUnit, type PlayerReadingPace } from './player-reading';
import { useCompactReadingLayout, useReadingMediaQuery, useReadingViewportRule, useReadingSurface } from './use-reading-surface';
import { applyPlayerPreferences } from './player-preferences';
import { usePlayerPreferences } from './use-player-preferences';
import { restorePlayerCollection, usePlayerCollection } from './use-player-collection';
import { restorePlayerReplayArchive, usePlayerReplayArchive } from './use-player-replay-archive';
import { usePlayerFullscreen } from './use-player-fullscreen';
import { PlayerPreferencesPanel } from './PlayerPreferencesPanel';
import { PlayerPublicationTools } from './PlayerPublicationTools';
import { PlayerCreditsPanel } from './PlayerCreditsPanel';
import { PlayerVersionPanel } from './PlayerVersionPanel';
import { PlayerHistoryContent } from './PlayerHistoryContent';
import { cycleHistoryPanelFocus } from './history-panel-focus';
import { historyChoiceSelections } from './history-reading-context';
import { historyVoiceReferences } from './history-voice';
import { usePlayerAudioReadiness } from './use-audio-readiness';
import { PlayerMusicPreview } from './PlayerMusicPreview';
import { DEFAULT_WEB_CREDITS, readWebCredits, hasWebCredits } from '@world-studio/project-domain';
import { cancelPlayerAudioRequest, requestPlayerAudioPlayback, cancelPlayerMediaRequest, requestPlayerMediaPlayback } from "./audio-playback-request";
import { attachPlayerAudioClip, disposePlayerAudioClip, preparePlayerAudioClip, replayPlayerAudioClip } from './player-audio-clip';
import { playerAudioFailureHint, playerAudioHasFailure } from './audio-failure';
import { PlayerCharacterImage } from "./PlayerCharacterImage";
import { DeferredAtlasImage } from "./DeferredAtlasImage";
import {
  createGalSettingsApplicationV1,
  createGalSettingsDocument,
  galAdvanceInputEnabledV1,
  galAudioGainV1,
  type GalAdvanceInputV1,
  type GalAudioBusV1,
  type GalSettingsPlatform
} from "@world-studio/gal-settings";
import { semanticHash, sha256, readWebPlayerAppearance, webPlayerCoverAssets, WEB_PLAYER_FONT_ROLE_LABELS, type CanonicalProject } from "@world-studio/project-domain";
import { useAppearanceFlowStyle } from "./use-appearance-flow-style";
import { appearanceFlowCollectionSample, type AppearanceFlowSample } from "./appearance-flow-sample";
import { ForegroundSessionError,ForegroundSessionRunner,runForegroundSessionTask } from "./foreground-session-client";
import {
  createPlayerCore,
  canEnterPlayerCoreReplayV1,
  createPlayerCoreSnapshotV1,
  configurePlayerCoreLocaleV1,
  configurePlayerCoreHistoryPolicyV1,
  dispatchPlayerCoreIntentV1,
  mergePlayerCoreMetaProgressV1,
  schedulePlayerCorePlaybackV1,
  type PlayerCoreState,
  type PlayerCorePlaybackPolicyV1,
  type PlayerCoreIntentV1
} from "@world-studio/player-core";
import { derivePlayerStagePresentationV1, type PlayerMediaAssetSourceV1, type PlayerStageAudioV1 } from "./player-presentation-adapter";
import { PlayerBackground } from "./PlayerBackground";
import { PlayerStageEffects,type StageEffectPreview } from "./PlayerStageEffects";
import type { BackgroundTransitionPreview } from "./background-transition";
import { playerSaveLabel } from './player-save-label';
import { PlayerSaveCard, PlayerSaveDetails } from './PlayerSaveCard';
import { usePlayerSaveList } from './use-player-save-list';
import { PlayerSaveListNotice } from './PlayerSaveListNotice';
import { PlayerSaveBackupPanel, type PlayerBackupPreparationControl } from "./PlayerSaveBackupPanel";
import { awaitPlayerBackupValue } from './backup-operation';
import { resolvePlayerLocalizedMediaV1 } from "./player-localized-media";
import { EXTERNAL_PORTRAIT_MIMES, externalPortraitOf, layeredPortraitBindings, layeredPortraitDefaults, layeredPortraitOf, portraitMouthCues } from "@world-studio/project-domain";
import { usePortraitLineClock } from "./use-character-face";
import { parsePlayerRichTextV1, resolvePlayerTypographyV1 } from "./player-typography";
import { usePlayerSkinFonts } from "./use-player-skin-fonts";
import { playerSkinStyle } from "./player-skin";
import { playerScreenProps } from "./player-screen-skin";
import type { WebPlayerScreenId } from "@world-studio/project-domain";
import { browserGamepadFrameV1, createPlayerGamepadTrackerV1, type PlayerGamepadActionV1 } from "./player-input";
import {
  WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_BYTES,
  WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_HEIGHT,
  WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_WIDTH,
  createWorldPlayerSaveSlotV3,
  worldPlayerSavePreviewSha256V1,
  type WorldPlayerSavePreviewV2,
  type WorldPlayerSaveSummaryV3,
  type WorldPlayerSaveStoreV3
} from "./player-save-store";
import {
  WorldPlayerRecoveryWriteCoordinatorV1,
  WorldPlayerSaveWriteCoordinatorV1,
  worldPlayerAutoSaveAllowedV1,
  worldPlayerSaveSceneIdentityV1
} from "./player-save-policy";
import {
  createWorldPlayerRecoveryRecordV1,
  type WorldPlayerRecoveryRecordV1,
  type WorldPlayerRecoveryStoreV1
} from "./player-recovery-store";
import {
  DEFAULT_WORLD_PLAYER_PLAYBACK_POLICY_V1,
  validateWorldPlayerPlaybackPolicyV1,
  type WorldPlayerSkipActivationV1,
  type WorldPlayerSkipSpeedV1,
  type WorldPlayerPlaybackPolicyV1
} from "./player-playback-policy";
import "./player-shell.css";
import "./player-reading-controls.css";
import "./player-save-flow.css";
import "./player-ending-flow.css";
import "./player-replay-flow.css";
import "./player-skin.css";
import "./player-screen-skin.css";
import "./player-skin-images.css";
import { useSkinButtonFeedback } from "./use-skin-button-feedback";
import { PlayerDialogueIdentity } from "./PlayerDialogueIdentity";
import { captureBrowserSavePreview } from "./browser-save-preview";
import { saveReadingExcerpt } from "./save-reading-excerpt";
import { PlayerLayoutBox, PlayerLayoutComponents, usePlayerLayout } from "./PlayerLayout";
import type { LayoutStatePreview } from "./layout-component-appearance";
import { webLayoutVariableValues, type WebLayoutVariableValues } from "@world-studio/project-domain";
import { applyWebLayoutVariableActions, planWebLayoutInteraction, type WebLayoutComponent } from "@world-studio/project-domain";
import { canApplyPlayerCoreLayoutVariablesV1 } from "@world-studio/player-core";
import { webLayoutActions, webLayoutIsAdditional, webLayoutIsCollectionAction, WEB_ADDITIONAL_LAYOUT_LABELS, WEB_LAYOUT_COLLECTION_VIEWS, type WebAdditionalLayoutSurface, type WebLayoutAction, type WebLayoutCollectionAction } from "@world-studio/project-domain";
import { PlayerPanelRegion, usePlayerPanelLayout, type PlayerLayoutPanel } from "./PlayerPanelLayout";
import "./player-skin-template.css";
// Load after the legacy page templates so opted-in viewport layouts keep their geometry.
import "./player-panel-layout.css";
import "./player-additional-layout.css";
import "./player-reading-objects.css";
import "./reading-text-effects.css";
import "./reading-object-details.css";

export interface PlayerEditorPreviewOptions {readonly sceneRange?:SceneRangePreview; readonly appearanceFlow?:boolean; readonly appearanceSample?:AppearanceFlowSample; readonly initialSaveIntent?:"save"|"load"; readonly initialSavePosition?: {view: "manual" | "auto" | "quick" | "checkpoint" | "backup"; page: 0 | 1}; readonly saveLookSample?:WebSaveButtonSample; readonly nativeContentPreview?:NativeContentPreview; readonly initialCustomPage?:string; readonly initialCustomListItem?:import("@world-studio/project-domain").CustomItemOrigin; readonly characterPlayback?:CharacterPlaybackCommand; readonly readingLineContext?:import("@world-studio/project-domain").WebReadingMotionContext;readonly readingLineBase?:"native"|"base"; readonly readingLineDraft?:boolean; readonly ignoreReadingLineOverrides?:boolean;readonly useProjectTextReveal?:boolean; readonly readingTimingPreview?: ReadingTimingPreview; readonly stageEffectPreview?:StageEffectPreview; readonly backgroundTransitionPreview?: BackgroundTransitionPreview; readonly autoStart: boolean; readonly readingObject?: ReadingObjectPreview; readonly readingObjectPicking?: boolean; readonly initialPanel?: WebPlayerScreenId; readonly initialAdditionalView?: Exclude<WebAdditionalLayoutSurface, "additional">; readonly layoutComponentState?: LayoutStatePreview; readonly layoutMotionPaused?: boolean; readonly layoutVariableValues?: WebLayoutVariableValues; readonly layoutVariablePreviewToken?: string; readonly readingEventTrace?: boolean; readonly readingEventStory?: boolean; }

export interface PlayerShellProps {
  readonly project: CanonicalProject;
  readonly mediaAssets?: readonly PlayerMediaAssetSourceV1[];
  readonly onRetryMedia?: () => void;
  readonly hostActivity?: PlayerHostActivityV1;
  readonly platform?: GalSettingsPlatform;
  readonly saveStore?: WorldPlayerSaveStoreV3;
  readonly recoveryStore?: WorldPlayerRecoveryStoreV1;
  readonly previewCapture?: WorldPlayerPreviewCaptureV1;
  readonly now?: () => number;
  readonly playbackPolicy?: WorldPlayerPlaybackPolicyV1;
  readonly memoryPressureRequest?: { readonly serial: number; readonly level: "moderate" | "critical" };
  readonly onReleaseIdleResources?: () => void;
  readonly editorPreview?: PlayerEditorPreviewOptions;
}

type PlayerInputSource = "lifecycle" | GalAdvanceInputV1 | "system";
export type PlayerHostActivityV1 = "active" | "suspended";
export type PlayerMemoryPressureStatusV1 = "idle" | "protecting" | "released" | "protected" | "deferred" | "error";

export interface WorldPlayerPreviewCaptureRequestV1 {
  readonly projectId: string;
  readonly sceneId: string;
  /** Freeze this view synchronously, before any asynchronous host work. */
  readonly runtimeStateHash?: string;
  readonly maximumWidth: typeof WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_WIDTH;
  readonly maximumHeight: typeof WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_HEIGHT;
  readonly maximumBytes: typeof WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_BYTES;
  readonly mimeTypes: readonly ["image/webp", "image/png"];
}

export interface WorldPlayerPreviewCaptureResultV1 {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

export interface WorldPlayerPreviewCaptureV1 {
  readonly version: "1.0.0";
  readonly owner: "player-host-compositor";
  capture(request: WorldPlayerPreviewCaptureRequestV1): Promise<WorldPlayerPreviewCaptureResultV1 | null>;
}

function PlayerRichText({ text, locale }: { readonly text: string; readonly locale: string }) {
  return <>{parsePlayerRichTextV1(text).map((segment, index) => segment.kind === "text"
    ? <Fragment key={`text:${index}`}>{segment.text}</Fragment>
    : <ruby key={`ruby:${index}`} lang={locale}>{segment.base}<rp>（</rp><rt>{segment.annotation}</rt><rp>）</rp></ruby>)}</>;
}

export function PlayerSavePreview({ projectId, slot, store }: { readonly projectId: string; readonly slot: WorldPlayerSaveSummaryV3 | undefined; readonly store: WorldPlayerSaveStoreV3 }) {
  const [source, setSource] = useState<{ slot: WorldPlayerSaveSummaryV3; url: string } | null>(null);
  const [failed, setFailed] = useState<WorldPlayerSaveSummaryV3 | null>(null);

  useEffect(() => {
    setSource(null);
    setFailed(null);
    if (slot?.preview.status !== "available") {
      setSource(null);
      return;
    }
    let disposed = false;
    let objectUrl: string | null = null;
    void store.readPreview(projectId, slot.slotId).then((blob) => {
      if (disposed) return;
      if (blob === null || typeof URL.createObjectURL !== "function") { setFailed(slot); return; }
      objectUrl = URL.createObjectURL(blob);
      setSource({ slot, url: objectUrl });
    }).catch(() => {
      if (!disposed) { setSource(null); setFailed(slot); }
    });
    return () => {
      disposed = true;
      if (objectUrl !== null && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(objectUrl);
    };
  }, [projectId, slot, store]);

  const hasFailed = slot !== undefined && failed === slot;
  return source === null || source.slot !== slot || hasFailed
    ? <span className="player-save__preview" data-preview-status={hasFailed ? "error" : slot?.preview.status ?? "empty"} aria-label={hasFailed ? "截图读取失败" : slot?.preview.status === "available" ? "截图正在读取" : "没有存档截图"} />
    : <img className="player-save__preview" src={source.url} alt={`${slot?.sceneTitle ?? "存档"} 截图`} onError={() => { if (slot) setFailed(slot); }} />;
}

function playerLocalePreferenceKey(projectId: string): string {
  return `world-player.locale.${projectId}`;
}

function createLocalizedPlayerCore(project: CanonicalProject, historyPolicy: Parameters<typeof createPlayerCore>[1], persist = true) {
  const created = createPlayerCore(project, historyPolicy, { checkpointSaveMode: "deferred" });
  if (!persist) return created;
  const core = restorePlayerReplayArchive(restorePlayerCollection(created));
  try {
    const preferred = globalThis.localStorage?.getItem(playerLocalePreferenceKey(project.manifest.projectId));
    return preferred === null || preferred === undefined ? core : configurePlayerCoreLocaleV1(core, preferred);
  } catch {
    return core;
  }
}

function storePlayerLocalePreference(projectId: string, locale: string): void {
  try {
    globalThis.localStorage?.setItem(playerLocalePreferenceKey(projectId), locale);
  } catch {
    // Player preferences are fail-soft; the active session still switches language.
  }
}

const EMPTY_MEDIA_ASSETS: readonly PlayerMediaAssetSourceV1[] = [];
export function PlayerShell({ project, mediaAssets:initialMediaAssets = EMPTY_MEDIA_ASSETS, onRetryMedia, hostActivity = "active", platform = "web", saveStore, recoveryStore, previewCapture, now = Date.now, playbackPolicy = DEFAULT_WORLD_PLAYER_PLAYBACK_POLICY_V1, memoryPressureRequest, onReleaseIdleResources, editorPreview }: PlayerShellProps) {
  const characterPreviewStage=useRef<HTMLDivElement>(null);
  useCharacterPlaybackPreview(characterPreviewStage,editorPreview?.characterPlayback,editorPreview?.layoutVariablePreviewToken,project.manifest.projectId,hostActivity!=="active");
  const liveReadingTiming = useReadingTimingPreview(editorPreview?.readingTimingPreview, editorPreview?.layoutVariablePreviewToken, project.manifest.projectId);
  const projectAppearance = useMemo(() => readWebPlayerAppearance(project), [project]);
  const { style: flowStyle, picking: flowPicking } = useAppearanceFlowStyle(!!editorPreview?.appearanceFlow, editorPreview?.layoutVariablePreviewToken, project.manifest.projectId);
  const storedAppearance = flowStyle ? flowStyle.appearance : projectAppearance;
  const mediaAssets = useMemo(()=>flowStyle?.media.length
    ? [...initialMediaAssets.filter(asset=>!flowStyle.media.some(row=>row.assetId===asset.assetId)),...flowStyle.media] : initialMediaAssets,
  [initialMediaAssets,flowStyle?.media]);
  const styleProject = useMemo<CanonicalProject>(()=>flowStyle?.assets.length ? {...project,assets:{...project.assets,assets:[
    ...project.assets.assets.filter(asset=>!flowStyle.assets.some(row=>(row.assetId??row.id)===(asset.assetId??asset.id))),...flowStyle.assets,
  ]}} : project,[project,flowStyle?.assets]);
  const libraryOnly = editorPreview?.readingLineBase ?? storedAppearance?.skin?.libraryOnly;
  const appearance = libraryOnly === "native" && !liveReadingTiming ? null : storedAppearance;
  const baseSkin = libraryOnly && !liveReadingTiming ? undefined : appearance?.skin;
  const skin = useMemo(() => baseSkin && liveReadingTiming?.value ? { ...baseSkin, readingObjects: { ...baseSkin.readingObjects, text: liveReadingTiming.value.object } } : baseSkin, [baseSkin, liveReadingTiming?.value?.object]);
  const nativeScreens = skin?.screens ?? storedAppearance?.skin?.screens;
  const coverAllowed = appearance !== null && webPlayerCoverAssets(styleProject).some(asset => String(asset.assetId ?? asset.id) === appearance.coverAssetId);
  const cover = coverAllowed ? mediaAssets.find(asset => asset.assetId === appearance?.coverAssetId && ["image/png", "image/jpeg", "image/webp"].includes(asset.mimeType)) : undefined;
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const personal = usePlayerPreferences(project.manifest.projectId, !editorPreview, editorPreview?.appearanceSample?.preferences);
  const effectiveMuted = !!editorPreview || personal.preferences.muted;
  const baseSettings = useMemo(() => createGalSettingsApplicationV1(project.settings, platform), [platform, project.settings]);
  const settingsApplication = useMemo(() => applyPlayerPreferences(baseSettings, editorPreview ? { ...personal.preferences, muted: true, revealMode: "instant" } : personal.preferences), [baseSettings, personal.preferences, editorPreview]);
  const fullscreen = usePlayerFullscreen();
  useSkinButtonFeedback(fullscreen.element, !!skin?.images && Object.values(skin.images.buttons).some(Boolean));
  const [preferencesOpen, setPreferencesOpen] = useState(editorPreview?.initialPanel === 'preferences' || editorPreview?.initialPanel === 'credits');
  const [infoView, setInfoView] = useState<'preferences' | 'credits' | 'publication'>(editorPreview?.initialPanel === 'credits' ? 'credits' : 'preferences');
  const publicationOrigin = useRef<{ menu: boolean; projectId: string } | null>(null);
  const infoTrigger = useRef<HTMLElement | null>(null);
  const credits = useMemo(() => { try { return readWebCredits(project); } catch { return DEFAULT_WEB_CREDITS; } }, [project]);
  const preferencesPanel = useRef<HTMLDivElement | null>(null), preferencesTrigger = useRef<HTMLButtonElement | null>(null);
  const sceneRange=editorPreview?.sceneRange;
  const [initialScene] = useState(() => {
    const initial = createLocalizedPlayerCore(project, settingsApplication.history, !editorPreview);
    const collection = editorPreview?.appearanceSample?.collection;
    const seeded = collection ? mergePlayerCoreMetaProgressV1(initial, { ...collection, projectId: initial.projectId }) : initial;
    const started=editorPreview?.autoStart ? dispatchPlayerCoreIntentV1(seeded, project, { kind: "primary" }) : seeded;
    return sceneRange ? seekScenePreviewStart(started,sceneRange) : {state:started,blocked:false};
  });
  const [state, setState] = useState(initialScene.state);
  const [rangeCompleted,setRangeCompleted]=useState(false);
  const [conditionalEpoch,setConditionalEpoch]=useState(0);
  const [sceneRestore,setSceneRestore]=useState<{epoch:number;position:ScenePlaybackPosition}|undefined>();
  const restoredVoiceOwner=useRef<string|undefined>(undefined);
  const [readingEventTimeline,setReadingEventTimeline]=useState<{usage?:ReadingEventUsage}>({});
  const mainStoryEventUsage=useRef<ReadingEventUsage>({});
  const [performanceSignal,setPerformanceSignal]=useState<ReadingEventSignal|null>(null),performanceSerial=useRef(0);
  const collection = usePlayerCollection(state, setState, !editorPreview);
  const replayArchive = usePlayerReplayArchive(state, setState, !editorPreview);
  const liveState = useRef(state);
  liveState.current = state;
  const [layoutVariablePending, setLayoutVariablePending] = useState(false), [layoutVariableMessage, setLayoutVariableMessage] = useState("");
  const layoutVariableController = useRef<AbortController | null>(null);
  const [layoutPreviewValues, setLayoutPreviewValues] = useState<WebLayoutVariableValues>({});
  const [layoutPreviewResetRevision, setLayoutPreviewResetRevision] = useState(0);
  const [memoryPressureStatus, setMemoryPressureStatus] = useState<PlayerMemoryPressureStatusV1>("idle");
  const [handledMemorySerial, setHandledMemorySerial] = useState(0);
  const [memoryPressureMessage, setMemoryPressureMessage] = useState("");
  const [memoryPressureRetry, setMemoryPressureRetry] = useState(0);
  const memoryWritePending = useRef<WorldPlayerRecoveryWriteCoordinatorV1 | null>(null);
  const recoveryWritePending = useRef<{ coordinator: WorldPlayerRecoveryWriteCoordinatorV1; timer: ReturnType<typeof setTimeout>; controller: AbortController } | null>(null);
  const [recoveryWriteRevision, setRecoveryWriteRevision] = useState(0);
  const [mediaErrors, setMediaErrors] = useState<readonly string[]>([]);
  const [silentReading, setSilentReading] = useState(false);
  const [audioAttempts, setAudioAttempts] = useState<Readonly<Record<string, number>>>({});
  const [mediaGeneration, setMediaGeneration] = useState(0);
  const [imageAttempt, setImageAttempt] = useState(0);
  const imageGeneration = `${mediaGeneration}:${imageAttempt}`;
  const [imageReadiness, setImageReadiness] = useState<Record<string, string>>({});
  const reportImage = useCallback((key: string, status: string) => setImageReadiness(current => {
    if (current[key] === status || (status === "released" && !(key in current))) return current;
    const next = { ...current }; if (status === "released") delete next[key]; else next[key] = status; return next;
  }), []);
  const [selectedChoiceIndex, setSelectedChoiceIndex] = useState(0);
  const [lastInputSource, setLastInputSource] = useState<PlayerInputSource>("lifecycle");
  const [lastInputAccepted, setLastInputAccepted] = useState(true);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const restartVoice = useCallback(() => {
    setVoicePlaying(false);
    setAudioAttempts(current => ({ ...current, voice: (current.voice ?? 0) + 1 }));
  }, []);
  const [textReady, setTextReady] = useState(true);
  const [textRevealBypassed, setTextRevealBypassed] = useState(false);
  const [textRevealOffset, setTextRevealOffset] = useState(0);
  const textRevealClock = useRef({ startedAt: 0, offset: 0 });
  const compactReading = useCompactReadingLayout();
  const readingMobileDevice=useReadingMediaQuery("(max-width: 800px), (max-height: 480px)");
  const reducedReadingMotion = useReadingMediaQuery('(prefers-reduced-motion: reduce)');
  const [readingMenuOpen, setReadingMenuOpen] = useState(editorPreview?.initialPanel === 'menu');
  const [customTrail,setCustomTrail]=useState<readonly string[]>(()=>editorPreview?.initialCustomPage?[editorPreview.initialCustomPage]:[]);
  const customPageOpen=customTrail.length>0, customPageTrigger=useRef<HTMLButtonElement|null>(null);
  const closeCustomPages=useCallback(()=>setCustomTrail([]),[]);

  const [artworkView, setArtworkView] = useState(false);
  const readingMenu = useRef<HTMLDivElement | null>(null), readingMenuTrigger = useRef<HTMLButtonElement | null>(null);
  const readingMenuReturnTrigger = useRef<HTMLElement | null>(null), additionalContentReturnTrigger = useRef<HTMLElement | null>(null);
  const deferredMenuCompletion = useRef<{ stateHash: string | null; hostHash: string } | null>(null);
  const initialPace = () => {
    const fallback = playbackPolicy === DEFAULT_WORLD_PLAYER_PLAYBACK_POLICY_V1 ? 'standard' : 'policy';
    try { return readPlayerReadingPace(globalThis.localStorage, project.manifest.projectId, fallback); } catch { return fallback; }
  };
  const [readingPace, setReadingPace] = useState<PlayerReadingPace>(initialPace);
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [autoPlayback, setAutoPlayback] = useState<"off" | "waiting-reading" | "waiting-text" | "waiting-voice" | "waiting-video" | "waiting" | "advancing" | "suspended" | "stopped">("off");
  const [skipMode, setSkipMode] = useState<"skipRead" | "skipAll" | null>(null);
  const [skipActivation, setSkipActivation] = useState<WorldPlayerSkipActivationV1>(() => playbackPolicy.skip?.defaultActivation ?? DEFAULT_WORLD_PLAYER_PLAYBACK_POLICY_V1.skip.defaultActivation);
  const [skipSpeed, setSkipSpeed] = useState<WorldPlayerSkipSpeedV1>(() => playbackPolicy.skip?.defaultSpeed ?? DEFAULT_WORLD_PLAYER_PLAYBACK_POLICY_V1.skip.defaultSpeed);
  const [videoPolicyStopReason, setVideoPolicyStopReason] = useState<"none" | "unreadBoundary">("none");
  const [historyPanelOpen, setHistoryPanelOpen] = useState(editorPreview?.initialPanel === 'history');
  const historySelections = useMemo(() => historyPanelOpen ? historyChoiceSelections(state.historySession) : undefined, [historyPanelOpen, state.historySession]);
  const historyVoices = useMemo(() => historyPanelOpen ? historyVoiceReferences(state.historySession) : undefined, [historyPanelOpen, state.historySession]);
  const [additionalContentOpen, setAdditionalContentOpen] = useState(editorPreview?.initialPanel === 'additional');
  const [additionalContentView, setAdditionalContentView] = useState<"overview" | "gallery" | "replay" | "music" | "endings">(editorPreview?.initialPanel === "additional" && editorPreview.initialAdditionalView && webLayoutIsAdditional(editorPreview.initialAdditionalView) ? editorPreview.initialAdditionalView : "overview");
  const [highlightedEndingId, setHighlightedEndingId] = useState<string | null>(null);
  const highlightedEndingCard = useRef<HTMLLIElement>(null);
  const [selectedGalleryAssetId, setSelectedGalleryAssetId] = useState<string | null>(
    additionalContentView === "gallery" ? editorPreview?.appearanceSample?.galleryAssetId ?? null : null,
  );
  const [additionalContentMediaErrors, setAdditionalContentMediaErrors] = useState<readonly string[]>([]);
  const [savePanelOpen, setSavePanelOpen] = useState(editorPreview?.initialPanel === 'save');
  const backupPreparation = useRef<PlayerBackupPreparationControl>(null);
  const [backupCancellable, setBackupCancellable] = useState(false);
  const saveList = usePlayerSaveList(saveStore, project.manifest.projectId);
  const saveSlots = saveList.slots, refreshSaveSlots = saveList.refresh, saveListReady = saveList.phase === 'ready';
  const [savePage, setSavePage] = useState<number>(editorPreview?.initialSavePosition?.page ?? 0);
  const saveLookSample=editorPreview?.initialPanel==="save"?editorPreview.saveLookSample:undefined;
  const [saveView, setSaveView] = useState<"manual" | "auto" | "quick" | "checkpoint" | "backup">(saveLookSample?.kind ?? editorPreview?.initialSavePosition?.view ?? "manual");
  const [saveIntent, setSaveIntent] = useState<'save' | 'load'>(saveLookSample ? saveLookSample.action==='load'?'load':'save' : editorPreview?.initialSaveIntent ?? 'save');
  const [pendingRead, setPendingRead] = useState<{ slotId: string; expectedArtifactHash?: string; slot: WorldPlayerSaveSummaryV3 | undefined } | null>(null);
  const readIntentTrigger = useRef<HTMLButtonElement | null>(null);
  const [pendingOverwrite, setPendingOverwrite] = useState<WorldPlayerSaveSummaryV3 | null>(null);
  const foregroundSave = useRef<{ store: WorldPlayerSaveStoreV3; projectId: string; owner: ForegroundSessionRunner } | null>(null);
  const [saveOperation, setSaveOperation] = useState<"idle" | "busy" | "saved" | "loaded" | "error">("idle");
  const [saveMessage, setSaveMessage] = useState("请选择槽位");
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [backgroundSaveFailure, setBackgroundSaveFailure] = useState<{ kind: "auto" | "checkpoint"; message: string } | null>(null);
  const saveDialog = useRef<HTMLDialogElement | null>(null);
  const saveDialogTrigger = useRef<HTMLElement | null>(null);
  const publicationBackupReturn = useRef<{ projectId: string; menu: boolean; manager: boolean; panels: HTMLDetailsElement[] } | null>(null);
  const historyDialogTrigger = useRef<HTMLElement | null>(null);
  const titleSaveTrigger = useRef<HTMLButtonElement | null>(null);
  const titlePreferencesTrigger = useRef<HTMLButtonElement | null>(null);
  const titleAdditionalContentTrigger = useRef<HTMLButtonElement | null>(null);
  const saveToggle = useRef<HTMLButtonElement | null>(null);
  const [recoveryCandidate, setRecoveryCandidate] = useState<WorldPlayerRecoveryRecordV1 | null>(null);
  const [recoveryOperation, setRecoveryOperation] = useState<"scanning" | "idle" | "available" | "ready" | "loaded" | "error">("scanning");
  const [recoveryMessage, setRecoveryMessage] = useState("正在检查恢复记录…");
  const [recoveryErrorAction, setRecoveryErrorAction] = useState<"clear" | "retry" | "load" | null>(null);
  const [newStoryConfirmation, setNewStoryConfirmation] = useState(false);
  const [recoveryScanAttempt, setRecoveryScanAttempt] = useState(0);
  const recoveryGeneration = useRef(0);
  const choiceButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const choiceSpacePress=useRef<{element:HTMLButtonElement;optionId:string;key:string}|null>(null);
  const choiceFeedbackRoot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const trigger = customPageTrigger.current, shell = fullscreen.element.current;
    if (customPageOpen || !trigger || !shell) return;
    customPageTrigger.current = null;
    if (focusPlayerReturn(trigger)) return;
    const id = trigger.closest<HTMLElement>("[data-layout-component]")?.dataset.layoutComponent;
    const pageId = trigger.dataset.layoutPageTarget;
    if (id && pageId) {
      const buttons = Array.from(shell.querySelectorAll<HTMLButtonElement>("button[data-layout-page-target]"));
      if (buttons.some(button => button.dataset.layoutPageTarget === pageId
        && button.closest<HTMLElement>("[data-layout-component]")?.dataset.layoutComponent === id
        && focusPlayerReturn(button))) return;
    }
    const choices = Array.from(choiceFeedbackRoot.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    if (!choices.some(focusPlayerReturn) && !focusPlayerReturn(readIntentTrigger.current) && !focusPlayerReturn(readingMenuTrigger.current)) {
      focusPlayerReturn(shell);
    }
  }, [customPageOpen, fullscreen.element]);
  const additionalContentTrigger = useRef<HTMLButtonElement | null>(null);
  const additionalContentPanel = useRef<HTMLElement | null>(null);
  const additionalOverviewScroll = useRef(0);
  const additionalContentClose = useRef<HTMLButtonElement | null>(null);
  const replayExitButton = useRef<HTMLButtonElement | null>(null);
  const additionalContentWasOpen = useRef(false);
  const galleryOverviewTrigger = useRef<HTMLButtonElement | null>(null);
  const replayOverviewTrigger = useRef<HTMLButtonElement | null>(null);
  const musicOverviewTrigger = useRef<HTMLButtonElement | null>(null);
  const endingOverviewTrigger = useRef<HTMLButtonElement | null>(null);
  const additionalContentDetailBack = useRef<HTMLButtonElement | null>(null);
  const previousAdditionalContentView = useRef<"overview" | "gallery" | "replay" | "music" | "endings">("overview");
  const galleryPreviewTrigger = useRef<HTMLButtonElement | null>(null);
  const galleryPreviewClose = useRef<HTMLButtonElement | null>(null);
  const galleryPreviewWasOpen = useRef(false);
  const audioElements = useRef(new Map<string, HTMLAudioElement>());
  const audioSourceOwners = useRef(new Map<string, { url: string; key: number }>()), audioSourceSerial = useRef(0);
  const historyVoiceOwner = useRef<{ element: HTMLAudioElement | null; resume: boolean } | null>(null);
  const [historyVoicePlaying, setHistoryVoicePlaying] = useState(false);
  const [, refreshAudioTransport] = useState(0);
  const audioActivity = useRef({ hostActivity, skipActive: skipMode !== null });
  audioActivity.current = { hostActivity, skipActive: skipMode !== null };
  const audioFailed = useCallback((element: HTMLAudioElement, error?: unknown) => {
    if (!element.isConnected || audioElements.current.get(element.dataset.audioBus ?? '') !== element) return;
    element.dataset.playerPlayback = 'error';
    element.dataset.audioFailureCode = String(element.error?.code ?? (error instanceof DOMException && error.name === 'NotSupportedError' ? 4 : 0));
    if (element.dataset.audioBus === 'voice') { element.dataset.voiceFailed = 'true'; setVoicePlaying(false); notifyPlayerAutoVoiceFailure(element); }
    const id = element.dataset.assetId;
    if (id) setMediaErrors(current => current.includes(id) ? current : [...current, id]);
    refreshAudioTransport(revision => revision + 1);
  }, []);
  const requestAudio = useCallback((element: HTMLAudioElement, reason: "resuming" | "resuming-after-skip" = "resuming") => {
    const isCurrent = () => element.isConnected && audioElements.current.get(element.dataset.audioBus ?? "") === element
      && audioActivity.current.hostActivity === "active" && !audioActivity.current.skipActive && element.dataset.shouldPlay === 'true'
      && element.dataset.sceneVoicePendingSeek !== 'true'
      && !(element.dataset.sceneVoiceOwner && element.dataset.voiceCompleted === 'true')
      && !playerAudioHasFailure(element)
      && !(element.dataset.audioBus === 'voice' && historyVoiceOwner.current !== null);
    if (!isCurrent() || !preparePlayerAudioClip(element)) return;
    delete element.dataset.historyVoiceInterrupted;
    requestPlayerAudioPlayback(element, isCurrent, () => refreshAudioTransport(revision => revision + 1), reason, error => audioFailed(element, error));
  }, [audioFailed]);
  const beginHistoryVoice = useCallback(() => {
    if (historyVoiceOwner.current !== null) return;
    const element = audioElements.current.get('voice') ?? null;
    historyVoiceOwner.current = { element, resume: element !== null && !element.paused && !element.ended && !element.error && element.dataset.voiceCompleted !== 'true' && element.dataset.voiceFailed !== 'true' };
    if (element) { cancelPlayerAudioRequest(element); element.dataset.historyVoiceInterrupted = 'true'; element.dataset.playerPlayback = playerAudioHasFailure(element) ? 'error' : 'paused-by-policy'; element.pause(); }
    setVoicePlaying(false);
  }, []);
  const leaveHistoryVoice = useCallback(() => {
    const owner = historyVoiceOwner.current; historyVoiceOwner.current = null; setHistoryVoicePlaying(false);
    const element = owner?.element;
    if (!element || !element.isConnected || audioElements.current.get('voice') !== element) return;
    if (playerAudioHasFailure(element)) { delete element.dataset.historyVoiceInterrupted; element.dataset.playerPlayback = 'error'; refreshAudioTransport(value => value + 1); return; }
    if (element.ended || element.dataset.voiceCompleted === 'true') return;
    if (owner.resume && audioActivity.current.hostActivity === 'active' && settingsApplication.audio.resumeAfterInterruption) requestAudio(element);
    else { element.dataset.playerPlayback = 'paused-by-policy'; refreshAudioTransport(value => value + 1); }
  }, [requestAudio, settingsApplication.audio.resumeAfterInterruption]);
  const videoElement = useRef<HTMLVideoElement | null>(null);
  const [, refreshVideoTransport] = useState(0);
  const requestVideo = useCallback((element: HTMLVideoElement) => {
    const isCurrent = () => element.isConnected && videoElement.current === element
      && audioActivity.current.hostActivity === "active" && !audioActivity.current.skipActive
      && element.dataset.shouldPlay === "true" && !element.ended && !element.error;
    if (!isCurrent()) return;
    requestPlayerMediaPlayback(element, isCurrent, () => refreshVideoTransport(revision => revision + 1));
    refreshVideoTransport(revision => revision + 1);
  }, []);
  const pointerInput = useRef<"pointer" | "touch">("pointer");
  const previousHostActivity = useRef(hostActivity);
  const previousSkipActive = useRef(false);
  const skipModeCurrent = useRef<"skipRead" | "skipAll" | null>(null);
  const skipAwaitingDispatch = useRef(false);
  const replayPlaybackReturn = useRef<{
    autoEnabled: boolean;
    autoPlayback: typeof autoPlayback;
    skipMode: "skipRead" | "skipAll" | null;
    skipActivation: WorldPlayerSkipActivationV1;
    skipSpeed: WorldPlayerSkipSpeedV1;
  } | null>(null);
  const additionalContentPlaybackReturn = useRef<typeof replayPlaybackReturn.current>(null);
  const saveContext = useRef({ projectId: project.manifest.projectId, store: saveStore, previewCapture });
  const recoveryContext = useRef({ projectId: project.manifest.projectId, store: recoveryStore });
  const autoSavedSceneIdentities = useRef(new Set<string>());
  const consumedCheckpointCandidates = useRef(new WeakSet<object>());
  const lastRecoveryProgressKey = useRef<string | null>(null);
  saveContext.current = { projectId: project.manifest.projectId, store: saveStore, previewCapture };
  recoveryContext.current = { projectId: project.manifest.projectId, store: recoveryStore };
  const executableProjectHash = useMemo(() => semanticHash({ ...project, settings: createGalSettingsDocument() }), [project]);
  // The state initializer already built this exact project. Only replace it
  // after a real executable change, including during effect replay in dev.
  const initializedProjectHash = useRef(executableProjectHash);
  const sessionRunner=useMemo(()=>new ForegroundSessionRunner(),[executableProjectHash,saveStore,recoveryStore,previewCapture]);
  const sessionRead = useSessionRead(sessionRunner, hostActivity === 'active');
  const sessionReadTrigger = useRef<HTMLElement | null>(null);
  const recoverySessionRunner=useMemo(()=>new RecoverySessionRunner(),[executableProjectHash,recoveryStore]);
  useEffect(()=>{sessionRunner.resume();setSaveOperation("idle");setSaveMessage("请选择槽位");setBackgroundSaveFailure(null);setPendingRead(null);return()=>sessionRunner.cancelPending();},[sessionRunner]);
  useEffect(()=>()=>recoverySessionRunner.releaseIdle(),[recoverySessionRunner]);
  useEffect(()=>{if(hostActivity!=="active"){sessionRunner.releaseIdle();recoverySessionRunner.releaseIdle();}},[hostActivity,sessionRunner,recoverySessionRunner]);
  useEffect(()=>{if(memoryPressureRequest!==undefined){sessionRunner.releaseIdle();recoverySessionRunner.releaseIdle();}},[memoryPressureRequest,sessionRunner,recoverySessionRunner]);
  const snapshot = useMemo(() => createPlayerCoreSnapshotV1(state), [state]);
  const layoutVariableValues = webLayoutVariableValues(project.variables.variables, { ...webLayoutVariableValues(project.variables.variables, state.runtimeState?.variables), ...(editorPreview?.readingEventStory?{}:editorPreview?.layoutVariableValues), ...(editorPreview && !editorPreview.readingEventStory ? layoutPreviewValues : {}) });
  const layoutVariableKey = JSON.stringify(layoutVariableValues);
  useEffect(() => {
    const token = editorPreview?.layoutVariablePreviewToken;
    if (!token) return;
    let revision = 0;
    const receive = (event: MessageEvent) => {
      const message = event.data;
      if (event.source !== window.parent || message?.kind !== "world-layout-set-test-values" || message.token !== token || message.projectId !== project.manifest.projectId || !Number.isSafeInteger(message.revision) || message.revision <= revision || !message.values || typeof message.values !== "object" || Array.isArray(message.values)) return;
      const defaults = webLayoutVariableValues(project.variables.variables), values = webLayoutVariableValues(project.variables.variables, message.values);
      if (Object.keys(values).length !== Object.keys(defaults).length || Object.keys(message.values).length !== Object.keys(values).length) return;
      revision = message.revision; setLayoutPreviewValues(values); setLayoutVariableMessage(""); setLayoutPreviewResetRevision(current => current + 1);
    };
    window.addEventListener("message", receive);
    if (window.parent !== window) window.parent.postMessage({ kind: "world-layout-preview-ready", token, projectId: project.manifest.projectId }, "*");
    return () => window.removeEventListener("message", receive);
  }, [editorPreview?.layoutVariablePreviewToken, project.manifest.projectId, project.variables.variables]);
  useEffect(() => {
    if (editorPreview?.layoutVariablePreviewToken && window.parent !== window) window.parent.postMessage({ kind: "world-layout-variable-values", token: editorPreview.layoutVariablePreviewToken, projectId: project.manifest.projectId, values: JSON.parse(layoutVariableKey) }, "*");
  }, [editorPreview?.layoutVariablePreviewToken, project.manifest.projectId, layoutVariableKey]);
  const recoveryBuildCompatible = recoveryCandidate === null || recoveryCandidate.buildId === state.artifacts?.manifest.buildId || state.compatibleSaveBuildIds.includes(recoveryCandidate.buildId);
  const buildStopInstructionIds = state.artifacts?.playerPlaybackPolicy.stopInstructionIds ?? [];
  const saveCoordinator = useMemo(() => saveStore === undefined ? undefined : new WorldPlayerSaveWriteCoordinatorV1(saveStore), [saveStore]);
  const recoveryCoordinator = useMemo(() => recoveryStore === undefined ? undefined : new WorldPlayerRecoveryWriteCoordinatorV1(recoveryStore), [recoveryStore]);
  const content = snapshot.presentation;
  const currentEndingId = content.kind === "ending" && !snapshot.sceneReplay.active ? content.endingId : null;
  const currentEndingRecorded = currentEndingId !== null && snapshot.additionalContent.endingItems.some(row => row.endingId === currentEndingId && row.unlocked);
  const choiceSkin = skin ?? (content.kind === "choice" && storedAppearance?.skin?.readingObjects ? storedAppearance.skin : undefined);
  const lineSceneId=state.runtimeState?.cursor.sceneId,lineTextId=content.kind==="dialogue" || content.kind==="narration"?content.textId:undefined,lineSpeakerId=content.kind==="dialogue"?content.speakerId:null;
  const rangeBlocked=!!sceneRange&&(initialScene.blocked||lineSceneId!==sceneRange.sceneId||content.kind==='choice'||content.kind==='ending'||content.kind==='error'||content.kind==='barrier');
  const rangeFrozen=rangeCompleted||rangeBlocked;
  audioActivity.current.skipActive=skipMode!==null||rangeFrozen;
  const restorePosition=sceneRange?.position??(sceneRestore?.epoch===conditionalEpoch?sceneRestore.position:undefined);
  const currentScenePosition=restorePosition?.sceneId===lineSceneId?restorePosition:undefined;
  useEffect(()=>{
    if(sceneRestore&&(sceneRestore.epoch!==conditionalEpoch||sceneRestore.position.sceneId!==lineSceneId))setSceneRestore(undefined);
  },[sceneRestore,conditionalEpoch,lineSceneId]);
  const readingPresentationCursor = useMemo(() => { const history = state.historySession; let cursor = history?.cursor ?? 0; while (cursor > 0 && history?.entries[cursor - 1]?.input?.kind === "variablesChanged") cursor--; return cursor; }, [state.historySession]);
  const baseReadingSkin=useMemo(()=>{const raw=storedAppearance?.skin;if(content.kind==="choice" && choiceSkin)return choiceSkin;if(editorPreview?.readingLineDraft && raw)return skin ?? {...defaultWebPlayerSkin(),...(raw.readingObjects?{readingObjects:raw.readingObjects}:{}),...(raw.readingDevices?{readingDevices:raw.readingDevices}:{})};if(editorPreview?.ignoreReadingLineOverrides || !lineSceneId || !lineTextId)return skin??(raw?.readingDevices?{...defaultWebPlayerSkin(),readingDevices:raw.readingDevices}:undefined);const scope={sceneId:lineSceneId,textId:lineTextId},local=webReadingLinePerformance(raw,scope),speaker=webReadingSpeakerPerformance(raw,lineSpeakerId);if(!skin && !local && !speaker && !raw?.readingDevices)return undefined;const base=skin ?? {...defaultWebPlayerSkin(),...(raw?.readingDevices?{readingDevices:raw.readingDevices}:{}),...(raw?.readingLinePerformances?{readingLinePerformances:raw.readingLinePerformances}:{}),...(raw?.readingSpeakerPerformances?{readingSpeakerPerformances:raw.readingSpeakerPerformances}:{})},resolved=resolveWebReadingPerformanceSkin(base,scope,lineSpeakerId);if(!resolved.readingLinePerformances?.length && !resolved.readingSpeakerPerformances?.length)return resolved;const objects={...resolved.readingObjects};for(const target of ["dialogue","name","indicator"] as const)objects[target]={...objects[target],motion:resolveWebReadingEnsembleMotion(resolved,target)};return {...resolved,readingObjects:objects};},[skin,choiceSkin,content.kind,storedAppearance?.skin,lineSceneId,lineTextId,lineSpeakerId,editorPreview?.ignoreReadingLineOverrides,editorPreview?.readingLineDraft]);
  const performanceEntryKey=`${project.manifest.projectId}:${conditionalEpoch}:${lineSceneId}:${lineTextId}:${readingPresentationCursor}`;
  const customPages=skin?.layout?.pages??[],activeCustomPage=customPages.find(p=>p.id===customTrail.at(-1)&&p.layout.enabled);
  const emitPerformanceEvent=(source:WebReadingEventSource,detail?:string)=>{
    const trace=editorPreview?.readingEventTrace&&eventView
      ? {origin:eventView.label,originKey:eventView.key,...(detail?{detail}:{})}
      : undefined;
    setPerformanceSignal({source,entryKey:performanceEntryKey,sequence:++performanceSerial.current,...(trace?{trace}:{})});
  };
  const performanceEntryLatest=useRef(performanceEntryKey);performanceEntryLatest.current=performanceEntryKey;
  useEffect(()=>{
    const token=editorPreview?.layoutVariablePreviewToken;if(!token)return;
    let revision=0;
    const receive=(event:MessageEvent)=>{
      const m=event.data;
      if(editorPreview?.readingEventStory||event.source!==window.parent||m?.kind!=='world-reading-event-test'||m.token!==token||m.projectId!==project.manifest.projectId||!Number.isSafeInteger(m.revision)||m.revision<=revision||!isWebReadingEventSource(m.source)||!m.values||typeof m.values!=='object'||Array.isArray(m.values))return;
      const values=webLayoutVariableValues(project.variables.variables,m.values),defaults=webLayoutVariableValues(project.variables.variables);
      if(Object.keys(values).length!==Object.keys(defaults).length||Object.keys(m.values).length!==Object.keys(values).length||Object.entries(values).some(([id,v])=>v!==m.values[id]))return;
      revision=m.revision;
      const before=m.before&&typeof m.before==='object'&&!Array.isArray(m.before)?webLayoutVariableValues(project.variables.variables,m.before):undefined;
      setLayoutPreviewValues(values);
      const origin=typeof m.origin==='string'?m.origin.slice(0,160):'来源试算';
      const detail=typeof m.destination==='string'?m.destination.slice(0,160):'停留原处';
      setPerformanceSignal({source:m.source,entryKey:performanceEntryLatest.current,sequence:++performanceSerial.current,
        ...(before?{before}:{}),trace:{origin,detail,simulated:true}});
    };
    window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
  },[editorPreview?.layoutVariablePreviewToken,editorPreview?.readingEventStory,project.manifest.projectId,project.variables.variables]);
  const readingEvents=useReadingEvents(project.manifest.projectId,(editorPreview?.readingLineDraft||editorPreview?.ignoreReadingLineOverrides)?[]:storedAppearance?.skin?.readingEvents??[],{entryKey:performanceEntryKey,sceneId:lineSceneId??'',textId:lineTextId??'',speakerId:lineSpeakerId,reading:content.kind==='dialogue'||content.kind==='narration'},layoutVariableValues,performanceSignal,readingEventTimeline,!!editorPreview?.readingEventTrace);
  const readingEventUsage=readingEvents.state.usage;
  const savedEventUsage=Object.keys(readingEventUsage).length?readingEventUsage:undefined;
  const recoveryProgressKey=JSON.stringify([snapshot.runtimeStateHash,savedEventUsage]);
  const mediaSignature = useMemo(() => mediaAssets.map((asset) => `${asset.assetId}\0${asset.mimeType}\0${asset.url}`).join("\x01"), [mediaAssets]);
  const presentedTextId = content.kind === "dialogue" || content.kind === "narration" ? content.textId : null;
  const localizedMedia = useMemo(
    () => resolvePlayerLocalizedMediaV1(snapshot.localization.selectedLocale, snapshot.localization.sourceLocale, presentedTextId, project.assets.assets, mediaAssets),
    [mediaAssets, mediaSignature, presentedTextId, project.assets.assets, snapshot.localization.selectedLocale, snapshot.localization.sourceLocale]
  );
  const conditionalRules=(editorPreview?.readingLineDraft||editorPreview?.ignoreReadingLineOverrides)?[]:storedAppearance?.skin?.readingEvents??[];
  const conditionalRunning=hostActivity==='active'&&!rangeFrozen&&!artworkView&&!preferencesOpen&&!readingMenuOpen&&!historyPanelOpen&&!savePanelOpen&&!additionalContentOpen&&!customPageOpen&&!editorPreview?.layoutMotionPaused;
  const conditionalClocks=useConditionalStageClock(conditionalRules,readingEvents.state,conditionalRunning);
  const conditionalStage=conditionalStagePresentation(snapshot.effects.active,state.runtimeState,conditionalRules,readingEvents.state,conditionalClocks,localizedMedia.stageSources);
  const readingEventResult=useMemo(()=>{if(!readingEvents.reports.some(r=>r.active))return {skin:baseReadingSkin,appliedIds:[],conflicts:[]};const resolved=resolveReadingEvents(baseReadingSkin??defaultWebPlayerSkin(),storedAppearance?.skin?.readingEvents??[],conditionalStage.readingState);return {...resolved,skin:resolved.appliedIds.length?resolved.skin:baseReadingSkin};},[baseReadingSkin,storedAppearance?.skin,readingEvents.state,JSON.stringify(conditionalStage.readingState)]);
  const readingViewportRule = useReadingViewportRule(skin?.readingViewportRules);
  const readingSkin = useMemo(() => readingEventResult.skin
    ? resolveWebReadingViewportSkin(resolveWebReadingDeviceSkin(readingEventResult.skin, readingMobileDevice ? "mobile" : "desktop"), readingViewportRule)
    : undefined, [readingEventResult.skin, readingMobileDevice, readingViewportRule]);
  const readingToolbar = storedAppearance?.skin?.readingToolbar;
  const buttonLooks=storedAppearance?.skin?.buttonLooks;
  const titleStartRef=useRef<HTMLButtonElement>(null);
  const actionPreview=editorPreview?.layoutComponentState;
  const titleDemo=actionPreview?.componentId===webButtonLookPreviewId("titleStart")?actionPreview:undefined;
  const actionLookReduced=settingsApplication.accessibility.reduceMotion || settingsApplication.accessibility.reduceFlashing || reducedReadingMotion || !!editorPreview?.layoutMotionPaused;
  useLayoutComponentMotion(titleStartRef,buttonLooks?.titleStart?.feedback,!actionLookReduced && hostActivity==="active" && content.kind==="title" && !preferencesOpen && !savePanelOpen,titleDemo?.state??"normal",false,false,titleDemo?.motionPreview);
  const actionLookCss=useMemo(()=>buttonLooks?playerButtonLookStyles(buttonLooks,mediaAssets):"",[buttonLooks,mediaAssets]);
  const toolbarViewportRule = useReadingViewportRule(readingToolbar?.rules);
  const effectiveToolbarRule = useMemo(() => toolbarViewportRule
    ? { ...toolbarViewportRule, patch: { ...readingViewportRule?.patch, ...toolbarViewportRule.patch } }
    : readingViewportRule, [toolbarViewportRule, readingViewportRule]);
  const toolbarButtonOptions = {
    buttons: readingToolbar?.buttons,
    media: mediaAssets,
    preview: editorPreview?.layoutComponentState,
    reducedMotion: settingsApplication.accessibility.reduceMotion || settingsApplication.accessibility.reduceFlashing || reducedReadingMotion || !!editorPreview?.layoutMotionPaused,
  };
  const readingToolbarPatch = ["dialogue", "narration", "choice"].includes(content.kind) ? effectiveToolbarRule?.patch : undefined;
  const readingToolbarFlow = readingToolbarPatch?.["toolbar.flow"] as WebReadingToolbarFlow | undefined;
  const readingToolbarGap = readingToolbarPatch?.["toolbar.gap"] as number | undefined;
  const readingToolbarJustify = readingToolbarPatch?.["toolbar.justify"] as "start" | "center" | "end" | undefined;
  const conditionalStatus=conditionalRules.filter(r=>r.stage).map(r=>({id:r.id,name:r.name,active:!!readingEvents.state.rows[r.id]?.active,paused:!conditionalRunning,elapsed:Math.min(120000,Math.floor(conditionalClocks[r.id]?.elapsed??0)),applied:conditionalStage.due[r.id]??0,total:r.stage!.cues.length,reading:r.stage!.takeReading?(readingEventResult.appliedIds.some(id=>id===r.id)?'active':'waiting'):'off',error:(conditionalStage.conflicts.find(c=>c.id===r.id)?.message??readingEventResult.conflicts.find(c=>c.id===r.id)?.message??'').slice(0,300)}));
  useEffect(()=>{if(editorPreview?.layoutVariablePreviewToken&&window.parent!==window)window.parent.postMessage({kind:'world-conditional-performance-status',token:editorPreview.layoutVariablePreviewToken,projectId:project.manifest.projectId,rows:conditionalStatus},'*');},[editorPreview?.layoutVariablePreviewToken,project.manifest.projectId,JSON.stringify(conditionalStatus)]);
  const eventView:ReadingEventView|null=editorPreview?.readingEventTrace ? (() => {
    const scene=project.scenes.find(item=>item.id===lineSceneId)?.title??'';
    const location=(text:string)=>[scene,text.slice(0,110)].filter(Boolean).join(' · ');
    const panel=savePanelOpen?(saveIntent==='save'?'保存进度':'读取进度')
      :preferencesOpen?(infoView==='credits'?'制作名单':'设置')
      :additionalContentOpen?'附加内容':historyPanelOpen?'阅读记录':readingMenuOpen?'阅读菜单':artworkView?'欣赏画面':'';
    if(panel)return {kind:'overlay',key:`panel:${panel}`,label:panel};
    if(activeCustomPage)return {kind:'overlay',key:`page:${activeCustomPage.id}`,label:activeCustomPage.name};
    if(content.kind==='dialogue'||content.kind==='narration')return {kind:'line',key:performanceEntryKey,label:location(content.text)};
    if(content.kind==='choice')return {kind:'choice',key:performanceEntryKey,label:`分支 · ${location(content.prompt)}`,choices:content.options};
    if(content.kind==='ending')return {kind:'ending',key:performanceEntryKey,label:editorPreview.readingEventStory?`结局 · ${content.name}`:'试演片段结束'};
    return {kind:'transit',key:performanceEntryKey,label:scene||'当前剧情'};
  })():null;
  const lastChoiceInput=useMemo(()=>{
    const history=state.historySession;
    if(!editorPreview?.readingEventTrace||!history)return undefined;
    for(let index=history.cursor-1;index>=0;index--){
      const input=history.entries[index]?.input;
      if(input?.kind==='choiceSelected')return input.optionId;
      if(index<history.cursor-12)break;
    }
    return undefined;
  },[editorPreview?.readingEventTrace,state.historySession]);
  useReadingEventExecution({token:editorPreview?.readingEventTrace?editorPreview.layoutVariablePreviewToken:undefined,
    projectId:project.manifest.projectId,rules:conditionalRules,state:readingEvents.state,
    attempts:readingEvents.attempts,reports:readingEvents.reports,signal:performanceSignal,view:eventView,choiceOption:lastChoiceInput,stage:conditionalStage});

  const layoutSurface = content.kind === "title" ? "title" : "reading";
  const readingLayoutEligible = content.kind === "dialogue" || content.kind === "narration";
  const toolbarGeometry = readingLayoutEligible && hasWebReadingViewportLayout(toolbarViewportRule);
  const readingPage = useMemo(() => resolveWebReadingViewportLayout(
    readingSkin ?? (toolbarGeometry ? defaultWebPlayerSkin() : undefined),
    readingLayoutEligible ? effectiveToolbarRule : readingViewportRule,
  ), [readingSkin, toolbarGeometry, readingLayoutEligible, effectiveToolbarRule, readingViewportRule]);
  const readingViewportLayout = readingLayoutEligible && !!readingSkin && hasWebReadingViewportLayout(readingViewportRule);
  const layoutPage = content.kind === "title" ? skin?.layout?.title : readingLayoutEligible || content.kind === "choice" ? readingPage : undefined;
  const { layout: resolvedLayout, probe: layoutProbe } = usePlayerLayout(layoutPage, layoutSurface);
  const standaloneToolbarGeometry = toolbarGeometry && !readingViewportLayout && !readingSkin?.layout?.reading.enabled;
  const componentLayout = content.kind === "choice" || standaloneToolbarGeometry ? null : resolvedLayout;
  const toolbarBox = layoutSurface === "reading" && content.kind !== "choice" ? resolvedLayout?.secondary : undefined;
  // Choice keeps its native layout. Story page links remain available above the options.
  const choicePageRows = content.kind === "choice" ? resolvedLayout?.components
    .filter(row => row.component.kind === "button" && row.component.navigation?.kind === "page")
    .map(row => ({ ...row, inline: true })) : undefined;
  const menuLayout = usePlayerPanelLayout(skin?.layout?.menu, "menu", readingMenuOpen);
  const saveLayout = usePlayerPanelLayout(skin?.layout?.save, "save", savePanelOpen);
  const historyLayout = usePlayerPanelLayout(skin?.layout?.history, "history", historyPanelOpen);
  const preferencesLayout = usePlayerPanelLayout(skin?.layout?.preferences, "preferences", preferencesOpen && infoView === "preferences");
  const creditsLayout = usePlayerPanelLayout(skin?.layout?.credits, "credits", preferencesOpen && infoView === "credits");
  const endingLayout = usePlayerPanelLayout(skin?.layout?.ending, "ending", content.kind === "ending");
  const additionalSurface: WebAdditionalLayoutSurface = additionalContentView === "overview" ? "additional" : additionalContentView;
  const additionalReturnLabel = content.kind === 'title' ? '返回标题' : content.kind === 'ending' ? '返回结局' : '返回剧情';
  const overviewLayout = usePlayerPanelLayout(skin?.layout?.additional, "additional", additionalContentOpen && additionalSurface === "additional");
  const galleryLayout = usePlayerPanelLayout(skin?.layout?.gallery, "gallery", additionalContentOpen && additionalSurface === "gallery");
  const musicLayout = usePlayerPanelLayout(skin?.layout?.music, "music", additionalContentOpen && additionalSurface === "music");
  const replayLayout = usePlayerPanelLayout(skin?.layout?.replay, "replay", additionalContentOpen && additionalSurface === "replay");
  const endingsLayout = usePlayerPanelLayout(skin?.layout?.endings, "endings", additionalContentOpen && additionalSurface === "endings");
  const panelLayouts = { menu: menuLayout, save: saveLayout, history: historyLayout, preferences: preferencesLayout, credits: creditsLayout, ending: endingLayout, additional: overviewLayout, gallery: galleryLayout, music: musicLayout, replay: replayLayout, endings: endingsLayout };
  const additionalLayout = panelLayouts[additionalSurface];
  const saveBoundaryAllowed = !layoutVariablePending && worldPlayerAutoSaveAllowedV1(snapshot.status, snapshot.presentation.kind);
  const storyAdvance = useStoryAdvance(state, setState, sessionRunner, !sessionRead.pending && !layoutVariablePending && !editorPreview && hostActivity === 'active' && !artworkView && !preferencesOpen && !readingMenuOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen && !autoEnabled && skipMode === null && memoryPressureStatus !== 'protecting' && (memoryPressureRequest === undefined || memoryPressureRequest.serial === handledMemorySerial));
  const quickSlot = saveSlots.find((slot) => slot.slotId === "quick-1");
  const latestSlot = saveSlots.slice().sort((a, b) => b.savedAtEpochMilliseconds - a.savedAtEpochMilliseconds || a.slotId.localeCompare(b.slotId))[0];
  const latestSlotCompatible = latestSlot !== undefined && (latestSlot.buildId === state.artifacts?.manifest.buildId || state.compatibleSaveBuildIds.includes(latestSlot.buildId));
  const additionalContentSources = useMemo(
    () => new Map(localizedMedia.stageSources.map((source) => [source.assetId, source])),
    [localizedMedia.stageSources]
  );
  const sceneVoicePosition = state.runtimeState?.cursor.instructionIndex ?? -1;
  const scopedVoiceAllowed = content.kind === 'dialogue' || content.kind === 'narration' || content.kind === 'wait' || content.kind === 'effect';
  const compiledScenes = state.artifacts?.story.scenes;
  const currentCameraScene = useMemo(() => compiledScenes?.find(scene => scene.sceneId === lineSceneId), [compiledScenes,lineSceneId]);
  const cameraVisit = currentCameraScene && content.kind !== 'title' && content.kind !== 'ending' && content.kind !== 'error'
    ? `${state.artifacts?.manifest.buildId}:${conditionalEpoch}:${lineSceneId}` : undefined;
  const sourceCameraId = conditionalStage.effects.find(effect => effect.channel === 'camera')?.effectId;
  const sceneCamera = useSceneCameraClock(currentCameraScene,cameraVisit,conditionalRunning&&skipMode===null,sourceCameraId,currentScenePosition?.camera);
  const portraitFaces = useMemo(() => new Map(project.assets.assets.flatMap(asset => {
    const portrait = layeredPortraitOf(asset), performance = portrait?.performance;
    return performance && portrait ? [[String(asset.assetId ?? asset.id), portrait] as const] : [];
  })), [project.assets]);
  const externalPortraits = useMemo(() => new Map(project.assets.assets.flatMap(asset => {
    const model = externalPortraitOf(asset);
    return model ? [[String(asset.assetId ?? asset.id), model] as const] : [];
  })), [project.assets]);
  const faceMedia = useMemo(() => new Map(mediaAssets.map(asset => [asset.assetId, asset])), [mediaAssets, mediaSignature]);
  const mouthCues = useMemo(() => portraitMouthCues(project), [project.characters]);
  const lineMouthCues = useMemo(() => new Map(mouthCues.filter(row => row.sceneId === lineSceneId && row.textId === lineTextId)
    .map(row => [row.portraitAssetId, row.marks])), [mouthCues, lineSceneId, lineTextId]);
  const configuredPortraitDefaults = useMemo(() => layeredPortraitDefaults(layeredPortraitBindings(project), lineSceneId ?? undefined),
    [project.assets, project.characters, project.scenes, lineSceneId]);
  const portraitDefaults = useMemo(() => {
    if (!configuredPortraitDefaults.size) return configuredPortraitDefaults;
    const rawSources = new Map(mediaAssets.map(asset => [asset.assetId, asset]));
    const localized = new Map(localizedMedia.stageSources.map(asset => [asset.assetId, asset]));
    return new Map([...configuredPortraitDefaults].filter(([body]) => {
      const source = localized.get(body);
      return !source || source === rawSources.get(body);
    }));
  }, [configuredPortraitDefaults, localizedMedia.stageSources, mediaAssets]);
  const stage = useMemo(() => {
    const active = conditionalStage.effects.filter(({channel,payload}) =>
      (!sceneCamera.camera || channel !== 'camera') && (typeof payload.voiceScene !== 'string'
      || (scopedVoiceAllowed && payload.voiceScene === lineSceneId && typeof payload.voiceStart === 'number'
        && typeof payload.voiceEnd === 'number' && sceneVoicePosition >= payload.voiceStart && sceneVoicePosition <= payload.voiceEnd)));
    if (sceneCamera.camera) active.push(sceneCamera.camera);
    return derivePlayerStagePresentationV1({...snapshot,effects:{...snapshot.effects,active}}, localizedMedia.stageSources, settingsApplication.stage, settingsApplication.ui, portraitDefaults);
  }, [localizedMedia.stageSources, settingsApplication.stage, settingsApplication.ui, portraitDefaults, snapshot,JSON.stringify(conditionalStage.effects),scopedVoiceAllowed,lineSceneId,sceneVoicePosition,sceneCamera.camera]);
  const stageImageStates = [
    ...(stage.background && (stage.background.atlas || stage.background.canvasSampling) ? [imageReadiness[`${imageGeneration}:background:${stage.background.assetId}`]] : []),
    ...stage.characters.filter(image => image.atlas || image.canvasSampling || portraitFaces.has(image.visualAssetId ?? image.assetId))
      .map(image => imageReadiness[`${imageGeneration}:${image.slot}:${image.assetId}`])
  ];
  const stageImagesPending = stageImageStates.some(status => status !== "ready");
  const stageImageError = stageImageStates.some(status => status === "error" || status === "timeout" || status === "budget");
  const localizedVoice = localizedMedia.voice === null ? [] : [{
    ...localizedMedia.voice,
    bus: "voice",
    loop: false,
    volume: 1,
    status: "playing" as const
  }];
  const sceneVoice = stage.audio.find(track => track.sceneVoice);
  const scopedVoice = sceneVoice?.sceneVoice;
  const voiceSpansNextLine = !!scopedVoice && sceneVoicePosition < scopedVoice.end;
  const sceneVoiceOwner = !silentReading && sceneVoice && scopedVoice ? `${mediaGeneration}:${audioAttempts.voice ?? 0}:${scopedVoice.effectId}:${sceneVoice.assetId}` : undefined;
  const voiceSeedKey=`${lineSceneId}:${conditionalEpoch}`;
  const savedVoice=sceneRange&&lineTextId!==sceneRange.startTextId?undefined:currentScenePosition?.voice;
  const voiceSeed=sceneVoice&&scopedVoice&&savedVoice?.assetId===sceneVoice.assetId&&(!savedVoice.effectId||savedVoice.effectId===scopedVoice.effectId)?savedVoice:undefined;
  const primeSceneVoice=(element:HTMLAudioElement)=>{
    const owner=element.dataset.sceneVoiceOwner;
    if(!owner||!voiceSeed||owner!==sceneVoiceOwner||restoredVoiceOwner.current===voiceSeedKey||element.readyState<1)return;
    restoredVoiceOwner.current=voiceSeedKey;
    const target=Math.min(Number.isFinite(element.duration)?element.duration:Infinity,voiceSeed.elapsed/1000);
    if(voiceSeed.ended||target>=element.duration){
      element.dataset.voiceCompleted='true';
      element.dataset.playerPlayback='ended';
    }
    try { element.currentTime=target; }
    catch { delete element.dataset.sceneVoiceSkipBefore; }
    if(!element.seeking||element.dataset.voiceCompleted==='true')delete element.dataset.sceneVoicePendingSeek;
  };
  const marks = useSceneVoiceClock(sceneVoiceOwner,scopedVoice?.markers,audioElements,hostActivity === 'active' && skipMode === null&&!rangeFrozen);
  const captureScenePlayback=useCallback((captured:PlayerCoreState):ScenePlaybackPosition|undefined=>{
    const sceneId=captured.runtimeState?.cursor.sceneId;
    if(!sceneId||captured!==liveState.current||sceneId!==lineSceneId)return undefined;
    const camera=sceneCamera.capture(cameraVisit);
    const element=audioElements.current.get('voice');
    const voice:SceneVoicePosition|undefined=element&&sceneVoice&&scopedVoice&&sceneVoiceOwner&&element.dataset.sceneVoiceOwner===sceneVoiceOwner
      && !element.error&&element.readyState>=1&&Number.isFinite(element.currentTime)
      ?{assetId:sceneVoice.assetId,effectId:scopedVoice.effectId,elapsed:Math.min(86_400_000,Math.max(0,Math.round(element.currentTime*1000))),ended:element.ended||element.dataset.voiceCompleted==='true'}:undefined;
    return camera||voice?{sceneId,...(camera?{camera}:{}),...(voice?{voice}:{})}:undefined;
  },[lineSceneId,sceneCamera.capture,cameraVisit,sceneVoice?.assetId,scopedVoice?.effectId,sceneVoiceOwner]);
  const recentMark = marks.at(-1)?.marker;
  const markedSounds: PlayerStageAudioV1[] = marks.flatMap(({index,marker}) => {
    if (!marker.sound || !sceneVoiceOwner) return [];
    const source = additionalContentSources.get(marker.sound);
    if (!source?.mimeType.startsWith('audio/')) return [];
    return [{ ...source, bus: `scene-voice-mark:${sceneVoiceOwner}:${index}`, loop: false, volume: 1, status: 'playing' }];
  });
  const audibleTracks: PlayerStageAudioV1[] = [
    ...stage.audio.filter(track => track.bus !== 'voice' || (!sceneVoice && !localizedMedia.voiceMapped)),
    ...(sceneVoice ? [sceneVoice] : localizedVoice),
    ...markedSounds
  ];
  const appliedAudio = (silentReading ? [] : audibleTracks).map((track) => ({
    ...track,
    appliedVolume: galAudioGainV1(
      settingsApplication,
      (["bgm", "voice", "sfx", "ambient", "ui"].includes(track.bus) ? track.bus : "sfx") as GalAudioBusV1,
      track.volume,
      voicePlaying || historyVoicePlaying
    )
  }));
  const faceVoice = appliedAudio.find(track => track.bus === "voice" && track.status === "playing");
  const readFaceVoice = () => {
    const audio = audioElements.current.get("voice");
    return audio?.dataset.assetId === faceVoice?.assetId && audio?.dataset.historyVoiceInterrupted !== "true" ? audio : undefined;
  };
  const faceGlyphs = content.kind === "dialogue" ? [...content.text.replace(/[\s\p{P}]/gu, "")].length : 0;
  // An explicit source replacement is a new native owner even if its asset ID
  // stays the same. Keep only live buses, and never put large data URLs in keys.
  const audioSourceKeys = new Map<string, number>();
  for (const track of appliedAudio) {
    const previous = audioSourceOwners.current.get(track.bus);
    const owner = previous?.url === track.url ? previous : { url: track.url, key: ++audioSourceSerial.current };
    audioSourceOwners.current.set(track.bus, owner); audioSourceKeys.set(track.bus, owner.key);
  }
  for (const bus of audioSourceOwners.current.keys()) if (!audioSourceKeys.has(bus)) audioSourceOwners.current.delete(bus);
  const failedAudio = appliedAudio.filter(track => mediaErrors.includes(track.assetId) && audioElements.current.get(track.bus)?.dataset.playerPlayback === 'error');
  const audioDelays = usePlayerAudioReadiness(audioElements.current, hostActivity === 'active' && skipMode === null);
  const delayedAudio = appliedAudio.filter(track => { const element = audioElements.current.get(track.bus); return element?.dataset.assetId === track.assetId && audioDelays.has(element); });
  const delayedVoice = delayedAudio.some(track => track.bus === 'voice');
  const backgroundPreviewFrom = useMemo(() => {
    const source = localizedMedia.stageSources.find(item => item.assetId === editorPreview?.backgroundTransitionPreview?.fromAssetId && item.mimeType.startsWith("image/"));
    return source ? { ...source, appearance: editorPreview?.backgroundTransitionPreview?.fromAppearance, transition: "none", durationMilliseconds: 0, easing: "linear" as const } : null;
  }, [localizedMedia.stageSources,editorPreview?.backgroundTransitionPreview?.fromAssetId,editorPreview?.backgroundTransitionPreview?.fromAppearance]);
  const currentMediaIds = new Set([stage.background?.assetId, ...stage.characters.map(item => item.assetId), stage.video?.assetId, ...failedAudio.map(track => track.assetId)]);
  const visibleMediaErrors = mediaErrors.filter(id => currentMediaIds.has(id));
  const visualMediaErrors = visibleMediaErrors.filter(id => !appliedAudio.some(track => track.assetId === id));
  const audioClipKey = (track: PlayerStageAudioV1) => track.clip ? `${track.clip.owner}:${track.clip.from}:${track.clip.to}` : '';
  const audioPlaybackSignature = appliedAudio.map(track => `${mediaGeneration}:${audioAttempts[track.bus] ?? 0}:${audioSourceKeys.get(track.bus)}:${track.bus}:${track.assetId}:${track.status}:${track.sceneVoice?.effectId ?? ''}:${audioClipKey(track)}`).join("|");
  const interruptedAudio = appliedAudio.some(track => {
    const element = audioElements.current.get(track.bus);
    return element?.isConnected && element.dataset.assetId === track.assetId && element.dataset.shouldPlay === 'true' && !element.ended && !element.error && ['blocked', 'interrupted', 'paused-by-policy'].includes(element.dataset.playerPlayback ?? '');
  });
  const interruptedVideo = stage.video !== null && videoElement.current?.isConnected && !videoElement.current.ended && !videoElement.current.error && ['blocked', 'interrupted', 'paused-by-policy'].includes(videoElement.current.dataset.playerPlayback ?? '');
  const autoVoice = appliedAudio.find(track => track.bus === 'voice');
  // A retry or restored sound is a new owner even with the same narrative asset.
  // Do not restart reading time for unrelated music gain or transport renders.
  const autoVoiceIdentity = autoVoice ? `${mediaGeneration}:${audioAttempts.voice ?? 0}:${audioSourceKeys.get('voice')}:${autoVoice.assetId}:${autoVoice.status}:${scopedVoice?.effectId ?? ''}:${audioClipKey(autoVoice)}` : null;
  // A detached voice's late pause must not clear a replacement, but its old
  // ducking/manual-wait flag must not survive a change of owner either.
  useEffect(() => setVoicePlaying(false), [autoVoiceIdentity]);
  useEffect(() => {
    for (const element of audioElements.current.values()) {
      const shouldPlay = element.dataset.shouldPlay;
      if (shouldPlay !== element.dataset.observedShouldPlay) {
        element.dataset.observedShouldPlay = shouldPlay;
        if (shouldPlay === "true" && element.readyState >= 2 && element.paused && !element.ended) requestAudio(element);
        if (shouldPlay === "false" && !element.paused && element.dataset.clipFrom !== undefined) {
          cancelPlayerAudioRequest(element);
          element.dataset.playerPlayback = 'paused';
          element.pause();
        }
      }
    }
  }, [audioPlaybackSignature, requestAudio]);
  const typography = useMemo(
    () => resolvePlayerTypographyV1(snapshot.localization.selectedLocale, styleProject.assets.assets, mediaAssets, skin?.fonts.body),
    [mediaAssets, mediaSignature, styleProject.assets.assets, snapshot.localization.selectedLocale, skin?.fonts.body]
  );
  const skinFonts = usePlayerSkinFonts(typography, styleProject, mediaAssets, readingSkin ?? skin, readingToolbar, buttonLooks, nativeScreens);
  const fontStatus = skinFonts.bodyStatus;
  const secondaryFontFailures = Object.entries(WEB_PLAYER_FONT_ROLE_LABELS)
    .filter(([role]) => role !== "body" && skinFonts.failedRoles.includes(role))
    .map(([, label]) => label);
  const lastEffectOperation = snapshot.effects.operations.at(-1) ?? null;
  const speakerNames = useMemo(() => Object.fromEntries(project.characters.characters.flatMap((character) => {
    const id = typeof character.id === "string" ? character.id : undefined;
    const displayName = typeof character.displayName === "string" ? character.displayName : undefined;
    return id === undefined || displayName === undefined ? [] : [[id, displayName] as const];
  })), [project.characters.characters]);
  const presentedText = content.kind === "dialogue" || content.kind === "narration" ? content.text : "";
  const canViewArtwork = content.kind === "dialogue" || content.kind === "narration" || snapshot.status === "waiting-effect" && stage.video !== null;
  const textObject = readingSkin?.readingObjects?.text;
  const revealSampleValue = liveReadingTiming?.value ? liveReadingTiming.value.sample ?? undefined : editorPreview?.readingObject?.target === "text" ? editorPreview.readingObject.revealSample : undefined;
  const revealSample = typeof revealSampleValue === "number" && Number.isFinite(revealSampleValue) && revealSampleValue >= 0 && revealSampleValue <= 30000 ? revealSampleValue : undefined;
  const sampledRevealOffset = revealSample ?? textRevealOffset;
  const textMotionEnabled = !reducedReadingMotion && !settingsApplication.accessibility.reduceMotion && !settingsApplication.accessibility.reduceFlashing;
  const nativeChoiceMotionTest = useChoiceMotionTest(editorPreview?.readingObject?.choiceMotionTest, editorPreview?.layoutVariablePreviewToken, project.manifest.projectId);
  const nativeReadingMotionTest = useReadingMotionTest(editorPreview?.readingObject?.motionTest, editorPreview?.layoutVariablePreviewToken, project.manifest.projectId);
  const nativeReadingPlaybackKey=nativeReadingMotionTest?.playback?`${nativeReadingMotionTest.serial}:${nativeReadingMotionTest.line}`:"";
  const nativeReadingMotionPreview = (!!editorPreview?.readingObject?.motionPreview || !!editorPreview?.readingObject?.readingEnsemblePhase || !!nativeReadingMotionTest || !!nativeChoiceMotionTest) && !!editorPreview?.readingObject && (["dialogue", "name", "indicator", "choicePrompt", "choiceNumber"].includes(editorPreview.readingObject.target) || !!editorPreview.readingObject.readingEnsemblePhase);
  const nativeReadingMotionEnabled = textMotionEnabled && hostActivity === "active" && !artworkView && !preferencesOpen && !readingMenuOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen && !editorPreview?.readingObjectPicking && !editorPreview?.layoutMotionPaused && (!editorPreview?.readingObject?.appearanceOnly || !!editorPreview.readingObject.choiceEnsemblePhase || !!editorPreview.readingObject.readingEnsemblePhase);


  const textGlyphs = useMemo(() => textObject?.reveal || textObject?.emphasis?.some(row => row.enabled) || textObject?.textMotion?.effect && textObject.textMotion.effect !== "none" ? readingGlyphs(presentedText, typography.locale) : null, [presentedText, typography.locale, textObject]);
  const revealPreference = editorPreview ? editorPreview.useProjectTextReveal || editorPreview.readingObject?.target === "text" || nativeReadingMotionTest?.playback ? "project" : "instant" : personal.preferences.revealMode;
  const revealPlan = useMemo(() => readingRevealPlan(presentedText, textGlyphs, textObject?.reveal, settingsApplication,
    revealPreference, reducedReadingMotion, personal.preferences.revealSpeed, typography.locale),
    [typography.locale, presentedText, textGlyphs, textObject?.reveal, settingsApplication, revealPreference, personal.preferences.revealSpeed, reducedReadingMotion]);
  const textEntrance = presentedText && textMotionEnabled && revealPreference !== "instant" ? textObject?.textEntrance : undefined;
  const entranceTiming = textEntrance ? readingTextEntranceTiming(textEntrance, revealPlan.duration, personal.preferences.revealSpeed) : undefined;
  const textRevealDuration = entranceTiming ? Math.ceil(Math.max(entranceTiming.end, revealPlan.duration + entranceTiming.delay)) : revealPlan.duration;
  const localPhraseDecoration = useMemo(() => {
    const phrases = textObject?.reveal?.phrases;
    if (!textGlyphs || !phrases?.some(rule => rule.enabled && rule.parts.some(part => readingPartHasInk(part.value)))) return false;
    return readingRevealPhraseMatches(textGlyphs, phrases).some(match => match.parts.some(part => readingPartHasInk(part.value)));
  }, [textGlyphs, textObject?.reveal?.phrases]);
  const useGlyphText = !!textGlyphs && (localPhraseDecoration || revealPlan.effect !== "legacy" && textRevealDuration > 0 || !!textObject?.emphasis?.some(row => row.enabled) || textMotionEnabled && !!textObject?.textMotion && textObject.textMotion.effect !== "none");
  const nativeChoiceLooks = !!choiceSkin?.libraryOnly && !!choiceSkin.readingObjects?.choice?.choiceOptionLooks?.length;
  const choiceInteraction = useChoiceInteractionState(choiceFeedbackRoot, content.kind === "choice" ? `${readingPresentationCursor}:${content.options.map(option=>option.optionId).join("|")}` : "",
    nativeReadingMotionEnabled && !nativeReadingMotionPreview || nativeChoiceLooks && !flowPicking,
    content.kind === "choice" ? content.options.length : 0, selectedChoiceIndex, nativeChoiceMotionTest);
  const visibleChoiceIndex = nativeChoiceMotionTest ? choiceInteraction.current : content.kind === "choice" && content.options[selectedChoiceIndex]?.disabled ? null : selectedChoiceIndex;
  const nextAvailableChoice = (index:number,delta:number) => { if(content.kind !== "choice" || !content.options.length)return 0;for(let step=1;step<=content.options.length;step++){const next=(index+delta*step+content.options.length*2)%content.options.length;if(!content.options[next]?.disabled)return next;}return 0; };
  const choiceFeedbackPreview = nativeChoiceMotionTest && editorPreview?.readingObject ? { ...editorPreview.readingObject, choiceMotionTest: nativeChoiceMotionTest } : editorPreview?.readingObject;
  const choiceButtonPreview = (index: number) => content.kind === "choice" && content.options[index]?.disabled ? {target:"choice" as const,state:"disabled" as const,motionInstance:index} : nativeChoiceMotionTest ? { target: "choice" as const, motionInstance:editorPreview?.readingObject?.motionInstance,state: nativeChoiceMotionTest.disabled === index ? "disabled" as const : nativeChoiceMotionTest.pressed === index ? "pressed" as const : choiceInteraction.hovered === index || choiceInteraction.focused === index ? "hover" as const : visibleChoiceIndex === index ? "selected" as const : "normal" as const } : editorPreview?.readingObject;
  const reading = useReadingSurface(`${project.manifest.projectId}:${presentedTextId}:${readingPresentationCursor}:${snapshot.localization.selectedLocale}:${presentedText}:${nativeReadingPlaybackKey}`, `${compactReading}:${readingMenuOpen}:${fontStatus}:${textReady}:${settingsApplication.text.fontScale}:${fullscreen.active}`,
    hostActivity === 'active' && !sessionRead.pending && !storyAdvance.busy && !artworkView && !preferencesOpen && !readingMenuOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen);
  const replayReadingReturn = useReplayReadingReturn(reading, state, project, () => ({
    complete: textReady, duration: textRevealDuration,
    elapsed: textReady ? textRevealDuration : Math.min(textRevealDuration, Math.max(0, performance.now() - textRevealClock.current.startedAt + textRevealClock.current.offset))
  }));
  const readingTextHash = useMemo(() => sha256(presentedText), [presentedText]);
  const readingResume = useReadingResume(reading, state, !editorPreview && !snapshot.sceneReplay.active && presentedText !== '' && state.runtimeState && snapshot.runtimeStateHash ? {
    projectId: project.manifest.projectId, buildId: state.runtimeState.buildId, runtimeStateHash: snapshot.runtimeStateHash,
    locale: snapshot.localization.selectedLocale, textHash: readingTextHash
  } : null);
  const nativeRevealIdentity = `${presentedTextId}:${readingPresentationCursor}:${readingTextHash}:${textRevealDuration}:${readingResume.revealSerial}:${replayReadingReturn.revealSerial}:${liveReadingTiming?.value?.replay ?? 0}:${nativeReadingPlaybackKey}`;
  const [nativeRevealReadyKey,setNativeRevealReadyKey]=useState("");
  const readingContext=useReadingContext(`${presentedTextId}:${readingPresentationCursor}`,content.kind==="dialogue"?content.speakerId:null,content.kind==="dialogue" || content.kind==="narration");
  const naturalReadingMotionState={...readingContext,...(["first","continuation","speaker-change","narration"].includes(editorPreview?.readingLineContext ?? "")?{context:editorPreview!.readingLineContext!}:{}),...(nativeReadingMotionTest?.playback?{context:nativeReadingMotionTest.context ?? (nativeReadingMotionTest.line===1?"first" as const:"continuation" as const),speakerKey:`test:${nativeReadingMotionTest.serial}:${nativeReadingMotionTest.turn ?? 1}`} : {}),lineKey:nativeReadingPlaybackKey?`test:${nativeReadingPlaybackKey}`:`${presentedTextId}:${readingPresentationCursor}`,ready:nativeRevealReadyKey===nativeRevealIdentity && textReady,read:!reading.unread,auto:nativeReadingMotionTest?.playback?nativeReadingMotionTest.auto:autoEnabled};
  const nativeReadingMotionState = nativeReadingMotionTest && !nativeReadingMotionTest.playback ? { context:nativeReadingMotionTest.context ?? (nativeReadingMotionTest.line===1?"first" as const:"continuation" as const),speakerKey:`test:${nativeReadingMotionTest.serial}:${nativeReadingMotionTest.turn ?? 1}`,lineKey: `test:${nativeReadingMotionTest.serial}:${nativeReadingMotionTest.line}`, ready: nativeReadingMotionTest.ready, read: !nativeReadingMotionTest.unread, auto: nativeReadingMotionTest.auto } : naturalReadingMotionState;
  const lastReadingReveal = useRef(0);
  const lastReplayReadingReveal = useRef(0);
  const readingRef = useCallback((element: HTMLButtonElement | null) => { reading.element.current = element; return releaseAnimationsOnDetach(element); }, [reading.element]);
  const closeHistoryPanel = useCallback(() => { setHistoryPanelOpen(false); queueMicrotask(() => {
    const trigger = historyDialogTrigger.current;
    if (trigger?.isConnected) trigger.focus();
    if (!trigger || document.activeElement !== trigger) readingMenuTrigger.current?.focus();
  }); }, []);
  const historyPanelElement = useRef<HTMLElement>(null);
  useEffect(() => {
    if (historyPanelOpen && (!editorPreview || document.hasFocus())) {
      historyPanelElement.current?.querySelector<HTMLButtonElement>("header button")?.focus();
    }
  }, [historyPanelOpen]);
  useEffect(() => { setReadingPace(initialPace()); setReadingMenuOpen(editorPreview?.initialPanel === 'menu'); setArtworkView(false); }, [project.manifest.projectId]);
  const closeReadingMenu = useCallback(() => { setReadingMenuOpen(false); queueMicrotask(() => {
    const trigger = readingMenuReturnTrigger.current;
    if (trigger?.isConnected) trigger.focus();
    if (!trigger || document.activeElement !== trigger) readingMenuTrigger.current?.focus();
  }); }, []);
  const closePreferences = useCallback(() => {
    if (infoView === 'publication') document.getElementById('world-publication-tools')?.dispatchEvent(new Event('world-offline-dismiss'));
    setPreferencesOpen(false);
    if (infoView === 'publication' && publicationOrigin.current?.projectId === project.manifest.projectId && publicationOrigin.current.menu) setReadingMenuOpen(true);
    queueMicrotask(() => {
    const trigger = infoTrigger.current;
    if (trigger?.isConnected) trigger.focus();
    if (!trigger || document.activeElement !== trigger) (content.kind === 'title' ? titlePreferencesTrigger.current : readingMenuTrigger.current)?.focus();
  }); }, [content.kind, infoView, project.manifest.projectId]);
  const openPublicationManager = () => {
    if (hostActivity !== 'active' || saveOperation === 'busy') return false;
    infoTrigger.current = document.getElementById('world-publication-tools')?.querySelector<HTMLElement>('#offline-panel > summary') ?? null;
    publicationOrigin.current = { menu: readingMenuOpen, projectId: project.manifest.projectId };
    stopSkip(); setAutoEnabled(false); setAutoPlayback('off'); setReadingMenuOpen(false);
    setInfoView('publication'); setPreferencesOpen(true); return true;
  };
  const openCredits = () => { infoTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; stopSkip(); setReadingMenuOpen(false); setInfoView('credits'); setPreferencesOpen(true); };
  const openSavePanel = useCallback((intent?: 'save' | 'load', trigger?: HTMLElement) => {
    publicationBackupReturn.current = null;
    if (trigger || !savePanelOpen) {
      saveDialogTrigger.current = trigger ?? (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null);
    }
    setSaveIntent(intent ?? (content.kind === 'title' ? 'load' : 'save')); setPendingRead(null);
    setReadingMenuOpen(false); setHistoryPanelOpen(false); setPendingOverwrite(null); setSavePanelOpen(true);
  }, [content.kind, savePanelOpen]);
  const closeSavePanel = useCallback(() => {
    backupPreparation.current?.cancel();
    const returnTo = publicationBackupReturn.current?.projectId === project.manifest.projectId ? publicationBackupReturn.current : null;
    publicationBackupReturn.current = null;
    setPendingRead(null); setSavePanelOpen(false);
    if (returnTo?.manager) { setInfoView('publication'); setPreferencesOpen(true); }
    else if (returnTo?.menu && content.kind !== 'title') setReadingMenuOpen(true);
    queueMicrotask(() => {
      for (const panel of returnTo?.panels ?? []) if (panel.isConnected) panel.open = true;
      const trigger = saveDialogTrigger.current;
      if (trigger?.isConnected) trigger.focus();
      if (!trigger || document.activeElement !== trigger) (content.kind === 'title' ? titleSaveTrigger.current : readingMenuTrigger.current)?.focus();
    });
  }, [content.kind, project.manifest.projectId]);
  const openPublicationBackup = () => {
    if (!saveStore || !saveCoordinator || saveOperation === 'busy' || hostActivity !== 'active') return false;
    const panels = Array.from(document.getElementById('world-publication-tools')?.querySelectorAll<HTMLDetailsElement>('details[open]') ?? []);
    stopSkip(); setAutoEnabled(false); setAutoPlayback('off'); setSaveView('backup'); openSavePanel('load');
    publicationBackupReturn.current = { projectId: project.manifest.projectId, menu: readingMenuOpen, manager: preferencesOpen && infoView === 'publication', panels };
    setPreferencesOpen(false);
    return true;
  };
  const cancelActiveRead = useCallback((suspended = false) => {
    const kind = sessionRead.cancel();
    if (!kind) return;
    const message = suspended ? '切到后台，已取消本次读取。当前进度和原记录保持不变，返回后可重新读取。' : '已取消读取，当前进度和原记录保持不变，可以重新读取。';
    setSaveOperation('idle'); setSaveMessage(message); setSaveFeedback(message);
    if (kind === 'recovery') { setRecoveryOperation('available'); setRecoveryMessage(message); setRecoveryErrorAction(null); }
    queueMicrotask(() => {
      if (!suspended) (savePanelOpen ? readIntentTrigger.current : sessionReadTrigger.current)?.focus();
    });
  }, [sessionRead.cancel, savePanelOpen]);
  const cancelRead = useCallback(() => { cancelActiveRead(); setPendingRead(null); queueMicrotask(() => readIntentTrigger.current?.focus()); }, [cancelActiveRead]);
  useEffect(() => { if (hostActivity !== 'active') cancelActiveRead(true); }, [hostActivity, cancelActiveRead]);
  useEffect(() => {
    if (!savePanelOpen || !saveDialog.current) return;
    const dialog = saveDialog.current;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    return () => { if (dialog.open && typeof dialog.close === 'function') dialog.close(); };
  }, [savePanelOpen]);
  useEffect(() => {
    if (!saveFeedback) return;
    const timer = window.setTimeout(() => setSaveFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [saveFeedback]);
  useEffect(() => {
    if (readingMenuOpen && (!editorPreview || document.hasFocus())) readingMenu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [readingMenuOpen]);
  useEffect(() => {
    if (preferencesOpen && (!editorPreview || document.hasFocus())) preferencesPanel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [preferencesOpen]);
  const canonicalPlaybackPolicy = validateWorldPlayerPlaybackPolicyV1(playbackPolicy) ? playbackPolicy : DEFAULT_WORLD_PLAYER_PLAYBACK_POLICY_V1;
  const skipActive = skipMode !== null;
  const facePaused = hostActivity !== "active" || skipActive || settingsApplication.accessibility.reduceMotion || settingsApplication.accessibility.reduceFlashing
    || !!(artworkView || preferencesOpen || readingMenuOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || editorPreview?.layoutMotionPaused || editorPreview?.readingObjectPicking);
  const faceLineTime = usePortraitLineClock(performanceEntryKey, facePaused);
  const pauseSceneMedia = skipActive||rangeFrozen;
  useEffect(()=>{
    if(!rangeFrozen||!videoElement.current)return;
    cancelPlayerMediaRequest(videoElement.current);
    videoElement.current.pause();
  },[rangeFrozen]);
  const playbackOwnership = useMemo(() => ({}), [autoEnabled, skipMode, skipActivation, skipSpeed, canonicalPlaybackPolicy, buildStopInstructionIds, readingPace, autoVoiceIdentity, mediaGeneration]);
  const playbackAdvance = usePlaybackAdvance(state, setState, sessionRunner,
    !flowPicking && !sessionRead.pending && !layoutVariablePending && (autoEnabled || skipActive) && hostActivity === 'active' && !artworkView && !preferencesOpen && !readingMenuOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen && !stageImagesPending &&
    (!autoEnabled || textReady && !reading.unread) && memoryPressureStatus !== 'protecting' && (memoryPressureRequest === undefined || memoryPressureRequest.serial === handledMemorySerial), playbackOwnership, !editorPreview);

  useEffect(() => {
    if (!scopedVoice?.effectId) setVoicePlaying(false);
  }, [localizedMedia.voice?.assetId,scopedVoice?.effectId]);

  const stopSkip = useCallback(() => {
    playbackAdvance.cancel();
    skipModeCurrent.current = null;
    setSkipMode(null);
  }, [playbackAdvance.cancel]);
  useEffect(() => {
    if (!delayedVoice) return;
    setVoicePlaying(false);
    if (autoEnabled) { stopSkip(); setAutoEnabled(false); setAutoPlayback('stopped'); }
  }, [delayedVoice, autoEnabled, stopSkip]);
  useEffect(() => {
    if (!playbackAdvance.error) return;
    skipModeCurrent.current = null; setSkipMode(null); setAutoEnabled(false); setAutoPlayback('stopped');
  }, [playbackAdvance.error]);
  useEffect(() => { if (storyAdvance.busy || storyAdvance.error || playbackAdvance.busy || playbackAdvance.error || readingResume.restored || interruptedAudio || interruptedVideo) setSaveFeedback(null); }, [storyAdvance.busy, storyAdvance.error, playbackAdvance.busy, playbackAdvance.error, readingResume.restored, interruptedAudio, interruptedVideo]);
  const chooseSilentReading = () => {
    setAutoEnabled(false); setAutoPlayback('off'); stopSkip(); setVoicePlaying(false); setSilentReading(true);
    setMediaErrors(current => current.filter(id => !appliedAudio.some(track => track.assetId === id)));
    queueMicrotask(() => reading.element.current?.focus({ preventScroll: true }));
  };
  const startSkip = useCallback((mode: "skipRead" | "skipAll") => {
    if(sceneRange)return;
    setReadingMenuOpen(false);
    skipAwaitingDispatch.current = true;
    skipModeCurrent.current = mode;
    setVideoPolicyStopReason("none");
    setAutoEnabled(false);
    setAutoPlayback("off");
    setSkipMode(mode);
  }, [sceneRange]);

  const restoreReading = useCallback(() => { setArtworkView(false); queueMicrotask(() => (reading.element.current ?? readingMenuTrigger.current)?.focus()); }, [reading.element]);
  const showArtwork = useCallback(() => { stopSkip(); setAutoEnabled(false); setAutoPlayback("off"); setReadingMenuOpen(false); setArtworkView(true); }, [stopSkip]);

  const restorePlaybackControls = useCallback((playback: NonNullable<typeof replayPlaybackReturn.current>) => {
    setAutoEnabled(playback.autoEnabled);
    setAutoPlayback(playback.autoPlayback);
    setSkipActivation(playback.skipActivation);
    setSkipSpeed(playback.skipSpeed);
    skipModeCurrent.current = playback.skipMode;
    setSkipMode(playback.skipMode);
  }, []);

  const openAdditionalContent = useCallback((trigger?: HTMLElement) => {
    additionalContentReturnTrigger.current = trigger ?? (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null);
    setReadingMenuOpen(false);
    additionalContentPlaybackReturn.current = { autoEnabled, autoPlayback, skipMode, skipActivation, skipSpeed };
    setAutoEnabled(false);
    setAutoPlayback("off");
    stopSkip();
    setHistoryPanelOpen(false);
    setSavePanelOpen(false);
    setAdditionalContentOpen(true);
  }, [autoEnabled, autoPlayback, skipActivation, skipMode, skipSpeed, stopSkip]);

  const closeAdditionalContent = useCallback(() => {
    setAdditionalContentOpen(false);
    const playback = additionalContentPlaybackReturn.current;
    additionalContentPlaybackReturn.current = null;
    if (playback !== null) restorePlaybackControls(playback);
  }, [restorePlaybackControls]);

  const enterSceneReplay = useCallback((replayId: string) => {
    const next = dispatchPlayerCoreIntentV1(state, project, { kind: "enter-scene-replay", replayId });
    if (next.replaySession === null) { setState(next); return; }
    replayReadingReturn.capture();
    mainStoryEventUsage.current=readingEventUsage;
    setReadingEventTimeline({});
    setConditionalEpoch(n=>n+1);
    setState(next);
    restartVoice();
    replayPlaybackReturn.current = additionalContentPlaybackReturn.current ?? { autoEnabled, autoPlayback, skipMode, skipActivation, skipSpeed };
    additionalContentPlaybackReturn.current = null;
    setAutoEnabled(false);
    setAutoPlayback("off");
    stopSkip();
    setHistoryPanelOpen(false);
    setSavePanelOpen(false);
    setAdditionalContentOpen(false);
    setSaveFeedback(null);
    setMediaErrors([]);
  }, [autoEnabled, autoPlayback, project, skipActivation, skipMode, skipSpeed, state, stopSkip, restartVoice, replayReadingReturn, readingEventUsage]);

  const exitSceneReplay = useCallback(() => {
    if (state.replaySession === null) return;
    restartVoice();
    setReadingEventTimeline({usage:mainStoryEventUsage.current});
    setConditionalEpoch(n=>n+1);setState((current) => dispatchPlayerCoreIntentV1(current, project, { kind: "exit-scene-replay" }));
    const playback = replayPlaybackReturn.current;
    replayPlaybackReturn.current = null;
    if (playback !== null) {
      restorePlaybackControls(playback);
    }
    setMediaErrors([]);
    const parent = state.replaySession.checkpoint;
    setTimeout(() => {
      // Ignore a deferred focus after another replay, a load or project switch.
      const current = liveState.current;
      if (current.replaySession !== null || current.artifacts !== parent.artifacts || current.projectId !== parent.projectId || current.runtimeState !== parent.runtimeState || current.historySession !== parent.historySession) return;
      (reading.element.current ?? titleAdditionalContentTrigger.current ?? readingMenuTrigger.current ?? additionalContentTrigger.current)?.focus({ preventScroll: true });
    }, 0);
  }, [project, restorePlaybackControls, state.replaySession, restartVoice, reading.element]);

  useEffect(() => { if (savePanelOpen) void refreshSaveSlots(); }, [savePanelOpen, refreshSaveSlots]);
  useEffect(() => { if (!saveListReady) setPendingOverwrite(null); }, [saveListReady]);
  useEffect(() => {
    if (saveListReady && saveMessage.includes('；列表尚未刷新')) setSaveMessage(current => current.replace('；列表尚未刷新，请重试列表核对，勿重复保存。', '；列表已刷新，请核对槽位。'));
  }, [saveListReady, saveMessage]);

  const previewPending = useRef(0);
  const previewControllers = useRef(new Set<AbortController>());
  useEffect(() => () => { for (const controller of previewControllers.current) controller.abort(); }, [sessionRunner]);
  const captureSavePreview = useCallback(async (projectId: string, sceneId: string, runtimeStateHash: string | null, signal?: AbortSignal): Promise<{ readonly metadata: WorldPlayerSavePreviewV2; readonly blob?: Blob }> => {
    if (signal?.aborted) return { metadata: { status: 'unavailable', reason: 'capture-unavailable' } };
    if (saveStore?.previewStorage === 'unavailable') return { metadata: { status: 'unavailable', reason: 'capture-unavailable' } };
    if (previewCapture === undefined && platform !== "web" || runtimeStateHash === null || fullscreen.element.current?.dataset.runtimeStateHash !== runtimeStateHash || previewPending.current >= 2) return { metadata: { status: "unavailable", reason: "capture-unavailable" } };
    previewPending.current++;
    const controller = new AbortController();
    const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true });
    previewControllers.current.add(controller);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const request: WorldPlayerPreviewCaptureRequestV1 = {
        projectId,
        sceneId,
        runtimeStateHash,
        maximumWidth: WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_WIDTH,
        maximumHeight: WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_HEIGHT,
        maximumBytes: WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_BYTES,
        mimeTypes: ["image/webp", "image/png"]
      };
      const pending = previewCapture ? previewCapture.capture(request) : captureBrowserSavePreview(fullscreen.element.current, request, skinFonts.captureFonts, controller.signal);
      const captured = await awaitPlayerBackupValue(Promise.race([pending, new Promise<null>(resolve => { timer = setTimeout(() => { controller.abort(); resolve(null); }, 3000); })]), signal);
      if (captured === null) return { metadata: { status: "unavailable", reason: "capture-unavailable" } };
      const valid = (captured.blob.type === "image/webp" || captured.blob.type === "image/png") && captured.blob.size > 0 && captured.blob.size <= WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_BYTES &&
        Number.isSafeInteger(captured.width) && captured.width > 0 && captured.width <= WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_WIDTH &&
        Number.isSafeInteger(captured.height) && captured.height > 0 && captured.height <= WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_HEIGHT;
      if (!valid) return { metadata: { status: "unavailable", reason: "capture-invalid" } };
      return {
        metadata: { status: "available", mimeType: captured.blob.type, width: captured.width, height: captured.height, byteLength: captured.blob.size, sha256: await awaitPlayerBackupValue(worldPlayerSavePreviewSha256V1(captured.blob), signal) },
        blob: captured.blob
      };
    } catch {
      return { metadata: { status: "unavailable", reason: "capture-failed" } };
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); controller.abort(); previewControllers.current.delete(controller); previewPending.current--; }
  }, [previewCapture, platform, fullscreen.element, skinFonts.captureFonts, saveStore]);

  const captureCurrentSlot = useCallback(async (kind: "manual" | "auto" | "quick", slotId: string, capturedState = state, capturedSnapshot = snapshot, prepared?: { preview: ReturnType<typeof captureSavePreview>; savedAt: number }, signal?: AbortSignal) => {
    signal?.throwIfAborted();
    if (capturedSnapshot.identities.buildId === null || capturedSnapshot.runtimeStateHash === null || capturedState.runtimeState === null) throw new Error("WORLD_PLAYER_SAVE_NOT_READY");
    if(capturedState.projectId!==project.manifest.projectId)throw new Error("WORLD_PLAYER_SAVE_NOT_READY");
    const scenePlayback=captureScenePlayback(capturedState);
    const preparation = prepared ?? { preview: captureSavePreview(project.manifest.projectId, capturedState.runtimeState?.cursor.sceneId ?? '', capturedSnapshot.runtimeStateHash, signal), savedAt: now() };
    const {result:created}=await sessionRunner.run({kind:"save",source:{replaySession:capturedState.replaySession,artifacts:capturedState.artifacts,historySession:capturedState.historySession,runtimeState:capturedState.runtimeState}}, signal);
    signal?.throwIfAborted();
    const projectId = project.manifest.projectId;
      const sceneId = capturedState.runtimeState.cursor.sceneId;
      const sceneIndex = project.scenes.findIndex((scene) => scene.id === sceneId);
      const scene = project.scenes[sceneIndex];
      if (scene === undefined) throw new Error("WORLD_PLAYER_SAVE_SCENE_MISSING");
      const scenePath = project.chapters.flatMap((chapter) => chapter.scenePaths)[sceneIndex];
      const chapter = scenePath === undefined ? undefined : project.chapters.find((candidate) => candidate.scenePaths.includes(scenePath));
      const captured = await awaitPlayerBackupValue(preparation.preview, signal); signal?.throwIfAborted();
      const slot = createWorldPlayerSaveSlotV3({
        kind,
        slotId,
        projectId,
        buildId: capturedState.runtimeState.buildId,
        savedAtEpochMilliseconds: preparation.savedAt,
        title: capturedSnapshot.title,
        chapterId: chapter?.id ?? null,
        chapterTitle: chapter?.title ?? null,
        sceneId,
        sceneTitle: scene.title,
        route: null,
        customMetadata: {...(savedEventUsage?{readingEventUsage:savedEventUsage}:{}),...(scenePlayback?{scenePlayback}:{})},
        ...(saveReadingExcerpt(capturedSnapshot.presentation) ? { readingExcerpt: saveReadingExcerpt(capturedSnapshot.presentation)! } : {}),
        preview: captured.metadata,
        presentationKind: capturedSnapshot.presentation.kind,
        runtimeStateHash: capturedSnapshot.runtimeStateHash,
        sessionArtifactHash: created.artifactHash,
        serializedSessionSave: created.serialized,
        checkpointStepId: null
      });
      return { slot, ...(captured.blob === undefined ? {} : { preview: captured.blob }) };
  }, [captureSavePreview, now, project, snapshot, state,sessionRunner,savedEventUsage,captureScenePlayback]);

  const persistCurrentSlot = useCallback(async (kind: "manual" | "auto" | "quick", slotId: string, capturedState = state, capturedSnapshot = snapshot, prepared?: { preview: ReturnType<typeof captureSavePreview>; savedAt: number }) => {
    if (saveStore === undefined) throw new Error("WORLD_PLAYER_SAVE_NOT_READY");
    const captured = await captureCurrentSlot(kind, slotId, capturedState, capturedSnapshot, prepared);
    if(!sessionRunner.active||saveContext.current.projectId!==captured.slot.projectId||saveContext.current.store!==saveStore)throw new DOMException("Save scope changed","AbortError");
    await saveStore.write(captured.slot, captured.preview);
    return saveStore.previewStorage === 'unavailable' ? 'unavailable' : captured.slot.preview.status;
  }, [captureCurrentSlot, saveStore, snapshot, state,sessionRunner]);

  const saveToSlot = useCallback(async (kind: "manual" | "quick", slotId: string, expected?: WorldPlayerSaveSummaryV3 | null) => {
    storyAdvance.cancel();
    if (saveCoordinator === undefined || saveStore === undefined) return;
    if (kind === 'manual' && (expected === undefined || saveStore.writeIfUnchanged === undefined)) return;
    if (foregroundSave.current?.store === saveStore && foregroundSave.current.projectId === project.manifest.projectId && foregroundSave.current.owner === sessionRunner) return;
    const operation = { store: saveStore, projectId: project.manifest.projectId, owner: sessionRunner };
    foregroundSave.current = operation;
    setSaveOperation("busy");
    setSaveMessage("正在保存，请等待结果，勿关闭或重复保存…");
    setSaveFeedback(null);
    setPendingOverwrite(null);
    const projectId = project.manifest.projectId;
    let writeStarted = false;
    try {
      const prepared = { preview: captureSavePreview(projectId, state.runtimeState?.cursor.sceneId ?? "", snapshot.runtimeStateHash), savedAt: now() };
      const result = await saveCoordinator.writeFixed(async () => {
        const captured = await captureCurrentSlot(kind, slotId, state, snapshot, prepared);
        if (!sessionRunner.active || saveContext.current.projectId !== projectId || saveContext.current.store !== saveStore) throw new DOMException('Save scope changed', 'AbortError');
        writeStarted = true;
        const written = kind === 'manual'
          ? await saveStore.writeIfUnchanged!(captured.slot, expected!, captured.preview)
          : (await saveStore.write(captured.slot, captured.preview), true);
        return { written, previewStatus: saveStore.previewStorage === 'unavailable' ? 'unavailable' : captured.slot.preview.status };
      });
      if (!sessionRunner.active || saveContext.current.projectId !== projectId || saveContext.current.store !== saveStore || saveContext.current.previewCapture !== previewCapture) return;
      const listed = await refreshSaveSlots(true);
      if(!sessionRunner.active||saveContext.current.projectId!==projectId||saveContext.current.store!==saveStore)return;
      if (!result.written) {
        setSaveOperation('error');
        setSaveMessage(`${playerSaveLabel(slotId)}槽位已更新，本次未保存，当前故事保持不变。${listed ? '请核对最新槽位后重新确认覆盖，或选择空槽位。' : '请先重试读取存档列表，再核对目标。'}`);
        return;
      }
      setSaveOperation("saved");
      setSaveMessage(`${playerSaveLabel(slotId)}已保存${result.previewStatus === "available" ? "（含截图）" : "（预览不可用）"}${listed ? '' : '；列表尚未刷新，请重试列表核对，勿重复保存。'}`);
      setSaveFeedback((kind === 'quick' ? '快速存档已保存' : '手动存档已保存') + (saveStore?.previewStorage === 'unavailable' ? '（截图不可用）' : ''));
      setBackgroundSaveFailure(null);
    } catch {
      if(!sessionRunner.active||saveContext.current.projectId!==projectId||saveContext.current.store!==saveStore)return;
      const listed = writeStarted ? await refreshSaveSlots(true) : false;
      if(!sessionRunner.active||saveContext.current.projectId!==projectId||saveContext.current.store!==saveStore)return;
      setSaveOperation("error");
      setSaveMessage(writeStarted
        ? `保存结果尚未确认，当前故事保持不变。${listed ? '列表已重新读取，请核对目标槽位，勿直接重复保存。' : '请先重试读取存档列表，再核对目标，勿重复保存。'}`
        : '未能准备存档，本次未提交写入，原存档保持不变。请重试或导出当前进度备份。');
      if (kind === 'quick') setSaveView('quick');
      openSavePanel();
    } finally { if (foregroundSave.current === operation) foregroundSave.current = null; }
  }, [captureCurrentSlot, previewCapture, project.manifest.projectId, refreshSaveSlots, saveCoordinator, saveStore, openSavePanel,sessionRunner, captureSavePreview, now, state, snapshot]);

  const requestSaveToSlot = useCallback((slotId: string) => {
    if (!saveListReady || saveStore?.writeIfUnchanged === undefined) return;
    const occupied = saveSlots.find(slot => slot.slotId === slotId);
    if (occupied && pendingOverwrite?.slotId !== slotId) {
      setPendingOverwrite(structuredClone(occupied));
      setSaveOperation("idle");
      setSaveMessage(`${playerSaveLabel(slotId)}已有存档，请再次确认覆盖`);
      return;
    }
    void saveToSlot("manual", slotId, occupied ? pendingOverwrite : null);
  }, [pendingOverwrite, saveToSlot, saveListReady, saveSlots, saveStore]);

  const loadFromSlot = useCallback(async (slotId: string, expectedArtifactHash?: string) => {
    storyAdvance.cancel();
    if (saveStore === undefined) return;
    const request = sessionRead.begin('slot'); if (!request) return;
    sessionReadTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSaveOperation("busy");
    setSaveFeedback(null); setSaveMessage('正在读取本机存档… 可随时取消，当前进度不变。');
    const projectId = project.manifest.projectId;
    try {
      const slot = await saveStore.read(projectId, slotId);
      if (!sessionRead.isCurrent(request) || !sessionRunner.active || saveContext.current.projectId !== projectId || saveContext.current.store !== saveStore) return;
      if (slot === null) throw new Error("WORLD_PLAYER_SAVE_MISSING");
      if (expectedArtifactHash !== undefined && slot.sessionArtifactHash !== expectedArtifactHash) throw new Error("WORLD_PLAYER_SAVE_CHANGED");
      sessionRead.validating(request); setSaveMessage('正在完整校验并准备故事… 长篇存档可能需要更久，可随时取消。');
      const {result:loaded}=await sessionRunner.run({kind:"load",state,serialized:slot.serializedSessionSave}, request.controller.signal);
      if(!sessionRead.isCurrent(request)||!sessionRunner.active||saveContext.current.projectId!==projectId||saveContext.current.store!==saveStore)return;
      if (!loaded.ok && loaded.diagnostics[0]?.code === "RUNTIME_SAVE_BUILD_MISMATCH") throw new Error("WORLD_PLAYER_SAVE_VERSION_UNVERIFIED");
      if (!loaded.ok || loaded.artifactHash !== slot.sessionArtifactHash) throw new Error("WORLD_PLAYER_SAVE_REJECTED");
      const loadedSnapshot = createPlayerCoreSnapshotV1(loaded.state);
      if (slot.projectId !== projectId || slot.buildId !== loaded.savedBuildId || slot.runtimeStateHash !== loaded.savedRuntimeStateHash ||
          slot.sceneId !== loaded.savedSceneId || slot.presentationKind !== loadedSnapshot.presentation.kind || slot.title !== loadedSnapshot.title) {
        throw new Error("WORLD_PLAYER_SAVE_METADATA_MISMATCH");
      }
      if (loadedSnapshot.identities.buildId !== null) autoSavedSceneIdentities.current.add(worldPlayerSaveSceneIdentityV1(loadedSnapshot.identities.buildId, slot.sceneId));
      // An explicit slot load supersedes an in-flight startup scan or old recovery prompt.
      recoveryGeneration.current++;
      recoveryWritePending.current?.controller.abort();
      // A cancelled computation may never have reached durable storage, even
      // when the loaded hash equals it. Re-establish protection after loading.
      lastRecoveryProgressKey.current = null;
      setRecoveryCandidate(null);
      setRecoveryOperation(recoveryStore === undefined ? "idle" : "loaded");
      setRecoveryErrorAction(null);
      setNewStoryConfirmation(false);
      setAutoEnabled(false); setAutoPlayback("off"); stopSkip(); setArtworkView(false); deferredMenuCompletion.current = null; setPendingRead(null);
      readingResume.prepare(loaded.state, slot.buildId, loaded.savedRuntimeStateHash);
      restartVoice();
      setReadingEventTimeline(slot.customMetadata.readingEventUsage?{usage:slot.customMetadata.readingEventUsage}:{});
      const position=slot.buildId===loadedSnapshot.identities.buildId?slot.customMetadata.scenePlayback:undefined;
      setSceneRestore(position?{epoch:conditionalEpoch+1,position}:undefined);
      setConditionalEpoch(n=>n+1);setState(loaded.state);
      setSaveOperation("loaded");
      setSaveMessage(`${playerSaveLabel(slotId)}已读取`);
      publicationBackupReturn.current = null;
      setSavePanelOpen(false);
      setSaveFeedback(loaded.compatibility === "verified-previous" ? '已读取核对过的旧版存档，可以继续故事' : '存档已读取，继续当前故事');
    } catch (error) {
      if (!sessionRead.isCurrent(request) || !sessionRunner.active || saveContext.current.projectId !== projectId || saveContext.current.store !== saveStore) return;
      try { await refreshSaveSlots(); } catch { /* Keep the load error and the current story. */ }
      if (!sessionRead.isCurrent(request) || saveContext.current.projectId !== projectId || saveContext.current.store !== saveStore) return;
      setSaveOperation("error");
      setSaveMessage(error instanceof Error && error.message === "WORLD_PLAYER_SAVE_VERSION_UNVERIFIED"
        ? "这个存档来自尚未核对的游戏版本。当前进度和原存档保持不变，请使用原版继续或联系作品作者。"
        : error instanceof Error && error.message === "WORLD_PLAYER_SAVE_CHANGED"
          ? "这个槽位已经更新，请重新核对后读取，或把备份重新导入空槽位。当前进度保持不变。"
          : error instanceof ForegroundSessionError ? "后台存档校验未完成，请重试读取。当前进度和原存档保持不变。" : "存档损坏或与当前构建不兼容");
      if (slotId.startsWith("quick-")) setSaveView("quick");
      openSavePanel("load");
    } finally { sessionRead.finish(request); }
  }, [project.manifest.projectId, recoveryStore, saveStore, state, openSavePanel, stopSkip, refreshSaveSlots,sessionRunner, readingResume.prepare, restartVoice, sessionRead.begin, sessionRead.isCurrent, sessionRead.validating, sessionRead.finish,conditionalEpoch]);

  const requestLoadFromSlot = useCallback((slotId: string, expectedArtifactHash?: string) => {
    const slot = saveSlots.find(candidate => candidate.slotId === slotId), expected = expectedArtifactHash ?? slot?.sessionArtifactHash;
    if (content.kind === 'title') { void loadFromSlot(slotId, expected); return; }
    openSavePanel('load');
    setSaveView(slot?.kind ?? 'manual');
    setPendingRead({ slotId, ...(expected !== undefined ? { expectedArtifactHash: expected } : {}), slot });
  }, [saveSlots, content.kind, loadFromSlot, openSavePanel]);

  const restoreRecovery = useCallback(async () => {
    storyAdvance.cancel();
    if (recoveryCandidate === null || recoveryStore === undefined) return;
    const request = sessionRead.begin('recovery'); if (!request) return;
    sessionReadTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSaveOperation('busy'); setSaveFeedback(null);
    setRecoveryOperation("scanning");
    setRecoveryMessage('正在完整校验并准备故事… 长篇恢复记录可能需要更久，可随时取消。');
    const generation=++recoveryGeneration.current;
    try {
      const {result:loaded}=await sessionRunner.run({kind:"load",state,serialized:recoveryCandidate.serializedSessionSave}, request.controller.signal);
      if(!sessionRead.isCurrent(request)||!sessionRunner.active||generation!==recoveryGeneration.current)return;
      if (!loaded.ok || loaded.artifactHash !== recoveryCandidate.sessionArtifactHash) throw new Error("WORLD_PLAYER_RECOVERY_REJECTED");
      const loadedSnapshot = createPlayerCoreSnapshotV1(loaded.state);
      if (recoveryCandidate.projectId !== project.manifest.projectId || recoveryCandidate.buildId !== loaded.savedBuildId ||
          recoveryCandidate.runtimeStateHash !== loaded.savedRuntimeStateHash || recoveryCandidate.sceneId !== loaded.savedSceneId ||
          recoveryCandidate.presentationKind !== loadedSnapshot.presentation.kind || recoveryCandidate.title !== loadedSnapshot.title) {
        throw new Error("WORLD_PLAYER_RECOVERY_METADATA_MISMATCH");
      }
      if (recoveryContext.current.projectId !== project.manifest.projectId || recoveryContext.current.store !== recoveryStore) return;
      lastRecoveryProgressKey.current = JSON.stringify([recoveryCandidate.runtimeStateHash,recoveryCandidate.readingEventUsage]);
      if (loadedSnapshot.identities.buildId !== null) autoSavedSceneIdentities.current.add(worldPlayerSaveSceneIdentityV1(loadedSnapshot.identities.buildId, recoveryCandidate.sceneId));
      setAutoEnabled(false); setAutoPlayback('off'); stopSkip();
      readingResume.prepare(loaded.state, recoveryCandidate.buildId, loaded.savedRuntimeStateHash);
      restartVoice();
      setReadingEventTimeline(recoveryCandidate.readingEventUsage?{usage:recoveryCandidate.readingEventUsage}:{});
      const position=recoveryCandidate.buildId===loadedSnapshot.identities.buildId?recoveryCandidate.scenePlayback:undefined;
      setSceneRestore(position?{epoch:conditionalEpoch+1,position}:undefined);
      setConditionalEpoch(n=>n+1);setState(loaded.state);
      setRecoveryCandidate(null);
      setRecoveryOperation("loaded");
      setRecoveryMessage(loaded.compatibility === "verified-previous" ? "已恢复核对过的旧版进度" : "已恢复上次安全进度");
      setRecoveryErrorAction(null);
      setSaveOperation('idle');
    } catch(error) {
      if(!sessionRead.isCurrent(request)||!sessionRunner.active||generation!==recoveryGeneration.current)return;
      setSaveOperation('idle');
      setRecoveryOperation("error");
      setRecoveryMessage(error instanceof ForegroundSessionError?"后台恢复校验未完成，可以重试；原恢复点和正式存档保持不变。":"恢复记录损坏或与当前构建不兼容，正式存档未受影响");
      setRecoveryErrorAction(error instanceof ForegroundSessionError?"load":"clear");
    } finally { sessionRead.finish(request); }
  }, [project.manifest.projectId, recoveryCandidate, recoveryStore, state,sessionRunner, stopSkip, readingResume.prepare, restartVoice, sessionRead.begin, sessionRead.isCurrent, sessionRead.finish,conditionalEpoch]);

  const clearRecovery = useCallback(async () => {
    if (recoveryCoordinator === undefined || recoveryStore === undefined) return false;
    const projectId = project.manifest.projectId;
    const generation = ++recoveryGeneration.current;
    recoveryWritePending.current?.controller.abort();
    setRecoveryOperation("scanning");
    try {
      await recoveryCoordinator.clear(projectId);
      if (generation !== recoveryGeneration.current || recoveryContext.current.projectId !== projectId || recoveryContext.current.store !== recoveryStore) return false;
      setRecoveryCandidate(null);
      setRecoveryOperation("idle");
      setRecoveryMessage("恢复记录已清除");
      setRecoveryErrorAction(null);
      lastRecoveryProgressKey.current = null;
      return true;
    } catch {
      if (generation !== recoveryGeneration.current || recoveryContext.current.projectId !== projectId || recoveryContext.current.store !== recoveryStore) return false;
      setRecoveryOperation("error");
      setRecoveryMessage("恢复记录无法清除，未修改正式存档");
      setRecoveryErrorAction("retry");
      return false;
    }
  }, [project.manifest.projectId, recoveryCoordinator, recoveryStore]);

  const choiceMotionScopes=content.kind === "choice"?content.options.map(option=>state.runtimeState?.pendingChoice?{sceneId:state.runtimeState.pendingChoice.sceneId,choiceId:state.runtimeState.pendingChoice.instructionId,optionId:option.optionId}:undefined):[];
  const captureChoiceFeedback = useReadingChoiceFeedback(choiceFeedbackRoot, choiceSkin?.readingObjects?.choice?.feedback,
    hostActivity === "active" && !artworkView && !preferencesOpen && !readingMenuOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen && !settingsApplication.accessibility.reduceMotion && !settingsApplication.accessibility.reduceFlashing && !reducedReadingMotion && !editorPreview?.readingObjectPicking && !editorPreview?.layoutMotionPaused,
    content.kind === "choice" ? `${snapshot.runtimeStateHash}:${readingPresentationCursor}` : "", choiceFeedbackPreview,{skin:choiceSkin,scopes:choiceMotionScopes});
  const applyIntent = useCallback((intent: PlayerCoreIntentV1, source: PlayerInputSource) => {
    if(editorPreview?.readingObject?.readingEnsemblePhase)return;
    if(sceneRange&&(rangeFrozen||intent.kind!=='primary'&&intent.kind!=='cancel'))return;
    if (intent.kind === "select-choice" && content.kind === "choice" && !content.options.some(option=>option.optionId === intent.optionId && !option.disabled)) return;
    if (revealSample !== undefined && (intent.kind === "primary" || intent.kind === "select-choice")) return;
    if (content.kind === "choice" && editorPreview?.readingObject && (editorPreview.readingObject.target === "choice" && editorPreview.readingObject.state !== "normal" || !!editorPreview.readingObject.motionPreview || !!editorPreview.readingObject.motionTest || !!editorPreview.readingObject.choiceMotionTest || !!editorPreview.readingObject.appearanceOnly || !!editorPreview.readingObjectPicking || !!editorPreview.layoutMotionPaused) && (intent.kind === "primary" || intent.kind === "select-choice")) return;
    if (layoutVariableController.current) return;
    if (intent.kind !== 'primary') storyAdvance.cancel();
    else if (storyAdvance.isPending()) return;
    // Pointer callbacks and already queued media completions must honor the same
    // host ceiling as keyboard/Auto, including the final event before pagehide.
    if (audioActivity.current.hostActivity !== 'active') return;
    if (sessionRead.isPending() || content.kind === 'title' && saveOperation === 'busy') return;
    if (source === 'system' && intent.kind === 'primary' && (artworkView || preferencesOpen || readingMenuOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen)) {
      deferredMenuCompletion.current = { stateHash: snapshot.runtimeStateHash, hostHash: snapshot.runtimeHostSnapshotHash };
      return;
    }
    if (artworkView || preferencesOpen) return;
    // History is a read-only interaction until a reader explicitly chooses a
    // recorded row. Queued/background toolbar actions cannot move its story.
    if (historyPanelOpen && intent.kind !== 'history-back-to') return;
    if ((savePanelOpen || historyPanelOpen || additionalContentOpen || customPageOpen) && (intent.kind === 'primary' || intent.kind === 'select-choice')) return;
    if (readingMenuOpen) {
      if (intent.kind === 'back' || intent.kind === 'forward') setReadingMenuOpen(false);
      else return;
    }
    if (content.kind === "title" && intent.kind === "primary" && recoveryStore !== undefined) {
      if (recoveryOperation === "scanning") return;
      if (recoveryCandidate !== null || recoveryOperation === "error") {
        setNewStoryConfirmation(true);
        return;
      }
    }
    setLastInputSource(source);
    if ((intent.kind === "primary" || intent.kind === "select-choice")
      && source !== "lifecycle" && source !== "system"
      && !galAdvanceInputEnabledV1(settingsApplication, source)) {
      setLastInputAccepted(false);
      return;
    }
    if (intent.kind === 'primary' && playbackAdvance.busy && source !== 'system' && source !== 'lifecycle') {
      // A key/gamepad takeover stops the uncommitted batch first, just like
      // the visible stop button. Do not synchronously repeat a long advance.
      playbackAdvance.cancel(); stopSkip(); setAutoEnabled(false); setAutoPlayback('off'); setLastInputAccepted(false); return;
    }
    // Reading another screen is not a request to leave Auto or change story.
    // Check input permission first; an ignored input must not change its mode.
    if (intent.kind === 'primary' && (content.kind === 'dialogue' || content.kind === 'narration') && textReady && reading.nextPage()) {
      stopSkip(); setLastInputAccepted(false); return;
    }
    if (source !== "system") {
      setAutoEnabled(false);
      setAutoPlayback("off");
      stopSkip();
    }
    if (intent.kind === "primary" && (content.kind === "dialogue" || content.kind === "narration") && !textReady) {
      setTextRevealBypassed(true);
      setTextReady(true);
      setLastInputAccepted(false);
      return;
    }
    if(sceneRange&&intent.kind==='primary'&&lineTextId===sceneRange.endTextId){
      setRangeCompleted(true);
      setLastInputAccepted(false);
      return;
    }
    if (intent.kind === "primary" && settingsApplication.advance.waitForVoice && voicePlaying && !delayedVoice && !voiceSpansNextLine && !sceneRange) {
      setLastInputAccepted(false);
      return;
    }
    setLastInputAccepted(true);
    if (intent.kind === 'primary' && content.kind === 'ending' && liveState.current.replaySession !== null) { exitSceneReplay(); return; }
    if (intent.kind === 'primary' && source !== 'system' && source !== 'lifecycle' && storyAdvance.tryStart()) return;
    if (intent.kind === 'back' || intent.kind === 'forward' || intent.kind === 'history-back-to') {
      const current = liveState.current, next = dispatchPlayerCoreIntentV1(current, project, intent);
      if (next.historySession?.cursor !== current.historySession?.cursor) restartVoice();
      setState(next); return;
    }
    if (content.kind === "choice" && intent.kind === "select-choice") { const index = content.options.findIndex(option => option.optionId === intent.optionId); if (index >= 0) captureChoiceFeedback(index); }
    if(intent.kind==='restart'||intent.kind==='primary'&&content.kind==='title')setReadingEventTimeline({});
    setState((current) => dispatchPlayerCoreIntentV1(current, project, intent));
  }, [captureChoiceFeedback, sessionRead.isPending, artworkView, content.kind, project, recoveryCandidate, recoveryOperation, recoveryStore, saveOperation, settingsApplication, stopSkip, textReady, voicePlaying, delayedVoice, voiceSpansNextLine, preferencesOpen, readingMenuOpen, historyPanelOpen, savePanelOpen, additionalContentOpen, customPageOpen, snapshot.runtimeStateHash, snapshot.runtimeHostSnapshotHash, reading, playbackAdvance.busy, playbackAdvance.cancel, restartVoice, exitSceneReplay, editorPreview,sceneRange,rangeFrozen,lineTextId]);
  useEffect(() => {
    if (hostActivity !== 'active' || artworkView || preferencesOpen || readingMenuOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || !deferredMenuCompletion.current) return;
    const completion = deferredMenuCompletion.current;
    deferredMenuCompletion.current = null;
    // A load or history navigation must not complete a different pending effect.
    if (snapshot.status === 'waiting-effect' && completion.stateHash === snapshot.runtimeStateHash && completion.hostHash === snapshot.runtimeHostSnapshotHash) applyIntent({ kind: 'primary' }, 'system');
  }, [artworkView, hostActivity, preferencesOpen, readingMenuOpen, historyPanelOpen, savePanelOpen, additionalContentOpen, customPageOpen, snapshot.status, snapshot.runtimeStateHash, snapshot.runtimeHostSnapshotHash, applyIntent]);

  useEffect(() => {
    if (initializedProjectHash.current === executableProjectHash) return;
    initializedProjectHash.current = executableProjectHash;
    autoSavedSceneIdentities.current.clear();
    consumedCheckpointCandidates.current = new WeakSet();
    lastRecoveryProgressKey.current = null;
    replayPlaybackReturn.current = null;
    additionalContentPlaybackReturn.current = null;
    setReadingEventTimeline({});
    setConditionalEpoch(n=>n+1);setState(createLocalizedPlayerCore(project, settingsApplication.history, !editorPreview));
    setReadingMenuOpen(false); setArtworkView(false); setPendingRead(null); deferredMenuCompletion.current = null;
    setPreferencesOpen(false);
    setMediaErrors([]);
    setMediaGeneration(0);
    setSilentReading(false); setAudioAttempts({});
    setSelectedChoiceIndex(0);
    setLastInputSource("lifecycle");
    setLastInputAccepted(true);
    setVoicePlaying(false);
    setAutoEnabled(false);
    setAutoPlayback("off");
    setHistoryPanelOpen(false);
    setSkipMode(null);
    setSkipActivation(canonicalPlaybackPolicy.skip.defaultActivation);
    setSkipSpeed(canonicalPlaybackPolicy.skip.defaultSpeed);
  }, [executableProjectHash]);

  useEffect(() => {
    setState((current) => configurePlayerCoreHistoryPolicyV1(current, settingsApplication.history));
  }, [settingsApplication.history]);

  useEffect(() => {
    const projectId = project.manifest.projectId;
    const generation = ++recoveryGeneration.current;
    setNewStoryConfirmation(false);
    setRecoveryCandidate(null);
    setRecoveryErrorAction(null);
    if (recoveryStore === undefined) {
      setRecoveryOperation("idle");
      setRecoveryMessage("恢复存储不可用");
      return;
    }
    setRecoveryOperation("scanning");
    setRecoveryMessage("正在检查恢复记录…");
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (settled || generation !== recoveryGeneration.current) return;
      settled = true;
      setRecoveryOperation("error");
      setRecoveryMessage("恢复检查超时，可重新检查或确认开始新故事；旧记录尚未修改");
      setRecoveryErrorAction("clear");
    }, 8000);
    void recoveryStore.read(projectId).then((candidate) => {
      if (settled || generation !== recoveryGeneration.current || recoveryContext.current.projectId !== projectId || recoveryContext.current.store !== recoveryStore) return;
      settled = true;
      window.clearTimeout(timeout);
      setRecoveryCandidate(candidate);
      setRecoveryOperation(candidate === null ? "idle" : "available");
      setRecoveryMessage(candidate === null ? "没有待恢复进度" : "发现上次未完成的安全进度");
    }).catch(() => {
      if (settled || generation !== recoveryGeneration.current) return;
      settled = true;
      window.clearTimeout(timeout);
      if (recoveryContext.current.projectId !== projectId || recoveryContext.current.store !== recoveryStore) return;
      setRecoveryOperation("error");
      setRecoveryMessage("恢复记录损坏，已与正式存档隔离");
      setRecoveryErrorAction("clear");
    });
    return () => { recoveryGeneration.current++; window.clearTimeout(timeout); };
  }, [project.manifest.projectId, recoveryStore, recoveryScanAttempt]);

  useEffect(() => {
    setPendingRead(null);
    setSavePage(editorPreview?.initialSavePosition?.page ?? 0);
    setSaveView(saveLookSample?.kind ?? editorPreview?.initialSavePosition?.view ?? "manual");
    setPendingOverwrite(null);
    setSaveOperation("idle");
    setSaveMessage("请选择槽位");
    setSaveFeedback(null);
  }, [refreshSaveSlots, saveLookSample?.kind, editorPreview?.initialSavePosition?.view, editorPreview?.initialSavePosition?.page]);

  useEffect(() => {
    if (snapshot.sceneReplay.active || saveCoordinator === undefined || saveStore === undefined || hostActivity !== "active" || snapshot.identities.buildId === null || state.runtimeState === null ||
        !worldPlayerAutoSaveAllowedV1(snapshot.status, snapshot.presentation.kind)) return;
    const sceneIdentity = worldPlayerSaveSceneIdentityV1(snapshot.identities.buildId, state.runtimeState.cursor.sceneId);
    if (autoSavedSceneIdentities.current.has(sceneIdentity)) return;
    autoSavedSceneIdentities.current.add(sceneIdentity);
    const capturedState = state;
    const capturedSnapshot = snapshot;
    const prepared = { preview: captureSavePreview(project.manifest.projectId, state.runtimeState.cursor.sceneId, snapshot.runtimeStateHash), savedAt: now() };
    void saveCoordinator.writeAuto(project.manifest.projectId, sceneIdentity, async (slotId) => { await persistCurrentSlot("auto", slotId, capturedState, capturedSnapshot, prepared); }).then(async (result) => {
      if (!sessionRunner.active || saveContext.current.projectId !== project.manifest.projectId || saveContext.current.store !== saveStore) return;
      await refreshSaveSlots(true);
      if(!sessionRunner.active)return;
      if (result.status === "written") {
        setSaveFeedback("进度已自动保存");
        setBackgroundSaveFailure(current => current?.kind === "auto" ? null : current);
      }
    }).catch(() => {
      if (!sessionRunner.active || saveContext.current.projectId !== project.manifest.projectId || saveContext.current.store !== saveStore) return;
      setBackgroundSaveFailure({ kind: "auto", message: "自动保存失败，原存档保持不变。可以手动保存当前进度，或继续阅读。" });
    });
  }, [hostActivity, persistCurrentSlot, project.manifest.projectId, refreshSaveSlots, saveCoordinator, saveStore, snapshot, state, captureSavePreview, now]);

  useEffect(() => {
    if (snapshot.sceneReplay.active || saveCoordinator === undefined || saveStore === undefined || hostActivity !== "active" || snapshot.identities.buildId === null) return;
    // A checkpoint is reached before the next visible sentence is evaluated.
    const checkpointEventUsage=readingEvents.previousUsage;
    for (const candidate of [...state.checkpointSaveCandidates, ...state.deferredCheckpointSaveCandidates]) {
      const buildId = candidate.buildId;
      if (consumedCheckpointCandidates.current.has(candidate)) continue;
      consumedCheckpointCandidates.current.add(candidate);
      void saveCoordinator.writeCheckpoint(project.manifest.projectId, buildId, candidate.stepId, async (slotId) => {
        const assertOwner = () => { if (!sessionRunner.active || saveContext.current.projectId !== project.manifest.projectId || saveContext.current.store !== saveStore) throw new DOMException("Checkpoint scope closed", "AbortError"); };
        assertOwner();
        const created = "historySession" in candidate
          ? (await sessionRunner.run({ kind: "save", source: { artifacts: state.artifacts, historySession: candidate.historySession, runtimeState: candidate.historySession.checkpoints[candidate.historySession.cursor]!.state, replaySession: null } })).result
          : { ok: true as const, serialized: candidate.serializedSessionSave, artifactHash: candidate.artifactHash };
        assertOwner();
        const sceneIndex = project.scenes.findIndex((scene) => scene.id === candidate.sceneId);
        const scene = project.scenes[sceneIndex];
        if (scene === undefined) throw new Error("WORLD_PLAYER_SAVE_SCENE_MISSING");
        const scenePath = project.chapters.flatMap((chapter) => chapter.scenePaths)[sceneIndex];
        const chapter = scenePath === undefined ? undefined : project.chapters.find((item) => item.scenePaths.includes(scenePath));
        // Checkpoints are non-visible interpreter boundaries. A later sentence
        // must never be attached to that older exact session.
        const captured = { metadata: { status: "unavailable", reason: "capture-unavailable" } as WorldPlayerSavePreviewV2, blob: undefined };
        assertOwner();
        await saveStore.write(createWorldPlayerSaveSlotV3({
          kind: "checkpoint", slotId, projectId: project.manifest.projectId, buildId, savedAtEpochMilliseconds: now(), title: snapshot.title,
          chapterId: chapter?.id ?? null, chapterTitle: chapter?.title ?? null, sceneId: candidate.sceneId, sceneTitle: scene.title,
          route: null, customMetadata: Object.keys(checkpointEventUsage).length?{readingEventUsage:checkpointEventUsage}:{}, preview: captured.metadata, presentationKind: snapshot.presentation.kind,
          runtimeStateHash: candidate.runtimeStateHash, sessionArtifactHash: created.artifactHash,
          serializedSessionSave: created.serialized, checkpointStepId: candidate.stepId
        }), captured.blob);
      }).then(async () => {
        if (!sessionRunner.active || saveContext.current.projectId !== project.manifest.projectId || saveContext.current.store !== saveStore) return;
        await refreshSaveSlots(true);
        if (!sessionRunner.active) return;
        setSaveFeedback("剧情检查点已保存");
        setBackgroundSaveFailure(current => current?.kind === "checkpoint" ? null : current);
      }).catch(() => {
        if (!sessionRunner.active || saveContext.current.projectId !== project.manifest.projectId || saveContext.current.store !== saveStore) return;
        setBackgroundSaveFailure({ kind: "checkpoint", message: "剧情检查点保存失败，旧检查点保持不变。可以手动保存当前进度，或继续阅读。" });
      });
    }
  }, [captureSavePreview, hostActivity, now, project, refreshSaveSlots, saveCoordinator, saveStore, sessionRunner, snapshot, state.artifacts, state.checkpointSaveCandidates, state.deferredCheckpointSaveCandidates, state.runtimeState, readingEvents.previousUsage]);

  useEffect(() => () => {
    if (recoveryWritePending.current !== null) {
      clearTimeout(recoveryWritePending.current.timer);
      recoveryWritePending.current.controller.abort();
    }
  }, [recoveryCoordinator, project.manifest.projectId]);

  useEffect(() => {
    if (snapshot.sceneReplay.active || recoveryCoordinator === undefined || recoveryStore === undefined || recoveryWritePending.current?.coordinator === recoveryCoordinator || memoryWritePending.current === recoveryCoordinator || hostActivity !== "active" || state.runtimeState === null ||
        snapshot.identities.buildId === null || snapshot.runtimeStateHash === null || !saveBoundaryAllowed || recoveryCandidate !== null ||
        !["idle", "ready", "loaded"].includes(recoveryOperation) || lastRecoveryProgressKey.current === recoveryProgressKey) return;
    const projectId = project.manifest.projectId, runtimeState = state.runtimeState;
    const scenePlayback=captureScenePlayback(state);
    lastRecoveryProgressKey.current = recoveryProgressKey;
    const generation = recoveryGeneration.current;
    const current = () => generation === recoveryGeneration.current && recoveryContext.current.projectId === projectId && recoveryContext.current.store === recoveryStore;
    let timedOut = false;
    const pending = { coordinator: recoveryCoordinator, controller: new AbortController(), timer: setTimeout(() => {
      if (!current()) return;
      timedOut = true;
      setRecoveryOperation("error");
      setRecoveryMessage("恢复保护保存超时，存储操作仍未结束。剧情可继续；请勿关闭游戏，可尝试手动保存。重试不会重复排队。");
      setRecoveryErrorAction("retry");
    }, 8000) };
    recoveryWritePending.current = pending;
    void recoverySessionRunner.run({ artifacts: state.artifacts, historySession: state.historySession, runtimeState, replaySession: state.replaySession }, pending.controller.signal).then(async created => {
      if (!current()) return;
      const record = createWorldPlayerRecoveryRecordV1({
        projectId, buildId: runtimeState.buildId, savedAtEpochMilliseconds: now(), title: snapshot.title,
        sceneId: runtimeState.cursor.sceneId, presentationKind: snapshot.presentation.kind,
        runtimeStateHash: snapshot.runtimeStateHash!, sessionArtifactHash: created.artifactHash, serializedSessionSave: created.serialized,
        ...(savedEventUsage?{readingEventUsage:savedEventUsage}:{}),...(scenePlayback?{scenePlayback}:{})
      });
      await recoveryCoordinator.write(record);
      if (!current()) return;
      // A late physical success is real, but must not silently dismiss the timeout warning.
      if (timedOut) {
        lastRecoveryProgressKey.current = null;
        setRecoveryMessage("先前的恢复点已保存，但不一定包含最新进度。请重试恢复保护以保存当前进度。");
        setRecoveryOperation("error");
        setRecoveryErrorAction("retry");
        return;
      }
      setRecoveryOperation("ready");
      setRecoveryMessage("当前进度已写入独立恢复区");
      setRecoveryErrorAction(null);
    }).catch((error: unknown) => {
      if (!current()) return;
      lastRecoveryProgressKey.current = null;
      setRecoveryOperation("error");
      setRecoveryMessage(error instanceof RecoverySessionError
        ? "恢复保护后台校验失败，旧恢复点和正式存档保持不变；可重试或手动保存。"
        : typeof error === "object" && error !== null && "name" in error && error.name === "QuotaExceededError"
        ? "设备存储空间不足，恢复保护未写入。旧恢复点和正式存档保持不变；请释放空间后重试，不要清除本游戏的网站数据。"
        : "恢复保护写入失败，旧恢复点和正式存档保持不变");
      setRecoveryErrorAction("retry");
    }).finally(() => {
      clearTimeout(pending.timer);
      if (recoveryWritePending.current === pending) recoveryWritePending.current = null;
      // Serialize only the newest live state after IO settles, not every skipped line.
      if (recoveryContext.current.store === recoveryStore) setRecoveryWriteRevision(revision => revision + 1);
    });
  }, [hostActivity, now, project.manifest.projectId, recoveryCandidate, recoveryCoordinator, recoveryOperation, recoveryStore, recoverySessionRunner, recoveryWriteRevision, saveBoundaryAllowed, snapshot, state, recoveryProgressKey, savedEventUsage]);

  useEffect(() => {
    if (memoryPressureRequest === undefined) { setMemoryPressureStatus("idle"); setMemoryPressureMessage(""); return; }
    setHandledMemorySerial(memoryPressureRequest.serial);
    setAutoEnabled(false); setAutoPlayback("off"); stopSkip();
    let active = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const fail = (message: string) => { if (active) { setMemoryPressureStatus("error"); setMemoryPressureMessage(message); } };
    try {
      onReleaseIdleResources?.();
      if (recoveryCoordinator !== undefined && (memoryWritePending.current === recoveryCoordinator || recoveryWritePending.current?.coordinator === recoveryCoordinator)) {
        fail("上次恢复点保存仍未结束，未继续排队。回滚历史不变，可先手动保存。"); return;
      }
      const protectedState = liveState.current;
      const scenePlayback=captureScenePlayback(protectedState);
      const retainedBackSteps = memoryPressureRequest.level === 'critical' ? 64 : 128;
      if (protectedState.artifacts === null || protectedState.historySession === null || protectedState.replaySession !== null ||
          !['presenting', 'waiting-choice', 'ended'].includes(protectedState.status) || protectedState.historySession.cursor <= retainedBackSteps) {
        setMemoryPressureStatus("released"); setMemoryPressureMessage("已请求释放闲置资源；当前进度和回滚窗口保持不变。");
        return;
      }
      if (recoveryCoordinator === undefined || recoveryStore === undefined || !saveBoundaryAllowed || snapshot.sceneReplay.active || recoveryCandidate !== null) {
        fail("闲置资源已处理，但当前无法保护恢复点，回滚历史保持不变。可先手动保存。"); return;
      }
      if (snapshot.identities.buildId === null || snapshot.runtimeStateHash === null || protectedState.runtimeState === null) throw Error('Cannot protect current state');
      setMemoryPressureStatus("protecting"); setMemoryPressureMessage("内存保护：正在整理并保存恢复点，暂不收缩历史。");
      timeout = setTimeout(() => { fail("恢复点保存超时，回滚历史未收缩。请检查存储后重试。"); active = false; controller.abort(); }, 8000);
      memoryWritePending.current = recoveryCoordinator;
      void runForegroundSessionTask({ kind: 'protect', state: protectedState, retainedBackSteps }, controller.signal).then(async reply => {
        if (!active || reply.kind !== 'protect') return;
        if (liveState.current !== protectedState) { setMemoryPressureStatus('deferred'); setMemoryPressureMessage('进度已改变，已跳过本次历史收缩。可重新执行内存保护。'); return; }
        const created = reply.result;
        const record = createWorldPlayerRecoveryRecordV1({ projectId: project.manifest.projectId, buildId: protectedState.runtimeState!.buildId,
          savedAtEpochMilliseconds: now(), title: snapshot.title, sceneId: protectedState.runtimeState!.cursor.sceneId,
          presentationKind: snapshot.presentation.kind, runtimeStateHash: snapshot.runtimeStateHash!,
          sessionArtifactHash: created.artifactHash, serializedSessionSave: created.serialized, ...(savedEventUsage?{readingEventUsage:savedEventUsage}:{}),...(scenePlayback?{scenePlayback}:{}) });
        await recoveryCoordinator.write(record);
        if (!active) return;
        clearTimeout(timeout);
        if (liveState.current !== protectedState) { setMemoryPressureStatus("deferred"); setMemoryPressureMessage("进度已改变，已跳过本次历史收缩。可重新执行内存保护。"); return; }
        // Preserve live artifacts, host identity and replay entries; only install
        // the worker's history proposal and the same Core playback reset.
        setState({ ...protectedState, historySession: created.historySession, schedulerSession: null, playback: created.playback });
        setMemoryPressureStatus("protected");
        setMemoryPressureMessage("恢复点已保存，较早历史已转为只读归档；当前句和正式存档不变。自动播放已停止。");
      }).catch(error => { clearTimeout(timeout); fail(error instanceof ForegroundSessionError ? '内存保护后台整理失败，回滚历史与正式存档保持不变。可重试。' : "恢复点保存失败，回滚历史未收缩，正式存档保持不变。可重试。"); })
        .finally(() => {
          clearTimeout(timeout);
          if (memoryWritePending.current === recoveryCoordinator) memoryWritePending.current = null;
          if (recoveryContext.current.projectId === project.manifest.projectId && recoveryContext.current.store === recoveryStore) setRecoveryWriteRevision(revision => revision + 1);
        });
    } catch { fail("内存保护未完成，回滚历史保持不变。可重试或手动保存。"); }
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
    // A request is a transaction for one exact state, not a reaction to every story step.
  }, [memoryPressureRequest, memoryPressureRetry, project, recoveryCoordinator, recoveryStore]);

  useLayoutEffect(() => {
    setNativeRevealReadyKey(nativeRevealIdentity);
    const readingRestored = lastReadingReveal.current !== readingResume.revealSerial;
    const replayRestored = lastReplayReadingReveal.current !== replayReadingReturn.revealSerial ? replayReadingReturn.restoredReveal : null;
    lastReadingReveal.current = readingResume.revealSerial; lastReplayReadingReveal.current = replayReadingReturn.revealSerial;
    if (readingRestored || replayRestored?.complete || presentedText === "" || textRevealDuration === 0) {
      setTextRevealBypassed(true);
      setTextRevealOffset(0);
      setTextReady(true);
      return;
    }
    // Only an exact in-memory replay return restores elapsed reveal progress.
    // Map the fraction if the player changed reveal speed during the replay.
    const offset = replayRestored && replayRestored.duration > 0 ? Math.min(textRevealDuration, Math.max(0, textRevealDuration * replayRestored.elapsed / replayRestored.duration)) : 0;
    textRevealClock.current = { startedAt: performance.now(), offset };
    setTextRevealBypassed(false);
    setTextRevealOffset(offset);
    setTextReady(false);
    const timer = window.setTimeout(() => setTextReady(true), textRevealDuration - offset);
    return () => window.clearTimeout(timer);
  }, [presentedText, presentedTextId, readingPresentationCursor, textRevealDuration, readingResume.revealSerial, replayReadingReturn.revealSerial, liveReadingTiming?.value?.replay, nativeRevealIdentity]);

  const readingPlaybackCommands=useRef({key:"",complete:0,bottom:0});
  useLayoutEffect(()=>{
    const playback=nativeReadingMotionTest?.playback;
    if(!playback || !editorPreview?.readingObject?.readingEnsemblePhase || !nativeReadingPlaybackKey){readingPlaybackCommands.current={key:"",complete:0,bottom:0};return;}
    if(readingPlaybackCommands.current.key!==nativeReadingPlaybackKey)readingPlaybackCommands.current={key:nativeReadingPlaybackKey,complete:0,bottom:0};
    const previous=readingPlaybackCommands.current;
    if(playback.complete>previous.complete){setTextRevealBypassed(true);setTextReady(true);}
    if(playback.bottom>previous.bottom && reading.element.current){reading.element.current.scrollTop=reading.element.current.scrollHeight;reading.measure();}
    readingPlaybackCommands.current={key:nativeReadingPlaybackKey,...playback};
  },[nativeReadingPlaybackKey,nativeReadingMotionTest?.playback?.complete,nativeReadingMotionTest?.playback?.bottom]);
  useEffect(()=>{
    if(!nativeReadingMotionTest?.playback || !editorPreview?.readingObject?.readingEnsemblePhase || !editorPreview.layoutVariablePreviewToken)return;
    window.parent.postMessage({kind:"world-reading-playback-status",token:editorPreview.layoutVariablePreviewToken,projectId:project.manifest.projectId,value:{line:nativeReadingMotionTest.line,serial:nativeReadingMotionTest.serial,ready:naturalReadingMotionState.ready,unread:!naturalReadingMotionState.read,auto:naturalReadingMotionState.auto,duration:textRevealDuration}},"*");
  },[nativeReadingPlaybackKey,naturalReadingMotionState.ready,naturalReadingMotionState.read,naturalReadingMotionState.auto,textRevealDuration,editorPreview?.layoutVariablePreviewToken]);

  useEffect(() => {
    if (!autoEnabled) return;
    const stopReason = snapshot.playback.stopReason;
    if (stopReason !== null && stopReason !== "storyBoundary" && stopReason !== "budget" && !(stopReason === "effect" && stage.video?.awaited === true)) {
      setAutoEnabled(false);
      setAutoPlayback("stopped");
      return;
    }
    if (sessionRead.pending || hostActivity !== "active" || artworkView || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || readingMenuOpen) {
      setAutoPlayback("suspended");
      return;
    }
    if (snapshot.status === "waiting-effect" && stage.video?.awaited === true && canonicalPlaybackPolicy.auto.video === "wait-for-end") {
      setAutoPlayback("waiting-video");
      return;
    }
    if(content.kind === 'wait'){setAutoPlayback('waiting');return;}
    if (snapshot.status !== "presenting" || (content.kind !== "dialogue" && content.kind !== "narration")) {
      setAutoEnabled(false);
      setAutoPlayback("stopped");
      return;
    }
    if (stageImagesPending) { setAutoPlayback("suspended"); return; }
    if (!textReady) {
      setAutoPlayback("waiting-text");
      return;
    }
    if (reading.unread) { setAutoPlayback('waiting-reading'); return; }

    const voice = voiceSpansNextLine ? undefined : audioElements.current.get("voice");
    const readableUnits = Array.from(content.text).length;
    const policy = {
      schemaVersion: 1 as const,
      mode: "auto" as const,
      skipActivation: null,
      speed: "normal" as const,
      stopInstructionIds: buildStopInstructionIds,
      unavailableEffectDescriptorIds: [],
      instantInstructionBudget: canonicalPlaybackPolicy.auto.instantInstructionBudget,
      autoTiming: {
        baseDelayMilliseconds: canonicalPlaybackPolicy.auto.baseDelayMilliseconds,
        millisecondsPerReadableUnit: readingMillisecondsPerUnit(readingPace, canonicalPlaybackPolicy.auto.millisecondsPerReadableUnit),
        readableUnits,
        // The host clock waits for actual ended/error before invoking the core scheduler.
        voiceDurationMilliseconds: 0,
        voiceTailMilliseconds: 0
      }
    };
    const delay = policy.autoTiming.baseDelayMilliseconds + policy.autoTiming.millisecondsPerReadableUnit * readableUnits;
    setAutoPlayback(voice?.dataset.shouldPlay === "true" && !voice.ended && !voice.error && voice.dataset.voiceCompleted !== "true" && voice.dataset.voiceFailed !== "true" ? "waiting-voice" : "waiting");
    return startPlayerAutoClock(voice, delay, canonicalPlaybackPolicy.auto.voiceTailMilliseconds, () => {
      setAutoPlayback("advancing");
      if (!playbackAdvance.tryStart(policy)) setState((current) => schedulePlayerCorePlaybackV1(current, policy));
    });
  }, [sessionRead.pending, artworkView, autoEnabled, autoVoiceIdentity, voiceSpansNextLine, preferencesOpen, historyPanelOpen, savePanelOpen, additionalContentOpen, customPageOpen, stageImagesPending, buildStopInstructionIds, canonicalPlaybackPolicy, content, hostActivity, snapshot.playback.stopReason, snapshot.status, stage.video, stage.audio, textReady, mediaGeneration, localizedMedia.voice?.assetId, readingMenuOpen, reading.unread, readingPace, playbackAdvance.tryStart]);

  useEffect(() => {
    if (!autoEnabled) return;
    const reason = snapshot.playback.stopReason;
    if (reason !== null && reason !== "storyBoundary" && reason !== "budget" && !(reason === "effect" && stage.video?.awaited === true)) {
      setAutoEnabled(false);
      setAutoPlayback("stopped");
    }
  }, [autoEnabled, snapshot.playback.stopReason, stage.video]);

  useEffect(() => {
    if (!skipActive || skipMode === null) return;
    // Do not cancel an awaited video or dispatch a batch while the player is away.
    if (sessionRead.pending || hostActivity !== "active" || artworkView || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || readingMenuOpen) {
      stopSkip();
      return;
    }
    if (snapshot.status === "waiting-effect" && stage.video?.awaited === true && canonicalPlaybackPolicy.skip.video === "cancel-and-continue") {
      setState((current) => dispatchPlayerCoreIntentV1(current, project, { kind: "cancel" }));
      if (skipMode === "skipRead") {
        setVideoPolicyStopReason("unreadBoundary");
        stopSkip();
      }
      return;
    }
    if (hostActivity !== "active" || snapshot.status !== "presenting") {
      stopSkip();
      return;
    }
    if (stageImagesPending) return;
    if (snapshot.playback.mode === skipMode && snapshot.playback.stopReason !== null && snapshot.playback.stopReason !== "budget") {
      stopSkip();
      return;
    }
    setTextReady(true);
    const timer = window.setTimeout(() => {
      if (skipModeCurrent.current !== skipMode) return;
      skipAwaitingDispatch.current = false;
      const policy: PlayerCorePlaybackPolicyV1 = {
        schemaVersion: 1,
        mode: skipMode,
        skipActivation,
        speed: skipSpeed,
        stopInstructionIds: buildStopInstructionIds,
        unavailableEffectDescriptorIds: [],
        instantInstructionBudget: canonicalPlaybackPolicy.skip.instantInstructionBudget,
        autoTiming: {
          baseDelayMilliseconds: 0,
          millisecondsPerReadableUnit: 0,
          readableUnits: 0,
          voiceDurationMilliseconds: 0,
          voiceTailMilliseconds: 0
        }
      };
      if (!playbackAdvance.tryStart(policy)) setState((current) => schedulePlayerCorePlaybackV1(current, policy));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sessionRead.pending, artworkView, preferencesOpen, historyPanelOpen, savePanelOpen, additionalContentOpen, customPageOpen, stageImagesPending, buildStopInstructionIds, canonicalPlaybackPolicy.skip, hostActivity, project, skipActivation, skipActive, skipMode, skipSpeed, snapshot.history?.cursor, snapshot.playback.accumulatedInstructions, snapshot.playback.executedInstructions, snapshot.playback.mode, snapshot.playback.stopReason, snapshot.status, stage.video, stopSkip, readingMenuOpen, playbackAdvance.tryStart, state, playbackOwnership]);

  useEffect(() => {
    if (!skipActive) return;
    const reason = snapshot.playback.stopReason;
    if (!skipAwaitingDispatch.current && snapshot.playback.mode === skipMode && reason !== null && reason !== "budget" && !(reason === "effect" && stage.video?.awaited === true)) stopSkip();
  }, [skipActive, skipMode, snapshot.playback.mode, snapshot.playback.stopReason, stage.video, stopSkip]);

  useEffect(() => {
    if (skipActivation !== "hold" || !skipActive) return;
    const stop = () => stopSkip();
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("keyup", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("keyup", stop);
      window.removeEventListener("blur", stop);
    };
  }, [skipActivation, skipActive, stopSkip]);

  useEffect(() => {
    setMediaErrors([]);
  }, [mediaSignature]);

  useEffect(() => {
    if (content.kind !== "choice") {
      setSelectedChoiceIndex(0);
      return;
    }
    setSelectedChoiceIndex(current => content.options[current] && !content.options[current]!.disabled ? current : Math.max(0,content.options.findIndex(option=>!option.disabled)));
  }, [content.kind, content.kind === "choice" ? JSON.stringify(content.options.map(option=>[option.optionId,option.disabled])) : ""]);

  useEffect(() => {
    // Live appearance updates must leave the author's parameter field focused.
    if (content.kind === "choice" && (!editorPreview?.readingObject || document.hasFocus())) choiceButtons.current[selectedChoiceIndex]?.focus();
  }, [content.kind, selectedChoiceIndex, editorPreview?.readingObject]);

  useEffect(() => {
    if (additionalContentOpen) {
      additionalContentWasOpen.current = true;
      if (!editorPreview || document.hasFocus()) additionalContentClose.current?.focus();
      return;
    }
    if (additionalContentWasOpen.current) {
      additionalContentWasOpen.current = false;
      const trigger = additionalContentReturnTrigger.current;
      if (trigger?.isConnected) trigger.focus();
      if (!trigger || document.activeElement !== trigger) (titleAdditionalContentTrigger.current ?? readingMenuTrigger.current ?? additionalContentTrigger.current)?.focus();
    }
    setAdditionalContentView("overview");
    setHighlightedEndingId(null);
    additionalOverviewScroll.current = 0;
    setSelectedGalleryAssetId(null);
    setAdditionalContentMediaErrors([]);
  }, [additionalContentOpen]);

  useEffect(() => {
    if (snapshot.sceneReplay.active) replayExitButton.current?.focus();
  }, [snapshot.sceneReplay.active]);

  useEffect(() => {
    const previousView = previousAdditionalContentView.current;
    if (previousView === additionalContentView) return;
    previousAdditionalContentView.current = additionalContentView;
    if (additionalContentView !== "endings") setHighlightedEndingId(null);
    if (!additionalContentOpen || customPageOpen || editorPreview && !document.hasFocus()) return;
    const panel = additionalContentPanel.current;
    const builtInNavigation = panel?.hasAttribute("data-collection-navigation") === true;
    if (panel && builtInNavigation) panel.scrollTop = additionalContentView === "overview" ? additionalOverviewScroll.current : 0;
    if (additionalContentView === "overview") {
      (previousView === "gallery" ? galleryOverviewTrigger.current
        : previousView === "replay" ? replayOverviewTrigger.current
          : previousView === "music" ? musicOverviewTrigger.current
            : endingOverviewTrigger.current)?.focus({ preventScroll: builtInNavigation });
      return;
    }
    additionalContentDetailBack.current?.focus({ preventScroll: builtInNavigation });
  }, [additionalContentOpen, customPageOpen, additionalContentView]);

  useEffect(() => {
    if (additionalContentOpen && additionalContentView === "endings" && highlightedEndingId && (!editorPreview || document.hasFocus())) {
      highlightedEndingCard.current?.focus();
    }
  }, [additionalContentOpen, additionalContentView, highlightedEndingId]);

  useEffect(() => {
    if (selectedGalleryAssetId !== null) {
      galleryPreviewWasOpen.current = true;
      galleryPreviewClose.current?.focus();
      return;
    }
    if (galleryPreviewWasOpen.current) {
      galleryPreviewWasOpen.current = false;
      const trigger = galleryPreviewTrigger.current;
      if (trigger?.isConnected) trigger.focus();
      if (!trigger || document.activeElement !== trigger) additionalContentDetailBack.current?.focus();
    }
  }, [selectedGalleryAssetId]);

  useEffect(() => {
    if (hostActivity !== "active") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || customPageOpen) return;
      if(event.key === "Tab" || event.key.startsWith("Arrow"))choiceSpacePress.current=null;
      if(event.key === "Escape" && choiceSpacePress.current){choiceSpacePress.current=null;event.preventDefault();return;}
      if (sessionRead.isPending() && event.key === 'Escape') { event.preventDefault(); cancelRead(); return; }
      if (artworkView) {
        if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && ['h', 'H', 'Escape', 'Enter', ' '].includes(event.key)) { event.preventDefault(); restoreReading(); }
        return;
      }
      if (preferencesOpen) {
        if (event.key === 'Escape') { event.preventDefault(); closePreferences(); }
        if (event.key === 'Tab') {
          if (cycleHistoryPanelFocus(preferencesPanel.current, event.shiftKey)) event.preventDefault();
        }
        return;
      }
      if (readingMenuOpen) {
        if (event.key === 'Escape') { event.preventDefault(); closeReadingMenu(); }
        if (event.key === 'Tab') {
          const buttons = [...(readingMenu.current?.querySelectorAll<HTMLElement>('button,select,summary') ?? [])].filter(control => !control.matches(':disabled') && !control.closest('[hidden]') && (!control.closest('details:not([open])') || control.tagName === 'SUMMARY'));
          if (buttons.length) { const index = buttons.indexOf(document.activeElement as HTMLElement); event.preventDefault(); buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus(); }
        }
        return;
      }
      if (additionalContentOpen) {
        if (event.key === "Escape") {
          event.preventDefault();
          if (selectedGalleryAssetId !== null) {
            setSelectedGalleryAssetId(null);
            return;
          }
          if (additionalContentView !== "overview") {
            setAdditionalContentView("overview");
            return;
          }
          closeAdditionalContent();
          return;
        }
        if (event.key === "Tab") {
          const scope = selectedGalleryAssetId !== null ? galleryPreviewClose.current?.closest("figure") : additionalContentPanel.current;
          const focusable = Array.from(scope?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), [href], audio[controls], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
          ) ?? []);
          if (focusable.length === 0) return;
          const currentIndex = focusable.indexOf(document.activeElement as HTMLElement);
          const nextIndex = event.shiftKey
            ? (currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1)
            : (currentIndex < 0 || currentIndex === focusable.length - 1 ? 0 : currentIndex + 1);
          event.preventDefault();
          focusable[nextIndex]?.focus();
        }
        return;
      }
      if (historyPanelOpen || savePanelOpen) {
        if (historyPanelOpen && event.key === 'Tab' && cycleHistoryPanelFocus(historyPanelElement.current, event.shiftKey)) event.preventDefault();
        if (event.key === "Escape") { event.preventDefault(); if (saveOperation === "busy") { backupPreparation.current?.cancel(); return; } if (pendingRead) cancelRead(); else if (historyPanelOpen) closeHistoryPanel(); else closeSavePanel(); }
        return;
      }
      if (event.key === 'Escape' && snapshot.sceneReplay.active) { event.preventDefault(); exitSceneReplay(); return; }
      if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'h' && canViewArtwork && !(event.target instanceof HTMLElement && event.target.closest('input,select,textarea,summary,[contenteditable]'))) { event.preventDefault(); showArtwork(); return; }
      const control = event.target instanceof HTMLElement ? event.target.closest('button,input,select,textarea,summary,[contenteditable],a[href],audio,video') : null;
      // Choice buttons receive real browser focus. Handle their keys before the
      // generic button guard, including native activation by a held Enter/Space.
      if (content.kind === 'choice' && (!control || choiceButtons.current.includes(control as HTMLButtonElement)) && !event.altKey && !event.ctrlKey && !event.metaKey) {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          if (content.options.length > 0) setSelectedChoiceIndex(current => nextAvailableChoice(current,event.key === 'ArrowUp' ? -1 : 1));
          return;
        }
        if (event.key === 'Enter' || event.key === ' ' || /^[1-9]$/u.test(event.key)) {
          event.preventDefault();
          // Hold-to-advance is for normal text, never an unseen branch decision.
          if (event.repeat) return;
          const option = content.options[/^[1-9]$/u.test(event.key) ? Number(event.key) - 1 : (event.key === " " || event.key === "Enter") && control ? choiceButtons.current.indexOf(control as HTMLButtonElement) : selectedChoiceIndex];
          const pending=state.runtimeState?.pendingChoice,source=option && pending?{sceneId:pending.sceneId,choiceId:pending.instructionId,optionId:option.optionId}:undefined;
          const profile=resolveWebChoiceOptionButtonStateMotion(choiceSkin?.readingObjects?.choice?.choiceButtonStateMotion,choiceSkin?.readingObjects?.choice?.choiceOptionButtonStates,source);
          // Authored held feedback uses Space release; Enter/digits and legacy choices keep instant confirmation.
          if(option && !option.disabled && event.key === " " && control instanceof HTMLButtonElement && !control.disabled && profile?.enabled && profile.states.pressed?.enabled){choiceSpacePress.current={element:control,optionId:option.optionId,key:`${snapshot.runtimeStateHash}:${readingPresentationCursor}`};return;}
          choiceSpacePress.current=null;
          if (option && !option.disabled) applyIntent({ kind: 'select-choice', optionId: option.optionId }, 'keyboard');
          return;
        }
      }
      if (event.target instanceof HTMLElement && event.target.closest('input,select,textarea,summary,[contenteditable],button:not(.player-dialogue)')) return;
      if (event.repeat && !settingsApplication.advance.allowHold || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (snapshot.sceneReplay.active) {
          exitSceneReplay();
          return;
        }
        applyIntent({ kind: "cancel" }, "keyboard");
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const selected = content.kind === "choice" ? content.options[selectedChoiceIndex] : undefined;
        applyIntent(selected === undefined ? { kind: "primary" } : { kind: "select-choice", optionId: selected.optionId }, "keyboard");
      }
    };
    const release=(event:KeyboardEvent)=>{if(event.key !== " ")return;const pending=choiceSpacePress.current;choiceSpacePress.current=null;if(!pending)return;event.preventDefault();if(!event.isComposing && !event.altKey && !event.ctrlKey && !event.metaKey && !document.hidden && pending.element.isConnected && event.target === pending.element && !pending.element.disabled && !artworkView && !preferencesOpen && !readingMenuOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen && pending.key === `${snapshot.runtimeStateHash}:${readingPresentationCursor}` && content.kind === "choice" && content.options.some(option=>option.optionId === pending.optionId))applyIntent({kind:"select-choice",optionId:pending.optionId},"keyboard");};
    const cancel=()=>{choiceSpacePress.current=null;};
    window.addEventListener("keydown", onKeyDown);window.addEventListener("keyup",release);window.addEventListener("blur",cancel);document.addEventListener("visibilitychange",cancel);
    return () => {window.removeEventListener("keydown", onKeyDown);window.removeEventListener("keyup",release);window.removeEventListener("blur",cancel);document.removeEventListener("visibilitychange",cancel);};
  }, [sessionRead.isPending, pendingRead, cancelRead, saveOperation, artworkView, canViewArtwork, restoreReading, showArtwork, preferencesOpen, closePreferences, historyPanelOpen, savePanelOpen, closeSavePanel, additionalContentOpen, customPageOpen, additionalContentView, applyIntent, closeAdditionalContent, content, exitSceneReplay, hostActivity, selectedChoiceIndex, selectedGalleryAssetId, settingsApplication.advance.allowHold, snapshot.sceneReplay.active, readingMenuOpen, closeReadingMenu, closeHistoryPanel,choiceSkin?.readingObjects?.choice?.choiceButtonStateMotion,choiceSkin?.readingObjects?.choice?.choiceOptionButtonStates,snapshot.runtimeStateHash,readingPresentationCursor,state.runtimeState?.pendingChoice]);

  const gamepadAction = useRef<(action: PlayerGamepadActionV1) => void>(() => {});
  // Keep the polling session's edge history while dispatching against the latest story.
  gamepadAction.current = (action) => {
    if (sessionRead.isPending()) { if (action === 'cancel') cancelRead(); return; }
    if (artworkView) { if (action === 'cancel' || action === 'primary') restoreReading(); return; }
    if (savePanelOpen) { if (action === 'cancel' && saveOperation !== 'busy') { if (pendingRead) cancelRead(); else closeSavePanel(); } return; }
    if (historyPanelOpen) { if (action === 'cancel') closeHistoryPanel(); return; }
    if (preferencesOpen) { if (action === 'cancel') closePreferences(); return; }
    if (readingMenuOpen) { if (action === 'cancel') closeReadingMenu(); return; }
    if (action === "previous-choice" || action === "next-choice") {
      if (content.kind === "choice") {
        const delta = action === "previous-choice" ? -1 : 1;
        setSelectedChoiceIndex((index) => nextAvailableChoice(index,delta));
        setLastInputSource("gamepad");
      }
    } else if (action === "primary") {
      const selected = content.kind === "choice" ? content.options[selectedChoiceIndex] : undefined;
      applyIntent(selected === undefined ? { kind: "primary" } : { kind: "select-choice", optionId: selected.optionId }, "gamepad");
    } else if (action === "cancel") {
      applyIntent({ kind: "cancel" }, "gamepad");
    }
  };
  useEffect(() => {
    if (hostActivity !== "active" || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen) return;
    if (typeof navigator.getGamepads !== "function") return;
    let animationFrame = 0;
    const track = createPlayerGamepadTrackerV1();
    const poll = () => {
      const gamepad = navigator.getGamepads().find((candidate) => candidate !== null && candidate.connected);
      const action = track(gamepad ? { device: `${gamepad.index}:${gamepad.id}`, frame: browserGamepadFrameV1(gamepad) } : null);
      if (action !== null) gamepadAction.current(action);
      animationFrame = requestAnimationFrame(poll);
    };
    animationFrame = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(animationFrame);
  }, [historyPanelOpen, savePanelOpen, additionalContentOpen, customPageOpen, hostActivity]);

  useEffect(() => {
    const previous = previousHostActivity.current;
    previousHostActivity.current = hostActivity;
    if (previous === hostActivity) return;
    if (hostActivity === 'suspended') setVoicePlaying(false);
    for (const element of audioElements.current.values()) {
      if (hostActivity === "suspended") {
        cancelPlayerAudioRequest(element);
        element.dataset.playerPlayback = playerAudioHasFailure(element) ? 'error' : 'suspended';
        element.pause();
      } else if (playerAudioHasFailure(element)) {
        element.dataset.playerPlayback = 'error';
        refreshAudioTransport(revision => revision + 1);
      } else if (element.dataset.shouldPlay === "true" && !element.ended && !element.error && element.dataset.voiceCompleted !== "true" && element.dataset.voiceFailed !== "true" && settingsApplication.audio.resumeAfterInterruption) {
        requestAudio(element);
      } else if (element.dataset.shouldPlay === "true") {
        element.dataset.playerPlayback = "paused-by-policy";
        refreshAudioTransport(revision => revision + 1);
      }
    }
    const video = videoElement.current;
    if (video !== null) {
      if (hostActivity === "suspended") {
        cancelPlayerMediaRequest(video);
        video.dataset.playerPlayback = "suspended";
        video.pause();
      } else if (video.dataset.shouldPlay === "true" && settingsApplication.audio.resumeAfterInterruption) {
        requestVideo(video);
      } else if (video.dataset.shouldPlay === "true") {
        video.dataset.playerPlayback = "paused-by-policy";
        refreshVideoTransport(revision => revision + 1);
      }
    }
  }, [hostActivity, requestAudio, requestVideo, settingsApplication.audio.resumeAfterInterruption]);

  useEffect(() => {
    const wasActive = previousSkipActive.current;
    previousSkipActive.current = pauseSceneMedia;
    for (const element of audioElements.current.values()) {
      if (pauseSceneMedia) {
        cancelPlayerAudioRequest(element);
        element.dataset.playerPlayback = playerAudioHasFailure(element) ? 'error' : rangeFrozen ? 'paused-by-policy' : 'skipped';
        element.pause();
      } else if (wasActive && hostActivity === "active" && element.dataset.shouldPlay === "true" && !element.ended && !element.error && element.dataset.voiceCompleted !== "true" && element.dataset.voiceFailed !== "true") {
        requestAudio(element, "resuming-after-skip");
      }
    }
  }, [hostActivity, requestAudio, pauseSceneMedia,rangeFrozen]);

  useEffect(() => () => {
    for (const element of audioElements.current.values()) {
      cancelPlayerAudioRequest(element);
      if (!element.paused) element.pause();
    }
    const video = videoElement.current;
    if (video !== null) { cancelPlayerMediaRequest(video); if (!video.paused) video.pause(); }
  }, []);

  const layoutDisabled = hostActivity !== "active" || saveOperation === "busy" || layoutVariablePending || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || readingMenuOpen || artworkView;
  const layoutVariableScope = `${project.manifest.projectId}:${hostActivity}:${preferencesOpen}:${historyPanelOpen}:${savePanelOpen}:${additionalContentOpen}:${customTrail.join("/")}:${readingMenuOpen}:${artworkView}`;
  const layoutVariableOwner = useRef(layoutVariableScope); layoutVariableOwner.current = layoutVariableScope;
  useEffect(() => () => { layoutVariableController.current?.abort(); }, [layoutVariableScope]);
  const variableActionEnabled = (component: WebLayoutComponent) => !layoutVariablePending && !storyAdvance.busy && !playbackAdvance.busy && !sessionRead.pending && (!!editorPreview && !editorPreview.readingEventStory || canApplyPlayerCoreLayoutVariablesV1(state)) && !!component.interaction && applyWebLayoutVariableActions(component.interaction, project.variables.variables, layoutVariableValues).ok;
  const runLayoutVariableAction = async (component: WebLayoutComponent, after: () => void, onCommit?: () => void) => {
    if (!component.interaction || audioActivity.current.hostActivity !== "active" || saveOperation === "busy" || layoutVariableController.current || !variableActionEnabled(component)) return;
    const calculation = planWebLayoutInteraction(component.interaction, project.variables.variables, layoutVariableValues);
    if (!calculation.ok) { setLayoutVariableMessage(calculation.message); return; }
    const sequence = calculation.sequence;
    if (!sequence.operations.length) {
      if (sequence.then === "action") { onCommit?.(); after(); }
      else setLayoutVariableMessage("");
      return;
    }
    if (editorPreview && !editorPreview.readingEventStory) {
      setLayoutPreviewValues(calculation.values); setLayoutVariableMessage(`界面试验：${calculation.summary}。剧情与存档未改变。`);
      onCommit?.();
      if (sequence.then === "action") after();
      return;
    }
    const task = new AbortController(), owner = layoutVariableOwner.current, source = liveState.current;
    layoutVariableController.current = task; setLayoutVariablePending(true); setLayoutVariableMessage(""); setAutoEnabled(false); setAutoPlayback("off"); stopSkip();
    let succeeded = false;
    try {
      const reply = await sessionRunner.run({ kind: "layout-variables", state: source, interaction: sequence, variables: project.variables.variables }, task.signal);
      const live = liveState.current;
      if (task.signal.aborted || layoutVariableController.current !== task || layoutVariableOwner.current !== owner || !sessionRunner.active || live.runtimeState !== source.runtimeState || live.historySession !== source.historySession) return;
      if (!reply.result.ok) { setLayoutVariableMessage("暂时无法执行这个操作，请稍后再试。"); return; }
      const next = { ...live, runtimeState: reply.result.patch.runtimeState, historySession: reply.result.patch.historySession, schedulerSession: null, playback: reply.result.patch.playback };
      liveState.current = next; setState(next); setLayoutVariableMessage(""); succeeded = true;
    } catch {
      if (!task.signal.aborted) setLayoutVariableMessage("此操作暂未完成，请重试。");
    } finally {
      if (layoutVariableController.current === task) { layoutVariableController.current = null; setLayoutVariablePending(false); }
    }
    if (succeeded) {
      onCommit?.();
      if (sequence.then === "action") after();
    }
  };
  const showPlaybackRecovery = !layoutDisabled && !skipActive && !storyAdvance.busy && !storyAdvance.error && !playbackAdvance.busy && !playbackAdvance.error && visibleMediaErrors.length === 0 && stage.missingAssetIds.length === 0 && (interruptedAudio || interruptedVideo);
  const layoutActionEnabled = (action: WebLayoutAction) => {
    if (action === "start") return content.kind === "title" && recoveryOperation !== "scanning";
    if (action === "load") return saveStore !== undefined && !snapshot.sceneReplay.active;
    if (action === "save") return saveStore !== undefined && saveBoundaryAllowed && !snapshot.sceneReplay.active;
    if (action === "credits") return hasWebCredits(credits);
    if (webLayoutIsCollectionAction(action)) return !snapshot.sceneReplay.active && (action !== "currentEnding" || currentEndingRecorded);
    if (action === "artwork") return canViewArtwork;
    return true;
  };
  useEffect(()=>{if(customPageOpen&&!activeCustomPage)closeCustomPages();},[customPageOpen,activeCustomPage?.id,closeCustomPages]);
  const navigationEnabled=(navigation:WebLayoutNavigation)=>navigation.kind==='back'?customPageOpen:customPages.some(p=>p.id===navigation.pageId&&p.layout.enabled);
  const navigateLayout=(navigation:WebLayoutNavigation,trigger:HTMLButtonElement,_source:"pointer"|"touch"|"keyboard")=>{
    if(hostActivity!=="active"||saveOperation==="busy"||!navigationEnabled(navigation))return;
    if(!customPageOpen)customPageTrigger.current=trigger;
    setAutoEnabled(false);setAutoPlayback("off");stopSkip();
    if(navigation.kind==='back'&&customTrail.length<=1){closeCustomPages();return;}
    setCustomTrail(trail=>webCustomPageTrail(trail,navigation,customPages));
  };
  const openLayoutCollection = (action: WebLayoutCollectionAction, trigger: HTMLElement) => {
    if (!additionalContentOpen) openAdditionalContent(trigger);
    if (additionalContentView === "overview") additionalOverviewScroll.current = additionalContentPanel.current?.scrollTop ?? 0;
    setSelectedGalleryAssetId(null);
    setHighlightedEndingId(action === "currentEnding" ? currentEndingId : null);
    setAdditionalContentView(WEB_LAYOUT_COLLECTION_VIEWS[action]);
  };
  const layoutAction = (action: WebLayoutAction, trigger: HTMLButtonElement, source: "pointer" | "touch" | "keyboard",fromCustom=false) => {
    if (hostActivity!=="active"||saveOperation==="busy"||layoutVariablePending||!fromCustom&&layoutDisabled||!layoutActionEnabled(action)) return;
    trigger.focus({ preventScroll: true });
    if (action === "start") applyIntent({ kind: "primary" }, source);
    else if (action === "save" || action === "load") openSavePanel(action, trigger);
    else if (action === "preferences") { infoTrigger.current = trigger; stopSkip(); setInfoView("preferences"); setPreferencesOpen(true); }
    else if (action === "credits") openCredits();
    else if (webLayoutIsCollectionAction(action)) openLayoutCollection(action, (fromCustom ? customPageTrigger.current : null) ?? trigger);
    else if (action === "artwork") showArtwork();
    else if (action === "history") { historyDialogTrigger.current = trigger; setReadingMenuOpen(false); setHistoryPanelOpen(true); }
    else if (action === "menu") { readingMenuReturnTrigger.current = trigger; stopSkip(); setReadingMenuOpen(true); }
  };
  const emitReadingButton=(component:WebLayoutComponent)=>{
    if(layoutSurface==='reading'&&skin?.layout?.reading.components.some(button=>button.kind==='button'&&button.id===component.id)){
      emitPerformanceEvent({kind:'button',pageId:'reading',componentId:component.id});
    }
  };
  const inlineLayoutComponents = <PlayerLayoutComponents rows={choicePageRows ?? componentLayout?.components} containers={componentLayout?.containers} inline scope={layoutSurface} media={mediaAssets} disabled={layoutDisabled} onAction={layoutAction} onNavigate={navigateLayout} navigationEnabled={navigationEnabled} onDirectButtonAction={emitReadingButton} onVariableAction={(component, trigger, source) => { void runLayoutVariableAction(component, () => component.navigation?navigateLayout(component.navigation,trigger,source):layoutAction(component.action, trigger, source),()=>emitReadingButton(component)); }} variableActionEnabled={variableActionEnabled} actionEnabled={layoutActionEnabled} variableValues={layoutVariableValues} statePreview={editorPreview?.layoutComponentState} buttonImages={skin?.images?.buttons} buttonFrame={skin?.template?.frames.buttons} reducedMotion={settingsApplication.accessibility.reduceMotion || reducedReadingMotion || editorPreview?.layoutMotionPaused} />;
  const endingActionBlocked = hostActivity !== "active" || saveOperation === "busy" || preferencesOpen || savePanelOpen || additionalContentOpen || customPageOpen || historyPanelOpen || readingMenuOpen;
  const readingMediaSurface = content.kind === 'dialogue' || content.kind === 'narration';
  const hasMediaFailure = stage.missingAssetIds.length > 0 || visibleMediaErrors.length > 0 || readingMediaSurface && stageImageError;
  usePlayerTimedWait(content.kind === 'wait' ? `${project.manifest.projectId}:${snapshot.runtimeStateHash}` : null,content.kind === 'wait' ? content.durationMilliseconds : 0,
    !layoutDisabled && !skipActive && !hasMediaFailure && !stageImagesPending && !storyAdvance.busy && !playbackAdvance.busy && !sessionRead.pending && !storyAdvance.error && !playbackAdvance.error,
    ()=>setState(current=>current.runtimeState===state.runtimeState && current.currentEvent===state.currentEvent && current.currentEvent?.kind==='wait' ? dispatchPlayerCoreIntentV1(current,project,{kind:'primary'}) : current));

  const hasMediaProblem = hasMediaFailure || delayedAudio.length > 0;
  const hasRecoveryProblem = content.kind !== 'title' && recoveryStore !== undefined && !snapshot.sceneReplay.active && (recoveryCandidate !== null || recoveryOperation === 'error');
  const hasProgressProblem = content.kind !== 'title' && !snapshot.sceneReplay.active && (hasRecoveryProblem || backgroundSaveFailure !== null);
  const hasReadingProblem = hasProgressProblem || readingMediaSurface && hasMediaProblem;
  const openCurrentProgressSave = () => {
    if (hostActivity !== 'active' || saveOperation === 'busy' || !saveBoundaryAllowed || !saveStore || snapshot.sceneReplay.active) return;
    setSaveView('manual'); setPendingOverwrite(null); openSavePanel('save');
  };
  const recoveryProblem = hasRecoveryProblem && <section className="player-progress-problem" role={recoveryOperation === 'error' ? 'alert' : 'status'} aria-label="恢复保护提醒">
    <strong>{recoveryOperation === 'error' ? '恢复保护需要处理' : '发现可恢复进度'}</strong><p>{recoveryMessage}</p>
    {recoveryCandidate !== null && <small>{recoveryCandidate.sceneId} · {new Date(recoveryCandidate.savedAtEpochMilliseconds).toLocaleString('zh-CN', { hour12: false })} · 本地时间</small>}
    <div className="player-progress-problem__actions">
      {saveStore && <button type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy' || !saveBoundaryAllowed} onClick={openCurrentProgressSave}>保存当前进度</button>}
      {recoveryCandidate !== null && <button type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy' || !recoveryBuildCompatible} onClick={() => void restoreRecovery()}>恢复上次进度</button>}
      <button type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy' || recoveryErrorAction === 'retry' && recoveryWritePending.current?.coordinator === recoveryCoordinator} onClick={() => {
        if (recoveryErrorAction === 'load') { void restoreRecovery(); return; }
        if (recoveryErrorAction === 'retry') { setRecoveryOperation('idle'); setRecoveryErrorAction(null); queueMicrotask(() => readingMenu.current?.querySelector<HTMLButtonElement>('header button')?.focus()); }
        else void clearRecovery();
      }}>{recoveryErrorAction === 'load' ? '重试读取恢复记录' : recoveryErrorAction === 'retry' ? '重试恢复保护' : '放弃并清除'}</button>
    </div>
  </section>;
  const backgroundProgressProblem = backgroundSaveFailure && <section className="player-progress-problem" role="alert" aria-label="后台保存提醒">
    <strong>{backgroundSaveFailure.kind === 'auto' ? '自动保存未完成' : '检查点未保存'}</strong><p>{backgroundSaveFailure.message}</p>
    <div className="player-progress-problem__actions"><button type="button" disabled={!saveBoundaryAllowed || hostActivity !== 'active' || saveOperation === 'busy'} onClick={openCurrentProgressSave}>保存当前进度</button><button type="button" aria-label="关闭保存提醒" onClick={() => { setBackgroundSaveFailure(null); queueMicrotask(() => readingMenu.current?.querySelector<HTMLButtonElement>('header button')?.focus()); }}>知道了</button></div>
  </section>;
  const returnFromMediaRecovery = () => {
    if (readingMediaSurface && readingMenuOpen) setReadingMenuOpen(false);
    queueMicrotask(() => reading.element.current?.focus({ preventScroll: true }));
  };
  const imageResourceRecovery = stageImageError && <>
    <span>{stageImageStates.includes("budget") ? "画面资源超过安全预算或仍在释放，已停止自动推进。可稍后重试当前画面或手动继续。" : <>{stageImageStates.includes("timeout") ? "画面加载超时，已停止自动推进。" : "画面资源未能加载，已停止自动推进。"}可以重试当前画面或手动继续；若仍失败，请重新下载完整游戏。</>}</span>
    <button type="button" disabled={hostActivity !== 'active'} style={{minHeight:44}} onClick={event => { event.stopPropagation(); setImageAttempt(value => value + 1); returnFromMediaRecovery(); }}>重试画面资源</button>
  </>;
  const mediaError = hasMediaProblem && (
    <div className="player-media-error" role={hasMediaFailure ? 'alert' : 'status'}>
      {readingMediaSurface && imageResourceRecovery}
      {(stage.missingAssetIds.length > 0 || visualMediaErrors.length > 0) && <span>媒体未能安全呈现：{[...new Set([...stage.missingAssetIds, ...visualMediaErrors])].join("、")}</span>}
      {failedAudio.map(track => <span key={track.bus}>声音“{track.displayName}”：{playerAudioFailureHint(Number(audioElements.current.get(track.bus)?.dataset.audioFailureCode))}</span>)}
      {delayedAudio.map(track => <span key={`waiting:${track.bus}`}>声音“{track.displayName}”：{audioDelays.get(audioElements.current.get(track.bus)!) === 'preparing' ? '声音准备时间较长' : '声音暂未继续播放'}，可再等一会、仅重试未就绪声音，或先无声阅读。这不是文件损坏的判断，当前正文和存档不变。</span>)}
      {delayedAudio.length > 0 && <button type="button" disabled={hostActivity !== 'active'} onClick={() => {
        setAudioAttempts(current => ({ ...current, ...Object.fromEntries(delayedAudio.map(track => [track.bus, (current[track.bus] ?? 0) + 1])) }));
        onRetryMedia?.(); returnFromMediaRecovery();
      }}>重试未就绪声音</button>}
      {(stage.missingAssetIds.length > 0 || visibleMediaErrors.length > 0) && <button type="button" disabled={hostActivity !== 'active'} onClick={() => {
        if (stage.missingAssetIds.length === 0 && visualMediaErrors.length === 0) {
          setMediaErrors(current => current.filter(id => !failedAudio.some(track => track.assetId === id)));
          setAudioAttempts(current => Object.fromEntries(appliedAudio.map(track => [track.bus, (current[track.bus] ?? 0) + (failedAudio.some(failed => failed.bus === track.bus) ? 1 : 0)])));
          onRetryMedia?.();
        } else { setMediaErrors([]); setMediaGeneration(current => current + 1); onRetryMedia?.(); }
        returnFromMediaRecovery();
      }}>重试媒体</button>}
      {(failedAudio.length > 0 || delayedAudio.length > 0) && <button type="button" disabled={hostActivity !== 'active'} onClick={() => { chooseSilentReading(); returnFromMediaRecovery(); }}>本次先无声阅读</button>}
    </div>
  );
  const panelAction = (surface: PlayerLayoutPanel, action: WebLayoutAction, trigger: HTMLButtonElement, source: "pointer" | "touch" | "keyboard") => {
    if (hostActivity !== "active" || saveOperation === "busy" || !panelLayouts[surface].layout || !webLayoutActions(surface).includes(action) || !layoutActionEnabled(action)) return;
    if (surface === "ending" && endingActionBlocked) return;
    if (webLayoutIsAdditional(surface) && (!additionalContentOpen || customPageOpen || surface !== additionalSurface || selectedGalleryAssetId !== null)) return;
    if (action === "resume") {
      if (surface === "menu") closeReadingMenu();
      else if (surface === "history") closeHistoryPanel();
      else if (surface === "preferences" || surface === "credits") closePreferences();
      else if (surface === "ending") { if (snapshot.sceneReplay.active) exitSceneReplay(); else applyIntent({ kind: "restart" }, source); }
      else if (webLayoutIsAdditional(surface)) { if (surface === "additional") closeAdditionalContent(); else setAdditionalContentView("overview"); }
      else closeSavePanel();
      return;
    }
    const returnTrigger = readingMenuReturnTrigger.current ?? trigger;
    if (webLayoutIsCollectionAction(action)) {
      openLayoutCollection(action, surface === "menu" ? returnTrigger : trigger);
      return;
    }
    if (surface === "ending" && action === "load") { openSavePanel("load", trigger); return; }
    if (surface !== "menu") return;
    setReadingMenuOpen(false);
    if (action === "save" || action === "load") openSavePanel(action, returnTrigger);
    else if (action === "preferences") { infoTrigger.current = returnTrigger; stopSkip(); setInfoView("preferences"); setPreferencesOpen(true); }
    else if (action === "history") { historyDialogTrigger.current = returnTrigger; setHistoryPanelOpen(true); }
    else if (action === "credits") openCredits();
  };
  const panelComponents = (surface: PlayerLayoutPanel, inline = false) => {
    const rows = panelLayouts[surface].layout?.components.map(row => surface === "ending" && snapshot.sceneReplay.active && row.component.kind === "button" && row.component.action === "resume" && !row.component.navigation ? { ...row, component: { ...row.component, text: "返回原剧情" } } : row);
    return <PlayerLayoutComponents rows={rows} containers={panelLayouts[surface].layout?.containers} inline={inline} scope={surface} media={mediaAssets} disabled={hostActivity !== "active" || saveOperation === "busy" || surface === "ending" && endingActionBlocked} onAction={(action, trigger, source) => panelAction(surface, action, trigger, source)} onNavigate={navigateLayout} navigationEnabled={navigationEnabled} onVariableAction={(component, trigger, source) => { void runLayoutVariableAction(component, () => component.navigation?navigateLayout(component.navigation,trigger,source):panelAction(surface, component.action, trigger, source)); }} variableActionEnabled={variableActionEnabled} actionEnabled={layoutActionEnabled} variableValues={layoutVariableValues} statePreview={editorPreview?.layoutComponentState} buttonImages={skin?.images?.buttons} buttonFrame={skin?.template?.frames.buttons} reducedMotion={settingsApplication.accessibility.reduceMotion || reducedReadingMotion || editorPreview?.layoutMotionPaused} />;
  };
  const panelProps = (surface: PlayerLayoutPanel) => ({ ...playerScreenProps(skin, webLayoutIsAdditional(surface) ? "additional" : surface, surface, nativeScreens), "data-layout-panel-surface": panelLayouts[surface].enabled ? surface : undefined, "data-panel-layout": panelLayouts[surface].layout ? surface : undefined });
  const panelAudit = (surface: PlayerLayoutPanel) => editorPreview && panelLayouts[surface].layout?.fallback ? <p className="player-layout-audit" role="status">布局保护：内容与返回区使用安全布局，冲突按钮并入内容操作区。</p> : null;
  const panelContent = (surface: PlayerLayoutPanel) => ({ enabled: panelLayouts[surface].enabled, layout: panelLayouts[surface].layout, inline: panelComponents(surface, true), floating: panelComponents(surface), audit: panelAudit(surface) });
  const endingReturn = <button {...nativeObject('return','return','回到标题按钮')} className="player-secondary" type="button" disabled={endingActionBlocked} onPointerDown={event => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }} onClick={() => snapshot.sceneReplay.active ? exitSceneReplay() : applyIntent({ kind: "restart" }, pointerInput.current)}>{snapshot.sceneReplay.active ? "结束回想，返回原剧情" : skin?.screens?.ending.returnLabel ?? "回到标题"}</button>;
  const appearanceFlowPage = editorPreview?.appearanceFlow
    ? activeCustomPage ? "custom" : savePanelOpen ? "save" : preferencesOpen ? (infoView === "credits" ? "credits" : "preferences")
      : historyPanelOpen ? "history" : additionalContentOpen ? additionalSurface
        : readingMenuOpen ? "menu" : content.kind === "title" || content.kind === "choice" || content.kind === "ending" ? content.kind : "reading"
    : undefined;
  const appearanceFlowSample = useMemo(() => {
    if (!appearanceFlowPage) return undefined;
    if (webLayoutIsAdditional(appearanceFlowPage)) return JSON.stringify(appearanceFlowCollectionSample(state, snapshot.additionalContent, appearanceFlowPage, selectedGalleryAssetId));
    if (appearanceFlowPage === "preferences") return JSON.stringify({ preferences: personal.preferences });
    if (appearanceFlowPage === "ending" && content.kind === "ending") return JSON.stringify({ endingName: content.name });
  }, [appearanceFlowPage, state, snapshot.additionalContent, selectedGalleryAssetId, content, personal.preferences]);

  return (
    <NativeObjectStructure screens={nativeScreens} media={mediaAssets} values={layoutVariableValues} preview={editorPreview?.nativeContentPreview} activeSurfaces={WEB_NATIVE_REGION_SURFACES.filter(surface=>skin?.layout?.[surface]?.enabled || nativeScreens?.nativeObjectCustomization?.defaultLayoutSurfaces.includes(surface))}><main ref={fullscreen.element}
      className="player-shell" tabIndex={-1}
      onClickCapture={event=>{if(nativePartPreviewBlocks(event.target,editorPreview?.layoutComponentState)||nativeContentPreviewBlocks(event.target,editorPreview?.nativeContentPreview)){event.preventDefault();event.stopPropagation();}}}
      onKeyDownCapture={event=>{if(['Enter',' '].includes(event.key)&&(nativePartPreviewBlocks(event.target,editorPreview?.layoutComponentState)||nativeContentPreviewBlocks(event.target,editorPreview?.nativeContentPreview))){event.preventDefault();event.stopPropagation();}}}
      data-button-look-preview={actionPreview?.componentId.startsWith("button-look:")?`${actionPreview.componentId.slice(12)}:${actionPreview.state}`:undefined}
      data-appearance-flow-page={appearanceFlowPage}
      data-appearance-flow-custom-page={appearanceFlowPage === "custom" ? activeCustomPage?.id : undefined}
      data-appearance-flow-save-intent={appearanceFlowPage === "save" ? saveIntent : undefined}
      data-appearance-flow-save-view={appearanceFlowPage === "save" ? saveView : undefined}
      data-appearance-flow-save-page={appearanceFlowPage === "save" ? savePage : undefined}
      data-appearance-flow-gallery-asset={appearanceFlowPage === "gallery" ? selectedGalleryAssetId ?? undefined : undefined}
      data-appearance-flow-sample={appearanceFlowSample}
      data-appearance-flow-picking={flowPicking || undefined}
      data-appearance-flow-scene-id={appearanceFlowPage === "reading" ? lineSceneId : appearanceFlowPage === "choice" ? state.runtimeState?.pendingChoice?.sceneId : undefined}
      data-appearance-flow-text-id={appearanceFlowPage === "reading" ? lineTextId : undefined}
      data-appearance-flow-choice-id={appearanceFlowPage === "choice" ? state.runtimeState?.pendingChoice?.instructionId : undefined}
      data-native-preview={editorPreview?.layoutComponentState?.componentId.startsWith('native_')?editorPreview.layoutComponentState.componentId.slice(7)+':'+editorPreview.layoutComponentState.state:undefined}
      data-custom-page-open={customPageOpen} data-player-status={snapshot.status}
      data-story-operation={storyAdvance.busy ? 'busy' : storyAdvance.error ? 'error' : 'idle'}
      data-playback-operation={playbackAdvance.busy ? 'busy' : playbackAdvance.error ? 'error' : 'idle'}
      data-layout-title={!!componentLayout && layoutSurface === "title"}
      data-layout-reading={!!componentLayout && layoutSurface === "reading"}
      data-reading-viewport-rule={readingViewportRule?.id}
      data-reading-viewport-layout={readingViewportLayout ? (componentLayout ? "active" : "compact") : undefined}
      data-reading-device={readingMobileDevice?"mobile":"desktop"}
      data-reading-device-layout={!!readingSkin?.readingDevices?.[readingMobileDevice?"mobile":"desktop"]?.layout}
      data-layout-fallback={componentLayout?.fallback ?? false}
      data-artwork-view={artworkView}
      data-reading-menu-open={readingMenuOpen}
      data-compact-reading={compactReading}
      data-reading-unread-below={reading.unread}
      data-reading-pace={readingPace}
      data-reading-position-restored={readingResume.restored}
      data-preferences-open={preferencesOpen}
      data-save-list={saveList.phase}
      data-player-muted={effectiveMuted}
      data-player-fullscreen={fullscreen.active}
      data-player-locale={snapshot.localization.selectedLocale}
      data-player-media-locale={snapshot.localization.selectedLocale}
      data-player-media-fallbacks={localizedMedia.fallbackResourceIds.length}
      data-player-media-missing={localizedMedia.missingResourceIds.length}
      data-player-locale-fallbacks={snapshot.localization.missingTranslationCount}
      data-player-font={fontStatus}
      data-player-typography={typography.cjk ? "cjk-strict" : "standard"}
      data-player-core={snapshot.playerCoreVersion}
      data-compiler={snapshot.identities.compilerVersion}
      data-runtime={snapshot.identities.runtimeVersion}
      data-runtime-host={snapshot.identities.runtimeHostVersion}
      data-effect-operation={lastEffectOperation?.kind ?? "none"}
      data-history-cursor={snapshot.history?.cursor ?? 0}
      data-history-length={snapshot.history?.length ?? 0}
      data-history-can-back={snapshot.history?.canBack ?? false}
      data-history-can-forward={snapshot.history?.canForward ?? false}
      data-history-panel={historyPanelOpen ? "open" : "closed"}
      data-additional-content={additionalContentOpen ? "open" : "closed"}
      data-history-archives={snapshot.history?.archives.length ?? 0}
      data-memory-pressure={memoryPressureStatus}
      data-memory-pressure-serial={handledMemorySerial}
      data-history-forward-policy={snapshot.history?.forwardPolicy.allowForwardAfterBack ?? settingsApplication.history.allowForwardAfterBack}
      data-save-store={saveStore?.backend ?? "unavailable"}
      data-save-store-version={saveStore?.version ?? "none"}
      data-save-operation={saveOperation}
      data-session-read={sessionRead.pending?.phase ?? 'idle'}
      data-recovery-store={recoveryStore?.backend ?? "unavailable"}
      data-recovery-store-version={recoveryStore?.version ?? "none"}
      data-recovery-operation={recoveryOperation}
      data-input-source={lastInputSource}
      data-input-accepted={lastInputAccepted}
      data-host-activity={hostActivity}
      data-audio-mode={silentReading ? 'silent' : 'enabled'}
      data-playback-policy={canonicalPlaybackPolicy.policyVersion}
      data-playback-mode={autoEnabled ? "auto" : skipMode ?? snapshot.playback.mode}
      data-playback-activation={skipMode === null ? snapshot.playback.skipActivation ?? "none" : skipActivation}
      data-playback-speed={skipMode === null ? snapshot.playback.speed : skipSpeed}
      data-playback-stop-reason={snapshot.playback.stopReason ?? "none"}
      data-auto-playback={autoPlayback}
      data-skip-active={skipActive}
      data-stage-images-pending={stageImagesPending}
      data-skip-media={skipActive ? "accelerated" : "normal"}
      data-video-policy-stop-reason={videoPolicyStopReason}
      data-runtime-state-hash={snapshot.runtimeStateHash ?? "none"}
      data-runtime-host-snapshot-hash={snapshot.runtimeHostSnapshotHash}
      data-scene-replay={snapshot.sceneReplay.active ? snapshot.sceneReplay.replayId : "inactive"}
      data-settings-platform={platform}
      data-player-theme={appearance?.theme}
      data-reading-events-active={readingEventResult.appliedIds.join(" ")||undefined}
      data-conditional-stage-active={conditionalStage.appliedIds.join(" ")||undefined}
      data-conditional-stage-conflicts={conditionalStage.conflicts.map(r=>r.id).join(" ")||undefined}
      data-reading-events-conflicts={readingEventResult.conflicts.map(r=>r.id).join(" ")||undefined}
      data-player-skin={skin?.schemaVersion}
      data-editor-preview={editorPreview ? "true" : undefined}
      data-story-scene={editorPreview ? lineSceneId : undefined}
      data-story-text={editorPreview ? lineTextId : undefined}
      data-scene-range={sceneRange?(rangeBlocked?'blocked':rangeCompleted?'complete':lineTextId===sceneRange.endTextId?'last':'playing'):undefined}
      data-scene-voice-mark={editorPreview ? recentMark?.phrase : undefined}
      data-scene-voice-mark-at={editorPreview ? recentMark?.at : undefined}
      data-scene-camera-at={editorPreview ? sceneCamera.recent?.at : undefined}
      data-reading-timing-revision={liveReadingTiming?.revision}
      data-reading-picking={editorPreview?.readingObjectPicking || undefined}
      data-skin-title-align={skin?.title.align}
      data-skin-title-action-radius={skin?.title.actionRadius !== undefined || undefined}
      data-skin-reading-position={skin?.reading.position}
      data-skin-title-motion={skin?.motion.title}
      data-skin-dialogue-motion={skin?.motion.dialogue}
      data-skin-text-motion={skin?.motion.text}
      data-skin-control-motion={skin?.motion.controls}
      data-skin-button-images={skin?.images ? Object.values(skin.images.buttons).some(Boolean) : undefined}
      data-skin-button-frame={!!skin?.template?.frames.buttons.enabled}
      data-skin-window-frame={!!skin?.template?.frames.window.enabled && !!skin.reading.windowAssetId}
      data-player-accent={appearance?.accent}
      data-settings-application={settingsApplication.version}
      data-settings-quality={settingsApplication.display.quality}
      data-settings-safe-area={settingsApplication.display.safeArea}
      data-settings-orientation={settingsApplication.display.orientation}
      data-settings-input-pointer={settingsApplication.input.pointer}
      data-settings-input-keyboard={settingsApplication.input.keyboard}
      data-settings-input-touch={settingsApplication.input.touch}
      data-settings-input-gamepad={settingsApplication.input.gamepad}
      data-settings-high-contrast={settingsApplication.accessibility.highContrast}
      data-settings-reduce-motion={settingsApplication.accessibility.reduceMotion}
      data-effective-reduce-motion={settingsApplication.accessibility.reduceMotion || settingsApplication.accessibility.reduceFlashing || reducedReadingMotion}
      data-reading-motion-paused={artworkView || preferencesOpen || readingMenuOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || editorPreview?.layoutMotionPaused || editorPreview?.readingObjectPicking || undefined}
      data-editor-layout-motion-paused={editorPreview?.layoutMotionPaused}
      data-settings-reduce-flashing={settingsApplication.accessibility.reduceFlashing}
      data-settings-text-cps={settingsApplication.text.charactersPerSecond}
      data-settings-text-minimum={settingsApplication.text.minimumDisplayMilliseconds}
      data-settings-text-punctuation={settingsApplication.text.punctuationDelayMilliseconds}
      data-settings-allow-hold={settingsApplication.advance.allowHold}
      data-settings-wait-for-voice={settingsApplication.advance.waitForVoice}
      data-settings-audio-master={settingsApplication.resolved.values.audio.master}
      data-settings-audio-bgm={settingsApplication.resolved.values.audio.bgm}
      data-settings-audio-voice={settingsApplication.resolved.values.audio.voice}
      data-settings-audio-sfx={settingsApplication.resolved.values.audio.sfx}
      data-settings-audio-ambient={settingsApplication.resolved.values.audio.ambient}
      data-settings-audio-ui={settingsApplication.resolved.values.audio.ui}
      data-settings-audio-voice-ducking={settingsApplication.resolved.values.audio.voiceDucking}
      data-settings-audio-resume={settingsApplication.audio.resumeAfterInterruption}
      data-settings-stage-duration={settingsApplication.stage.defaultDurationMilliseconds}
      data-settings-stage-easing={settingsApplication.stage.defaultEasing}
      data-settings-choice-layout={settingsApplication.choice.layout}
      data-settings-choice-numbers={settingsApplication.choice.showOptionNumbers}
      data-settings-textbox-default={settingsApplication.ui.defaultTextboxTemplate}
      data-settings-input-hints={settingsApplication.ui.showInputHints}
      data-settings-history-forward={settingsApplication.history.allowForwardAfterBack}
      style={{
        "--gal-stage-aspect": settingsApplication.display.aspectRatio,
        "--gal-stage-ratio": settingsApplication.display.designWidth / settingsApplication.display.designHeight,
        "--gal-font-scale": settingsApplication.text.fontScale,
        "--gal-message-opacity": settingsApplication.text.messageWindowOpacity,
        "--gal-line-height": settingsApplication.text.lineHeight,
        "--gal-letter-spacing": `${settingsApplication.text.letterSpacingEm}em`,
        ...skinFonts.componentVariables,
        "--player-font-family": skinFonts.families.body,
        "--skin-font-title": skinFonts.families.title,
        "--skin-font-name": skinFonts.families.name,
        "--skin-font-ui": skinFonts.families.ui,
        ...playerSkinStyle(skin, mediaAssets)
      } as React.CSSProperties}
    >
      {(layoutVariablePending || layoutVariableMessage) && <div className="player-layout-variable-notice" role="status"><span>{layoutVariablePending ? "正在处理…" : layoutVariableMessage}</span><button type="button" onClick={() => layoutVariablePending ? layoutVariableController.current?.abort() : setLayoutVariableMessage("")}>{layoutVariablePending ? "取消操作" : "关闭提示"}</button></div>}
      {menuLayout.probe}{saveLayout.probe}{historyLayout.probe}{preferencesLayout.probe}{creditsLayout.probe}{endingLayout.probe}{overviewLayout.probe}{galleryLayout.probe}{musicLayout.probe}{replayLayout.probe}{endingsLayout.probe}
      <div className="player-glow player-glow--violet" />
      <div className="player-glow player-glow--cyan" />
      {(nativeScreens?.parts||nativeScreens?.objects)&&<style data-native-part-styles>{nativePartStyles(nativeScreens,mediaAssets)}</style>}
      {actionLookCss&&<style data-button-look-styles>{actionLookCss}</style>}
      {preferencesOpen && (infoView === 'publication' ? <PlayerVersionPanel panel={preferencesPanel} close={closePreferences} onOpenBackup={openPublicationBackup} returnLabel={publicationOrigin.current?.menu ? '返回阅读菜单' : '返回标题'} /> : infoView === 'credits' ? <PlayerCreditsPanel skin={skin} nativeScreens={nativeScreens} layout={panelContent('credits')} credits={credits} title={snapshot.title} panel={preferencesPanel} close={closePreferences} /> : <PlayerPreferencesPanel skin={skin} nativeScreens={nativeScreens} layout={panelContent('preferences')} panel={preferencesPanel} preferences={personal.preferences} update={personal.update} saved={personal.saved} active={hostActivity === 'active'} close={closePreferences} fullscreen={fullscreen} />)}
      <section className="player-stage" inert={preferencesOpen} aria-label={`${snapshot.title} 游戏画面`}>
        {layoutProbe}
        {editorPreview && readingViewportLayout && !componentLayout && <p className="player-layout-audit" role="status">画幅布局保护：当前安全区太小，使用播放器原有的阅读布局。</p>}
        {componentLayout && <div className="player-layout-components" style={{ display: "contents" }} inert={layoutDisabled}><PlayerLayoutComponents rows={componentLayout.components} containers={componentLayout.containers} scope={layoutSurface} media={mediaAssets} disabled={layoutDisabled} onAction={layoutAction} onNavigate={navigateLayout} navigationEnabled={navigationEnabled} onDirectButtonAction={emitReadingButton} onVariableAction={(component, trigger, source) => { void runLayoutVariableAction(component, () => component.navigation?navigateLayout(component.navigation,trigger,source):layoutAction(component.action, trigger, source),()=>emitReadingButton(component)); }} variableActionEnabled={variableActionEnabled} actionEnabled={layoutActionEnabled} variableValues={layoutVariableValues} statePreview={editorPreview?.layoutComponentState} buttonImages={skin?.images?.buttons} buttonFrame={skin?.template?.frames.buttons} reducedMotion={settingsApplication.accessibility.reduceMotion || reducedReadingMotion || editorPreview?.layoutMotionPaused} /></div>}
        {editorPreview && componentLayout?.fallback && <p className="player-layout-audit" role="status">布局保护：{componentLayout.issues.some(i=>i.reason==='overlap'&&['primary','secondary'].includes(i.target))?'主区域重叠，正在使用安全布局。':''}{componentLayout.components.some(c=>c.inline)?' 遮挡操作的按钮已并入操作区；可在画面编辑中移动或隐藏。':''}</p>}
        {content.kind === "title" && cover && failedCover !== cover.url && skin?.title.coverMode === "stage" && <img className="player-title-backdrop" src={cover.url} alt="" onError={() => setFailedCover(cover.url)} />}
        {stageImageError && !readingMediaSurface && <div role="alert" style={{position:"absolute",zIndex:20,inset:"30% 10% auto",padding:16,background:"#181827",color:"white"}}>
          {imageResourceRecovery}
        </div>}
        <div ref={characterPreviewStage} className="player-stage-world" data-skip-media={skipActive ? "accelerated" : "normal"} style={{ transform: stage.cameraTransform, transitionDuration: `${settingsApplication.accessibility.reduceMotion ? 0 : stage.cameraDurationMilliseconds}ms`, transitionTimingFunction: stage.cameraEasing }} aria-label="正式媒体舞台">
          <PlayerBackground key={imageGeneration} image={stage.background} cue={stage.backgroundCue} reduced={skipActive || settingsApplication.accessibility.reduceMotion || settingsApplication.accessibility.reduceFlashing}
            projectId={project.manifest.projectId} preview={editorPreview?.backgroundTransitionPreview} previewFrom={backgroundPreviewFrom} previewToken={editorPreview?.layoutVariablePreviewToken}
            onResourceState={(image,status)=>reportImage(`${imageGeneration}:background:${image.assetId}`,status)}
            onResourceFailure={() => { setAutoEnabled(false); setAutoPlayback("stopped"); stopSkip(); }}
            onError={image => { if (!image.atlas && !image.canvasSampling) setMediaErrors(current => [...new Set([...current,image.assetId])]); }}/>
          <PlayerStageEffects key={`stage-back:${mediaGeneration}`} targets={stage.characters} cues={stage.stageEffects} textures={localizedMedia.stageSources} placement="back" projectId={project.manifest.projectId} preview={editorPreview?.stageEffectPreview} previewToken={editorPreview?.layoutVariablePreviewToken} reduced={skipActive||settingsApplication.accessibility.reduceMotion||settingsApplication.accessibility.reduceFlashing} paused={hostActivity!=="active"||!!(artworkView||preferencesOpen||readingMenuOpen||historyPanelOpen||savePanelOpen||additionalContentOpen||customPageOpen)}/>
          {stage.video !== null && (
            <video
              key={`${mediaGeneration}:video:${stage.video.effectId}`}
              className="player-stage-background player-stage-video"
              src={stage.video.url}
              aria-label={stage.video.displayName}
              data-asset-id={stage.video.assetId}
              data-video-policy={stage.video.awaited ? "awaited" : "active"}
              autoPlay={hostActivity === "active" && stage.video.status === "playing"}
              playsInline
              ref={(element) => {
                if (element !== null) {
                  videoElement.current = element;
                  element.volume = settingsApplication.resolved.values.audio.master;
                  element.dataset.shouldPlay = String(stage.video?.status === "playing");
                  if (element.dataset.playerPlayback === undefined) element.dataset.playerPlayback = hostActivity === "suspended" ? "suspended" : stage.video?.status ?? "ended";
                  return () => {
                    if (videoElement.current === element) videoElement.current = null;
                    // Saving, Auto and audio events rerender the shell. Ref replay is
                    // not a video interruption: release only a truly detached owner.
                    queueMicrotask(() => {
                      if (!element.isConnected) { cancelPlayerMediaRequest(element); if (!element.paused) element.pause(); }
                    });
                  };
                }
              }}
              onCanPlay={(event) => {
                const video = event.currentTarget;
                if (video.paused && !["blocked", "interrupted", "paused-by-policy", "resuming", "error"].includes(video.dataset.playerPlayback ?? "")) requestVideo(video);
              }}
              onPlaying={(event) => {
                const video = event.currentTarget;
                if (audioActivity.current.hostActivity !== "active" || audioActivity.current.skipActive || videoElement.current !== video) {
                  cancelPlayerMediaRequest(video); video.dataset.playerPlayback = "suspended"; video.pause();
                } else video.dataset.playerPlayback = "playing";
                refreshVideoTransport(revision => revision + 1);
              }}
              onPause={(event) => {
                const video = event.currentTarget;
                if (audioActivity.current.hostActivity === "active" && !audioActivity.current.skipActive && video.dataset.shouldPlay === "true" && !video.ended && !["suspended", "resuming", "blocked", "error"].includes(video.dataset.playerPlayback ?? "")) {
                  cancelPlayerMediaRequest(video);
                  video.dataset.playerPlayback = "interrupted";
                  refreshVideoTransport(revision => revision + 1);
                }
              }}
              onEnded={() => {
                const video = videoElement.current;
                if (video !== null) {
                  cancelPlayerMediaRequest(video);
                  video.dataset.shouldPlay = "false";
                  video.dataset.playerPlayback = "ended";
                }
                if (stage.video?.awaited === true && hostActivity === "active") applyIntent({ kind: "primary" }, "system");
              }}
              onError={() => {
                const video = videoElement.current;
                if (video !== null) {
                  cancelPlayerMediaRequest(video);
                  video.dataset.shouldPlay = "false";
                  video.dataset.playerPlayback = "error";
                  video.pause();
                }
                setMediaErrors((current) => [...new Set([...current, stage.video!.assetId])]);
              }}
            />
          )}
          {stage.background === null && stage.sceneDescription !== null && (
            <div className="player-scene-description" aria-label="场景描述">{stage.sceneDescription}</div>
          )}
          <div className="player-effect-character-plane">{stage.characters.map((character) => {
            const assetId = character.visualAssetId ?? character.assetId;
            const portrait = portraitFaces.get(assetId), performance = portrait?.performance;
            const originalSource = faceMedia.get(assetId);
            const externalPortrait = originalSource?.url === character.url ? externalPortraits.get(assetId) : undefined;
            const modelSource = externalPortrait && faceMedia.get(externalPortrait.modelAssetId);
            const external = externalPortrait && modelSource?.url && modelSource.mimeType === EXTERNAL_PORTRAIT_MIMES[externalPortrait.engine]
              && !settingsApplication.accessibility.reduceMotion && !settingsApplication.accessibility.reduceFlashing
              ? { engine: externalPortrait.engine, source: modelSource.url, width: externalPortrait.width, height: externalPortrait.height,
                performance: externalPortrait.performance, paused: facePaused } : undefined;
            const paused = hostActivity !== "active" || !!(artworkView || preferencesOpen || readingMenuOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || editorPreview?.layoutMotionPaused || editorPreview?.readingObjectPicking);
            const face = portrait && (performance?.blink || performance?.mouth)
              && originalSource?.url === character.url && originalSource?.atlas?.assetId === character.atlas?.assetId
              ? { portrait, rigKey: assetId, sources: faceMedia,
                seed: [...`${assetId}:${character.slot}`].reduce((hash, value) => Math.imul(hash, 31) + value.charCodeAt(0), 17),
                paused: facePaused, lineTime: faceLineTime, speaking: !!lineSpeakerId && performance?.mouth?.speakerId === lineSpeakerId,
                glyphs: faceGlyphs, marks: lineMouthCues.get(assetId),
                voice: faceVoice ? { assetId: faceVoice.assetId, url: faceVoice.url, read: readFaceVoice } : undefined,
              } : undefined;
            return <PlayerCharacterImage character={performance && character.portraitFade === undefined ? { ...character, portraitFade: performance.fadeMs } : character}
              generation={imageGeneration} face={face} external={external} hasExternal={!!externalPortrait} previewControlled={!!editorPreview?.characterPlayback}
              finishExitImmediately={settingsApplication.accessibility.reduceMotion || settingsApplication.accessibility.reduceFlashing || reducedReadingMotion || skipActive}
              paused={paused}
              onResourceState={status=>reportImage(`${imageGeneration}:${character.slot}:${character.assetId}`,status)}
              onResourceFailure={() => { if(!character.atlas && !character.canvasSampling)setMediaErrors(current=>[...new Set([...current,character.assetId])]);setAutoEnabled(false); setAutoPlayback("stopped"); stopSkip(); }}
              key={`${imageGeneration}:${character.slot}`}
            />;
          })}</div>
          <PlayerStageEffects key={`stage-front:${mediaGeneration}`} targets={stage.characters} cues={stage.stageEffects} textures={localizedMedia.stageSources} placement="front" projectId={project.manifest.projectId} preview={editorPreview?.stageEffectPreview} previewToken={editorPreview?.layoutVariablePreviewToken} reduced={skipActive||settingsApplication.accessibility.reduceMotion||settingsApplication.accessibility.reduceFlashing} paused={hostActivity!=="active"||!!(artworkView||preferencesOpen||readingMenuOpen||historyPanelOpen||savePanelOpen||additionalContentOpen||customPageOpen)}/>
        </div>
        {appliedAudio.map((track) => (
          <audio
            key={`${mediaGeneration}:${audioAttempts[track.bus] ?? 0}:${audioSourceKeys.get(track.bus)}:${track.bus}:${track.assetId}:${track.sceneVoice?.effectId ?? ''}:${audioClipKey(track)}`}
            muted={effectiveMuted}
            ref={(element) => {
              if (element !== null) {
                audioElements.current.set(track.bus, element);
                element.volume = track.appliedVolume;
                element.dataset.appliedVolume = String(element.volume);
                element.dataset.shouldPlay = String(track.status === "playing");
                if (track.clip) attachPlayerAudioClip(element, track.clip, track.loop, () => requestAudio(element), () => {
                  if (!element.isConnected || audioElements.current.get(track.bus) !== element) return;
                  element.dataset.playerPlayback = 'ended';
                  if (track.bus === 'voice') {
                    element.dataset.voiceCompleted = 'true';
                    setVoicePlaying(false);
                  }
                  refreshAudioTransport(value => value + 1);
                });
                if(track.sceneVoice&&voiceSeed&&sceneVoiceOwner&&restoredVoiceOwner.current!==voiceSeedKey){
                  element.dataset.sceneVoicePendingSeek='true';
                  if(voiceSeed.elapsed>0)element.dataset.sceneVoiceSkipBefore=String(voiceSeed.elapsed);
                  primeSceneVoice(element);
                }
                if (element.dataset.playerPlayback === undefined) element.dataset.playerPlayback = hostActivity === "suspended" ? "suspended" : track.status;
                return () => {
                  if (audioElements.current.get(track.bus) === element) audioElements.current.delete(track.bus);
                  // React ref replay is not a media interruption; only release truly detached owners.
                  queueMicrotask(() => {
                    if (element.isConnected) return;
                    disposePlayerAudioClip(element);
                    cancelPlayerAudioRequest(element);
                    if (!element.paused) element.pause();
                    element.removeAttribute('src');
                    element.load();
                  });
                };
              }
            }}
            src={track.url}
            data-audio-bus={track.bus}
            data-scene-voice-owner={track.sceneVoice ? sceneVoiceOwner : undefined}
            data-clip-from={track.clip?.from}
            data-clip-to={track.clip?.to}
            data-asset-id={track.assetId}
            data-volume={track.volume}
            data-applied-volume={track.appliedVolume}
            aria-label={`${track.displayName} · ${track.bus}`}
            loop={track.loop && !track.clip}
            onLoadedMetadata={track.sceneVoice?event=>primeSceneVoice(event.currentTarget):undefined}
            onSeeked={track.sceneVoice?event=>{
              const element=event.currentTarget;
              if(element.dataset.sceneVoicePendingSeek==='true'){
                delete element.dataset.sceneVoicePendingSeek;
                if(element.paused&&!element.ended)requestAudio(element);
              }
            }:undefined}
            onCanPlay={(event) => {
              const element = event.currentTarget;
              if (element.paused && !element.ended && element.dataset.shouldPlay === "true" && !["blocked", "paused-by-policy", "interrupted"].includes(element.dataset.playerPlayback ?? "")) requestAudio(element);
            }}
            onPlay={(event) => {
              const element = event.currentTarget;
              if (!element.isConnected || audioElements.current.get(track.bus) !== element) return;
              if (playerAudioHasFailure(element)) { cancelPlayerAudioRequest(element); element.dataset.playerPlayback = 'error'; element.pause(); if (track.bus === 'voice') setVoicePlaying(false); refreshAudioTransport(revision => revision + 1); return; }
              if (audioActivity.current.hostActivity !== 'active' || audioActivity.current.skipActive || element.dataset.shouldPlay !== 'true' || track.bus === 'voice' && (historyVoiceOwner.current !== null || element.dataset.historyVoiceInterrupted === 'true')) {
                cancelPlayerAudioRequest(element);
                element.dataset.playerPlayback = audioActivity.current.hostActivity !== 'active' ? 'suspended' : audioActivity.current.skipActive ? 'skipped' : 'paused-by-policy';
                element.pause(); return;
              }
              element.dataset.playerPlayback = "playing";
              refreshAudioTransport(revision => revision + 1);
              if (track.bus === "voice") {
                event.currentTarget.dataset.voiceCompleted = "false";
                event.currentTarget.dataset.voiceFailed = "false";
                setVoicePlaying(true);
              }
            }}
            onPause={(event) => {
              const element = event.currentTarget;
              if (!element.isConnected || audioElements.current.get(track.bus) !== element) return;
              if (audioActivity.current.hostActivity === "active" && !audioActivity.current.skipActive && !element.ended && element.dataset.shouldPlay === "true" && element.dataset.playerPlayback === "playing") {
                element.dataset.playerPlayback = "interrupted";
                refreshAudioTransport(revision => revision + 1);
              }
              if (track.bus === "voice") setVoicePlaying(false);
            }}
            onEnded={(event) => {
              if (!event.currentTarget.isConnected || audioElements.current.get(track.bus) !== event.currentTarget) return;
              if (track.clip) return;
              if (playerAudioHasFailure(event.currentTarget)) return;
              event.currentTarget.dataset.playerPlayback = "ended";
              refreshAudioTransport(revision => revision + 1);
              if (track.bus === "voice") {
                event.currentTarget.dataset.voiceCompleted = "true";
                setVoicePlaying(false);
              }
            }}
            onError={(event) => audioFailed(event.currentTarget)}
            onPlaying={event => {
              const element = event.currentTarget;
              if (track.bus === 'voice' && element.isConnected && audioElements.current.get('voice') === element && !element.paused && !playerAudioHasFailure(element) && audioActivity.current.hostActivity === 'active' && !audioActivity.current.skipActive && element.dataset.shouldPlay === 'true' && historyVoiceOwner.current === null && element.dataset.historyVoiceInterrupted !== 'true') setVoicePlaying(true);
            }}
          />
        ))}
        {showPlaybackRecovery && (
          <aside className="player-story-progress player-audio-recovery player-reading-notice" role="status" aria-live="polite">
            <span>{interruptedVideo ? '视频已中断。可恢复视频，继续观看当前内容。' : '声音已中断。可恢复或先无声阅读。'}</span>
            {interruptedAudio && <button type="button" onClick={() => {
              for (const element of audioElements.current.values()) {
                if (element.paused && element.dataset.shouldPlay === "true" && !element.ended && !element.error && element.dataset.voiceCompleted !== "true" && element.dataset.voiceFailed !== "true") requestAudio(element);
              }
            }}>恢复声音</button>}
            {interruptedAudio && <button type="button" onClick={chooseSilentReading}>本次先无声阅读</button>}
            {interruptedVideo && <button type="button" onClick={() => { if (videoElement.current !== null) requestVideo(videoElement.current); }}>恢复视频</button>}
          </aside>
        )}
        {memoryPressureMessage !== "" && !readingMenuOpen && !historyPanelOpen && !savePanelOpen && !preferencesOpen && !additionalContentOpen && !customPageOpen && !artworkView && <aside className="player-memory-pressure" role="status" aria-live="polite"><span>{memoryPressureMessage}</span>
          {["error", "deferred"].includes(memoryPressureStatus) && <button type="button" onClick={() => setMemoryPressureRetry(attempt => attempt + 1)}>重试内存保护</button>}
          {memoryPressureStatus !== "protecting" && <button type="button" onClick={() => setMemoryPressureMessage("")}>知道了</button>}
        </aside>}
        {hostActivity === "suspended" && (
          <div className="player-host-suspended" role="status" aria-live="polite">
            <span>PLAYER PAUSED</span>
            <strong>宿主已暂停</strong>
            <p>剧情状态已冻结，返回应用后继续。</p>
          </div>
        )}
        <header hidden={content.kind === 'title' || appearance !== null} className="player-brand" aria-label="播放器状态">
          <span className="player-brand__mark" aria-hidden="true">W</span>
          <span>WorLd Player</span>
          <span className="player-brand__status">{snapshot.status}</span>
          {lastEffectOperation !== null && <span className="player-brand__effect">FX {lastEffectOperation.sequence + 1} · {lastEffectOperation.kind}</span>}
        </header>
        {snapshot.sceneReplay.active && (
          <aside className="player-replay-status" role="status" aria-label="场景回想状态">
            <div><span>SCENE REPLAY</span><strong>正在回想：{snapshot.sceneReplay.title}</strong><small>回想期间不会覆盖原剧情进度</small></div>
            <button ref={replayExitButton} type="button" aria-label="退出回想，返回原剧情" onClick={exitSceneReplay}>退出回想</button>
          </aside>
        )}
        {content.kind !== 'title' && <div className="player-compact-toolbar" data-media-problem={hasReadingProblem ? 'true' : undefined} data-toolbar-geometry={standaloneToolbarGeometry && !!toolbarBox || undefined} inert={artworkView} data-viewport-justify={readingToolbarJustify} data-toolbar-flow={readingToolbarFlow} style={{
          ...toolbarBox,
          gap: readingToolbarGap,
          justifyContent: readingToolbarFlow === "column" ? "start" : readingToolbarFlow === "scroll" && readingToolbarJustify ? `safe ${readingToolbarJustify}` : readingToolbarJustify,
          alignItems: readingToolbarFlow === "column" ? readingToolbarJustify ?? "end" : undefined,
        }}>
          {layoutSurface === "reading" && content.kind !== "choice" && inlineLayoutComponents}
          {hasProgressProblem && <>
            {!readingMenuOpen && <span className="player-sound-status" role="alert">保存问题：进度保护需要处理。请打开保存问题核对，及时手动保存，不要直接关闭游戏；阅读仍可继续。</span>}
            <ReadingToolbarButton {...toolbarButtonOptions} type="button" className="player-progress-problem-trigger" aria-label="查看保存问题" aria-controls="player-reading-menu" aria-expanded={readingMenuOpen} disabled={hostActivity !== 'active' || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen} onClick={event => { readingMenuReturnTrigger.current = event.currentTarget; stopSkip(); setReadingMenuOpen(true); }}>保存问题</ReadingToolbarButton>
          </>}
          {readingMediaSurface && hasMediaProblem && !hasProgressProblem && <>
            {!readingMenuOpen && <span className="player-sound-status" role={hasMediaFailure ? 'alert' : 'status'}>{hasMediaFailure ? '媒体问题：部分声音或画面未能呈现，可打开媒体问题查看详情并重试；声音失败时也可先无声阅读。正文进度不变。' : '声音等待：部分声音暂未就绪，可查看详情后重试或先无声阅读。正文进度不变。'}</span>}
            <ReadingToolbarButton {...toolbarButtonOptions} type="button" className="player-media-problem-trigger" aria-label="查看媒体问题" aria-controls="player-reading-menu" aria-expanded={readingMenuOpen} disabled={hostActivity !== 'active' || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen} onClick={event => { readingMenuReturnTrigger.current = event.currentTarget; stopSkip(); setReadingMenuOpen(true); }}>媒体问题</ReadingToolbarButton>
          </>}
          {canViewArtwork && <ReadingToolbarButton {...toolbarButtonOptions} target="artwork" fallbackLabel={silentReading ? '画面' : '欣赏画面'} type="button" className="player-artwork-trigger" aria-label="欣赏画面" title="隐藏对白并停止自动推进（H）" disabled={hostActivity !== 'active' || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || readingMenuOpen} onClick={showArtwork}><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8" cy="8" r="1.5" /><path d="m3 17 5-5 4 4 4-7 5 8" /></svg> {silentReading ? '画面' : '欣赏画面'}</ReadingToolbarButton>}
          {silentReading && <><span className="player-sound-status" role="status">本次无声阅读。进度和个人音量未改变；恢复时会重新播放当前声音。</span><ReadingToolbarButton {...toolbarButtonOptions} type="button" aria-label="恢复当前声音" title="本次无声阅读；点击重新播放当前声音，不改变剧情进度或个人音量" disabled={hostActivity !== 'active' || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen || readingMenuOpen} onClick={() => { setSilentReading(false); setMediaErrors(current => current.filter(id => !audibleTracks.some(track => track.assetId === id))); queueMicrotask(() => reading.element.current?.focus({ preventScroll: true })); }}>{hasReadingProblem ? '恢复声音' : '无声 · 恢复'}</ReadingToolbarButton></>}
          {autoEnabled && <ReadingToolbarButton {...toolbarButtonOptions} type="button" aria-label="停止自动阅读" onClick={() => { playbackAdvance.cancel(); setAutoEnabled(false); setAutoPlayback('off'); }}>{hasReadingProblem ? '停止自动' : '自动中 · 停止'}</ReadingToolbarButton>}
          <ReadingToolbarButton {...toolbarButtonOptions} target="menu" fallbackLabel={readingMenuOpen ? '返回故事' : '菜单'} ref={readingMenuTrigger} type="button" data-player-excerpt-return aria-label={readingMenuOpen ? '关闭阅读菜单' : '打开阅读菜单'} aria-expanded={readingMenuOpen} aria-controls="player-reading-menu" disabled={hostActivity !== 'active' || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen} onClick={event => { if (readingMenuOpen) closeReadingMenu(); else { readingMenuReturnTrigger.current = event.currentTarget; stopSkip(); setReadingMenuOpen(true); } }}>{readingMenuOpen ? '返回故事 ×' : '菜单 ☰'}</ReadingToolbarButton>
        </div>}
        {compactReading && content.kind !== 'title' && !silentReading && !autoEnabled && <p className="player-portrait-hint">横屏更适合观看演出</p>}
        <div {...(readingMenuOpen ? panelProps('menu') : {})} id="player-reading-menu" ref={readingMenu} className="player-control-layer" data-open={readingMenuOpen} inert={artworkView} role={readingMenuOpen ? 'dialog' : undefined} aria-modal={readingMenuOpen ? true : undefined} aria-label={readingMenuOpen ? '阅读菜单' : undefined}>
        <PlayerPanelRegion enabled={menuLayout.enabled} rect={menuLayout.layout?.secondary} kind="secondary">
          {readingMenuOpen && <header className="player-reading-menu-heading"><strong {...nativeObject('heading','text','阅读菜单标题')}>阅读菜单</strong><span>剧情暂停推进，设置后返回当前段落。</span><button {...nativeObject('return','return','返回故事按钮')} type="button" onClick={closeReadingMenu}>返回故事</button></header>}
        </PlayerPanelRegion>
        <PlayerPanelRegion enabled={menuLayout.enabled} rect={menuLayout.layout?.primary} kind="primary">
        {readingMenuOpen && panelComponents("menu", true)}
        {readingMenuOpen && recoveryProblem}
        {readingMenuOpen && hasProgressProblem && backgroundProgressProblem}
        {readingMediaSurface && readingMenuOpen && mediaError}
        {compactReading && hasReadingProblem && canViewArtwork && <button className="player-menu-only player-reading-menu-artwork" type="button" disabled={hostActivity !== 'active'} onClick={() => { setReadingMenuOpen(false); showArtwork(); }}>欣赏画面</button>}
        <nav hidden={content.kind === 'title'} inert={historyPanelOpen} className="player-history-controls" aria-label="剧情历史控制">
          <h3 className="player-menu-only player-menu-section-title">回看与内容</h3>
          <button className="player-menu-only" ref={preferencesTrigger} type="button" {...nativeObject('preferences','button','打开玩家设置')} aria-label="打开玩家设置" disabled={hostActivity !== 'active' || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen} onClick={event => { infoTrigger.current = event.currentTarget; stopSkip(); setReadingMenuOpen(false); setInfoView('preferences'); setPreferencesOpen(true); }}>设置</button>
          {hasWebCredits(credits) && <button {...nativeObject('credits','button','制作名单入口')} className="player-menu-only" type="button" disabled={hostActivity !== 'active' || preferencesOpen || historyPanelOpen || savePanelOpen || additionalContentOpen || customPageOpen} onClick={openCredits}>制作名单</button>}
          <button
            type="button"
            {...nativeObject('back','button','后退一步')} aria-label="后退一步"
            disabled={hostActivity !== "active" || snapshot.history?.canBack !== true}
            onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }}
            onClick={() => applyIntent({ kind: "back" }, pointerInput.current)}
          ><span aria-hidden="true">←</span><span>后退</span></button>
          <span className="player-history-controls__position" aria-label="历史位置">{snapshot.history?.cursor ?? 0}/{snapshot.history?.length ?? 0}</span>
          <button
            type="button"
            {...nativeObject('forward','button','前进一步')} aria-label="前进一步"
            disabled={hostActivity !== "active" || snapshot.history?.canForward !== true}
            onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }}
            onClick={() => applyIntent({ kind: "forward" }, pointerInput.current)}
          ><span>前进</span><span aria-hidden="true">→</span></button>
          <button
            type="button"
            className="player-history-controls__open"
            {...nativeObject('history','button','历史按钮')} aria-label={historyPanelOpen ? "关闭剧情历史" : "打开剧情历史"}
            aria-expanded={historyPanelOpen}
            onClick={event => { historyDialogTrigger.current = event.currentTarget; setReadingMenuOpen(false); if (historyPanelOpen) closeHistoryPanel(); else setHistoryPanelOpen(true); }}
          ><span aria-hidden="true">☰</span><span>历史</span></button>
          <button
            ref={additionalContentTrigger}
            type="button"
            className="player-history-controls__additional player-menu-only"
            {...nativeObject('additional','button','附加内容按钮')} aria-label={additionalContentOpen ? "关闭附加内容" : "打开附加内容"}
            aria-expanded={additionalContentOpen}
            disabled={snapshot.sceneReplay.active || hostActivity !== "active" || snapshot.status === "waiting-effect" || snapshot.status === "waiting-barrier"}
            onClick={() => {
              if (additionalContentOpen) closeAdditionalContent();
              else openAdditionalContent();
            }}
          ><span aria-hidden="true">✦</span><span>附加内容</span></button>
        </nav>
        {historyPanelOpen && (
          <aside {...panelProps('history')} ref={historyPanelElement} className="player-history-panel" role="dialog" aria-label="剧情历史" aria-modal="true">
            <PlayerPanelRegion enabled={historyLayout.enabled} rect={historyLayout.layout?.secondary} kind="secondary">
            <header>
              <div><span>HISTORY</span><h2 {...nativeObject('heading','text','剧情历史标题')}>剧情历史</h2></div>
              <button type="button" {...nativeObject('return','return','关闭剧情历史')} aria-label="关闭剧情历史" onClick={closeHistoryPanel}>关闭</button>
            </header>
            </PlayerPanelRegion>
            <PlayerPanelRegion enabled={historyLayout.enabled} rect={historyLayout.layout?.primary} kind="primary">
            {panelComponents("history", true)}
            {snapshot.history === null ? <p className="player-history-panel__empty">故事开始后会在这里显示历史。</p> : <PlayerHistoryContent history={snapshot.history} locale={typography.locale} speakerNames={speakerNames} selections={historySelections} canNavigate={hostActivity === 'active'} voicePlayback={{ active: hostActivity === 'active', muted: effectiveMuted || silentReading, volume: galAudioGainV1(settingsApplication, 'voice'), onStart: beginHistoryVoice, onPlaying: setHistoryVoicePlaying, onLeave: leaveHistoryVoice }} voiceFor={(entryId, event) => {
              if (event.kind !== 'dialogue' && event.kind !== 'narration') return undefined;
              const localized = resolvePlayerLocalizedMediaV1(snapshot.localization.selectedLocale, snapshot.localization.sourceLocale, event.textId, project.assets.assets, mediaAssets);
              if (localized.voiceMapped) return localized.voice && localized.voice.mimeType.startsWith('audio/') ? { source: localized.voice, volume: 1 } : null;
              const reference = historyVoices?.get(entryId); if (!reference) return undefined;
              const source = localized.stageSources.find(source => source.assetId === reference.assetId && source.mimeType.startsWith('audio/'));
              return source ? { source, volume: reference.volume, ...(reference.range ? { range: reference.range } : {}) } : null;
            }} renderText={text => <PlayerRichText text={text} locale={typography.locale} />} onNavigate={entryId => {
              applyIntent({ kind: 'history-back-to', entryId }, pointerInput.current);
              setHistoryPanelOpen(false);
              queueMicrotask(() => reading.element.current?.focus({ preventScroll: true }));
            }} />}
            </PlayerPanelRegion>
            {panelComponents("history")}{panelAudit("history")}
          </aside>
        )}
        {additionalContentOpen && (
          <aside {...panelProps(additionalSurface)} ref={additionalContentPanel} className="player-additional-content" data-collection-navigation={additionalLayout.enabled ? undefined : additionalContentView} data-gallery-preview={selectedGalleryAssetId !== null} role="dialog" aria-label="附加内容" aria-modal="true">
            <PlayerPanelRegion enabled={additionalLayout.enabled} rect={additionalLayout.layout?.secondary} kind="secondary">
            <header>
              <div>{additionalLayout.enabled && <span>EXTRAS</span>}<h2 {...nativeObject('heading','text','鉴赏页面标题')}>{additionalLayout.enabled ? WEB_ADDITIONAL_LAYOUT_LABELS[additionalSurface] : "附加内容"}</h2></div>
              {!additionalLayout.enabled && additionalContentView !== "overview" && <button className="player-collection-overview" ref={additionalContentDetailBack} type="button" {...nativeObject('overview','return','返回附加内容总览')} aria-label="返回附加内容总览" onClick={() => { setSelectedGalleryAssetId(null); setAdditionalContentView("overview"); }}>← 返回总览</button>}
              <button {...nativeObject('return','return','返回游戏按钮')} ref={additionalContentClose} type="button" onClick={closeAdditionalContent}>{additionalReturnLabel}</button>
              {additionalLayout.enabled && additionalContentView !== "overview" && <button ref={additionalContentDetailBack} type="button" {...nativeObject('overview','return','返回附加内容总览')} aria-label="返回附加内容总览" onClick={() => setAdditionalContentView("overview")}>← 返回总览</button>}
            </header>
            </PlayerPanelRegion>
            <PlayerPanelRegion enabled={additionalLayout.enabled} rect={additionalLayout.layout?.primary} kind="primary">
            {collection.error && <p className="player-collection-error" role="alert">本机收藏记录暂时无法读取或保存。本次记录仍在，请保留故事存档后重试。<button type="button" onClick={collection.retry}>重试保存收藏</button></p>}
            {replayArchive.error && <p className="player-collection-error" role="alert">本机回想记录暂时无法读取或保存。本次游玩仍可继续，请稍后重试。<button type="button" onClick={replayArchive.retry}>重试保存回想</button></p>}
            {additionalContentView === "overview" && <>
              <p {...nativeObject('intro','text','鉴赏说明')} className="player-additional-content__intro">随着剧情推进，已发现的收藏与结局会自动记录在这里。</p>
              <div className="player-additional-content__grid">
                {([
                  ["CG 画廊", "在剧情中看过的画面会自动收录", snapshot.additionalContent.gallery, "gallery"],
                  ["场景回想", "达成相关结局后，可以重温对应场景", snapshot.additionalContent.replay, "replay"],
                  ["音乐室", "在剧情中听过的音乐会自动收录", snapshot.additionalContent.music, "music"],
                  ["结局", "达成的结局会自动记录", snapshot.additionalContent.endings, "endings"]
                ] as const).map(([title, description, category, target]) => (
                  <section {...nativeObject('category_'+target,'card',title+'分类卡片')} key={title} role="group" aria-label={title} data-empty={category.total === 0} data-locked={category.locked}>
                    <span>{category.total === 0 ? "暂无内容" : `${category.unlocked} / ${category.total} 已发现`}</span>
                    <h3 {...nativeObject('category_'+target+'_title','text',title+'标题')}>{title}</h3>
                    <p>{description}</p>
                    {category.total > 0 && category.locked > 0 && <small>{category.locked} 项尚未发现</small>}
                    {target !== null && <button {...nativeObject('category_'+target+'_open','button',title+'入口按钮')} ref={target === "gallery" ? galleryOverviewTrigger : target === "replay" ? replayOverviewTrigger : target === "music" ? musicOverviewTrigger : endingOverviewTrigger} type="button" disabled={category.total === 0} aria-label={`查看 ${title}`} onClick={() => {
                      additionalOverviewScroll.current = additionalContentPanel.current?.scrollTop ?? 0;
                      setAdditionalContentView(target);
                    }}>查看内容</button>}
                  </section>
                ))}
              </div>
            </>}
            {additionalContentView === "gallery" && <section className="player-additional-content__detail" role="region" aria-label="CG 画廊内容">
              {!additionalLayout.enabled && <div className="player-additional-content__detail-heading">
                <div><span>GALLERY</span><h3 {...nativeObject('section_heading','text','画廊内容标题')}>CG 画廊</h3><p>{snapshot.additionalContent.gallery.unlocked} / {snapshot.additionalContent.gallery.total} 已发现</p></div>
              </div>}
              {additionalLayout.enabled && <p>{snapshot.additionalContent.gallery.unlocked} / {snapshot.additionalContent.gallery.total} 已发现</p>}
              {snapshot.additionalContent.galleryItems.length === 0
                ? <p {...nativeObject('empty','text','空内容提示')} className="player-additional-content__empty">这个故事暂时没有可收录的画面。</p>
                : <div className="player-additional-content__items">
                  {snapshot.additionalContent.galleryItems.map((item, index) => {
                    if (!item.unlocked && item.displayName === null) return <article {...nativeObject('gallery_'+item.assetId,'card','画廊图片卡片')} className="player-additional-content__item is-locked" key={item.assetId}>
                      <div aria-hidden="true">?</div><strong>未发现的画面</strong><span>继续推进剧情来发现</span>
                    </article>;
                    if (!item.unlocked) {
                      const cover = item.coverAssetId === null ? undefined : additionalContentSources.get(item.coverAssetId);
                      return <article {...nativeObject('gallery_'+item.assetId,'card',`画廊卡片 · ${item.displayName}`)} className="player-additional-content__item is-locked is-revealed" key={item.assetId}>
                        {cover?.mimeType.startsWith("image/") === true ? <DeferredAtlasImage atlas={cover.atlas} src={cover.url} alt="" /> : <div aria-hidden="true">◇</div>}
                        <strong>{item.displayName}</strong><span>尚未发现</span>
                      </article>;
                    }
                    if (item.displayName === null) return null;
                    const source = additionalContentSources.get(item.assetId);
                    const unavailable = source === undefined || !source.mimeType.startsWith("image/") || additionalContentMediaErrors.includes(item.assetId);
                    return <article {...nativeObject('gallery_'+item.assetId,'card',`画廊卡片 · ${item.displayName}`)} className="player-additional-content__item" key={item.assetId} data-resource={unavailable ? "missing" : "ready"}>
                      {unavailable ? <div className="player-additional-content__missing" role="status" aria-label={`${item.displayName} 资源状态`}>
                        <strong>{item.displayName}</strong><span>资源暂不可用</span><small>收藏记录仍然保留，请稍后重试。</small>
                        {(source !== undefined || onRetryMedia !== undefined) && <button type="button" onClick={() => { setAdditionalContentMediaErrors(current => current.filter(id => id !== item.assetId)); onRetryMedia?.(); }}>重试资源</button>}
                      </div> : <button {...nativeObject('gallery_open_'+item.assetId,'button',`查看画面 · ${item.displayName}`)} type="button" aria-label={`查看画面 ${item.displayName}`} onClick={(event) => { galleryPreviewTrigger.current = event.currentTarget; setSelectedGalleryAssetId(item.assetId); }}>
                        <DeferredAtlasImage atlas={source.atlas} src={source.url} alt={item.displayName} onResourceFailure={() => setAdditionalContentMediaErrors((current) => [...new Set([...current, item.assetId])])} onError={() => setAdditionalContentMediaErrors((current) => [...new Set([...current, item.assetId])])} />
                        <span><small>画面 {index + 1}</small><strong {...nativeObject('gallery_title_'+item.assetId,'text',`画面名称 · ${item.displayName}`)}>{item.displayName}</strong></span>
                      </button>}
                    </article>;
                  })}
                </div>}
            </section>}
            {additionalContentView === "replay" && <section className="player-additional-content__detail" role="region" aria-label="场景回想内容">
              {!additionalLayout.enabled && <div className="player-additional-content__detail-heading">
                <div><span>SCENE REPLAY</span><h3 {...nativeObject('section_heading','text','场景回想内容标题')}>场景回想</h3><p>{snapshot.additionalContent.replay.unlocked} / {snapshot.additionalContent.replay.total} 已解锁</p></div>
              </div>}
              {additionalLayout.enabled && <p>{snapshot.additionalContent.replay.unlocked} / {snapshot.additionalContent.replay.total} 已解锁</p>}
              <p className="player-additional-content__replay-note">回想会从你实际走过的场景入口重新开始；退出后，剧情、演出和播放状态都会回到进入前。</p>
              {snapshot.sceneReplay.error !== null && <p className="player-additional-content__replay-error" role="alert">{snapshot.sceneReplay.error}</p>}
              {snapshot.additionalContent.replayItems.some(item => item.unlocked && !canEnterPlayerCoreReplayV1(state, item.replayId) && !editorPreview?.appearanceSample?.replayIds?.includes(item.replayId)) && <div className="player-replay-context">
                <p>这段回想尚未保留路线入口。请读取包含该场景的旧存档，或重新走过对应路线；之后可直接从这里重温。</p>
                {saveStore && <button type="button" onClick={() => { setAdditionalContentOpen(false); openSavePanel('load'); }}>读取路线存档</button>}
              </div>}
              {snapshot.additionalContent.replayItems.length === 0
                ? <p {...nativeObject('empty','text','空内容提示')} className="player-additional-content__empty">这个故事暂时没有可回想的场景。</p>
                : <ol className="player-additional-content__replay">
                  {snapshot.additionalContent.replayItems.map((item, index) => {
                    const playable = canEnterPlayerCoreReplayV1(state,item.replayId);
                    const ready = playable || editorPreview?.appearanceSample?.replayIds?.includes(item.replayId);
                    return <li {...nativeObject('replay_'+item.replayId,'card',item.title ? `回想卡片 · ${item.title}` : '场景回想卡片')} key={item.replayId} data-unlocked={item.unlocked}>
                    <div className="player-additional-content__catalog-visual"><span>{String(index + 1).padStart(2, "0")}</span>
                    {item.coverAssetId !== null && additionalContentSources.get(item.coverAssetId)?.mimeType.startsWith("image/") === true && <DeferredAtlasImage atlas={additionalContentSources.get(item.coverAssetId)!.atlas} className="player-additional-content__catalog-cover" src={additionalContentSources.get(item.coverAssetId)!.url} alt="" />}
                    </div><div className="player-additional-content__catalog-copy"><strong {...(item.title ? nativeObject('replay_title_'+item.replayId,'text',`回想名称 · ${item.title}`) : {})}>{item.title ?? "未解锁的场景"}</strong><small>{!item.unlocked ? "达成相关结局后解锁" : ready ? "按当时的路线重温 · 原进度保持" : "已解锁 · 等待路线入口"}</small></div>
                    <button {...nativeObject((item.unlocked?'replay_open_':'replay_locked_')+item.replayId,'button',item.title ? `回想按钮 · ${item.title}` : '回想按钮')} type="button" disabled={!ready} aria-label={item.unlocked ? `开始回想 ${item.title}` : `场景 ${index + 1} 尚未解锁`} onClick={() => {if(playable)enterSceneReplay(item.replayId);}}>{item.unlocked ? "开始回想" : "未解锁"}</button>
                  </li>;
                  })}
                </ol>}
            </section>}
            {additionalContentView === "music" && <section className="player-additional-content__detail" role="region" aria-label="音乐室内容">
              {!additionalLayout.enabled && <div className="player-additional-content__detail-heading">
                <div><span>MUSIC</span><h3 {...nativeObject('section_heading','text','音乐室内容标题')}>音乐室</h3><p>{snapshot.additionalContent.music.unlocked} / {snapshot.additionalContent.music.total} 已收录</p></div>
              </div>}
              {additionalLayout.enabled && <p>{snapshot.additionalContent.music.unlocked} / {snapshot.additionalContent.music.total} 已收录</p>}
              {snapshot.additionalContent.musicItems.length === 0
                ? <p {...nativeObject('empty','text','空内容提示')} className="player-additional-content__empty">这个故事暂时没有可收录的音乐。</p>
                : <ol className="player-additional-content__music">
                  {snapshot.additionalContent.musicItems.map((item, index) => {
                    if (!item.unlocked) return <li {...nativeObject('music_'+item.assetId,'card',item.displayName ? `音乐卡片 · ${item.displayName}` : '未收录音乐卡片')} className="is-locked" key={item.assetId}>
                      <div className="player-additional-content__catalog-visual"><span>{String(index + 1).padStart(2, "0")}</span>
                      {item.coverAssetId !== null && additionalContentSources.get(item.coverAssetId)?.mimeType.startsWith("image/") === true && <DeferredAtlasImage atlas={additionalContentSources.get(item.coverAssetId)!.atlas} className="player-additional-content__catalog-cover" src={additionalContentSources.get(item.coverAssetId)!.url} alt="" />}
                      </div><div className="player-additional-content__catalog-copy"><strong>{item.displayName ?? "未发现的音乐"}</strong><small>继续推进剧情来收录</small></div>
                    </li>;
                    const source = additionalContentSources.get(item.assetId);
                    const unavailable = source === undefined || !source.mimeType.startsWith("audio/") || additionalContentMediaErrors.includes(item.assetId);
                    return <li {...nativeObject('music_'+item.assetId,'card',item.displayName ? `音乐卡片 · ${item.displayName}` : '音乐条目卡片')} key={item.assetId} data-resource={unavailable ? "missing" : "ready"}>
                      <div className="player-additional-content__catalog-visual"><span>{String(index + 1).padStart(2, "0")}</span>
                        {item.coverAssetId !== null && additionalContentSources.get(item.coverAssetId)?.mimeType.startsWith("image/") === true && <DeferredAtlasImage atlas={additionalContentSources.get(item.coverAssetId)!.atlas} className="player-additional-content__catalog-cover" src={additionalContentSources.get(item.coverAssetId)!.url} alt="" />}
                      </div><div className="player-additional-content__catalog-copy"><strong {...nativeObject('music_title_'+item.assetId,'text',`曲目名称 · ${item.displayName}`)}>{item.displayName}</strong>{unavailable
                        ? <><small role="status">资源暂不可用，收录记录仍然保留。</small>{onRetryMedia !== undefined && <button type="button" onClick={() => { setAdditionalContentMediaErrors([]); onRetryMedia(); }}>重试资源</button>}</>
                        : <PlayerMusicPreview src={source.url} label={`试听 ${item.displayName}`} muted={effectiveMuted} volume={galAudioGainV1(settingsApplication, 'bgm')} active={hostActivity === "active"} onError={() => setAdditionalContentMediaErrors((current) => [...new Set([...current, item.assetId])])} />}</div>
                    </li>;
                  })}
                </ol>}
            </section>}
            {additionalContentView === "endings" && <section className="player-additional-content__detail" role="region" aria-label="结局内容">
              {!additionalLayout.enabled && <div className="player-additional-content__detail-heading">
                <div><span>ENDINGS</span><h3 {...nativeObject('section_heading','text','结局收集内容标题')}>结局</h3><p>{snapshot.additionalContent.endings.unlocked} / {snapshot.additionalContent.endings.total} 已达成</p></div>
              </div>}
              {additionalLayout.enabled && <p>{snapshot.additionalContent.endings.unlocked} / {snapshot.additionalContent.endings.total} 已达成</p>}
              {snapshot.additionalContent.endingItems.length === 0
                ? <p {...nativeObject('empty','text','空内容提示')} className="player-additional-content__empty">这个故事暂时没有可记录的结局。</p>
                : <ol className="player-additional-content__endings">
                  {snapshot.additionalContent.endingItems.map((item, index) => {
                    const highlighted = item.unlocked && item.endingId === highlightedEndingId;
                    return <li {...nativeObject('ending_'+item.endingId,'card',item.name ? `结局卡片 · ${item.name}` : '结局记录卡片')} key={item.endingId}
                      data-unlocked={item.unlocked} aria-current={highlighted || undefined}
                      tabIndex={highlighted ? -1 : undefined} ref={highlighted ? highlightedEndingCard : undefined}>
                    <div className="player-additional-content__catalog-visual"><span>{String(index + 1).padStart(2, "0")}</span>
                    {item.coverAssetId !== null && additionalContentSources.get(item.coverAssetId)?.mimeType.startsWith("image/") === true && <DeferredAtlasImage atlas={additionalContentSources.get(item.coverAssetId)!.atlas} className="player-additional-content__catalog-cover" src={additionalContentSources.get(item.coverAssetId)!.url} alt="" />}
                    </div><div className="player-additional-content__catalog-copy">
                      <strong {...(item.name ? nativeObject('ending_name_'+item.endingId,'text',`记录名称 · ${item.name}`) : {})}>{item.name ?? "未发现的结局"}</strong>
                      <small>{item.unlocked ? "已达成" : "继续探索不同选择"}</small>
                    </div>{highlighted && <span className="player-ending-current-badge">本次结局</span>}
                  </li>;
                  })}
                </ol>}
            </section>}
            {panelComponents(additionalSurface, true)}</PlayerPanelRegion>
            {panelComponents(additionalSurface)}{panelAudit(additionalSurface)}
            {selectedGalleryAssetId !== null && (() => {
              const item = snapshot.additionalContent.galleryItems.find(candidate => candidate.assetId === selectedGalleryAssetId);
              const source = additionalContentSources.get(selectedGalleryAssetId);
              const name = item?.unlocked ? item.displayName ?? "画面" : "画面";
              const unavailable = !item?.unlocked || !source?.mimeType.startsWith("image/") || additionalContentMediaErrors.includes(selectedGalleryAssetId);
              return <figure data-native-gallery-preview className="player-additional-content__preview" role="dialog" aria-modal="true" aria-label={`${name} 画面预览`}>
                {unavailable || !source ? <p role="status">资源暂不可用，关闭后可在画廊重试。收藏记录仍然保留。</p> : <DeferredAtlasImage atlas={source.atlas} src={source.url} alt="" onResourceFailure={() => setAdditionalContentMediaErrors(current => [...new Set([...current, selectedGalleryAssetId])])} onError={() => setAdditionalContentMediaErrors(current => [...new Set([...current, selectedGalleryAssetId])])} />}
                <figcaption {...nativeObject('viewer_controls','card','大图说明栏')}><strong {...nativeObject('viewer_title','text','大图名称')}>{name}</strong><button {...nativeObject('viewer_close','return','关闭大图按钮')} ref={galleryPreviewClose} type="button" aria-label="关闭画面预览" onClick={() => setSelectedGalleryAssetId(null)}>关闭预览</button></figcaption>
              </figure>;
            })()}
          </aside>
        )}
        {(typography.projectFont !== null || secondaryFontFailures.length > 0 || skinFonts.failedComponentFontIds.length > 0) && <output data-component-font-failure={skinFonts.failedComponentFontIds.length > 0 ? "true" : undefined} className="player-font-status" role="status" aria-label="字体状态">
          {typography.projectFont !== null && (fontStatus === "ready" ? `${typography.projectFont.displayName} · 项目字体已加载`
            : fontStatus === "loading" ? `${typography.projectFont.displayName} · 正在加载项目字体`
              : `${typography.projectFont.displayName} 加载失败，已回退到 ${typography.locale} 可读字体`)}
          {secondaryFontFailures.length > 0 && `${typography.projectFont !== null ? "；" : ""}${secondaryFontFailures.join("、")}加载失败，已使用系统字体。`}
          {skinFonts.failedComponentFontIds.length > 0 && `${typography.projectFont !== null || secondaryFontFailures.length > 0 ? "；" : ""}组件字体 ${skinFonts.failedComponentFontIds.map(id => String(project.assets.assets.find(asset => (asset.assetId ?? asset.id) === id)?.displayName ?? id)).join("、")}加载失败，已使用可读回退字体。`}
        </output>}
        {(localizedMedia.fallbackResourceIds.length > 0 || localizedMedia.missingResourceIds.length > 0) && (
          <output className={`player-media-locale-status${typography.projectFont === null ? " player-media-locale-status--first" : ""}`} role="status" aria-label="语言资源状态">
            {localizedMedia.fallbackResourceIds.length > 0
              ? `${snapshot.localization.selectedLocale} 缺少 ${localizedMedia.fallbackResourceIds.length} 个语言资源，已使用 ${snapshot.localization.sourceLocale} 资源`
              : `${snapshot.localization.selectedLocale} 缺少 ${localizedMedia.missingResourceIds.length} 个语言资源，当前资源不可用`}
          </output>
        )}
        <div hidden={content.kind === 'title'} inert={historyPanelOpen} className="player-playback-controls" aria-label="播放控制">
          <h3 className="player-menu-only player-menu-section-title">自动阅读与快进</h3>
          <label className="player-menu-only">自动阅读节奏<select aria-label="自动阅读节奏" value={readingPace} onChange={event => {
            const pace = event.target.value as PlayerReadingPace; setReadingPace(pace);
            try { if (!editorPreview) storePlayerReadingPace(globalThis.localStorage, project.manifest.projectId, pace); } catch { /* Denied storage does not block reading. */ }
          }}><option value="standard">标准</option><option value="calm">从容</option><option value="brisk">快速</option><option value="policy">原速</option></select></label>
          {content.kind !== 'title' && snapshot.localization.availableLocales.length > 1 && <>
            <label className="player-locale-control player-menu-only">语言<select {...nativeObject('locale','input','显示语言')} aria-label="显示语言" value={snapshot.localization.selectedLocale} onChange={(event) => {
              const locale = event.target.value;
              setState((current) => configurePlayerCoreLocaleV1(current, locale));
              if (!editorPreview) storePlayerLocalePreference(project.manifest.projectId, locale);
            }}>{snapshot.localization.availableLocales.map((locale) => <option key={locale} value={locale}>{locale}</option>)}</select></label>
            <span className="player-menu-only" role="status" aria-label="语言状态">{snapshot.localization.selectedLocale === snapshot.localization.sourceLocale
              ? `${snapshot.localization.sourceLocale} · 工程源语言`
              : snapshot.localization.missingTranslationCount > 0
                ? `${snapshot.localization.selectedLocale} · ${snapshot.localization.missingTranslationCount} 项缺失译文继续显示 ${snapshot.localization.sourceLocale} 原文`
                : `${snapshot.localization.selectedLocale} · 翻译完整`}</span>
          </>}
          <button
            type="button"
            {...nativeObject('auto','button','自动播放')} aria-label="自动播放"
            aria-pressed={autoEnabled}
            disabled={!!sceneRange || delayedVoice || snapshot.status !== "presenting" || (content.kind !== "dialogue" && content.kind !== "narration")}
            onClick={() => {
              stopSkip();
              setAutoEnabled((enabled) => {
                setAutoPlayback(enabled ? "off" : hostActivity === "active" ? (textReady ? "waiting" : "waiting-text") : "suspended");
                return !enabled;
              });
            }}
          >自动</button>
          {autoVoice && !silentReading && (content.kind === 'dialogue' || content.kind === 'narration') && <button className="player-menu-only" type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy' || !!audioElements.current.get('voice')?.error || audioElements.current.get('voice')?.dataset.voiceFailed === 'true'} title="从头重听当前语音，不改变剧情、阅读位置或个人音量" onClick={() => {
            const voice = audioElements.current.get('voice'); if (!voice) return;
            stopSkip(); setAutoEnabled(false); setAutoPlayback('off'); setReadingMenuOpen(false);
            voice.dataset.voiceCompleted = 'false'; setVoicePlaying(!voice.paused);
            if (!replayPlayerAudioClip(voice)) {
              try { voice.currentTime = 0; } catch { /* Metadata may still be loading; play starts at zero. */ }
              requestAudio(voice);
            }
            queueMicrotask(() => reading.element.current?.focus({ preventScroll: true }));
          }}>重听当前语音</button>}
          {readingMenuOpen && !silentReading && appliedAudio.length > 0 && !(readingMediaSurface && (failedAudio.length > 0 || delayedAudio.length > 0)) && <button className="player-menu-only" type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy'} onClick={() => { setReadingMenuOpen(false); chooseSilentReading(); }}>本次先无声阅读</button>}
          <button
            type="button"
            {...nativeObject('skip_read','button','快进已读')} aria-label="快进已读"
            aria-pressed={skipMode === "skipRead"}
            disabled={snapshot.status !== "presenting"}
            onPointerDown={() => { if (skipActivation === "hold") startSkip("skipRead"); }}
            onKeyDown={(event) => { if (skipActivation === "hold" && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); event.stopPropagation(); startSkip("skipRead"); } }}
            onClick={() => { if (skipActivation === "toggle") { if (skipMode === "skipRead") stopSkip(); else startSkip("skipRead"); } }}
          >已读</button>
          <button
            type="button"
            className="player-menu-only"
            {...nativeObject('skip_all','button','快进全部')} aria-label="快进全部"
            aria-pressed={skipMode === "skipAll"}
            disabled={snapshot.status !== "presenting"}
            onPointerDown={() => { if (skipActivation === "hold") startSkip("skipAll"); }}
            onKeyDown={(event) => { if (skipActivation === "hold" && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); event.stopPropagation(); startSkip("skipAll"); } }}
            onClick={() => { if (skipActivation === "toggle") { if (skipMode === "skipAll") stopSkip(); else startSkip("skipAll"); } }}
          >全部</button>
          <label className="player-menu-only">方式<select aria-label="快进激活方式" value={skipActivation} onChange={(event) => { stopSkip(); setSkipActivation(event.target.value as WorldPlayerSkipActivationV1); }}><option value="toggle">切换</option><option value="hold">按住</option></select></label>
          <label className="player-menu-only">速度<select aria-label="快进速度" value={String(skipSpeed)} onChange={(event) => { stopSkip(); setSkipSpeed(event.target.value === "instant" ? "instant" : Number(event.target.value) as 5 | 10 | 20 | 40); }}><option value="5">5×</option><option value="10">10×</option><option value="20">20×</option><option value="40">40×</option><option value="instant">瞬时</option></select></label>
          <span aria-live="polite">{(autoEnabled || skipActive) && stageImagesPending ? "等待画面资源，准备好后继续" : autoEnabled ? readingMenuOpen ? "返回故事后继续自动阅读" : autoPlayback === 'waiting-reading' ? "请向下读完本段，再自动继续" : autoPlayback === "suspended" ? "自动播放已暂停" : autoPlayback === "waiting-voice" ? "等待语音结束，可关闭自动播放切回手动" : "自动播放中" : autoPlayback === "stopped" ? "自动播放已停止" : "自动播放关闭"}</span>
        </div>
        {saveStore !== undefined && !snapshot.sceneReplay.active && (
          <aside className="player-save" data-open={savePanelOpen} inert={historyPanelOpen}>
            <h3 hidden={content.kind === 'title'} className="player-menu-only player-menu-section-title">进度与备份</h3>
            <div hidden={content.kind === 'title'} className="player-save__quick-controls player-menu-only" aria-label="快速存读档">
              <button type="button" disabled={hostActivity !== "active" || saveOperation === "busy" || !saveBoundaryAllowed} onClick={() => void saveToSlot("quick", "quick-1")}>快速保存</button>
              <button type="button" disabled={hostActivity !== "active" || saveOperation === "busy" || quickSlot === undefined} onClick={() => requestLoadFromSlot("quick-1")}>快速读取</button>
            </div>
            <button
              ref={saveToggle}
              hidden={content.kind === 'title'}
              className="player-save__toggle"
              type="button"
              aria-expanded={savePanelOpen}
              aria-controls="player-save-panel"
              onClick={() => {
                if (savePanelOpen) closeSavePanel(); else { setSaveView("manual"); openSavePanel("save"); }
              }}
            >存读档</button>
            {savePanelOpen && (
              <dialog {...panelProps('save')} ref={saveDialog} id="player-save-panel" className="player-save__panel" aria-label="存读档槽位" aria-modal="true" onCancel={event => { event.preventDefault(); if (sessionRead.isPending() || pendingRead && saveOperation !== 'busy') cancelRead(); else if (saveOperation === 'busy') backupPreparation.current?.cancel(); else closeSavePanel(); }}>
                <PlayerPanelRegion enabled={saveLayout.enabled} rect={saveLayout.layout?.secondary} kind="secondary">
                <header><strong {...nativeObject('heading','text','存读档标题')}>{saveView === "backup" ? "存档备份与恢复" : saveIntent === "save" ? "保存进度" : "读取进度"}</strong><button type="button" {...nativeObject('return','return','关闭存读档')} aria-label="关闭存读档" autoFocus={!editorPreview || document.hasFocus()} disabled={saveOperation === "busy" && !backupCancellable} onClick={closeSavePanel}>{publicationBackupReturn.current ? "返回游戏信息 ×" : "返回故事 ×"}</button><span data-save-message role={saveOperation === "error" || saveOperation === 'saved' && saveList.phase === 'error' ? "alert" : "status"}>{saveMessage}{saveOperation === "error" && saveMessage === "存档损坏或与当前构建不兼容" && <small>读取失败不会修改当前剧情或原存档，可返回故事或尝试其他存档。</small>}</span></header>
                </PlayerPanelRegion>
                <PlayerPanelRegion enabled={saveLayout.enabled} rect={saveLayout.layout?.primary} kind="primary">
                {panelComponents("save", true)}
                <PlayerSaveListNotice phase={saveList.phase} timedOut={saveList.timedOut} disabled={hostActivity !== 'active' || saveOperation === 'busy'} retry={() => void refreshSaveSlots(true)} />
                {sessionRead.pending && <div className="player-load-wait" role="status" aria-live="polite"><span>{sessionRead.pending.phase === 'reading' ? '正在读取本机存档…' : '正在完整校验并准备故事…'} 长篇记录可能需要更久，取消不会改变当前进度或原记录。</span><button type="button" onClick={cancelRead}>取消读取</button></div>}
                {pendingRead ? <section className="player-load-confirm" role="region" aria-label="确认读取存档" aria-busy={sessionRead.pending !== null}>
                  <h3>读取{playerSaveLabel(pendingRead.slotId)}？</h3><p>当前未保存的进度会被所选存档替换。取消可回到槽位列表。</p>
                  <p>当前：{project.scenes.find(scene => scene.id === state.runtimeState?.cursor.sceneId)?.title ?? '当前故事'}</p>
                  <div className="player-load-confirm__target"><strong>将读取的进度</strong><div><PlayerSaveDetails slot={pendingRead.slot} /></div></div>
                  <footer>{!sessionRead.pending && <button type="button" autoFocus onClick={cancelRead}>取消读取</button>}<button type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy'} onClick={() => void loadFromSlot(pendingRead.slotId, pendingRead.expectedArtifactHash)}>确认读取</button></footer>
                </section> : <>
                <nav className="player-save-intent" aria-label="存读档操作"><button type="button" disabled={saveOperation === 'busy' || !saveBoundaryAllowed || snapshot.sceneReplay.active} {...nativeObject('intent_save','button','保存模式')} aria-pressed={saveIntent === 'save'} onClick={() => { setSaveIntent('save'); setPendingOverwrite(null); if (saveView !== 'manual' && saveView !== 'quick') setSaveView('manual'); }}>保存进度</button><button ref={readIntentTrigger} type="button" disabled={saveOperation === 'busy'} {...nativeObject('intent_load','button','读取模式')} aria-pressed={saveIntent === 'load'} onClick={() => { setSaveIntent('load'); setPendingOverwrite(null); }}>读取进度</button></nav>
                <p className="player-save-intro">{saveIntent === 'save' ? '选择一个手动或快速槽位保存当前故事。已有存档需要确认覆盖。' : '选择一个已有存档继续阅读。空槽位没有可读取的进度。'}</p>
                {saveIntent === 'save' && saveView === 'manual' && saveStore.writeIfUnchanged === undefined && <p role="note">当前宿主不支持安全手动保存，请使用本游戏 Web 播放器，或从备份页导出当前进度。读取原存档不受影响。</p>}
                <nav className="player-save__views" aria-label="存档类型">
                  <button type="button" disabled={saveOperation === "busy"} {...nativeObject('tab_manual','button','手动标签')} aria-pressed={saveView === "manual"} onClick={() => setSaveView("manual")}>手动</button>
                  <button type="button" disabled={saveOperation === "busy"} {...nativeObject('tab_auto','button','自动标签')} aria-pressed={saveView === "auto"} onClick={() => { setSaveIntent("load"); setSaveView("auto"); }}>自动</button>
                  <button type="button" disabled={saveOperation === "busy"} {...nativeObject('tab_quick','button','快速标签')} aria-pressed={saveView === "quick"} onClick={() => setSaveView("quick")}>快速</button>
                  <button type="button" disabled={saveOperation === "busy"} {...nativeObject('tab_checkpoint','button','检查点标签')} aria-pressed={saveView === "checkpoint"} onClick={() => { setSaveIntent("load"); setSaveView("checkpoint"); }}>检查点</button>
                  <button type="button" disabled={saveOperation === "busy"} {...nativeObject('tab_backup','button','备份标签')} aria-pressed={saveView === "backup"} onClick={() => setSaveView("backup")}>备份</button>
                </nav>
                {saveView === "backup" && saveCoordinator !== undefined && <PlayerSaveBackupPanel key={`${project.manifest.projectId}:${snapshot.identities.buildId}`} state={state} store={saveStore} coordinator={saveCoordinator} slots={saveSlots}
                  currentAllowed={saveBoundaryAllowed && !snapshot.sceneReplay.active} captureCurrent={signal => captureCurrentSlot("manual", "manual-1", state, snapshot, undefined, signal)}
                  onImported={async () => { if (!await refreshSaveSlots(true)) throw Error('存档列表尚未刷新'); }} onRead={requestLoadFromSlot} externalBusy={saveOperation === "busy"} listReady={saveListReady}
                  active={hostActivity === 'active'} preparationControl={backupPreparation} validateBackup={async (captured, serialized, signal) => (await sessionRunner.run({ kind: 'load', state: captured, serialized }, signal)).result}
                  onBusyChange={(busy, cancellable) => { setBackupCancellable(!!cancellable); setSaveOperation(busy ? "busy" : "idle"); setSaveMessage(busy ? "正在处理备份…" : "备份与恢复"); }}
                  isCurrent={() => saveContext.current.projectId === project.manifest.projectId && saveContext.current.store === saveStore && liveState.current.artifacts?.manifest.buildId === snapshot.identities.buildId} />}
                {saveView !== 'backup' && <div className="player-save-grid">{(saveView === 'manual' ? Array.from({ length: 6 }, (_, index) => `manual-${savePage * 6 + index + 1}`) : saveView === 'auto' ? Array.from({ length: 5 }, (_, index) => `auto-${index + 1}`) : saveView === 'checkpoint' ? Array.from({ length: 3 }, (_, index) => `checkpoint-${index + 1}`) : ['quick-1']).map(slotId => {
                  const slot = saveSlots.find(candidate => candidate.slotId === slotId);
                  return <PlayerSaveCard {...nativeObject('slot_'+slotId,'card',playerSaveLabel(slotId))} key={slotId} slotId={slotId} slot={slot} intent={saveIntent} buttonLooks={buttonLooks} lookSample={saveLookSample&&slotId===saveLookSample.kind+"-1"?saveLookSample.action:undefined} buttonPreview={actionPreview} reducedMotion={actionLookReduced} busy={saveOperation==='busy'} verified={saveListReady} disabled={hostActivity !== 'active' || saveOperation === 'busy' || !saveListReady} canSave={saveBoundaryAllowed && !snapshot.sceneReplay.active && (saveView !== 'manual' || saveStore.writeIfUnchanged !== undefined)} overwrite={pendingOverwrite?.slotId === slotId}
                    preview={<PlayerSavePreview projectId={project.manifest.projectId} slot={slot} store={saveStore} />}
                    onSave={() => slotId.startsWith('quick-') ? void saveToSlot('quick', slotId) : requestSaveToSlot(slotId)} onRead={() => requestLoadFromSlot(slotId)} />;
                })}</div>}
                {saveView === 'manual' && <nav className="player-save__pages" aria-label="手动存档分页"><button type="button" disabled={savePage === 0 || saveOperation === 'busy'} onClick={() => { setSavePage(0); setPendingOverwrite(null); }}>上一页</button><span>第 {savePage + 1} / 2 页</span><button type="button" disabled={savePage === 1 || saveOperation === 'busy'} onClick={() => { setSavePage(1); setPendingOverwrite(null); }}>下一页</button></nav>}
                </>}
                </PlayerPanelRegion>
                {panelComponents("save")}{panelAudit("save")}
              </dialog>
            )}
          </aside>
        )}
        {readingMenuOpen && !editorPreview && <PlayerPublicationTools onOpenBackup={openPublicationBackup} onOpenManager={openPublicationManager} />}
        </PlayerPanelRegion>
        {readingMenuOpen && <>{panelComponents("menu")}{panelAudit("menu")}</>}
        </div>
        {saveFeedback && !readingResume.restored && !interruptedAudio && !interruptedVideo && !savePanelOpen && !storyAdvance.busy && !storyAdvance.error && !playbackAdvance.busy && !playbackAdvance.error && <p className="player-save-feedback" role="status" aria-live="polite">{saveFeedback}</p>}
        {(playbackAdvance.busy || playbackAdvance.error) && !readingMenuOpen && !preferencesOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen && !artworkView && <aside className="player-story-progress" role={playbackAdvance.error ? 'alert' : 'status'}>
          <span>{playbackAdvance.error ?? (autoEnabled ? '正在自动继续，当前句保持不变…' : '正在快进，当前句保持不变…')}</span>
          <button type="button" onClick={() => { playbackAdvance.cancel(); stopSkip(); setAutoEnabled(false); setAutoPlayback('off'); reading.element.current?.focus({ preventScroll: true }); }}>{playbackAdvance.error ? '切回手动阅读' : '停止并留在当前句'}</button>
        </aside>}
        {content.kind !== 'title' && sessionRead.pending && !savePanelOpen && <aside className="player-story-progress" role="status"><span>正在完整校验并准备故事… 当前进度保持不变。</span><button type="button" onClick={() => cancelActiveRead()}>取消读取</button></aside>}

        {!readingMediaSurface && content.kind !== 'choice' && mediaError}

        {content.kind === "title" && (
          <div className="player-title-screen">
            {cover?.url && failedCover !== cover.url && skin?.title.coverMode !== "stage" && <img className="player-title-cover" src={cover.url} alt="" onError={() => setFailedCover(cover.url)} />}
            <PlayerLayoutBox rect={componentLayout?.primary} kind="info">
            <p className="player-eyebrow">{appearance === null ? "A WORLd STUDIO STORY" : "视觉小说"}</p>
            <h1>{snapshot.title}</h1>
            {appearance === null ? <p>同一个故事核心，面向每一块屏幕。</p> : appearance.titleTagline && <p className="player-title-tagline">{appearance.titleTagline}</p>}
            </PlayerLayoutBox>
            <PlayerLayoutBox rect={componentLayout?.secondary} kind="actions">
            {layoutSurface === "title" && inlineLayoutComponents}
            {saveStore && !savePanelOpen && <PlayerSaveListNotice phase={saveList.phase} timedOut={saveList.timedOut} disabled={hostActivity !== 'active' || saveOperation === 'busy'} retry={() => void refreshSaveSlots(true)} />}
            {latestSlot && saveStore && recoveryOperation !== 'scanning' && (recoveryCandidate === null || !recoveryBuildCompatible) && <section className="player-recent-save" aria-label="最近存档"><button className={latestSlotCompatible ? "player-primary" : "player-secondary"} type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy' || !saveListReady} onClick={() => {
              if (latestSlotCompatible) requestLoadFromSlot(latestSlot.slotId, latestSlot.sessionArtifactHash);
              else { setSaveView(latestSlot.kind); openSavePanel('load'); }
            }}>{latestSlotCompatible ? "继续最近存档" : "查看旧版存档"} <span aria-hidden="true">→</span></button><p>{playerSaveLabel(latestSlot.slotId)} · {latestSlot.sceneTitle} · {new Date(latestSlot.savedAtEpochMilliseconds).toLocaleString('zh-CN', { hour12: false })} · 本地时间</p>{!latestSlotCompatible && <p>这份进度来自尚未核对的版本，请在原版继续；也可查看存档并导出备份。</p>}</section>}
            {sessionRead.pending && !savePanelOpen && <div className="player-load-wait" role="status" aria-live="polite"><span>{sessionRead.pending.phase === 'reading' ? '正在读取本机存档…' : '正在完整校验并准备故事…'} 长篇记录可能需要更久，取消不会改变原记录。</span><button type="button" onClick={() => cancelActiveRead()}>取消读取</button></div>}
            <button ref={titleStartRef} data-title-start data-button-look="titleStart" data-player-excerpt-return className={latestSlotCompatible || recoveryCandidate !== null && recoveryBuildCompatible ? 'player-secondary' : 'player-primary'} type="button" disabled={hostActivity !== "active" || saveOperation === 'busy' || recoveryOperation === "scanning"} onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }} onClick={() => applyIntent({ kind: "primary" }, pointerInput.current)}>
              {skin?.title.startLabel ?? "开始故事"}
              <span aria-hidden="true">→</span>
            </button>
            {settingsApplication.ui.showInputHints && saveOperation !== 'busy' && recoveryOperation !== 'scanning' && <span className="player-hint">按 Enter 或空格开始</span>}
            <nav className="player-title-actions" aria-label="作品菜单">
              {saveStore !== undefined && <button ref={titleSaveTrigger} type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy'} onClick={() => openSavePanel("load")}>读取存档</button>}
              <button ref={titlePreferencesTrigger} type="button" {...nativeObject('preferences','button','打开玩家设置')} aria-label="打开玩家设置" disabled={hostActivity !== 'active' || saveOperation === 'busy'} onClick={event => { infoTrigger.current = event.currentTarget; setInfoView('preferences'); setPreferencesOpen(true); }}>设置</button>
              {hasWebCredits(credits) && <button type="button" disabled={hostActivity !== 'active' || saveOperation === 'busy'} onClick={openCredits}>制作名单</button>}
              <button ref={titleAdditionalContentTrigger} type="button" aria-label="打开附加内容" disabled={hostActivity !== 'active' || saveOperation === 'busy'} onClick={event => openAdditionalContent(event.currentTarget)}>附加内容</button>
              {snapshot.localization.availableLocales.length > 1 && <label className="player-title-locale">语言<select {...nativeObject('locale','input','显示语言')} aria-label="显示语言" disabled={saveOperation === 'busy'} value={snapshot.localization.selectedLocale} onChange={event => {
                const locale = event.target.value; setState(current => configurePlayerCoreLocaleV1(current, locale)); if (!editorPreview) storePlayerLocalePreference(project.manifest.projectId, locale);
              }}>{snapshot.localization.availableLocales.map(locale => <option key={locale} value={locale}>{locale}</option>)}</select></label>}
            </nav>
            {!editorPreview && !(preferencesOpen && infoView === 'publication') && <PlayerPublicationTools onOpenBackup={openPublicationBackup} onOpenManager={openPublicationManager} />}
            {recoveryStore !== undefined && (recoveryCandidate !== null || recoveryOperation === 'scanning' || recoveryOperation === 'error' || newStoryConfirmation) && <div className="player-title-recovery" aria-label="开始与恢复进度">
              <div className="player-recovery" role={recoveryOperation === "error" ? "alert" : "status"} aria-live="polite" aria-busy={recoveryOperation === "scanning"}>
                <div><strong>{newStoryConfirmation ? "确认开始新故事？" : recoveryCandidate ? "发现可恢复进度" : "恢复保护"}</strong>
                  <span>{newStoryConfirmation ? "将清除旧的自动恢复记录。手动、快速及检查点存档保持不变。" : recoveryMessage}</span>
                  {!newStoryConfirmation && recoveryCandidate !== null && <small>{project.scenes.find(scene => scene.id === recoveryCandidate.sceneId)?.title ?? recoveryCandidate.sceneId} · {new Date(recoveryCandidate.savedAtEpochMilliseconds).toLocaleString("zh-CN", { hour12: false })} · 本地时间</small>}
                  {!newStoryConfirmation && recoveryCandidate !== null && recoveryCandidate.buildId !== state.artifacts?.manifest.buildId && <span>{recoveryBuildCompatible ? "这份旧版进度已核对兼容，可以继续上次的故事。" : "这个进度来自尚未核对的游戏版本，不能在当前版本恢复。原记录仍保留，可用对应版本继续或确认开始新故事。"}</span>}
                  {newStoryConfirmation && recoveryOperation === "error" && <span>{recoveryMessage}</span>}
                </div>
                {newStoryConfirmation ? <>
                  <button type="button" disabled={hostActivity !== "active" || recoveryOperation === "scanning"} onClick={() => {
                    void clearRecovery().then(cleared => {
                      if (!cleared) return;
                      setNewStoryConfirmation(false);
                      if (audioActivity.current.hostActivity !== "active") return;
                      setReadingEventTimeline({});
                      setState(current => dispatchPlayerCoreIntentV1(current, project, { kind: "primary" }));
                    });
                  }}>确认开始新故事</button>
                  <button type="button" disabled={recoveryOperation === "scanning"} onClick={() => setNewStoryConfirmation(false)}>保留原进度</button>
                </> : <>
                  {recoveryOperation === "error" && <button type="button" disabled={saveOperation === 'busy'} onClick={() => {if(recoveryErrorAction==='load')void restoreRecovery();else setRecoveryScanAttempt(attempt=>attempt+1);}}>{recoveryErrorAction==='load'?'重试读取恢复记录':'重新检查恢复记录'}</button>}
                  {recoveryCandidate !== null && <button className="player-primary" type="button" disabled={hostActivity !== "active" || recoveryOperation === "scanning" || !recoveryBuildCompatible} onClick={() => void restoreRecovery()}>恢复上次进度</button>}
                  {(recoveryCandidate !== null || recoveryOperation === "error") && <button type="button" disabled={hostActivity !== "active" || saveOperation === 'busy' || recoveryOperation === "scanning"} onClick={() => void clearRecovery()}>放弃并清除</button>}
                </>}
              </div>
            </div>}
            </PlayerLayoutBox>
          </div>
        )}

        {readingResume.restored && !showPlaybackRecovery && !autoEnabled && !skipActive && !storyAdvance.busy && !storyAdvance.error && !playbackAdvance.busy && !playbackAdvance.error && !artworkView && !readingMenuOpen && !preferencesOpen && !historyPanelOpen && !savePanelOpen && !additionalContentOpen && !customPageOpen && visibleMediaErrors.length === 0 && <aside className="player-story-progress player-reading-resume player-reading-notice" role="status" aria-live="polite">
          <span>已回到本机记录的阅读位置</span>
          <button type="button" onClick={() => { readingResume.restartParagraph(); reading.element.current?.focus({ preventScroll: true }); }}>从段首重读</button>
          <button type="button" onClick={readingResume.dismiss}>知道了</button>
        </aside>}
        {(storyAdvance.busy || storyAdvance.error) && <aside className="player-story-progress" role={storyAdvance.error ? 'alert' : 'status'}>
          <span>{storyAdvance.error ?? '正在继续故事，当前句保持不变…'}</span>
          {storyAdvance.error ? <><button type="button" onClick={() => applyIntent({ kind: 'primary' }, 'pointer')}>重试推进</button><button type="button" onClick={() => { storyAdvance.useCompatibility(); applyIntent({ kind: 'primary' }, 'pointer'); }}>使用兼容模式继续</button></>
            : <button type="button" onClick={() => { storyAdvance.cancel(); reading.element.current?.focus({ preventScroll: true }); }}>取消推进</button>}
        </aside>}
        {artworkView && <button type="button" className="player-artwork-return" aria-label="恢复阅读" autoFocus onClick={restoreReading}><span>恢复阅读 <kbd>H / Esc</kbd></span></button>}
        {(content.kind === "dialogue" || content.kind === "narration") && (
          <PlayerReadingWindow key={`reading-window:${nativeReadingMotionTest?.serial ?? 0}`} motionState={nativeReadingMotionState} skin={readingSkin} preview={editorPreview?.readingObject} motionEnabled={nativeReadingMotionEnabled} bindElement={readingRef}
            inert={artworkView || readingMenuOpen || historyPanelOpen || revealSample !== undefined || nativeReadingMotionPreview}
            className={`player-dialogue player-dialogue--${stage.textboxTemplate}`}
            {...readingObjectProps("dialogue", readingSkin, mediaAssets, editorPreview?.readingObject)}
            style={{ ...readingObjectProps("dialogue", readingSkin, mediaAssets, editorPreview?.readingObject).style, ...(componentLayout && layoutSurface === "reading" ? componentLayout.primary : {}) }}
            type="button"
            disabled={storyAdvance.busy}
            aria-busy={storyAdvance.busy || playbackAdvance.busy}
            data-reading-context={nativeReadingMotionState.context} data-reading-speaker-key={nativeReadingMotionState.speakerKey}
            data-text-ready={revealSample !== undefined ? false : textReady}
            data-reading-reveal-sample={revealSample}
            data-reading-exit-disabled={revealSample === undefined && (textRevealBypassed || revealPlan.effect === "legacy") || undefined}
            data-text-reveal-duration={textRevealDuration}
            data-text-reveal-offset={sampledRevealOffset}
            onScroll={() => { reading.measure(); readingResume.capture(); }}
            onPointerDown={event => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; reading.pointerDown(event); }}
            onPointerMove={reading.pointerMove}
            onPointerUp={reading.pointerUp}
            onPointerCancel={reading.cancelPointer}
            onContextMenu={reading.cancelPointer}
            onClick={event => { if (!nativeReadingMotionPreview && reading.acceptClick(event.detail)) applyIntent({ kind: "primary" }, pointerInput.current); }}
            aria-label="继续下一句"
            aria-description={readingIndicatorLabel(readingSkin, textReady, reading.unread, autoEnabled)}
          >
            {content.kind === "dialogue" && <PlayerDialogueIdentity motionState={nativeReadingMotionState} motionEnabled={nativeReadingMotionEnabled} key={content.speakerId} speakerId={content.speakerId} name={speakerNames[content.speakerId] ?? content.speakerId} preview={editorPreview?.readingObject} skin={readingSkin} media={mediaAssets} />}
            <span
              key={`${presentedTextId}:${readingPresentationCursor}:${presentedText}:${textRevealDuration}:${sampledRevealOffset}:${liveReadingTiming?.value?.replay ?? 0}:${nativeReadingPlaybackKey}`}
              ref={releaseAnimationsOnDetach}
              className="player-dialogue__text player-typography-text"
              {...readingObjectProps("text", readingSkin, mediaAssets, editorPreview?.readingObject)}
              data-reading-reveal={revealPlan.effect !== "legacy" && textGlyphs && textRevealDuration > 0 ? revealPlan.effect : undefined}
              lang={typography.locale}
              data-cjk-line-break={typography.cjk ? "strict" : "standard"}
              aria-live="polite"
              style={{ ...readingObjectProps("text", readingSkin, mediaAssets, editorPreview?.readingObject).style, "--gal-text-reveal-duration": `${revealPlan.duration}ms`, "--gal-text-reveal-delay": `${(entranceTiming?.delay ?? 0) - sampledRevealOffset}ms` } as React.CSSProperties}
            ><span className="player-story-text-motion" data-story-motion={stage.textMotion?.kind} style={storyMotionStyle(stage.textMotion)}>
              <span className="player-reading-words" data-reading-text-entrance={!!entranceTiming || undefined}
                style={textEntrance && entranceTiming ? readingTextEntranceStyle(textEntrance, entranceTiming, sampledRevealOffset) : undefined}>
                {useGlyphText && textGlyphs ? <>
                  <span aria-hidden="true" className="player-reading-visual"><ReadingTextGlyphs glyphs={textGlyphs} plan={revealPlan}
                    offset={sampledRevealOffset} sampleTime={revealSample} locale={typography.locale} emphasis={textObject?.emphasis}
                    phrases={textObject?.reveal?.phrases} motion={textObject?.textMotion} motionEnabled={textMotionEnabled} entrance={entranceTiming}/></span>
                  <span className="player-reading-accessible"><PlayerRichText text={content.text} locale={typography.locale} /></span>
                </> : <PlayerRichText text={content.text} locale={typography.locale} />}
              </span>
            </span></span>
            <PlayerReadingIndicator motionState={nativeReadingMotionState} motionEnabled={nativeReadingMotionEnabled && !compactReading} skin={readingSkin} media={mediaAssets} preview={editorPreview?.readingObject} ready={nativeReadingMotionState.ready} unread={!nativeReadingMotionState.read} auto={nativeReadingMotionState.auto} />
          </PlayerReadingWindow>
        )}
        {compactReading && (content.kind === 'dialogue' || content.kind === 'narration') && !readingMenuOpen && !preferencesOpen && <PlayerReadingIndicator key={`reading-indicator:${nativeReadingMotionTest?.serial ?? 0}`} compact motionState={nativeReadingMotionState} motionEnabled={nativeReadingMotionEnabled} skin={readingSkin} media={mediaAssets} preview={editorPreview?.readingObject} ready={nativeReadingMotionState.ready} unread={!nativeReadingMotionState.read} auto={nativeReadingMotionState.auto} />}

        {content.kind === "choice" && (
          <div className="player-choice-surface">
          {!!choicePageRows?.length && <div className="player-choice-page-links" role="group" aria-label="剧情资料">{inlineLayoutComponents}</div>}
          <div className="player-choice" ref={choiceFeedbackRoot} inert={!!nativeChoiceMotionTest || !!editorPreview?.readingObject?.motionPreview || !!editorPreview?.layoutMotionPaused || !!editorPreview?.readingObjectPicking || !!editorPreview?.readingObject?.appearanceOnly} key={`${readingPresentationCursor}:${content.options.map(option => option.optionId).join("|")}:${nativeChoiceMotionTest?.serial ?? 0}`} onKeyDownCapture={event => { if (["Tab", "ArrowUp", "ArrowDown", "Enter", " "].includes(event.key) || /^[1-9]$/u.test(event.key)) event.currentTarget.dataset.readingSequenceReady = "true"; }} onFocusCapture={event => { if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) event.currentTarget.dataset.readingSequenceReady = "true"; }} data-choice-layout={readingSkin?.reading.choiceLayout && readingSkin.reading.choiceLayout !== "inherit" ? readingSkin.reading.choiceLayout === "columns" ? "responsive-grid" : "vertical" : settingsApplication.choice.layout} role="group" aria-labelledby="player-choice-prompt">
            <PlayerChoiceDecoration choiceScope={state.runtimeState?.pendingChoice?{sceneId:state.runtimeState.pendingChoice.sceneId,choiceId:state.runtimeState.pendingChoice.instructionId}:undefined} interaction={choiceInteraction} target="choicePrompt" identity={String(readingPresentationCursor)} motionEnabled={nativeReadingMotionEnabled} skin={skin} media={mediaAssets} preview={editorPreview?.readingObject} id="player-choice-prompt" hidden={skin?.readingObjects?.choicePrompt?.prompt?.visible === false && !(editorPreview?.readingObject?.target === "choicePrompt" && editorPreview.readingObject.motionPreview)} className="player-typography-text" lang={typography.locale} data-cjk-line-break={typography.cjk ? "strict" : "standard"}><PlayerRichText text={content.prompt} locale={typography.locale} /></PlayerChoiceDecoration>
            {content.options.map((option, index) => {
              const pending = state.runtimeState?.pendingChoice;
              const optionScope = pending ? {sceneId:pending.sceneId,choiceId:pending.instructionId,optionId:option.optionId} : undefined;
              const numberObject = resolveWebChoiceOptionLook(choiceSkin?.readingObjects?.choiceNumber,optionScope), number = numberObject?.number;
              const localPreview = editorPreview?.readingObject;
              const buttonPreview = localPreview?.target === "choice" && (localPreview.motionInstance === undefined || localPreview.motionInstance === index) && !nativeChoiceMotionTest;
              const nativeState = option.disabled ? "disabled" : choiceInteraction.pressed === index ? "pressed"
                : choiceInteraction.hovered === index || choiceInteraction.focused === index ? "hover" : index === visibleChoiceIndex ? "selected" : "normal";
              const buttonProps = readingObjectProps("choice",readingSkin,mediaAssets,choiceButtonPreview(index),index === visibleChoiceIndex,index,content.options.length,optionScope,undefined,nativeState);
              return <PlayerChoiceButton skin={choiceSkin} scope={optionScope} index={index} count={content.options.length} preview={localPreview} motionEnabled={nativeReadingMotionEnabled} interaction={choiceInteraction}
                key={option.optionId}
                {...buttonProps}
                disabled={option.disabled || nativeChoiceMotionTest?.disabled === index || !!buttonPreview && localPreview?.state === "disabled"}
                bindElement={(element) => { choiceButtons.current[index] = element; }}
                type="button"
                className={(!option.disabled && (buttonPreview ? localPreview?.state === "selected" : index === visibleChoiceIndex)) ? "is-selected" : undefined}
                data-player-selected={index === visibleChoiceIndex ? "true" : "false"}
                data-choice-scene-id={editorPreview ? optionScope?.sceneId : undefined}
                data-choice-id={editorPreview ? optionScope?.choiceId : undefined}
                data-choice-option-id={editorPreview ? option.optionId : undefined}
                data-choice-option-index={editorPreview ? (option.sourceIndex ?? index)+1 : undefined}
                aria-describedby={option.disabled?`choice-locked-${option.optionId}`:undefined}
                data-number-side={number?.side}
                style={{ ...buttonProps.style, ...(number ? { gap: `${number.gap}px` } : {}) }}
                onFocus={() => setSelectedChoiceIndex(index)}
                onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }}
                onClick={() => { if (editorPreview?.readingObject?.target === "choice" && editorPreview.readingObject.state !== "normal") return; applyIntent({ kind: "select-choice", optionId: option.optionId }, pointerInput.current); }}
              >
                {(editorPreview?.readingObject?.target === "choiceNumber" && !!editorPreview.readingObject.motionPreview || number?.display === "show" || number?.display !== "hide" && settingsApplication.choice.showOptionNumbers) && <PlayerChoiceDecoration interaction={choiceInteraction} target="choiceNumber" optionScope={optionScope} identity={option.optionId} index={index} count={content.options.length} motionEnabled={nativeReadingMotionEnabled} skin={choiceSkin} media={mediaAssets} preview={editorPreview?.readingObject} style={number ? { width: `${number.size}px`, minHeight: `${number.size}px`, flexBasis: `${number.size}px` } : {}} data-choice-number aria-hidden="true">{readingChoiceNumber(index, number?.format)}</PlayerChoiceDecoration>}<span className="player-typography-text" lang={typography.locale} data-cjk-line-break={typography.cjk ? "strict" : "standard"}><PlayerRichText text={option.label} locale={typography.locale} />{option.disabled && <small className="player-choice-disabled-reason" id={`choice-locked-${option.optionId}`} aria-hidden="true">{option.disabledReason ?? "尚未满足选择条件"}</small>}</span>
              </PlayerChoiceButton>;
            })}
            {!content.options.some(option=>!option.disabled) && <p className="player-choice-unavailable" role="status">暂时没有可选项。可以读取之前的存档，或返回上一段重新选择。</p>}
          </div>
          {mediaError}
          </div>
        )}

        {content.kind === "ending" && (
          <div {...panelProps('ending')} className="player-ending" inert={preferencesOpen || savePanelOpen || additionalContentOpen || customPageOpen || historyPanelOpen || readingMenuOpen} role="status">
            <PlayerPanelRegion enabled={endingLayout.enabled} rect={endingLayout.layout?.primary} kind="primary">
            <span {...nativeObject('caption','text','结局引导语')}>{snapshot.sceneReplay.active ? '回想结束' : skin?.screens?.ending.caption ?? '故事告一段落'}</span>
            <h2 {...nativeObject('heading','text','结局名称')} className="player-typography-text" lang={typography.locale} data-cjk-line-break={typography.cjk ? "strict" : "standard"}><PlayerRichText text={content.name} locale={typography.locale} /></h2>
            {!snapshot.sceneReplay.active && <>
              <p className="player-ending-progress">已达成 {snapshot.additionalContent.endings.unlocked} / {snapshot.additionalContent.endings.total} 个结局</p>
              {(skin?.screens?.ending.note ?? '已读、画廊、音乐与结局记录会保留。可以查看收藏，或读取存档探索其他选择。') && <p {...nativeObject('note','text','结局说明')} className="player-ending-note">{skin?.screens?.ending.note ?? '已读、画廊、音乐与结局记录会保留。可以查看收藏，或读取存档探索其他选择。'}</p>}
              {collection.error && <p className="player-collection-error" role="alert">本机收藏记录暂未保存，请保留故事存档后重试。<button type="button" onClick={collection.retry}>重试保存收藏</button></p>}
            </>}
            <div className="player-ending-actions">
            {!snapshot.sceneReplay.active && <>
              <button {...nativeObject('collections','button','收藏与结局入口')} className="player-primary" type="button" onClick={event => openLayoutCollection(currentEndingRecorded ? 'currentEnding' : 'endings', event.currentTarget)}>查看收藏与结局</button>
              {hasWebCredits(credits) && <button {...nativeObject('credits','button','制作名单入口')} className="player-secondary" type="button" disabled={hostActivity !== 'active'} onClick={openCredits}>制作名单</button>}
              {saveStore && <button {...nativeObject('load','button','结局读档入口')} className="player-secondary" type="button" onClick={() => openSavePanel('load')}>读取存档探索其他路线</button>}
            </>}
            {!endingLayout.enabled && endingReturn}
            </div>
            {panelComponents('ending', true)}</PlayerPanelRegion>
            <PlayerPanelRegion enabled={endingLayout.enabled} rect={endingLayout.layout?.secondary} kind="secondary">{endingLayout.enabled && <header>{endingReturn}</header>}</PlayerPanelRegion>
            {panelComponents('ending')}{panelAudit('ending')}
          </div>
        )}

        {content.kind === "error" && (
          <div className="player-error" role="alert">
            <span>无法安全启动</span>
            <h1>{snapshot.title}</h1>
            <p>{content.diagnostics[0]?.message ?? "未知 Player Core 错误"}</p>
            <code>{content.diagnostics[0]?.code ?? "PLAYER_UNKNOWN_ERROR"}</code>
            <button className="player-secondary" type="button" onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }} onClick={() => snapshot.sceneReplay.active ? exitSceneReplay() : applyIntent({ kind: "restart" }, pointerInput.current)}>{snapshot.sceneReplay.active ? "退出回想，返回原剧情" : "重新载入工程"}</button>
          </div>
        )}

        {content.kind === "effect" && (
          <div className="player-boundary" role="status" aria-label={`正在呈现动效 ${content.descriptorId}`}>
            <span>正式 Runtime Host</span>
            <strong>{stage.video?.awaited === true ? "视频播放中" : "正在呈现动效"}</strong>
            <code>{content.descriptorId}</code>
            {stage.video?.awaited !== true && <div
              key={snapshot.effects.pending?.effectId}
              className="player-effect-progress"
              data-testid="player-effect-progress"
              style={{ animationDuration: `${stage.pendingDurationMilliseconds}ms` }}
              onAnimationEnd={() => {
                if (hostActivity === "active" && stage.missingAssetIds.length === 0 && mediaErrors.length === 0) applyIntent({ kind: "primary" }, "system");
              }}
            />}
            <div className="player-boundary__actions">
              <button type="button" disabled={stage.missingAssetIds.length > 0 || mediaErrors.length > 0} onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }} onClick={() => applyIntent({ kind: "primary" }, pointerInput.current)}>完成动效</button>
              {content.canCancel && <button type="button" onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }} onClick={() => applyIntent({ kind: "cancel" }, pointerInput.current)}>跳过动效</button>}
            </div>
          </div>
        )}

        {content.kind === "barrier" && (
          <div className="player-boundary" role="alertdialog" aria-label={`确认不可逆步骤 ${content.descriptorId}`}>
            <span>不可逆边界</span><strong>{content.reason}</strong><code>{content.descriptorId}</code>
            <button type="button" onPointerDown={(event) => { pointerInput.current = event.pointerType === "touch" ? "touch" : "pointer"; }} onClick={() => applyIntent({ kind: "primary" }, pointerInput.current)}>确认继续</button>
          </div>
        )}

        {content.kind === "wait" && <div className="player-boundary" role="status">等待 {content.durationMilliseconds}ms</div>}
      </section>
    {activeCustomPage&&<PlayerCustomPage onPerformanceEvent={emitPerformanceEvent} project={project} feedbackResetRevision={layoutPreviewResetRevision} variables={project.variables.variables} metricsBridge={editorPreview?.layoutVariablePreviewToken?{token:editorPreview.layoutVariablePreviewToken,projectId:project.manifest.projectId}:undefined} preserveAuthorFocus={!!editorPreview} initialItem={resolveCustomItemOrigin(customPages,editorPreview?.initialCustomListItem)} page={activeCustomPage} trailDepth={customTrail.length} media={mediaAssets} onClose={closeCustomPages} onBack={()=>{if(customTrail.length<=1)closeCustomPages();else setCustomTrail(t=>t.slice(0,-1));}} components={{disabled:hostActivity!=="active"||saveOperation==="busy"||layoutVariablePending,onNavigate:navigateLayout,navigationEnabled,actionEnabled:layoutActionEnabled,onAction:(action,trigger,source)=>{closeCustomPages();if(action!=="resume")layoutAction(action,trigger,source,true);},onVariableAction:(component,trigger,source,after,onCommit)=>{void runLayoutVariableAction(component,()=>{if(after){after();return;}if(component.navigation)navigateLayout(component.navigation,trigger,source);else{closeCustomPages();if(component.action!=="resume")layoutAction(component.action,trigger,source,true);}},onCommit);},variableActionEnabled,variableValues:layoutVariableValues,buttonImages:skin?.images?.buttons,buttonFrame:skin?.template?.frames.buttons,reducedMotion:settingsApplication.accessibility.reduceMotion||settingsApplication.accessibility.reduceFlashing||reducedReadingMotion||!!editorPreview?.layoutMotionPaused,statePreview:editorPreview?.layoutComponentState}}>{layoutVariableMessage&&<p className="player-custom-page-status" role="status">{layoutVariableMessage}</p>}</PlayerCustomPage>}
</main></NativeObjectStructure>
  );
}
