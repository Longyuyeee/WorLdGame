import {
  defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, exportProjectBinaryZip, importProjectBinaryZip, isWebReadingEffectPresets,
  readWebPlayerAppearance, WEB_PLAYER_SKIN_MAX_ASSETS, WEB_READING_EFFECT_PRESET_LIMIT, webPlayerSkinReferences, type CanonicalProject,
  type WebReadingEffectPreset, type WebReadingTextEffectPart,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import {
  applySkinImportPlan, prepareSkinCandidate, readSkinBundleFiles, SKIN_BUNDLE_MAX_BYTES, skinBundleAssets, skinBundleFiles,
  type SkinAssetChoice, type SkinBundle, type SkinImportPlan,
} from "./player-skin-bundle";
import { readingEditingSkin } from "./reading-line-batch";
import {
  isReadingBatchRecipeLibrary, mapReadingBatchRecipeSources, readReadingBatchRecipes, readingBatchRecipeLayers, READING_BATCH_RECIPE_LIMIT, READING_BATCH_RECIPE_NAME_LIMIT,
  resolveReadingBatchRecipe, type ReadingBatchRecipe,
} from "./reading-batch-recipes";
import { sameReadingPart } from "./reading-line-performance";
import { availableReadingTextParameterFields, isReadingTextParameterGroup } from "./reading-text-parameter-reuse";
import type { ReadingTextPreset } from "./reading-text-preset";

export interface ReadingTextPresetBundle extends SkinBundle {
  readonly presets: readonly ReadingTextPreset[];
  readonly recipes: readonly ReadingBatchRecipe[];
}
export interface ReadingTextPresetImportPlan extends SkinImportPlan {
  readonly presets: readonly ReadingTextPreset[];
  readonly reusedPresets: readonly ReadingTextPreset[];
  readonly recipes: readonly ReadingBatchRecipe[];
}

const descriptor = "reading-text-presets.json";
const recipeDescriptor = "reading-batch-recipes.json";
const maxDescriptorBytes = 512 * 1024;
const portableAppearance = (presets: readonly ReadingTextPreset[]): SkinBundle["appearance"] => ({
  ...DEFAULT_WEB_PLAYER_APPEARANCE,
  skin: { ...defaultWebPlayerSkin(), libraryOnly: "native", readingEffectPresets: presets },
});
export const readingTextPresetBundleAssets = (project: CanonicalProject, presets: readonly ReadingTextPreset[]) =>
  skinBundleAssets(project, portableAppearance(presets));

export const readingBundleRequiredPresets = (recipes: readonly ReadingBatchRecipe[]) =>
  new Set(recipes.flatMap(recipe => readingBatchRecipeLayers(recipe).flatMap(({ layer }) => Object.values(layer.sources))));

function validatePortableRecipes(presets: readonly ReadingTextPreset[], recipes: unknown): asserts recipes is readonly ReadingBatchRecipe[] {
  if (!isReadingBatchRecipeLibrary(recipes)) throw Error("正文批量方案的名称或取用参数无效。");
  const incompatible = recipes.find(recipe => resolveReadingBatchRecipe(presets, recipe).issues.length);
  if (incompatible) throw Error(`「${incompatible.name}」的来源预设或取用参数不完整。`);
}

export async function exportReadingTextPresetBundle(project: CanonicalProject, presets: readonly ReadingTextPreset[],
  reader: AssetLibraryReader | null, { signal, recipes = [] }: { signal?: AbortSignal; recipes?: readonly ReadingBatchRecipe[] } = {}) {
  if (!presets.length || !isWebReadingEffectPresets(presets)) throw Error("请选择有效的正文效果预设。");
  validatePortableRecipes(presets, recipes);
  const name = presets.length === 1 ? presets[0]!.name : "正文效果预设";
  const files = await skinBundleFiles(project, portableAppearance(presets), name, reader, "", false, signal);
  files[descriptor] = files["skin.json"]!;
  delete files["skin.json"];
  if (recipes.length) {
    const version = recipes.some(recipe => recipe.devices) ? 2 : 1;
    const data = new TextEncoder().encode(JSON.stringify({ version, recipes }));
    if (data.byteLength + files[descriptor].byteLength > maxDescriptorBytes) throw Error("预设和批量方案说明超过 512 KB，请减少本次选择。");
    files[recipeDescriptor] = data;
  }
  const bytes = exportProjectBinaryZip(files);
  if (bytes.byteLength > SKIN_BUNDLE_MAX_BYTES) throw Error("正文效果预设包超过大小限制，请减少本次选择。");
  return bytes;
}

export async function readReadingTextPresetBundle(bytes: Uint8Array, signal?: AbortSignal): Promise<ReadingTextPresetBundle> {
  signal?.throwIfAborted();
  if (bytes.byteLength > SKIN_BUNDLE_MAX_BYTES) throw Error("正文效果预设包最多包含 64 MB 字体和 512 KB 说明。");
  let files: Record<string, Uint8Array>;
  try {
    files = importProjectBinaryZip(bytes, {
      maxEntries: WEB_PLAYER_SKIN_MAX_ASSETS + 2, maxEntryBytes: 32 * 1024 * 1024, maxTotalBytes: SKIN_BUNDLE_MAX_BYTES,
    });
  } catch {
    throw Error("正文效果预设包无法读取，请重新选择完整的 .worldtextpreset.zip 文件。");
  }
  if (!files[descriptor] || Object.hasOwn(files, "skin.json")) throw Error("请选择单独导出的 .worldtextpreset.zip 正文效果预设包。");
  const data = files[recipeDescriptor];
  let recipes: unknown = [];
  if (data) {
    if (data.byteLength + files[descriptor].byteLength > maxDescriptorBytes) throw Error("预设和批量方案说明超过 512 KB。");
    try {
      const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
      if (!value || ![1, 2].includes(value.version) || !Array.isArray(value.recipes)
        || value.version === 1 && value.recipes.some((row: unknown) => !!row && typeof row === "object" && Object.hasOwn(row, "devices"))) throw Error();
      recipes = value.recipes;
    } catch { throw Error("正文批量方案说明格式无效。"); }
    delete files[recipeDescriptor];
  }
  files["skin.json"] = files[descriptor];
  delete files[descriptor];
  const bundle = await readSkinBundleFiles(files, signal);
  const presets = bundle.appearance.skin.readingEffectPresets?.filter(row => row.kind === "text") ?? [];
  if (!presets.length || bundle.combinations?.length || bundle.assets.some(asset => asset.kind !== "font")
    || !sameReadingPart(bundle.appearance, portableAppearance(presets))) {
    throw Error("请选择单独导出的 .worldtextpreset.zip 正文效果预设包。");
  }
  validatePortableRecipes(presets, recipes);
  return { ...bundle, presets, recipes };
}

function availableImportNames(rows: readonly { id: string; name: string }[], library: readonly { name: string }[], limit: number) {
  const used = new Set(library.map(row => row.name.trim()));
  return Object.fromEntries(rows.map(row => {
    const original = row.name.trim();
    let name = original, copy = 1;
    while (used.has(name)) {
      const suffix = `（${++copy}）`;
      name = original.slice(0, limit - suffix.length) + suffix;
    }
    used.add(name);
    return [row.id, name];
  }));
}
export const readingTextPresetImportNames = (presets: readonly ReadingTextPreset[], library: readonly WebReadingEffectPreset[]) =>
  availableImportNames(presets, library, 48);
export const readingBatchRecipeImportNames = (recipes: readonly ReadingBatchRecipe[], library: readonly ReadingBatchRecipe[]) =>
  availableImportNames(recipes, library, READING_BATCH_RECIPE_NAME_LIMIT);

export function readingTextPresetImportIssue(library: readonly WebReadingEffectPreset[], names: readonly string[], recipeCount = 0) {
  if (!names.length && !recipeCount) return "请选择要放入效果库的预设或批量方案。";
  if (library.length + names.length > WEB_READING_EFFECT_PRESET_LIMIT) return "效果库空间不足，请减少选中的预设。";
  const used = new Set(library.map(row => row.name.trim()));
  for (const value of names) {
    const name = value.trim();
    if (!name || name.length > 48) return "入库名称须为 1 到 48 个字符。";
    if (used.has(name)) return `名称「${name}」已使用，请改名。`;
    used.add(name);
  }
  return "";
}

export function selectedReadingTextPresetFonts(bundle: ReadingTextPresetBundle, presets: readonly ReadingTextPreset[]) {
  const referenced = new Set(webPlayerSkinReferences(portableAppearance(presets).skin));
  return bundle.assets.filter(asset => referenced.has(asset.assetId));
}

export function readingBatchRecipeImportIssue(library: readonly ReadingBatchRecipe[], names: readonly string[]) {
  if (library.length + names.length > READING_BATCH_RECIPE_LIMIT) return "批量方案库空间不足，请减少选中的方案。";
  const used = new Set(library.map(row => row.name));
  for (const value of names) {
    const name = value.trim();
    if (!name || name.length > READING_BATCH_RECIPE_NAME_LIMIT) return "方案名称须为 1 到 48 个字符。";
    if (used.has(name)) return `批量方案「${name}」已存在，请改名。`;
    used.add(name);
  }
  return "";
}

export function readingBatchBundlePresetCandidates(library: readonly WebReadingEffectPreset[], sourceId: string,
  recipes: readonly ReadingBatchRecipe[]): readonly ReadingTextPreset[] {
  const requirements = recipes.flatMap(readingBatchRecipeLayers).flatMap(({ layer }) => Object.entries(layer.sources)
    .filter(([, id]) => id === sourceId)
    .map(([part]) => {
      const group = part as WebReadingTextEffectPart;
      return { group, fields: isReadingTextParameterGroup(group) ? layer.textParameters[group] : undefined };
    }));
  if (!requirements.length) return [];
  return library.filter(row => row.kind === "text").filter(row => requirements.every(({ group, fields }) =>
    Object.hasOwn(row.value, group) && (!fields || isReadingTextParameterGroup(group)
      && availableReadingTextParameterFields(row.value, group, fields).length === fields.length)));
}

export async function prepareReadingTextPresetImport(bundle: ReadingTextPresetBundle, project: CanonicalProject,
  names: Readonly<Record<string, string>>, choices: Readonly<Record<string, SkinAssetChoice>>,
  reader: AssetLibraryReader | null, { signal, recipeNames = {}, reuse = {} }: {
    signal?: AbortSignal;
    recipeNames?: Readonly<Record<string, string>>;
    reuse?: Readonly<Record<string, string>>;
  } = {}): Promise<ReadingTextPresetImportPlan> {
  const skin = readingEditingSkin(project), library = skin.readingEffectPresets ?? [];
  const selected = bundle.presets.filter(row => Object.hasOwn(names, row.id));
  const selectedRecipes = bundle.recipes.filter(row => Object.hasOwn(recipeNames, row.id));
  const issue = readingTextPresetImportIssue(library, selected.map(row => names[row.id]!), selectedRecipes.length);
  if (issue) throw Error(issue);
  const reused = new Map<string, ReadingTextPreset>();
  const required = readingBundleRequiredPresets(selectedRecipes);
  for (const source of bundle.presets.filter(row => required.has(row.id) && Object.hasOwn(reuse, row.id))) {
    const match = readingBatchBundlePresetCandidates(library, source.id, selectedRecipes).find(row => row.id === reuse[source.id]);
    if (!match) throw Error(`「${source.name}」对应的已有预设不再满足方案的取用范围，请重新选择。`);
    if (Object.hasOwn(names, source.id)) throw Error(`请为「${source.name}」选择一种导入方式。`);
    reused.set(source.id, match);
  }
  validatePortableRecipes([...selected, ...[...reused].map(([id, row]) => ({ ...row, id }))], selectedRecipes);
  const recipeLibrary = selectedRecipes.length ? readReadingBatchRecipes(project) : [];
  const recipeIssue = readingBatchRecipeImportIssue(recipeLibrary, selectedRecipes.map(row => recipeNames[row.id]!));
  if (recipeIssue) throw Error(recipeIssue);
  const presetIds = new Map([
    ...selected.map(row => [row.id, `readingfx_${crypto.randomUUID()}`] as const),
    ...[...reused].map(([id, row]) => [id, row.id] as const),
  ]);
  const recipes = selectedRecipes.map(recipe => ({
    ...mapReadingBatchRecipeSources(recipe, id => presetIds.get(id)!),
    id: `rbr_${crypto.randomUUID()}`, name: recipeNames[recipe.id]!.trim(),
  }));
  const portable = portableAppearance(selected.map(row => ({ ...row, id: presetIds.get(row.id)!, name: names[row.id]!.trim() })));
  // Asset credit records travel with their fonts. Library imports leave the game's credit screen alone.
  const candidate = await prepareSkinCandidate({ ...bundle, publicCredits: "" }, project, portable, choices, reader, signal);
  const presets = candidate.appearance.skin?.readingEffectPresets?.filter(row => row.kind === "text") ?? [];
  const plan = {
    ...candidate, contentKind: "reading-text-presets" as const, presets, recipes,
    reusedPresets: [...new Set(reused.values())],
    ...(recipes.length ? { readingBatchRecipeImport: { base: JSON.stringify(recipeLibrary), recipes } } : {}),
    appearance: {
      ...(readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE),
      skin: presets.length ? { ...skin, readingEffectPresets: [...library, ...presets] } : skin,
    },
  };
  return { ...plan, previewProject: applySkinImportPlan(candidate.previewProject, plan) };
}
