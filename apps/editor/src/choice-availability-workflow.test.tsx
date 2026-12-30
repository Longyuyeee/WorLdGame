import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { CanonicalProject } from "@world-studio/project-domain";
import { ChoiceAvailabilityDialog } from "./ChoiceAvailabilityDialog";
import { SceneActionSettings } from "./SceneActionSettings";
import { ChoiceInspector } from "./ChoiceInspector";
import { choiceAvailabilityFixture, conditionalProject } from "./choice-availability-fixture";
import { projectCanonicalForEditor } from "./canonical-project-adapter";
import { choiceDraft, type ChoiceStatement } from "./choice-edit";

vi.mock("./player-skin-preview", async importOriginal => ({
  ...await importOriginal<typeof import("./player-skin-preview")>(),
  PlayerSkinPreview: ({ storyPreview }: { storyPreview: CanonicalProject }) => <output data-testid="conditions-player">{JSON.stringify(storyPreview)}</output>,
}));
const ui = () => within(screen.getByRole("dialog"));
const change = (label: string, value: string) => fireEvent.change(ui().getByLabelText(label), { target: { value } });
const press = (label: string) => fireEvent.click(ui().getByRole("button", { name: label }));
const toggle = () => fireEvent.click(ui().getByRole("checkbox", { name: "满足条件才可选择" }));
const list = () => ui().getByRole("list", { name: "条件试看结果" });
function setup(project = choiceAvailabilityFixture(), enabledWhen?: string) {
  const story = projectCanonicalForEditor(project).project;
  const statement = story.scenes[0]!.statements[0] as ChoiceStatement;
  const initial = choiceDraft(statement);
  const draft = enabledWhen === undefined ? initial : { ...initial, options: initial.options.map(row => row.id === "take_right" ? { ...row, enabledWhen } : row) };
  const onApply = vi.fn(), onClose = vi.fn();
  render(<ChoiceAvailabilityDialog project={project} reader={null} sceneId="garden" choiceId="garden_choice" draft={draft}
    optionId="take_right" variables={story.variables!} onApply={onApply} onClose={onClose}/>);
  return { project, onApply, onClose };
}

