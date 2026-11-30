import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type CanonicalProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
import type { AppearanceLocation } from "./appearance-navigation";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>正式播放器另行确认</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "阅读入口", text: "继续阅读", kind: "button", action: "start", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null };
function fixture(component = row) {
  const base = createProjectTemplate("组件素材", "018f08d8-71a1-7bc2-a627-2f4a843ee443"), assets = ["font", "normal", "hover", "tiny"].map(assetId => ({ assetId, displayName: assetId, kind: assetId === "font" ? "font" : "cg", source: { mimeType: assetId === "font" ? "font/woff2" : "image/png", byteLength: 100 }, assetIndexMetadata: { inspection: { status: "pass", width: assetId === "tiny" ? 4 : 32, height: assetId === "tiny" ? 4 : 32 } } }));
  return applyWebPlayerAppearance({ ...base, assets: { ...base.assets, assets } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } } } });
}
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
function mount(project: CanonicalProject, location?: AppearanceLocation) {
  const change = vi.fn(); render(<SettingsWorkspace project={project} appearanceLocation={location} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />); return change;
}
const select = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
it("authors local font and state art and serializes the same placed resources", () => {
  const project = fixture(), change = mount(project); click("选择组件：阅读入口"); click("外观与状态"); select("组件字体", "asset:font");
  fireEvent.click(screen.getByText("本状态图片与九宫格")); fireEvent.click(screen.getByLabelText("自定义按钮图片")); select("组件状态图片", "normal"); select("组件九宫格模式", "slice");
  click("悬停"); fireEvent.click(screen.getByText("本状态图片与九宫格")); fireEvent.click(screen.getByLabelText("自定义按钮图片")); select("组件状态图片", "hover"); click("应用玩家外观");
  const saved = loadProject(saveProject(change.mock.lastCall![0])), appearance = readWebPlayerAppearance(saved)!.skin!.layout!.title.components[0]!.appearance;
  expect(appearance).toMatchObject({ normal: { font: "asset:font", imageAssetId: "normal", frame: { enabled: true, left: 8 } }, hover: { imageAssetId: "hover" } }); expect(saved.scripts).toEqual(project.scripts);
});
it("collects a component with authored font, state art and slices without changing those resources", () => {
  const component: WebLayoutComponent = { ...row, appearance: { normal: { font: "asset:font", imageAssetId: "normal", frame: { enabled: true, top: 8, right: 8, bottom: 8, left: 8 } }, hover: { imageAssetId: "hover" } } }, project = fixture(component), change = mount(project);
  click("选择组件：阅读入口"); click("将所选组件存为模板"); fireEvent.change(within(screen.getByRole("dialog", { name: "组件模板库" })).getByLabelText("组件模板名称"), { target: { value: "自己的阅读按钮" } }); click("保存为工程模板"); click("关闭组件库"); click("应用玩家外观");
  const skin = readWebPlayerAppearance(loadProject(saveProject(change.mock.lastCall![0])))!.skin!;
  expect(skin.componentTemplates?.[0]?.component.appearance).toEqual(component.appearance); expect(skin.layout!.title.components[0]).toEqual(component);
});
it("validates inherited slices against a smaller hover image and supports explicit no-image with undo", () => {
  const component = { ...row, appearance: { normal: { imageAssetId: "normal", frame: { enabled: true, top: 4, right: 4, bottom: 4, left: 4 } } } }, change = mount(fixture(component));
  click("选择组件：阅读入口"); click("外观与状态"); click("悬停"); fireEvent.click(screen.getByText("本状态图片与九宫格")); fireEvent.click(screen.getByLabelText("自定义按钮图片")); select("组件状态图片", "tiny");
  expect(screen.getByRole("button", { name: "应用玩家外观" })).toBeDisabled(); expect(screen.getByRole("alert")).toHaveTextContent("悬停状态九宫格");
  select("组件九宫格模式", "none"); click("按下"); fireEvent.click(screen.getByText("本状态图片与九宫格")); fireEvent.click(screen.getByLabelText("自定义按钮图片")); select("组件状态图片", "");
  click("撤销外观调整"); expect(screen.getByLabelText("自定义按钮图片")).toBeChecked(); expect(screen.getByLabelText("组件状态图片")).toHaveValue("normal"); click("重做外观调整"); click("应用玩家外观");
  expect(readWebPlayerAppearance(change.mock.lastCall![0])?.skin?.layout?.title.components[0]?.appearance).toMatchObject({ normal: { imageAssetId: "normal" }, hover: { imageAssetId: "tiny", frame: { enabled: false } }, pressed: { imageAssetId: "" } });
});
it("locates a placed component's exact hover-image property from the material usage target", async () => {
  const component = { ...row, appearance: { hover: { imageAssetId: "hover", font: "serif" as const } } };
  mount(fixture(component), { page: "title", surface: "title", componentId: row.id, componentStyleState: "hover", focusLabel: "组件状态图片" });
  await waitFor(() => expect(screen.getByLabelText("组件状态图片")).toBeVisible()); expect(screen.getByLabelText("组件状态图片")).toHaveValue("hover"); expect(screen.getByLabelText("组件字体")).toHaveValue("serif");
  expect(screen.getByRole("button", { name: "悬停" })).toHaveAttribute("aria-pressed", "true");
});
it("repairs a template state image without changing the placed instance", async () => {
  const original = fixture(), appearance = readWebPlayerAppearance(original)!, component = { ...row, appearance: { hover: { imageAssetId: "hover" } } };
  const project = applyWebPlayerAppearance(original, { ...appearance, skin: { ...appearance.skin!, componentTemplates: [{ id: "component_1", name: "修复模板", surface: "title", component }] } });
  const change = mount(project, { page: "title", surface: "title", componentTemplateId: "component_1", componentStyleState: "hover", focusLabel: "组件状态图片" });
  const dialog = await screen.findByRole("dialog", { name: "编辑库内组件模板" }); await waitFor(() => expect(within(dialog).getByLabelText("组件状态图片")).toHaveValue("hover"));
  fireEvent.change(within(dialog).getByLabelText("组件状态图片"), { target: { value: "normal" } });
  click("保存模板修改"); click("关闭组件库"); click("应用玩家外观");
  const saved = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!; expect(saved.componentTemplates?.[0]?.component.appearance?.hover?.imageAssetId).toBe("normal"); expect(saved.layout!.title.components[0]).toEqual(row);
});
