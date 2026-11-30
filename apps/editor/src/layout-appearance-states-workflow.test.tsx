import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMeter, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent, type WebLayoutVisualState } from "@world-studio/project-domain";
import { LayoutAppearanceEditor } from "./LayoutAppearanceStateSettings";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音实机另行核对</aside> }));
const base = createProjectTemplate("条件外观", "appearance-author"), project = { ...base, variables: { schemaVersion: 1 as const, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "线索", type: "boolean", defaultValue: false, scope: "story" }, { id: "route", name: "路线", type: "string", defaultValue: "月光", scope: "story" }] } };
const row: WebLayoutComponent = { id: "layout_1", name: "心意槽", kind: "meter", text: "数值未知", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, meter: defaultWebLayoutMeter("score"), appearance: { normal: { color: "#ffffff", fontSize: 20 } } };
const click = (name: string | RegExp) => { const label = screen.queryByLabelText(name), text = screen.queryAllByText(name, { selector: "button", exact: true }); const button = label ?? (text.length === 1 ? text[0]! : screen.getByRole("button", { name })); expect(button).toBeVisible(); fireEvent.click(button); };
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("authors conditional palettes and threshold meter fill, inherits base settings, and supports ordered independent copies", () => {
  const changed = vi.fn(); function Host() { const [component, setComponent] = useState(row), [state, setState] = useState<WebLayoutVisualState>("normal"); return <LayoutAppearanceEditor component={component} state={state} onState={setState} project={project} onChange={next => { changed(next); setComponent(next); }} />; }
  render(<Host />); click("条件外观"); click("＋数值门槛外观"); input("条件外观名称", "心意升温"); click("匹配条件"); input("条件1比较值", "60"); click("调外观"); input("组件字体", "serif"); fireEvent.click(screen.getByText("进度条轨道与填充配色")); input("条件填充颜色HEX", "#ffaa66");
  fireEvent.click(screen.getByText("排序、复制与移除")); click("复制条件外观"); click("上移条件外观"); click("删除条件外观"); click("＋线索解锁外观"); click("＋路线专属外观");
  const component = changed.mock.lastCall![0] as WebLayoutComponent; expect(component.appearanceStates!.rules).toHaveLength(3); expect(component.appearanceStates!.rules[0]).toMatchObject({ name: "心意升温", when: { rules: [{ value: 60 }] }, appearance: { normal: { font: "serif" } }, meterStyle: { fill: "#ffaa66" } }); expect(component.appearance).toEqual(row.appearance); expect(component.meter).toEqual(row.meter); expect(component.desktop).toEqual(row.desktop);
  click("默认外观"); expect(screen.getByLabelText("组件字号")).toHaveValue(20); expect(screen.getByLabelText("组件字体")).toHaveValue("__inherit");
});
it("edits a conditional template independently and retains rules through appearance undo, apply and project reopen", () => {
  const change = vi.fn(), source = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } } } });
  render(<SettingsWorkspace project={source} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />); click("选择组件：心意槽"); click("外观与状态"); click("条件外观"); click("＋数值门槛外观"); input("条件外观名称", "页面心意"); click("将所选组件存为模板"); input("组件模板名称", "条件心意槽"); click("保存为工程模板");
  const dialog = within(screen.getByRole("dialog", { name: "组件模板库" })); fireEvent.click(dialog.getByRole("button", { name: "外观与状态" })); fireEvent.click(dialog.getByRole("button", { name: /条件外观/ })); fireEvent.change(dialog.getByLabelText("条件外观名称"), { target: { value: "模板心意" } }); fireEvent.change(dialog.getByLabelText("组件文字颜色HEX"), { target: { value: "#aaccee" } }); click("关闭组件库"); click("撤销外观调整"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.layout!.title.components[0]!.appearanceStates!.rules[0]!.name).toBe("页面心意"); expect(skin.componentTemplates![0]!.component.appearanceStates!.rules[0]).toMatchObject({ name: "模板心意", appearance: { normal: { color: "#aaccee" } } }); expect(saved.variables).toEqual(source.variables); expect(saved.scripts).toEqual(source.scripts);
});
