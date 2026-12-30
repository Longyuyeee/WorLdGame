import type { JsonObject, JsonValue } from "@world-studio/project-domain";

export const PROJECT_COMPILER_VERSION = "0.2.1" as const;
export const RUNTIME_IR_VERSION = "1.2.0" as const;
export type RuntimeIrVersionV1 = "1.0.0" | "1.1.0" | typeof RUNTIME_IR_VERSION;

export type CompileProfile = "debug" | "release";
export type CompilerDiagnosticSeverity = "error" | "warning";
export type CompilerDiagnosticCode =
  | "MISSING_ENTRY_SCENE"
  | "MISSING_SCRIPT"
  | "INVALID_STATEMENT"
  | "MISSING_SPEAKER"
  | "MISSING_TARGET_SCENE"
  | "DUPLICATE_LABEL"
  | "MISSING_LABEL"
  | "MISSING_VARIABLE"
  | "INVALID_EXPRESSION"
  | "TYPE_MISMATCH"
  | "INVALID_WAIT_DURATION"
  | "MISSING_ASSET"
  | "INVALID_ASSET"
  | "INVALID_CATALOG_OVERRIDE"
  | "MISSING_CATALOG_ENTRY"
  | "MISSING_CATALOG_COVER"
  | "UNREACHABLE_SCENE"
  | "UNREACHABLE_STATEMENT"
  | "NON_INTERACTIVE_LOOP"
  | "CROSS_SCENE_CLOSED_CYCLE"
  | "CROSS_SCENE_NO_EXIT"
  | "CONSTANT_CONDITION_TRUE"
  | "CONSTANT_CONDITION_FALSE"
  | "SCENE_NO_EXIT"
  | "NO_REACHABLE_ENDING";

export interface CompilerDiagnostic {
  readonly severity: CompilerDiagnosticSeverity;
  readonly code: CompilerDiagnosticCode;
  readonly message: string;
  readonly sceneId?: string;
  readonly statementId?: string;
  readonly entityId?: string;
}

export type RuntimeOpcodeV1 =
  | "dialogue"
  | "narration"
  | "direction"
  | "choice"
  | "label"
  | "jump"
  | "call"
  | "return"
  | "set"
  | "condition"
  | "wait"
  | "checkpoint"
  | "end";

export interface RuntimeInstructionV1 {
  readonly instructionId: string;
  readonly opcode: RuntimeOpcodeV1;
  readonly operands: JsonObject;
}

export interface RuntimeSceneV1 {
  readonly sceneId: string;
  readonly instructions: readonly RuntimeInstructionV1[];
}

export interface RuntimeStoryIrV1 {
  readonly schemaVersion: 1;
  readonly irVersion: RuntimeIrVersionV1;
  readonly projectId: string;
  readonly entrySceneId: string;
  readonly scenes: readonly RuntimeSceneV1[];
  readonly variableLifecycle?: {
    readonly storyEvents?: readonly import("@world-studio/project-domain").StoryEvent[];
    readonly variables: readonly { readonly id: string; readonly scope: "story" | "chapter" | "scene" | "meta"; readonly defaultValue: null | boolean | number | string }[];
    readonly itemDiscoveries?: Readonly<Record<string,string>>;
    readonly itemVerifications?: Readonly<Record<string,string>>;
    readonly itemArchiveHistory?: Readonly<Record<string, { readonly variableId: string; readonly caseState: boolean; readonly keepUses: boolean }>>;
    readonly itemArchiveClockId?: string;
    readonly itemRouteCarryVariables?: readonly string[];
    readonly itemDurability?: Readonly<Record<string, { readonly variableId: string; readonly maximum: number; readonly initial: number; readonly resetOnAcquire: boolean }>>;
    readonly chapterByScene: Readonly<Record<string, string>>;
  };
}

export interface SourceMapEntryV1 {
  readonly instructionId: string;
  readonly sceneId: string;
  readonly statementId: string;
  readonly statementIndex: number;
}

export interface RuntimeSourceMapV1 {
  readonly schemaVersion: 1;
  readonly irVersion: RuntimeIrVersionV1;
  readonly entries: readonly SourceMapEntryV1[];
}

export interface RuntimeAssetManifestV1 {
  readonly schemaVersion: 1;
  readonly assets: readonly JsonObject[];
}

