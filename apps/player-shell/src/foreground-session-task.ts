import { loadPlayerCoreSessionSaveV1, playerCoreSessionLoadSourceV1, preparePlayerCoreSessionLoadV1, type PlayerCoreSessionLoadSourceV1, type PlayerCoreState } from "@world-studio/player-core";
import { createRecoverySession, recoverySessionSource, type RecoverySessionSource } from "./recovery-session-task";
import { prepareHistoryProtection } from './history-protection-task';
import { executeStoryAdvance, storyAdvanceSource, type StoryAdvanceResult } from './story-advance-task';
import { executePlaybackAdvance } from './playback-advance-task';
import type { PlayerCorePlaybackPolicyV1 } from '@world-studio/player-core';
import { executeLayoutVariables, type LayoutVariableResult } from "./layout-variable-task";
import type { JsonObject, WebLayoutInteraction } from "@world-studio/project-domain";

export type ForegroundSessionTask = { readonly kind:"save";readonly source:RecoverySessionSource } | {readonly kind:"load";readonly state:PlayerCoreState;readonly serialized:string} | {readonly kind:'protect';readonly state:PlayerCoreState;readonly retainedBackSteps:number} | { readonly kind: 'advance'; readonly state: PlayerCoreState } | { readonly kind: 'playback'; readonly state: PlayerCoreState; readonly policy: PlayerCorePlaybackPolicyV1 } | { readonly kind: "layout-variables"; readonly state: PlayerCoreState; readonly interaction: WebLayoutInteraction; readonly variables: readonly JsonObject[] };
export type ForegroundSessionResult = {readonly kind:"save";readonly result:ReturnType<typeof createRecoverySession>} | {readonly kind:"load";readonly result:ReturnType<typeof loadPlayerCoreSessionSaveV1>} | {readonly kind:'protect';readonly result:ReturnType<typeof prepareHistoryProtection>} | { readonly kind: 'advance'; readonly result: StoryAdvanceResult } | { readonly kind: 'playback'; readonly result: StoryAdvanceResult } | { readonly kind: "layout-variables"; readonly result: LayoutVariableResult };
export type ForegroundSessionWorkerTask = Exclude<ForegroundSessionTask, { kind: 'load' }> | { readonly kind: 'load'; readonly source: PlayerCoreSessionLoadSourceV1; readonly serialized: string };
export type ForegroundSessionWorkerResult = Exclude<ForegroundSessionResult, { kind: 'load' }> | { readonly kind: 'load'; readonly result: ReturnType<typeof preparePlayerCoreSessionLoadV1> };

export function foregroundSessionWorkerTask(task: ForegroundSessionTask): ForegroundSessionWorkerTask {
  if (task.kind === "layout-variables") return { ...task, state: storyAdvanceSource(task.state) };
  if (task.kind === 'playback') return { ...task, state: storyAdvanceSource(task.state) };
  if (task.kind === 'advance') return { kind: 'advance', state: storyAdvanceSource(task.state) };
  if (task.kind === 'load') return { kind: 'load', source: playerCoreSessionLoadSourceV1(task.state), serialized: task.serialized };
  if (task.kind === 'save') return { kind: 'save', source: recoverySessionSource(task.source) };
  return task;
}

export function executeForegroundSessionWorkerTask(task: ForegroundSessionWorkerTask): ForegroundSessionWorkerResult {
  if (task.kind === "layout-variables") return { kind: task.kind, result: executeLayoutVariables(task.state, task.interaction, task.variables) };
  if (task.kind === 'playback') return { kind: 'playback', result: executePlaybackAdvance(task.state, task.policy) };
  if (task.kind === 'advance') return { kind: 'advance', result: executeStoryAdvance(task.state) };
  if (task.kind === 'load') return { kind: 'load', result: preparePlayerCoreSessionLoadV1(task.source, task.serialized) };
  if (task.kind === 'protect') return { kind: 'protect', result: prepareHistoryProtection(task.state, task.retainedBackSteps) };
  return { kind: 'save', result: createRecoverySession(task.source) };
}

export function applyForegroundSessionWorkerResult(task: ForegroundSessionTask, reply: ForegroundSessionWorkerResult): ForegroundSessionResult {
  if (task.kind === 'load' && reply.kind === 'load') {
    if (!reply.result.ok) return { kind: 'load', result: reply.result };
    const { patch, ...result } = reply.result;
    const { itemSourceFeedback: _previous, ...state } = task.state;
    return { kind: 'load', result: { ...result, state: { ...state,
      status: patch.status, runtimeState: patch.runtimeState, historySession: patch.historySession,
      schedulerSession: patch.schedulerSession, playback: patch.playback, hostState: patch.hostState,
      currentEvent: patch.currentEvent, diagnostics: patch.diagnostics, replayEntries: patch.replayEntries,
      checkpointSaveCandidates: patch.checkpointSaveCandidates, deferredCheckpointSaveCandidates: patch.deferredCheckpointSaveCandidates
    } } };
  }
  if (reply.kind === 'load') throw new Error('Session result kind mismatch');
  return reply;
}
/** The same public validators, including history chains, identities and monotonic Meta Progress. */
export function executeForegroundSessionTask(task:ForegroundSessionTask):ForegroundSessionResult {
  if (task.kind === "layout-variables") return { kind: task.kind, result: executeLayoutVariables(task.state, task.interaction, task.variables) };
  if (task.kind === 'playback') return { kind: 'playback', result: executePlaybackAdvance(task.state, task.policy) };
  if (task.kind === 'advance') return { kind: 'advance', result: executeStoryAdvance(task.state) };
  if (task.kind === 'protect') return { kind: 'protect', result: prepareHistoryProtection(task.state, task.retainedBackSteps) };
  return task.kind==="save"?{kind:"save",result:createRecoverySession(task.source)}:{kind:"load",result:loadPlayerCoreSessionSaveV1(task.state,task.serialized)};
}