it("edits multiple typed rules, compares all and any against temporary values, and applies only to the chosen option", () => {
  const { project, onApply, onClose } = setup();
  toggle();
  change("可选条件规则 1 比较值", "3");
  press("＋ 添加规则");
  expect(ui().getByLabelText("可选条件规则 2 变量")).toHaveValue("letter");
  change("不可选原因", "至少 3 点好感，并收到来信");
  expect(list()).toHaveTextContent("锁定去车站迎接来信的人至少 3 点好感，并收到来信");
  fireEvent.click(ui().getByText(/临时变量试看/));
  change("试看 好感度", "4");
  expect(list()).toHaveTextContent("锁定");
  change("可选条件匹配方式", "any");
  expect(list()).not.toHaveTextContent("锁定");
  press("撤销条件调整");
  expect(list()).toHaveTextContent("锁定");
  change("试看 收到来信", "true");
  expect(list()).not.toHaveTextContent("锁定");
  const preview = JSON.parse(screen.getByTestId("conditions-player").textContent!);
  expect(preview.variables.variables[0].defaultValue).toBe(4);
  expect(project.variables.variables[0]!.defaultValue).toBe(0);
  press("应用条件与分支");
  expect(onApply.mock.lastCall![0].options[1]).toMatchObject({ id:"take_right", targetSceneId:"option_end", enabledWhen:"affection >= 3 && letter == true" });
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("copies only conditions, supports local undo and redo, and resets to unconditional selection", () => {
  const { onApply } = setup(conditionalProject());
  fireEvent.click(ui().getByText("复用或重置条件"));
  fireEvent.click(ui().getByRole("checkbox", { name:"留在庭院读完来信" }));
  press("复制条件到所选项");
  change("条件编辑选项", "take_left");
  expect(ui().getByLabelText("可选条件规则 1 比较值")).toHaveValue(3);
  press("显示条件");
  expect(ui().getByRole("checkbox", { name:"满足条件才显示" })).not.toBeChecked();
  press("撤销条件调整");
  expect(ui().getByRole("checkbox", { name:"满足条件才显示" })).toBeChecked();
  press("重做条件调整");
  press("恢复本项始终显示与可选");
  press("应用条件与分支");
  expect(onApply.mock.lastCall![0].options[0]).toEqual({ id:"take_left", label:"留在庭院读完来信", targetSceneId:"option_end" });
  expect(onApply.mock.lastCall![0].options[1].enabledWhen).toBe("affection >= 3");
});

it("preserves complex and older source until an explicit rule replacement and permits undo", () => {
  const source = 'letter && ( affection >= 3 || route == "庭院" )';
  const { onApply } = setup(undefined, source);
  expect(ui().getByLabelText("可选条件表达式")).toHaveValue(source);
  expect(ui().getByRole("button", { name:"变量规则" })).toBeDisabled();
  press("用新规则替换表达式");
  expect(ui().getByLabelText("可选条件规则 1 变量")).toHaveValue("affection");
  press("撤销条件调整");
  expect(ui().getByLabelText("可选条件表达式")).toHaveValue(source);
  change("不可选原因", "先读来信");
  press("应用条件与分支");
  expect(onApply.mock.lastCall![0].options[1].enabledWhen).toBe(source);
});

it("blocks unfinished rule values and unknown expressions without losing the editable draft", () => {
  const { onApply, onClose } = setup();
  toggle();
  change("可选条件规则 1 比较值", "");
  expect(ui().getByRole("button", { name:"应用条件与分支" })).toBeDisabled();
  expect(ui().getByLabelText("可选条件规则 1 比较值")).toHaveValue(null);
  change("可选条件规则 1 比较值", "4");
  press("编辑表达式");
  change("可选条件表达式", "missing > 1");
  expect(ui().getByRole("alert")).toHaveTextContent("未登记");
  expect(screen.queryByTestId("conditions-player")).toBeNull();
  change("可选条件表达式", "affection > 1");
  fireEvent.click(ui().getByText(/临时变量试看/));
  change("试看 好感度", "");
  expect(ui().getByRole("alert")).toHaveTextContent("有限数字");
  press("取消本轮条件");
  expect(onClose).toHaveBeenCalled();
  expect(onApply).not.toHaveBeenCalled();
});

it("compares two independent trial situations and only sends the chosen values to the preview", () => {
  const { project, onApply } = setup(conditionalProject());
  const open = () => press("比较两组变量");
  const comparison = () => within(screen.getByRole("dialog", { name: "分支情境对照" }));
  const caseButton = (label: string) => comparison().getByRole("button", { name: label });
  const setCase = (label: string, value: string) => fireEvent.change(comparison().getByLabelText(label), { target: { value } });
  const result = (option: string) => comparison().getByRole("row", { name: new RegExp(option) });
  open();
  setCase("情境 A 好感度", "1");
  fireEvent.click(caseButton("复制 A 到 B"));
  expect(comparison().getByLabelText("情境 B 好感度")).toHaveValue(1);
  setCase("情境 B 好感度", "4");
  setCase("情境 B 收到来信", "true");
  const [first, second] = within(result("去车站迎接来信的人")).getAllByRole("cell");
  expect(first).toHaveAttribute("data-result", "locked");
  expect(second).toHaveAttribute("data-result", "ready");
  expect(within(result("留在庭院读完来信")).getAllByRole("cell")[0]).toHaveAttribute("data-result", "hidden");
  setCase("情境 A 好感度", "");
  expect(caseButton("用情境 A 试看")).toBeDisabled();
  expect(caseButton("用情境 B 试看")).toBeEnabled();
  fireEvent.click(caseButton("用情境 B 试看"));
  expect(list()).not.toHaveTextContent(/锁定|隐藏/);
  const preview = JSON.parse(screen.getByTestId("conditions-player").textContent!);
  expect(preview.variables.variables[0].defaultValue).toBe(4);
  expect(project.variables.variables[0]!.defaultValue).toBe(0);
  expect(onApply).not.toHaveBeenCalled();
  open();
  expect(comparison().getByLabelText("情境 B 好感度")).toHaveValue(4);
  fireEvent.click(caseButton("恢复 A 默认值"));
  expect(comparison().getByLabelText("情境 A 好感度")).toHaveValue(0);
  fireEvent.click(caseButton("编辑条件：留在庭院读完来信"));
  expect(ui().getByLabelText("条件编辑选项")).toHaveValue("take_left");
  expect(ui().getByRole("button", { name: "显示条件" })).toHaveAttribute("aria-pressed", "true");
});

it("opens from the exact writing option and retains the entire unsaved branch draft", () => {
  const project = choiceAvailabilityFixture(), story = projectCanonicalForEditor(project).project;
  const statement = story.scenes[0]!.statements[0] as ChoiceStatement, applied = vi.fn();
  render(<ChoiceInspector statement={statement} scenes={story.scenes} variables={story.variables!} sceneId="garden" project={project}
    disabled={false} createId={() => "new"} onDirtyChange={() => undefined} onApply={applied} onOpenTarget={() => undefined}/>);
  fireEvent.change(screen.getByLabelText("选择提示"), { target:{ value:"你会赴约吗？" } });
  fireEvent.click(screen.getByRole("button", { name:"编辑选项 2" }));
  fireEvent.change(within(screen.getByRole("group", { name:"选项 2" })).getByLabelText("选项文本"), { target:{ value:"一起去车站" } });
  fireEvent.click(screen.getByRole("button", { name:"编辑选项 2 的显示与可选条件" }));
  expect(ui().getByLabelText("条件编辑选项")).toHaveValue("take_right");
  toggle();
  press("编辑表达式");
  change("可选条件表达式", "letter");
  press("变量规则");
  expect(ui().getByLabelText("可选条件规则 1 变量")).toHaveValue("letter");
  press("应用条件与分支");
  expect(applied).toHaveBeenCalledTimes(1);
  expect(applied.mock.lastCall![0]).toMatchObject({ prompt:"你会赴约吗？", options:[{ id:"take_left" }, { id:"take_right", label:"一起去车站", enabledWhen:"letter" }] });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("opens conditions for the chosen identity after sorting and returns without applying", () => {
  const project = choiceAvailabilityFixture(), story = projectCanonicalForEditor(project).project;
  const statement = story.scenes[0]!.statements[0] as ChoiceStatement, apply = vi.fn();
  render(<ChoiceInspector statement={statement} scenes={story.scenes} variables={story.variables!} sceneId="garden" project={project}
    disabled={false} createId={() => "new"} onDirtyChange={() => undefined} onApply={apply} onOpenTarget={() => undefined}/>);
  fireEvent.change(screen.getByLabelText("快速定位选项"), {target:{value:"take_right"}});
  fireEvent.click(screen.getByRole("button",{name:"上移选项 2"}));
  const entry = screen.getByRole("button",{name:"条件与试看"});
  fireEvent.click(entry);
  expect(ui().getByLabelText("条件编辑选项")).toHaveValue("take_right");
  press("取消本轮条件");
  expect(apply).not.toHaveBeenCalled();
  expect(screen.getByLabelText("快速定位选项")).toHaveValue("take_right");
});

it("swaps complete hit areas, preserving the notes and unmatched actions", () => {
  const project=choiceAvailabilityFixture();
  const positions={a:{x:15,y:40,width:11,height:9},b:{x:65,y:60,width:20,height:17},c:{x:46,y:28}};
  const board={layout:"journal" as const,day:"",funds:"",currency:"",startDate:"2026-01-01",notes:{a:"说明"},back:"",sceneActions:positions};
  const update=vi.fn();
  render(<SceneActionSettings board={board} options={[{id:"a",label:"甲"},{id:"b",label:"乙"},{id:"c",label:"丙"}]}
    project={project} reader={null} update={update}/>);
  fireEvent.click(screen.getByText(/场景行动 ·/));
  fireEvent.change(screen.getByLabelText("互换对象"),{target:{value:"b"}});
  fireEvent.click(screen.getByText("互换位置"));
  expect(update).toHaveBeenCalledWith({...board,sceneActions:{a:positions.b,b:positions.a,c:positions.c}});
  expect(board.sceneActions.a.x).toBe(15);
});
