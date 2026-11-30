import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMotionCue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, isWebLayoutMotionBundles, isWebPlayerSkin, loadProject, readWebPlayerAppearance, remapWebPlayerSkinReferences, saveProject, webPlayerSkinReferences } from "./index";
const bundle = { id: "motionbundle_test", name: "轻盈搭配", motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise"), click: defaultWebLayoutMotionCue("click", "press"), exit: defaultWebLayoutMotionCue("exit", "shrink") } };
it("validates independent visual phase bundles, strict metadata, policies, limits and duplicate names", () => {
  expect(isWebLayoutMotionBundles([bundle])).toBe(true);
  for (const patch of [{ id: "motion_1" }, { name: " " }, { motion: {} }, { extra: true }, { motion: { entrance: { ...bundle.motion.entrance, duration: 99 } } }, { motion: { click: bundle.motion.entrance } }]) expect(isWebLayoutMotionBundles([{ ...bundle, ...patch }])).toBe(false);
  for (const policy of ["loop", "trigger", "stopOn", "retrigger", "condition"]) expect(isWebLayoutMotionBundles([{ ...bundle, motion: { emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), [policy]: policy === "loop" ? false : "appear" } } }])).toBe(false);
  expect(isWebLayoutMotionBundles([bundle, { ...bundle, id: "motionbundle_next", name: " 轻盈搭配 " }])).toBe(false); expect(isWebLayoutMotionBundles(Array.from({ length: 33 }, (_, i) => ({ ...bundle, id: `motionbundle_${i}`, name: `搭配${i}` })))).toBe(false); expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), motionBundles: null })).toBe(false);
});
it("round trips a library-only skin and ordinary project while keeping all existing resources and story content", () => {
  const project = createProjectTemplate("阶段套装", "018f08d8-71a1-7bc2-a627-2f4a843ee575"), skin = { ...defaultWebPlayerSkin(), libraryOnly: "native" as const, motionPresets: [{ id: "motion_one", name: "单阶段", phase: "click" as const, cue: bundle.motion.click }], motionBundles: [bundle] };
  expect(isWebPlayerSkin(skin)).toBe(true); expect(remapWebPlayerSkinReferences(skin, id => id + "_new").motionBundles).toEqual([bundle]); expect(webPlayerSkinReferences(skin)).toEqual([]);
  const reopened = loadProject(saveProject(applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin }))); expect(readWebPlayerAppearance(reopened)!.skin).toEqual(skin); expect(reopened.scripts).toEqual(project.scripts);
});
