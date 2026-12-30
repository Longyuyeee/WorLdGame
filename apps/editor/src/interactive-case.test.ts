import { it, expect } from 'vitest';
import { compileProject } from '@world-studio/project-compiler';
import { createRuntimeState, runRuntime } from '@world-studio/runtime';
import {
  caseLocationPresentationOrigin,
  createProjectTemplate,
  createProjectService,
  executeProjectBatch,
  loadProject,
  saveProject,
  undoProject,
} from '@world-studio/project-domain';
import {
  caseExample,
  caseProblem,
  caseVerdict,
  importCase,
  portableCase,
  readCase,
  recipeField,
} from './interactive-case';
import { caseCommands } from './interactive-case-update';
import { buildTestimonyChapter, initialTestimony } from './testimony-chapter';
import { readSingleTestimony } from './legacy-testimony-case';
const original = createProjectTemplate('案例', '88888888-7777-4000-8000-111111111111');
it('brings an existing single-round chapter and its edited press response into the case editor', () => {
  const draft = initialTestimony(true);
  draft.lines[1]!.press = '我没有看表。';
  draft.successScene = original.manifest.entrySceneId;
  const legacy = buildTestimonyChapter(draft, [original.manifest.entrySceneId], 'previous');
  const state = executeProjectBatch(
    createProjectService(original),
    legacy.commands.map((c, i) => ({ ...c, commandId: 'legacy_' + i, expectedRevision: 0 })),
  );
  if (!state.ok) throw Error(state.error.message);
  const p = state.state.project,
    imported = readSingleTestimony(p, p.chapters.at(-1)!);
  expect(imported.rounds[0]!.lines[1]!).toMatchObject({ press: '我没有看表。', solutions: ['clue1'] });
  expect(imported.clues[0]).toMatchObject({ name: '挂钟维修单', place: '' });
  expect(imported.exit).toBe(original.manifest.entrySceneId);
});
it('round trips a full case, edits and reorders it under stable IDs, and protects hand-authored scenes', () => {
  const r = caseExample();
  let state = createProjectService(original);
  function apply() {
    const batch = caseCommands(state.project, 'caseone', r, true);
    const result = executeProjectBatch(
      state,
      batch.commands.map((v, i) => ({
        ...v,
        commandId: 'cmd_' + state.revision + '_' + i,
        expectedRevision: state.revision,
      })),
    );
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    return batch.entry;
  }
  const entry = apply(),
    initial = state;
  const restored = loadProject(saveProject(initial.project));
  if (restored.mode !== 'editable') throw Error();
  expect(readCase(restored.chapters.at(-1)!.preservedFields![recipeField])).toEqual(r);
  const compiled = compileProject(restored);
  expect(compiled.diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
  r.rounds.reverse();
  r.places[0]!.description = '新的现场描述';
  expect(apply()).toBe(entry);
  expect(undoProject(state).project).toEqual(initial.project);
  const id = 'scene_play_caseone_place_desk';
  const custom = {
    ...state.project,
    scripts: { ...state.project.scripts, [id]: { ...state.project.scripts[id]!, statements: [] } },
  };
  r.places[0]!.description = '再次修改';
  expect(() => caseCommands(custom, 'caseone', r, true)).toThrow(/单独修改/);
});
it('supports portable recipes, upgraded clues, multiple answers and reachable unlocks', () => {
  const r = caseExample(true);
  r.exit = original.manifest.entrySceneId;
  r.places[0]!.image = 'asset_foreign';
  r.result = 'var_external';
  const imported = importCase(JSON.stringify(portableCase(r, original)));
  expect(imported.bindings).toHaveLength(3);
  expect(imported.recipe.exit || imported.recipe.result || imported.recipe.places[0]!.image).toBe('');
  expect(caseProblem(imported.recipe)).toBe('');
  const round = r.rounds[1]!,
    line = round.lines[0]!;
  expect(caseVerdict(r, round, line, 'record').pass).toBe(false);
  expect(caseVerdict(r, round, line, 'record', true).pass).toBe(true);
  expect(caseVerdict(r, round, line, 'ticket').pass).toBe(true);
  r.rounds[0]!.lines[0]!.after = 'two';
  expect(caseProblem(r)).toMatch(/循环/);
  expect(() => importCase('{"version":99}')).toThrow(/版本/);
});
it('keeps separate image positions for finding and verifying one clue when a recipe travels to another work', () => {
  const recipe = caseExample();
  recipe.look.investigationLayout = 'scan';
  const clue = recipe.clues[0]!;
  clue.findPoint = { x: 0, y: 100, area: { width: 25.5, height: 13 } };
  clue.updatePoint = { x: 71.5, y: 56, area: { width: 8, height: 50 } };
  recipe.places[0]!.image = 'asset_departure';
  const portable = portableCase(recipe, original);
  const imported = importCase(JSON.stringify(portable)).recipe;
  expect(imported.clues[0]).toMatchObject({ findPoint: clue.findPoint, updatePoint: clue.updatePoint });
  expect(imported.places[0]!.image).toBe('');
  expect(imported.look.investigationLayout).toBe('scan');
  expect(readCase({ ...recipe, look: { ...recipe.look, investigationLayout: 'stage' } }).look.investigationLayout).toBe('stage');
  expect(readCase(caseExample()).look.investigationLayout).toBeUndefined();
  expect(() => readCase({ ...recipe, look: { ...recipe.look, investigationLayout: 'invalid' } })).toThrow(/调查入口/);
  expect(readCase(caseExample()).clues[0]!.findPoint).toBeUndefined();
  expect(() => readCase({ ...recipe, clues: [{ ...clue, updatePoint: { x: 101, y: 0 } }] })).toThrow(/坐标/);
  expect(() => readCase({ ...recipe, clues: [{ ...clue, updatePoint: { x: 50, y: 50, area: { width: 20, height: 3 } } }] })).toThrow(/命中范围/);
  expect(readCase({ ...recipe, clues: [{ ...clue, updatePoint: { x: 50, y: 50 } }, ...recipe.clues.slice(1)] }).clues[0]!.updatePoint).toEqual({ x: 50, y: 50 });
});

it('preserves opt-in investigation dialogs and per-location labels when moving a recipe', () => {
  const recipe = caseExample();
  recipe.look.investigationLayout = 'dialog';
  recipe.places[0]!.investigationButton = ' 查看营业厅 ';
  recipe.places[1]!.investigationButton = '  ';
  const imported = importCase(JSON.stringify(portableCase(recipe, original))).recipe;
  expect(imported.look.investigationLayout).toBe('dialog');
  expect(imported.places.map(place => place.investigationButton)).toEqual(['查看营业厅', undefined]);
  recipe.places[0]!.investigationButton = '巡'.repeat(49);
  expect(caseProblem(recipe)).toMatch(/调查按钮文字/);
  expect(() => readCase(recipe)).toThrow(/调查按钮文字/);
});

it('moves investigation views across projects with their hotspot assignments and separate image bindings', () => {
  const recipe = caseExample();
  const office = recipe.places[1]!;
  office.investigationViews = [{ id: 'register', label: '登记簿近景', image: 'asset_register' }];
  recipe.clues[1]!.findPoint = { x: 42, y: 66, viewId: 'register', area: { width: 18, height: 14 } };
  recipe.clues[0]!.updatePoint = { x: 28, y: 64 };
  const portable = portableCase(recipe, original);
  const imported = importCase(JSON.stringify(portable));
  expect(readCase(recipe).places[1]!.investigationViews).toEqual(office.investigationViews);
  expect(imported.recipe.places[1]!.investigationViews).toEqual([{ id: 'register', label: '登记簿近景', image: '' }]);
  expect(imported.bindings).toContainEqual({ slot: 'view/store/register', name: 'asset_register' });
  expect(imported.recipe.clues[1]!.findPoint).toEqual(recipe.clues[1]!.findPoint);
  expect(imported.recipe.clues[0]!.updatePoint).toEqual({ x: 28, y: 64 });
  recipe.clues[1]!.findPoint!.viewId = 'gone';
  expect(() => readCase(recipe)).toThrow(/视角已移除或不在该地点/);
});

it('preserves each view’s panorama framing without changing investigation coordinates', () => {
  const recipe = caseExample();
  const office = recipe.places[1]!;
  office.investigationPanorama = { widthPercent: 180, startPercent: 30 };
  office.investigationViews = [{ id: 'register', label: '登记簿近景', image: '',
    panorama: { widthPercent: 140, startPercent: 70 } }];
  recipe.clues[1]!.findPoint = { x: 92, y: 30, viewId: 'register' };
  const imported = importCase(JSON.stringify(portableCase(recipe, original))).recipe;
  expect(imported.places[1]!.investigationPanorama).toEqual(office.investigationPanorama);
  expect(imported.places[1]!.investigationViews).toEqual(office.investigationViews);
  expect(imported.clues[1]!.findPoint).toEqual(recipe.clues[1]!.findPoint);
  expect(readCase(caseExample()).places[1]!.investigationPanorama).toBeUndefined();
  office.investigationViews[0]!.panorama!.startPercent = 101;
  expect(() => readCase(recipe)).toThrow(/起始视野无效/);
});

it('round trips independent menu appearances without changing generated choices', () => {
  const recipe = caseExample();
  recipe.look.locationMenu = { label: '换地方' };
  const before = caseCommands(original, 'mail', recipe, true).commands.filter(row => row.kind === 'statement.insert');
  recipe.look.locationPanels = {
    move: { layout: 'cards', title: '地图', closeLabel: '留在这里', showLocation: true },
    talk: { layout: 'list', title: '交谈记录', closeLabel: '', showLocation: false },
  };
  expect(importCase(JSON.stringify(portableCase(recipe, original))).recipe.look.locationPanels).toEqual(recipe.look.locationPanels);
  expect(caseCommands(original, 'mail', recipe, true).commands.filter(row => row.kind === 'statement.insert')).toEqual(before);
  expect(readCase(caseExample()).look.locationPanels).toBeUndefined();
  recipe.look.locationPanels.move!.title = '地'.repeat(49);
  expect(caseProblem(recipe)).toMatch(/现场菜单/);
  expect(() => readCase(recipe)).toThrow(/现场菜单/);
});

it('preserves destination and topic card settings without changing routes or responses', () => {
  const recipe = caseExample();
  const [desk, store] = recipe.places;
  recipe.look.locationMenu = { label: '换地方' };
  desk!.conversation = { label: '聊聊', topics: [{ id: 'shift', label: '交班', speakerId: '', reply: '我马上回来。' }] };
  const previous = caseCommands(original, 'mail', recipe, true).commands.filter(row => row.kind === 'statement.insert');
  store!.moveItem = { subtitle: '核对登记簿', accent: '#dfb674', fullWidth: true };
  desk!.conversation.topics[0]!.menuItem = { subtitle: '问一下值班时间', accent: '', fullWidth: false };
  const imported = importCase(JSON.stringify(portableCase(recipe, original))).recipe;
  expect(imported.places[1]!.moveItem).toEqual(store!.moveItem);
  expect(imported.places[0]!.conversation!.topics[0]!.menuItem).toEqual(desk!.conversation.topics[0]!.menuItem);
  expect(caseCommands(original, 'mail', recipe, true).commands.filter(row => row.kind === 'statement.insert')).toEqual(previous);
  store!.moveItem.accent = 'black';
  expect(() => readCase(recipe)).toThrow(/目的地卡片/);
  store!.moveItem.accent = '';
  desk!.conversation.topics[0]!.menuItem!.subtitle = '说'.repeat(121);
  expect(caseProblem(recipe)).toMatch(/话题卡片/);
  expect(() => readCase(recipe)).toThrow(/话题卡片/);
});

it('adds and removes direct moves while keeping a hand-edited location and sharing its destination rules', () => {
  const recipe = caseExample();
  recipe.places[1]!.access = { match: 'all', requires: [{ clue: 'record', state: 'found' }], locked: 'explain', hint: '先找到维修记录。' };
  const key = 'casemove';
  const id = 'scene_play_' + key + '_place_desk';
  let state = createProjectService(original);
  function apply() {
    const { commands } = caseCommands(state.project, key, recipe, true);
    const result = executeProjectBatch(state, commands.map((command, i) => ({
      ...command, commandId: 'moves_' + state.revision + '_' + i, expectedRevision: state.revision,
    })));
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  apply();
  const room = state.project.scripts[id]!;
  const originalMenu = room.statements.at(-1)!;
  const editedMenu = { ...originalMenu, prompt: '作者写的营业厅描述。' };
  state = createProjectService({
    ...state.project,
    scripts: { ...state.project.scripts, [id]: { ...room, statements: [...room.statements.slice(0, -1), editedMenu] } },
  });
  recipe.look.locationMenu = { label: '换个地方' };
  expect(importCase(JSON.stringify(portableCase(recipe, original))).recipe.look.locationMenu).toEqual(recipe.look.locationMenu);
  apply();
  const after = state.project.scripts[id]!.statements.at(-1)!;
  expect(after.prompt).toBe(editedMenu.prompt);
  expect(after.options).toEqual([
    ...(originalMenu.options as unknown[]),
    { id: 'option_casemove_place_desk_menu_move_store', label: '值班室', targetSceneId: 'scene_play_casemove_place_store',
      enabledWhen: 'var_play_casemove_owned_record >= 1', disabledReason: '先找到维修记录。' },
  ]);
  expect(compileProject(state.project).ok).toBe(true);
  delete recipe.look.locationMenu;
  apply();
  expect(state.project.scripts[id]!.statements.at(-1)).toEqual(editedMenu);
});

it('round trips a locked conversation topic and removes its generated scene without overwriting the location', () => {
  const recipe = caseExample();
  const key = 'casetalk';
  const entryId = 'scene_play_' + key + '_entry';
  const roomId = 'scene_play_' + key + '_place_desk';
  const replyId = 'scene_play_' + key + '_topic_shift';
  let state = createProjectService(original);
  function apply() {
    const { commands } = caseCommands(state.project, key, recipe, true);
    const result = executeProjectBatch(state, commands.map((command, i) => ({
      ...command, commandId: 'talk_' + state.revision + '_' + i, expectedRevision: state.revision,
    })));
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  apply();
  const room = state.project.scripts[roomId]!;
  const entry = state.project.scripts[entryId]!;
  const customEntry = entry.statements.map(statement =>
    statement.variable === 'var_play_casetalk_chances' ? { ...statement, expression: '3' } : statement);
  const custom = { ...room.statements.at(-1)!, prompt: '原作者的地点描述。' };
  state = createProjectService({
    ...state.project,
    scripts: { ...state.project.scripts, [roomId]: { ...room, statements: [...room.statements.slice(0, -1), custom] },
      [entryId]: { ...entry, statements: customEntry } },
  });
  recipe.places[0]!.conversation = { label: '向值班员打听', topics: [{
    id: 'shift', label: '交班时间', speakerId: '', reply: '末班车到站再交班。',
    access: { match: 'all', requires: [{ clue: 'record', state: 'found' }], locked: 'explain', hint: '先查看挂钟。' },
  }] };
  apply();
  expect(importCase(JSON.stringify(portableCase(recipe, original))).recipe.places[0]!.conversation)
    .toEqual(recipe.places[0]!.conversation);
  expect(state.project.scripts[roomId]!.statements.at(-1)!.options).toContainEqual({
    id: 'option_casetalk_place_desk_menu_talk_shift', label: '交班时间', targetSceneId: replyId,
    enabledWhen: 'var_play_casetalk_owned_record >= 1', disabledReason: '先查看挂钟。',
  });
  expect(state.project.scripts[replyId]!.statements).toMatchObject([
    { kind: 'narration', text: '末班车到站再交班。' },
    { kind: 'set', variable: 'var_play_casetalk_talked_shift', expression: '1' },
    { kind: 'jump', targetLabel: roomId },
  ]);
  expect(compileProject(state.project).ok).toBe(true);
  delete recipe.places[0]!.conversation;
  apply();
  expect(state.project.scripts[replyId]).toBeUndefined();
  expect(state.project.scripts[roomId]!.statements.at(-1)).toEqual(custom);
  expect(state.project.scripts[entryId]!.statements).toEqual(customEntry);
});

it('gives a location an optional submission origin and protects existing command bindings', () => {
  const recipe = caseExample();
  const key = 'casepresent';
  const origin = caseLocationPresentationOrigin('scene_play_' + key + '_place_desk')!;
  recipe.places[0]!.presentation = true;
  expect(importCase(JSON.stringify(portableCase(recipe, original))).recipe.places[0]!.presentation).toBe(true);
  const built = executeProjectBatch(createProjectService(original), caseCommands(original, key, recipe, true).commands.map((row, i) => ({
    ...row, commandId: 'presentation_' + i, expectedRevision: 0,
  })));
  if (!built.ok) throw Error(built.error.message);
  const project = built.state.project;
  const menu = project.scripts[origin.sceneId]!.statements.find(row => row.id === origin.stepId);
  expect(menu?.options).toContainEqual({ id: origin.optionId, label: '出示证物', targetSceneId: origin.sceneId });
  const bound = {
    ...project,
    variables: { ...project.variables, preservedFields: { ...project.variables.preservedFields, sharedInventory: {
      version: 1, menu: false, items: [], sources: [],
      commands: [{ id: 'command_present', label: '出示证物', mode: 'browse', trigger: 'option', origins: [origin], routes: [] }],
    } } },
  };
  delete recipe.places[0]!.presentation;
  expect(() => caseCommands(bound, key, recipe, true)).toThrow(/先在道具命令中解除绑定/);
  expect(caseCommands(project, key, recipe, true).commands).toContainEqual(expect.objectContaining({
    kind: 'statement.update', sceneId: origin.sceneId, statementId: origin.stepId,
  }));
});

it('flips to the nearest available statement in the same round and retains author labels', () => {
  const recipe = caseExample();
  const round = recipe.rounds[0]!;
  round.lines.push({ ...round.lines[1]!, id: 'extra', after: '', revised: '', text: '我听到站钟。' });
  recipe.look.testimonyNavigation = { previous: '上一条记录', next: '下一条记录' };
  const key = 'caseflips';
  const batch = caseCommands(original, key, recipe, true);
  const built = executeProjectBatch(createProjectService(original), batch.commands.map((row, i) => ({
    ...row, commandId: 'flips_' + i, expectedRevision: 0,
  })));
  if (!built.ok) throw Error(built.error.message);
  expect(readCase(built.state.project.chapters.at(-1)!.preservedFields![recipeField]).look.testimonyNavigation)
    .toEqual(recipe.look.testimonyNavigation);
  const compiled = compileProject(built.state.project);
  if (!compiled.ok) throw Error(JSON.stringify(compiled.diagnostics));
  const story = compiled.artifacts.story;
  function choices(scene: string, pressed: number) {
    const program = { ...story, entrySceneId: 'scene_play_' + key + '_line_' + scene };
    const initial = createRuntimeState(program, {
      buildId: 'case_flips', executionId: 'navigation',
      initialVariables: { ['var_play_' + key + '_pressed_' + round.lines[0]!.id]: pressed },
    });
    if (!initial.ok) throw Error(JSON.stringify(initial.diagnostics));
    let state = initial.state;
    for (let step = 0; step < 12 && !state.pendingChoice; step++) {
      const next = runRuntime(program, state);
      expect(next.diagnostics).toEqual([]);
      state = next.state;
    }
    return state.pendingChoice!.options.filter(row => row.optionId.includes('_menu_nav_'));
  }
  const first = round.lines[0]!.id, gated = round.lines[1]!.id;
  expect(choices(first, 0)).toMatchObject([{ label: '下一条记录', targetSceneId: 'scene_play_caseflips_line_extra' }]);
  expect(choices(first, 1)).toMatchObject([{ label: '下一条记录', targetSceneId: 'scene_play_caseflips_line_' + gated }]);
  expect(choices('extra', 1)).toMatchObject([{ label: '上一条记录', targetSceneId: 'scene_play_caseflips_line_' + gated }]);
});
