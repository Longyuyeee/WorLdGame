import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { LayoutComponentConditionSettings } from "./LayoutComponentConditionSettings";
import { LayoutStateExperiment } from "./LayoutStateExperiment";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音真实预览另行核对</aside> }));
const base = createProjectTemplate("状态条件", "layout-condition-workflow"), variables = [{ id: "affection", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "unlocked", name: "已解锁", type: "boolean", defaultValue: false, scope: "story" }, { id: "route", name: "路线", type: "string", defaultValue: "月光", scope: "story" }], project = { ...base, variables: { schemaVersion: 1 as const, variables } };
const row: WebLayoutComponent = { id: "layout_1", name: "好感入口", kind: "button", text: "打开设置", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise") } };
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const input = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
it("authors numeric, switch and text combinations, changes variable types safely and keeps separate purposes", () => {
  const changed = vi.fn(); function Host() { const [component, setComponent] = useState(row); return <LayoutComponentConditionSettings component={component} project={project} onChange={conditions => { changed(conditions); const next = { ...component }; if (conditions) next.conditions = conditions; else delete next.conditions; setComponent(next); }} />; }
  render(<Host />); fireEvent.click(screen.getByLabelText("按条件控制当前用途")); input("条件1比较", "gte"); input("条件1比较值", "50"); click("添加条件 · 1/8"); input("条件2变量", "unlocked"); input("条件2比较值", "true"); click("复制条件2"); input("条件3变量", "route"); input("条件3比较值", "晨光"); input("条件匹配方式", "any");
  expect(changed.mock.lastCall![0].visible).toEqual({ match: "any", rules: [{ variableId: "affection", operator: "gte", value: 50 }, { variableId: "unlocked", operator: "eq", value: true }, { variableId: "route", operator: "eq", value: "晨光" }] });
  click("何时可用"); fireEvent.click(screen.getByLabelText("按条件控制当前用途")); input("条件1变量", "unlocked"); expect(changed.mock.lastCall![0].enabled.rules[0]).toEqual({ variableId: "unlocked", operator: "eq", value: false }); expect(changed.mock.lastCall![0].visible.rules).toHaveLength(3);
  fireEvent.click(screen.getByLabelText("按条件控制当前用途")); expect(changed.mock.lastCall![0]).not.toHaveProperty("enabled"); expect(changed.mock.lastCall![0].visible.rules).toHaveLength(3);
});
it("explains missing variables and lets an author explicitly repair or remove the condition", () => {
  const changed = vi.fn(); render(<LayoutComponentConditionSettings project={project} component={{ ...row, conditions: { visible: { match: "all", rules: [{ variableId: "removed", operator: "eq", value: true }] } } }} onChange={changed} />);
  expect(screen.getByRole("alert")).toHaveTextContent("变量缺失或类型已改变"); input("条件1变量", "affection"); expect(changed.mock.lastCall![0].visible.rules[0]).toEqual({ variableId: "affection", operator: "eq", value: 10 });
  fireEvent.click(screen.getByLabelText("按条件控制当前用途")); expect(changed).toHaveBeenLastCalledWith(undefined);
});
it("saves conditions and selected styling with templates and keeps motion, story and defaults through undo and reopen", () => {
  const change = vi.fn(), source = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } } } });
  render(<SettingsWorkspace project={source} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />); click("选择组件：好感入口"); click("状态与条件"); click("何时选中"); fireEvent.click(screen.getByLabelText("按条件控制当前用途")); input("条件1比较", "gte"); input("条件1比较值", "50"); click("编辑选中状态外观"); fireEvent.click(screen.getByLabelText("自定义背景颜色")); input("组件背景颜色HEX", "#ffc864");
  click("将所选组件存为模板"); input("组件模板名称", "好感选中入口"); click("保存为工程模板"); click("关闭组件库"); click("撤销外观调整"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!, component = skin.layout!.title.components[0]!;
  expect(component.conditions?.selected?.rules[0]).toEqual({ variableId: "affection", operator: "gte", value: 50 }); expect(component.appearance?.selected?.background).toBe("#ffc864"); expect(skin.componentTemplates![0]!.component.conditions).toEqual(component.conditions); expect(skin.componentTemplates![0]!.component.appearance).toEqual(component.appearance); expect(component.motion).toEqual(row.motion); expect(component.action).toBe(row.action); expect(saved.variables).toEqual(source.variables); expect(saved.scripts).toEqual(source.scripts);
});
it("switches isolated preview values and reports all purposes without editing project defaults", () => {
  const component = { ...row, conditions: { enabled: { match: "all" as const, rules: [{ variableId: "affection", operator: "gte" as const, value: 50 }] } } };
  function Host() { const [values, setValues] = useState({}); return <LayoutStateExperiment project={project} components={[component]} overrides={values} onChange={setValues} />; }
  render(<Host />); fireEvent.click(screen.getByText("状态试验 · 切换变量看界面")); input("测试变量：好感度", "80"); click("应用测试值并查看"); fireEvent.click(screen.getByText("查看文字与条件结果 · 1 个组件")); expect(within(screen.getByLabelText("界面条件试验结果")).getByText(/显示 · 可用 · 未选中/)).toBeVisible(); expect(project.variables.variables[0]!.defaultValue).toBe(10);
  click("恢复全部初始测试值"); expect(screen.getByLabelText("界面条件试验结果")).toHaveTextContent("禁用"); click("状态试验 · 切换变量看界面"); expect(screen.getByLabelText("测试变量：好感度")).toHaveValue(10); input("测试变量：好感度", "90"); click("取消试验修改"); expect(screen.getByLabelText("界面条件试验结果")).toHaveTextContent("禁用");
});
