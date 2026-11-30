import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { performanceFixture } from './performance-arrangement.fixture';
import { SceneVoiceMarkerDialog } from './SceneVoiceMarkerDialog';

it('follows a selected marker across edits and keeps deliberate waveform positioning independent', () => {
  const base = performanceFixture();
  const project = { ...base, assets: { ...base.assets, assets: [{ assetId: 'voice', kind: 'audio', displayName: '旁白',
    assetIndexMetadata: { inspection: { durationSeconds: 10 } } }] } };
  const onApply = vi.fn();
  render(<SceneVoiceMarkerDialog project={project} reader={null} assetId="voice" assets={[]} onApply={onApply} onClose={() => {}}
    lines={[{ id: 'line', text: '最后一封信。', number: 1 }]}
    initial={[{ line: 'line', phrase: '最后一封信', at: 3100, sound: '' }]}/>);
  const time = screen.getByRole('spinbutton', { name: '时间（毫秒）' });
  const cursor = screen.getByRole('slider', { name: '录音播放头' });
  expect(cursor).toHaveValue('3100');

  fireEvent.change(time, { target: { value: '' } });
  expect(cursor).toHaveValue('3100');
  expect(screen.getByRole('button', { name: '采用词标记' })).toBeDisabled();
  fireEvent.change(time, { target: { value: '2700' } });
  expect(cursor).toHaveValue('2700');

  fireEvent.change(cursor, { target: { value: '1100' } });
  fireEvent.change(time, { target: { value: '2900' } });
  expect(cursor).toHaveValue('1100');
  fireEvent.click(screen.getByRole('button', { name: /定位标记 1/ }));
  expect(cursor).toHaveValue('2900');
  fireEvent.click(screen.getByRole('button', { name: '采用词标记' }));
  expect(onApply).toHaveBeenCalledWith([{ line: 'line', phrase: '最后一封信', at: 2900, sound: '' }]);
});
