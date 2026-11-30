import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, isWebLayoutComponentTemplates, isWebPlayerSkin, loadProject, readWebPlayerAppearance, remapWebPlayerSkinReferences, saveProject, webPlayerSkinReferences, type WebLayoutComponentTemplate } from "./index";

const template: WebLayoutComponentTemplate = { id: "component_1", name: "自己的按钮", surface: "title", component: { id: "layout_1", kind: "button", text: "出发", assetId: "", action: "start", fit: "contain", desktop: { anchor: "middle-center", x: 0, y: 0, width: 36, height: 12 }, mobile: null, appearance: { normal: { background: "#335566" }, hover: { background: "#557788" } } } };
it("preserves an optional component library through project serialization without changing story or legacy defaults", () => {
  const project = createProjectTemplate("组件库", "018f08d8-71a1-7bc2-a627-2f4a843ee437"), skin = { ...defaultWebPlayerSkin(), componentTemplates: [template] };
  expect(defaultWebPlayerSkin()).not.toHaveProperty("componentTemplates"); expect(isWebPlayerSkin(skin)).toBe(true);
  const saved = loadProject(saveProject(applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })));
  expect(readWebPlayerAppearance(saved)?.skin?.componentTemplates).toEqual([template]); expect(saved.scripts).toEqual(project.scripts);
});
it("rejects malformed, ambiguous and oversized template libraries using the real component validator", () => {
  for (const bad of [null, {}, [{ ...template, id: "bad" }], [{ ...template, name: " " }], [{ ...template, extra: true }], [{ ...template, surface: "unknown" }], [{ ...template, surface: "reading" }], [{ ...template, component: { ...template.component, appearance: { normal: { color: "url(evil)" } } } }], [template, template], [template, { ...template, id: "component_2", name: ` ${template.name} ` }], Array.from({ length: 25 }, (_, n) => ({ ...template, id: `component_${n}`, name: `${n}` }))]) expect(isWebLayoutComponentTemplates(bad)).toBe(false);
  expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), componentTemplates: [template], unknownLibrary: [] })).toBe(false);
});
it("tracks template-only images and remaps them through the same authority as placed components", () => {
  const image = { ...template, component: { ...template.component, kind: "image" as const, assetId: "picture", action: "preferences" as const, appearance: { normal: { radius: 16 } } } };
  const skin = { ...defaultWebPlayerSkin(), componentTemplates: [image] };
  expect(webPlayerSkinReferences(skin)).toEqual(["picture"]);
  expect(remapWebPlayerSkinReferences(skin, id => `copy_${id}`).componentTemplates?.[0]?.component).toMatchObject({ assetId: "copy_picture", appearance: { normal: { radius: 16 } } });
  const fallback = remapWebPlayerSkinReferences(skin, () => ""); expect(webPlayerSkinReferences(fallback)).toEqual([]); expect(isWebPlayerSkin(fallback)).toBe(true);
  const project = createProjectTemplate("缺图", "018f08d8-71a1-7bc2-a627-2f4a843ee438");
  expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })).toThrow("图片");
});
