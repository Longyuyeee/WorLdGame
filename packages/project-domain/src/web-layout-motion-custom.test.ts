import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, isWebLayoutComponentMotion, loadProject, readWebPlayerAppearance, saveProject, webLayoutMotionEffects, webLayoutMotionWithEffects, withWebLayoutMotionPreset, type WebLayoutMotionCue } from "./index";

const cue: WebLayoutMotionCue = { ...defaultWebLayoutMotionCue("entrance", "custom"), finish: "hold", custom: { path: "once", tracks: { x: { from: -12, to: 6 }, y: { from: 8, to: 0 }, scale: { from: 80, to: 110 }, rotate: { from: -10, to: 0 }, opacity: { from: 0, to: 90 }, brightness: { from: 100, to: 120 } } } };
it("strictly validates bounded custom values, paths, finish behavior and allowlisted easing", () => {
  expect(isWebLayoutComponentMotion({ entrance: cue }, true)).toBe(true);
  for (const custom of [{ path: ["once"], tracks: cue.custom!.tracks }, { ...cue.custom, path: "script" }, { ...cue.custom, tracks: {} }, { ...cue.custom, tracks: { x: { from: 0, to: 201 } } }, { ...cue.custom, tracks: { opacity: { from: 0, to: Infinity } } }, { ...cue.custom, tracks: { scale: { from: 0, to: 100 } } }, { ...cue.custom, tracks: { rotate: { from: 0, to: 721 } } }, { ...cue.custom, tracks: { x: { from: 0, to: 5, script: true } } }, { ...cue.custom, tracks: { css: { from: 0, to: 100 } } }]) expect(isWebLayoutComponentMotion({ entrance: { ...cue, custom } }, true)).toBe(false);
  for (const patch of [{ custom: undefined }, { finish: "forever" }, { easing: "steps(99,end)" }, { preset: "rise" }]) expect(isWebLayoutComponentMotion({ entrance: { ...cue, ...patch } }, true)).toBe(false);
  expect(isWebLayoutComponentMotion({ entrance: { ...cue, easing: "cubic-bezier(0.34,1.56,0.64,1)" } }, false)).toBe(true);
});
it("drops stale primary fields on promotion and preset changes while preserving independent phase policy", () => {
  const group = { ...cue, mode: "parallel" as const, effectId: "effect_1", effectName: "移入", effectEnabled: true, effects: [] }, plain = { ...webLayoutMotionEffects(defaultWebLayoutMotionCue("entrance", "rise"), "entrance")[0]!, id: "effect_2" };
  const next = webLayoutMotionWithEffects(group, [plain])!; expect(next).not.toHaveProperty("custom"); expect(next).not.toHaveProperty("finish"); expect(next.effectId).toBe("effect_2");
  const changed = withWebLayoutMotionPreset(cue, "entrance", "rise"); expect(changed).not.toHaveProperty("custom"); expect(changed.finish).toBe("hold"); expect(withWebLayoutMotionPreset(changed, "entrance", "custom").custom).toBeDefined();
});
it("round trips custom and held effects through project, component templates and visual presets", () => {
  const base = createProjectTemplate("自定属性", "018f08d8-71a1-7bc2-a627-2f4a843ee500"), component = { id: "layout_1", kind: "button" as const, text: "入口", action: "preferences" as const, assetId: "", fit: "contain" as const, desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { entrance: cue } };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } }, componentTemplates: [{ id: "component_1", name: "入场", surface: "title", component }], motionPresets: [{ id: "motion_1", name: "位移旋转", phase: "entrance", cue }] } });
  const restored = loadProject(saveProject(project)), skin = readWebPlayerAppearance(restored)!.skin!; expect(skin.layout!.title.components[0]).toEqual(component); expect(skin.componentTemplates![0]!.component).toEqual(component); expect(skin.motionPresets![0]!.cue).toEqual(cue); expect(restored.scripts).toEqual(base.scripts);
});
it("accepts optional bounded origins while retaining legacy customs and rejects malformed or nonfinite origins",()=>{
 expect(isWebLayoutComponentMotion({entrance:cue},true)).toBe(true);
 for(const origin of [{x:0,y:100},{x:25.125,y:50}])expect(isWebLayoutComponentMotion({entrance:{...cue,custom:{...cue.custom,origin}}},true)).toBe(true);
 for(const origin of [undefined,null,[],{x:0},{x:0,y:101},{x:-1,y:50},{x:NaN,y:50},{x:Infinity,y:50},{x:50,y:50,z:0}])expect(isWebLayoutComponentMotion({entrance:{...cue,custom:{...cue.custom,origin}}},true)).toBe(false);
});
