import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { LayoutImageStateSettings } from "./LayoutImageStateSettings";
import { LayoutLayerList } from "./LayoutLayerList";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音实机另行核对</aside> }));
const base = createProjectTemplate("状态图标", "image-state-author"), project = { ...base, variables: { schemaVersion: 1 as const, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "线索开关", type: "boolean", defaultValue: false, scope: "story" }, { id: "route", name: "路线", type: "string", defaultValue: "月光", scope: "story" }] } };
const row: WebLayoutComponent = { id: "layout_1", kind: "image", name: "线索图标", text: "待发现", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null };
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("authors editable switch, threshold and route states with priority, copy and removal while retaining the fallback", () => {
  const changed = vi.fn(); function Host() { const [component, setComponent] = useState(row); return <LayoutImageStateSettings component={component} project={project} onChange={next => { changed(next); setComponent(next); }} />; }
  render(<Host />); fireEvent.click(screen.getByLabelText("按变量切换图片")); click("添加达到数值门槛"); input("图片状态名称", "心意已达"); fireEvent.click(screen.getByText("匹配条件 · 1条")); input("条件1比较值", "60"); click("添加进入指定路线"); click("复制图片状态"); click("上移图片状态"); click("删除图片状态");
  const component = changed.mock.lastCall![0] as WebLayoutComponent; expect(component.imageStates!.rules).toHaveLength(3); expect(component.imageStates!.rules[1]!.when.rules[0]!.value).toBe(60); expect(component.imageStates!.rules[2]!.when.rules[0]!.variableId).toBe("route"); expect(component.text).toBe(row.text); expect(component.assetId).toBe(row.assetId); expect(component.desktop).toEqual(row.desktop);
  fireEvent.click(screen.getByLabelText("按变量切换图片")); expect(changed.mock.lastCall![0]).toEqual(row);
});
it("adds a seventh object, independently edits its image template and saves state configuration through undo and reopen", () => {
  const changed = vi.fn(), before = Array.from({ length: 6 }, (_, i) => ({ ...row, kind: "text" as const, name: `装饰${i + 1}`, id: `layout_${i + 1}` })), source = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: before } } } });
  render(<SettingsWorkspace project={source} saveStatus="saved" onProjectChange={changed} onSave={() => {}} onClose={() => {}} />);
  click("添加图片组件"); input("组件名称", "线索状态图"); fireEvent.click(screen.getByLabelText("按变量切换图片"));
  click("将所选组件存为模板"); input("组件模板名称", "动态线索"); click("保存为工程模板"); click("图片与状态");
  const editor = within(screen.getByRole("dialog", { name: "编辑库内组件模板" }));
  fireEvent.change(editor.getByLabelText("图片状态说明"), { target: { value: "模板线索说明" } });
  click("保存模板修改"); click("关闭组件库"); click("撤销外观调整"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(changed.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!; expect(skin.layout!.title.components).toHaveLength(7); expect(skin.layout!.title.components.slice(0, 6)).toEqual(before); expect(skin.layout!.title.components[6]!.imageStates!.rules[0]!.text).toBe("已解锁"); expect(skin.componentTemplates![0]!.component.imageStates!.rules[0]!.text).toBe("模板线索说明"); expect(saved.variables).toEqual(project.variables); expect(saved.scripts).toEqual(project.scripts);
});
it("searches, filters and collapses 24 layers without mutating page order, and reveals the selected object", () => {
  const rows = Array.from({ length: 24 }, (_, i) => ({ ...row, id: `layout_${i + 1}`, name: i === 6 ? "标题题签" : `对象${i + 1}`, kind: i === 23 ? "image" as const : "text" as const })), changed = vi.fn();
  const take = vi.fn();
  render(<LayoutLayerList page={{ ...defaultWebPageLayout("title"), components: rows }} surface="title" selection="layout_24" onSelect={vi.fn()} onChange={changed} onTakePreset={take} />);
  input("搜索页面图层", "题签");
  expect(screen.getByLabelText("选择组件：标题题签")).toBeVisible();
  expect(screen.queryByLabelText("选择组件：对象24")).toBeNull();
  const preset = screen.getByRole("button", { name: "图层取用预设：对象24" });
  fireEvent.click(preset);
  expect(take).toHaveBeenCalledWith("layout_24", preset);
  expect(screen.getByLabelText("搜索页面图层")).toHaveValue("题签");
  click("显示所选图层"); input("筛选图层类型", "image"); input("图层显示方式", "type");
  click("折叠图片／图标图层"); expect(screen.getByLabelText("选择组件：对象24")).not.toBeVisible();
  click("显示所选图层"); expect(screen.getByLabelText("选择组件：对象24")).toBeVisible();
  expect(changed).not.toHaveBeenCalled();
  click("隐藏组件：对象24"); expect(changed.mock.lastCall![0].components.slice(0, 23)).toEqual(rows.slice(0, 23)); expect(changed.mock.lastCall![0].components[23].hidden).toBe(true);
});
