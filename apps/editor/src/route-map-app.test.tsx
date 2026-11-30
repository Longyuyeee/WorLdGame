import { chooseEditorControl, inspectEditorWorkspace } from "./editor-workspace-test-controls";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadProject } from "@world-studio/project-persistence";
import { campusStoryProject, type StoryProject } from "@world-studio/story-core";
import { buildRouteGraph, createRouteGraphIndex, queryRouteGraphWindow } from "@world-studio/route-graph";
import { App, runtimeRouteAnchorSceneId } from "./App";
import { projectCanonicalForEditor, projectCanonicalFromStory } from "./canonical-project-adapter";
import { IndexedDbProjectFileStore } from "./indexeddb-project-store";
import { restoreStudioSession } from "./studio-session";

afterEach(() => vi.unstubAllGlobals());

function openRoutes() {
  fireEvent.click(within(screen.getByRole("navigation", { name: "故事工作区" })).getByRole("button", { name: "路线" }));
}

function openRouteDialog(trigger: string | RegExp) {
  fireEvent.click(within(screen.getByRole("region", { name: "故事路线" })).getByRole("button", { name: trigger }));
}

function closeRouteDialog(name: string) {
  fireEvent.click(within(screen.getByRole("dialog", { name })).getByRole("button", { name: name === "试玩预览" ? "返回编辑布局" : "关闭" }));
}

function openSceneLayout() {
  openRouteDialog("查看场景详情");
  fireEvent.click(within(screen.getByRole("dialog", { name: "场景详情" })).getByRole("button", { name: "布局与属性" }));
}

function openEndingRoutes() {
  openRouteDialog("布局与评审");
  fireEvent.click(within(screen.getByRole("dialog", { name: "布局与评审" })).getByRole("button", { name: "结局路线" }));
}

function openRoutePreview() {
  const story = screen.getByRole("navigation", { name: "故事工作区" });
  fireEvent.click(within(story).getByRole("button", { name: "打开预览" }));
}

function renderRouteMap() {
  const onProjectChange = vi.fn();
  const project = projectCanonicalFromStory(campusStoryProject, "n40-route-map-app-tests");
  render(<App initialProject={project} onProjectChange={onProjectChange} />);
  openRoutes();
  return { onProjectChange };
}

it("retargets to a scene outside the 64-node window while retaining the graph filter", () => {
  const project = projectCanonicalFromStory(branchingStory(130), "route-target-search");
  render(<App initialProject={project} />);
  openRoutes();
  // Scope queries to the feature under test: avoid repeatedly computing accessible
  // names for the unrelated 130-scene sidebar on slower Windows CI workers.
  const flow = within(screen.getByRole("region", { name: "故事路线" }));
  fireEvent.change(flow.getByLabelText("搜索路线图"), { target: { value: "route_ui_000" } });
  expect(flow.queryByLabelText("路线场景：Route UI Scene 129 · route_ui_129")).not.toBeInTheDocument();
  openRouteDialog("查看场景详情");
  fireEvent.click(flow.getByRole("button", { name: "修改分支去向" }));
  fireEvent.change(flow.getByLabelText("搜索路线目标"), { target: { value: "Route UI Scene 129" } });
  expect(flow.getByLabelText("选择目标场景：Route UI Scene 129 · route_ui_129")).toBeVisible();
  fireEvent.click(flow.getByLabelText("选择目标场景：Route UI Scene 129 · route_ui_129"));
  fireEvent.click(flow.getByLabelText("应用选择目标：To 1"));
  expect(flow.getByLabelText("定位场景目标：To 1 · route_ui_129")).toBeEnabled();
  expect(flow.getByLabelText("搜索路线图")).toHaveValue("route_ui_000");
  closeRouteDialog("场景详情");
  fireEvent.click(screen.getByLabelText("撤销"));
  openRouteDialog("查看场景详情");
  expect(flow.getByLabelText("定位场景目标：To 1 · route_ui_001")).toBeEnabled();
});

