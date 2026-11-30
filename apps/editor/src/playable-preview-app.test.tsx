import { chooseEditorControl } from "./editor-workspace-test-controls";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { campusStoryProject } from "@world-studio/story-core";
import { projectCanonicalFromStory } from "./canonical-project-adapter";

function projectWithFirstDirection(summary: string, durableEntropy: string) {
  const base = projectCanonicalFromStory(campusStoryProject, durableEntropy);
  const first = base.scripts.scn_school_gate!.statements[0]!;
  return {
    ...base,
    assets: { ...base.assets, assets: [...base.assets.assets, { assetId: "bg_host", kind: "background" }] },
    scripts: { ...base.scripts, scn_school_gate: { ...base.scripts.scn_school_gate!, statements: [{ ...first, summary }, ...base.scripts.scn_school_gate!.statements.slice(1)] } }
  };
}

function inspectRuntime(check: (inspector: HTMLElement) => void) {
  fireEvent.click(screen.getByRole("button", { name: "调试详情" }));
  const dialog = within(screen.getByRole("dialog", { name: "调试详情" }));
  check(dialog.getByRole("region", { name: "Runtime 状态检查器" }));
  fireEvent.click(dialog.getByRole("button", { name: "关闭" }));
}

describe("playable preview integration", () => {
  it("lets a creator play from the entry scene through a choice to an ending", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "即时预览" })).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "调试详情" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("预览核心控制")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    inspectRuntime(inspector => {
      expect(within(inspector).getByText("Preview Session")).toBeVisible();
      expect(within(screen.getByRole("region", { name: "Runtime 变量" })).getByText(/暂无 Runtime 变量/)).toBeVisible();
      expect(within(screen.getByRole("region", { name: "Runtime 调用栈" })).getByText(/栈为空/)).toBeVisible();
      expect(within(screen.getByRole("region", { name: "Runtime 结构化诊断" })).getByText(/当前 Session 无诊断/)).toBeVisible();
    });
    const continueStory = () => fireEvent.click(screen.getByRole("button", { name: "继续故事" }));

    continueStory();
    continueStory();
    continueStory();

    expect(within(screen.getByTestId("preview-step")).getByText("先去哪里调查？")).toBeVisible();
    expect(screen.getByText(/请选择路线/)).toBeVisible();
    inspectRuntime(inspector => {
      expect(within(inspector).getByText(/choice ·/)).toBeVisible();
      expect(within(inspector).getByText(/scn_school_gate \/ stmt_gate_choice #3/)).toBeVisible();
    });
    fireEvent.click(screen.getByRole("button", { name: "选择路线：去广播室" }));

    expect(screen.getByTestId("preview-stage")).toHaveTextContent("旧广播室");
    continueStory();
    continueStory();

    expect(screen.getByText("流程完成：留在电波里的名字")).toBeVisible();
    expect(within(screen.getByTestId("preview-step")).getByText("留在电波里的名字")).toBeVisible();
    expect(screen.getByRole("button", { name: "重新试玩" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "退出试玩" })).toBeEnabled();
  }, 10_000);

  it("builds and exposes a downloadable independent playable file", async () => {
    const createObjectUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:playable-web");
    const revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const view = render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "发布" }));
    fireEvent.click(screen.getByRole("button", { name: /继续：导出方式/ }));
    fireEvent.click(screen.getByRole("button", { name: /继续：生成游戏/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "构建试玩 HTML" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "构建试玩 HTML" }));

    expect(screen.getByRole("dialog", { name: "正在生成游戏" })).toBeVisible();
    const download = await screen.findByRole("link", { name: "下载游戏" }, { timeout: 10_000 });
    expect(download).toHaveAttribute("download", "黄昏广播.html");
    expect(download).toHaveAttribute("href", "blob:playable-web");
    expect(createObjectUrl).toHaveBeenCalledWith(expect.objectContaining({ type: "text/html;charset=utf-8" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "游戏已生成" })).getByRole("button", { name: "关闭" }));
    fireEvent.click(screen.getByRole("button", { name: "← 导出方式" }));
    fireEvent.click(screen.getByRole("radio", { name: /目录 ZIP/ }));
    fireEvent.click(screen.getByRole("button", { name: /继续：生成游戏/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "构建目录 ZIP" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "构建目录 ZIP" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "下载游戏" })).toHaveAttribute("download", "黄昏广播-web.zip"));
    expect(screen.getByRole("heading", { name: "游戏已生成" })).toBeVisible();
    expect(createObjectUrl).toHaveBeenLastCalledWith(expect.objectContaining({ type: "application/zip" }));
    view.unmount();
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:playable-web");
    vi.restoreAllMocks();
  }, 15_000);

  it("starts the formal Runtime from the selected Scene and Statement", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /02旧广播室3 个步骤/ }));
    fireEvent.click(screen.getByRole("button", { name: "选择试玩起点" }));
    expect(screen.getByRole("group", { name: "Runtime 启动位置" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "从当前场景运行" }));
    expect(screen.queryByRole("dialog", { name: "选择试玩起点" })).not.toBeInTheDocument();
    inspectRuntime(inspector => {
      expect(within(inspector).getByText(/direction · stmt_radio_bg/)).toBeVisible();
      expect(within(inspector).getByText(/scn_broadcast_room \/ stmt_radio_bg #0/)).toBeVisible();
    });

    fireEvent.click(screen.getByRole("button", { name: "退出试玩" }));
    fireEvent.click(screen.getByRole("button", { name: /选择对白：这盘磁带的日期/ }));
    fireEvent.click(screen.getByRole("button", { name: "选择试玩起点" }));
    fireEvent.click(screen.getByRole("button", { name: "从当前语句运行" }));
    inspectRuntime(inspector => {
      expect(within(inspector).getByText(/dialogue · stmt_radio_001/)).toBeVisible();
      expect(within(inspector).getByText(/scn_broadcast_room \/ stmt_radio_001 #1/)).toBeVisible();
    });
  });

  it("uses formal 试玩记录 controls and runs to the selected cursor", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    const controls = screen.getByRole("group", { name: "Runtime 调试控制" });
    expect(within(controls).getByText("试玩记录 1/1")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /选择对白：听见了。声音像是从很多年前传过来的。/ }));
    fireEvent.click(within(controls).getByRole("button", { name: "更多调试操作" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "更多调试操作" })).getByRole("button", { name: "运行到选中步骤" }));
    inspectRuntime(inspector => expect(within(inspector).getByText(/dialogue · stmt_gate_002/)).toBeVisible());
    expect(within(controls).getByText("试玩记录 2/2")).toBeVisible();
    expect(within(controls).getByText("正在定位选中步骤")).toBeVisible();

    fireEvent.click(within(controls).getByRole("button", { name: "Runtime 后退一步" }));
    inspectRuntime(inspector => expect(within(inspector).getByText(/dialogue · stmt_gate_001/)).toBeVisible());
    expect(within(controls).getByText("试玩记录 2/2")).toBeVisible();
    fireEvent.click(within(controls).getByRole("button", { name: "Runtime 后退一步" }));
    inspectRuntime(inspector => expect(within(inspector).getByText(/direction · stmt_gate_bg/)).toBeVisible());
    expect(within(controls).getByText("试玩记录 1/2")).toBeVisible();
    expect(within(controls).getByText("已恢复历史位置")).toBeVisible();
    fireEvent.click(within(controls).getByRole("button", { name: "Runtime 前进一步" }));
    inspectRuntime(inspector => expect(within(inspector).getByText(/dialogue · stmt_gate_001/)).toBeVisible());
    expect(within(controls).getByText("试玩记录 2/2")).toBeVisible();
  });

  it("presents awaited Effect completion and safe cancellation as explicit Host decisions", () => {
    render(<App initialProject={projectWithFirstDirection("action=set asset=bg_host effectPolicy=reversible awaitMode=awaited compensationKind=background.restore descriptorId=preview.awaited.bg", "app-awaited-host")} />);
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    const host = screen.getByRole("region", { name: "Runtime Effect Host" });
    expect(within(host).getByText("等待演出完成")).toBeVisible();
    expect(within(host).getByText("preview.awaited.bg")).toBeVisible();
    expect(screen.getByTestId("preview-stage")).toHaveAttribute("data-host-commit-pending", "true");
    fireEvent.click(within(host).getByRole("button", { name: "完成本次演出" }));
    expect(screen.getByText(/试玩中/)).toBeVisible();
    expect(screen.getByTestId("preview-stage")).toHaveAttribute("data-host-commit-pending", "false");
    fireEvent.click(screen.getByText("演出运行详情"));
    expect(within(screen.getByRole("region", { name: "Runtime Effect Host" })).getByText(/last complete/)).toBeVisible();
  });

  it("shows the exact Barrier reason and never approves it automatically", () => {
    render(<App initialProject={projectWithFirstDirection("action=clear effectPolicy=barrier awaitMode=detached barrierReason=将永久提交画廊解锁 descriptorId=preview.gallery.commit", "app-barrier-host")} />);
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    const host = screen.getByRole("region", { name: "Runtime Effect Host" });
    expect(within(host).getByText("不可逆边界")).toBeVisible();
    expect(within(host).getByText("将永久提交画廊解锁")).toBeVisible();
    expect(screen.getByTestId("preview-stage")).toHaveAttribute("data-host-commit-pending", "true");
    fireEvent.click(within(host).getByRole("button", { name: "理解并批准" }));
    expect(screen.getByTestId("preview-stage")).toHaveAttribute("data-host-commit-pending", "false");
  });

  it("applies safe presentation hot updates and requires an explicit restart for semantic changes", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    const controls = screen.getByRole("group", { name: "Runtime 调试控制" });
    for (let index = 0; index < 3; index += 1) fireEvent.click(within(controls).getByRole("button", { name: "继续故事" }));
    expect(within(controls).getByText("试玩记录 4/4")).toBeVisible();

    chooseEditorControl("tab", "脚本");
    const editor = screen.getByLabelText("权威脚本编辑器") as HTMLTextAreaElement;
    const presentationSource = editor.value
      .replace("广播站的灯还亮着。你也听见那段没有署名的留言了吗？", "热更新后的广播留言。")
      .replace('choice "先去哪里调查？"', 'choice "更新后先去哪里？"');
    fireEvent.change(editor, { target: { value: presentationSource } });
    fireEvent.keyDown(editor, { key: "s", ctrlKey: true });

    fireEvent.click(screen.getByRole("button", { name: "打开预览" }));
    const hotUpdate = await screen.findByRole("region", { name: "Runtime 热更新" });
    expect(within(hotUpdate).getByText("修改已同步到试玩")).toBeVisible();
    expect(within(controls).getByText("试玩记录 4/4")).toBeVisible();
    expect(within(screen.getByTestId("preview-step")).getByText("更新后先去哪里？")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "返回编辑布局" }));
    const semanticSource = editor.value.replace("@background action=clear", "@background action=clear descriptorId=changed.background");
    fireEvent.change(editor, { target: { value: semanticSource } });
    fireEvent.keyDown(editor, { key: "s", ctrlKey: true });
    fireEvent.click(screen.getByRole("button", { name: "打开预览" }));
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Runtime 热更新" })).getByText("需要明确重启试玩")).toBeVisible());
    expect(screen.getByText("语句语义已变化：stmt_gate_bg")).toBeVisible();
    expect(within(controls).getByText("试玩记录 4/4")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "以当前启动目标重启" }));
    expect(within(controls).getByText("试玩记录 1/1")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Runtime 热更新" })).not.toBeInTheDocument();
  });
});
