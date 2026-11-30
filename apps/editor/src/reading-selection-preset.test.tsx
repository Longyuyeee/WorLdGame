import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  applyWebPlayerAppearance, applyWebReadingGroup, captureWebReadingGroup, createProjectTemplate, defaultWebLayoutMotionCue, defaultWebLayoutPair, defaultWebPlayerLayout,
  defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, isWebPlayerSkin, loadProject, readWebPlayerAppearance,
  saveProject, type CanonicalProject, type WebPlayerSkin, type WebReadingGroupPreset,
} from '@world-studio/project-domain';
import { PlayerAppearanceSettings } from './PlayerAppearanceSettings';
import { ReadingSelectionPresetDialog } from './ReadingSelectionPresetDialog';
import { buildReadingSelection } from './reading-selection-presets';
import { readingLineFixture } from './reading-line-fixture';
import { compareReadingGroupVersions } from './reading-group-version';

vi.mock('./player-skin-preview', () => ({ PlayerSkinPreview: ({ project }: { project: CanonicalProject | null }) =>
  <output data-testid="reading-selection-preview">{JSON.stringify(project && readWebPlayerAppearance(project)?.skin)}</output>,
}));

const createSkin = (): WebPlayerSkin => ({ ...defaultWebPlayerSkin(), readingObjects: {
  dialogue: { appearance: { normal: { background: '#49312a', radius: 27 } } },
  name: { appearance: { normal: { background: '#663322' } } },
  choice: { appearance: { hover: { background: '#556677' } } },
} });

it('takes only checked reading fields from a live selection, even if a group covers other objects', () => {
  const base = readingLineFixture(), original = createSkin();
  const group = {
    ...captureWebReadingGroup({ ...original, readingObjects: {
      dialogue: { appearance: { normal: { background: '#111133', radius: 16 } } },
      name: { appearance: { normal: { background: '#553355' } } },
    } }, 'readinggroup_flow_test', '试玩配方'),
    scope: { targets: ['dialogue', 'name'], parts: ['style'] },
  } satisfies WebReadingGroupPreset;
  const skin: WebPlayerSkin = { ...original, readingGroupPresets: [group], readingObjectPresets: [{
    id: 'reading_flow_test', name: '窗体旧稿', target: 'dialogue', object: { appearance: { normal: { radius: 22 } } },
  }] };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
  const onApply = vi.fn();
  render(<ReadingSelectionPresetDialog project={project} skin={skin} initialTarget="dialogue" initialTargets={['dialogue']} flow={{}} reader={null} onApply={onApply} onClose={() => {}} />);
  const ui = within(screen.getByRole('dialog', { name: '取用当前试玩的阅读预设' }));
  fireEvent.change(ui.getByLabelText('取用来源'), { target: { value: 'object:reading_flow_test' } });
  expect(ui.getByLabelText('取用对白窗体的局部外观 · 默认 · 圆角')).toBeChecked();
  fireEvent.change(ui.getByLabelText('取用来源'), { target: { value: 'group:readinggroup_flow_test' } });
  expect(ui.queryByLabelText('选入阅读对象：姓名框')).not.toBeInTheDocument();
  const fields = within(ui.getByRole('region', { name: '对白窗体取用对照' }));
  const keep = fields.getAllByRole('checkbox', { checked: true }).find(control => !control.getAttribute('aria-label')?.endsWith('圆角'));
  expect(keep).toBeDefined();
  fireEvent.click(keep!);
  fireEvent.click(ui.getByRole('button', { name: '应用选区到外观草稿' }));
  expect(onApply.mock.lastCall?.[0].readingObjects).toEqual({
    ...original.readingObjects, dialogue: { appearance: { normal: { radius: 16, background: '#49312a' } } },
  });
});

