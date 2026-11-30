import { chooseEditorControl } from "./editor-workspace-test-controls";
import { fireEvent,render,screen,waitFor,within } from "@testing-library/react";
import { createProjectTemplate } from "@world-studio/project-domain";
import { describe,expect,it } from "vitest";
import { App } from "./App";

function openTools(label = "场景工具") {
  fireEvent.click(screen.getByRole("button", { name: label }));
  return within(screen.getByRole("dialog", { name: "场景工具" }));
}

function insertKind(panel: ReturnType<typeof within>, kind: string) {
  fireEvent.change(panel.getByLabelText("插入 P0 语句类型"), { target: { value: kind } });
  return panel.getByRole("button", { name: "＋ 插入" });
}

function closeDialog(name: string) {
  fireEvent.click(within(screen.getByRole("dialog", { name })).getByRole("button", { name: "关闭" }));
}

describe("N21 Writer/Sequence user workflow",()=>{
  it("blocks invalid reference inserts in a blank project and explains the required entity",()=>{
    render(<App initialProject={createProjectTemplate("Blank N21", "blank-n21-requirement")}/>);
    const tools = openTools();
    expect(tools.getByRole("button", { name: "＋ 插入" })).toBeDisabled();
    expect(tools.getByText(/还没有角色/)).toBeVisible();
    expect(insertKind(tools, "set")).toBeDisabled();
    expect(tools.getByText(/还没有变量/)).toBeVisible();
    fireEvent.click(insertKind(tools, "audio"));
    const audio=within(screen.getByRole('dialog',{name:'添加音频演出'}));expect(audio.getByRole('button',{name:'插入演出'})).toBeDisabled();expect(audio.getByText('请选择适合当前演出的素材')).toBeVisible();
    fireEvent.submit(audio.getByRole('form',{name:'新增音频演出'}));expect(screen.queryByRole('button',{name:/选择演出：.*asset_missing/})).not.toBeInTheDocument();
    fireEvent.click(audio.getByRole('button',{name:'关闭演出插入面板'}));
    expect(insertKind(tools, "narration")).toBeEnabled();
  });

  it("builds valid branching cards and refuses missing variable or asset references",()=>{
    render(<App/>);
    fireEvent.click(insertKind(openTools(), "dialogue"));
    expect(screen.getByRole("button",{name:/选择对白：新对白/})).toBeVisible();
    closeDialog("编辑对白");
    const workspace=screen.getByTestId("workspace-shell");
    const revision=Number(workspace.getAttribute("data-source-revision"));
    const tools = openTools();
    fireEvent.click(insertKind(tools, "choice"));
    const choice=within(screen.getByRole("dialog",{name:"添加故事分支"}));
    const submit=choice.getByRole("button",{name:"插入分支"});
    expect(submit).toBeDisabled();
    expect(workspace).toHaveAttribute("data-source-revision",String(revision));
    fireEvent.change(choice.getByLabelText("选择提示"),{target:{value:"请选择"}});
    for(const [index,label] of [[1,"留下"],[2,"继续"]] as const){
      const target=choice.getByLabelText(`选项 ${index} 的目标场景`) as HTMLSelectElement;
      fireEvent.change(choice.getByLabelText(`选项 ${index} 的文字`),{target:{value:label}});
      fireEvent.change(target,{target:{value:target.options[1]!.value}});
    }
    fireEvent.click(submit);expect(screen.getByRole("button",{name:/选择选择：请选择/})).toBeVisible();
    expect(workspace).toHaveAttribute("data-source-revision",String(revision+1));
    for (const value of ["set", "condition"]) expect(insertKind(tools, value)).toBeDisabled();
    for (const [kind, name] of [["background", "添加背景演出"], ["audio", "添加音频演出"]] as const) {
      fireEvent.click(insertKind(tools, kind));
      const dialog = within(screen.getByRole("dialog", { name }));
      expect(dialog.getByRole("button", { name: "插入演出" })).toBeDisabled();
      fireEvent.click(dialog.getByRole("button", { name: "关闭演出插入面板" }));
    }
    fireEvent.click(insertKind(tools, "label"));
    closeDialog("编辑标签");
    fireEvent.click(insertKind(openTools(), "end"));
    expect(screen.getByRole("form",{name:"结局类型化参数"})).toBeVisible();expect(workspace).toHaveAttribute("data-source-revision",String(revision+3));
    closeDialog("编辑结局");
    chooseEditorControl("tab", "脚本");const source=(screen.getByLabelText("权威脚本编辑器") as HTMLTextAreaElement).value;
    expect(source).toContain('choice "请选择"');expect(source).toContain('"留下" ->');expect(source).toContain("label label_ui_");expect(source).toContain('end "新结局"');expect(source).not.toContain("asset_missing");expect(source).not.toContain("set flag");
  });

  it("returns to the cards for multi-select and applies actions to the selected steps", async () => {
    render(<App/>);
    const tools = openTools();
    expect(tools.getByRole("button", { name: "＋ 插入" })).toHaveAttribute("aria-keyshortcuts", "Control+Enter");
    fireEvent.click(tools.getByRole("button", { name: "多选步骤" }));
    expect(screen.queryByRole("dialog", { name: "场景工具" })).not.toBeInTheDocument();
    expect(fireEvent.keyDown(window, { key: "Enter", ctrlKey: true })).toBe(true);
    const cards = within(screen.getByLabelText(/^剧情步骤/)).getAllByRole("button");
    await waitFor(() => expect(cards[0]).toHaveFocus());
    fireEvent.keyDown(cards[1]!, { key: "Enter", shiftKey: true });
    expect(cards[0]).toHaveAttribute("aria-pressed", "true");
    expect(cards[1]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("已选 2 步")).toBeVisible();
    const selection = openTools("整理所选");
    fireEvent.click(selection.getByRole("button", { name: "折叠" }));
    expect(screen.getAllByText("已折叠")).toHaveLength(2);
    fireEvent.click(selection.getByRole("button", { name: "展开" }));
    expect(screen.queryByText("已折叠")).not.toBeInTheDocument();
    fireEvent.click(selection.getByRole("button", { name: "继续选择" }));
    fireEvent.click(screen.getByRole("button", { name: "结束多选" }));
    expect(cards[0]).not.toHaveAttribute("aria-pressed");
  });
});
