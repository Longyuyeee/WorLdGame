// @vitest-environment node
/// <reference types="node" />
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import {
  applyWebPlayerAppearance, createProjectTemplate, createWebCustomPage,
  DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutContainerSettings, defaultWebLayoutMotionCue,
  defaultWebLayoutPair, defaultWebLayoutSizingRules, defaultWebPageLayout, defaultWebPlayerSkin, readWebPlayerAppearance,
  resolveWebLayoutViewport, type WebLayoutComponent, type WebLayoutContainer, type WebLayoutViewportRule
} from '@world-studio/project-domain';
import { createBlobDigest, inspectUntrustedMedia, type AssetIndex, type BlobDigest } from '@world-studio/project-persistence';
import { projectCanonicalFromStory } from './canonical-project-adapter';
import { captureLayoutComponentGroup, emptyLayoutGroupPlan } from './layout-component-groups';
import { exportLayoutGroupBundle, prepareLayoutGroupImport, readLayoutGroupBundle } from './layout-group-bundle';
import { mediaInspectionToJson } from './media-inspection-client';
import { defaultSkinChoices } from './player-skin-bundle';
import { exportPortableCanonicalProject, importPortableProjectBundle } from './portable-project-bundle';

const compact = (patch: WebLayoutViewportRule['patch']): readonly WebLayoutViewportRule[] => [{
  id: 'viewport_compact', name: '窄屏版式',
  range: { minWidth: null, maxWidth: 600, minHeight: null, maxHeight: null }, patch
}];

const member = (id: string) => ({ id, width: null, height: null, align: 'inherit' as const });
const label = (id: string, text: string, y: number): WebLayoutComponent => ({
  id, text, name: text, kind: 'text', assetId: '', action: 'resume', fit: 'contain',
  desktop: { anchor: 'top-center', x: 0, y, width: 88, height: 12 }, mobile: null,
  appearance: { normal: { color: '#e6f0ea', fontSize: 17 } }
});
const line = (id: string, text: string) => ({ id, kind: 'narration' as const, textId: 'text_' + id, text });
const background = (id: string, asset: string) => ({
  id, kind: 'direction' as const, command: 'background' as const,
  summary: `action=set asset=${asset} transition=fade duration=450ms`
});

