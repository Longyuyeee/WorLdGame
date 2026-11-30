import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutTextBinding, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { LayoutTextBindingSettings } from "./LayoutTextBindingSettings";
import { LayoutStateExperiment } from "./LayoutStateExperiment";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音真实预览另行核对</aside> }));
const base = createProjectTemplate("变量界面", "text-binding-author"), project = { ...base, variables: { schemaVersion: 1 as const, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "已解锁", type: "boolean", defaultValue: false, scope: "story" }, { id: "route", name: "路线", type: "string", defaultValue: "月光", scope: "story" }] } };
const row: WebLayoutComponent = { id: "layout_1", name: "好感文字", kind: "text", text: "状态未知", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { color: "#aabbcc" } } };
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("authors typed formats and editable starters, repairs changed types, and can return to literal content", () => {
  const changed = vi.fn(); function Host() { const [value, setValue] = useState(row); return <LayoutTextBindingSettings component={value} project={project} onChange={next => { changed(next); setValue(next); }} />; }
  render(<Host />); fireEvent.click(screen.getByLabelText("用变量生成文字")); click("套用好感／积分文案"); input("变量文字小数位数", "2"); fireEvent.click(screen.getByLabelText("变量文字千位分隔")); expect(screen.getByRole("status")).toHaveTextContent("好感度：10.00");
  input("文字绑定变量", "flag"); click("套用解锁状态文案"); input("变量关闭文字", "待发现"); expect(screen.getByRole("status")).toHaveTextContent("待发现"); input("文字绑定变量", "route"); click("套用当前路线文案"); expect(screen.getByRole("status")).toHaveTextContent("当前路线：月光");
  const bound = changed.mock.lastCall![0] as WebLayoutComponent; expect(bound.appearance).toEqual(row.appearance); expect(bound.desktop).toEqual(row.desktop); expect(bound.text).toBe(row.text);
  fireEvent.click(screen.getByLabelText("用变量生成文字")); expect(changed.mock.lastCall![0]).toEqual(row);
});
it("edits content independently in templates and preserves binding through undo, save and reopen", () => {
  const changed = vi.fn(), source = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } } } });
  render(<SettingsWorkspace project={source} saveStatus="saved" onProjectChange={changed} onSave={() => {}} onClose={() => {}} />); click("选择组件：好感文字"); click("内容与动作"); fireEvent.click(screen.getByLabelText("用变量生成文字")); click("套用好感／积分文案"); click("将所选组件存为模板"); input("组件模板名称", "好感状态标签"); click("保存为工程模板"); click("内容与变量文字");
  const dialog = within(screen.getByRole("dialog", { name: "组件模板库" })); fireEvent.change(dialog.getByLabelText("变量文字前缀"), { target: { value: "模板好感：" } }); fireEvent.change(dialog.getByLabelText("组件文字"), { target: { value: "暂未获取" } }); click("保存模板修改"); click("关闭组件库"); click("撤销外观调整"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(changed.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.layout!.title.components[0]!.textBinding?.prefix).toBe("好感度："); expect(skin.componentTemplates![0]!.component.textBinding?.prefix).toBe("模板好感："); expect(skin.componentTemplates![0]!.component.text).toBe("暂未获取"); expect(saved.variables).toEqual(source.variables); expect(saved.scripts).toEqual(source.scripts);
});
it("includes text-only references in temporary experiments and never changes defaults", () => {
  const changed = vi.fn(), component = { ...row, textBinding: { ...defaultWebLayoutTextBinding("score", "number"), prefix: "好感：" } };
  render(<LayoutStateExperiment components={[component]} project={project} overrides={{}} onChange={changed} />); click("状态试验 · 切换变量看界面"); input("测试变量：好感度", "60"); expect(screen.getByLabelText("待应用条件试验结果")).toHaveTextContent("好感：60"); click("应用测试值并查看"); expect(changed).toHaveBeenCalledWith({ score: 60 }); expect(project.variables.variables[0]!.defaultValue).toBe(10);
});
it("shows missing/type-changed bindings with literal fallback and repairs them by choosing the same variable again", () => {
  const changed = vi.fn(), component = { ...row, textBinding: defaultWebLayoutTextBinding("score", "string") };
  render(<LayoutTextBindingSettings component={component} project={project} onChange={changed} />); expect(screen.getByRole("alert")).toHaveTextContent("类型改变"); expect(screen.getByRole("status")).toHaveTextContent("状态未知"); click("按变量当前类型修复"); expect(changed.mock.lastCall![0].textBinding.type).toBe("number");
});
