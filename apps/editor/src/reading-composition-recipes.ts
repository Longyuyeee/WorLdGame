import { isWebReadingCompositionRecipe, isWebReadingEffectPresets, type WebReadingCompositionRecipe, type WebReadingCompositionTimeOverride, type WebReadingCompositionTimeScale, type WebReadingEffectPreset, type WebReadingPartField } from "@world-studio/project-domain";

export type ReadingCompositionRecipeSettings = { readonly indices: readonly number[]; readonly fields: readonly WebReadingPartField[]; readonly relative: boolean; readonly timeScale?: WebReadingCompositionTimeScale; readonly targetTimeScales?: readonly (WebReadingCompositionTimeOverride | null)[] } & (
  | ({ readonly mode: "replace"; readonly keepUnset: boolean } & ({ readonly mapping: "ordered" | "repeat" } | { readonly mapping: "manual"; readonly assignments: readonly (number | null)[] }))
  | { readonly mode: "insert"; readonly position: "before" | "after" | "end"; readonly placement: "same" | "entrance" | "complete" }
);
export function captureReadingCompositionRecipe(settings: ReadingCompositionRecipeSettings, sourceCount: number, id: string, name: string): WebReadingCompositionRecipe {
  if (settings.indices.some(index => !Number.isInteger(index) || index < 0 || index >= sourceCount)) throw Error("所选来源组已不存在，请重新选组后保存配方。");
  const value = { ...structuredClone(settings), indices: [...settings.indices].sort((a, b) => a - b), fields: [...settings.fields].sort(), id, name: name.trim(), version: 1 };
  if (!isWebReadingCompositionRecipe(value)) throw Error("配方名称需1～48字，选择有效且不重复的来源和参数；单组重复只能选一个来源，自定对应需至少一个有效来源。逐组时间覆盖需与对应数量一致且比例为50～200%。");
  return value;
}
export const READING_COMPOSITION_RECIPE_PARTS = { fields: "字段范围", sources: "来源选择", operation: "操作与对应", time: "时间策略" } as const;
export type ReadingCompositionRecipePart = keyof typeof READING_COMPOSITION_RECIPE_PARTS;
/** Loading changes the method only. It never applies effects or binds literal target identifiers. */
export function loadReadingCompositionRecipe(current: ReadingCompositionRecipeSettings, recipe: ReadingCompositionRecipeSettings, parts: readonly ReadingCompositionRecipePart[]): ReadingCompositionRecipeSettings {
  if (!parts.length || parts.some(part => !Object.hasOwn(READING_COMPOSITION_RECIPE_PARTS, part))) throw Error("请选择要载入的配方内容。");
  const timing = parts.includes("time") ? recipe : current;
  const base = { indices: [...(parts.includes("sources") ? recipe.indices : current.indices)], fields: [...(parts.includes("fields") ? recipe.fields : current.fields)], relative: timing.relative, ...(timing.timeScale ? { timeScale: structuredClone(timing.timeScale) } : {}), ...(timing.targetTimeScales ? { targetTimeScales: structuredClone(timing.targetTimeScales) } : {}) }, strategy = parts.includes("operation") ? recipe : current;
  return strategy.mode === "insert" ? { ...base, mode: "insert", position: strategy.position, placement: strategy.placement } : { ...base, mode: "replace", keepUnset: strategy.keepUnset, ...(strategy.mapping === "manual" ? { mapping: "manual", assignments: [...strategy.assignments] } : { mapping: strategy.mapping }) };
}
type RecipeEdit = { readonly kind: "add"; readonly value: WebReadingCompositionRecipe } | { readonly kind: "update"; readonly value: WebReadingCompositionRecipe } | { readonly kind: "rename"; readonly id: string; readonly name: string } | { readonly kind: "remove"; readonly id: string };
export function editReadingCompositionRecipes(library: readonly WebReadingEffectPreset[], sourceId: string, edit: RecipeEdit): readonly WebReadingEffectPreset[] {
  if (!isWebReadingEffectPresets(library)) throw Error("效果库无效，无法修改配方。");
  const source = library.find(row => row.id === sourceId); if (source?.kind !== "composition") throw Error("来源组合已不存在，请重新选择。");
  const rows = source.recipes ?? [], id = edit.kind === "add" || edit.kind === "update" ? edit.value.id : edit.id, found = rows.some(row => row.id === id);
  if (edit.kind === "add" ? found : !found) throw Error(edit.kind === "add" ? "配方标识重复，请另存新配方。" : "配方已不存在，请重新选择。");
  const recipes = edit.kind === "add" ? [...rows, structuredClone(edit.value)] : edit.kind === "remove" ? rows.filter(row => row.id !== id) : rows.map(row => row.id !== id ? row : edit.kind === "update" ? structuredClone(edit.value) : { ...row, name: edit.name.trim() });
  const { recipes: _old, ...base } = source, next = library.map(row => row.id === sourceId ? { ...base, ...(recipes.length ? { recipes } : {}) } : row);
  if (!isWebReadingEffectPresets(next)) throw Error("同一组合的配方名称和标识需唯一，最多12份；请检查名称和取用设置。");
  return next;
}
