import {
  applyWebPlayerAppearance, applyWebReadingGroup, captureWebReadingGroup, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE,
  exportProjectBinaryZip, importProjectBinaryZip, isWebReadingGroupPresets, isWebReadingGroupScope,
  readWebAssetSources, readWebPlayerAppearance, WEB_READING_GROUP_LOCAL_FIELDS, WEB_READING_TARGETS, webPlayerSkinReferences, webReadingGroupFieldPart,
  type CanonicalProject, type JsonObject, type WebPlayerSkin, type WebReadingGroupPreset, type WebReadingGroupRecipe, type WebReadingGroupScope,
} from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { choiceEffectBranches, choiceEffectBranchKey, readingChoiceSignature } from './choice-option-effects';
import {
  applySkinImportPlan, prepareSkinImport, readSkinBundleFiles, skinBundleAssets, skinBundleFiles, SKIN_BUNDLE_MAX_BYTES,
  type SkinAssetChoice, type SkinBundle, type SkinImportPlan,
} from './player-skin-bundle';

const descriptor = 'reading-group.json';
const format = 'world-reading-group-bundle';
type BranchReference = { sceneId: string; choiceId: string; label: string; options: readonly { id: string; label: string }[] };
export interface ReadingGroupBundle extends SkinBundle { readonly group: WebReadingGroupPreset; readonly branches: readonly BranchReference[] }
export type ReadingBranchMapping = Readonly<Record<string, { target: string; options: Readonly<Record<string, string>> }>>;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const label = (value: unknown) => typeof value === 'string' && value.trim() && value.length <= 160;

export function restrictReadingGroup(group: WebReadingGroupPreset, scope: WebReadingGroupScope): WebReadingGroupPreset {
  if (!isWebReadingGroupScope(scope) || group.scope && (
    scope.targets.some(target => !group.scope!.targets.includes(target)) || scope.parts.some(part => !group.scope!.parts.includes(part))
  )) throw Error('请选择组合中已有的对象和参数类别。');
  const recipeFields: WebReadingGroupRecipe['fields'] | undefined = group.recipe && Object.fromEntries(scope.targets.flatMap(target => {
    const paths = (group.recipe!.fields[target] ?? []).filter(path => {
      const part = webReadingGroupFieldPart(target, path);
      return part !== undefined && scope.parts.includes(part);
    });
    return paths.length ? [[target, paths]] : [];
  }));
  if (recipeFields) {
    const targets = scope.targets.filter(target => recipeFields[target]);
    if (!targets.length) throw Error('当前范围没有可携带的配方字段。');
    const usedParts = new Set(targets.flatMap(target => recipeFields[target]!.map(path => webReadingGroupFieldPart(target, path))));
    scope = { targets, parts: scope.parts.filter(part => usedParts.has(part)) };
  }
  const recipe = group.recipe && recipeFields ? { ...group.recipe, fields: recipeFields } : undefined;
  const source = { ...group, scope, ...(recipe ? { recipe } : {}) };
  return { ...captureWebReadingGroup(applyWebReadingGroup(defaultWebPlayerSkin(), source, scope.targets, scope.parts, true), group.id, group.name), scope,
    ...(recipe ? { recipe } : {}) };
}

function portableAppearance(group: WebReadingGroupPreset): SkinBundle['appearance'] {
  if (!group.scope || !isWebReadingGroupPresets([group])) throw Error('阅读组合的名称或范围无效。');
  return { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), libraryOnly: 'native', readingGroupPresets: [group] } };
}

function branchReferences(group: WebReadingGroupPreset, project?: CanonicalProject): BranchReference[] {
  const choices = choiceEffectBranches(project ?? null);
  const refs = new Map<string, { sceneId: string; choiceId: string; label: string; options: Map<string, string> }>();
  for (const target of WEB_READING_TARGETS) {
    const object = group.objects[target];
    for (const field of WEB_READING_GROUP_LOCAL_FIELDS) {
      for (const row of object?.[field] ?? []) {
        const key = choiceEffectBranchKey(row), found = choices.find(branch => choiceEffectBranchKey(branch) === key);
        const reference = refs.get(key) ?? {
          sceneId: row.sceneId, choiceId: row.choiceId, label: (found ? `${found.title} · ${found.prompt}` : row.choiceId).slice(0, 160), options: new Map(),
        };
        if ('optionId' in row && typeof row.optionId === 'string') reference.options.set(row.optionId, (found?.options.find(option => option.id === row.optionId)?.label.trim() || row.optionId).slice(0, 160));
        refs.set(key, reference);
      }
    }
  }
  return [...refs.values()].map(ref => ({ ...ref, options: [...ref.options].map(([id, label]) => ({ id, label })) }));
}

function validateGroupVisuals(project: CanonicalProject, group: WebReadingGroupPreset) {
  const { targets, parts } = group.scope!;
  const skin = applyWebReadingGroup(defaultWebPlayerSkin(), group, targets, parts, true);
  applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
}

