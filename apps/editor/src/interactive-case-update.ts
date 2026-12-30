import { caseLocationPresentationOrigin, commandOriginKey, readSharedInventory, type CanonicalProject, type JsonObject, type ProjectCommand } from '@world-studio/project-domain';
import { bindingProblem, caseProblem, readCase, recipeField, toJson, type CaseRecipe } from './interactive-case';
import { caseGraph, type GeneratedScene } from './interactive-case-graph';

type WithoutRevision<T> = T extends ProjectCommand ? Omit<T, 'commandId' | 'expectedRevision'> : never;
export type CaseCommand = WithoutRevision<ProjectCommand>;
type Command = CaseCommand;
function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, ordered(v)]),
    );
  return value;
}
const equal = (a: unknown, b: unknown) => JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));

// Preserve hand-authored steps and choices when only access rules or generated location actions change.
function mergeInvestigationMenu(
  old: GeneratedScene,
  next: GeneratedScene,
  current: readonly JsonObject[],
): Extract<Command, { kind: 'statement.update' }> | undefined {
  const before = old.steps.at(-1),
    after = next.steps.at(-1);
  if (
    before?.kind !== 'choice' ||
    after?.kind !== 'choice' ||
    !equal(old.steps.slice(0, -1), next.steps.slice(0, -1)) ||
    !equal({ ...before, options: null }, { ...after, options: null })
  )
    return;
  const original = before.options as JsonObject[],
    desired = after.options as JsonObject[];
  const menu = current.find((s) => s.id === before.id && s.kind === 'choice');
  if (!Array.isArray(menu?.options)) return;
  let revised = [...menu.options];
  const prefix = 'option_' + String(before.id).slice('step_'.length) + '_';
  const overview = /^scene_play_[a-z0-9]+_map$/u.test(old.id);
  const managed = (option: JsonObject) => (overview && String(option.id).startsWith(prefix + 'place_')) || option.id === prefix + 'present' ||
    ['move_', 'talk_'].some(kind => String(option.id).startsWith(prefix + kind));
  const sourceOptions = original.filter(option => !managed(option));
  const targetOptions = desired.filter(option => !managed(option));
  if (sourceOptions.length !== targetOptions.length) return;
  const ruleFields = ['visibleWhen', 'enabledWhen', 'disabledReason'] as const;
  const withoutFields = (o: JsonObject, keys: readonly string[]) => {
    const copy = { ...o };
    for (const k of keys) delete copy[k];
    return copy;
  };
  const findOption = (id: JsonObject['id'] | undefined) =>
    revised.findIndex(o => o && typeof o === 'object' && !Array.isArray(o) && o.id === id);
  function patchFields(source: JsonObject, dest: JsonObject, keys: readonly string[]): boolean {
    if (equal(source, dest)) return true;
    if (!equal(withoutFields(source, keys), withoutFields(dest, keys))) return false;
    const idx = findOption(source.id);
    const actual = revised[idx] as JsonObject | undefined;
    const changed = keys.filter((k) => source[k] !== dest[k]);
    if (
      !actual ||
      actual.targetSceneId !== source.targetSceneId ||
      changed.some((k) => actual[k] !== source[k] && actual[k] !== dest[k])
    )
      return false;
    const patched = { ...actual };
    for (const k of changed) {
      if (dest[k] === undefined) delete patched[k];
      else patched[k] = dest[k]!;
    }
    revised[idx] = patched;
    return true;
  }
  for (const [i, source] of sourceOptions.entries()) {
    if (!patchFields(source, targetOptions[i]!, ruleFields)) return;
  }
  const existingActions = original.filter(managed), desiredActions = desired.filter(managed);
  if (!equal(existingActions, desiredActions)) {
    const newActions: JsonObject[] = [];
    for (const dest of desiredActions) {
      const source = existingActions.find(option => option.id === dest.id);
      const index = findOption(dest.id);
      if (!source ? index >= 0 : index < 0 || !patchFields(source, dest, [...ruleFields, 'label'])) return;
      newActions.push(source ? revised[index] as JsonObject : dest);
    }
    for (const source of existingActions) {
      if (!desiredActions.some(option => option.id === source.id) && !equal(revised[findOption(source.id)], source)) return;
    }
    if (!equal(existingActions.map(option => option.id), desiredActions.map(option => option.id))) {
      const oldIds = new Set(existingActions.map(option => option.id));
      const wasManaged = (option: (typeof revised)[number]) =>
        !!option && typeof option === 'object' && !Array.isArray(option) && oldIds.has(option.id);
      const first = revised.findIndex(wasManaged);
      revised = revised.filter(option => !wasManaged(option));
      revised.splice(first >= 0 ? first : overview ? 0 : revised.length, 0, ...newActions);
    }
  }
  return {
    kind: 'statement.update',
    sceneId: next.id,
    statementId: String(before.id),
    patch: { options: revised },
  };
}

