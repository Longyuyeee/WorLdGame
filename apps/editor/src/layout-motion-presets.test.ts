import { expect, it } from "vitest";
import { createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPlayerSkin, isWebLayoutMotionTemplates, webLayoutMotionEffects, type WebLayoutMotionTemplate } from "@world-studio/project-domain";
import { applyMotionPreset, BUILTIN_MOTION_PRESETS, motionPresetUnavailable, saveMotionPreset } from "./layout-motion-presets";
import { exportPlayerSkinPreset, importPlayerSkinPreset } from "./player-skin-preset";
const source = BUILTIN_MOTION_PRESETS.find(row => row.phase === "emphasis")!;
it("saves independent visual snapshots, handles duplicate names explicitly and preserves component-only libraries in skin files", () => {
  const controlled = { ...source.cue, loop: true, trigger: "click" as const, retrigger: "toggle" as const, stopOn: "leave" as const };
  const saved = saveMotionPreset([], "emphasis", controlled, " 暖光 ", "copy"); expect(saved.preset.name).toBe("暖光");
  for (const key of ["loop", "trigger", "stopOn", "retrigger"]) expect(saved.preset.cue).not.toHaveProperty(key);
  expect(saved.preset.cue.effects).not.toBe(controlled.effects); expect(isWebLayoutMotionTemplates(BUILTIN_MOTION_PRESETS)).toBe(true);
  const copied = saveMotionPreset(saved.library, "emphasis", controlled, "暖光", "copy"); expect(copied.library.map(row => row.name)).toEqual(["暖光", "暖光 · 副本"]);
  expect(saveMotionPreset(copied.library, "emphasis", controlled, "暖光", "replace").library).toHaveLength(2);
  const project = createProjectTemplate("预设", "018f08d8-71a1-7bc2-a627-2f4a843ee491"), appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), libraryOnly: "native" as const, motionPresets: saved.library } };
  const portable = exportPlayerSkinPreset(project, appearance, "预设库"); expect(importPlayerSkinPreset(portable, project, DEFAULT_WEB_PLAYER_APPEARANCE).appearance.skin!.motionPresets).toEqual(saved.library);
});
it("reuses a compatible cross-phase group while retaining target policy and assigns fresh IDs on append", () => {
  const target = { ...defaultWebLayoutMotionCue("click", "press"), retrigger: "ignore" as const };
  expect(motionPresetUnavailable(source, "click")).toBe("");
  const next = applyMotionPreset(target, "click", source, "append"), rows = webLayoutMotionEffects(next, "click");
  expect(rows.map(row => row.preset)).toEqual(["press", "pulse", "glow"]); expect(new Set(rows.map(row => row.id)).size).toBe(3); expect(next.retrigger).toBe("ignore"); expect(target).not.toHaveProperty("mode");
  const emph = { ...source.cue, loop: true, trigger: "click" as const, retrigger: "toggle" as const };
  const replaced = applyMotionPreset(emph, "emphasis", source, "replace"); expect(replaced).toMatchObject({ loop: true, trigger: "click", retrigger: "toggle" }); expect(replaced).not.toHaveProperty("stopOn");
  const single: WebLayoutMotionTemplate = { id: "motion_one", name: "柔光单项", phase: "click", cue: defaultWebLayoutMotionCue("click", "glow") };
  const partial = applyMotionPreset(next, "click", single, "selected", rows[1]!.id); expect(webLayoutMotionEffects(partial, "click")[1]).toMatchObject({ id: rows[1]!.id, preset: "glow" }); expect(partial.effects![1]).toEqual(next.effects![1]); expect(partial.retrigger).toBe("ignore");
});
it("rejects incompatible phases, oversized append and ambiguous selected replacement without mutating targets", () => {
  expect(() => applyMotionPreset(undefined, "exit", source, "replace")).toThrow("不支持");
  const many = { ...source.cue, effects: Array.from({ length: 7 }, (_, n) => ({ ...source.cue.effects![0]!, id: `effect_${n + 2}` })) }, before = JSON.stringify(many);
  expect(() => applyMotionPreset(many, "emphasis", source, "append")).toThrow("最多 8"); expect(JSON.stringify(many)).toBe(before);
  expect(() => applyMotionPreset(source.cue, "emphasis", source, "selected", "effect_1")).toThrow("单项");
  expect(() => saveMotionPreset([], "emphasis", { ...source.cue, duration: 99 }, "坏参数", "copy")).toThrow("修正");
});