it('round-trips a playable short story and transfers its responsive archive panel to an independent work', async () => {
  const output = process.env.STUDIO_RESPONSIVE_STORY_OUTPUT;
  const story = projectCanonicalFromStory({
    schemaVersion: 0, id: 'last_signal', title: '潮声留档', entrySceneId: 'station',
    characters: [{ id: 'lin', displayName: '林晚', color: '#78e0cd' }],
    scenes: [
      { id: 'station', title: '停播之前', statements: [
        background('station_bg', 'station_room'),
        line('station_open', '今晚零点，海边的旧广播站就要停播。桌上只剩一卷磁带，还没有贴上去处。'),
        { id: 'lin_enter', kind: 'direction', command: 'show', summary: 'action=show asset=station_portrait slot=actor_1 position=right transition=fade duration=450ms' },
        { id: 'station_voice', kind: 'dialogue', speakerId: 'lin', textId: 'text_station_voice', text: '要给下一班船，还是给还会回来的人？' },
        { id: 'station_choice', kind: 'choice', prompt: '你把最后一卷录音放在哪里？', options: [
          { id: 'option_keep', label: '留在广播站', targetSceneId: 'keep' },
          { id: 'option_send', label: '寄去对岸', targetSceneId: 'send' }
        ] }
      ] },
      { id: 'keep', title: '留一盏灯', statements: [
        line('keep_line', '你把磁带放进窗边的抽屉。林晚在标签上写下：回来的人，请替我录下明天的潮声。'),
        { id: 'keep_end', kind: 'end', endingName: '等潮声回来' }
      ] },
      { id: 'send', title: '过海的声音', statements: [
        background('send_bg', 'crossing'),
        { id: 'lin_exit', kind: 'direction', command: 'show', summary: 'action=hide slot=actor_1 transition=fade duration=300ms' },
        line('send_line', '你把磁带托给最后一班渡船。玻璃上映着两岸的灯，一盏一盏连成了新的航线。'),
        { id: 'send_end', kind: 'end', endingName: '寄给下一班船' }
      ] }
    ]
  }, 'responsive-story-746');

  const sources = [
    { assetId: 'station_room', kind: 'background', displayName: '广播站窗口', file: 'waiting-room.png' },
    { assetId: 'station_portrait', kind: 'character', displayName: '林晚与磁带', file: 'xia-letter.png' },
    { assetId: 'crossing', kind: 'background', displayName: '夜航舷窗', file: 'night-train.png' },
    { assetId: 'archive_image', kind: 'ui', displayName: '广播站标记', file: 'letter-icon.png' }
  ] as const;
  const blobs = new Map<BlobDigest, Uint8Array>();
  const assets = await Promise.all(sources.map(async ({ file, ...entry }) => {
    // The routine round-trip only needs verified image bytes. Use the story art when generating the playable sample.
    const bytes = new Uint8Array(await readFile(join('assets/rain-story', output ? file : 'letter-icon.png')));
    const digest = createBlobDigest(bytes);
    const inspection = inspectUntrustedMedia(bytes, 'image/png', entry.kind);
    expect(inspection.status).toBe('pass');
    blobs.set(digest, bytes);
    return { ...entry, source: { digest, byteLength: bytes.length, mimeType: 'image/png' }, tags: [],
      preservedFields: { inspection: mediaInspectionToJson(inspection) } };
  }));
  const reader = { read: async (digest: BlobDigest) => blobs.get(digest) ?? null };
  const index: AssetIndex = { schemaVersion: 1, indexRevision: 1, assets };
  const project = { ...story, assets: { ...story.assets, assets: assets.map(({ preservedFields, ...entry }) => ({
    ...entry, assetIndexMetadata: preservedFields
  })) } };

  const page = createWebCustomPage('page_1', '广播站档案', 'info');
  const title = { ...label('layout_archive_title', '最后一卷磁带', 0), appearance: { normal: { color: '#96e5d2', fontSize: 24, font: 'serif' } } } satisfies WebLayoutComponent;
  const body = { ...label('layout_archive_body', '每次换班，值班员都会留下三条记录。先写潮汐，记下几点能过堤坝。再写天气，提醒下一班什么时候开窗。最后写一件没有用的小事：今天有两只白鸟停在天线上，谁也没赶它们。磁带的最后十秒，请留给听的人。', 0),
    name: '值班摘录', sizing: { desktop: { ...defaultWebLayoutSizingRules(), widthMode: 'fill' }, mobile: null },
    viewportRules: compact({ textOverflow: 'ellipsis', maxLines: 2 })
  } satisfies WebLayoutComponent;
  const badge = { ...label('layout_archive_badge', '广播站图章', 0), kind: 'image', assetId: 'archive_image', viewportRules: compact({ visibility: 'hide' }) } satisfies WebLayoutComponent;
  const back = { ...page.layout.components[2]!, text: '合上档案', appearance: { normal: { background: '#237565', color: '#ffffff', radius: 12, fontSize: 16 } } };
  const containers: WebLayoutContainer[] = [
    { id: 'container_archive', name: '档案排版', enabled: true, members: [{ ...member(title.id), height: 38 }, member('container_extract')],
      desktop: { ...defaultWebLayoutContainerSettings(), box: { anchor: 'top-center', x: 0, y: 10, width: 82, height: 62 }, paddingTop: 22, paddingRight: 22, paddingBottom: 22, paddingLeft: 22, gap: 16, background: '#132c33', radius: 20 },
      mobile: null, viewportRules: compact({ paddingLeft: 12, paddingRight: 12, maxHeight: 190, overflow: 'scroll-y' }) },
    { id: 'container_extract', name: '摘录与图章', enabled: true, members: [{ ...member(badge.id), width: 100, height: 100 }, member(body.id)],
      desktop: { ...defaultWebLayoutContainerSettings(), direction: 'row', wrap: false, gap: 16, paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
      mobile: null, viewportRules: compact({ direction: 'column', gap: 6 }) }
  ];
  const layout = { ...page.layout, components: [title, body, badge, back], containers };
  const group = captureLayoutComponentGroup(layout, 'menu', [title.id, body.id, badge.id, back.id], 'component_group_1', '广播站档案排版');
  const link = (surface: 'title' | 'reading'): WebLayoutComponent => ({
    ...label('layout_open_archive', '打开广播站档案', 3), kind: 'button',
    action: surface === 'title' ? 'preferences' : 'menu', navigation: { kind: 'page', pageId: page.id },
    desktop: { anchor: 'top-left', x: 3, y: 4, width: 30, height: 8 },
    mobile: { anchor: 'top-center', x: 0, y: 4, width: 62, height: 8 },
    appearance: { normal: { background: '#183f45', color: '#ffffff', fontSize: 15, radius: 12 }, hover: { background: '#26786b' } },
    motion: { entrance: defaultWebLayoutMotionCue('entrance', 'fade') }
  });
  const skin = defaultWebPlayerSkin('midnight', 'teal');
  const authored = applyWebPlayerAppearance(project, {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, accent: 'teal', titleTagline: '一卷磁带，两种归处', coverAssetId: 'station_room',
    skin: { ...skin, title: { ...skin.title, coverMode: 'stage', coverOpacity: 60, startLabel: '接过磁带' },
      fonts: { ...skin.fonts, title: 'serif' }, reading: { ...skin.reading, fontSize: 20, opacity: 92, radius: 18 },
      motion: { ...skin.motion, title: 'fade', dialogue: 'rise', controls: 'lift' },
      componentGroups: [group], layout: {
        title: { ...defaultWebPageLayout('title'), enabled: true, components: [link('title')] },
        reading: { ...defaultWebPageLayout('reading'), enabled: true, mobile: defaultWebLayoutPair('reading', true), components: [link('reading')] },
        pages: [{ ...page, background: '#0c1e26', layout }]
      }
    }
  });

  const sourceZip = await exportPortableCanonicalProject(authored, index, reader);
  const reopened = importPortableProjectBundle(sourceZip);
  expect(readWebPlayerAppearance(reopened.project)).toEqual(readWebPlayerAppearance(authored));
  expect(reopened.project.scripts).toEqual(authored.scripts);
  expect(reopened.blobs).toEqual(blobs);
  const groupZip = await exportLayoutGroupBundle(reopened.project, group, reader, '');
  const bundle = await readLayoutGroupBundle(groupZip);
  expect(bundle.group).toEqual(group);
  expect(bundle.assets.map(asset => asset.assetId)).toEqual(['archive_image']);

  const target = applyWebPlayerAppearance(createProjectTemplate('岛屿值班簿', 'responsive-target-746'), {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, layout: {
      title: defaultWebPageLayout('title'), reading: defaultWebPageLayout('reading'),
      pages: [createWebCustomPage('page_2', '岛屿资料')]
    } }
  });
  const targetPage = readWebPlayerAppearance(target)!.skin!.layout!.pages![0]!;
  const plan = await prepareLayoutGroupImport(bundle, target, defaultSkinChoices(bundle, target), null, {
    name: group.name, sameName: 'copy', purpose: 'apply', surface: 'menu', customPageId: targetPage.id,
    variables: {}, actions: { [back.id]: 'resume' }, navigation: { [back.id]: 'back' },
    placement: emptyLayoutGroupPlan(group, targetPage.layout)
  });
  const inserted = readWebPlayerAppearance(plan.previewProject)!.skin!.layout!.pages![0]!.layout;
  const narrow = resolveWebLayoutViewport(inserted, { width: 390, height: 780 }, true);
  const wide = resolveWebLayoutViewport(inserted, { width: 960, height: 620 }, false);
  expect(narrow.components.find(row => row.kind === 'image')!.hidden).toBe(true);
  expect(wide.components.find(row => row.kind === 'image')!.hidden).toBeUndefined();
  expect(narrow.containers![1]!.desktop.direction).toBe('row');
  expect(narrow.containers![1]!.mobile!.direction).toBe('column');
  expect(inserted.components.find(row => row.kind === 'button')!.navigation).toEqual({ kind: 'back' });
  expect(plan.previewProject.scripts).toEqual(target.scripts);
  expect(plan.inputs).toHaveLength(1);

  if (output) {
    await mkdir(output, { recursive: true });
    const targetZip = await exportPortableCanonicalProject(target, { schemaVersion: 1, indexRevision: 0, assets: [] }, { read: async () => null });
    await Promise.all([
      writeFile(join(output, 'source-seed.zip'), sourceZip),
      writeFile(join(output, 'archive-panel.worldgroup.zip'), groupZip),
      writeFile(join(output, 'target-seed.zip'), targetZip)
    ]);
  }
}, 60000);