export interface RuntimeCatalogsV1 {
  readonly schemaVersion: 1;
  readonly endings: readonly { readonly endingId: string; readonly name: string; readonly sceneId: string; readonly coverAssetId: string | null; readonly revealBeforeUnlock: boolean }[];
  readonly gallery: readonly { readonly assetId: string; readonly displayName: string; readonly kind: string; readonly coverAssetId: string | null; readonly revealBeforeUnlock: boolean }[];
  readonly music: readonly { readonly assetId: string; readonly displayName: string; readonly coverAssetId: string | null; readonly revealBeforeUnlock: boolean }[];
  readonly replay: readonly { readonly replayId: string; readonly title: string; readonly sceneId: string; readonly endingIds: readonly string[]; readonly coverAssetId: string | null; readonly revealBeforeUnlock: boolean }[];
  readonly localization: readonly JsonObject[];
}

export interface RuntimeReleaseInputsV1 {
  readonly schemaVersion: 1;
  readonly components: readonly { readonly name: string; readonly version: string; readonly role: string }[];
  readonly assetLicenses: readonly { readonly assetId: string; readonly license: string | null; readonly attribution: string | null }[];
}

export interface RuntimeBuildManifestV1 {
  readonly schemaVersion: 1;
  readonly compilerVersion: typeof PROJECT_COMPILER_VERSION;
  readonly irVersion: typeof RUNTIME_IR_VERSION;
  readonly profile: CompileProfile;
  readonly projectId: string;
  readonly sourceHash: string;
  readonly buildId: string;
  readonly entrySceneId: string;
  readonly debugSymbols: boolean;
  readonly artifacts: Readonly<Record<string, string>>;
}

export interface PlayerPlaybackBuildPolicyV1 {
  readonly schemaVersion: 1;
  readonly policyVersion: 1;
  readonly stopInstructionIds: readonly string[];
}

export interface CompilerArtifactsV1 {
  readonly manifest: RuntimeBuildManifestV1;
  readonly story: RuntimeStoryIrV1;
  readonly sourceMap: RuntimeSourceMapV1;
  readonly assetManifest: RuntimeAssetManifestV1;
  readonly catalogs: RuntimeCatalogsV1;
  readonly releaseInputs: RuntimeReleaseInputsV1;
  readonly playerPlaybackPolicy: PlayerPlaybackBuildPolicyV1;
  readonly files: Readonly<Record<string, string>>;
}

export interface CompilerSceneCacheEntryV1 {
  readonly inputHash: string;
  readonly outputHash: string;
  readonly scene: RuntimeSceneV1;
  readonly sourceEntries: readonly SourceMapEntryV1[];
  readonly diagnostics: readonly CompilerDiagnostic[];
  readonly targetSceneIds: readonly string[];
  readonly endings: readonly { readonly endingId: string; readonly name: string; readonly sceneId: string }[];
  readonly galleryAssetIds: readonly string[];
  readonly musicAssetIds: readonly string[];
}

export interface ProjectCompilerCacheV1 {
  readonly schemaVersion: 1;
  readonly compilerVersion: typeof PROJECT_COMPILER_VERSION;
  readonly irVersion: typeof RUNTIME_IR_VERSION;
  readonly catalogInputHash: string;
  readonly scenes: Readonly<Record<string, CompilerSceneCacheEntryV1>>;
}

export interface IncrementalCompileStats {
  readonly compiledSceneIds: readonly string[];
  readonly reusedSceneIds: readonly string[];
  readonly removedSceneIds: readonly string[];
  readonly resourceCatalogChanged: boolean;
}

export interface IncrementalCompileOptions {
  readonly profile?: CompileProfile;
  readonly previousCache?: ProjectCompilerCacheV1;
}

export interface IncrementalAnalysisOptions extends IncrementalCompileOptions {
  /**
   * Trusted scene-local changes produced by the Project Service. When present,
   * unchanged cache entries may be reused without recalculating their hashes.
   * The previous cache must already be host-verified or produced in this process;
   * callers must omit this hint for scene-set or global dependency changes.
   */
  readonly trustedChangedSceneIds?: readonly string[];
}

export type CompileProjectResult =
  | { readonly ok: true; readonly diagnostics: readonly CompilerDiagnostic[]; readonly artifacts: CompilerArtifactsV1; readonly cache: ProjectCompilerCacheV1; readonly stats: IncrementalCompileStats }
  | { readonly ok: false; readonly diagnostics: readonly CompilerDiagnostic[]; readonly cache: ProjectCompilerCacheV1; readonly stats: IncrementalCompileStats };

export interface ProjectAnalysisResult {
  readonly ok: boolean;
  readonly diagnostics: readonly CompilerDiagnostic[];
  readonly cache: ProjectCompilerCacheV1;
  readonly stats: IncrementalCompileStats;
}

export type RuntimeOperandValue = JsonValue;
