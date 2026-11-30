import { expect, it } from 'vitest';
import { filterModelActions, modelActionPerformance } from './model-action-selection';

it('previews isolated motion or appearance without losing the other draft settings on adoption', () => {
  const draft = { idle: 'quiet', entry: 'step', expression: '', parameter: '', parameterValue: 0, skin: 'green', mixMilliseconds: 260 };
  expect(modelActionPerformance(draft, 'idle', 'pace', 'isolated')).toEqual({ ...draft, idle: 'pace', entry: '' });
  expect(modelActionPerformance(draft, 'entry', 'jump', 'isolated')).toEqual({ ...draft, idle: '', entry: 'jump' });
  expect(modelActionPerformance(draft, 'skin', 'red', 'isolated')).toEqual({ ...draft, idle: '', entry: '', skin: 'red' });
  expect(modelActionPerformance(draft, 'skin', 'red', 'candidate')).toEqual({ ...draft, skin: 'red' });
  expect(modelActionPerformance(draft, 'entry', 'jump', 'original')).toBe(draft);
});

it('searches display names and stable IDs and accepts full-width query text', () => {
  const items = [{ id: 'TapBody:0', label: '拍肩 1' }, { id: 'Idle:0', label: '等待' }];
  expect(filterModelActions(items, ' ＴＡＰ 拍肩 ')).toEqual([items[0]]);
  expect(filterModelActions(items, '等待')).toEqual([items[1]]);
  expect(filterModelActions(items, 'mis')).toEqual([]);
});
