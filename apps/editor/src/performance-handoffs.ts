import { defaultDirectionPresentationChannel } from '@world-studio/project-compiler';
import { readStoryMotion } from '@world-studio/story-core';
import { performanceDuration, type PerformanceCue } from './performance-arrangement';
import { PERFORMANCE_AUDIO_BUSES } from './performance-preset-file';

export interface PerformanceHandoff {
  readonly previous: PerformanceCue;
  readonly next: PerformanceCue;
  readonly target: string;
  readonly previousEnd: number;
  readonly sameTime: boolean;
  readonly preservesMotion: boolean;
}

function targetLabel(channel: string, cue: PerformanceCue) {
  if (cue.parameters.channel !== undefined) return `演出通道 ${channel}`;
  if (cue.command === 'show') return `人物位置 ${channel.slice('show.'.length)}`;
  if (channel.startsWith('stage.effect.')) return `舞台效果图层 ${channel.slice('stage.effect.'.length)}`;
  if (cue.command === 'audio') {
    const bus = channel.slice('audio.'.length);
    return Object.hasOwn(PERFORMANCE_AUDIO_BUSES, bus) ? PERFORMANCE_AUDIO_BUSES[bus as keyof typeof PERFORMANCE_AUDIO_BUSES] : `声音类别 ${bus}`;
  }
  if (channel === 'textbox.motion') return '文字动效';
  if (cue.command === 'textbox') return '对白框';
  return cue.command === 'background' ? '背景' : '镜头';
}

export function performanceHandoffs(cues: readonly PerformanceCue[], original: ReadonlySet<string>): PerformanceHandoff[] {
  const previousByChannel = new Map<string, PerformanceCue>();
  const handoffs: PerformanceHandoff[] = [];
  // Stable sorting preserves the instruction order when two cues share a start time.
  for (const next of [...cues].sort((a, b) => a.at - b.at)) {
    const channel = next.parameters.channel ?? defaultDirectionPresentationChannel(next.command, next.parameters);
    const previous = previousByChannel.get(channel);
    previousByChannel.set(channel, next);
    if (!previous || original.has(previous.id) && original.has(next.id)) continue;

    const action = next.parameters.action ?? 'show';
    const motion = next.command === 'show' && action === 'show' && previous.command === 'show' &&
      ['show', 'move'].includes(previous.parameters.action ?? 'show') ? readStoryMotion('show', action, next.parameters) : undefined;
    handoffs.push({
      previous, next, target: targetLabel(channel, next),
      previousEnd: previous.at + performanceDuration(previous),
      sameTime: previous.at === next.at,
      preservesMotion: motion?.handoff === 'keep' || motion?.handoff === 'reaction' || motion?.handoff === 'phases',
    });
  }
  return handoffs;
}
