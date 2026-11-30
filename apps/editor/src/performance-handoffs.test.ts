import { expect, it } from 'vitest';
import type { PerformanceCue } from './performance-arrangement';
import { performanceHandoffs } from './performance-handoffs';

it('uses the playback order for shared targets and reports only pairs involving an inserted cue', () => {
  const night: PerformanceCue = { id: 'night', command: 'background', at: 0, parameters: { duration: '420ms' } };
  const day: PerformanceCue = { id: 'day', command: 'background', at: 100, parameters: {} };
  const dusk: PerformanceCue = { id: 'dusk', command: 'background', at: 100, parameters: {} };
  const other: PerformanceCue = { id: 'other', command: 'camera', at: 100, parameters: {} };
  const original = new Set(['night', 'dusk', 'other']);
  expect(performanceHandoffs([night, dusk, other, day], original)).toEqual([{
    previous: dusk, next: day, target: '背景', previousEnd: 100, sameTime: true, preservesMotion: false,
  }]);
  expect(performanceHandoffs([night, dusk, other, { ...day, at: 80 }], original)).toMatchObject([
    { previous: night, next: { id: 'day' }, previousEnd: 420, sameTime: false },
    { previous: { id: 'day' }, next: dusk, sameTime: false },
  ]);
});

it('keeps different effect layers separate and recognizes portrait phase handoff and custom channels', () => {
  const actor: PerformanceCue = { id: 'actor', command: 'show', at: 0, parameters: { slot: 'guest' } };
  const face: PerformanceCue = { ...actor, id: 'face', at: 100, parameters: { slot: 'guest', motion: 'none', motionHandoff: 'keep' } };
  const first: PerformanceCue = { id: 'first', command: 'camera', at: 0, parameters: { action: 'effect', effectLayer: '1' } };
  const second: PerformanceCue = { ...first, id: 'second', at: 40, parameters: { action: 'effect', effectLayer: '2' } };
  const custom: PerformanceCue = { ...second, id: 'custom', at: 60, parameters: { action: 'effect', effectLayer: '2', channel: 'stage.effect.1' } };
  expect(performanceHandoffs([actor, face, first, second, custom], new Set(['actor', 'first']))).toMatchObject([
    { previous: first, next: custom, target: '演出通道 stage.effect.1' },
    { previous: actor, next: face, target: '人物位置 guest', preservesMotion: true },
  ]);
});
