import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type CanonicalProject, type WebLayoutInteractionPreset } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { BUILTIN_LAYOUT_TEMPLATES } from "./layout-component-templates";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ project }: { project: CanonicalProject | null }) => <output data-testid="group-preview">{JSON.stringify(project && readWebPlayerAppearance(project)?.skin)}</output> }));
const component = { ...BUILTIN_LAYOUT_TEMPLATES[1]!.component, id: "layout_1", name: "线索按钮", text: "获得线索", conditions: { selected: { match: "all" as const, rules: [{ variableId: "score", operator: "gte" as const, value: 80 }] } }, interaction: { then: "none" as const, operations: [{ variableId: "score", operation: "add" as const, value: 2 }] } };
const condition: WebLayoutInteractionPreset = { id: "interaction_1", name: "既有门槛", kind: "condition", group: component.conditions.selected };
function base() { const p = createProjectTemplate("独立组", "018f08d8-71a1-7bc2-a627-2f4a843ee454"); return { ...p, variables: { ...p.variables, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "已解锁", type: "boolean", defaultValue: false, scope: "story" }] } }; }
function project(presets: readonly WebLayoutInteractionPreset[] = []) { const p = base(), layout = defaultWebPlayerLayout(); return applyWebPlayerAppearance(p, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), interactionPresets: presets, layout: { ...layout, title: { ...layout.title, enabled: true, components: [component] } } } }); }
function mount(p: CanonicalProject) { const change = vi.fn(); render(<SettingsWorkspace project={p} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />); return change; }
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
const library = () => within(screen.getByRole("dialog", { name: "条件与动作库" }));
const preview = () => JSON.parse(screen.getByTestId("group-preview").textContent!);
it("extracts a condition independently, edits and saves it, applies once with undo/redo and preserves it on reopen", () => {
  const p = project(), change = mount(p); click("选择组件：线索按钮"); click("条件与动作库"); const d = library();
  fireEvent.click(d.getByRole("button", { name: "从所选组件提取" })); fireEvent.click(d.getByRole("button", { name: "提取并编辑这组内容" }));
  fireEvent.change(d.getByLabelText("条件1比较值"), { target: { value: "50" } }); fireEvent.change(d.getByLabelText("条件动作组名称"), { target: { value: "我的门槛" } }); fireEvent.click(d.getByRole("button", { name: "保存为工程条件组" }));
  fireEvent.click(d.getByRole("button", { name: "编辑组内容" })); expect(d.getByLabelText("条件动作组同名处理")).toHaveValue("replace"); fireEvent.change(d.getByLabelText("条件动作组名称"), { target: { value: "重新命名的门槛" } }); fireEvent.click(d.getByRole("button", { name: "保存为工程条件组" }));
  expect(change).not.toHaveBeenCalled(); expect(JSON.parse(d.getByTestId("group-preview").textContent!).layout.title.components[0].conditions.selected.rules[0].value).toBe(50);
  fireEvent.click(d.getByRole("button", { name: "将这次内容套用到所选组件" })); expect(screen.getByLabelText("条件1比较值")).toHaveValue(50);
  click("撤销外观调整"); expect(preview().layout.title.components[0].conditions.selected.rules[0].value).toBe(80); expect(preview().interactionPresets).toHaveLength(1);
  click("重做外观调整"); click("应用玩家外观"); const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.interactionPresets).toHaveLength(1); expect(Object.keys(skin.interactionPresets![0]!).sort()).toEqual(["group", "id", "kind", "name"]); expect(skin.layout!.title.components[0]!.interaction).toEqual(component.interaction); expect(saved.variables).toEqual(p.variables); expect(saved.scripts).toEqual(p.scripts);
});
it("edits a numeric action group, reorders its operations and appends without changing the target's original action", () => {
  const p = project(), change = mount(p); click("选择组件：线索按钮"); click("内容与动作"); click("条件与动作库"); const d = library();
  fireEvent.click(d.getByRole("button", { name: "选择动作组：增加数值" })); fireEvent.click(d.getByRole("button", { name: "编辑组内容" }));
  fireEvent.change(d.getByLabelText("变量动作值"), { target: { value: "7" } }); fireEvent.click(d.getByRole("button", { name: "复制变量动作" })); fireEvent.change(d.getByLabelText("变量动作值"), { target: { value: "3" } }); fireEvent.click(d.getByRole("button", { name: "上移变量动作" }));
  fireEvent.change(d.getByLabelText("条件动作组名称"), { target: { value: "两次加分" } }); fireEvent.change(d.getByLabelText("动作组完成后"), { target: { value: "action" } }); fireEvent.click(d.getByRole("button", { name: "保存为工程动作组" }));
  fireEvent.change(d.getByLabelText("动作组套用方式"), { target: { value: "append" } }); fireEvent.click(d.getByRole("button", { name: "将这次内容套用到所选组件" })); click("应用玩家外观");
  const skin = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!, next = skin.layout!.title.components[0]!;
  expect(next.interaction!.operations.map(row => row.value)).toEqual([2, 3, 7]); expect(next.interaction!.then).toBe("action"); expect(next.action).toBe(component.action); expect(next.conditions).toEqual(component.conditions); expect(skin.interactionPresets![0]).toMatchObject({ kind: "actions", interaction: { operations: [{ value: 3 }, { value: 7 }], then: "action" } });
});
it("keeps a library-only native page native and discards a temporary edit when the dialog closes", () => {
  const change = mount(base()); fireEvent.click(screen.getByText("标题自由组件与响应式布局")); click("条件与动作库"); let d = library();
  expect(d.getByRole("button", { name: "将这次内容套用到所选组件" })).toBeDisabled(); fireEvent.click(d.getByRole("button", { name: "编辑组内容" })); fireEvent.change(d.getByLabelText("条件1比较值"), { target: { value: "99" } }); fireEvent.click(d.getByRole("button", { name: "关闭条件与动作库" })); expect(screen.getByRole("button", { name: "应用玩家外观" })).toBeDisabled();
  click("条件与动作库"); d = library(); fireEvent.click(d.getByRole("button", { name: "编辑组内容" })); expect(d.getByLabelText("条件1比较值")).toHaveValue(50); fireEvent.click(d.getByRole("button", { name: "保存为工程条件组" })); fireEvent.click(d.getByRole("button", { name: "关闭条件与动作库" })); click("应用玩家外观");
  const skin = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!; expect(skin.libraryOnly).toBe("native"); expect(skin.layout).toBeUndefined(); expect(skin.interactionPresets).toHaveLength(1);
});
it("locates a matching component in another page without applying a group or writing the project", () => {
  const p = project([condition]), skin = readWebPlayerAppearance(p)!.skin!, layout = skin.layout!, reading = { ...component, id: "layout_2", name: "阅读线索", action: "menu" as const };
  const change = mount(applyWebPlayerAppearance(p, { ...readWebPlayerAppearance(p)!, skin: { ...skin, layout: { ...layout, reading: { ...layout.reading, enabled: true, components: [reading] } } } }));
  click("选择组件：线索按钮"); click("条件与动作库"); const d = library(); fireEvent.click(d.getByRole("button", { name: "编辑组内容" })); expect(d.getByLabelText("条件动作组同名处理")).toHaveValue("replace"); fireEvent.click(d.getByRole("button", { name: "相同内容的位置 · 2" }));
  const row = d.getByText("阅读 · 阅读线索").closest("li")!; fireEvent.click(within(row).getByRole("button", { name: "定位到这个组件" }));
  expect(screen.queryByRole("dialog", { name: "条件与动作库" })).toBeNull(); expect(screen.getByLabelText("组件名称")).toHaveValue("阅读线索"); expect(screen.getByLabelText("何时选中")).toHaveAttribute("aria-pressed", "true"); expect(change).not.toHaveBeenCalled();
});
