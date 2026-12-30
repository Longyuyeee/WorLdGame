import type { PlayerCoreState } from '@world-studio/player-core';

export interface TalkDeparture {
  scene: string;
  choice: string;
  request: string;
  option: string;
  available: readonly string[];
  fromContact: boolean;
  component?: string;
}

// Look only along the active history branch. A choice made elsewhere must never reopen this menu.
export type TalkReturn = Omit<TalkDeparture,'fromContact'> & { fromContact?:boolean };
export function returningTalk(state: PlayerCoreState, replies: Readonly<Record<string,string>>, departure: TalkDeparture | null): TalkReturn | undefined {
  const runtime = state.runtimeState;
  const pending = runtime?.pendingChoice;
  if (!runtime || !pending) return;
  const receipts = runtime.inputReceipts;
  for (let i = receipts.length - 1; i >= 0; i--) {
    const input = receipts[i]!.input;
    if (input.kind !== 'choiceSelected') continue;
    if (input.instructionId !== pending.instructionId || !Object.hasOwn(replies, input.optionId) || input.requestId === pending.requestId) return;
    if (departure?.request === input.requestId && departure.scene === pending.sceneId &&
        departure.choice === pending.instructionId && departure.option === input.optionId) return departure;
    // Loading a save during a reply clears transient UI state. The checkpoint contains the
    // enabled options as they were when the player asked the question.
    const history = state.historySession;
    if (!history) return;
    for (let j = history.cursor - 1; j >= 0; j--) {
      const question = history.checkpoints[j]?.state.pendingChoice;
      if (question?.requestId !== input.requestId) continue;
      if (question.sceneId !== pending.sceneId) return;
      return { scene:question.sceneId, choice:question.instructionId, request:input.requestId, option:input.optionId,
        available:question.options.filter(option => !option.disabled).map(option => option.optionId) };
    }
    return;
  }
}