function mergeConversationResets(old: GeneratedScene, next: GeneratedScene, current: readonly JsonObject[]) {
  const prefix = 'step_' + old.id.slice('scene_play_'.length) + '_talked_';
  const isReset = (statement: JsonObject) => statement.kind === 'set' && String(statement.id).startsWith(prefix);
  if (!equal(old.steps.filter(statement => !isReset(statement)), next.steps.filter(statement => !isReset(statement)))) return;
  const before = old.steps.filter(isReset), after = next.steps.filter(isReset);
  const removed = before.filter(statement => !after.some(row => row.id === statement.id));
  const added = after.filter(statement => !before.some(row => row.id === statement.id));
  if ((!removed.length && !added.length) ||
    removed.some(statement => !equal(current.find(row => row.id === statement.id), statement)) ||
    added.some(statement => current.some(row => row.id === statement.id))) return;

  const statements = current.filter(row => !removed.some(statement => statement.id === row.id));
  const anchor = old.steps.at(-1);
  const position = statements.findIndex(row => row.id === anchor?.id && row.kind === 'jump');
  if (added.length && position < 0) return;
  const commands: Command[] = removed.map(statement => ({
    kind: 'statement.delete', sceneId: next.id, statementId: String(statement.id),
  }));
  for (const [offset, statement] of added.entries())
    commands.push({ kind: 'statement.insert', sceneId: next.id, index: position + offset, statement });
  if (added.length) statements.splice(position, 0, ...added);
  return { commands, statements };
}

// Older projects can contain hand-written dialogue or direction alongside these hooks.
function upgradeStoryCallScene(key: string, scene: GeneratedScene, current: readonly JsonObject[]): Command[] {
  if (scene.id === 'scene_play_' + key + '_retry') {
    const expected = scene.steps.find((s) => s.kind === 'choice')!;
    const actual = current.find((s) => s.id === expected.id && s.kind === 'choice');
    const options = actual?.options;
    const withdraw = (expected.options as JsonObject[]).at(-1)!;
    if (
      !Array.isArray(options) ||
      options.some((o) => o && typeof o === 'object' && !Array.isArray(o) && o.id === withdraw.id)
    )
      throw Error('请先在「本轮重试」恢复原来的重试选项。');
    return [
      {
        kind: 'statement.update',
        sceneId: scene.id,
        statementId: String(expected.id),
        patch: { options: [...options, withdraw] },
      },
    ];
  }
  const gate = scene.steps.at(-2),
    finish = scene.steps.at(-1)!;
  const index = current.findIndex((s) => s.id === finish.id && (s.kind === 'end' || s.kind === 'jump'));
  if (gate?.kind !== 'condition' || index < 0 || current.some((s) => s.id === gate.id))
    throw Error('请先在「' + scene.title + '」恢复通关后的结局或跳转步骤。');
  return [{ kind: 'statement.insert', sceneId: scene.id, index, statement: gate }];
}

