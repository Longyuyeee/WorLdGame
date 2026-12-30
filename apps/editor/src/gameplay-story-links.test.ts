import { expect, it } from 'vitest';
import { compileProject } from '@world-studio/project-compiler';
import {
  createProjectService,
  createProjectTemplate,
  executeProjectBatch,
  loadProject,
  saveProject,
  undoProject,
} from '@world-studio/project-domain';
import { caseExample, portableCase, readCase } from './interactive-case';
import { caseCommands, type CaseCommand } from './interactive-case-update';
import {
  chapterRecipe,
  hookScene,
  savedStoryLinks,
  storyLinkCommands,
  type LinkChange,
  type StoryLinkSettings,
} from './gameplay-story-links';

function setup() {
  const original = createProjectTemplate('末班交接', '88888888-7777-4000-8000-111111111111');
  const sceneId = original.manifest.entrySceneId,
    chapterId = 'chapter_play_mail';
  let state = createProjectService(original);
  function apply(commands: readonly CaseCommand[]) {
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
  }
  const recipe = caseExample(),
    branch = {
      id: 'step_shift',
      kind: 'choice',
      prompt: '现在出发吗？',
      options: [
        { id: 'option_go', label: '核对记录', targetSceneId: 'scene_station', visibleWhen: 'true' },
        { id: 'option_stay', label: '直接离开', targetSceneId: 'scene_station' },
      ],
    };
  apply([
    { kind: 'scene.create', chapterId: original.chapters[0]!.id, sceneId: 'scene_station', title: '车站' },
    {
      kind: 'statement.insert',
      sceneId: 'scene_station',
      statement: { id: 'step_arrive', kind: 'end', endingName: '赶上末班车' },
    },
    { kind: 'statement.insert', sceneId, index: 0, statement: branch },
    ...caseCommands(state.project, 'mail', recipe, false).commands,
  ]);
  const settings: StoryLinkSettings = {
    sceneId,
    stepId: branch.id,
    optionId: 'option_go',
    miss: 'scene',
    failureSceneId: 'scene_station',
    backdrop: 'clear',
  };
  return {
    state: () => state,
    apply,
    sceneId,
    chapterId,
    settings,
    branch,
    recipe,
    link: (c: LinkChange) => apply(storyLinkCommands(state.project, chapterId, c)),
  };
}

it('attaches to one option, round-trips the rules, restores the original target and undoes removal in one step', () => {
  const f = setup();
  f.link({ kind: 'add', id: 'car', settings: f.settings });
  const project = f.state().project,
    steps = project.scripts[hookScene('car')]!.statements;
  const options = project.scripts[f.sceneId]!.statements[0]!.options;
  expect(options).toEqual([{ ...f.branch.options[0], targetSceneId: hookScene('car') }, f.branch.options[1]]);
  expect(steps.map((s) => s.kind)).toEqual(['call', 'direction', 'condition', 'jump']);
  expect(steps.at(-1)?.targetLabel).toBe('scene_station');
  expect(project.manifest.entrySceneId).toBe(f.sceneId);
  const reload = loadProject(saveProject(project));
  if (reload.mode !== 'editable') throw Error('saved project could not reopen');
  const source = chapterRecipe(reload.chapters.find((c) => c.id === f.chapterId)!)!;
  expect(savedStoryLinks(source)[0]).toMatchObject({ ...f.settings, originalTarget: 'scene_station' });
  expect(portableCase(readCase(source), reload).recipe).not.toHaveProperty('storyLinks');
  expect(compileProject(reload).diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  expect(() => f.link({ kind: 'add', id: 'again', settings: f.settings })).toThrow(/已使用/);
  f.link({ kind: 'edit', id: 'car', settings: { ...f.settings, miss: 'retry', backdrop: '' } });
  const beforeRemoval = f.state().project;
  expect(beforeRemoval.scripts[hookScene('car')]!.statements.map((s) => s.kind)).toEqual(['call', 'jump']);
  f.link({ kind: 'remove', id: 'car' });
  expect(f.state().project.scripts[f.sceneId]!.statements[0]).toEqual(f.branch);
  expect(f.state().project.scripts[hookScene('car')]).toBeUndefined();
  expect(undoProject(f.state()).project).toEqual(beforeRemoval);
});

it('keeps authored directions on first attachment and independent return rules when the recipe changes', () => {
  const f = setup(),
    sceneId = 'scene_play_mail_pass_' + f.recipe.rounds.at(-1)!.id;
  const direction = { id: 'step_handwritten', kind: 'direction', command: 'background', summary: 'action=clear' };
  f.apply([{ kind: 'statement.insert', sceneId, index: 1, statement: direction }]);
  const inline = { ...f.settings, optionId: '', miss: 'continue' as const, backdrop: '' };
  f.link({ kind: 'add', id: 'line', settings: inline });
  f.link({ kind: 'add', id: 'car', settings: f.settings });
  expect(f.state().project.scripts[sceneId]!.statements[1]).toEqual(direction);
  expect(
    f
      .state()
      .project.scripts[f.sceneId]!.statements.slice(0, 2)
      .map((s) => s.id),
  ).toEqual(['stmt_storylink_line_call', 'step_shift']);
  f.recipe.places[0]!.description = '柜台灯还亮着。';
  f.apply(caseCommands(f.state().project, 'mail', f.recipe, false).commands);
  expect(savedStoryLinks(chapterRecipe(f.state().project.chapters.at(-1)!)!)).toHaveLength(2);
  f.apply([
    {
      kind: 'statement.update',
      sceneId: hookScene('car'),
      statementId: 'stmt_storylink_car_call',
      patch: { targetLabel: 'scene_station' },
    },
  ]);
  expect(() => f.link({ kind: 'remove', id: 'car' })).toThrow(/写作区修改/);
  f.link({ kind: 'remove', id: 'line' });
  expect(f.state().project.scripts[f.sceneId]!.statements[0]!.id).toBe('step_shift');
  expect(f.state().project.scripts[hookScene('car')]!.statements[0]!.targetLabel).toBe('scene_station');
});
