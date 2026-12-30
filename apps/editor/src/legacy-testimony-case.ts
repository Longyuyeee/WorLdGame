import type { CanonicalProject, ChapterDocument, JsonObject } from '@world-studio/project-domain';
import { caseExample, newClue, newLine, caseProblem, type CaseRecipe } from './interactive-case';

// Import the authored material as a new recipe. Extra scenes and bespoke direction
// steps remain in the original chapter, which can still be played and edited.
export function readSingleTestimony(project: CanonicalProject, chapter: ChapterDocument): CaseRecipe {
  const key = chapter.id.match(/^chapter_case_([a-z0-9]+)$/)?.[1];
  if (!key) throw Error('请选择由单轮盘问模板生成的章节。');
  const prefix = 'scene_case_' + key + '_';
  const scene = (suffix: string) => project.scripts[prefix + suffix]?.statements ?? [];
  const text = (s: readonly JsonObject[], kind: string, field: string) =>
    String(s.find((x) => x.kind === kind)?.[field] ?? '');
  const numbered = (name: string) =>
    chapter.scenePaths
      .map((path) => path.match(new RegExp('^scenes/' + prefix + name + '_(\\d+)\\.json$'))?.[1])
      .filter((v): v is string => !!v)
      .sort((a, b) => Number(a) - Number(b));
  const recipe = caseExample();
  recipe.title = chapter.title;
  recipe.places = [
    { id: 'archive', name: '资料室', description: '本轮资料已收录，可返回并打开证物册查阅。', image: '' },
  ];
  const round = recipe.rounds[0]!;
  round.name = chapter.title;
  round.goal = '选择要核对的证词。';
  round.success = text(scene('success'), 'narration', 'text');
  recipe.rounds = [round];
  const index = numbered('line');
  round.lines = index.map((n) => ({
    ...newLine('line' + n),
    text: text(scene('line_' + n), 'choice', 'prompt'),
    press: text(scene('press_' + n), 'narration', 'text'),
  }));
  const menu = scene('dossier').find((s) => s.kind === 'choice')?.options;
  recipe.clues = numbered('item').map((n) => {
    const item = 'clue' + n,
      shown = text(scene('item_' + n), 'choice', 'prompt');
    const option = Array.isArray(menu)
      ? (menu as readonly JsonObject[]).find((x) => x.targetSceneId === prefix + 'item_' + n)
      : undefined;
    const split = shown.indexOf('｜');
    for (const step of scene('present_' + n)) {
      if (step.kind !== 'condition' || step.targetLabel !== prefix + 'success') continue;
      const match = String(step.expression)
        .trim()
        .match(new RegExp('^var_case_' + key + '_line\\s*==\\s*(\\d+)$'));
      const line = round.lines.find((l) => l.id === 'line' + match?.[1]);
      if (!line) throw Error('旧章节有自定义的出示条件，请从空白玩法录入相应判定。');
      line.solutions.push(item);
    }
    return {
      ...newClue(item),
      name: String(option?.label ?? (split < 0 ? '' : shown.slice(0, split))),
      detail: split < 0 ? shown : shown.slice(split + 1),
    };
  });
  recipe.wrong = text(scene('wrong'), 'choice', 'prompt') || text(scene('wrong'), 'narration', 'text');
  const chance = scene('opening').find((s) => s.kind === 'set' && s.variable === 'var_case_' + key + '_chances');
  recipe.chances = Number(chance?.expression ?? 0);
  recipe.exit = text(scene('success'), 'jump', 'targetLabel');
  recipe.labels.ending = text(scene('success'), 'end', 'endingName') || chapter.title + ' · 结案';
  recipe.look.custom = false;
  const issue = caseProblem(recipe);
  if (issue) throw Error('读取单轮盘问时遇到问题。' + issue);
  return recipe;
}
