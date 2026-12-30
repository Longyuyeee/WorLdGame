import { expect, it } from 'vitest';
import { compileProject } from '@world-studio/project-compiler';
import {
  createProjectService,
  createProjectTemplate,
  executeProjectBatch,
  undoProject,
  type JsonObject,
} from '@world-studio/project-domain';
import { caseExample, importCase, newPlace, portableCase, readCase } from './interactive-case';
import { caseGraph } from './interactive-case-graph';
import { caseCommands, type CaseCommand } from './interactive-case-update';
import { investigationProblem, ruleHint, ruleSatisfied, type InvestigationRule } from './investigation-access';

const project = createProjectTemplate('分步调查', '88888888-7777-4000-8000-111111111111');
const requireFound = (...ids: string[]): InvestigationRule => ({
  match: 'all',
  requires: ids.map((clue) => ({ clue, state: 'found' })),
  locked: 'explain',
  hint: '',
});

it('allows an alternate reachable clue to open a cycle and catches impossible verification', () => {
  const r = caseExample();
  const gate = requireFound('ticket', 'record');
  r.places[1]!.access = gate;
  expect(investigationProblem(r)).toMatch(/进入「值班室」从开场无法解锁.*进出登记/);
  gate.match = 'any';
  expect(investigationProblem(r)).toBe('');
  gate.requires[1]!.state = 'verified';
  expect(investigationProblem(r)).toMatch(/核实「维修记录」/);
  r.clues[0]!.updatePlace = 'desk';
  expect(investigationProblem(r)).toBe('');
  expect(ruleSatisfied(gate, new Map([['record', 1]]))).toBe(false);
  expect(ruleSatisfied(gate, new Map([['record', 2]]))).toBe(true);
  expect(ruleHint(r, gate)).toBe('需要取得「进出登记」，或核实「维修记录」');
  r.clues[1]!.place = '';
  r.clues[0]!.updatePlace = 'store';
  expect(investigationProblem(r)).toBe('');
});

it('round trips portable rules, rejects dangling references, and retains native action IDs and visibility', () => {
  const r = caseExample();
  expect(portableCase(r, project).version).toBe(1);
  const getOptions = () =>
    caseGraph(r, 'mail').scenes.get('scene_play_mail_place_store')!.steps.at(-1)!.options as JsonObject[];
  const ids = getOptions().map((o) => o.id);
  r.clues[0]!.updateAccess = { ...requireFound('ticket', 'record'), match: 'any', locked: 'hide' };
  r.places[1]!.access = { ...requireFound('record'), hint: '先查看挂钟。' };
  const portable = portableCase(r, project);
  expect(portable.version).toBe(2);
  expect(importCase(JSON.stringify(portable)).recipe).toEqual(r);
  expect(getOptions().map((o) => o.id)).toEqual(ids);
  expect(getOptions().find((o) => o.id === 'option_mail_place_store_menu_update_record')?.visibleWhen).toBe(
    'var_play_mail_owned_record >= 1 && (var_play_mail_owned_ticket >= 1 || var_play_mail_owned_record >= 1)',
  );
  r.places[1]!.access = requireFound('removed');
  expect(() => readCase(r)).toThrow(/已移除/);
  expect(() => readCase({ ...r, places: [{ ...r.places[0], access: { requires: [] } }] })).toThrow(/格式/);
});

it('keeps direct routes independent of overview entrances and validates required clues along the routes', () => {
  const recipe = caseExample();
  const [desk, store] = recipe.places;
  const archive = {
    ...newPlace('archive'), name: '封存室', description: '铁柜门半开着。',
    connections: { inOverview: false, direct: ['store'] },
  };
  recipe.places.push(archive);
  recipe.look.locationMenu = { label: '换个地方' };
  desk!.connections = { inOverview: true, direct: ['store'] };
  store!.connections = { inOverview: false, direct: ['desk', 'archive'] };
  store!.access = requireFound('record');
  recipe.clues[1]!.place = archive.id;

  expect(investigationProblem(recipe)).toBe('');
  expect(importCase(JSON.stringify(portableCase(recipe, project))).recipe).toEqual(recipe);
  const scenes = caseGraph(recipe, 'mail').scenes;
  const option = (menu: string, action: string) => {
    const options = scenes.get('scene_play_mail_' + menu)!.steps.at(-1)!.options as JsonObject[];
    return options.find(row => row.id === `option_mail_${menu}_menu_${action}`);
  };
  expect(option('map', 'place_archive')?.visibleWhen).toBe('false');
  expect(option('place_desk', 'move_archive')?.visibleWhen).toBe('false');
  expect(option('place_desk', 'move_store')?.enabledWhen).toBe('var_play_mail_owned_record >= 1');
  expect(option('place_store', 'move_archive')?.visibleWhen).toBeUndefined();
  expect(option('place_archive', 'move_desk')?.visibleWhen).toBe('false');

  store!.connections.direct = ['desk'];
  expect(investigationProblem(recipe)).toMatch(/移动路线无法取得必需线索.*进出登记/);
  delete recipe.look.locationMenu;
  expect(investigationProblem(recipe)).toBe('');
  store!.connections.direct = ['removed'];
  expect(() => readCase(recipe)).toThrow(/移动路线.*已移除/);
});

