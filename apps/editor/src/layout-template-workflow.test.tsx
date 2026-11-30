import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, createWebCustomPage, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type CanonicalProject } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { BUILTIN_LAYOUT_TEMPLATES, saveLayoutTemplate } from "./layout-component-templates";
import type { AppearanceLocation } from "./appearance-navigation";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>正式预览另行验证</aside> }));
const source = { ...BUILTIN_LAYOUT_TEMPLATES[0]!.component, id: "layout_1", name: "主入口", text: "走进故事", action: "start" as const };
const template = saveLayoutTemplate([], "title", source, "夜航按钮", "copy").template;
const base = () => createProjectTemplate("自己的组件", "018f08d8-71a1-7bc2-a627-2f4a843ee440");
function mount(project: CanonicalProject, appearanceLocation?: AppearanceLocation) {
  const change = vi.fn(); render(<SettingsWorkspace project={project} appearanceLocation={appearanceLocation} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />); return change;
}
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
const dialog = () => screen.getByRole("dialog", { name: "组件模板库" });

it("saves the selected component into the real appearance draft and preserves the library through project save", async () => {
  const layout = defaultWebPlayerLayout();
  const project = applyWebPlayerAppearance(base(), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...layout.title, enabled: true, components: [source] } } } });
  const change = mount(project); click("选择组件：主入口"); click("将所选组件存为模板");
  fireEvent.change(within(dialog()).getByLabelText("组件模板名称"), { target: { value: "夜航按钮" } }); click("保存为工程模板");
  expect(within(dialog()).getByRole("button", { name: "选择模板：夜航按钮" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.change(within(dialog()).getByLabelText("搜索组件模板"), { target: { value: "不存在" } });
  expect(within(dialog()).queryByRole("heading", { name: "夜航按钮" })).toBeNull(); expect(within(dialog()).getByRole("button", { name: "插入到当前页面" })).toBeDisabled();
  fireEvent.change(within(dialog()).getByLabelText("搜索组件模板"), { target: { value: "" } });
  click("关闭组件库"); await waitFor(() => expect(screen.getByRole("button", { name: "将所选组件存为模板" })).toHaveFocus()); click("应用玩家外观"); await waitFor(() => expect(change).toHaveBeenCalledOnce());
  const saved = loadProject(saveProject(change.mock.lastCall![0])); expect(readWebPlayerAppearance(saved)?.skin?.componentTemplates?.[0]).toMatchObject({ name: "夜航按钮", component: { text: "走进故事", appearance: source.appearance } }); expect(saved.scripts).toEqual(project.scripts);
});
it("inserts across pages only after an unsupported button action is explicitly rebound", () => {
  const project = applyWebPlayerAppearance(base(), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), componentTemplates: [template] } });
  const change = mount(project, { page: "reading", surface: "reading" }); fireEvent.click(screen.getByText("阅读自由组件与响应式布局")); click("组件库 · 内置与我的工程"); click("我的工程 · 1");
  expect(within(dialog()).getByRole("button", { name: "插入到当前页面" })).toBeDisabled(); expect(within(dialog()).getByLabelText("模板插入按钮动作")).toHaveValue("");
  fireEvent.change(within(dialog()).getByLabelText("模板插入按钮动作"), { target: { value: "menu" } }); click("插入到当前页面");
  expect(screen.queryByRole("dialog", { name: "组件模板库" })).toBeNull(); expect(screen.getByLabelText("组件名称")).toHaveValue("夜航按钮");
  click("更改动作"); expect(screen.getByRole("radio", { name: "阅读菜单" })).toBeChecked(); click("取消");
  click("应用玩家外观"); const skin = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!;
  expect(skin.layout?.reading).toMatchObject({ enabled: true, components: [{ text: "走进故事", action: "menu", hidden: false, locked: false }] }); expect(skin.componentTemplates).toEqual([template]);
});
it("applies a template style to a locked object with undo and redo while preserving its action and content", () => {
  const layout = defaultWebPlayerLayout(), row = { ...source, action: "menu" as const, locked: true }, style = saveLayoutTemplate([], "title", BUILTIN_LAYOUT_TEMPLATES[1]!.component, "描边模板", "copy").template;
  const project = applyWebPlayerAppearance(base(), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), componentTemplates: [style], layout: { ...layout, reading: { ...layout.reading, enabled: true, components: [row] } } } });
  const change = mount(project, { page: "reading", surface: "reading" }); click("选择组件：主入口"); click("组件库 · 内置与我的工程"); click("我的工程 · 1"); click("仅将样式套用到所选组件"); click("采用局部取用到页面草稿");
  expect(screen.getByLabelText("组件背景颜色HEX")).toBeDisabled(); click("撤销外观调整"); expect(screen.getByLabelText("组件背景颜色HEX")).toHaveValue("#8463c5"); click("重做外观调整"); click("应用玩家外观");
  const saved = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!.layout!.reading.components[0]; expect(saved).toEqual({ ...row, appearance: style.component.appearance });
});
it("opens the exact template from a material usage location and repairs a missing image without enabling its page", async () => {
  const project = base(), skin = { ...defaultWebPlayerSkin(), componentTemplates: [{ ...template, name: "便签插图", component: { ...BUILTIN_LAYOUT_TEMPLATES[4]!.component, assetId: "missing_picture" } }] };
  const canonical = { ...project, ui: { ...project.ui, preservedFields: { webPlayerAppearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin } } } };
  const change = mount(canonical, { page: "title", surface: "title", componentTemplateId: template.id, focusLabel: "模板图片" });
  await screen.findByRole("dialog", { name: "组件模板库" }); expect(screen.getByRole("dialog", { name: "编辑库内组件模板" })).toBeVisible();
  fireEvent.change(within(screen.getByRole("dialog", { name: "编辑库内组件模板" })).getByLabelText("组件图片"), { target: { value: "" } }); click("保存模板修改"); click("关闭组件库"); click("应用玩家外观");
  expect(readWebPlayerAppearance(change.mock.lastCall![0])?.skin?.componentTemplates?.[0]?.component.assetId).toBe(""); expect(readWebPlayerAppearance(change.mock.lastCall![0])?.skin?.layout).toBeUndefined();
});

