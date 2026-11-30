import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useState } from "react";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, readWebPlayerAppearance, type WebLayoutComponent } from "@world-studio/project-domain";
import { layoutStyleSource } from "./LayoutStyleSource";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { LayoutComponentResourceSettings } from "./LayoutComponentResourceSettings";
import { withLayoutComponentAppearance } from "./layout-component-style";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>正式预览由独立用例与浏览器确认</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "来信入口", kind: "button", text: "开始来信", action: "start", assetId: "", fit: "contain", desktop: { anchor: "middle-left", x: 0, y: 0, width: 24, height: 12 }, mobile: null, appearance: { normal: { color: "#123456", font: "serif", opacity: 80, radius: 12 }, hover: { color: "#abcdef", radius: 20 }, pressed: { opacity: 60 } } };
function fixture() {
  const project = createProjectTemplate("属性来源", "018f08d8-71a1-7bc2-a627-2f4a843ee461"), layout = defaultWebPlayerLayout();
  return applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...layout.title, enabled: true, components: [row] } }, componentTemplates: [{ id: "component_1", name: "来信模板", surface: "title", component: row }] } });
}
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
it("explains own, normal, project and disabled defaults without confusing an explicit follow-project font", () => {
  const project = fixture();
  expect(layoutStyleSource(row, "hover", "color", project)).toMatchObject({ own: true, source: "本状态覆盖", value: "#abcdef" });
  expect(layoutStyleSource(row, "pressed", "color", project)).toMatchObject({ own: false, source: "继承普通状态", value: "#123456" });
  expect(layoutStyleSource(row, "disabled", "opacity", project).value).toBe("40%");
  const follow = { ...row, appearance: { ...row.appearance, hover: { font: "inherit" as const } } };
  expect(layoutStyleSource(follow, "hover", "font", project)).toMatchObject({ own: true, value: "作品菜单字体" });
  const { appearance: _appearance, ...unstyled } = row; expect(layoutStyleSource(unstyled, "normal", "color", project).own).toBe(false);
});
it("distinguishes no image, inherited art and the slice rule for independent images", () => {
  const project = fixture(), component = { ...row, appearance: { normal: { imageAssetId: "", frame: { enabled: false, top: 0, right: 0, bottom: 0, left: 0 } }, disabled: { imageAssetId: "" } } };
  expect(layoutStyleSource(component, "disabled", "imageAssetId", project)).toMatchObject({ own: true, value: "不使用图片" });
  expect(layoutStyleSource(component, "hover", "imageAssetId", project)).toMatchObject({ source: "继承普通状态", value: "不使用图片" });
  expect(layoutStyleSource({ ...row, appearance: { normal: { imageAssetId: "" } } }, "hover", "frame", project)).toMatchObject({ source: "独立图片默认切边", value: "关闭九宫格" });
});
it("restores one hover property, supports undo/redo, and preserves the rest of the authored object", () => {
  const project = fixture(), change = vi.fn(); render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("选择组件：来信入口"); click("外观与状态"); click("悬停"); click("恢复文字颜色继承");
  expect(screen.getByLabelText("文字颜色来源")).toHaveTextContent("继承普通状态 · #123456");
  expect(screen.getByLabelText("组件文字颜色HEX")).toHaveValue("");
  click("撤销外观调整"); expect(screen.getByLabelText("组件文字颜色HEX")).toHaveValue("#abcdef"); click("重做外观调整"); click("应用玩家外观");
  expect(readWebPlayerAppearance(change.mock.lastCall![0])!.skin!.layout!.title.components[0]).toEqual({ ...row, appearance: { ...row.appearance, hover: { radius: 20 } } });
  expect(change.mock.lastCall![0].scripts).toEqual(project.scripts);
});
it("edits all template style properties independently and keeps management separate from the page instance", () => {
  const project = fixture(), change = vi.fn(); render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("组件库 · 内置与我的工程"); const dialog = within(screen.getByRole("dialog", { name: "组件模板库" }));
  fireEvent.click(dialog.getByRole("button", { name: "外观与状态" })); fireEvent.click(dialog.getByRole("button", { name: "悬停" }));
  fireEvent.click(dialog.getByRole("button", { name: "恢复圆角继承" })); expect(dialog.getByLabelText("圆角来源")).toHaveTextContent("继承普通状态 · 12 px");
  click("保存模板修改"); fireEvent.click(dialog.getByRole("button", { name: "名称与管理" })); fireEvent.change(dialog.getByLabelText("重命名组件模板"), { target: { value: "新的来信模板" } }); fireEvent.click(dialog.getByRole("button", { name: "保存模板名称" }));
  expect(dialog.getByLabelText("重命名组件模板")).toBeVisible(); click("关闭组件库"); click("应用玩家外观");
  const skin = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!;
  expect(skin.componentTemplates![0]).toMatchObject({ name: "新的来信模板", component: { appearance: { hover: { color: "#abcdef" } } } });
  expect(skin.componentTemplates![0]!.component.appearance!.hover).not.toHaveProperty("radius"); expect(skin.layout!.title.components[0]).toEqual(row);
});
it("keeps state-art settings open after removing the final local image override", () => {
  function Host() { const [component, setComponent] = useState<WebLayoutComponent>({ ...row, appearance: { hover: { imageAssetId: "" } } }); return <LayoutComponentResourceSettings project={fixture()} component={component} state="hover" onChange={appearance => setComponent(withLayoutComponentAppearance(component, appearance))} />; }
  render(<Host />); fireEvent.click(screen.getByRole("button", { name: "恢复按钮图片继承" }));
  expect(screen.getByText("本状态图片与九宫格").closest("details")).toHaveAttribute("open");
  expect(screen.getByLabelText("按钮图片来源")).toBeVisible(); expect(screen.getByLabelText("按钮图片来源")).toHaveTextContent("作品按钮图片 · 不使用图片");
});