it('adds exact reading fields to a saved recipe and takes a mobile shortcut position independently', () => {
  const skin = createSkin(), layout = defaultWebPlayerLayout(), mobile = defaultWebLayoutPair('reading', true);
  const a: WebReadingGroupPreset = {
    ...captureWebReadingGroup(skin, 'readinggroup_a', '旧版'),
    scope: {targets: ['dialogue'], parts: ['style']},
    recipe: {merge: true, fields: {dialogue: ['object.appearance.normal.radius']}},
  };
  const b = captureWebReadingGroup({
    ...skin,
    layout: {...layout, reading: {...layout.reading, mobile: {...mobile, secondary: {...mobile.secondary, width: 52}}}},
    readingObjects: {
      ...skin.readingObjects,
      dialogue: {appearance: {normal: {radius: 19, background: '#225566'}}},
      name: {appearance: {normal: {background: '#335577'}}},
      choice: {...skin.readingObjects?.choice, feedback: {hover: defaultWebLayoutMotionCue('hover', 'glow')}},
    },
  }, 'readinggroup_b', '新版');
  const versions = compareReadingGroupVersions(a, b);
  const ids = versions.rows.flatMap(row=>row.fields.filter(field=>[
    'object.appearance.normal.radius','placement.mobile.secondary','object.feedback.hover',
  ].includes(field.key)||row.target==='name').map(field=>field.id));
  const merged = versions.merge(ids);
  expect(merged.recipe).toEqual({merge: true, fields: {
    dialogue: ['object.appearance.normal.radius','placement.mobile.secondary'],
    name: ['object.appearance.normal.background'], choice: ['object.feedback.hover'],
  }});
  expect(merged.scope?.targets).toEqual(['dialogue','name','choice']);
  expect(merged.objects.dialogue?.appearance?.normal?.background).toBe('#49312a');
  const before = {...skin, layout};
  const adopted = applyWebReadingGroup(before, merged, merged.scope!.targets, merged.scope!.parts);
  expect(adopted.layout?.reading.mobile).toEqual({...mobile,secondary:{...mobile.secondary,width:52}});
  const target = {...before,layout:{...layout,reading:{...layout.reading,mobile:{...mobile,primary:{...mobile.primary,y:-8}}}}};
  const partial = buildReadingSelection(target,{group:merged},['dialogue'],['placement'],{},true);
  expect(partial.rows[0]?.fields.map(field=>field.key)).toEqual(['placement.mobile.secondary']);
  expect(partial.skin.layout?.reading.mobile?.primary.y).toBe(-8);
  expect(partial.skin.layout?.reading.mobile?.secondary.width).toBe(52);
  expect(isWebPlayerSkin(adopted)).toBe(true);
});

it('reviews a partial update from the existing two-version dialog and saves it as one library edit', () => {
  const base=readingLineFixture(),skin=createSkin();
  const a=captureWebReadingGroup(skin,'readinggroup_a','月台初版');
  const b=captureWebReadingGroup({...skin,readingObjects:{...skin.readingObjects,
    dialogue:{appearance:{normal:{radius:16,background:'#245569'}}},
  }},'readinggroup_b','月台新版');
  const project=applyWebPlayerAppearance(base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,readingGroupPresets:[a,b]}});
  render(<PlayerAppearanceSettings project={project} onChange={vi.fn()} onDirtyChange={vi.fn()}/>);
  const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
  fireEvent.click(screen.getByRole('button',{name:/02.*阅读与选项/u}));
  click('保存与复用');click('对话组合');click('对照两套工程组合');click('从 B 局部更新库内 A');
  const ui=within(screen.getByRole('dialog',{name:'为阅读选区取用预设'}));
  fireEvent.click(ui.getByLabelText('合入对白窗体的局部外观 · 默认 · 圆角'));
  const candidate=JSON.parse(within(ui.getByLabelText('组合 B 画面')).getByTestId('reading-selection-preview').textContent!);
  expect(candidate.readingObjects.dialogue.appearance.normal).toEqual({radius:16,background:'#49312a'});
  click('更新库内阅读搭配 A');
  const current=()=>JSON.parse(screen.getByTestId('reading-selection-preview').textContent!) as WebPlayerSkin;
  expect(current().readingGroupPresets?.[0]?.objects.dialogue?.appearance?.normal?.radius).toBe(16);
  expect(current().readingGroupPresets?.[1]).toEqual(b);
  expect(current().readingObjects).toEqual(skin.readingObjects);
  click('撤销外观调整');
  expect(current().readingGroupPresets?.[0]).toEqual(a);
});

