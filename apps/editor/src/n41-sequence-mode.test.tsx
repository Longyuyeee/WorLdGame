import { chooseEditorControl, inspectEditorWorkspaceWhenReady } from "./editor-workspace-test-controls";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compileProject } from "@world-studio/project-compiler";
import { loadProject } from "@world-studio/project-persistence";
import type { StoryProject } from "@world-studio/story-core";
import { buildRouteGraph } from "@world-studio/route-graph";
import { App } from "./App";
import { projectCanonicalForEditor, projectCanonicalFromStory, projectCanonicalWithStory } from "./canonical-project-adapter";
import { IndexedDbProjectFileStore } from "./indexeddb-project-store";
import { restoreStudioSession } from "./studio-session";

afterEach(() => vi.unstubAllGlobals());

const sequenceStory: StoryProject = {
  schemaVersion: 0,
  id: "n41-sequence-mode",
  title: "N41 Sequence Mode",
  entrySceneId: "sequence_scene",
  characters: [],
  scenes: [{
    id: "sequence_scene",
    title: "Sequence Scene",
    statements: [
      { id: "sequence_intro", kind: "narration", textId: "sequence_intro_text", text: "Start" },
      { id: "sequence_end", kind: "end", endingName: "Done" }
    ]
  }]
};

describe("N41 formal Sequence mode", () => {
  it("projects formal Runtime current statement and history navigation onto the canonical Sequence", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "试玩完整流程" }));
    const highlight = await screen.findByRole("status", { name: "Sequence 运行步骤高亮" });
    const inspectPlayhead = (position: string) => {
      fireEvent.click(screen.getByRole("button", { name: "场景工具" }));
      const tools = within(screen.getByRole("dialog", { name: "场景工具" }));
      fireEvent.click(tools.getByRole("button", { name: "演出时间线" }));
      const timeline = tools.getByRole("group", { name: "时间线播放头" });
      const playhead = within(timeline).getByRole("slider", { name: "时间线播放头位置" });
      expect(timeline).toHaveAttribute("data-playhead-source", "runtime");
      expect(playhead).toBeDisabled();
      expect(playhead).toHaveValue(position);
      fireEvent.click(tools.getByRole("button", { name: "关闭" }));
    };
    const first = screen.getByRole("button", { name: "选择演出：清除背景" });
    expect(highlight).toHaveTextContent(/试玩到第\s*1\s*步/u);
    inspectPlayhead("0");
    expect(first).toHaveAttribute("aria-current", "step");
    expect(first).toHaveAttribute("data-runtime-current", "true");

    const controls = screen.getByRole("group", { name: "Runtime 调试控制" });
    fireEvent.click(within(controls).getByRole("button", { name: "继续故事" }));
    const dialogue = screen.getByRole("button", { name: /^选择对白：广播站/ });
    expect(first).toHaveAttribute("data-runtime-current", "false");
    inspectPlayhead("1");
    expect(first).toHaveClass("is-active");
    expect(dialogue).toHaveAttribute("aria-current", "step");
    expect(dialogue).not.toHaveClass("is-active");

    chooseEditorControl("tab", "脚本");
    chooseEditorControl("tab", "步骤");
    expect(screen.getByRole("button", { name: /^选择对白：广播站/ })).toHaveAttribute("aria-current", "step");

    fireEvent.click(within(controls).getByRole("button", { name: "Runtime 后退一步" }));
    expect(screen.getByRole("button", { name: "选择演出：清除背景" })).toHaveAttribute("aria-current", "step");
    fireEvent.click(within(controls).getByRole("button", { name: "Runtime 前进一步" }));
    expect(screen.getByRole("button", { name: /^选择对白：广播站/ })).toHaveAttribute("aria-current", "step");
  });

  it("persists a typed label structure through Sequence, Script, Compiler, Route, and reopen", async () => {
    const indexedDb = new IDBFactory();
    vi.stubGlobal("indexedDB", indexedDb);
    const project = projectCanonicalFromStory(sequenceStory, "n41-sequence-mode-project");
    const onProjectSave = vi.fn<(story: StoryProject) => Promise<void>>(async () => undefined);
    const view = render(<App initialProject={project} onProjectSave={onProjectSave} />);

    await inspectEditorWorkspaceWhenReady(controls => expect(controls.getByRole("tab", { name: "步骤" })).toHaveAttribute("aria-selected", "true"));
    expect(screen.queryByRole("tab", { name: "Writer" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "保存到本机" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "场景工具" }));
    const tools = within(screen.getByRole("dialog", { name: "场景工具" }));
    fireEvent.change(tools.getByLabelText("插入 P0 语句类型"), { target: { value: "label" } });
    fireEvent.click(tools.getByRole("button", { name: "＋ 插入" }));
    const inspector = screen.getByRole("form", { name: "标签类型化参数" });
    fireEvent.change(within(inspector).getByLabelText("标签稳定名"), { target: { value: "chapter_gate" } });
    fireEvent.submit(inspector);

    const labelCard = screen.getByRole("button", { name: "选择标签：chapter_gate" });
    expect(labelCard).toBeVisible();
    chooseEditorControl("tab", "脚本");
    const source = String((screen.getByLabelText("权威脚本编辑器") as HTMLTextAreaElement).value);
    const labelLine = source.split(/\r?\n/u).find((line) => line.startsWith("label chapter_gate "));
    expect(labelLine).toMatch(/^label chapter_gate @id\((stmt_ui_[A-Za-z0-9_-]+)\)$/u);
    const statementId = labelLine!.match(/@id\(([^)]+)\)/u)![1]!;

    chooseEditorControl("tab", "步骤");
    expect(screen.getByRole("button", { name: "选择标签：chapter_gate" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "保存到本机" }));
    await waitFor(() => expect(onProjectSave).toHaveBeenCalledTimes(1));

    const snapshot = await loadProject(new IndexedDbProjectFileStore(indexedDb, project.manifest.projectId));
    expect(snapshot).not.toBeNull();
    const reopenedStory = restoreStudioSession(snapshot!, projectCanonicalForEditor(project).project).project;
    expect(reopenedStory.scenes[0]?.statements).toContainEqual({ id: statementId, kind: "label", name: "chapter_gate" });
    const reopenedCanonical = projectCanonicalWithStory(project, reopenedStory);
    expect(compileProject(reopenedCanonical).ok).toBe(true);
    expect(buildRouteGraph(reopenedCanonical).nodes[0]?.facts).toContainEqual(expect.objectContaining({ id: statementId, kind: "label", label: "chapter_gate" }));

    view.unmount();
    render(<App initialProject={reopenedCanonical} />);
    await inspectEditorWorkspaceWhenReady(controls => expect(controls.getByRole("tab", { name: "步骤" })).toHaveAttribute("aria-selected", "true"));
    expect(await screen.findByRole("button", { name: "选择标签：chapter_gate" })).toBeVisible();
  });
});
