import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import { STORY_MOTION_PHASES, characterMotionComposition, type StoryMotion, type StoryMotionPhase } from "@world-studio/story-language";
import { composeCharacterMix, type CharacterMixSettings, type CharacterMixPhase } from "./character-motion-mixer";
import { beginCharacterPhaseEditing } from "./character-motion-phases";
import { extractCharacterMotionFragment, validateCharacterMotionFragment } from "./character-motion-fragments";
import { validateMotionPreset, type MotionPreset } from "./motion-presets";

export interface CharacterMixRecipe {
  readonly name: string;
  readonly base: MotionPreset;
  readonly previous?: StoryMotion;
  readonly settings: CharacterMixSettings;
}
export const CHARACTER_MIX_RECIPE_LIMIT = 32;
export const CHARACTER_MIX_RECIPE_BYTES = 131072;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const keys = (v: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []) => required.every(k => Object.hasOwn(v, k)) && Object.keys(v).every(k => required.includes(k) || optional.includes(k));
const integer = (n: unknown, lo: number, hi: number) => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function validateCharacterMixRecipe(value: unknown): value is CharacterMixRecipe {
  if (!record(value) || !keys(value, ["name", "base", "settings"], ["previous"]) || typeof value.name !== "string" || !value.name.trim() || value.name.trim() !== value.name || value.name.length > 60 || !validateMotionPreset(value.base) || value.base.target !== "character") return false;
  if (value.previous !== undefined && !validateMotionPreset({ name: "前序快照", target: "character", motion: value.previous })) return false;
  const settings = value.settings;
  if (!record(settings) || !keys(settings, ["phases"], ["sequence"]) || settings.sequence !== undefined && settings.sequence !== "together" && settings.sequence !== "after-entry" || !record(settings.phases) || !keys(settings.phases, STORY_MOTION_PHASES)) return false;
  for (const p of STORY_MOTION_PHASES) {
    const row = settings.phases[p];
    if (!record(row) || !keys(row, ["mode", "content", "speed", "amount", "mirrorX"], ["fragment"]) || !["draft", "keep", "cancel", "source"].includes(String(row.mode)) || !["all", "shape", "rhythm"].includes(String(row.content)) || !integer(row.speed, 25, 400) || !integer(row.amount, 0, 200) || typeof row.mirrorX !== "boolean") return false;
    if (row.fragment !== undefined && (!validateCharacterMotionFragment(row.fragment) || row.fragment.phase !== p) || row.mode === "source" && row.fragment === undefined) return false;
  }
  try { const r = value as unknown as CharacterMixRecipe; composeCharacterMix(r.base.motion, r.previous, r.settings); return true; } catch { return false; }
}
/** Inactive abandoned number inputs are not serialized as NaN/null. */
export function makeCharacterMixRecipe(value: CharacterMixRecipe): CharacterMixRecipe {
  const modes = beginCharacterPhaseEditing(value.base.motion).phaseModes!;
  const phases = Object.fromEntries(STORY_MOTION_PHASES.map(p => {
    const r = value.settings.phases[p], inactive = r.mode === "keep" || r.mode === "cancel" || r.mode === "draft" && modes[p] !== "replace";
    return [p, { ...r, ...(inactive ? { speed: integer(r.speed, 25, 400) ? r.speed : 100, amount: integer(r.amount, 0, 200) ? r.amount : 100 } : {}) }];
  })) as unknown as CharacterMixSettings["phases"];
  const recipe = { ...value, name: value.name.trim(), settings: { ...value.settings, phases } };
  if (!validateCharacterMixRecipe(recipe)) throw Error("请填写1–60字的配方名称，并修正当前组合参数。");
  const saved = clone(recipe);
  if (new TextEncoder().encode(JSON.stringify({ format: "world-character-mix-recipe", schemaVersion: 1, recipe: saved }, null, 2)).length > CHARACTER_MIX_RECIPE_BYTES) throw Error("单个搭配配方最大128KB，请减少来源快照的复杂度。");
  return saved;
}
export function readCharacterMixRecipes(project: CanonicalProject): readonly CharacterMixRecipe[] {
  const data = project.ui.preservedFields?.characterMixRecipes;
  if (data === undefined) return [];
  if (!Array.isArray(data) || data.length > CHARACTER_MIX_RECIPE_LIMIT || !data.every(validateCharacterMixRecipe) || new Set(data.map(r => r.name)).size !== data.length) throw Error("搭配配方库无效，请保留工程并修正；当前效果草稿仍可编辑。");
  return data;
}
export function writeCharacterMixRecipes(project: CanonicalProject, recipes: readonly CharacterMixRecipe[]): CanonicalProject {
  if (recipes.length > CHARACTER_MIX_RECIPE_LIMIT || !recipes.every(validateCharacterMixRecipe) || new Set(recipes.map(r => r.name)).size !== recipes.length) throw Error("最多保存32个不同名称的有效搭配配方。");
  const data = recipes.map(makeCharacterMixRecipe);
  return { ...project, ui: { ...project.ui, preservedFields: { ...project.ui.preservedFields, characterMixRecipes: data as unknown as JsonObject[] } } };
}
export function copyCharacterMixRecipeName(name: string, recipes: readonly CharacterMixRecipe[]): string {
  const names = new Set(recipes.map(r => r.name));
  for (let n = 1; ; n++) { const suffix = ` · 变体${n}`, next = name.slice(0, 60 - suffix.length) + suffix; if (!names.has(next)) return next; }
}
export function exportCharacterMixRecipe(recipe: CharacterMixRecipe): string {
  const text = JSON.stringify({ format: "world-character-mix-recipe", schemaVersion: 1, recipe: makeCharacterMixRecipe(recipe) }, null, 2);
  if (new TextEncoder().encode(text).length > CHARACTER_MIX_RECIPE_BYTES) throw Error("配方文件最大128KB。");
  return text;
}
export function importCharacterMixRecipe(text: string): CharacterMixRecipe {
  if (new TextEncoder().encode(text).length > CHARACTER_MIX_RECIPE_BYTES) throw Error("配方文件最大128KB。");
  let v: unknown; try { v = JSON.parse(text); } catch { throw Error("无法读取搭配配方，请选择 .worldmotionrecipe.json 文件。"); }
  if (!record(v) || !keys(v, ["format", "schemaVersion", "recipe"]) || v.format !== "world-character-mix-recipe" || v.schemaVersion !== 1 || !validateCharacterMixRecipe(v.recipe)) throw Error("搭配配方格式或参数无效，原试配保留。");
  return clone(v.recipe);
}
/** Copy untuned phase snapshots plus their dials, never a baked result plus the same dials. */
export function takeCharacterMixRecipePhases(current: CharacterMixRecipe, source: CharacterMixRecipe, phases: readonly StoryMotionPhase[], sequence = false): CharacterMixRecipe {
  if (!validateCharacterMixRecipe(source) || !phases.length || new Set(phases).size !== phases.length || phases.some(p => !STORY_MOTION_PHASES.includes(p))) throw Error("请选择有效的配方和至少一个阶段。");
  const neutral = { ...source.settings, phases: Object.fromEntries(STORY_MOTION_PHASES.map(p => [p, { ...source.settings.phases[p], speed: 100, amount: 100, mirrorX: false }])) as unknown as CharacterMixSettings["phases"] };
  const raw = composeCharacterMix(source.base.motion, source.previous, neutral), rows = { ...current.settings.phases };
  for (const p of phases) {
    const mode = raw.phaseModes![p], r = source.settings.phases[p];
    rows[p] = mode === "replace" ? { ...r, mode: "source", content: "all", fragment: extractCharacterMotionFragment(raw, p, source.name) } : { ...current.settings.phases[p], mode, speed: 100, amount: 100, mirrorX: false } as CharacterMixPhase;
  }
  const settings: CharacterMixSettings = { ...current.settings, phases: rows, ...(sequence ? { sequence: source.settings.sequence ?? characterMotionComposition(source.base.motion).composition?.sequence ?? "together" } : {}) };
  const next = { ...current, settings };
  composeCharacterMix(next.base.motion, next.previous, next.settings);
  return clone(next);
}
