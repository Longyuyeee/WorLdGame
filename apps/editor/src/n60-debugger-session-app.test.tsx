import { fireEvent, render, screen, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => vi.unstubAllGlobals());

describe("N60-E1 Debugger session real creator path", () => {
  it("starts from the selected scene or stable statement and exposes formal controls and state inspectors", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    render(<App autosaveDebounceMs={60_000} />);

    fireEvent.click(await screen.findByRole("button", { name: "检查" }));
    fireEvent.click(screen.getByRole("button", { name: "运行调试" }));
    const launch = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name: "其他启动位置" }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "选择启动位置" })).getByRole("button", { name }));
    };
    launch("从当前场景启动");

    expect(screen.getByRole("heading", { name: "调试会话" })).toBeVisible();
    expect(screen.getByTestId("debugger-current-source")).toHaveAttribute("title", "scn_school_gate / stmt_gate_bg");

    launch("从当前语句启动");

    expect(screen.getByTestId("debugger-current-source")).toHaveAttribute("title", "scn_school_gate / stmt_gate_bg");
    expect(screen.getByRole("button", { name: "单步前进" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "单步越过" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "后退一步" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "前进一步" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "继续运行" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "运行详情" }));
    const details = within(screen.getByRole("dialog", { name: "运行详情" }));
    expect(details.getByText("源码标识")).toBeVisible();
    fireEvent.click(details.getByRole("button", { name: "变量" }));
    expect(details.getByRole("heading", { name: "变量" })).toBeVisible();
    fireEvent.click(details.getByRole("button", { name: "调用栈" }));
    expect(details.getByRole("heading", { name: "调用栈" })).toBeVisible();
    fireEvent.click(details.getByRole("button", { name: "舞台" }));
    expect(details.getByRole("heading", { name: "可见对象" })).toBeVisible();
    fireEvent.click(details.getByRole("button", { name: "关闭" }));

    fireEvent.click(screen.getByRole("button", { name: /^断点/ }));
    const breakpoints = within(screen.getByRole("dialog", { name: "断点" }));
    const breakpoint = breakpoints.getByRole("button", { name: "添加选择语句断点" });
    fireEvent.click(breakpoint);
    expect(breakpoint).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(breakpoints.getByRole("button", { name: "关闭" }));
    fireEvent.click(screen.getByRole("button", { name: "从入口启动调试" }));
    fireEvent.click(screen.getByRole("button", { name: "继续运行" }));
    expect(screen.getByTestId("debugger-current-source")).toHaveAttribute("title", "scn_school_gate / stmt_gate_bg");
    expect(screen.getByTestId("debugger-session")).toHaveAttribute("data-status", "paused");
  });
});
