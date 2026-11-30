import { expect, it } from "vitest";
import { defaultWebPageLayout, isWebLayoutComponent } from "./web-player-layout";
import { defaultWebLayoutMeter as meter } from "./web-layout-meter";
import { isWebLayoutAppearanceStates, resolveWebLayoutAppearanceState, withWebLayoutAppearanceState, type WebLayoutAppearanceStates } from "./web-layout-appearance-states";
import { webLayoutComponentFontReferences, webLayoutComponentImageReferences, remapWebLayoutComponentResources } from "./web-layout-component-resources";
import type { WebLayoutComponent } from "./web-player-layout";
import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE } from "./web-player-appearance";
import { createProjectTemplate } from "./project-lifecycle";
import { defaultWebPlayerSkin } from "./web-player-skin";
import { defaultWebPlayerLayout } from "./web-player-layout";

const states: WebLayoutAppearanceStates = { rules: [{ id: "style_1", name: "高心意", when: { match: "all", rules: [{ variableId: "score", operator: "gte", value: 60 }] }, appearance: { normal: { color: "#ffbbaa", font: "asset:letter", imageAssetId: "heart" }, hover: { background: "#665544" } } }, { id: "style_2", name: "线索开启", when: { match: "all", rules: [{ variableId: "flag", operator: "eq", value: true }] }, appearance: { normal: { background: "#225544" } } }] };
const button: WebLayoutComponent = { id: "layout_1", kind: "button", text: "入口", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { background: "#112233", fontSize: 20 }, hover: { color: "#ffffff" }, disabled: { opacity: 35 } }, appearanceStates: states };
it("uses ordered first match and restores the default on unavailable inputs without mutating base styles", () => {
  expect(resolveWebLayoutAppearanceState(button, { score: 80, flag: true }).name).toBe("高心意");
  expect(resolveWebLayoutAppearanceState(button, { score: 10, flag: true }).name).toBe("线索开启");
  expect(resolveWebLayoutAppearanceState(button, { flag: true })).toMatchObject({ name: "默认外观", invalid: true });
  expect(resolveWebLayoutAppearanceState(button, { score: "80", flag: true }).invalid).toBe(true);
  expect(withWebLayoutAppearanceState(button, { score: 0, flag: false })).toBe(button);
  expect(withWebLayoutAppearanceState(button, { score: 80, flag: true }).appearance).toEqual({ normal: { ...button.appearance!.normal, ...states.rules[0]!.appearance.normal }, hover: { color: "#ffffff", background: "#665544" }, disabled: { opacity: 35 } });
  expect(button.appearance!.normal!.color).toBeUndefined();
});
it("strictly validates all kinds, rule limits, nested styles and meter-only overrides", () => {
  expect(isWebLayoutComponent(button, "title")).toBe(true);
  expect(isWebLayoutComponent({ ...button, kind: "text" }, "title")).toBe(false);
  expect(isWebLayoutAppearanceStates({ rules: [] }, "button")).toBe(false);
  expect(isWebLayoutAppearanceStates({ ...states, extra: true }, "button")).toBe(false);
  expect(isWebLayoutAppearanceStates({ rules: [states.rules[0], states.rules[0]] }, "button")).toBe(false);
  for (const patch of [{ name: " " }, { appearance: { normal: { fontSize: 97 } } }, { meterStyle: { fill: "#aabbcc" } }, { when: { match: "all", rules: [] } }, { extra: true }]) expect(isWebLayoutAppearanceStates({ rules: [{ ...states.rules[0], ...patch }] }, "button")).toBe(false);
  const many = Array.from({ length: 8 }, (_, i) => ({ ...states.rules[0]!, id: `style_${i + 1}` })); expect(isWebLayoutAppearanceStates({ rules: many }, "button")).toBe(true); expect(isWebLayoutAppearanceStates({ rules: [...many, { ...many[0], id: "style_9" }] }, "button")).toBe(false);
  const rule = { ...states.rules[1]!, meterStyle: { fill: "#ccaa88", radius: 60 } };
  expect(isWebLayoutAppearanceStates({ rules: [rule] }, "meter")).toBe(true);
  expect(isWebLayoutAppearanceStates({ rules: [{ ...rule, meterStyle: { min: 3 } }] }, "meter")).toBe(false);
  expect(isWebLayoutAppearanceStates({ rules: [{ ...rule, meterStyle: { fill: "red" } }] }, "meter")).toBe(false);
  const component = { ...button, kind: "meter" as const, appearanceStates: { rules: [rule] }, meter: meter("score") };
  const resolved = withWebLayoutAppearanceState(component, { flag: true }); expect(resolved.meter).toEqual({ ...component.meter, fill: "#ccaa88", radius: 60 });
});
it("collects and remaps resources present only in conditional styles while preserving their rules", () => {
  expect(webLayoutComponentFontReferences(button)).toEqual(["letter"]); expect(webLayoutComponentImageReferences(button)).toEqual(["heart"]);
  const result = remapWebLayoutComponentResources(button, id => `mapped_${id}`);
  expect(result.appearanceStates!.rules[0]!.appearance.normal).toMatchObject({ font: "asset:mapped_letter", imageAssetId: "mapped_heart" }); expect(result.appearanceStates!.rules[0]!.when).toEqual(states.rules[0]!.when);
  const fallback = remapWebLayoutComponentResources(button, () => ""); expect(fallback.appearanceStates!.rules[0]!.appearance.normal).toMatchObject({ font: "sans", imageAssetId: "" });
});
it("checks conditional-only font availability and inherited frames against conditional-only art", () => {
  const base = createProjectTemplate("状态素材", "appearance-resources"), component: WebLayoutComponent = { ...button, appearance: { normal: { frame: { enabled: true, top: 4, right: 4, bottom: 4, left: 4 } } } }, skin = { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } } };
  expect(() => applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })).toThrow("字体");
  const assets = ["letter", "heart"].map(assetId => ({ assetId, displayName: assetId, kind: assetId === "letter" ? "font" : "cg", source: { mimeType: assetId === "letter" ? "font/woff2" : "image/png", byteLength: 100 }, assetIndexMetadata: { inspection: { status: "pass", width: 6, height: 6 } } }));
  expect(() => applyWebPlayerAppearance({ ...base, assets: { ...base.assets, assets } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })).toThrow("九宫格");
});
