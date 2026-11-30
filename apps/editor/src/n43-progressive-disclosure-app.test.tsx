import { chooseEditorControl, inspectEditorWorkspace } from "./editor-workspace-test-controls";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => vi.unstubAllGlobals());

describe("N43-E2 Beginner/Pro reversible disclosure", () => {
  it("hides complexity without changing the selected story fact and restores Pro tools", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    render(<App autosaveDebounceMs={60_000} />);
    await screen.findByRole("button", { name: "保存到本机" });
    const projectSearch = screen.getByRole("searchbox", { name: "全局搜索" });
    fireEvent.change(projectSearch, { target: { value: "风中的天台" } });
    fireEvent.click(await screen.findByRole("option", { name: /打开场景 · 风中的天台/ }));
    fireEvent.click(screen.getByRole("button", { name: /选择对白：留言里提到的那颗星/ }));
    const closeStep = () => fireEvent.click(within(screen.getByRole("dialog", { name: "编辑对白" })).getByRole("button", { name: "关闭" }));
    closeStep();
    chooseEditorControl("radio", "演出");

    const shell = screen.getByTestId("workspace-shell");
    expect(shell).toHaveAttribute("data-context-statement-id", "stmt_rooftop_001");
    expect(shell).toHaveAttribute("data-experience-level", "pro");
    inspectEditorWorkspace(controls => expect(controls.getByRole("tab", { name: "脚本" })).toBeVisible());
    expect(screen.getByLabelText("图形化演出轨道")).toBeVisible();

    chooseEditorControl("radio", "入门");
    expect(shell).toHaveAttribute("data-experience-level", "beginner");
    expect(shell).toHaveAttribute("data-context-statement-id", "stmt_rooftop_001");
    inspectEditorWorkspace(controls => expect(controls.queryByRole("tab", { name: "脚本" })).not.toBeInTheDocument());
    inspectEditorWorkspace(controls => expect(controls.queryByRole("radio", { name: "故事路线" })).not.toBeInTheDocument());
    expect(screen.getByLabelText("图形化演出轨道")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "编辑当前步骤" }));
    const dialogue = screen.getByLabelText("对白内容");
    fireEvent.change(dialogue, { target: { value: "留言里的星星仍在风里发亮。" } });
    fireEvent.click(screen.getByRole("button", { name: "应用修改" }));
    expect(await screen.findByText(/文字已应用到工程/)).toBeVisible();
    closeStep();
    expect(shell).toHaveAttribute("data-context-statement-id", "stmt_rooftop_001");

    chooseEditorControl("radio", "专业");
    expect(shell).toHaveAttribute("data-experience-level", "pro");
    inspectEditorWorkspace(controls => expect(controls.getByRole("tab", { name: "脚本" })).toBeVisible());
    expect(screen.getByLabelText("图形化演出轨道")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "编辑当前步骤" }));
    expect(screen.getByLabelText("对白内容")).toHaveValue("留言里的星星仍在风里发亮。");
    expect(shell).toHaveAttribute("data-context-statement-id", "stmt_rooftop_001");
    closeStep();

    chooseEditorControl("tab", "脚本");
    chooseEditorControl("radio", "入门");
    expect(shell).toHaveAttribute("data-editor-view", "script");
    inspectEditorWorkspace(controls => expect(controls.getByRole("tab", { name: "脚本" })).toHaveAttribute("aria-selected", "true"));
    expect(shell).toHaveAttribute("data-context-statement-id", "stmt_rooftop_001");
  }, 30_000);
});