it('preserves individual phases and restores only requested reading fields, including explicit empty motion', () => {
  const entrance = defaultWebLayoutMotionCue('entrance', 'rise'), oldExit = defaultWebLayoutMotionCue('exit', 'sink');
  const skin: WebPlayerSkin = { ...createSkin(), readingObjects: {
    dialogue: { appearance: { normal: { background: '#49312a', radius: 27 } }, motion: { exit: oldExit } },
    name: { motion: { entrance } },
    choice: { appearance: { hover: { background: '#556677' } } },
  } };
  const source = captureWebReadingGroup({ ...skin, reading: { ...skin.reading, width: 72 }, readingObjects: {
    dialogue: { appearance: { normal: { radius: 14 } }, motion: { entrance } }, name: { motion: {} },
    choice: { appearance: { hover: { background: '#113322' } } },
  } }, 'readinggroup_test', '窗体进退');
  const result = buildReadingSelection(skin, { group: source }, ['dialogue', 'name', 'choice'], ['style', 'motion', 'base'], {
    dialogue: { fields: ['object.appearance.normal.background', 'object.motion.exit'] }, choice: { keep: true },
  }, false);
  expect(result.skin.readingObjects?.dialogue).toEqual({ appearance: { normal: { radius: 14, background: '#49312a' } }, motion: { entrance, exit: oldExit } });
  expect(result.skin.readingObjects?.name?.motion).toEqual({});
  expect(result.skin.readingObjects?.choice).toEqual(skin.readingObjects?.choice);
  expect(result.skin.reading.width).toBe(72);
  expect(isWebPlayerSkin(result.skin)).toBe(true);
  expect(buildReadingSelection(skin, { group: source }, ['choice'], ['style'], { choice: { keep: true } }, false).skin).toBe(skin);
});

it('reviews, saves and reapplies a candidate from the normal reading workspace without editing the live objects on save', async () => {
  const original = createSkin(), project = applyWebPlayerAppearance(createProjectTemplate('阅读选区', 'reading-selection-test'), {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: original,
  }), apply = vi.fn();
  render(<PlayerAppearanceSettings project={project} onChange={apply} onDirtyChange={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /02.*阅读与选项/u }));
  const entry = screen.getByRole('button', { name: '为阅读选区取用预设' });
  fireEvent.click(entry);
  let modal = within(screen.getByRole('dialog', { name: '为阅读选区取用预设' }));
  fireEvent.click(modal.getByLabelText('取用对白窗体的局部外观 · 默认 · 底色'));
  fireEvent.click(modal.getByRole('button', { name: '比较阅读对象：姓名框' }));
  fireEvent.click(modal.getByLabelText('保留此对象原设置'));
  const preview = () => JSON.parse(modal.getByTestId('reading-selection-preview').textContent!) as WebPlayerSkin;
  expect(preview().readingObjects?.dialogue?.appearance?.normal).toMatchObject({ background: '#49312a', radius: 16 });
  expect(preview().readingObjects?.name).toEqual(original.readingObjects?.name);
  expect(preview().readingObjects?.choice?.appearance?.hover?.background).toBe('#43365f');
  fireEvent.change(modal.getByLabelText('比较画面'), { target: { value: 'before' } });
  expect(preview()).toEqual(original);
  fireEvent.click(modal.getByText('将候选另存为对话组合'));
  fireEvent.change(modal.getByLabelText('新组合名称'), { target: { value: '夜航对白' } });
  fireEvent.click(modal.getByRole('button', { name: '保存候选到组合库' }));
  await waitFor(() => expect(entry).toHaveFocus());
  const current = () => JSON.parse(screen.getByTestId('reading-selection-preview').textContent!) as WebPlayerSkin;
  expect(current().readingObjects).toEqual(original.readingObjects);
  const group = current().readingGroupPresets?.[0];
  expect(group?.name).toBe('夜航对白');
  expect(group?.objects.name).toEqual(original.readingObjects?.name);
  expect(group?.objects.dialogue?.appearance?.normal?.radius).toBe(16);

  fireEvent.click(entry);
  modal = within(screen.getByRole('dialog', { name: '为阅读选区取用预设' }));
  fireEvent.change(modal.getByLabelText('取用来源'), { target: { value: `group:${group?.id}` } });
  fireEvent.click(modal.getByRole('button', { name: '应用选区到外观草稿' }));
  expect(current().readingObjects?.dialogue?.appearance?.normal?.radius).toBe(16);
  fireEvent.click(screen.getByRole('button', { name: '撤销外观调整' }));
  expect(current().readingObjects).toEqual(original.readingObjects);
  fireEvent.click(screen.getByRole('button', { name: '重做外观调整' }));
  fireEvent.click(screen.getByRole('button', { name: '应用玩家外观' }));
  const persisted = readWebPlayerAppearance(loadProject(saveProject(apply.mock.lastCall?.[0])))?.skin;
  expect(persisted?.readingObjects?.dialogue?.appearance?.normal?.radius).toBe(16);
  expect(persisted?.readingGroupPresets?.[0]?.name).toBe('夜航对白');
});