export function readingGroupBundleAssets(project: CanonicalProject, group: WebReadingGroupPreset) {
  const appearance = portableAppearance(group);
  validateGroupVisuals(project, group);
  return skinBundleAssets(project, appearance);
}
export const readingGroupAssetIds = (group: WebReadingGroupPreset) => webPlayerSkinReferences(portableAppearance(group).skin);

export async function exportReadingGroupBundle(project: CanonicalProject, group: WebReadingGroupPreset, reader: AssetLibraryReader | null, signal?: AbortSignal) {
  const appearance = portableAppearance(group);
  const ids = new Set(readingGroupBundleAssets(project, group).map(asset => asset.assetId));
  const credits = [...new Set(readWebAssetSources(project).records.filter(row => ids.has(row.assetId)).map(row => row.credit).filter(Boolean))].join('\n');
  const files = await skinBundleFiles(project, appearance, group.name, reader, credits, false, signal);
  const skin = JSON.parse(new TextDecoder().decode(files['skin.json']!));
  delete files['skin.json'];
  files[descriptor] = new TextEncoder().encode(JSON.stringify({ format, schemaVersion: 1, group, branches: branchReferences(group, project), assets: skin.assets, publicCredits: skin.publicCredits, sources: skin.sources }));
  if (files[descriptor].byteLength > 512 * 1024) throw Error('阅读组合说明超过 512 KB，请缩小携带范围。');
  signal?.throwIfAborted();
  return exportProjectBinaryZip(files);
}

export async function readReadingGroupBundle(bytes: Uint8Array, signal?: AbortSignal): Promise<ReadingGroupBundle> {
  signal?.throwIfAborted();
  if (bytes.byteLength > SKIN_BUNDLE_MAX_BYTES) throw Error('阅读组合包最多 64 MB 素材加 512 KB 说明。');
  let files: Record<string, Uint8Array>;
  try { files = importProjectBinaryZip(bytes, { maxEntries: 25, maxEntryBytes: 32 * 1024 * 1024, maxTotalBytes: SKIN_BUNDLE_MAX_BYTES }); }
  catch { throw Error('阅读组合包目录无效，请选择原始 .worldreading.zip 文件。'); }
  if (!files[descriptor] || files[descriptor].byteLength > 512 * 1024 || Object.hasOwn(files, 'skin.json')) throw Error('缺少有效的阅读组合说明。');
  let data: unknown;
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(files[descriptor])); }
  catch { throw Error('阅读组合说明不是有效的 UTF-8 JSON。'); }
  if (!record(data) || data.format !== format || data.schemaVersion !== 1 || !Array.isArray(data.assets) || !Array.isArray(data.branches)) throw Error('阅读组合包格式无效。');
  const groups = [data.group];
  if (!isWebReadingGroupPresets(groups) || !groups[0]?.scope) throw Error('阅读组合的对象、类别或参数无效。');
  const group = restrictReadingGroup(groups[0], groups[0].scope);
  const refs = branchReferences(group), branches = data.branches;
  const seen = new Set<string>();
  if (branches.length !== refs.length || !branches.every(row => {
    if (!record(row) || typeof row.sceneId !== 'string' || typeof row.choiceId !== 'string' || !label(row.label) || !Array.isArray(row.options)) return false;
    const key = choiceEffectBranchKey({sceneId:row.sceneId, choiceId:row.choiceId}), source = refs.find(ref => choiceEffectBranchKey(ref) === key);
    if (!source || seen.has(key) || row.options.length !== source.options.length) return false;
    seen.add(key);
    const options = new Set<string>();
    return row.options.every(option => {
      if (!record(option) || typeof option.id !== 'string' || !label(option.label) || options.has(option.id) || !source.options.some(ref => ref.id === option.id)) return false;
      options.add(option.id);
      return true;
    });
  })) throw Error('分支对应说明与组合内的具体选项不一致。');
  const appearance = portableAppearance(group);
  const configuration = JSON.stringify({ format: 'world-player-skin', schemaVersion: 1, name: group.name, appearance,
    assets: data.assets.map(row => ({ assetId: row?.assetId, displayName: row?.displayName, digest: row?.source?.digest })) });
  delete files[descriptor];
  files['skin.json'] = new TextEncoder().encode(JSON.stringify({ format: 'world-player-skin-bundle', schemaVersion: 1, configuration, assets: data.assets, publicCredits: data.publicCredits, sources: data.sources }));
  return { ...await readSkinBundleFiles(files, signal), group, branches: branches as BranchReference[] };
}

