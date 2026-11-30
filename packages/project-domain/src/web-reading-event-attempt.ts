import { WEB_LAYOUT_CONDITION_OPERATORS, type WebLayoutConditionGroup, type WebLayoutConditionRule, type WebLayoutVariableValue } from './web-layout-component-conditions';
import { isWebReadingEventSource, type WebReadingEventSource } from './web-reading-event-source';
import type { WebReadingEventStageCue } from './web-reading-event-stage';

export const READING_EVENT_REPLAY_LABELS = {
  repeat: '满足时可重复',
  once: '每句一次',
  scene: '每场景一次',
  game: '整局一次',
} as const;

/** Scene IDs remain spent when the player returns to that authored scene. */
export type ReadingEventUsage = Readonly<Record<string, true | readonly string[]>>;
const readingEventId = /^reading_event_[A-Za-z0-9_-]{1,64}$/u;

export function isReadingEventUsage(value: unknown): value is ReadingEventUsage {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const rows = Object.entries(value);
  return rows.length <= 32 && rows.every(([id, scenes]) => readingEventId.test(id) && (
    scenes === true || Array.isArray(scenes) && scenes.length > 0 && new Set(scenes).size === scenes.length &&
    scenes.every(scene => typeof scene === 'string' && scene.length > 0 && scene.length <= 256)
  ));
}

export const READING_EVENT_ATTEMPT_LABELS = {
  triggered: '已触发',
  blocked: '条件未通过',
  limited: '次数已用',
  invalid: '条件待修复',
  paused: '规则已暂停',
  outside: '台词范围外',
  retained: '效果已在使用',
} as const;

export interface ReadingEventConditionCheck extends WebLayoutConditionRule {
  readonly before: WebLayoutVariableValue | null;
  readonly actual: WebLayoutVariableValue | null;
  readonly result: boolean | null;
}

export interface ReadingEventAttempt {
  readonly id: string;
  readonly sceneId: string;
  readonly textId: string;
  readonly source: WebReadingEventSource | null;
  readonly replay: keyof typeof READING_EVENT_REPLAY_LABELS;
  readonly outcome: keyof typeof READING_EVENT_ATTEMPT_LABELS;
  readonly match: WebLayoutConditionGroup['match'];
  readonly result: boolean | null;
  readonly checks: readonly ReadingEventConditionCheck[];
  readonly activation: number;
}

export function isReadingEventAttempts(value: unknown): value is readonly ReadingEventAttempt[] {
  const result = (v: unknown) => v === null || typeof v === 'boolean';
  const scalar = (v: unknown) => v === null || typeof v === 'string' || typeof v === 'boolean' || typeof v === 'number' && Number.isFinite(v);
  return Array.isArray(value) && value.length <= 32 && value.every(item =>
    item && typeof item === 'object' && typeof item.id === 'string' && readingEventId.test(item.id) &&
    typeof item.sceneId === 'string' && item.sceneId.length <= 256 && typeof item.textId === 'string' && item.textId.length <= 256 &&
    (item.source === null || isWebReadingEventSource(item.source)) && typeof item.replay === 'string' &&
    Object.hasOwn(READING_EVENT_REPLAY_LABELS, item.replay) && typeof item.outcome === 'string' &&
    Object.hasOwn(READING_EVENT_ATTEMPT_LABELS, item.outcome) && (item.match === 'all' || item.match === 'any') &&
    result(item.result) && Number.isSafeInteger(item.activation) && item.activation >= 0 &&
    Array.isArray(item.checks) && item.checks.length <= 8 && item.checks.every((check: Record<string,unknown> | null) =>
      check && typeof check === 'object' && typeof check.variableId === 'string' &&
      typeof check.operator === 'string' && Object.hasOwn(WEB_LAYOUT_CONDITION_OPERATORS, check.operator) &&
      check.value !== null && scalar(check.value) && scalar(check.before) && scalar(check.actual) && result(check.result)
    )
  );
}

export interface ReadingEventExecutionCue {
  readonly id: string;
  readonly command: WebReadingEventStageCue['command'];
  readonly action: string;
  readonly at: number;
  readonly status: 'pending' | 'sent' | 'blocked' | 'skipped';
  readonly reason?: string;
}

export interface ReadingEventExecution {
  readonly key: string;
  readonly attempt: ReadingEventAttempt;
  readonly route: {readonly mode: 'actual' | 'simulation'; readonly steps: readonly string[]};
  readonly cues: readonly ReadingEventExecutionCue[];
}

export function isReadingEventExecutions(value: unknown): value is readonly ReadingEventExecution[] {
  const bounded = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
  return Array.isArray(value) && value.length <= 80 && value.every(row =>
    row && typeof row === 'object' && bounded(row.key, 100) && isReadingEventAttempts([row.attempt]) &&
    row.route && (row.route.mode === 'actual' || row.route.mode === 'simulation') &&
    Array.isArray(row.route.steps) && row.route.steps.length <= 8 && row.route.steps.every((step: unknown) => bounded(step, 360)) &&
    Array.isArray(row.cues) && row.cues.length <= 24 && row.cues.every((cue: Record<string, unknown> | null) =>
      cue && bounded(cue.id, 128) && bounded(cue.action, 60) && ['background', 'show', 'camera', 'textbox'].includes(String(cue.command)) &&
      typeof cue.at === 'number' && Number.isSafeInteger(cue.at) && cue.at >= 0 && cue.at <= 120000 &&
      ['pending','sent','blocked','skipped'].includes(String(cue.status)) && (cue.reason === undefined || bounded(cue.reason, 300))
    )
  );
}
