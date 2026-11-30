import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, isWebLayoutComponent, loadProject, readWebPlayerAppearance, remapWebLayoutComponentResources, saveProject, type WebLayoutComponent } from "./index";

const row: WebLayoutComponent = { id: "layout_1", kind: "button", text: "自己的入口", action: "start", fit: "contain", assetId: "", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null };
const motion = { entrance: defaultWebLayoutMotionCue("entrance", "rise"), emphasis: defaultWebLayoutMotionCue("emphasis", "pulse"), hover: defaultWebLayoutMotionCue("hover", "glow"), exit: defaultWebLayoutMotionCue("exit", "fade-out") };
it("validates trigger, stop and retrigger combinations without allowing interactive rules on inert objects", () => {
  const emphasis = motion.emphasis, click = defaultWebLayoutMotionCue("click", "press");
  for (const cue of [{ ...emphasis, trigger: "appear", stopOn: "click" }, { ...emphasis, trigger: "hover" }, { ...emphasis, trigger: "click", stopOn: "leave", retrigger: "toggle" }]) expect(isWebLayoutComponent({ ...row, motion: { emphasis: cue } }, "title")).toBe(true);
  for (const cue of [{ ...emphasis, trigger: "script" }, { ...emphasis, trigger: "click", stopOn: "click" }, { ...emphasis, stopOn: false }, { ...emphasis, retrigger: "ignore" }, { ...emphasis, trigger: "hover", retrigger: "toggle" }]) expect(isWebLayoutComponent({ ...row, motion: { emphasis: cue } }, "title")).toBe(false);
  for (const phase of ["entrance", "hover", "exit"] as const) expect(isWebLayoutComponent({ ...row, motion: { [phase]: { ...motion[phase], trigger: "click" } } }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...row, motion: { click: { ...click, retrigger: "ignore" } } }, "title")).toBe(true);
  expect(isWebLayoutComponent({ ...row, motion: { click: { ...click, retrigger: "toggle" } } }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...row, motion: { click: { ...click, retrigger: ["ignore"] } } }, "title")).toBe(false);
  for (const kind of ["text", "image"]) expect(isWebLayoutComponent({ ...row, kind, motion: { emphasis: { ...emphasis, trigger: "hover" } } }, "title")).toBe(false);
});
it("round trips interaction policies in both an instance and template while retaining unrelated project content", () => {
  const controlled = { ...motion, emphasis: { ...motion.emphasis, loop: true, trigger: "click" as const, retrigger: "toggle" as const }, click: { ...defaultWebLayoutMotionCue("click", "press"), retrigger: "ignore" as const } };
  const base = createProjectTemplate("触发与停止", "018f08d8-71a1-7bc2-a627-2f4a843ee480");
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [{ ...row, motion: controlled }] } }, componentTemplates: [{ id: "component_1", name: "触发按钮", surface: "title", component: { ...row, motion: controlled } }] } });
  const restored = loadProject(saveProject(project)), skin = readWebPlayerAppearance(restored)!.skin!;
  expect(skin.layout!.title.components[0]!.motion).toEqual(controlled); expect(skin.componentTemplates![0]!.component.motion).toEqual(controlled); expect(restored.scripts).toEqual(base.scripts);
});
it("supports finite exits on every component kind and rejects loop, wrong phase presets and extra keys", () => {
  for (const kind of ["button", "text", "image"] as const) expect(isWebLayoutComponent({ ...row, kind, motion: { exit: motion.exit } }, "title")).toBe(true);
  for (const exit of [{ ...motion.exit, loop: true }, { ...motion.exit, repeats: 2 }, { ...motion.exit, preset: "rise" }, { ...motion.exit, waitForAction: true }]) expect(isWebLayoutComponent({ ...row, motion: { exit } }, "title")).toBe(false);
});
it("round trips optional component motion and its independent template through a real project", () => {
  const base = createProjectTemplate("动效", "018f08d8-71a1-7bc2-a627-2f4a843ee444");
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [{ ...row, motion }] } }, componentTemplates: [{ id: "component_1", name: "动效按钮", surface: "title", component: { ...row, motion } }] } });
  const skin = readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!;
  expect(skin.layout!.title.components[0]!.motion).toEqual(motion); expect(skin.componentTemplates![0]!.component.motion).toEqual(motion); expect(isWebLayoutComponent(row, "title")).toBe(true);
});
it("rejects unknown stages, phase-incompatible effects, unbounded timing and hover on inert text", () => {
  const entrance = motion.entrance;
  for (const invalid of [{ click: entrance }, { entrance: { ...entrance, preset: "pulse" } }, { entrance: { ...entrance, duration: Infinity } }, { entrance: { ...entrance, duration: 99 } }, { entrance: { ...entrance, delay: 5001 } }, { entrance: { ...entrance, strength: NaN } }, { entrance: { ...entrance, repeats: 2 } }, { emphasis: { ...motion.emphasis, repeats: 6 } }, { entrance: { ...entrance, easing: "url(x)" } }, { entrance: { ...entrance, script: "x" } }]) expect(isWebLayoutComponent({ ...row, motion: invalid }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...row, kind: "text", motion: { hover: motion.hover } }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...row, kind: "image", motion: { entrance } }, "title")).toBe(true);
});
it("keeps animation parameters intact when resource references are remapped", () => {
  const mapped = remapWebLayoutComponentResources({ ...row, motion, appearance: { normal: { font: "asset:font", imageAssetId: "image" } } }, id => `copy_${id}`);
  expect(mapped.motion).toEqual(motion); expect(mapped.appearance!.normal).toEqual({ font: "asset:copy_font", imageAssetId: "copy_image" });
});
it("preserves continuous emphasis and click feedback in the same component and template", () => {
  const extended = { ...motion, emphasis: { ...motion.emphasis, loop: true }, click: defaultWebLayoutMotionCue("click", "press") };
  const base = createProjectTemplate("持续循环", "018f08d8-71a1-7bc2-a627-2f4a843ee470"), project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), componentTemplates: [{ id: "component_1", name: "循环按钮", surface: "title", component: { ...row, motion: extended } }] } });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!.componentTemplates![0]!.component.motion).toEqual(extended);
  expect(remapWebLayoutComponentResources({ ...row, motion: extended }, id => id).motion).toEqual(extended);
  expect(isWebLayoutComponent({ ...row, kind: "text", motion: { emphasis: extended.emphasis } }, "title")).toBe(true);
});
it("bounds repetition and restricts loop and click fields to their supported phases and objects", () => {
  const click = defaultWebLayoutMotionCue("click", "press");
  for (const invalid of [{ entrance: { ...motion.entrance, loop: true } }, { hover: { ...motion.hover, loop: false } }, { click: { ...click, loop: true } }, { emphasis: { ...motion.emphasis, loop: "forever" } }, { emphasis: { ...motion.emphasis, loop: true, repeats: Infinity } }, { click: { ...click, repeats: 2 } }, { click: { ...click, script: "run()" } }]) expect(isWebLayoutComponent({ ...row, motion: invalid }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...row, kind: "text", motion: { click } }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...row, kind: "image", motion: { click } }, "title")).toBe(false);
});
