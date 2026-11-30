import { IDBFactory } from "fake-indexeddb";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudioLauncher } from "./studio-launcher";
import { BrowserRecentProjectStore } from "./browser-project-registry";
import { projectIdentityOwner } from "./project-open-identity";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("E8b Studio Launcher managed workspace", () => {
  it("creates an atomic managed project and reopens the same commit from Recent", async () => {
    const indexedDb = new IDBFactory();
    const recentStorage = new Map<string, string>();
    let serial = 0;
    vi.stubGlobal("indexedDB", indexedDb);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => recentStorage.get(key) ?? null,
      setItem: (key: string, value: string) => { recentStorage.set(key, value); },
      clear: () => recentStorage.clear()
    });
    vi.stubGlobal("crypto", { randomUUID: vi.fn(() => `018f08d8-71a1-7bc2-a627-${String(++serial).padStart(12, "0")}`) });
    const first = render(<StudioLauncher />);

    fireEvent.click(screen.getByRole("button", { name: "新建项目" }));
    fireEvent.change(screen.getByLabelText("项目名称"), { target: { value: "E8b Managed Story" } });
    fireEvent.click(screen.getByRole("button", { name: "创建并开始写作" }));

    expect(await screen.findByRole("heading", { name: "E8b Managed Story" })).toBeVisible();
    expect(await screen.findByTestId("workspace-shell")).toBeVisible();
    expect(screen.queryByRole("main", { name: "项目结构管理" })).not.toBeInTheDocument();
    const [created] = await new BrowserRecentProjectStore().loadAll();
    expect(await projectIdentityOwner(indexedDb, created!.projectId)).toBe(created!.reference.referenceId);
    first.unmount();

    render(<StudioLauncher />);
    fireEvent.click(await screen.findByLabelText("E8b Managed Story的更多选项"));
    const quickRoute = await screen.findByRole("button", { name: "快速查看 E8b Managed Story Route" });
    fireEvent.click(quickRoute);

    expect(await screen.findByRole("region", { name: "Route 快速概览" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "大项目分场景编辑" })).toBeVisible();
    expect(await screen.findByText(/已读取 \d+ 个文件 · 布局 1 个/)).toBeVisible();
    expect(screen.getByRole("button", { name: "下一窗口" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "编辑场景 Start" }));
    const lazyEditor = await screen.findByLabelText("单场景权威脚本编辑器") as HTMLTextAreaElement;
    expect(lazyEditor.value).toContain('end "Ending"');
    fireEvent.click(screen.getByRole("button", { name: "Sequence 视图" }));
    fireEvent.click(screen.getByRole("button", { name: /选择结局：Ending/ }));
    fireEvent.change(screen.getByLabelText("局部 Sequence 结局名称"), { target: { value: "Closed loop ending" } });
    fireEvent.click(screen.getByRole("button", { name: "应用 Sequence 内容" }));
    fireEvent.click(screen.getByRole("button", { name: "Script 视图" }));
    expect((screen.getByLabelText("单场景权威脚本编辑器") as HTMLTextAreaElement).value).toContain('end "Closed loop ending"');
    fireEvent.click(screen.getByRole("button", { name: "撤销" }));
    expect((screen.getByLabelText("单场景权威脚本编辑器") as HTMLTextAreaElement).value).toContain('end "Ending"');
    fireEvent.click(screen.getByRole("button", { name: "重做" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "保存当前场景" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "保存当前场景" }));
    expect(await screen.findByText("已保存当前场景")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "返回场景列表" }));
    expect(await screen.findByText(/单场景已原子保存；Route 派生视图已失效/)).toBeVisible();
    expect(screen.getByRole("button", { name: "编辑场景 Start" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "加载完整工程" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "E8b Managed Story" })).toBeVisible());
    expect(await screen.findByTestId("workspace-shell")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "脚本" }));
    expect((screen.getByLabelText("权威脚本编辑器") as HTMLTextAreaElement).value).toContain("Closed loop ending");
  }, 15000);
});
