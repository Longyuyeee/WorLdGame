import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type CanonicalProject } from "@world-studio/project-domain";
import { BUILTIN_LAYOUT_TEMPLATES, saveLayoutTemplate } from "./layout-component-templates";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { LayoutInteractionReuse } from "./LayoutInteractionReuse";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ project }: { project: CanonicalProject | null }) => <aside aria-label="静音复用候选">{JSON.stringify(project && readWebPlayerAppearance(project)?.skin?.layout?.reading?.components)}</aside> }));
const target = { ...BUILTIN_LAYOUT_TEMPLATES[1]!.component, id: "layout_1", text: "打开阅读菜单", name: "目标入口", action: "menu" as const, conditions: { visible: { match: "all" as const, rules: [{ variableId: "flag", operator: "eq" as const, value: true }] } } };
const template = saveLayoutTemplate([], "title", { ...BUILTIN_LAYOUT_TEMPLATES[0]!.component, conditions: { selected: { match: "all", rules: [{ variableId: "score", operator: "gte", value: 80 }] } }, interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 5 }] } }, "好感互动", "copy").template;
function project() {
  const base = createProjectTemplate("局部复用", "018f08d8-71a1-7bc2-a627-2f4a843ee455"), layout = defaultWebPlayerLayout();
  return applyWebPlayerAppearance({ ...base, variables: { ...base.variables, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 20, scope: "story" }, { id: "flag", name: "开启", type: "boolean", defaultValue: true, scope: "story" }] } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), componentTemplates: [template], layout: { ...layout, reading: { ...layout.reading, enabled: true, components: [target] } } } });
}
it("previews a scoped candidate without writing, applies once, supports undo/redo and save/reopen", () => {
  const p = project(), change = vi.fn(); render(<SettingsWorkspace project={p} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} appearanceLocation={{ page: "reading", surface: "reading" }} />);
  fireEvent.click(screen.getByRole("button", { name: "选择组件：目标入口" })); fireEvent.click(screen.getByRole("button", { name: "组件库 · 内置与我的工程" }));
  const dialog = within(screen.getByRole("dialog", { name: "组件模板库" })); fireEvent.click(dialog.getByRole("button", { name: "条件与动作复用" }));
  const apply = dialog.getByRole("button", { name: "应用所选条件与动作" }); expect(apply).toBeDisabled();
  fireEvent.click(dialog.getByLabelText("复用条件：何时选中")); expect(apply).toBeEnabled(); expect(dialog.getByLabelText("静音复用候选").textContent).toContain('"value":80'); expect(change).not.toHaveBeenCalled();
  fireEvent.change(dialog.getByLabelText("局部复用预览对照"), { target: { value: "before" } }); expect(dialog.getByLabelText("静音复用候选").textContent).not.toContain('"value":80');
  fireEvent.click(apply); expect(screen.getByLabelText("静音复用候选").textContent).toContain('"value":80');
  fireEvent.click(screen.getByRole("button", { name: "撤销外观调整" })); expect(screen.getByLabelText("静音复用候选").textContent).not.toContain('"value":80');
  fireEvent.click(screen.getByRole("button", { name: "重做外观调整" })); expect(screen.getByLabelText("静音复用候选").textContent).toContain('"value":80'); fireEvent.click(screen.getByRole("button", { name: "应用玩家外观" }));
  expect(change).toHaveBeenCalledOnce(); const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.layout!.reading.components[0]).toEqual({ ...target, conditions: { ...target.conditions, selected: template.component.conditions!.selected } }); expect(skin.componentTemplates).toEqual([template]); expect(saved.variables).toEqual(p.variables); expect(saved.scripts).toEqual(p.scripts);
});
it("filters typed choices and disables apply after a mapping becomes incomplete", () => {
  const p = project(), apply = vi.fn(); render(<LayoutInteractionReuse template={template} target={target} surface="reading" project={p} previewProject={p} reader={null} onApply={apply} />);
  fireEvent.click(screen.getByLabelText("复用点击变量操作")); const mapping = screen.getByLabelText("对应变量：好感度"); expect(within(mapping).getAllByRole("option")).toHaveLength(2);
  fireEvent.change(mapping, { target: { value: "" } }); expect(screen.getByRole("button", { name: "应用所选条件与动作" })).toBeDisabled(); expect(apply).not.toHaveBeenCalled();
  fireEvent.change(mapping, { target: { value: "score" } }); fireEvent.change(screen.getByLabelText("复用操作完成后"), { target: { value: "action" } }); fireEvent.click(screen.getByRole("button", { name: "应用所选条件与动作" })); expect(apply).toHaveBeenCalledWith({ ...target, interaction: { then: "action", operations: template.component.interaction!.operations } });
});
