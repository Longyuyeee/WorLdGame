import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPageLayout, defaultWebPlayerLayout, webPlayerSkinPreset } from '@world-studio/project-domain';
import { SettingsWorkspace } from './SettingsWorkspace';
vi.mock('./player-skin-preview', () => ({ PlayerSkinPreview: () => <aside>静音预览</aside> }));
const base = () => createProjectTemplate('使用位置', '018f08d8-71a1-7bc2-a627-2f4a843ee429');

it('reveals an inactive layout reference without enabling it and focuses its enable control', async () => {
  const source = base(), page = defaultWebPageLayout('music');
  const skin = { ...webPlayerSkinPreset('letter'), layout: { ...defaultWebPlayerLayout(), music: { ...page, components: [{ id: 'layout_art', kind: 'image', text: '音乐装饰', assetId: 'missing_art', fit: 'contain', action: 'resume', desktop: page.desktop.primary, mobile: null }] } } };
  const project = { ...source, ui: { ...source.ui, preservedFields: { webPlayerAppearance: JSON.parse(JSON.stringify({ ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })) } } };
  const change = vi.fn();
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} appearanceLocation={{ page: 'pages', screen: 'additional', surface: 'music', additionalSurface: 'music', componentId: 'layout_art', focusLabel: '组件图片' }} />);
  const enabled = await screen.findByLabelText('启用音乐室自由布局');
  await waitFor(() => expect(enabled).toHaveFocus());
  expect(enabled).not.toBeChecked(); expect(enabled.closest('details')).toHaveAttribute('open');
  expect(screen.getByLabelText('组件图片')).toHaveValue('missing_art'); expect(screen.getByLabelText('组件图片')).toBeDisabled();
  expect(change).not.toHaveBeenCalled();
});
it('opens an appearance location from the parameter tab and handles repeated requests after manual navigation', async () => {
  const project = base(), change = vi.fn(), props = { project, saveStatus: 'saved' as const, onProjectChange: change, onSave: () => {}, onClose: () => {} };
  const view = render(<SettingsWorkspace {...props} />);
  fireEvent.click(screen.getByRole('tab', { name: '游戏参数' }));
  view.rerender(<SettingsWorkspace {...props} appearanceLocation={{ page: 'fonts', focusLabel: '正文字体' }} />);
  await waitFor(() => expect(screen.getByLabelText('正文字体')).toHaveFocus());
  expect(screen.getByRole('tab', { name: '界面设计' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('button', { name: /标题画面/u }));
  view.rerender(<SettingsWorkspace {...props} appearanceLocation={{ page: 'fonts', focusLabel: '正文字体' }} />);
  await waitFor(() => expect(screen.getByLabelText('正文字体')).toHaveFocus());
  expect(change).not.toHaveBeenCalled();
});
