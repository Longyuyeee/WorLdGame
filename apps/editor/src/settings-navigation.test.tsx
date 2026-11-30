import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";

const setup = () => {
  const change = vi.fn();
  render(<SettingsWorkspace project={createProjectTemplate("Settings", "018f08d8-71a1-7bc2-a627-2f4a843ee421")} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  return change;
};
it("starts with appearance, supports keyboard tabs, and keeps platform details in advanced parameters", () => {
  setup();
  expect(screen.getByRole("tabpanel", { name: "界面设计" })).toBeVisible();
  expect(screen.queryByRole("combobox", { name: "设置分区" })).not.toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole("tab", { name: "界面设计" }), { key: "ArrowRight" });
  expect(screen.getByRole("tab", { name: "游戏参数" })).toHaveFocus();
  expect(screen.queryByRole("radio", { name: "Android" })).not.toBeInTheDocument();
  expect(screen.getByRole("tabpanel", { name: "游戏参数" }).querySelector("code")).toBeNull();
  const trigger = screen.getByRole("button", { name: "参数范围" });
  fireEvent.click(trigger);
  let scope = within(screen.getByRole("dialog", { name: "参数范围" }));
  fireEvent.click(scope.getByRole("radio", { name: "高级" }));
  expect(scope.getByRole("radio", { name: "Android" })).toBeVisible();
  expect(screen.getByRole("tabpanel", { name: "游戏参数" }).querySelector("[data-setting-path] code")).toBeNull();
  fireEvent.click(scope.getByRole("button", { name: "取消" }));
  expect(trigger).toHaveTextContent("项目 · 基础");
  fireEvent.click(trigger);
  scope = within(screen.getByRole("dialog", { name: "参数范围" }));
  fireEvent.click(scope.getByRole("radio", { name: "高级" }));
  fireEvent.click(scope.getByRole("button", { name: "切换范围" }));
  expect(trigger).toHaveTextContent("项目 · 高级");
});
it("protects appearance drafts and allows applying then switching without losing the saved style", async () => {
  const change = setup();
  fireEvent.change(screen.getByLabelText("标题简介"), { target: { value: "新的回信" } });
  await waitFor(() => expect(screen.getByRole("tab", { name: "游戏参数" })).toBeDisabled());
  fireEvent.click(screen.getByRole("button", { name: "应用玩家外观" }));
  await waitFor(() => expect(screen.getByRole("tab", { name: "游戏参数" })).toBeEnabled());
  fireEvent.click(screen.getByRole("tab", { name: "游戏参数" }));
  fireEvent.click(screen.getByRole("tab", { name: "界面设计" }));
  expect(screen.getByLabelText("标题简介")).toHaveValue("新的回信");
  expect(change).toHaveBeenCalledOnce();
});
it("can discard a hidden-by-filter parameter draft without applying it to the project", async () => {
  const change = setup();
  fireEvent.click(screen.getByRole("tab", { name: "游戏参数" }));
  fireEvent.change(screen.getByRole("combobox", { name: "屏幕方向" }), { target: { value: "portrait" } });
  fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "audio" } });
  expect(screen.getByRole("tab", { name: "界面设计" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "参数操作" }));
  fireEvent.click(within(screen.getByRole("dialog", { name: "参数操作" })).getByRole("button", { name: "放弃参数草稿" }));
  await waitFor(() => expect(screen.getByRole("tab", { name: "界面设计" })).toBeEnabled());
  expect(change).not.toHaveBeenCalled();
});
