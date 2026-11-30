import { chooseEditorControl, inspectEditorWorkspace } from "./editor-workspace-test-controls";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { StoryProject } from "@world-studio/story-core";
import { App } from "./App";
import { projectCanonicalFromStory } from "./canonical-project-adapter";

function storyQaGoldenProject(): StoryProject {
  return {
    schemaVersion: 0,
    id: "n60-story-qa-golden",
    title: "N60 Story QA Golden",
    entrySceneId: "qa_entry",
    characters: [],
    scenes: [
      {
        id: "qa_entry",
        title: "QA Entry",
        statements: [
          { id: "qa_missing_asset", kind: "direction", command: "background", summary: "action=set asset=missing_qa_background" },
          {
            id: "qa_routes",
            kind: "choice",
            prompt: "Choose a broken route",
            options: [
              { id: "to_no_exit", label: "No exit", targetSceneId: "qa_no_exit" },
              { id: "to_dangling", label: "Dangling", targetSceneId: "qa_dangling" },
              { id: "to_loop", label: "Loop", targetSceneId: "qa_loop" }
            ]
          }
        ]
      },
      { id: "qa_no_exit", title: "No Exit", statements: [{ id: "qa_no_exit_line", kind: "narration", textId: "qa_no_exit_text", text: "This route never exits." }] },
      { id: "qa_dangling", title: "Dangling Reference", statements: [{ id: "qa_missing_label", kind: "jump", targetLabel: "missing_label" }] },
      { id: "qa_loop", title: "Closed Loop", statements: [
        { id: "qa_loop_label", kind: "label", name: "loop" },
        { id: "qa_loop_jump", kind: "jump", targetLabel: "loop" }
      ] },
      { id: "qa_orphan", title: "Unreachable Ending", statements: [{ id: "qa_orphan_end", kind: "end", endingName: "Never Reached" }] }
    ]
  };
}

describe("N60 P0 Story QA product closure", () => {
  it("classifies, suppresses with a persisted reason, restores, and returns to the stable source", async () => {
    const project = projectCanonicalFromStory(storyQaGoldenProject(), "n60-e4-story-qa-golden");
    let changedProject: CanonicalProject | undefined;
    const app = render(<App initialProject={project} autosaveDebounceMs={60_000} onCanonicalProjectChange={(changed) => { changedProject = changed; }} />);

    chooseEditorControl("radio", "检查与调试");
    fireEvent.click(screen.getByRole("button", { name: "运行正式 QA 检查" }));

    const results = screen.getByRole("region", { name: "检查结果" });
    for (const code of ["UNREACHABLE_SCENE", "SCENE_NO_EXIT", "MISSING_LABEL", "MISSING_ASSET", "NON_INTERACTIVE_LOOP"]) {
      expect(within(results).getAllByRole("button", { name: `问题详情：${code}` }).length).toBeGreaterThan(0);
    }
    fireEvent.click(within(results).getByRole("button", { name: "筛选" }));
    const filter = within(screen.getByRole("dialog", { name: "筛选问题" }));
    const coverage = filter.getByRole("region", { name: "P0 Story QA 分类" });
    for (const category of ["可达性", "出口", "引用完整性", "资源", "循环"]) {
      expect(within(coverage).getByRole("button", { name: new RegExp(`^${category} · [1-9]`) })).toBeVisible();
    }
    fireEvent.click(within(coverage).getByRole("button", { name: /^资源 · [1-9]/ }));
    fireEvent.click(filter.getByRole("button", { name: "应用筛选" }));
    const resourceFinding = within(results).getByRole("button", { name: "问题详情：MISSING_ASSET" });
    expect(resourceFinding).toBeVisible();
    expect(within(results).queryByRole("button", { name: "问题详情：NON_INTERACTIVE_LOOP" })).not.toBeInTheDocument();

    fireEvent.click(resourceFinding);
    const details = within(screen.getByRole("dialog", { name: "问题详情" }));
    fireEvent.click(details.getByRole("button", { name: "抑制此诊断" }));
    const suppression = screen.getByRole("dialog", { name: "抑制诊断 MISSING_ASSET" });
    expect(within(suppression).getByRole("button", { name: "确认抑制" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "抑制理由" }), { target: { value: "该背景由发布流水线在最终构建时注入" } });
    fireEvent.click(within(suppression).getByRole("button", { name: "取消" }));
    expect(details.getByText("MISSING_ASSET")).toBeVisible();
    fireEvent.click(details.getByRole("button", { name: "抑制此诊断" }));
    expect(screen.getByRole("textbox", { name: "抑制理由" })).toHaveValue("");
    fireEvent.change(screen.getByRole("textbox", { name: "抑制理由" }), { target: { value: "该背景由发布流水线在最终构建时注入" } });
    fireEvent.click(screen.getByRole("button", { name: "确认抑制" }));

    expect(within(results).queryByRole("button", { name: "问题详情：MISSING_ASSET" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "检查概况" }));
    fireEvent.click(screen.getByRole("button", { name: /已抑制诊断/ }));
    expect(screen.getByRole("dialog", { name: "已抑制诊断" })).toHaveTextContent("该背景由发布流水线在最终构建时注入");
    expect(changedProject).toBeDefined();

    app.unmount();
    render(<App initialProject={changedProject!} autosaveDebounceMs={60_000} />);
    chooseEditorControl("radio", "检查与调试");
    fireEvent.click(screen.getByRole("button", { name: "运行正式 QA 检查" }));
    fireEvent.click(screen.getByRole("button", { name: "检查概况" }));
    fireEvent.click(await screen.findByRole("button", { name: /已抑制诊断/ }));
    const suppressed = screen.getByRole("dialog", { name: "已抑制诊断" });
    expect(suppressed).toHaveTextContent("该背景由发布流水线在最终构建时注入");
    fireEvent.click(screen.getByRole("button", { name: "恢复诊断 MISSING_ASSET" }));
    expect(within(suppressed).getByRole("region", { name: "抑制记录" })).toHaveFocus();
    expect(within(suppressed).getByText("当前没有已抑制的诊断。")).toBeVisible();
    fireEvent.click(within(suppressed).getByRole("button", { name: "关闭" }));
    const overview = within(screen.getByRole("dialog", { name: "检查概况" }));
    expect(overview.getByRole("button", { name: "已抑制诊断 · 0 项" })).toBeVisible();
    fireEvent.click(overview.getByRole("button", { name: "关闭" }));

    const restoredFinding = screen.getByRole("button", { name: "问题详情：MISSING_ASSET" }).closest("li");
    expect(restoredFinding).not.toBeNull();
    fireEvent.click(within(restoredFinding!).getByRole("button", { name: "定位并修复" }));
    inspectEditorWorkspace(controls => expect(controls.getByRole("radio", { name: "写作" })).toHaveAttribute("aria-checked", "true"));
    expect(screen.getByTestId("workspace-shell")).toHaveAttribute("data-context-statement-id", "qa_missing_asset");
  }, 30_000);
});
