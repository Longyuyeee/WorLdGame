import { expect, it } from 'vitest';
import { createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPageLayout, defaultWebPlayerSkinImages, defaultWebPlayerSkinTemplate, webPlayerSkinPreset } from '@world-studio/project-domain';
import { updateAdditionalContentCatalogOverride } from '@world-studio/project-compiler';
import { createStudioSession } from './studio-session';
import { projectAssetUsages } from './project-asset-usages';

it('locates template-only images in the component library even when the original page has no placed component', () => {
  const project = createProjectTemplate('模板引用', '018f08d8-71a1-7bc2-a627-2f4a843ee439'), skin = webPlayerSkinPreset('letter');
  const componentTemplates = [{ id: 'component_1', name: '音乐装饰', surface: 'music', component: { id: 'layout_image', kind: 'image', text: '装饰', action: 'resume', assetId: 'template_art', fit: 'contain', desktop: defaultWebPageLayout('music').desktop.primary, mobile: null } }];
  const canonical = { ...project, ui: { ...project.ui, preservedFields: { webPlayerAppearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, componentTemplates } } } } };
  const rows = projectAssetUsages(createStudioSession().project, canonical).filter(row => row.assetId === 'template_art');
  expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ label: '组件模板 · 音乐装饰', target: { kind: 'appearance', location: { page: 'pages', surface: 'music', additionalSurface: 'music', componentTemplateId: 'component_1', focusLabel: '模板图片' } } });
});

it('shows checked fonts as automatic candidates without claiming that every font is explicitly assigned', () => {
  const project = createProjectTemplate('自动字体', '018f08d8-71a1-7bc2-a627-2f4a843ee425');
  const canonical = { ...project, assets: { ...project.assets, assets: [{ assetId: 'font', kind: 'font', source: { mimeType: 'font/woff2', byteLength: 100 }, assetIndexMetadata: { inspection: { status: 'pass' } } }, { assetId: 'unchecked', kind: 'font', source: { mimeType: 'font/woff2', byteLength: 100 } }] } };
  const rows = projectAssetUsages(createStudioSession().project, canonical).filter(row => row.target.kind === 'appearance');
  expect(rows).toEqual([expect.objectContaining({ assetId: 'font', label: '字体 · 自动字体候选' })]);
});