it('saves exactly the checked fields and reuses them through search and the two previews', () => {
  const original = createSkin(), project = applyWebPlayerAppearance(createProjectTemplate('取用配方', 'reading-recipe-test'), {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: original,
  });
  render(<PlayerAppearanceSettings project={project} onChange={vi.fn()} onDirtyChange={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /02.*阅读与选项/u }));
  const entry = screen.getByRole('button', { name: '为阅读选区取用预设' });
  fireEvent.click(entry);
  const controls = () => within(screen.getByRole('dialog', { name: '为阅读选区取用预设' }));
  let modal = controls();
  for (const label of ['姓名框', '选项按钮']) fireEvent.click(modal.getByLabelText(`选入阅读对象：${label}`));
  for (const label of ['底色', '颜色', '边框色', '边框宽度']) fireEvent.click(modal.getByLabelText(`取用对白窗体的局部外观 · 默认 · ${label}`));
  fireEvent.click(modal.getByText('将候选另存为对话组合'));
  fireEvent.change(modal.getByLabelText('另存范围'), { target: { value: 'recipe' } });
  fireEvent.change(modal.getByLabelText('新组合名称'), { target: { value: '对白圆角配方' } });
  fireEvent.click(modal.getByRole('button', { name: '保存候选到组合库' }));
  const skin = JSON.parse(screen.getByTestId('reading-selection-preview').textContent!) as WebPlayerSkin;
  expect(skin.readingObjects).toEqual(original.readingObjects);
  expect(skin.readingGroupPresets?.[0]?.recipe).toEqual({ merge: true, fields: { dialogue: ['object.appearance.normal.radius'] } });
  expect(skin.readingGroupPresets?.[0]?.objects.dialogue).toEqual({ appearance: { normal: { radius: 16 } } });

  fireEvent.click(entry);
  modal = controls();
  fireEvent.change(modal.getByLabelText('查找取用组合'), { target: { value: '没有匹配' } });
  expect(modal.queryByRole('option', { name: '对白圆角配方' })).toBeNull();
  fireEvent.change(modal.getByLabelText('查找取用组合'), { target: { value: '圆角' } });
  fireEvent.change(modal.getByLabelText('取用来源'), { target: { value: `group:${skin.readingGroupPresets?.[0]?.id}` } });
  expect(modal.queryByLabelText('取用对白窗体的局部外观 · 默认 · 底色')).toBeNull();
  fireEvent.change(modal.getByLabelText('比较画面'), { target: { value: 'split' } });
  const appearance = (label: string) => (JSON.parse(within(modal.getByLabelText(label)).getByTestId('reading-selection-preview').textContent!) as WebPlayerSkin)
    .readingObjects?.dialogue?.appearance?.normal;
  expect(appearance('修改前画面')).toEqual({ background: '#49312a', radius: 27 });
  expect(appearance('本次候选画面')).toEqual({ background: '#49312a', radius: 16 });
});

