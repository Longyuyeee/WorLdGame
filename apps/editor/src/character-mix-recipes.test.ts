import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { BUILTIN_MOTION_PRESETS } from "./motion-presets";
import { newCharacterMix, composeCharacterMix } from "./character-motion-mixer";
import { extractCharacterMotionFragment } from "./character-motion-fragments";
import { copyCharacterMixRecipeName, exportCharacterMixRecipe, importCharacterMixRecipe, makeCharacterMixRecipe, readCharacterMixRecipes, takeCharacterMixRecipePhases, validateCharacterMixRecipe, writeCharacterMixRecipes, type CharacterMixRecipe } from "./character-mix-recipes";
const preset = (name: string) => BUILTIN_MOTION_PRESETS.find(p => p.name === name)!;
function recipe(): CharacterMixRecipe {
  const settings = newCharacterMix();
  return { name: "安心回应", base: preset("犹豫后轻声回应"), settings: { ...settings, phases: { ...settings.phases, reaction: { ...settings.phases.reaction, mode: "source", fragment: extractCharacterMotionFragment(preset("惊讶后安心微动").motion, "reaction", "安心来源"), speed: 125, amount: 60, mirrorX: true }, idle: { ...settings.phases.idle, speed: 200, amount: 80 } } } };
}
it("persists source snapshots and dials independently of baked presets and authored scripts", () => {
  const r = recipe(), p = createProjectTemplate("配方", "018f08d8-71a1-7bc2-a627-2f4a843ee155"), previous = JSON.stringify(r);
  const updated = writeCharacterMixRecipes(p, [r]), loaded = readCharacterMixRecipes(loadProject(saveProject(updated)))[0]!;
  expect(loaded).toEqual(r); expect(loaded.settings.phases.reaction.fragment?.motion.composition?.reaction?.duration).toBe(420);
  expect(composeCharacterMix(loaded.base.motion, loaded.previous, loaded.settings).composition?.reaction?.duration).toBe(336);
  expect(updated.scripts).toEqual(p.scripts); expect(p.ui.preservedFields?.characterMixRecipes).toBeUndefined(); expect(JSON.stringify(r)).toBe(previous);
  expect(importCharacterMixRecipe(exportCharacterMixRecipe(r))).toEqual(r);
});
it("strictly rejects unknown nested settings, mismatched phases, broken libraries and oversized imports", () => {
  const r = recipe(), text = JSON.parse(exportCharacterMixRecipe(r));
  text.recipe.settings.phases.reaction.code = "alert(1)"; expect(() => importCharacterMixRecipe(JSON.stringify(text))).toThrow("格式或参数");
  const wrong = { ...r, settings: { ...r.settings, phases: { ...r.settings.phases, entrance: r.settings.phases.reaction } } }; expect(validateCharacterMixRecipe(wrong)).toBe(false);
  expect(() => importCharacterMixRecipe(" ".repeat(131073))).toThrow("128KB"); expect(() => importCharacterMixRecipe("{}")).toThrow("格式或参数");
  const p = createProjectTemplate("配方", "018f08d8-71a1-7bc2-a627-2f4a843ee155");
  expect(() => writeCharacterMixRecipes(p, [r, r])).toThrow("32");
  expect(() => readCharacterMixRecipes({ ...p, ui: { ...p.ui, preservedFields: { characterMixRecipes: [{ nope: true }] } } })).toThrow("配方库无效");
  expect(copyCharacterMixRecipeName(r.name, [r, { ...r, name: "安心回应 · 变体1" }])).toBe("安心回应 · 变体2");
});
it("takes only chosen raw stages and their dials without applying speed or amplitude twice", () => {
  const source = recipe(), target: CharacterMixRecipe = { name: "招呼", base: preset("俏皮探身打招呼"), settings: newCharacterMix() }, before = JSON.stringify([source, target]);
  const next = takeCharacterMixRecipePhases(target, source, ["idle", "reaction"]), m = composeCharacterMix(next.base.motion, next.previous, next.settings);
  expect(m.duration).toBe(1600); expect(m.composition?.reaction?.duration).toBe(336);
  expect(m.composition?.reaction?.shape?.scale).toBe(1.033); expect(m.composition?.entrance).toEqual(target.base.motion.composition?.entrance);
  expect(next.settings.phases.reaction.speed).toBe(125); expect(next.settings.phases.reaction.amount).toBe(60);
  expect(next.settings.phases.reaction.fragment?.motion.composition?.reaction?.duration).toBe(420);
  expect(next.settings.phases.entrance).toEqual(target.settings.phases.entrance); expect(next.base).toEqual(target.base);
  expect(JSON.stringify([source, target])).toBe(before);
  expect(() => takeCharacterMixRecipePhases(target, source, [])).toThrow("至少");
});
it("keeps partial borrowing semantics, explicit phase modes and optional stage ordering", () => {
  const target: CharacterMixRecipe = { name: "招呼", base: preset("俏皮探身打招呼"), settings: newCharacterMix() }, r = recipe();
  const source = { ...r, settings: { ...r.settings, sequence: "together" as const, phases: { ...r.settings.phases, reaction: { ...r.settings.phases.reaction, content: "rhythm" as const }, entrance: { ...r.settings.phases.entrance, mode: "keep" as const, amount: NaN, speed: NaN } } } };
  const saved = makeCharacterMixRecipe(source); expect(saved.settings.phases.entrance).toMatchObject({ speed: 100, amount: 100 });
  const next = takeCharacterMixRecipePhases(target, saved, ["reaction", "entrance"], true), m = composeCharacterMix(next.base.motion, next.previous, next.settings);
  expect(m.composition?.reaction?.kind).toBe("shake"); // Rhythm was borrowed into the source's original reaction kind.
  expect(m.composition?.reaction?.duration).toBe(336); expect(m.phaseModes?.entrance).toBe("keep"); expect(m.composition?.sequence).toBe("together");
  expect(makeCharacterMixRecipe(next)).toEqual(next);
});