export function caseCommands(
  project: CanonicalProject,
  key: string,
  recipe: CaseRecipe,
  makeEntry: boolean,
  enableStoryCalls = false,
) {
  const issue = caseProblem(recipe) || bindingProblem(recipe, project);
  if (issue) throw Error(issue);
  const chapter = project.chapters.find((x) => x.id === 'chapter_play_' + key);
  const source = chapter?.preservedFields?.[recipeField] as JsonObject | undefined;
  if (source?.storyCallVersion !== undefined && source.storyCallVersion !== 1)
    throw Error('此工程使用了较新的剧情接入规则，请使用相应版本编辑。');
  const linked = source?.storyCallVersion === 1;
  const next = caseGraph(recipe, key, linked || enableStoryCalls);
  if (recipe.exit && next.scenes.has(recipe.exit)) throw Error('请选择玩法章节以外的剧情出口。');
  if (chapter && !source) throw Error('章节标识已被使用，请重新添加。');
  const previousRecipe = source ? readCase(source) : null;
  const retainedLocations = new Set(recipe.places.filter(place => place.presentation).map(place => place.id));
  const bound = new Set(readSharedInventory(project).commands?.flatMap(command => command.origins.map(commandOriginKey)));
  for (const place of previousRecipe?.places ?? []) {
    if (!place.presentation || retainedLocations.has(place.id)) continue;
    const origin = caseLocationPresentationOrigin('scene_play_' + key + '_place_' + place.id);
    if (origin && bound.has(commandOriginKey(origin)))
      throw Error('「' + place.name + '」仍有现场出示命令，请先在道具命令中解除绑定。');
  }
  const previous = previousRecipe ? caseGraph(previousRecipe, key, linked) : null;
  const upgradingCallsOnly = enableStoryCalls && !linked && equal(previousRecipe, recipe);
  const commands: Command[] = [],
    cleanup: Command[] = [];
  if (!chapter) commands.push({ kind: 'chapter.create', chapterId: next.chapter, title: recipe.title });
  else if (chapter.title !== recipe.title)
    commands.push({ kind: 'chapter.rename', chapterId: chapter.id, title: recipe.title });
  const referencesToRemove = new Set<string>();
  const rewritten = new Set<string>();
  const patchedScripts = new Map<string, readonly JsonObject[]>();
  for (const [id, v] of next.variables) {
    const current = project.variables.variables.find((x) => x.id === id);
    if (!current) commands.push({ kind: 'variable.create', variable: v });
    else if (previous?.variables.has(id) && !equal(previous.variables.get(id), v))
      commands.push({
        kind: 'variable.update',
        variableId: id,
        patch: { name: v.name!, defaultValue: v.defaultValue! },
      });
  }
  for (const scene of next.scenes.values()) {
    const old = previous?.scenes.get(scene.id),
      current = project.scripts[scene.id];
    if (!old)
      commands.push({ kind: 'scene.create', sceneId: scene.id, chapterId: next.chapter, title: scene.title });
    else if (!current) throw Error('原生场景「' + old.title + '」已删除。可导出配方后在新章节恢复。');
    if (old && old.title !== scene.title)
      commands.push({ kind: 'scene.rename', sceneId: scene.id, title: scene.title });
    if (old && equal(old.steps, scene.steps)) continue;
    const currentSteps = current?.statements ?? [];
    if (old && upgradingCallsOnly) {
      commands.push(...upgradeStoryCallScene(key, scene, currentSteps));
      continue;
    }
    if (old) {
      const investigationMenu =
        scene.id === 'scene_play_' + key + '_map' || scene.id.startsWith('scene_play_' + key + '_place_');
      const merged = investigationMenu && mergeInvestigationMenu(old, scene, currentSteps);
      if (merged) {
        commands.push(merged);
        patchedScripts.set(scene.id, currentSteps.map(statement =>
          statement.id === merged.statementId ? { ...statement, ...merged.patch } : statement));
        continue;
      }
      const unchanged = equal(currentSteps, old.steps);
      const reset = scene.id === next.entry && !unchanged && mergeConversationResets(old, scene, currentSteps);
      if (reset) {
        commands.push(...reset.commands);
        patchedScripts.set(scene.id, reset.statements);
        continue;
      }
      if (!unchanged) throw Error(
        '「' + old.title + '」已在写作区单独修改。请先保留该场景的副本，再恢复原步骤，或将此配方加入新章节。',
      );
    }
    rewritten.add(scene.id);
    for (const s of currentSteps)
      commands.push({ kind: 'statement.delete', sceneId: scene.id, statementId: String(s.id) });
    for (const statement of scene.steps) commands.push({ kind: 'statement.insert', sceneId: scene.id, statement });
  }
  for (const [id, old] of previous?.scenes ?? [])
    if (!next.scenes.has(id)) {
      const current = project.scripts[id];
      if (!current) continue;
      if (!equal(current.statements, old.steps))
        throw Error('待移除的场景「' + old.title + '」有单独编辑的步骤。请先将它们移到保留的场景。');
      for (const s of current.statements)
        commands.push({ kind: 'statement.delete', sceneId: id, statementId: String(s.id) });
      referencesToRemove.add(id);
      rewritten.add(id);
      cleanup.push({ kind: 'scene.delete', sceneId: id });
    }
  for (const id of previous?.variables.keys() ?? [])
    if (!next.variables.has(id)) {
      referencesToRemove.add(id);
      cleanup.push({ kind: 'variable.delete', variableId: id });
    }
  // The native scene-delete command checks choice destinations. Also protect script jumps,
  // expressions, UI bindings and routes which can point into a generated chapter.
  if (referencesToRemove.size) {
    const other = [
      ...Object.entries(project.scripts)
        .filter(([id]) => !rewritten.has(id))
        .map(([id, s]) => patchedScripts.get(id) ?? s.statements),
      project.ui,
      project.settings,
      project.testRoutes,
      ...project.chapters.filter((c) => c.id !== next.chapter).map((c) => c.preservedFields),
    ];
    const used = new Set(JSON.stringify(other).match(/[a-z][a-z0-9_]+/g));
    for (const id of referencesToRemove)
      if (used.has(id))
        throw Error(
          '作品其他内容仍引用「' +
            (project.scenes.find((s) => s.id === id)?.title ||
              project.variables.variables.find((v) => v.id === id)?.name ||
              id) +
            '」。请先调整引用。',
        );
  }
  commands.push({
    kind: 'chapter.set-gameplay',
    chapterId: next.chapter,
    recipe: {
      ...toJson(recipe),
      ...(linked || enableStoryCalls ? { storyCallVersion: 1 } : {}),
      ...(source?.storyLinks ? { storyLinks: source.storyLinks } : {}),
    },
  });
  if (makeEntry && project.manifest.entrySceneId !== next.entry)
    commands.push({ kind: 'scene.set-entry', sceneId: next.entry });
  commands.push(...cleanup);
  return { commands, entry: next.entry };
}
