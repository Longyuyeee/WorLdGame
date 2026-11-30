import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, loadProject, saveProject, readWebPlayerAppearance } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { exportPlayerSkinPreset, importPlayerSkinPreset } from "./player-skin-preset";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ surface, setSurface }: { surface: string; setSurface: (value: string) => void }) => <aside><select aria-label="外观预览页面" value={surface} onChange={event => setSurface(event.target.value)}>{["title", "reading", "menu"].map(id => <option key={id} value={id}>{id}</option>)}</select></aside> }));
const click = (name: string) => { const label = screen.queryByLabelText(name), text = screen.queryAllByText(name, { selector: "button", exact: true }); const button = label ?? (text.length === 1 ? text[0]! : screen.getByRole("button", { name })); expect(button).toBeVisible(); fireEvent.click(button); };
function setup() {
  const project = createProjectTemplate("自己的界面", "018f08d8-71a1-7bc2-a627-2f4a843ee168"), change = vi.fn();
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  fireEvent.click(screen.getByText("标题自由组件与响应式布局")); fireEvent.click(screen.getByLabelText("启用标题自由布局"));
  return { project, change };
}

it("authors named component states, copies and reorders them, locks geometry and preserves everything through save and skin exchange", async () => {
  const { project, change } = setup(); click("添加功能按钮");
  fireEvent.change(screen.getByLabelText("组件名称"), { target: { value: "主入口" } });
  fireEvent.change(screen.getByLabelText("组件文字"), { target: { value: "走进雨夜" } });
  click("更改动作"); fireEvent.click(screen.getByRole("radio", { name: "开始故事" })); click("应用到按钮"); click("外观与状态");
  fireEvent.click(screen.getByLabelText("自定义背景颜色")); fireEvent.change(screen.getByLabelText("组件背景颜色HEX"), { target: { value: "#334455" } });
  click("悬停"); fireEvent.click(screen.getByLabelText("自定义背景颜色")); fireEvent.change(screen.getByLabelText("组件背景颜色"), { target: { value: "#778899" } });
  click("复制所选组件"); expect(screen.getByLabelText("组件名称")).toHaveValue("主入口 · 副本");
  fireEvent.click(screen.getByRole("button", { name: "锁定组件：主入口 · 副本" })); click("位置与尺寸");
  expect(screen.getByLabelText("组件宽度")).toBeDisabled(); expect(screen.getByRole("button", { name: "删除所选组件" })).toBeDisabled();
  click("解锁组件：主入口 · 副本"); click("前移组件顺序");
  click("隐藏组件：主入口"); click("撤销外观调整"); expect(screen.getByRole("button", { name: "隐藏组件：主入口" })).toBeVisible(); click("重做外观调整");
  click("应用玩家外观"); await waitFor(() => expect(change).toHaveBeenCalledOnce());
  const saved = loadProject(saveProject(change.mock.lastCall![0]));
  const appearance = readWebPlayerAppearance(saved)!;
  const components = appearance.skin!.layout!.title.components;
  expect(components.map(row => row.name)).toEqual(["主入口 · 副本", "主入口"]);
  expect(components[1]).toMatchObject({ hidden: true, appearance: { normal: { background: "#334455" }, hover: { background: "#778899" } } });
  const imported = importPlayerSkinPreset(exportPlayerSkinPreset(saved, appearance, "雨夜界面"), project, appearance);
  expect(imported.appearance.skin?.layout?.title.components).toEqual(components);
  expect(saved.scripts).toEqual(project.scripts);
});

it("keeps per-page selection and drafts while preview-page changes select the matching inspector", () => {
  setup(); click("添加文字组件"); fireEvent.change(screen.getByLabelText("组件名称"), { target: { value: "标题便签" } });
  fireEvent.change(screen.getByLabelText("外观预览页面"), { target: { value: "reading" } });
  expect(within(screen.getByRole("navigation", { name: "游戏界面分区" })).getByRole("button", { name: /阅读与选项/u })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByText("阅读自由组件与响应式布局")); fireEvent.click(screen.getByLabelText("启用阅读自由布局")); click("添加文字组件");
  fireEvent.change(screen.getByLabelText("组件名称"), { target: { value: "阅读便签" } });
  fireEvent.change(screen.getByLabelText("外观预览页面"), { target: { value: "title" } });
  expect(screen.getByLabelText("组件名称")).toHaveValue("标题便签");
  fireEvent.change(screen.getByLabelText("外观预览页面"), { target: { value: "menu" } });
  expect(screen.getByLabelText("正在编辑的界面")).toHaveValue("menu");
  fireEvent.change(screen.getByLabelText("外观预览页面"), { target: { value: "reading" } });
  expect(screen.getByLabelText("组件名称")).toHaveValue("阅读便签");
});

it("rejects invalid per-component appearance and restores state inheritance without losing other states", () => {
  setup(); click("添加功能按钮"); click("外观与状态"); fireEvent.click(screen.getByLabelText("自定义圆角"));
  fireEvent.change(screen.getByLabelText("组件圆角"), { target: { value: "49" } }); expect(screen.getByRole("button", { name: "应用玩家外观" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("组件圆角"), { target: { value: "18" } }); click("悬停");
  fireEvent.click(screen.getByLabelText("自定义背景颜色")); fireEvent.change(screen.getByLabelText("组件背景颜色"), { target: { value: "#778899" } });
  click("恢复悬停状态继承"); expect(screen.getByLabelText("自定义背景颜色")).not.toBeChecked();
  click("普通"); expect(screen.getByLabelText("组件圆角")).toHaveValue(18); expect(screen.getByRole("button", { name: "应用玩家外观" })).toBeEnabled();
});
