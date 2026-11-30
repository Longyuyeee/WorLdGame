import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, loadProject, readWebPlayerAppearance, saveProject, type CanonicalProject, type WebReadingObject } from "@world-studio/project-domain";
import { ChoiceStateEffectsDialog } from "./ChoiceStateEffectsDialog";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { choiceOptionProject, optionObject, optionRow, optionScope } from "./choice-option-test-fixture";
import { applyReadingEffectFields } from "./reading-effect-selection";
import { exportPlayerSkinPreset, importPlayerSkinPreset } from "./player-skin-preset";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ project, previewLabel, readingObject }: { project: CanonicalProject | null; previewLabel?: string; readingObject?: unknown }) => <output data-testid={previewLabel ? "option-demo" : "option-appearance"}>{JSON.stringify({ skin: project ? readWebPlayerAppearance(project)?.skin : null, readingObject })}</output> }));
const scope = () => { const dialog = screen.queryByRole("dialog", { name: "各状态独立效果与试看" }); return dialog ? within(dialog) : screen; };
const press = (name: string) => fireEvent.click(scope().getByRole("button", { name })), change = (name: string, value: string) => fireEvent.change(scope().getByLabelText(name), { target: { value } });
const demo = () => JSON.parse(screen.getByTestId("option-demo").textContent!);
function setup(object: WebReadingObject = optionObject()) { const applied = vi.fn(), closed = vi.fn(); render(<ChoiceStateEffectsDialog object={object} target="choiceNumber" project={choiceOptionProject(object)} reader={null} library={[]} onApply={applied} onClose={closed} />); change("编号效果编辑范围", "option:take_right"); return { applied, closed }; }
it("overrides only the edited state, previews source scope and inherited comparison, then adopts once without changing story or common stages", () => {
  const { applied } = setup(); press("编辑焦点效果"); change("组件动效时长", "1200");
  expect(scope().getByText("选择分支与选项").closest("details")).not.toHaveAttribute("open");
  expect(scope().getByText("状态试验与重开").closest("details")).not.toHaveAttribute("open");
  const saved = demo().skin.readingObjects.choiceNumber; expect(saved.choiceOptionStates).toEqual([{ ...optionScope, states: { focus: optionRow(1200) } }]); expect(saved.choiceStateMotion).toEqual(optionObject().choiceStateMotion);
  fireEvent.click(scope().getByLabelText("对照当前选项的统一效果")); expect(demo().skin.readingObjects.choiceNumber.choiceOptionStates).toEqual([]); fireEvent.click(scope().getByLabelText("对照当前选项的统一效果")); press("只看所选状态效果"); expect(demo().readingObject).toMatchObject({ motionInstance: 1, choiceScope: { sceneId: "garden", choiceId: "garden_choice" } });
  press("采用各状态效果"); expect(applied).toHaveBeenCalledOnce(); const object = applied.mock.lastCall![0]; expect(object.motion).toEqual(optionObject().motion);
  const base = choiceOptionProject(), appearance = readWebPlayerAppearance(base)!; const project = applyWebPlayerAppearance(base, { ...appearance, skin: { ...appearance.skin!, readingObjects: { choiceNumber: object } } }); expect(loadProject(saveProject(project)).scripts).toEqual(base.scripts);
});
it("restores one state or all local inheritance and follows subsequent global edits without keeping a stale snapshot", () => {
  const { applied } = setup({ ...optionObject(), choiceOptionStates: [{ ...optionScope, states: { focus: optionRow(1200) } }] });
  press("编辑焦点效果"); press("继承与复用"); press("恢复当前状态继承"); expect(demo().skin.readingObjects.choiceNumber.choiceOptionStates).toBeUndefined();
  change("编号效果编辑范围", "uniform"); change("组件动效时长", "950"); change("编号效果编辑范围", "option:take_right"); expect(scope().getByLabelText("组件动效时长")).toHaveValue(950);
  change("本项独立模式", "off"); press("继承与复用"); press("恢复本项全部继承"); expect(demo().skin.readingObjects.choiceNumber.choiceOptionStates).toBeUndefined(); press("采用各状态效果"); expect(applied.mock.lastCall![0].choiceStateMotion.states.focus.cue.duration).toBe(950);
});
it("copies selected states to other options and stages a binding-free reusable style; borrowing it keeps mode and priority", () => {
  const { applied } = setup(); press("编辑焦点效果"); change("组件动效时长", "1200"); press("继承与复用"); fireEvent.click(scope().getByText("复制到本分支的其他选项")); fireEvent.click(scope().getByLabelText("复制目标：留在庭院读完来信")); press("复制到所选选项");
  const rows = demo().skin.readingObjects.choiceNumber.choiceOptionStates; expect(rows).toHaveLength(2); expect(rows[1].states.focus.cue.duration).toBe(1200); expect(rows[1].enabled).toBeUndefined(); expect(rows[1].priority).toBeUndefined();
  fireEvent.click(scope().getByText("把本项效果存为对象样式")); change("本项效果样式名称", "特别选项 · 焦点"); press("保存本项效果为对象样式"); expect(applied).not.toHaveBeenCalled();
  press("采用各状态效果"); const preset = applied.mock.lastCall![2][0]; expect(preset.object.choiceOptionStates).toBeUndefined(); expect(preset.object.choiceStateMotion.states.focus.cue.duration).toBe(1200);
  const current = { ...optionObject(), choiceOptionStates: rows }, source = preset.object; expect(applyReadingEffectFields(current, source, ["choiceStateFocus"], "choiceNumber").choiceOptionStates).toEqual(rows);
});
it("cancels local edits and supports outer undo, named style staging and ordinary skin exchange through the real settings workspace", () => {
  const base = choiceOptionProject(), changed = vi.fn(); render(<SettingsWorkspace project={base} saveStatus="saved" onProjectChange={changed} onSave={() => {}} onClose={() => {}} />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "游戏界面分区" })).getByRole("button", { name: /阅读与选项/u })); press("选项编号"); press("阶段动效"); press("各状态独立效果与试看"); change("编号效果编辑范围", "option:take_right"); change("组件动效时长", "1300"); press("取消各状态调整");
  const current = () => JSON.parse(screen.getByTestId("option-appearance").textContent!).skin; expect(current().readingObjects.choiceNumber.choiceOptionStates).toBeUndefined();
  press("各状态独立效果与试看"); change("编号效果编辑范围", "option:take_right"); change("组件动效时长", "1300"); press("采用各状态效果"); press("撤销外观调整"); expect(current().readingObjects.choiceNumber.choiceOptionStates).toBeUndefined(); press("重做外观调整"); expect(current().readingObjects.choiceNumber.choiceOptionStates[0].states.hover.cue.duration).toBe(1300); press("应用玩家外观");
  const saved = loadProject(saveProject(changed.mock.lastCall![0])), appearance = readWebPlayerAppearance(saved)!;
  expect(importPlayerSkinPreset(exportPlayerSkinPreset(saved, appearance, "本项覆盖"), base, readWebPlayerAppearance(base)!).appearance.skin).toEqual(appearance.skin);
}, 60000);
