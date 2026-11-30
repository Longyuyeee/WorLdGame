import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, webPlayerSkinPreset } from '@world-studio/project-domain';
import { readAssetFile } from './asset-file-import';
import { exportPlayerSkinPreset } from './player-skin-preset';
import { PlayerSkinConfigurationImport } from './PlayerSkinConfigurationImport';

vi.mock('./asset-file-import', () => ({ readAssetFile: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
const project = createProjectTemplate('目标故事', '018f08d8-71a1-7bc2-a627-2f4a843ee151');
const appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: webPlayerSkinPreset('letter') };
const bytes = (name: string) => new TextEncoder().encode(exportPlayerSkinPreset(project, appearance, name));
const choose = (file = new File(['{}'], 'skin.worldskin.json', { type: 'application/json' })) => fireEvent.change(screen.getByLabelText('导入皮肤配置'), { target: { files: [file] } });
const callbacks = () => ({ onImported: vi.fn(), onBusy: vi.fn(), onMessage: vi.fn() });

it('cancels a read and ignores its late result while allowing the next file to finish', async () => {
  let finish: (value: Uint8Array) => void = () => {};
  vi.mocked(readAssetFile).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(bytes('新配置'));
  const props = callbacks(); render(<PlayerSkinConfigurationImport project={project} appearance={appearance} blocked={false} {...props} />);
  choose(); const signal = vi.mocked(readAssetFile).mock.calls[0]![1].signal!;
  expect(props.onBusy).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: '停止读取皮肤配置' }));
  expect(signal.aborted).toBe(true); expect(props.onBusy).toHaveBeenLastCalledWith(false);
  choose(); await waitFor(() => expect(props.onImported).toHaveBeenCalledOnce());
  await act(async () => finish(bytes('已取消配置')));
  expect(props.onImported).toHaveBeenCalledOnce(); expect(props.onImported.mock.calls[0]![0].name).toBe('新配置');
  expect(props.onBusy).toHaveBeenLastCalledWith(false);
});

it('stops stale reads after an appearance change and aborts a pending read on unmount', async () => {
  let finish: (value: Uint8Array) => void = () => {};
  vi.mocked(readAssetFile).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const props = callbacks(); const view = render(<PlayerSkinConfigurationImport project={project} appearance={appearance} blocked={false} {...props} />);
  choose(); const firstSignal = vi.mocked(readAssetFile).mock.calls[0]![1].signal!;
  const changed = { ...appearance, titleTagline: '作者刚输入的新文字' };
  view.rerender(<PlayerSkinConfigurationImport project={project} appearance={changed} blocked={false} {...props} />);
  expect(firstSignal.aborted).toBe(true);
  await act(async () => finish(bytes('过期配置'))); expect(props.onImported).not.toHaveBeenCalled();
  expect(props.onMessage).toHaveBeenLastCalledWith(expect.stringContaining('工程或外观已变化'));
  choose(); const secondSignal = vi.mocked(readAssetFile).mock.calls[1]![1].signal!; view.unmount();
  expect(secondSignal.aborted).toBe(true); await act(async () => finish(bytes('关闭后的配置')));
  expect(props.onImported).not.toHaveBeenCalled();
});

it('leaves the appearance untouched for oversized, invalid UTF-8 and malformed configurations', async () => {
  vi.mocked(readAssetFile).mockResolvedValueOnce(new Uint8Array([0xff])).mockResolvedValueOnce(new TextEncoder().encode('{bad'));
  const props = callbacks(); render(<PlayerSkinConfigurationImport project={project} appearance={appearance} blocked={false} {...props} />);
  choose(new File([new Uint8Array(256 * 1024 + 1)], 'large.json'));
  expect(readAssetFile).not.toHaveBeenCalled(); expect(props.onMessage).toHaveBeenLastCalledWith('皮肤配置最大 256 KB。');
  choose(); await waitFor(() => expect(props.onMessage).toHaveBeenLastCalledWith(expect.stringContaining('UTF-8')));
  expect(props.onBusy).toHaveBeenLastCalledWith(false);
  choose(); await waitFor(() => expect(props.onMessage).toHaveBeenLastCalledWith(expect.stringContaining('无法读取皮肤配置')));
  expect(props.onImported).not.toHaveBeenCalled(); expect(props.onBusy).toHaveBeenLastCalledWith(false);
});
