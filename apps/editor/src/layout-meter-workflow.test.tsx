import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMeter, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { LayoutMeterSettings } from "./LayoutMeterSettings";
import { LayoutStateExperiment } from "./LayoutStateExperiment";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音实机另行核对</aside> }));
const base = createProjectTemplate("进度条创作", "meter-author"), project = { ...base, variables: { schemaVersion: 1 as const, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "线索", type: "boolean", defaultValue: false, scope: "story" }] } };
const row: WebLayoutComponent = { id: "layout_1", name: "信赖进度", kind: "meter", text: "数值未知", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, meter: defaultWebLayoutMeter("score") };
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("edits starters and arbitrary ranges, identifies invalid or missing values, and includes meter-only references in experiments", () => {
  const changed = vi.fn(), experiment = vi.fn(); function Host() { const [component, setComponent] = useState(row); return <><LayoutMeterSettings component={component} project={project} onChange={next => { changed(next); setComponent(next); }} /><LayoutStateExperiment components={[component]} project={project} overrides={{}} onChange={experiment} /></>; }
  render(<Host />); click("套用◉ 完成比例"); input("进度最大值", "120"); input("进度最小值", "20"); expect(changed.mock.lastCall![0].meter.variableId).toBe("score"); expect(screen.getByRole("status")).toHaveTextContent("填充 0%");
  input("进度最大值", "20"); expect(screen.getByRole("alert")).toHaveTextContent("最大值必须大于"); input("进度最大值", "120"); click("状态试验 · 切换变量看界面"); input("测试变量：好感度", "70"); expect(screen.getByLabelText("待应用条件试验结果")).toHaveTextContent("完成度 50%"); click("应用测试值并查看"); expect(experiment).toHaveBeenCalledWith({ score: 70 }); expect(project.variables.variables[0]!.defaultValue).toBe(10);
  input("进度绑定变量", ""); expect(screen.getByRole("status")).toHaveTextContent("数值未知");
});
it("creates a meter, edits an independent template and preserves both through undo, save and reopen", { timeout: 15000 }, () => {
  const changed = vi.fn(), source = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true } } } });
  render(<SettingsWorkspace project={source} saveStatus="saved" onProjectChange={changed} onSave={() => {}} onClose={() => {}} />); click("添加进度条组件"); input("进度最大值", "120");
  input("进度填充方式", "segments"); input("进度格数", "6"); input("进度格间距", "4");
  click("低值时改变填充色"); input("进度低值上限", "20");
  click("将所选组件存为模板"); input("组件模板名称", "信赖进度模板"); click("保存为工程模板"); click("数值与进度条");
  const template = within(screen.getByRole("dialog", { name: "编辑库内组件模板" }));
  fireEvent.change(template.getByLabelText("进度最大值"), { target: { value: "200" } });
  fireEvent.click(template.getByRole("button", { name: "保存模板修改" }));
  click("关闭组件库"); click("撤销外观调整"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(changed.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.layout!.title.components[0]!.meter!.max).toBe(120); expect(skin.componentTemplates![0]!.component.meter!.max).toBe(200); expect(skin.layout!.title.components[0]!.layer).toBe("foreground"); expect(saved.variables).toEqual(project.variables); expect(saved.scripts).toEqual(project.scripts);
  expect(skin.layout!.title.components[0]!.meter).toMatchObject({ segments: { count: 6, gap: 4 }, lowFill: { atOrBelow: 20 } });
  expect(skin.componentTemplates![0]!.component.meter?.segments?.count).toBe(6);
});
