import { expect, it } from "vitest";
import { isWebReadingCurveFragment, isWebReadingEffectPresets, createProjectTemplate, applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, readWebPlayerAppearance, saveProject, loadProject, webPlayerSkinReferences, remapWebPlayerSkinReferences } from "./index";
const value = { version: 1 as const, profile: [{ at: 0, weight: 140 }, { at: 250, weight: 180 }, { at: 1000, weight: 150 }], profileInterpolation: "ease-in" as const };
it("strictly validates normalized curve fragments, version, bounded nodes and optional interpolation", () => {
  expect(isWebReadingCurveFragment(value)).toBe(true);
  const { profileInterpolation: _, ...linear } = value; expect(isWebReadingCurveFragment(linear)).toBe(true);
  for (const bad of [null, [], { ...value, version: 2 }, { ...value, extra: 1 }, { ...value, profileInterpolation: undefined }, { ...value, profileInterpolation: "unknown" }, { ...value, profile: [{ at: 1, weight: 100 }, { at: 1000, weight: 100 }] }, { ...value, profile: [{ at: 0, weight: 201 }, { at: 1000, weight: 100 }] }, { ...value, profile: [{ at: 0, weight: 100 }, { at: 0, weight: 100 }, { at: 1000, weight: 100 }] }]) expect(isWebReadingCurveFragment(bad)).toBe(false);
});
it("round trips independent curve resources alongside old preset kinds without activating them or changing content", () => {
  const base = createProjectTemplate("曲线资源", "curve-fragment-roundtrip"), presets = [{ id: "readingfx_old", name: "旧片段", kind: "part" as const, value: { fontScale: 125 } }, { id: "readingfx_curve", name: "局部强调", kind: "curve" as const, value }], skin = { ...defaultWebPlayerSkin(), libraryOnly: "native" as const, readingEffectPresets: presets };
  expect(isWebReadingEffectPresets(presets)).toBe(true); expect(webPlayerSkinReferences(skin)).toEqual([]); expect(remapWebPlayerSkinReferences(skin, id => `new_${id}`).readingEffectPresets).toEqual(presets);
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin }), saved = loadProject(saveProject(project)); expect(readWebPlayerAppearance(saved)!.skin!.readingEffectPresets).toEqual(presets); expect(saved.scripts).toEqual(base.scripts); expect(readWebPlayerAppearance(saved)!.skin!.readingObjects).toBeUndefined();
  expect(isWebReadingEffectPresets([{ ...presets[1], segmentMethods: [] }])).toBe(false); expect(isWebReadingEffectPresets([{ ...presets[1], value: { ...value, version: 2 } }])).toBe(false);
});
