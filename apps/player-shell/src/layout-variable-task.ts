import { applyPlayerCoreLayoutVariablesV1, type PlayerCoreState } from "@world-studio/player-core";
import { applyWebLayoutVariableActions, type JsonObject, type WebLayoutInteraction } from "@world-studio/project-domain";
import { runtimeVariablesAfterUpdateV1 } from "@world-studio/runtime";
import type { StoryAdvancePatch } from "./story-advance-task";

export type LayoutVariableResult = { readonly ok: true; readonly sourceHash: string; readonly patch: StoryAdvancePatch; readonly summary: string } | { readonly ok: false; readonly message: string; readonly diagnostics: PlayerCoreState["diagnostics"] };
export function executeLayoutVariables(state: PlayerCoreState, interaction: WebLayoutInteraction, variables: readonly JsonObject[]): LayoutVariableResult {
  const result = applyPlayerCoreLayoutVariablesV1(state, interaction, variables);
  if (!result.ok) return { ...result, diagnostics: [{ origin: "player", code: "PLAYER_LAYOUT_VARIABLE", message: result.message, sceneId: null, statementId: null, instructionId: null }] };
  const next = result.state;
  return { ok: true, sourceHash: state.historySession!.checkpoints[state.historySession!.cursor]!.stateHash, summary: result.summary, patch: { status: next.status, runtimeState: next.runtimeState, historySession: next.historySession, schedulerSession: next.schedulerSession, playback: next.playback, hostState: next.hostState, currentEvent: next.currentEvent, checkpointSaveCandidates: next.checkpointSaveCandidates, deferredCheckpointSaveCandidates: next.deferredCheckpointSaveCandidates, diagnostics: next.diagnostics, replayEntries: next.replayEntries } };
}
export function validLayoutVariableReply(state: PlayerCoreState, interaction: WebLayoutInteraction, variables: readonly JsonObject[], result: Extract<LayoutVariableResult, { ok: true }>): boolean {
  const source = state.historySession, before = state.runtimeState, patch = result.patch, history = patch?.historySession, runtime = patch?.runtimeState;
  const story = state.artifacts?.story;
  if (!story || !source || !before || !history || !runtime) return false;
  const calculation = applyWebLayoutVariableActions(interaction, variables, before.variables);
  if (!calculation.ok) return false;
  const expected = runtimeVariablesAfterUpdateV1(story, before.variables, calculation.updates);
  return result.sourceHash === source.checkpoints[source.cursor]?.stateHash && typeof result.summary === "string" && patch.status === state.status && patch.schedulerSession === null && patch.playback?.mode === "normal" &&
    runtime.projectId === before.projectId && runtime.buildId === before.buildId && runtime.executionId === before.executionId && runtime.stateRevision === before.stateRevision + 1 && runtime.nextInputSequence === before.nextInputSequence + 1 && runtime.cursor.sceneId === before.cursor.sceneId && runtime.cursor.instructionIndex === before.cursor.instructionIndex &&
    Object.keys(runtime.variables).length === Object.keys(expected).length && Object.entries(expected).every(([key, value]) => runtime.variables[key] === value) &&
    history.projectId === source.projectId && history.buildId === source.buildId && history.executionId === source.executionId && history.cursor === source.cursor + 1 && Array.isArray(history.entries) && history.entries.length === history.cursor && Array.isArray(history.checkpoints) && history.checkpoints.length === history.entries.length + 1 && history.entries.at(-1)?.input?.kind === "variablesChanged" && history.entries.at(-1)?.event === null && history.checkpoints[history.cursor]?.state?.stateRevision === runtime.stateRevision &&
    Array.isArray(patch.checkpointSaveCandidates) && Array.isArray(patch.deferredCheckpointSaveCandidates) && Array.isArray(patch.diagnostics) && Array.isArray(patch.replayEntries) && patch.hostState != null && patch.currentEvent?.kind === state.currentEvent?.kind;
}
