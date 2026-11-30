import { expect, it } from "vitest";
import { isWebReadingCompositionRecipe, isWebReadingCompositionRecipes, type WebReadingCompositionRecipe } from "./web-reading-composition-recipes";
import { isWebReadingEffectPresets } from "./web-reading-effect-presets";
import { defaultWebPlayerSkin, isWebPlayerSkin, remapWebPlayerSkinReferences, webPlayerSkinReferences } from "./web-player-skin";

const recipe: WebReadingCompositionRecipe = { version: 1, id: "readingrecipe_exit", name: "只借退出时长", mode: "replace", indices: [0], fields: ["exitDuration"], relative: false, mapping: "repeat", keepUnset: true };
it("validates sparse per-stage overrides by target position and rejects malformed values and inconsistent pattern lengths", () => {
  const targetTimeScales = [{ entrance: 75 }, null, { hold: 125, exit: 50 }]; expect(isWebReadingCompositionRecipe({ ...recipe, targetTimeScales })).toBe(true);
  for (const value of [undefined, null, [], [null], [{}], new Array(1), [{ entrance: 49 }], [{ exit: 201 }], [{ hold: 100.5 }], [{ offsets: "75" }], [{ entrance: 75, extra: 100 }], Array.from({ length: 25 }, () => ({ entrance: 75 }))]) expect(isWebReadingCompositionRecipe({ ...recipe, targetTimeScales: value })).toBe(false);
  expect(isWebReadingCompositionRecipe({ ...recipe, mapping: "manual", assignments: [0, 0], targetTimeScales })).toBe(false); const ordered = { ...recipe, mapping: "ordered", indices: [0, 1], targetTimeScales: [{ entrance: 75 }, null] }; expect(isWebReadingCompositionRecipe(ordered)).toBe(true); expect(isWebReadingCompositionRecipe({ ...ordered, targetTimeScales })).toBe(false);
});
it("accepts optional complete time ratios while rejecting unknown, fractional and out-of-range settings without changing legacy recipes", () => {
  const timeScale = { offsets: 50, entrance: 75, hold: 200, exit: 125 }; expect(isWebReadingCompositionRecipe(recipe)).toBe(true); expect(isWebReadingCompositionRecipe({ ...recipe, timeScale })).toBe(true);
  for (const value of [undefined, null, [], {}, { ...timeScale, offsets: 49 }, { ...timeScale, exit: 201 }, { ...timeScale, hold: 100.5 }, { ...timeScale, entrance: "75" }, { ...timeScale, extra: 100 }, { offsets: 100, entrance: 100, hold: 100 }]) expect(isWebReadingCompositionRecipe({ ...recipe, timeScale: value })).toBe(false);
});
it("accepts bounded positional manual patterns and rejects sparse, unselected or entirely kept assignments", () => {
  const manual = { ...recipe, mapping: "manual", indices: [0, 2], assignments: [2, null, 0, 2] }; expect(isWebReadingCompositionRecipe(manual)).toBe(true); expect(isWebReadingCompositionRecipe({ ...manual, indices: [23], assignments: [23, null] })).toBe(true);
  for (const assignments of [[], [null], [1], [-1], [24], [.5], ["0"], new Array(1), [undefined], Array.from({ length: 25 }, () => 0)]) expect(isWebReadingCompositionRecipe({ ...manual, assignments })).toBe(false);
  expect(isWebReadingCompositionRecipe({ ...manual, targets: ["target"] })).toBe(false); expect(isWebReadingCompositionRecipe({ ...recipe, assignments: [0] })).toBe(false); expect(isWebReadingCompositionRecipe({ ...manual, assignments: undefined })).toBe(false);
});
it("validates optional bounded recipes only on composition presets and preserves old libraries", () => {
  const preset = { id: "readingfx_source", name: "来源", kind: "composition", value: { version: 1, groups: [{ offset: 0, style: { duration: 500 } }] } };
  expect(isWebReadingEffectPresets([preset])).toBe(true); expect(isWebReadingEffectPresets([{ ...preset, recipes: [recipe] }])).toBe(true); expect(isWebReadingEffectPresets([{ ...preset, recipes: [] }])).toBe(true);
  expect(isWebReadingEffectPresets([{ ...preset, kind: "part", value: { duration: 500 }, recipes: [recipe] }])).toBe(false); expect(isWebReadingEffectPresets([{ ...preset, recipes: [recipe], extra: true }])).toBe(false);
  expect(isWebReadingCompositionRecipes([recipe, { ...recipe, id: "readingrecipe_other" }])).toBe(false); expect(isWebReadingCompositionRecipes([recipe, { ...recipe, name: "另一个" }])).toBe(false); expect(isWebReadingCompositionRecipes(Array.from({ length: 13 }, (_, i) => ({ ...recipe, id: `readingrecipe_${i}`, name: `配方${i}` })))).toBe(false);
});
it("rejects unknown settings, bound targets, fixed starts and malformed modes while retaining inspectable stale source positions", () => {
  const insertion = { version: 1, id: "readingrecipe_insert", name: "插入字形", mode: "insert", indices: [0, 2], fields: ["font", "fontScale"], relative: true, position: "before", placement: "complete" };
  expect(isWebReadingCompositionRecipe(insertion)).toBe(true); expect(isWebReadingCompositionRecipe({ ...recipe, indices: [23] })).toBe(true); expect(isWebReadingCompositionRecipe({ ...recipe, fields: [], relative: true })).toBe(true);
  for (const value of [{ ...recipe, target: "正文" }, { ...recipe, references: ["原文"] }, { ...recipe, id: "invalid" }, { ...recipe, name: " " }, { ...recipe, name: "字".repeat(49) }, { ...recipe, version: 2 }, { ...recipe, indices: [] }, { ...recipe, indices: [0, 0] }, { ...recipe, indices: [24] }, { ...recipe, indices: [-1] }, { ...recipe, indices: [0.5] }, { ...recipe, indices: new Array(1) }, { ...recipe, fields: ["at"] }, { ...recipe, fields: ["unknown"] }, { ...recipe, fields: ["font", "font"] }, { ...recipe, fields: [] }, { ...recipe, relative: 1 }, { ...recipe, mapping: "all" }, { ...recipe, indices: [0, 1] }, { ...recipe, keepUnset: "true" }, { ...insertion, placement: "random" }, { ...insertion, position: "middle" }, { ...insertion, keepUnset: true }]) expect(isWebReadingCompositionRecipe(value)).toBe(false);
  expect(isWebReadingCompositionRecipes(new Array(1))).toBe(false);
});
it("round trips recipe metadata with native skins and font remapping without treating field names as assets", () => {
  const skin = { ...defaultWebPlayerSkin(), readingEffectPresets: [{ id: "readingfx_source", name: "来源", kind: "composition" as const, value: { version: 1 as const, groups: [{ offset: 0, style: { font: "asset:font_a" as const, duration: 500 } }] }, recipes: [recipe] }] };
  const decoded = JSON.parse(JSON.stringify(skin)); expect(isWebPlayerSkin(decoded)).toBe(true); expect(webPlayerSkinReferences(decoded)).toEqual(["font_a"]);
  const mapped = remapWebPlayerSkinReferences(decoded, id => `${id}_new`); expect(isWebPlayerSkin(mapped)).toBe(true); expect(webPlayerSkinReferences(mapped)).toEqual(["font_a_new"]); expect(mapped.readingEffectPresets?.[0]).toMatchObject({ recipes: [recipe] });
});
