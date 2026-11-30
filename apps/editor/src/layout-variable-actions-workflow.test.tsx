import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { LayoutComponentActionSettings } from "./LayoutComponentActionSettings";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音真实预览另行核对</aside> }));
const base = createProjectTemplate("变量按钮", "layout-variable-editor"), project = { ...base, variables: { schemaVersion: 1 as const, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "已解锁", type: "boolean", defaultValue: false, scope: "story" }, { id: "route", name: "路线", type: "string", defaultValue: "月光", scope: "story" }] } };
const row: WebLayoutComponent = { id: "layout_1", name: "变量入口", kind: "button", text: "获得线索", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { click: defaultWebLayoutMotionCue("click", "press") } };
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("authors ordered numeric, switch and text operations, copies and reorders them without changing the original action", () => {
  const changed = vi.fn(); function Host() { const [value, setValue] = useState(row); return <LayoutComponentActionSettings component={value} surface="title" project={project} onChange={next => { changed(next); setValue(next); }} />; }
  render(<Host />); fireEvent.click(screen.getByLabelText("点击时修改变量")); input("变量修改方式", "add"); input("变量动作值", "5"); click("添加变量动作 · 1/8"); input("动作目标变量", "flag"); input("变量修改方式", "toggle"); click("添加变量动作 · 2/8"); input("动作目标变量", "route"); input("变量动作值", "晨光"); click("复制变量动作"); click("上移变量动作"); click("删除变量动作"); input("变量动作完成后", "action");
  const component = changed.mock.lastCall![0] as WebLayoutComponent;
  expect(component.interaction).toEqual({ then: "action", operations: [{ variableId: "score", operation: "add", value: 5 }, { variableId: "flag", operation: "toggle" }, { variableId: "route", operation: "set", value: "晨光" }] }); expect(component.action).toBe(row.action); expect(component.motion).toEqual(row.motion); expect(component.desktop).toEqual(row.desktop);
  fireEvent.click(screen.getByLabelText("点击时修改变量")); expect(changed.mock.lastCall![0]).not.toHaveProperty("interaction"); expect(changed.mock.lastCall![0].action).toBe("preferences");
});
it("preserves actions through undo/save/reopen and independently edits the saved template", () => {
  const changed = vi.fn(), source = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } } } });
  render(<SettingsWorkspace project={source} saveStatus="saved" onProjectChange={changed} onSave={() => {}} onClose={() => {}} />); click("选择组件：变量入口"); click("内容与动作"); fireEvent.click(screen.getByLabelText("点击时修改变量")); input("变量修改方式", "add"); input("变量动作值", "5"); input("变量动作完成后", "action"); click("将所选组件存为模板"); input("组件模板名称", "好感增加按钮"); click("保存为工程模板"); click("点击动作"); fireEvent.change(within(screen.getByRole("dialog", { name: "组件模板库" })).getByLabelText("变量动作值"), { target: { value: "8" } }); click("关闭组件库"); click("撤销外观调整"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(changed.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.layout!.title.components[0]!.interaction?.operations[0]!.value).toBe(5); expect(skin.componentTemplates![0]!.component.interaction?.operations[0]!.value).toBe(8); expect(skin.layout!.title.components[0]!.motion).toEqual(row.motion); expect(saved.variables).toEqual(source.variables); expect(saved.scripts).toEqual(source.scripts);
});
