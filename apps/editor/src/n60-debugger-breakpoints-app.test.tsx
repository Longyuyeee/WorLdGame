import { fireEvent, render, screen, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => vi.unstubAllGlobals());

describe("N60-E2 breakpoint collection and stop reasons", () => {
  it("manages two stable breakpoints and explains a real Choice boundary", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    render(<App autosaveDebounceMs={60_000} />);

    fireEvent.click(await screen.findByRole("button", { name: "检查" }));
    fireEvent.click(screen.getByRole("button", { name: "运行调试" }));
    const openBreakpoints = () => {
      fireEvent.click(screen.getByRole("button", { name: /^断点/ }));
      return within(screen.getByRole("dialog", { name: "断点" }));
    };
    let modal = openBreakpoints();
    fireEvent.click(modal.getByRole("button", { name: "添加选择语句断点" }));
    fireEvent.click(modal.getByRole("button", { name: "关闭" }));
    fireEvent.click(screen.getByRole("button", { name: "从入口启动调试" }));
    fireEvent.click(screen.getByRole("button", { name: "单步前进" }));
    expect(screen.getByTestId("debugger-current-source")).toHaveAttribute("title", "scn_school_gate / stmt_gate_001");
    modal = openBreakpoints();
    const addRuntime = modal.getByRole("button", { name: "添加运行位置断点" });
    addRuntime.focus();
    fireEvent.click(addRuntime);
    expect(addRuntime).toHaveFocus();
    expect(addRuntime).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(addRuntime);

    const list = modal.getByRole("list", { name: "断点列表" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText("stmt_gate_bg")).toBeVisible();
    expect(within(list).getByText("stmt_gate_001")).toBeVisible();

    fireEvent.click(within(list).getByRole("button", { name: "停用断点 scn_school_gate / stmt_gate_bg" }));
    fireEvent.click(modal.getByRole("button", { name: "关闭" }));
    fireEvent.click(screen.getByRole("button", { name: "从入口启动调试" }));
    fireEvent.click(screen.getByRole("button", { name: "继续运行" }));
    expect(screen.getByTestId("debugger-current-source")).toHaveAttribute("title", "scn_school_gate / stmt_gate_001");
    expect(screen.getByTestId("debugger-session")).toHaveAttribute("data-status", "paused");
    expect(screen.getByTestId("debugger-stop-reason")).toHaveTextContent("命中断点");

    modal = openBreakpoints();
    fireEvent.click(modal.getByRole("button", { name: "移除断点 scn_school_gate / stmt_gate_001" }));
    fireEvent.click(modal.getByRole("button", { name: "关闭" }));
    fireEvent.click(screen.getByRole("button", { name: "从入口启动调试" }));
    fireEvent.click(screen.getByRole("button", { name: "继续运行" }));
    expect(screen.getByTestId("debugger-session")).toHaveAttribute("data-status", "waiting-choice");
    expect(screen.getByTestId("debugger-stop-reason")).toHaveTextContent("等待选择");
    expect(screen.getByTestId("debugger-stop-reason")).toHaveTextContent("先去哪里调查");

    fireEvent.click(screen.getByRole("button", { name: "选择分支" }));
    const choice = within(screen.getByRole("dialog", { name: "选择调试分支" }));
    expect(choice.getByText("先去哪里调查？")).toBeVisible();
    fireEvent.click(choice.getByRole("button", { name: "关闭" }));
    expect(screen.getByTestId("debugger-session")).toHaveAttribute("data-status", "waiting-choice");

    fireEvent.click(screen.getByRole("button", { name: "选择分支" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "选择调试分支" })).getByRole("button", { name: "去广播室" }));
    fireEvent.click(screen.getByRole("button", { name: "继续运行" }));
    expect(screen.getByTestId("debugger-session")).toHaveAttribute("data-status", "ended");
    expect(screen.getByTestId("debugger-stop-reason")).toHaveTextContent("留在电波里的名字");
  });
});