function branchingStory(sceneCount: number): StoryProject {
  const scenes = Array.from({ length: sceneCount }, (_, index) => {
    const id = `route_ui_${String(index).padStart(3, "0")}`;
    const childIndexes = [index * 2 + 1, index * 2 + 2].filter((value) => value < sceneCount);
    return {
      id,
      title: `Route UI Scene ${index}`,
      statements: childIndexes.length === 0
        ? [{ id: `ending_${id}`, kind: "end" as const, endingName: `Ending ${index}` }]
        : [{ id: `choice_${id}`, kind: "choice" as const, prompt: `Branch ${index}`, options: childIndexes.map((childIndex) => ({ id: `option_${id}_${childIndex}`, label: `To ${childIndex}`, targetSceneId: `route_ui_${String(childIndex).padStart(3, "0")}` })) }]
    };
  });
  return { schemaVersion: 0, id: "route-ui-window", title: "Route UI Window", entrySceneId: "route_ui_000", characters: [], scenes };
}

function pagedRuntimeStory(sceneCount: number): StoryProject {
  const scenes = Array.from({ length: sceneCount }, (_, index) => {
    const id = `runtime_route_${String(index).padStart(3, "0")}`;
    return {
      id,
      title: `Runtime Route Scene ${index}`,
      statements: index === 0
        ? [{ id: `choice_${id}`, kind: "choice" as const, prompt: "Choose page target", options: Array.from({ length: sceneCount - 1 }, (_, optionIndex) => ({ id: `edge_0_${optionIndex + 1}`, label: `Target ${optionIndex + 1}`, targetSceneId: `runtime_route_${String(optionIndex + 1).padStart(3, "0")}` })) }]
        : [{ id: `ending_${id}`, kind: "end" as const, endingName: `Window ${index}` }]
    };
  });
  return { schemaVersion: 0, id: "runtime-route-window", title: "Runtime Route Window", entrySceneId: "runtime_route_000", characters: [], scenes };
}

function diagnosticStory(): StoryProject {
  return {
    schemaVersion: 0,
    id: "route-diagnostic-story",
    title: "Route Diagnostic Story",
    entrySceneId: "diagnostic_entry",
    characters: [],
    scenes: [
      { id: "diagnostic_entry", title: "Diagnostic Entry", statements: [
        { id: "diagnostic_label", kind: "label", name: "loop" },
        { id: "diagnostic_jump", kind: "jump", targetLabel: "loop" },
        { id: "diagnostic_end", kind: "end", endingName: "Never" }
      ] }
    ]
  };
}

function pagedDiagnosticStory(sceneCount: number): StoryProject {
  const project = branchingStory(sceneCount);
  const unreachableSceneId = `route_ui_${String(sceneCount - 1).padStart(3, "0")}`;
  return {
    ...project,
    scenes: project.scenes.map((scene) => ({
      ...scene,
      statements: scene.statements.map((statement) => statement.kind === "choice"
        ? { ...statement, options: statement.options.filter((option) => option.targetSceneId !== unreachableSceneId) }
        : statement)
    }))
  };
}

function labelNavigationStory(): StoryProject {
  return { schemaVersion: 0, id: "route-label-navigation", title: "Route Label Navigation", entrySceneId: "label_scene", characters: [], scenes: [{
    id: "label_scene",
    title: "Label Scene",
    statements: [
      { id: "jump_finish", kind: "jump", targetLabel: "finish" },
      { id: "label_finish", kind: "label", name: "finish" },
      { id: "label_end", kind: "end", endingName: "Label Done" }
    ]
  }] };
}

function repairableRouteStory(): StoryProject {
  return {
    schemaVersion: 0,
    id: "route-repair-story",
    title: "Route Repair Story",
    entrySceneId: "repair_entry",
    characters: [],
    scenes: [
      { id: "repair_entry", title: "Repair Entry", statements: [{
        id: "repair_choice",
        kind: "choice",
        prompt: "Choose repair target",
        options: [
          { id: "repair_goal_option", label: "前往目标", targetSceneId: "repair_detour" },
          { id: "repair_detour_option", label: "保留支线", targetSceneId: "repair_detour" }
        ]
      }] },
      { id: "repair_detour", title: "Detour Ending", statements: [{ id: "repair_detour_end", kind: "end", endingName: "Detour" }] },
      { id: "repair_goal", title: "Goal Ending", statements: [{ id: "repair_goal_end", kind: "end", endingName: "Goal Reached" }] }
    ]
  };
}