it('edits a library recipe, creates an independent variant, and can select B after comparing both', () => {
  const base = readingLineFixture(), skin = createSkin();
  const group: WebReadingGroupPreset = { ...captureWebReadingGroup({ ...skin, readingObjects: { dialogue: { appearance: { normal: { radius: 16 } } } } },
    'readinggroup_edit', '夜航配方'), scope: { targets: ['dialogue'], parts: ['style'] }, recipe: { merge: true, fields: { dialogue: ['object.appearance.normal.radius'] } } };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, readingGroupPresets: [group] } });
  render(<PlayerAppearanceSettings project={project} onChange={vi.fn()} onDirtyChange={vi.fn()} />);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const current = () => JSON.parse(screen.getByTestId('reading-selection-preview').textContent!) as WebPlayerSkin;
  fireEvent.click(screen.getByRole('button', { name: /02.*阅读与选项/u }));
  click('保存与复用'); click('对话组合');
  const open = () => { click('编辑配方或另存变体'); return within(screen.getByRole('dialog', { name: '编辑阅读取用配方' })); };
  const manualRadius = (modal: ReturnType<typeof within>, value: string) => {
    fireEvent.change(modal.getByLabelText('配方字段取值：局部外观 · 默认 · 圆角'), { target: { value: 'custom' } });
    fireEvent.change(modal.getByLabelText('自定义配方值：局部外观 · 默认 · 圆角'), { target: { value } });
  };
  let modal = open();
  manualRadius(modal, '70');
  expect(modal.getByRole('button', { name: '更新原配方' })).toBeDisabled();
  fireEvent.change(modal.getByLabelText('自定义配方值：局部外观 · 默认 · 圆角'), { target: { value: '34' } });
  fireEvent.change(modal.getByLabelText('阅读配方变体名称'), { target: { value: '圆角变体' } });
  fireEvent.click(modal.getByRole('button', { name: '另存为配方变体' }));
  expect(current().readingGroupPresets?.map(row => row.objects.dialogue?.appearance?.normal?.radius)).toEqual([16, 34]);
  expect(current().readingObjects).toEqual(skin.readingObjects);

  modal = open();
  manualRadius(modal, '21');
  fireEvent.click(modal.getByLabelText('显示可从当前外观加入的字段'));
  fireEvent.click(modal.getByLabelText('保留配方字段：局部外观 · 默认 · 底色'));
  fireEvent.click(modal.getByRole('button', { name: '更新原配方' }));
  expect(current().readingGroupPresets?.[0]?.recipe?.fields.dialogue).toEqual(['object.appearance.normal.radius', 'object.appearance.normal.background']);
  expect(current().readingGroupPresets?.[1]?.recipe?.fields.dialogue).toEqual(['object.appearance.normal.radius']);
  expect(current().readingObjects).toEqual(skin.readingObjects);

  click('对照两套工程组合');
  modal = within(screen.getByRole('dialog', { name: '为阅读选区取用预设' }));
  const pane = (label: string) => JSON.parse(within(modal.getByLabelText(label)).getByTestId('reading-selection-preview').textContent!) as WebPlayerSkin;
  expect(pane('组合 A 画面').readingObjects?.dialogue?.appearance?.normal?.radius).toBe(21);
  expect(pane('组合 B 画面').readingObjects?.dialogue?.appearance?.normal?.radius).toBe(34);
  expect(modal.getByLabelText('对照用的对白')).toBeVisible();
  fireEvent.click(modal.getByRole('button', { name: '用 B 继续取用' }));
  expect(pane('组合 A 画面').readingObjects?.dialogue?.appearance?.normal?.radius).toBe(34);
  fireEvent.click(modal.getByRole('button', { name: '应用选区到外观草稿' }));
  expect(current().readingObjects?.dialogue?.appearance?.normal?.radius).toBe(34);
  click('撤销外观调整');
  expect(current().readingObjects).toEqual(skin.readingObjects);
  expect(current().readingGroupPresets).toHaveLength(2);
});
