import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, isWebLayoutComponentMotion, loadProject, readWebPlayerAppearance, saveProject, webLayoutMotionCycleDuration, webLayoutMotionEffects, type WebLayoutMotionCue } from "./index";

const base = defaultWebLayoutMotionCue("emphasis", "pulse"), glow = { ...webLayoutMotionEffects(defaultWebLayoutMotionCue("emphasis", "glow"), "emphasis")[0]!, id: "effect_2", duration: 1400, delay: 100, repeats: 1 };
const group: WebLayoutMotionCue = { ...base, mode: "parallel", effectId: "effect_1", effectName: "呼吸", effectEnabled: true, effects: [glow], loop: true, trigger: "click", retrigger: "toggle" };
it("accepts complete compositions and rejects partial, duplicate, nested or oversized definitions", () => {
  expect(isWebLayoutComponentMotion({ emphasis: group }, true)).toBe(true);
  for (const patch of [{ mode: undefined }, { effectName: " " }, { effectEnabled: "true" }, { effects: [{ ...glow, id: "effect_1" }] }, { effects: [{ ...glow, loop: true }] }, { effects: [{ ...glow, preset: "fade-out" }] }, { effects: Array.from({ length: 8 }, (_, i) => ({ ...glow, id: `effect_${i + 2}` })) }]) expect(isWebLayoutComponentMotion({ emphasis: { ...group, ...patch } }, true)).toBe(false);
  expect(isWebLayoutComponentMotion({ emphasis: { ...base, mode: "parallel" } }, true)).toBe(false);
  expect(isWebLayoutComponentMotion({ emphasis: group }, false)).toBe(false);
});
it("computes each finite cycle from enabled effects, including repeats and delay", () => {
  expect(webLayoutMotionCycleDuration(group, "emphasis")).toBe(2000);
  expect(webLayoutMotionCycleDuration({ ...group, mode: "sequence" }, "emphasis")).toBe(3500);
  expect(webLayoutMotionCycleDuration({ ...group, effectEnabled: false }, "emphasis")).toBe(1500);
  expect(webLayoutMotionCycleDuration({ ...group, effectEnabled: false, effects: [{ ...glow, enabled: false }] }, "emphasis")).toBe(0);
  expect(webLayoutMotionCycleDuration({ ...base, loop: true }, "emphasis")).toBe(1100);
});
it("round trips ordered effects and policies on placed objects and templates", () => {
  const baseProject = createProjectTemplate("组合动效", "018f08d8-71a1-7bc2-a627-2f4a843ee485");
  const component = { id: "layout_1", kind: "button" as const, text: "阅读", action: "start" as const, assetId: "", fit: "contain" as const, desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { emphasis: group } };
  const project = applyWebPlayerAppearance(baseProject, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } }, componentTemplates: [{ id: "component_1", name: "组合入口", surface: "title", component }] } });
  const saved = loadProject(saveProject(project)), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.layout!.title.components[0]!.motion!.emphasis).toEqual(group); expect(skin.componentTemplates![0]!.component.motion!.emphasis).toEqual(group); expect(saved.scripts).toEqual(baseProject.scripts);
});
