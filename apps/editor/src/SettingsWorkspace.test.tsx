import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { resolveGalSettings } from "@world-studio/gal-settings";
import { createProject, createProjectTemplate, markProjectDirty, openProject, saveLifecycleProject, type CanonicalProject, type ProjectLifecycleSession } from "@world-studio/project-domain";
import { describe, expect, it, vi } from "vitest";
import { IndexedDbProjectWorkspace } from "./indexeddb-project-workspace";
import { SettingsWorkspace } from "./SettingsWorkspace";

function projectWithSources(): CanonicalProject {
  const project = createProjectTemplate("Settings UI", "018f08d8-71a1-7bc2-a627-2f4a843ee220");
  return {
    ...project,
    settings: {
      ...project.settings,
      project: { audio: { master: 0.7 } },
      platforms: {
        ...project.settings.platforms,
        web: { audio: { master: 0.45 } }
      }
    }
  };
}

function renderSettings(project: CanonicalProject = createProjectTemplate("Settings UI", "018f08d8-71a1-7bc2-a627-2f4a843ee221")) {
  const onProjectChange = vi.fn();
  const onSave = vi.fn();
  const onClose = vi.fn();
  const view = render(<SettingsWorkspace project={project} saveStatus="dirty" saveDetail="等待写入工程目录" onProjectChange={onProjectChange} onSave={onSave} onClose={onClose} />);
  fireEvent.click(screen.getByRole("tab", { name: "游戏参数" }));
  return { ...view, onProjectChange, onSave, onClose };
}

function switchScope(...choices: string[]) {
  fireEvent.click(screen.getByRole("button", { name: "参数范围" }));
  const scope = within(screen.getByRole("dialog", { name: "参数范围" }));
  for (const name of choices) fireEvent.click(scope.getByRole("radio", { name }));
  fireEvent.click(scope.getByRole("button", { name: "切换范围" }));
}

function openParameterActions() {
  fireEvent.click(screen.getByRole("button", { name: "参数操作" }));
  return within(screen.getByRole("dialog", { name: "参数操作" }));
}

