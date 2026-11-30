import { useEffect, useRef } from 'react';
import type {
  ReadingEventAttempt, ReadingEventExecution, ReadingEventExecutionCue, ReadingEventReport,
  ReadingEventSignal, ReadingEventState, WebReadingEvent,
} from '@world-studio/project-domain';

export interface ReadingEventView {
  readonly key: string;
  readonly label: string;
  readonly kind: 'overlay' | 'line' | 'choice' | 'ending' | 'transit';
  readonly choices?: readonly { optionId: string; label: string }[];
}
interface StageObservation {
  readonly due: Readonly<Record<string, number>>;
  readonly conflicts: readonly { id: string; cueId: string; message: string }[];
}
interface TrackedAttempt {
  execution: ReadingEventExecution;
  readonly entry: string;
  readonly signalSequence: number;
  view: ReadingEventView;
  routeOpen: boolean;
}

export function updateReadingEventCues(execution: ReadingEventExecution, active: boolean, leftLine: boolean, stage: StageObservation): readonly ReadingEventExecutionCue[] {
  const conflict = active && stage.conflicts.find(row => row.id === execution.attempt.id);
  const count = active ? stage.due[execution.attempt.id] ?? 0 : 0;
  return execution.cues.map((cue, index) => {
    if (cue.status !== 'pending') return cue;
    if (!active) return { ...cue, status: 'skipped', reason: leftLine ? '已离开台词' : '本次演出已停止或被替换' };
    if (conflict) return conflict.cueId === cue.id
      ? { ...cue, status: 'blocked', reason: conflict.message.slice(0, 300) }
      : { ...cue, status: 'skipped', reason: '同组舞台动作受阻' };
    return index < count ? { ...cue, status: 'sent' } : cue;
  });
}

function startExecution(key: string, attempt: ReadingEventAttempt, rule: WebReadingEvent, view: ReadingEventView, signal: ReadingEventSignal | null): ReadingEventExecution {
  const interaction = attempt.source ? signal?.trace : undefined;
  const mode = interaction?.simulated ? 'simulation' : 'actual';
  const steps = interaction?.simulated
    ? [interaction.detail ? `${interaction.origin} → ${interaction.detail}` : interaction.origin]
    : interaction
      ? [interaction.detail ? `${interaction.origin} · ${interaction.detail}` : interaction.originKey === view.key
        ? `停留在${view.label}` : `${interaction.origin} → ${view.label}`]
      : [view.label];
  const cues: ReadingEventExecutionCue[] = [...(rule.stage?.cues ?? [])].sort((a,b) => a.at - b.at).map(cue => ({
    id: cue.id, command: cue.command, at: cue.at, action: String(cue.parameters.action ?? '').slice(0, 60),
    ...(attempt.outcome === 'triggered' ? {status: 'pending'} : {status: 'skipped', reason: '规则未触发'}),
  }));
  return {key, attempt, route: {mode, steps: steps.map(step => step.slice(0, 360))}, cues};
}

/** Preview-only history consumes the same committed stage and story state as the player. */
export function useReadingEventExecution(input: {
  token: string | undefined; projectId: string; rules: readonly WebReadingEvent[]; state: ReadingEventState;
  attempts: readonly ReadingEventAttempt[]; reports: readonly ReadingEventReport[]; signal: ReadingEventSignal | null;
  view: ReadingEventView | null; choiceOption: string | undefined; stage: StageObservation;
}) {
  const journal = useRef<{
    run: string; token: string; index: number; tracked: TrackedAttempt[];
    attempts: typeof input.attempts | null; reports: typeof input.reports | null;
  } | null>(null);
  useEffect(() => {
    const {token, projectId, rules, state, attempts, reports, signal, view, choiceOption, stage} = input;
    if (!token || window.parent === window || !view) return;
    const log = journal.current?.token === token ? journal.current : {
      token, run: Math.random().toString(36).slice(2), index: 0, tracked: [], attempts: null, reports: null,
    };
    journal.current = log;
    const changed = new Map<string, ReadingEventExecution>();
    if (log.attempts !== attempts) {
      log.attempts = attempts;
      for (const attempt of attempts) {
        const rule = rules.find(row => row.id === attempt.id);
        if (!rule) continue;
        const execution = startExecution(`${log.run}:${++log.index}`, attempt, rule, view, signal);
        log.tracked.push({ execution, view, entry: state.key, signalSequence: signal?.sequence ?? 0, routeOpen: execution.route.mode === 'actual' });
        changed.set(execution.key, execution);
      }
    }

    for (const track of log.tracked) {
      const {execution, view: previous} = track;
      const row = state.rows[execution.attempt.id];
      const leftLine = track.entry !== state.key;
      const sameActivation = !leftLine && row?.active === true && row.activation === execution.attempt.activation;
      const cues = updateReadingEventCues(execution, sameActivation, leftLine, stage);
      let steps = execution.route.steps;
      if (track.routeOpen && track.signalSequence !== (signal?.sequence ?? 0)) track.routeOpen = false;
      if (track.routeOpen && view.key !== previous.key && view.kind !== 'transit') {
        const answer = previous.choices?.find(option => option.optionId === choiceOption);
        const text = answer ? `选择「${answer.label}」→ ${view.label}` : previous.kind === 'overlay' && view.kind === 'line'
          ? `返回阅读 · ${view.label}` : view.label;
        steps = [...steps, text.slice(0, 360)];
        track.view = view;
        track.routeOpen = steps.length < 8 && !answer && view.kind !== 'ending';
      }
      if (steps !== execution.route.steps || cues.some((cue,i) => cue !== execution.cues[i])) {
        track.execution = {...execution, cues, route: {...execution.route, steps}};
        changed.set(execution.key, track.execution);
      }
    }
    log.tracked = log.tracked.filter(track => track.routeOpen || track.execution.cues.some(cue => cue.status === 'pending')).slice(-80);
    if (!changed.size && log.reports === reports) return;
    log.reports = reports;
    window.parent.postMessage({kind: 'world-reading-event-reports', token, projectId, run:log.run, rows: reports, executions: [...changed.values()].slice(-80)}, '*');
  });
}
