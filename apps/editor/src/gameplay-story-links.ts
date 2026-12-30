import type { CanonicalProject, ChapterDocument, JsonObject } from '@world-studio/project-domain';
import { caseImageId, caseImages, readCase, recipeField } from './interactive-case';
import { caseCommands, type CaseCommand } from './interactive-case-update';

export type MissRoute = 'retry' | 'continue' | 'scene';
export interface StoryLinkSettings {
  /** Empty optionId inserts a call immediately before the named step. */
  sceneId: string;
  stepId: string;
  optionId: string;
  miss: MissRoute;
  failureSceneId: string;
  backdrop: string;
}
export interface StoryLink extends StoryLinkSettings {
  id: string;
  originalTarget: string;
}
export type LinkChange =
  | { kind: 'add'; settings: StoryLinkSettings; id: string }
  | { kind: 'edit'; id: string; settings: StoryLinkSettings }
  | { kind: 'remove'; id: string };
const object = (v: unknown): v is JsonObject => !!v && typeof v === 'object' && !Array.isArray(v);
const plainId = /^[a-z0-9]+$/;
export function chapterRecipe(chapter: ChapterDocument) {
  const source = chapter.preservedFields?.[recipeField];
  return object(source) ? source : null;
}
export function savedStoryLinks(source: JsonObject): StoryLink[] {
  if (source.storyCallVersion !== undefined && source.storyCallVersion !== 1)
    throw Error('此工程使用了较新的剧情接入规则，请使用相应版本编辑。');
  if (source.storyLinks === undefined) return [];
  const links = source.storyLinks;
  if (
    !Array.isArray(links) ||
    !links.every(
      (v) =>
        object(v) &&
        ['id', 'sceneId', 'stepId', 'optionId', 'failureSceneId', 'backdrop', 'originalTarget'].every(
          (k) => typeof v[k] === 'string',
        ) &&
        plainId.test(String(v.id)) &&
        ['retry', 'continue', 'scene'].includes(String(v.miss)),
    )
  )
    throw Error('接入记录无法读取，请检查工程版本。');
  return links as unknown as StoryLink[];
}
export function storyScenes(p: CanonicalProject) {
  const paths = new Set(p.chapters.filter((c) => !chapterRecipe(c)).flatMap((c) => c.scenePaths));
  return p.scenes.filter((s) => paths.has('scenes/' + s.id + '.json'));
}
export const hookScene = (id: string) => 'scene_storylink_' + id;
const stepPrefix = (id: string) => 'stmt_storylink_' + id + '_';
export function availableSteps(p: CanonicalProject, sceneId: string, branch: boolean) {
  return (p.scripts[sceneId]?.statements ?? []).filter(
    (s) => !String(s.id).startsWith('stmt_storylink_') && (branch ? s.kind === 'choice' : s.kind !== 'label'),
  );
}
export function storyOptions(s: JsonObject | undefined) {
  return Array.isArray(s?.options) ? s.options.filter(object) : [];
}
const kinds: Record<string, string> = {
  end: '结局',
  jump: '跳转',
  set: '设置变量',
  return: '返回',
  call: '调用',
  wait: '等待',
  condition: '条件跳转',
  checkpoint: '检查点',
};
export function stepCaption(s: JsonObject | undefined) {
  if (!s) return '步骤已移除';
  return String(s.text || s.prompt || s.endingName || s.summary || kinds[String(s.kind)] || s.kind);
}
function sameStep(stored: JsonObject | undefined, expected: JsonObject) {
  return (
    !!stored &&
    Object.keys(expected).length === Object.keys(stored).length &&
    Object.entries(expected).every(([k, v]) => stored[k] === v)
  );
}
function linkSteps(key: string, link: StoryLink) {
  const id = stepPrefix(link.id),
    target = 'scene_play_' + key + '_visit' + (link.miss === 'retry' ? '' : '_optional');
  const steps: JsonObject[] = [{ id: id + 'call', kind: 'call', targetLabel: target }];
  if (link.backdrop)
    steps.push({
      id: id + 'bg',
      kind: 'direction',
      command: 'background',
      summary: link.backdrop === 'clear' ? 'action=clear' : 'action=set asset=' + link.backdrop,
    });
  if (link.miss === 'scene')
    steps.push({
      id: id + 'miss',
      kind: 'condition',
      expression: 'var_play_' + key + '_outcome == "未完成"',
      targetLabel: link.failureSceneId,
    });
  if (link.optionId) steps.push({ id: id + 'resume', kind: 'jump', targetLabel: link.originalTarget });
  return steps;
}
function redirect(sceneId: string, step: JsonObject, optionId: string, targetSceneId: string): CaseCommand {
  return {
    kind: 'statement.update',
    sceneId,
    statementId: String(step.id),
    patch: { options: storyOptions(step).map((o) => (o.id === optionId ? { ...o, targetSceneId } : o)) },
  };
}
function validate(p: CanonicalProject, settings: StoryLinkSettings) {
  const scenes = storyScenes(p);
  if (!scenes.some((s) => s.id === settings.sceneId)) throw Error('请选择普通剧情中的接入场景。');
  if (settings.miss === 'scene' && !scenes.some((s) => s.id === settings.failureSceneId))
    throw Error('请选择提前结束后要进入的剧情。');
  if (
    settings.backdrop &&
    settings.backdrop !== 'clear' &&
    !caseImages(p).some((a) => caseImageId(a) === settings.backdrop)
  )
    throw Error('回场图片已移除，请重新选择。');
}
export function storyLinkCommands(p: CanonicalProject, chapterId: string, change: LinkChange): CaseCommand[] {
  const chapter = p.chapters.find((c) => c.id === chapterId),
    key = chapterId.slice('chapter_play_'.length);
  const source = chapter && chapterRecipe(chapter);
  if (!source || !plainId.test(key) || !chapterId.startsWith('chapter_play_'))
    throw Error('请选择作品内已有的互动玩法。');
  if (!plainId.test(change.id)) throw Error('接入标识无效。');
  const links = savedStoryLinks(source),
    previous = links.find((x) => x.id === change.id);
  if (change.kind === 'add' ? !!previous : !previous) throw Error('接入位置已变化，请重新打开。');
  const commands: CaseCommand[] = [];
  if (source.storyCallVersion !== 1) {
    const upgrade = caseCommands(p, key, readCase(source), false, true);
    commands.push(...upgrade.commands.filter((c) => c.kind !== 'chapter.set-gameplay'));
  }
  const settings = change.kind === 'remove' ? previous! : change.settings;
  if (change.kind !== 'remove') validate(p, settings);
  if (
    previous &&
    (settings.sceneId !== previous.sceneId ||
      settings.stepId !== previous.stepId ||
      settings.optionId !== previous.optionId)
  )
    throw Error('修改接入规则时请保留原位置，更换位置可以先解除接入。');
  const script = p.scripts[settings.sceneId]?.statements ?? [];
  const anchor = script.find((s) => s.id === settings.stepId);
  const selected = storyOptions(anchor).find((o) => o.id === settings.optionId);
  const bridge = hookScene(change.id),
    owner = settings.optionId ? bridge : settings.sceneId;
  let index = 0,
    originalTarget = previous?.originalTarget || '';
  if (previous) {
    const steps = linkSteps(key, previous),
      actual = p.scripts[owner]?.statements ?? [];
    index = actual.findIndex((s) => s.id === steps[0]!.id);
    if (
      index < 0 ||
      !steps.every((s, i) => sameStep(actual[index + i], s)) ||
      (settings.optionId && (selected?.targetSceneId !== bridge || actual.length !== steps.length))
    )
      throw Error('这个接入点已在写作区修改。请先在修改记录中恢复对应步骤，再调整接入规则。');
    for (const s of steps) commands.push({ kind: 'statement.delete', sceneId: owner, statementId: String(s.id) });
  } else {
    if (!anchor || !availableSteps(p, settings.sceneId, !!settings.optionId).includes(anchor))
      throw Error('所选步骤已变化，请重新选择。');
    if (
      links.some(
        (x) => x.sceneId === settings.sceneId && x.stepId === settings.stepId && x.optionId === settings.optionId,
      )
    )
      throw Error('此位置已使用这个玩法，请在「已接入」里修改。');
    if (settings.optionId) {
      originalTarget = String(selected?.targetSceneId ?? '');
      if (!p.scripts[originalTarget] || originalTarget.startsWith('scene_storylink_'))
        throw Error('该选项已有玩法或缺少剧情目标，请检查原分支。');
      commands.push({
        kind: 'scene.create',
        sceneId: bridge,
        chapterId,
        title: chapter!.title + ' · ' + String(selected!.label),
      });
      commands.push(redirect(settings.sceneId, anchor, settings.optionId, bridge));
    } else index = script.indexOf(anchor);
  }
  const nextLinks = links.filter((x) => x.id !== change.id);
  if (change.kind !== 'remove') {
    const link: StoryLink = {
      ...settings,
      id: change.id,
      originalTarget,
      failureSceneId: settings.miss === 'scene' ? settings.failureSceneId : '',
    };
    nextLinks.splice(previous ? links.indexOf(previous) : nextLinks.length, 0, link);
    linkSteps(key, link).forEach((statement, i) =>
      commands.push({ kind: 'statement.insert', sceneId: owner, index: index + i, statement }),
    );
  } else if (settings.optionId) {
    if (!p.scripts[originalTarget]) throw Error('原选项目标已删除，请先恢复对应剧情。');
    // Do not delete a bridge which has been borrowed by another route or used as the opening.
    const bindings = [p.ui, p.settings, p.testRoutes, ...p.chapters.map((c) => c.preservedFields)];
    const externallyBound = bindings.some((v) => JSON.stringify(v)?.includes(JSON.stringify(bridge)));
    if (
      externallyBound ||
      p.manifest.entrySceneId === bridge ||
      Object.values(p.scripts).some((s) =>
        s.statements.some(
          (row) =>
            row.targetLabel === bridge ||
            storyOptions(row).some(
              (o) =>
                o.targetSceneId === bridge &&
                !(s.sceneId === settings.sceneId && row.id === settings.stepId && o.id === settings.optionId),
            ),
        ),
      )
    )
      throw Error('其他路线仍在使用这个接入点，请先更换对应目标。');
    commands.push(redirect(settings.sceneId, anchor!, settings.optionId, originalTarget), {
      kind: 'scene.delete',
      sceneId: bridge,
    });
  }
  commands.push({
    kind: 'chapter.set-gameplay',
    chapterId,
    recipe: { ...source, storyCallVersion: 1, storyLinks: nextLinks.map((l) => ({ ...l })) },
  });
  return commands;
}
