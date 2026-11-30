import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createProjectTemplate, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, type WebLayoutComponent } from "@world-studio/project-domain";
import { usePlayerSkinFonts } from "./use-player-skin-fonts";
import { resolvePlayerTypographyV1 } from "./player-typography";
import { hasLayoutComponentImages, layoutComponentAppearance, layoutComponentImageStyle } from "./layout-component-appearance";
const row: WebLayoutComponent = { id: "layout_1", text: "自己的按钮", kind: "button", action: "start", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { font: "asset:a", imageAssetId: "normal", frame: { enabled: true, top: 4, right: 4, bottom: 4, left: 4 } }, hover: { font: "asset:b", imageAssetId: "hover" }, pressed: { imageAssetId: "" } } };
const previousFonts = Object.getOwnPropertyDescriptor(document, "fonts");
afterEach(() => { vi.unstubAllGlobals(); if (previousFonts) Object.defineProperty(document, "fonts", previousFonts); else Reflect.deleteProperty(document, "fonts"); });
function fixture() {
  const base = createProjectTemplate("字体", "018f08d8-71a1-7bc2-a627-2f4a843ee442"), assets = ["a", "b", "library_only"].map(assetId => ({ assetId, kind: "font" }));
  const project = { ...base, assets: { ...base.assets, assets } }, sources = assets.map(asset => ({ assetId: asset.assetId, displayName: asset.assetId, mimeType: "font/woff2", url: `blob:${asset.assetId}` }));
  const skin = { ...defaultWebPlayerSkin(), fonts: { body: "sans" as const, title: "inherit" as const, name: "inherit" as const, ui: "asset:a" as const }, layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } }, componentTemplates: [{ id: "component_1", name: "未放置模板", surface: "title" as const, component: { ...row, appearance: { normal: { font: "asset:library_only" as const } } } }] };
  const body = resolvePlayerTypographyV1("zh-CN", assets, sources, "sans"); return { project, sources, skin, body };
}
it("loads component state fonts once alongside roles, ignores unplaced templates and releases owned fonts", async () => {
  const fontSet = { add: vi.fn(), delete: vi.fn() }; Object.defineProperty(document, "fonts", { value: fontSet, configurable: true });
  const load = vi.fn(function(this: { family: string }) { return Promise.resolve(this); }); vi.stubGlobal("FontFace", class { constructor(readonly family: string) {} load = load; });
  const f = fixture(), view = renderHook(() => usePlayerSkinFonts(f.body, f.project, f.sources, f.skin));
  await waitFor(() => expect(fontSet.add).toHaveBeenCalledTimes(2)); expect(load).toHaveBeenCalledTimes(2);
  expect(view.result.current.componentVariables["--layout-font-a"]).toContain("WorldProjectFont_a"); expect(view.result.current.failedComponentFontIds).toEqual([]);
  expect(view.result.current.captureFonts).toHaveLength(2); view.unmount(); expect(fontSet.delete).toHaveBeenCalledTimes(2);
});
it("loads fonts used only by local phrase groups and leaves unused effect-library fonts unloaded", async () => {
  const fontSet = { add: vi.fn(), delete: vi.fn() }; Object.defineProperty(document, "fonts", { value: fontSet, configurable: true });
  const load = vi.fn(function(this: { family: string }) { return Promise.resolve(this); }); vi.stubGlobal("FontFace", class { constructor(readonly family: string) {} load = load; });
  const f = fixture(), skin = { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: { effect: "instant" as const, interval: 40, duration: 200, phrases: [{ id: "revealphrase_font", enabled: true, match: "all" as const, parts: [{ text: "月光", value: { font: "asset:a" as const } }] }] } } }, readingEffectPresets: [{ id: "readingfx_unused", name: "尚未使用", kind: "part" as const, value: { font: "asset:library_only" as const } }] };
  const view = renderHook(() => usePlayerSkinFonts(f.body, f.project, f.sources, skin)); await waitFor(() => expect(fontSet.add).toHaveBeenCalledTimes(1)); expect(load).toHaveBeenCalledTimes(1); expect(view.result.current.componentVariables["--layout-font-a"]).toContain("WorldProjectFont_a"); expect(view.result.current.componentVariables["--layout-font-library_only"]).toBeUndefined(); view.unmount(); expect(fontSet.delete).toHaveBeenCalledTimes(1);
});
it("reports component font failure with readable fallback and ignores late loads after unmount", async () => {
  const fontSet = { add: vi.fn(), delete: vi.fn() }; Object.defineProperty(document, "fonts", { value: fontSet, configurable: true });
  vi.stubGlobal("FontFace", class { load = () => Promise.reject(Error("broken")); });
  const f = fixture(), failed = renderHook(() => usePlayerSkinFonts(f.body, f.project, f.sources, f.skin));
  await waitFor(() => expect(failed.result.current.failedComponentFontIds).toEqual(["a", "b"])); expect(failed.result.current.componentVariables["--layout-font-a"]).not.toContain("WorldProjectFont"); failed.unmount();
  const resolvers: (() => void)[] = [];
  vi.stubGlobal("FontFace", class { load = () => new Promise(resolve => resolvers.push(() => resolve(this))); });
  const late = renderHook(() => usePlayerSkinFonts(f.body, f.project, f.sources, f.skin)); late.unmount(); for (const resolve of resolvers) resolve(); await Promise.resolve(); expect(fontSet.add).not.toHaveBeenCalled();
});
it("emits state image and font variables without leaking global textures into explicit none or losing fallback labels", () => {
  const media = ["normal", "hover", "global"].map(assetId => ({ assetId, displayName: assetId, mimeType: "image/png", url: `blob:${assetId}` }));
  const style = layoutComponentImageStyle(row, media) as Record<string, string>;
  expect(style["--layout-normal-frame-source"]).toBe('url("blob:normal")'); expect(style["--layout-hover-frame-source"]).toBe('url("blob:hover")'); expect(style["--layout-pressed-frame-source"]).toBe("none"); expect(style["--layout-pressed-image"]).toBe("none");
  expect(style["--layout-normal-frame-slice"]).toBe("4 4 4 4 fill"); expect((layoutComponentAppearance(row) as Record<string, string>)["--layout-hover-font"]).toContain("--layout-font-b");
  const plain = { ...row, appearance: { normal: { font: "sans" as const } } }; expect(hasLayoutComponentImages(plain)).toBe(false);
  expect(layoutComponentImageStyle(row, [])).toMatchObject({ "--layout-normal-frame-source": "none", "--layout-normal-image": "none" });
});