export function mapReadingGroupBranches(bundle: ReadingGroupBundle, project: CanonicalProject, mapping: ReadingBranchMapping): WebReadingGroupPreset {
  const targets = new Map(choiceEffectBranches(project).map(branch => [choiceEffectBranchKey(branch), branch]));
  const used = new Set<string>();
  for (const reference of bundle.branches) {
    const selected = mapping[choiceEffectBranchKey(reference)];
    if (!selected) throw Error(`请为「${reference.label}」选择目标分支或跳过。`);
    if (!selected.target) continue;
    const target = targets.get(selected.target);
    if (!target || used.has(selected.target)) throw Error('目标分支已失效或被重复选择，请重新对应。');
    used.add(selected.target);
    const options = new Set<string>();
    for (const option of reference.options) {
      if (!Object.hasOwn(selected.options, option.id)) throw Error(`请为「${option.label}」选择目标选项或跳过。`);
      const id = selected.options[option.id];
      if (!id) continue;
      if (!target.options.some(row => row.id === id) || options.has(id)) throw Error('目标选项已失效或被重复选择，请重新对应。');
      options.add(id);
    }
  }
  const objects = { ...bundle.group.objects };
  for (const target of WEB_READING_TARGETS) {
    const object = { ...objects[target] };
    const writable: Record<string, unknown> = object;
    for (const field of WEB_READING_GROUP_LOCAL_FIELDS) {
      const rows = (object[field] ?? []).flatMap(row => {
        const mapped = mapping[choiceEffectBranchKey(row)];
        const branch = targets.get(mapped?.target ?? '');
        if (!mapped || !branch) return [];
        const targetScope = { sceneId: branch.sceneId, choiceId: branch.choiceId };
        if (!('optionId' in row) || typeof row.optionId !== 'string') return [{ ...row, ...targetScope }];
        const optionId = mapped.options[row.optionId];
        return optionId ? [{ ...row, ...targetScope, optionId }] : [];
      });
      if (rows.length) writable[field] = rows;
      else delete writable[field];
    }
    objects[target] = object;
  }
  return { ...bundle.group, objects };
}

export function readingGroupMappedScopes(group: WebReadingGroupPreset) {
  return branchReferences(group).map(choiceEffectBranchKey);
}

export interface PreparedReadingGroup {
  readonly resources: SkinImportPlan;
  readonly group: WebReadingGroupPreset;
  readonly project: CanonicalProject;
  readonly baseChoiceBranches?: string;
}

export async function prepareReadingGroupBundle(bundle: ReadingGroupBundle, project: CanonicalProject, mapped: WebReadingGroupPreset,
  choices: Readonly<Record<string, SkinAssetChoice>>, reader: AssetLibraryReader | null, signal?: AbortSignal): Promise<PreparedReadingGroup> {
  const resources = await prepareSkinImport({ ...bundle, appearance: portableAppearance(mapped) }, project, choices, reader, signal);
  const newFonts = new Set(resources.inputs.filter(input => input.kind === 'font').map(input => input.assetId));
  const inputs = resources.inputs.map(input => newFonts.has(input.assetId) ? { ...input, preservedFields: { ...input.preservedFields, fontScope: 'component' } } : input);
  const assets = { ...resources.previewProject.assets, assets: resources.previewProject.assets.assets.map(asset => newFonts.has(String(asset.assetId ?? asset.id))
    ? { ...asset, assetIndexMetadata: { ...asset.assetIndexMetadata as JsonObject, fontScope: 'component' } } : asset) };
  const group = resources.appearance.skin!.readingGroupPresets![0]!;
  const preview = { ...project, assets };
  validateGroupVisuals(preview, group);
  return {
    resources: { ...resources, inputs }, group, project: preview,
    ...(readingGroupMappedScopes(mapped).length ? { baseChoiceBranches: readingChoiceSignature(project) } : {}),
  };
}

export function readingGroupImportPlan(prepared: PreparedReadingGroup, project: CanonicalProject, name: string, candidate?: WebPlayerSkin): SkinImportPlan {
  const current = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
  const skin = current.skin ?? { ...defaultWebPlayerSkin(current.theme, current.accent), libraryOnly: 'native' as const };
  const library = skin.readingGroupPresets ?? [];
  if (!name.trim() || library.some(row => row.name === name.trim())) throw Error('请为导入组合填写未使用的名称。');
  let index = 1;
  while (library.some(row => row.id === `readinggroup_import_${index}`)) index++;
  const next = [...library, { ...prepared.group, name: name.trim(), id: `readinggroup_import_${index}` }];
  if (!isWebReadingGroupPresets(next)) throw Error('组合库最多保存 8 份，每个名称最多 48 字。');
  const nextSkin = { ...(candidate ?? skin), readingGroupPresets: next };
  if (candidate) delete nextSkin.libraryOnly;
  const plan: SkinImportPlan = { ...prepared.resources, appearance: { ...current, skin: nextSkin }, contentKind: 'reading-group',
    ...(prepared.baseChoiceBranches === undefined ? {} : { baseChoiceBranches: prepared.baseChoiceBranches }) };
  return { ...plan, previewProject: applySkinImportPlan(prepared.project, plan) };
}