it('locates explicit references across the story, skin, hidden layout, publication, catalogs and language bindings', () => {
  const base = createProjectTemplate('素材位置', '018f08d8-71a1-7bc2-a627-2f4a843ee426');
  const skin = webPlayerSkinPreset('letter'), layout = defaultWebPlayerLayout(), music = defaultWebPageLayout('music');
  const images = defaultWebPlayerSkinImages(), template = defaultWebPlayerSkinTemplate();
  const appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, coverAssetId: 'cover', skin: { ...skin, reading: { ...skin.reading, windowAssetId: 'window' }, fonts: { ...skin.fonts, body: 'asset:font', title: 'asset:font' }, images: { ...images, buttons: { ...images.buttons, hover: 'hover' }, backgrounds: { ...images.backgrounds, save: { ...images.backgrounds.save, assetId: 'save' } } }, template: { ...template, name: { ...template.name, backgroundAssetId: 'name' }, portrait: { ...template.portrait, bindings: [{ characterId: 'hero', characterName: '主角', assetId: 'avatar' }] } }, layout: { ...layout, music: { ...music, components: [{ id: 'layout_art', kind: 'image', assetId: 'decoration', text: '音乐室装饰', action: 'resume', fit: 'contain', desktop: music.desktop.primary, mobile: null, visibility: 'mobile' }] } } } };
  let project = { ...base, ui: { ...base.ui, preservedFields: { webPlayerAppearance: JSON.parse(JSON.stringify(appearance)) } }, manifest: { ...base.manifest, preservedFields: { webPublication: { iconAssetId: 'icon' } } }, assets: { ...base.assets, assets: [{ assetId: 'voice', kind: 'audio', locale: 'en', voiceTextId: 'line' }, { assetId: 'variant', kind: 'background', locale: 'en', localeVariantOf: 'original' }] } };
  project = updateAdditionalContentCatalogOverride(project, 'replay', 'scene_one', { coverAssetId: 'replay_cover' }) as typeof project;
  const original = createStudioSession().project, scene = original.scenes[0]!;
  const story = { ...original, scenes: [{ ...scene, statements: [{ id: 'cue', kind: 'direction' as const, command: 'background' as const, summary: 'action=set asset=cover transitionAsset=mask' }, { id: 'words', kind: 'narration' as const, textId: 'line', text: 'asset=not_a_reference' }] }] };
  const before = JSON.stringify(project), rows = projectAssetUsages(story, project);
  expect(new Set(rows.map(row => row.key)).size).toBe(rows.length);
  expect(rows.filter(row => row.assetId === 'cover').map(row => row.target.kind)).toEqual(['story', 'appearance']);
  expect(rows.find(row => row.assetId === 'mask')?.target).toEqual({ kind: 'story', sceneId: scene.id, statementId: 'cue' });
  expect(rows.filter(row => row.assetId === 'font').map(row => row.label)).toEqual(['字体 · 正文字体', '字体 · 标题字体']);
  expect(rows.find(row => row.assetId === 'decoration')?.target).toMatchObject({ kind: 'appearance', location: { page: 'pages', screen: 'additional', surface: 'music', additionalSurface: 'music', componentId: 'layout_art' } });
  expect(rows.find(row => row.assetId === 'hover')?.target).toMatchObject({ location: { page: 'skin', task: 'buttons' } });
  expect(rows.find(row => row.assetId === 'icon')?.target.kind).toBe('publication');
  for (const assetId of ['voice', 'variant', 'original', 'replay_cover']) expect(rows.find(row => row.assetId === assetId)?.target.kind).toBe('production');
  expect(rows.find(row => row.assetId === 'voice')?.target).toMatchObject({ location: { section: 'localization', locale: 'en', binding: 'voice', entryId: 'line' } });
  expect(rows.find(row => row.assetId === 'variant')?.target).toMatchObject({ location: { section: 'localization', locale: 'en', binding: 'visual', entryId: 'original' } });
  expect(rows.find(row => row.assetId === 'replay_cover')?.target).toMatchObject({ location: { section: 'collections', catalog: 'replay', entryId: 'scene_one' } });
  expect(rows.some(row => row.assetId === 'not_a_reference')).toBe(false);
  expect(JSON.stringify(project)).toBe(before);
});

it('keeps dangling skin references available for repair and ignores ambiguous source arguments', () => {
  const project = createProjectTemplate('缺失引用', '018f08d8-71a1-7bc2-a627-2f4a843ee427');
  const canonical = { ...project, ui: { ...project.ui, preservedFields: { webPlayerAppearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, coverAssetId: 'missing_cover' } } } };
  const base = createStudioSession().project;
  const story = { ...base, scenes: [{ ...base.scenes[0]!, statements: [{ id: 'ambiguous', kind: 'direction' as const, command: 'background' as const, summary: 'asset=one asset=two' }] }] };
  const rows = projectAssetUsages(story, canonical);
  expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ assetId: 'missing_cover', target: { kind: 'appearance', location: { page: 'title', focusLabel: '标题封面' } } });
});

it('locates gameplay button art by surface, device and state for repair', () => {
  const project = createProjectTemplate('玩法按钮', '018f08d8-71a1-7bc2-a627-2f4a843ee432');
  const gameplayLayouts = { investigation: { buttonLooks: {
    desktop: { panRight: { iconAssetId: 'compass', textures: { disabled: 'muted' } } },
    mobile: { panRight: { iconAssetId: '', textures: { normal: 'phone' } } },
  } } };
  const skin = { ...webPlayerSkinPreset('letter'), gameplayLayouts };
  const canonical = { ...project, ui: { ...project.ui, preservedFields: {
    webPlayerAppearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin },
  } } };
  const rows = projectAssetUsages(createStudioSession().project, canonical);
  expect(rows.find(row => row.assetId === 'compass')?.target).toMatchObject({
    location: { gameplayButton: { surface: 'investigation', action: 'panRight', device: 'desktop' } },
  });
  expect(rows.find(row => row.assetId === 'muted')?.target).toMatchObject({
    location: { gameplayButton: { surface: 'investigation', action: 'panRight', device: 'desktop', state: 'disabled' } },
  });
  expect(rows.find(row => row.assetId === 'phone')?.target).toMatchObject({
    location: { gameplayButton: { surface: 'investigation', action: 'panRight', device: 'mobile', state: 'normal' } },
  });
});