describe("N51-E4 Settings workspace", () => {
  it("provides Basic/Advanced search, sections, platform layers, and visible inheritance sources", () => {
    const { container } = renderSettings(projectWithSources());
    expect(container.querySelectorAll("[data-setting-path]")).toHaveLength(2);
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "all" } });
    expect(container.querySelectorAll("[data-setting-path]")).toHaveLength(24);
    expect(within(container.querySelector('[data-setting-path="audio.master"]') as HTMLElement).getByText("Web 覆盖")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "主音量" })).toHaveValue(0.7);
    fireEvent.click(screen.getByRole("button", { name: "参数详情：主音量" }));
    const details = () => within(screen.getByRole("dialog", { name: "主音量" }));
    expect(details().getByText("当前项目层的值").nextElementSibling).toHaveTextContent("0.7");
    expect(details().getByText("Web 当前生效值").nextElementSibling).toHaveTextContent("0.45");
    fireEvent.click(details().getByRole("button", { name: "完成" }));

    switchScope("高级");
    expect(container.querySelectorAll("[data-setting-path]")).toHaveLength(37);
    const section = screen.getByRole("combobox", { name: "设置分区" });
    const search = screen.getByRole("searchbox", { name: "搜索项目设置" });
    fireEvent.change(section, { target: { value: "text" } });
    fireEvent.change(search, { target: { value: "音量" } });
    expect(container.querySelectorAll("[data-setting-path]")).toHaveLength(7);
    expect(section).toBeDisabled();
    fireEvent.change(search, { target: { value: "" } });
    expect(section).toHaveValue("text");
    fireEvent.change(section, { target: { value: "audio" } });

    switchScope("Web");
    expect(within(container.querySelector('[data-setting-path="audio.master"]') as HTMLElement).getByText("Web 覆盖")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "主音量" })).toHaveValue(0.45);
    fireEvent.click(screen.getByRole("button", { name: "参数详情：主音量" }));
    fireEvent.click(details().getByRole("button", { name: "恢复继承" }));
    expect(screen.getByRole("spinbutton", { name: "主音量" })).toHaveValue(0.7);
    fireEvent.click(screen.getByRole("button", { name: "参数详情：主音量" }));
    fireEvent.click(details().getByRole("button", { name: "放弃这项草稿" }));
    expect(screen.getByRole("spinbutton", { name: "主音量" })).toHaveValue(0.45);
    openParameterActions();
    expect(container.querySelector(".settings-layer-summary")).toHaveTextContent("1 当前层覆盖 · 0 待应用");
  });

  it("commits Stage defaults through one real Project ChangeSet", () => {
    const { onProjectChange } = renderSettings();
    switchScope("高级");
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "stage" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "默认舞台时长" }), { target: { value: "720" } });
    fireEvent.change(screen.getByRole("combobox", { name: "默认舞台缓动" }), { target: { value: "ease-out" } });
    fireEvent.click(screen.getByRole("button", { name: "应用修改 · 2" }));
    const committed = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(committed.settings, "web").values.stage).toEqual({ defaultDurationMilliseconds: 720, defaultEasing: "ease-out" });
    expect(screen.getByText(/ChangeSet r1/)).toBeInTheDocument();
  });

  it("commits the accessibility section through one real Project ChangeSet", () => {
    const { container, onProjectChange } = renderSettings();
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "accessibility" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "高对比度" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "减少动效" }));
    fireEvent.click(screen.getByRole("button", { name: "应用修改 · 2" }));

    const committed = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(committed.settings, "web").values.accessibility).toMatchObject({
      highContrast: true,
      reduceMotion: true,
      reduceFlashing: false
    });
    expect(container.querySelectorAll('[data-setting-path^="accessibility."]')).toHaveLength(3);
    expect(screen.getByText(/无障碍已应用/)).toBeInTheDocument();
  });

  it("commits Choice and UI policies through real section ChangeSets", () => {
    const { onProjectChange, rerender } = renderSettings();
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "choice" } });
    switchScope("高级");
    fireEvent.click(screen.getByRole("checkbox", { name: "显示选项序号" }));
    fireEvent.change(screen.getByRole("combobox", { name: "选项布局" }), { target: { value: "responsive-grid" } });
    fireEvent.click(screen.getByRole("button", { name: "应用修改 · 2" }));
    const choiceCommitted = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(choiceCommitted.settings, "web").values.choice).toEqual({ showOptionNumbers: false, layout: "responsive-grid" });

    rerender(<SettingsWorkspace project={choiceCommitted} saveStatus="dirty" onProjectChange={onProjectChange} onSave={() => undefined} onClose={() => undefined} />);
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "ui" } });
    fireEvent.change(screen.getByRole("combobox", { name: "默认对话框模板" }), { target: { value: "bubble" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "显示输入提示" }));
    fireEvent.click(screen.getByRole("button", { name: "应用修改 · 2" }));
    const uiCommitted = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(uiCommitted.settings, "web").values.ui).toEqual({ defaultTextboxTemplate: "bubble", showInputHints: false });
    expect(screen.getByText(/ChangeSet r2/)).toBeInTheDocument();
  });

  it("commits linked Android display fields in one ChangeSet and supports exact undo/redo", () => {
    const { container, onProjectChange } = renderSettings();
    switchScope("高级", "Android");
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "display" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "设计宽度" }), { target: { value: "1080" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "设计高度" }), { target: { value: "1920" } });
    fireEvent.change(screen.getByRole("combobox", { name: "屏幕方向" }), { target: { value: "portrait" } });
    expect(container.querySelectorAll(".settings-card.is-dirty")).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "应用修改 · 3" }));
    const committed = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(committed.settings, "android").values.display).toMatchObject({ designWidth: 1080, designHeight: 1920, orientation: "portrait" });
    expect(screen.getByText(/ChangeSet r1/)).toBeInTheDocument();

    const operations = openParameterActions();
    fireEvent.click(operations.getByRole("button", { name: "撤销参数修改" }));
    const undone = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(undone.settings, "android").values.display.orientation).toBe("landscape");
    fireEvent.click(operations.getByRole("button", { name: "重做参数修改" }));
    const redone = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(redone.settings, "android").values.display).toMatchObject({ designWidth: 1080, designHeight: 1920, orientation: "portrait" });
  });

  it("keeps an invalid linked-field draft visible and leaves the canonical project unchanged", () => {
    const { onProjectChange } = renderSettings();
    switchScope("高级", "Android");
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "display" } });
    fireEvent.change(screen.getByRole("combobox", { name: "屏幕方向" }), { target: { value: "portrait" } });
    fireEvent.click(screen.getByRole("button", { name: "应用修改 · 1" }));

    expect(screen.getByRole("alert")).toHaveTextContent("INVALID_SETTINGS");
    expect(screen.getByRole("alert")).toHaveTextContent("settings.platforms.android.display");
    expect(screen.getByRole("combobox", { name: "屏幕方向" })).toHaveValue("portrait");
    expect(onProjectChange).not.toHaveBeenCalled();
  });

  it("resets the current layer atomically and exposes save/close feedback actions", () => {
    const { onProjectChange, onSave, onClose } = renderSettings(projectWithSources());
    const operations = openParameterActions();
    fireEvent.click(screen.getByRole("button", { name: "恢复项目默认" }));
    expect(screen.getByRole("dialog", { name: "恢复项目默认" })).toBeVisible();
    expect(onProjectChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    expect(screen.queryByRole("dialog", { name: "恢复项目默认" })).toBeNull();
    expect(onProjectChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "恢复项目默认" }));
    fireEvent.click(screen.getByRole("button", { name: "确认恢复" }));
    const reset = onProjectChange.mock.calls.at(-1)?.[0] as CanonicalProject;
    expect(resolveGalSettings(reset.settings, "windows").values.audio.master).toBe(1);
    expect(screen.getByText(/项目层恢复默认已应用/)).toBeInTheDocument();
    fireEvent.click(operations.getByRole("button", { name: "关闭" }));
    fireEvent.click(screen.getByRole("button", { name: "保存工程" }));
    fireEvent.click(screen.getByRole("button", { name: "返回创作" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("applies the active layer from the footer across sections and preserves drafts in another layer", () => {
    const { onProjectChange } = renderSettings();
    const section = screen.getByRole("combobox", { name: "设置分区" });
    fireEvent.change(section, { target: { value: "audio" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "主音量" }), { target: { value: "0.6" } });
    fireEvent.change(section, { target: { value: "text" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "文字速度" }), { target: { value: "25" } });
    switchScope("Web");
    fireEvent.change(screen.getByRole("spinbutton", { name: "文字速度" }), { target: { value: "36" } });
    const apply = screen.getByRole("button", { name: "应用本层草稿" });
    fireEvent.click(apply);
    const webFirst = (onProjectChange.mock.calls[0]?.[0] as CanonicalProject).settings;
    expect(resolveGalSettings(webFirst, "web").values.text.charactersPerSecond).toBe(36);
    expect(resolveGalSettings(webFirst, "windows").values.audio.master).toBe(1);
    expect(screen.getByText("2 项参数待应用")).toBeVisible();
    switchScope("项目");
    fireEvent.click(apply);
    const both = (onProjectChange.mock.calls[1]?.[0] as CanonicalProject).settings;
    expect(resolveGalSettings(both, "windows").values.audio.master).toBe(0.6);
    expect(resolveGalSettings(both, "windows").values.text.charactersPerSecond).toBe(25);
    expect(resolveGalSettings(both, "web").values.text.charactersPerSecond).toBe(36);
    expect(apply).toBeDisabled();
  });

  it("persists a UI-authored platform ChangeSet through the managed workspace and reopens it exactly", async () => {
    const indexedDb = new IDBFactory();
    const workspace = new IndexedDbProjectWorkspace(indexedDb, "n51_e4_settings_ui", "N51 E4 Settings UI");
    const created = await createProject(workspace, "Settings UI persistence", "018f08d8-71a1-7bc2-a627-2f4a843ee222");
    let currentProject = created.project!;
    let savedSession: ProjectLifecycleSession | undefined;
    render(<SettingsWorkspace
      project={currentProject}
      saveStatus="dirty"
      onProjectChange={(project) => { currentProject = project; }}
      onSave={() => {
        void saveLifecycleProject(workspace, markProjectDirty(created, currentProject)).then((session) => { savedSession = session; });
      }}
      onClose={() => undefined}
    />);

    fireEvent.click(screen.getByRole("tab", { name: "游戏参数" }));
    switchScope("Web");
    fireEvent.change(screen.getByRole("combobox", { name: "设置分区" }), { target: { value: "audio" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "主音量" }), { target: { value: "0.45" } });
    fireEvent.click(screen.getByRole("button", { name: "应用修改 · 1" }));
    fireEvent.click(screen.getByRole("button", { name: "保存工程" }));

    await waitFor(() => expect(savedSession?.dirty).toBe(false));
    const reopened = await openProject(workspace);
    expect(reopened.project?.settings.platforms.web.audio?.master).toBe(0.45);
    expect(resolveGalSettings(reopened.project!.settings, "web").sources["audio.master"]).toBe("web");
  });
});