it('checks each direction with its own rule and keeps the overview on the destination default', () => {
  const recipe = caseExample();
  const [desk, store] = recipe.places;
  recipe.look.locationMenu = { label: '换个地方' };
  store!.access = { ...requireFound('ticket'), hint: '柜台入口需要登记。' };
  desk!.routeRules = [{ destination: 'store', rule: { ...requireFound('record'), locked: 'hide' } }];
  expect(investigationProblem(recipe)).toBe('');
  expect(importCase(JSON.stringify(portableCase(recipe, project))).recipe).toEqual(recipe);
  const scenes = caseGraph(recipe, 'mail').scenes;
  const options = (scene: string) => scenes.get('scene_play_mail_' + scene)!.steps.at(-1)!.options as JsonObject[];
  expect(options('map').find(row => row.id === 'option_mail_map_menu_place_store')).toMatchObject({
    enabledWhen: 'var_play_mail_owned_ticket >= 1', disabledReason: '柜台入口需要登记。',
  });
  const route = options('place_desk').find(row => row.id === 'option_mail_place_desk_menu_move_store');
  expect(route?.visibleWhen).toBe('var_play_mail_owned_record >= 1');
  expect(route?.enabledWhen).toBeUndefined();
  expect(options('place_store').find(row => row.id === 'option_mail_place_store_menu_move_desk')?.enabledWhen).toBeUndefined();

  desk!.routeRules[0]!.rule = requireFound('ticket');
  expect(investigationProblem(recipe)).toMatch(/从开场无法解锁.*进出登记/);
  desk!.routeRules[0]!.destination = 'missing';
  expect(() => readCase(recipe)).toThrow(/路线条件必须对应/);
});

it('updates a rule in a hand-edited investigation menu, preserves its prose and independent conditions, and undoes atomically', () => {
  const r = caseExample(),
    sceneId = 'scene_play_mail_map',
    statementId = 'step_mail_map_menu';
  let state = createProjectService(project);
  const apply = (commands: CaseCommand[]) => {
    const result = executeProjectBatch(
      state,
      commands.map((c, i) => ({
        ...c,
        commandId: 'cmd_' + state.revision + '_' + i,
        expectedRevision: state.revision,
      })),
    );
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  };
  const options = () =>
    state.project.scripts[sceneId]!.statements.find((s) => s.id === statementId)!.options as JsonObject[];
  const room = () => options().find((o) => o.id === 'option_mail_map_menu_place_store')!;
  apply(caseCommands(state.project, 'mail', r, true).commands);
  const label = '进入旧值班室',
    visibleWhen = 'var_play_mail_owned_record >= 0';
  apply([
    {
      kind: 'statement.insert',
      sceneId,
      index: 0,
      statement: {
        id: 'step_mail_custom',
        kind: 'narration',
        textId: 'text_mail_custom',
        text: '门缝里透出一线灯光。',
      },
    },
    {
      kind: 'statement.update',
      sceneId,
      statementId,
      patch: { options: options().map((o) => (o.id === room().id ? { ...o, label, visibleWhen } : o)) },
    },
  ]);
  const before = state.project;
  r.places[1]!.access = requireFound('record');
  apply(caseCommands(state.project, 'mail', r, true).commands);
  expect(room()).toMatchObject({
    label,
    visibleWhen,
    enabledWhen: 'var_play_mail_owned_record >= 1',
    disabledReason: '需要取得「维修记录」',
  });
  expect(state.project.scripts[sceneId]!.statements[0]!.id).toBe('step_mail_custom');
  expect(compileProject(state.project).diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  expect(undoProject(state).project).toEqual(before);
  apply([
    {
      kind: 'statement.update',
      sceneId,
      statementId,
      patch: { options: options().map((o) => (o.id === room().id ? { ...o, disabledReason: '另一条提示' } : o)) },
    },
  ]);
  r.places[1]!.access.hint = '新的提示';
  expect(() => caseCommands(state.project, 'mail', r, true)).toThrow(/单独修改/);
});
