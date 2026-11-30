import type { CanonicalProject, WebReadingLineScope } from '@world-studio/project-domain';
import type { JointFileMapping, JointPerformanceFile, JointStageSelection } from './joint-performance-file';
import type { PerformanceArrangement, PerformanceCue } from './performance-arrangement';
import {
  buildPerformancePartPreview, defaultPerformancePartRecipe, performanceFamily, validatePerformancePartRecipe, type PerformancePartRecipe,
} from './performance-part-reuse';
import { makePerformancePresetFile, remapPerformancePresetFile } from './performance-preset-file';

export interface JointStageParameterPick {
  readonly targetId: string;
  readonly recipe: PerformancePartRecipe;
}

export interface JointStageParameterSelection {
  readonly scope: WebReadingLineScope;
  readonly picks: Readonly<Record<string, JointStageParameterPick>>;
}

export function keepJointStageParameters(cue: PerformanceCue): PerformancePartRecipe {
  const initial = defaultPerformancePartRecipe(cue);
  return {
    groups: Object.fromEntries(Object.keys(initial.groups).map(key => [key, 'keep'])),
    phases: Object.fromEntries(Object.keys(initial.phases).map(key => [key, { mode: 'keep', content: 'all' }])),
  };
}

export function validateJointStageParameters(value: unknown, file: JointPerformanceFile): asserts value is JointStageParameterSelection {
  const isRecord = (row: unknown): row is Record<string, unknown> => !!row && typeof row === 'object' && !Array.isArray(row);
  if (!isRecord(value) || Object.keys(value).sort().join() !== 'picks,scope' || !isRecord(value.scope) ||
    Object.keys(value.scope).sort().join() !== 'sceneId,textId' ||
    !Object.values(value.scope).every(id => typeof id === 'string' && id.length > 0 && id.length <= 128) || !isRecord(value.picks)) {
    throw Error('对应方案的目标台词或动作参数无效。');
  }
  for (const [id, pick] of Object.entries(value.picks)) {
    const cue = file.stage.cues.find(row => row.id === id);
    if (!cue || !isRecord(pick) || Object.keys(pick).sort().join() !== 'recipe,targetId' ||
      typeof pick.targetId !== 'string' || pick.targetId.length > 128) throw Error('对应方案的来源或目标动作无效。');
    validatePerformancePartRecipe(cue, pick.recipe as PerformancePartRecipe);
  }
}

export function reuseStageSelection(selection: JointStageSelection, scope: WebReadingLineScope): JointStageSelection {
  const previous = selection.parameters;
  if (!previous || (previous.scope.sceneId === scope.sceneId && previous.scope.textId === scope.textId)) return selection;
  const picks = Object.fromEntries(Object.entries(previous.picks).map(([id, pick]) => [id, { ...pick, targetId: '' }]));
  return { ...selection, parameters: { scope, picks } };
}

function parameterEntries(file: JointPerformanceFile, ids: readonly string[], parameters: JointStageParameterSelection | undefined) {
  return file.stage.cues.flatMap(cue => {
    const pick = Object.hasOwn(parameters?.picks ?? {}, cue.id) ? parameters!.picks[cue.id] : undefined;
    if (!ids.includes(cue.id) || !pick) return [];
    const { command, parameters: sourceParameters } = cue;
    const part = makePerformancePresetFile({ kind: 'part', preset: { name: '舞台参数', source: { command, parameters: sourceParameters }, recipe: pick.recipe } });
    return [{ cue, pick, part }];
  });
}

export function jointStageParameterResources(file: JointPerformanceFile, ids: readonly string[], parameters: JointStageParameterSelection | undefined) {
  const resources = new Map<string, JointPerformanceFile['resources'][number]>();
  for (const { part } of parameterEntries(file, ids, parameters)) {
    for (const row of part.resources) {
      const original = file.resources.find(resource => resource.key === row.key);
      resources.set(row.key, { ...row, label: original?.label ?? row.label, optional: row.optional && (resources.get(row.key)?.optional ?? true) });
    }
  }
  return [...resources.values()];
}

export function applyJointStageParameters(file: JointPerformanceFile, ids: readonly string[], parameters: JointStageParameterSelection | undefined,
  current: PerformanceArrangement, mapping: JointFileMapping, project: CanonicalProject) {
  let stage = current;
  const results: ReturnType<typeof buildPerformancePartPreview>['results'] = [];
  const entries = parameterEntries(file, ids, parameters);
  if (entries.length !== ids.length || entries.some(({ pick }) => !pick.targetId)) throw Error('请在「对象与响应」为每个来源动作选择目标。');
  const targets = new Set<string>();
  for (const { cue, pick, part } of entries) {
    const target = current.cues.find(row => row.id === pick.targetId);
    if (!target || performanceFamily(target) !== performanceFamily(cue)) throw Error('目标动作已变化，请重新对应同类型动作。');
    if (targets.has(target.id)) throw Error('同一目标动作只能对应一个来源。');
    targets.add(target.id);
    const entry = remapPerformancePresetFile(part, mapping, project);
    if (entry.kind !== 'part') throw Error('局部演出来源无效。');
    const candidate = buildPerformancePartPreview(stage, entry.preset.source, [target.id], entry.preset.recipe);
    stage = candidate.arrangement;
    results.push(...candidate.results);
  }
  return { stage, results };
}