it("locates a template adoption after cross-page undo even when two pages reuse the component ID",async()=>{
  const layout=defaultWebPlayerLayout();
  const other=createWebCustomPage("page_1","备用页"),target=createWebCustomPage("page_2","值班页");
  const row={...source,name:"返回按钮",text:"合上档案",action:"resume" as const};
  const pages=[{...other,layout:{...other.layout,components:[{...row,name:"另一页按钮"}]}},
    {...target,layout:{...target.layout,components:[row]}}];
  const project=applyWebPlayerAppearance(base(),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...layout,pages}}});
  const change=mount(project,{page:"custom",customPageId:target.id,componentId:row.id});
  click("图层取用预设：返回按钮");
  const dialog=within(screen.getByRole("dialog",{name:"为「返回按钮」取用预设"}));
  const outline=dialog.getByRole("option",{name:"描边次按钮"});
  fireEvent.change(dialog.getByLabelText("预设来源"),{target:{value:(outline as HTMLOptionElement).value}});
  click("采用局部取用到页面草稿");
  const feedback=within(screen.getByLabelText("对象外观反馈"));
  expect(feedback.getByRole("status")).toHaveTextContent("已采用「值班页 · 返回按钮」");
  fireEvent.click(within(screen.getByRole("navigation",{name:"游戏界面分区"})).getByRole("button",{name:/阅读与选项/}));
  click("撤销外观调整");
  expect(feedback.getByRole("status")).toHaveTextContent("已撤销「值班页 · 返回按钮」");
  click("定位对象");
  await waitFor(()=>expect(screen.getByRole("button",{name:"图层取用预设：返回按钮"})).toHaveFocus());
  expect(screen.queryByRole("button",{name:"选择组件：另一页按钮"})).toBeNull();
  expect(change).not.toHaveBeenCalled();
});
