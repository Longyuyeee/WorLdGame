import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, effectiveWebLayoutComponentImage, isWebLayoutComponent, loadProject, readWebPlayerAppearance, remapWebPlayerSkinReferences, saveProject, webPlayerSkinImageReferences, webPlayerSkinReferences, type WebLayoutComponent } from "./index";

const frame = { enabled: true, top: 4, right: 4, bottom: 4, left: 4 };
const component: WebLayoutComponent = { id: "layout_1", name: "自己的入口", kind: "button", text: "走进故事", action: "start", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { font: "asset:font", imageAssetId: "normal", imageFit: "stretch", frame }, selected: { imageAssetId: "hover", font: "asset:font" }, hover: { imageAssetId: "hover" }, pressed: { imageAssetId: "" }, disabled: { font: "serif", opacity: 40 } } };
const base = () => createProjectTemplate("组件素材", "018f08d8-71a1-7bc2-a627-2f4a843ee441");
const assets = ["font", "normal", "hover"].map(assetId => ({ assetId, displayName: assetId, kind: assetId === "font" ? "font" : "cg", source: { mimeType: assetId === "font" ? "font/woff2" : "image/png", byteLength: 100 }, assetIndexMetadata: { inspection: { status: "pass", width: 32, height: 32 } } }));
const skin = () => ({ ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } }, componentTemplates: [{ id: "component_1", name: "入口模板", surface: "title" as const, component }] });
it("preserves fonts, all state images and slices through project save and reference remapping including template-only resources", () => {
  const project = base(), value = skin(), saved = loadProject(saveProject(applyWebPlayerAppearance({ ...project, assets: { ...project.assets, assets } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: value })));
  expect(readWebPlayerAppearance(saved)?.skin).toEqual(value); expect(saved.scripts).toEqual(project.scripts);
  expect(webPlayerSkinImageReferences(value)).toEqual(["normal", "hover"]); expect(webPlayerSkinReferences(value)).toEqual(["normal", "hover", "font"]);
  const mapped = remapWebPlayerSkinReferences(value, id => `copy_${id}`); expect(mapped.layout!.title.components[0]?.appearance?.normal).toMatchObject({ font: "asset:copy_font", imageAssetId: "copy_normal", frame });
  expect(mapped.componentTemplates?.[0]?.component.appearance?.hover?.imageAssetId).toBe("copy_hover");
  const fallback = remapWebPlayerSkinReferences(value, () => ""); expect(webPlayerSkinReferences(fallback)).toEqual([]); expect(fallback.componentTemplates?.[0]?.component.appearance?.normal?.font).toBe("sans"); expect(fallback.layout!.title.components[0]?.appearance?.pressed?.imageAssetId).toBe("");
});
it("distinguishes inherited pictures, explicit none, local frames and global frames", () => {
  expect(effectiveWebLayoutComponentImage(component, "hover")).toMatchObject({ assetId: "hover", frame });
  expect(effectiveWebLayoutComponentImage(component, "disabled")).toMatchObject({ assetId: "normal", frame });
  expect(effectiveWebLayoutComponentImage(component, "pressed")).toMatchObject({ assetId: "", frame });
  const global = { ...component, appearance: { hover: { imageAssetId: "hover" } } };
  expect(effectiveWebLayoutComponentImage(global, "normal", { normal: "global" }, frame)).toMatchObject({ assetId: "global", frame });
  expect(effectiveWebLayoutComponentImage(global, "hover", { normal: "global" }, frame).frame.enabled).toBe(false);
});
it("rejects URLs, arbitrary font declarations, malformed slices and non-button picture properties", () => {
  for (const style of [{ font: "url(evil)" }, { font: "asset:bad id" }, { imageAssetId: "https://evil/image.png" }, { imageFit: "repeat" }, { frame: { ...frame, left: 65 } }, { frame: { ...frame, top: .5 } }, { frame: { ...frame, extra: 1 } }]) expect(isWebLayoutComponent({ ...component, appearance: { normal: style } }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...component, kind: "text", appearance: { normal: { imageAssetId: "normal" } } }, "title")).toBe(false);
  expect(isWebLayoutComponent({ ...component, kind: "image", appearance: { normal: { font: "serif" } } }, "title")).toBe(false);
});
it("validates font availability and the effective slice against every state image, including inherited normal slices", () => {
  const project = base(), value = skin();
  expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: value })).toThrow("字体");
  const withSmallHover = { ...project, assets: { ...project.assets, assets: assets.map(row => row.assetId === "hover" ? { ...row, assetIndexMetadata: { inspection: { status: "pass", width: 6, height: 6 } } } : row) } };
  expect(() => applyWebPlayerAppearance(withSmallHover, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: value })).toThrow("选中状态九宫格");
});