describe("N40 Route Map product flow", () => {
  it("locates the call continuation and plays a shared return back to the caller", () => {
    const story: StoryProject = { ...labelNavigationStory(), scenes: [
      { id: "label_scene", title: "主线", statements: [
        { id: "call_shared", kind: "call", targetLabel: "shared_scene" },
        { id: "after_call", kind: "end", endingName: "继续主线" }
      ] },
      { id: "shared_scene", title: "共同片段", statements: [{ id: "return_shared", kind: "return" }] }
    ] };
    render(<App initialProject={projectCanonicalFromStory(story, "call-continuation")} />);
    openRoutes();
    openRouteDialog("查看场景详情");
    fireEvent.click(screen.getByRole("button", { name: "定位调用后续：call_shared" }));
    expect(screen.getByRole("button", { name: /选择结局：.*继续主线/ })).toHaveFocus();
    openRoutes();
    openRouteDialog(/^连接 /);
    fireEvent.click(screen.getByRole("button", { name: "定位路线目标：调用 · shared_scene" }));
    openRouteDialog("查看场景详情");
    expect(screen.getByRole("button", { name: "修改控制语句：return_shared" })).toBeEnabled();
    expect(screen.getByLabelText("控制流目标导航")).toHaveTextContent("没有调用记录时会报错");
    fireEvent.click(screen.getByRole("button", { name: "修改控制语句：return_shared" }));
    expect(screen.getByRole("dialog", { name: "编辑返回" })).toBeVisible();
    closeRouteDialog("编辑返回");
    openRoutePreview();
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    expect(screen.getByText("流程完成：继续主线")).toBeVisible();
  });
  it("shows a local condition and opens its source statement for editing", async () => {
    const base = projectCanonicalFromStory(labelNavigationStory(), "condition-summary");
    const project = { ...base, variables: { ...base.variables, variables: [{ id: "attended", name: "已经赴约", type: "boolean" as const, defaultValue: false, scope: "story" as const }] }, scripts: { ...base.scripts, label_scene: { ...base.scripts.label_scene!, statements: [
      { id: "condition_attended", kind: "condition", expression: "attended == true", targetLabel: "finish" },
      ...base.scripts.label_scene!.statements
    ] } } };
    render(<App initialProject={project} />);
    openRoutes();
    openRouteDialog("查看场景详情");
    const edit = screen.getByRole("button", { name: "修改条件：condition_attended" });
    expect(edit).toHaveTextContent("已经赴约 [attended] == true");
    expect(edit).toHaveTextContent("不成立则继续下一步");
    fireEvent.click(edit);
    const editor = within(screen.getByRole("dialog", { name: "编辑条件" }));
    const expression = editor.getByRole("textbox", { name: /条件表达式/ });
    expect(expression).toHaveValue("attended == true");
    fireEvent.change(expression, { target: { value: "attended == false" } });
    fireEvent.click(editor.getByRole("button", { name: "应用修改" }));
    closeRouteDialog("编辑条件");
    openRoutes();
    openRouteDialog("查看场景详情");
    expect(screen.getByRole("button", { name: "修改条件：condition_attended" })).toHaveTextContent("已经赴约 [attended] == false");
  });
  it("edits a cross-scene jump from Flow, plays and reloads the saved route without Choice repair", async () => {
    const indexedDb = new IDBFactory();
    vi.stubGlobal("indexedDB", indexedDb);
    const onProjectSave = vi.fn(async () => undefined);
    const story: StoryProject = { ...labelNavigationStory(), scenes: [
      { id: "label_scene", title: "出发", statements: [{ id: "jump_finish", kind: "jump", targetLabel: "finish_scene" }] },
      { id: "finish_scene", title: "重逢", statements: [{ id: "finish_end", kind: "end", endingName: "约定" }] },
      { id: "changed_scene", title: "告别", statements: [{ id: "changed_end", kind: "end", endingName: "告别结局" }] }
    ] };
    const project = projectCanonicalFromStory(story, "cross-scene-map");
    const view = render(<App initialProject={project} onProjectSave={onProjectSave} />);
    await screen.findByRole("navigation", { name: "故事工作区" }); openRoutes();
    openRouteDialog(/^连接 /);
    expect(screen.getByTestId("route-edge-jump_finish")).toHaveTextContent("出发");
    expect(screen.getByRole("button", { name: "定位路线目标：跳转 · finish_scene" })).toHaveTextContent("重逢");
    expect(screen.queryByRole("button", { name: "修改分支去向" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "修改连接：跳转 · jump_finish" }));
    const jump = within(screen.getByRole("dialog", { name: "编辑跳转" }));
    fireEvent.change(jump.getByRole("combobox", { name: "接下来进入" }), { target: { value: "changed_scene" } });
    fireEvent.click(jump.getByRole("button", { name: "应用修改" }));
    closeRouteDialog("编辑跳转");
    openRoutes();
    openRouteDialog(/^连接 /);
    expect(screen.getByRole("button", { name: "定位路线目标：跳转 · changed_scene" })).toHaveTextContent("告别");
    closeRouteDialog("场景连接");
    await waitFor(() => expect(screen.getByRole("button", { name: "保存到本机" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "保存到本机" }));
    await waitFor(() => expect(onProjectSave).toHaveBeenCalledTimes(1));
    const persisted = await loadProject(new IndexedDbProjectFileStore(indexedDb, project.manifest.projectId));
    expect(persisted).not.toBeNull();
    view.unmount();
    const restored = restoreStudioSession(persisted!, projectCanonicalForEditor(project).project);
    render(<App initialProject={projectCanonicalFromStory(restored.project, "cross-scene-map-reopened")} />);
    await screen.findByRole("navigation", { name: "故事工作区" }); openRoutes();
    openRouteDialog(/^连接 /);
    expect(screen.getByRole("button", { name: "定位路线目标：跳转 · changed_scene" })).toBeEnabled();
    closeRouteDialog("场景连接");
    openRoutePreview();
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    expect(screen.getByText("流程完成：告别结局")).toBeVisible();
  });
  it("searches the compiler-derived scene graph without changing stable IDs", () => {
    renderRouteMap();

    expect(screen.getByRole("heading", { name: "故事路线" })).toBeVisible();
    expect(screen.getByLabelText("路线图统计")).toBeVisible();
    const summary = screen.getByLabelText("路线图统计");
    expect(within(summary).getByText("3 场景")).toBeVisible();
    expect(within(summary).getByText("2 连接")).toBeVisible();
    const search = screen.getByRole("searchbox", { name: "搜索路线图" });
    fireEvent.change(search, { target: { value: "天台" } });
    const nodes = screen.getByLabelText("路线场景节点");
    expect(within(nodes).getByRole("button", { name: /路线场景：风中的天台/ })).toBeVisible();
    expect(within(nodes).queryByRole("button", { name: /路线场景：旧广播室/ })).not.toBeInTheDocument();
    expect(within(nodes).getByText("scn_rooftop")).toBeVisible();
  });

  it("renames a selected scene through Project Service and enters Sequence with the same stable ID", () => {
    const { onProjectChange } = renderRouteMap();
    fireEvent.click(screen.getByRole("button", { name: /路线场景：旧广播室/ }));
    openSceneLayout();
    const editor = screen.getByLabelText("路线场景名称");
    expect(editor).toHaveValue("旧广播室");
    fireEvent.change(editor, { target: { value: "旧广播室 · 修订" } });
    fireEvent.click(screen.getByRole("button", { name: "保存场景名称" }));

    expect(screen.getByText(/场景名称已更新/)).toBeVisible();
    expect(screen.getByRole("button", { name: /路线场景：旧广播室 · 修订/ })).toBeVisible();
    expect(screen.getAllByText("scn_broadcast_room").length).toBeGreaterThan(0);
    expect(onProjectChange).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "进入写作" }));
    inspectEditorWorkspace(controls => expect(controls.getByRole("tab", { name: "步骤" })).toHaveAttribute("aria-selected", "true"));
    expect(screen.getByRole("heading", { name: "旧广播室 · 修订" })).toBeVisible();
    chooseEditorControl("tab", "脚本");
    expect((screen.getByLabelText("权威脚本编辑器") as HTMLTextAreaElement).value).toContain('scene "旧广播室 · 修订" @id(scn_broadcast_room)');
  });

  it("fails closed for a blank route title without publishing a project change", () => {
    const { onProjectChange } = renderRouteMap();
    const callsBeforeEdit = onProjectChange.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /路线场景：风中的天台/ }));
    openSceneLayout();
    fireEvent.change(screen.getByLabelText("路线场景名称"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "保存场景名称" }));

    expect(screen.getByRole("alert")).toHaveTextContent("INVALID_COMMAND");
    expect(screen.getByRole("button", { name: /路线场景：风中的天台/ })).toBeVisible();
    expect(onProjectChange.mock.calls).toHaveLength(callsBeforeEdit);
  });

  it("mounts only a bounded route window and pages through a larger branching project", () => {
    const project = projectCanonicalFromStory(branchingStory(70), "n40-route-window-ui");
    render(<App initialProject={project} />);
    openRoutes();

    const nodes = screen.getByLabelText("路线场景节点");
    expect(within(nodes).getAllByRole("button")).toHaveLength(64);
    expect(screen.getByRole("status", { name: "路线窗口范围" })).toHaveTextContent("1–64 / 70");
    fireEvent.click(screen.getByRole("button", { name: "下一段路线场景" }));
    expect(within(nodes).getAllByRole("button")).toHaveLength(6);
    expect(within(nodes).getByRole("button", { name: /Route UI Scene 69/ })).toBeVisible();
    expect(within(nodes).queryByRole("button", { name: /Route UI Scene 0 ·/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "搜索路线图" }), { target: { value: "Ending 69" } });
    expect(within(nodes).getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("status", { name: "路线窗口范围" })).toHaveTextContent("1–1 / 1");
  }, 10_000);

  it("filters the visible Route window by P0 node type without changing canonical content",()=>{
    renderRouteMap();const nodes=screen.getByLabelText("路线场景节点");
    openRouteDialog(/^筛选/);
    fireEvent.change(screen.getByLabelText("路线节点类型过滤"),{target:{value:"ending"}});
    expect(within(nodes).getAllByRole("button")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "应用筛选" }));
    expect(within(nodes).getAllByRole("button")).toHaveLength(2);
    expect(within(nodes).queryByRole("button",{name:/路线场景：放学后的校门/})).not.toBeInTheDocument();
    expect(screen.getByRole("status",{name:"路线窗口范围"})).toHaveTextContent("1–2 / 2");
    openRouteDialog(/^筛选/);
    fireEvent.change(screen.getByLabelText("路线节点类型过滤"),{target:{value:"entry"}});
    fireEvent.click(screen.getByRole("button", { name: "应用筛选" }));
    expect(within(nodes).getAllByRole("button")).toHaveLength(1);
    expect(within(nodes).getByRole("button",{name:/路线场景：放学后的校门/})).toBeVisible();
  });

  it("opens the same stable scene in Writer by double-clicking a Route node", () => {
    renderRouteMap();
    fireEvent.doubleClick(screen.getByRole("button", { name: /路线场景：风中的天台/ }));
    inspectEditorWorkspace(controls => expect(controls.getByRole("tab", { name: "步骤" })).toHaveAttribute("aria-selected", "true"));
    expect(screen.getByRole("heading", { name: "风中的天台" })).toBeVisible();
  });

  it("reviews a selected ending route and highlights its Compiler scenes and connections", () => {
    renderRouteMap();
    openEndingRoutes();
    fireEvent.change(screen.getByLabelText("审阅结局路线"), { target: { value: "scn_rooftop" } });

    expect(screen.getByRole("status", { name: "结局路线审阅状态" })).toHaveTextContent("已找到 1 条候选路线");
    expect(screen.getByLabelText("结局候选路线")).toHaveValue("0");
    expect(screen.getByRole("status", { name: "结局路线步骤" })).toHaveTextContent("2 / 2");
    expect(screen.getByRole("button", { name: /路线场景：风中的天台/ })).toHaveAttribute("data-route-reviewed", "true");
    closeRouteDialog("布局与评审");
    openRouteDialog(/^连接 /);
    expect(screen.getByTestId("route-edge-opt_rooftop")).toHaveAttribute("data-route-reviewed", "true");
    closeRouteDialog("场景连接");
    openEndingRoutes();

    fireEvent.click(screen.getByRole("button", { name: "上一个审阅路线节点" }));
    expect(screen.getByRole("status", { name: "结局路线步骤" })).toHaveTextContent("1 / 2");
    expect(screen.getByRole("button", { name: /路线场景：放学后的校门/ })).toHaveAttribute("data-route-reviewed", "true");
  });

  it("navigates valid scene and label targets without editing canonical content", () => {
    const { onProjectChange } = renderRouteMap();
    const callsBeforeNavigation = onProjectChange.mock.calls.length;
    openRouteDialog("查看场景详情");
    fireEvent.click(screen.getByRole("button", { name: "定位场景目标：去天台 · scn_rooftop" }));
    expect(screen.getByRole("button", { name: /路线场景：风中的天台/ })).toHaveAttribute("aria-pressed", "true");
    expect(onProjectChange).toHaveBeenCalledTimes(callsBeforeNavigation);

    const labelEditor = render(<App initialProject={projectCanonicalFromStory(labelNavigationStory(), "n40-label-navigation")} />);
    fireEvent.click(within(labelEditor.container).getByRole("button", { name: "路线" }));
    fireEvent.click(within(labelEditor.container).getByRole("button", { name: "查看场景详情" }));
    fireEvent.click(within(labelEditor.container).getByRole("button", { name: "打开标签目标：finish" }));
    const labelCard = screen.getByRole("button", { name: /选择标签：finish/ });
    expect(labelCard).toHaveFocus();
  });

  it("anchors a Compiler diagnostic across a 64-node window", () => {
    render(<App initialProject={projectCanonicalFromStory(pagedDiagnosticStory(65), "n40-diagnostic-window")} />);
    openRoutes();
    expect(screen.getByRole("status", { name: "路线窗口范围" })).toHaveTextContent("1–64 / 65");
    expect(document.querySelectorAll("datalist option")).toHaveLength(0);
    openRouteDialog("查看场景详情");
    fireEvent.click(screen.getByRole("button", { name: "修改分支去向" }));
    expect(document.querySelectorAll("datalist option")).toHaveLength(64);
    closeRouteDialog("修改分支去向");
    closeRouteDialog("场景详情");
    openRouteDialog(/^诊断 /);
    fireEvent.click(screen.getByRole("button", { name: "定位诊断：UNREACHABLE_SCENE · route_ui_064" }));
    expect(screen.getByRole("status", { name: "路线窗口范围" })).toHaveTextContent("65–65 / 65");
    expect(screen.getByRole("button", { name: /路线场景：Route UI Scene 64/ })).toHaveAttribute("aria-pressed", "true");
  }, 10_000);

  it("enters the exact diagnostic statement and fails closed for global diagnostics", () => {
    render(<App initialProject={projectCanonicalFromStory(diagnosticStory(), "n40-diagnostic-content")} />);
    openRoutes();
    openRouteDialog(/^诊断 /);
    const globalDiagnostic = screen.getByRole("button", { name: /定位诊断：NO_REACHABLE_ENDING · 全局/ });
    expect(globalDiagnostic).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "进入诊断内容：UNREACHABLE_STATEMENT · diagnostic_end" }));
    inspectEditorWorkspace(controls => expect(controls.getByRole("tab", { name: "步骤" })).toHaveAttribute("aria-selected", "true"));
    expect(screen.getByRole("button", { name: "选择结局：结局 · Never" })).toHaveFocus();
  });

  it("repairs a diagnosed route, saves it, and reaches the new ending through formal Runtime", async () => {
    const indexedDb = new IDBFactory();
    vi.stubGlobal("indexedDB", indexedDb);
    const project = projectCanonicalFromStory(repairableRouteStory(), "n40-e8n-route-repair");
    const onProjectSave = vi.fn<(project: StoryProject) => Promise<void>>(async () => undefined);
    render(<App initialProject={project} onProjectSave={onProjectSave} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "保存到本机" })).toBeEnabled());
    openRoutes();

    openRouteDialog(/^诊断 /);
    expect(screen.getByRole("button", { name: "定位诊断：UNREACHABLE_SCENE · repair_goal" })).toBeEnabled();
    closeRouteDialog("路线诊断");
    openRouteDialog("查看场景详情");
    fireEvent.click(screen.getByRole("button", { name: "修改分支去向" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "搜索路线目标" }), { target: { value: "Goal Ending" } });
    fireEvent.click(screen.getByRole("button", { name: "选择目标场景：Goal Ending · repair_goal" }));
    fireEvent.click(screen.getByRole("button", { name: "应用选择目标：前往目标" }));

    expect(await screen.findByText(/路线目标已提交.*repair_detour→repair_goal/)).toBeVisible();
    closeRouteDialog("场景详情");
    openRouteDialog(/^诊断 /);
    expect(screen.queryByRole("button", { name: "定位诊断：UNREACHABLE_SCENE · repair_goal" })).not.toBeInTheDocument();
    closeRouteDialog("路线诊断");
    openRouteDialog(/^连接 /);
    expect(screen.getByRole("button", { name: "定位路线目标：前往目标 · repair_goal" })).toBeEnabled();
    closeRouteDialog("场景连接");

    fireEvent.click(screen.getByRole("button", { name: "撤销" }));
    openRouteDialog(/^连接 /);
    expect(screen.getByRole("button", { name: "定位路线目标：前往目标 · repair_detour" })).toBeEnabled();
    closeRouteDialog("场景连接");
    fireEvent.click(screen.getByRole("button", { name: "重做" }));
    openRouteDialog(/^连接 /);
    expect(screen.getByRole("button", { name: "定位路线目标：前往目标 · repair_goal" })).toBeEnabled();
    closeRouteDialog("场景连接");

    fireEvent.click(screen.getByRole("button", { name: "保存到本机" }));
    await waitFor(() => expect(onProjectSave).toHaveBeenCalledTimes(1));
    expect(onProjectSave.mock.calls[0]?.[0].scenes[0]?.statements[0]).toMatchObject({
      kind: "choice",
      options: expect.arrayContaining([expect.objectContaining({ id: "repair_goal_option", targetSceneId: "repair_goal" })])
    });
    const persisted = await loadProject(new IndexedDbProjectFileStore(indexedDb, project.manifest.projectId));
    expect(persisted).not.toBeNull();
    expect(restoreStudioSession(persisted!, projectCanonicalForEditor(project).project).project.scenes[0]?.statements[0]).toMatchObject({
      kind: "choice",
      options: expect.arrayContaining([expect.objectContaining({ id: "repair_goal_option", targetSceneId: "repair_goal" })])
    });

    openRoutePreview();
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));
    fireEvent.click(screen.getByRole("button", { name: "选择路线：前往目标" }));
    expect(screen.getByText("流程完成：Goal Reached")).toBeVisible();
    expect(screen.getByRole("button", { name: "路线场景：Goal Ending · repair_goal" })).toHaveAttribute("aria-current", "step");
  });

  it("anchors ending-route steps across real 64-node Route windows", () => {
    const project = projectCanonicalFromStory(pagedRuntimeStory(65), "n40-ending-route-window");
    render(<App initialProject={project} />);
    openRoutes();
    openEndingRoutes();
    fireEvent.change(screen.getByLabelText("审阅结局路线"), { target: { value: "runtime_route_064" } });

    const nodes = screen.getByLabelText("路线场景节点");
    expect(screen.getByRole("status", { name: "路线窗口范围" })).toHaveTextContent("65–65 / 65");
    expect(within(nodes).getByRole("button", { name: /Runtime Route Scene 64/ })).toHaveAttribute("data-route-reviewed", "true");
    fireEvent.click(screen.getByRole("button", { name: "上一个审阅路线节点" }));
    expect(screen.getByRole("status", { name: "路线窗口范围" })).toHaveTextContent("1–64 / 65");
    expect(within(nodes).getByRole("button", { name: /Runtime Route Scene 0/ })).toHaveAttribute("data-route-reviewed", "true");
    expect(within(nodes).queryByRole("button", { name: /Runtime Route Scene 64/ })).not.toBeInTheDocument();
  }, 10_000);

  it("highlights the current, visited, and traversed Route facts from formal Runtime History", () => {
    renderRouteMap();
    openRoutePreview();
    fireEvent.click(screen.getByRole("button", { name: "试玩完整流程" }));

    const routeTrace = screen.getByRole("status", { name: "运行路线高亮" });
    const entry = screen.getByRole("button", { name: /路线场景：放学后的校门/ });
    expect(entry).toHaveAttribute("aria-current", "step");
    expect(entry).toHaveAttribute("data-runtime-visited", "true");
    expect(routeTrace).toHaveTextContent("当前：放学后的校门");

    const controls = screen.getByRole("group", { name: "Runtime 调试控制" });
    for (let index = 0; index < 3; index += 1) {
      fireEvent.click(within(controls).getByRole("button", { name: "继续故事" }));
    }
    fireEvent.click(screen.getByRole("button", { name: "选择路线：去广播室" }));

    const radio = screen.getByRole("button", { name: /路线场景：旧广播室/ });
    expect(radio).toHaveAttribute("aria-current", "step");
    expect(radio).toHaveAttribute("data-runtime-visited", "true");
    const verifyVisitedConnection = (visited: string) => {
      closeRouteDialog("试玩预览");
      openRouteDialog(/^连接 /);
      expect(screen.getByTestId("route-edge-opt_broadcast")).toHaveAttribute("data-runtime-visited", visited);
      closeRouteDialog("场景连接");
      openRoutePreview();
    };
    verifyVisitedConnection("true");
    expect(routeTrace).toHaveTextContent("已走连接 1");

    fireEvent.click(within(controls).getByRole("button", { name: "Runtime 后退一步" }));
    expect(entry).toHaveAttribute("aria-current", "step");
    verifyVisitedConnection("false");
    fireEvent.click(within(controls).getByRole("button", { name: "Runtime 前进一步" }));
    expect(radio).toHaveAttribute("aria-current", "step");
    verifyVisitedConnection("true");
  });

  it("anchors a real 65-node Compiler Route window around the Runtime current scene", () => {
    const project = projectCanonicalFromStory(pagedRuntimeStory(65), "n40-runtime-route-window");
    const index = createRouteGraphIndex(buildRouteGraph(project));
    const anchorSceneId = runtimeRouteAnchorSceneId({ active: true, currentSceneId: "runtime_route_064", currentStatementId: null, visitedSceneIds: ["runtime_route_064"], visitedEdgeIds: [] }, "runtime_route_000");
    const routeWindow = queryRouteGraphWindow(index, { anchorSceneId });

    expect(anchorSceneId).toBe("runtime_route_064");
    expect(routeWindow).toMatchObject({ start: 64, end: 65, totalMatches: 65 });
    expect(routeWindow.nodes.map((node) => node.id)).toEqual(["runtime_route_064"]);
  });
});
