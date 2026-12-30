import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutContainerSettings, defaultWebPlayerLayout, defaultWebPlayerSkin, type WebLayoutAction, type WebLayoutComponent } from "@world-studio/project-domain";
import { PlayerShell } from "./PlayerShell";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });
function fixture() {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000); vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(560);
  const base = createProjectTemplate("Layout", "018f08d8-71a1-7bc2-a627-2f4a843ee164"), sceneId = base.manifest.entrySceneId;
  const project = { ...base, scripts: { ...base.scripts, [sceneId]: { ...base.scripts[sceneId]!, statements: [{ id: "line_1", kind: "narration", textId: "text_1", text: "A saved sentence" }, { id: "line_2", kind: "narration", textId: "text_2", text: "The next sentence" }, { id: "ending", kind: "end", endingName: "Done" }] } } };
  const layout = defaultWebPlayerLayout();
  const button = (id: string, text: string, action: WebLayoutAction): WebLayoutComponent => ({ id, text, action, kind: "button", assetId: "", fit: "contain", desktop: layout.title.desktop.primary, mobile: null });
  return applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { title: { ...layout.title, enabled: true, components: [button("layout_start", "Custom start", "start"), button("layout_load", "Custom load", "load"), button("layout_settings", "Custom settings", "preferences")] }, reading: { ...layout.reading, enabled: true, components: [button("layout_save", "Custom save", "save"), button("layout_history", "Custom history", "history"), button("layout_settings", "Reading settings", "preferences")] } } } });
}
it("recalculates a container and its member within the same desktop device profile without replacing the action", async () => {
  vi.stubGlobal("innerWidth", 1100);
  vi.stubGlobal("innerHeight", 620);
  const original = fixture(), appearance = original.ui.preservedFields!.webPlayerAppearance as unknown as typeof DEFAULT_WEB_PLAYER_APPEARANCE;
  const layout = appearance.skin!.layout!, rule = {
    id: "viewport_narrow", name: "窄桌面", range: { minWidth: 850, maxWidth: 1000, minHeight: null, maxHeight: null },
  };
  const title = {
    ...layout.title,
    components: layout.title.components.map(row => row.id === "layout_start" ? { ...row, viewportRules: [{ ...rule, patch: { widthMode: "fill" } }] } : row),
    containers: [{
      id: "container_start", name: "启动区", enabled: true,
      members: [{ id: "layout_start", width: null, height: null, align: "inherit" as const }],
      desktop: defaultWebLayoutContainerSettings(), mobile: null, viewportRules: [{ ...rule, patch: { direction: "row" } }],
    }],
  };
  const project = applyWebPlayerAppearance(original, { ...appearance, skin: { ...appearance.skin!, layout: { ...layout, title } } });
  render(<PlayerShell project={project}/>);
  const region = screen.getByRole("group", { name: "启动区" }), button = screen.getByRole("button", { name: "Custom start" });
  expect(region).toHaveAttribute("data-container-direction", "column");
  vi.stubGlobal("innerWidth", 950);
  fireEvent(window, new Event("resize"));
  await waitFor(() => expect(region).toHaveAttribute("data-container-direction", "row"));
  expect(button.parentElement).toHaveAttribute("data-layout-width-mode", "fill");
  expect(screen.getByRole("button", { name: "Custom start" })).toBe(button);
  fireEvent.click(button);
  // During type-in both the hidden suffix and the accessible copy can contain the entire line.
  await waitFor(() => {
    expect(document.querySelector("[data-reading-pending]")).toBeNull();
    expect(screen.getByText("A saved sentence")).toBeVisible();
  }, { timeout: 2500 });
});
it("binds custom actions to protected Player flows, disables unavailable saves and restores focus", async () => {
  const { container } = render(<PlayerShell project={fixture()} />);
  expect(container.querySelector("main")).toHaveAttribute("data-layout-title", "true");
  expect(screen.getByRole("button", { name: "Custom load" })).toBeDisabled();
  const settings = screen.getByRole("button", { name: "Custom settings" }); fireEvent.click(settings);
  fireEvent.click(screen.getByRole("button", { name: "返回标题" })); await waitFor(() => expect(settings).toHaveFocus());
  fireEvent.click(screen.getByRole("button", { name: "Custom start" }));
  expect(container.querySelector("main")).toHaveAttribute("data-layout-reading", "true"); expect(screen.getByRole("button", { name: "Custom save" })).toBeDisabled();
  const before = container.querySelector("main")!.dataset.runtimeStateHash, history = screen.getByRole("button", { name: "Custom history" }); fireEvent.click(history);
  fireEvent.click(within(screen.getByRole("dialog", { name: "剧情历史" })).getByRole("button", { name: "关闭剧情历史" })); await waitFor(() => expect(history).toHaveFocus());
  fireEvent.click(screen.getByRole("button", { name: "Reading settings" })); fireEvent.click(screen.getByRole("button", { name: "返回故事" }));
  expect(container.querySelector("main")!.dataset.runtimeStateHash).toBe(before);
});

it("uses the same component styles in the formal Player, previews states without executing actions and hides whole components", () => {
  const original = fixture(), appearance = original.ui.preservedFields!.webPlayerAppearance as unknown as typeof DEFAULT_WEB_PLAYER_APPEARANCE;
  const layout = appearance.skin!.layout!;
  const project = applyWebPlayerAppearance(original, { ...appearance, skin: { ...appearance.skin!, layout: { ...layout, title: { ...layout.title, components: layout.title.components.map((row, index) => index === 0 ? { ...row, locked: true, name: "编辑器中的名称", appearance: { normal: { color: "#ffffff", background: "#334455" }, hover: { background: "#778899" }, disabled: { opacity: 25 } } } : { ...row, hidden: true }) } } } });
  const view = render(<PlayerShell project={project} editorPreview={{ autoStart: false, layoutComponentState: { componentId: "layout_start", state: "hover" } }} />);
  const start = screen.getByRole("button", { name: "Custom start" });
  expect(start.parentElement!.style.getPropertyValue("--layout-background")).toBe("#334455");
  expect(start.parentElement!.style.getPropertyValue("--layout-hover-background")).toBe("#778899");
  expect(start).toHaveAttribute("data-layout-preview-state", "hover"); fireEvent.click(start);
  expect(view.container.querySelector("main")).toHaveAttribute("data-layout-title", "true");
  expect(screen.queryByRole("button", { name: "Custom load" })).toBeNull();
  view.rerender(<PlayerShell project={project} editorPreview={{ autoStart: false, layoutComponentState: { componentId: "layout_start", state: "disabled" } }} />);
  expect(start).toBeDisabled();
  view.rerender(<PlayerShell project={project} editorPreview={{ autoStart: false }} />);
  fireEvent.click(screen.getByRole("button", { name: "Custom start" }));
  expect(view.container.querySelector("main")).toHaveAttribute("data-layout-reading", "true");
});
it("shows a readable replacement for an unavailable decorative image without blocking progression", async () => {
  const original = fixture(), appearance = original.ui.preservedFields!.webPlayerAppearance as unknown as typeof DEFAULT_WEB_PLAYER_APPEARANCE;
  const layout = appearance.skin!.layout!, project = applyWebPlayerAppearance(original, { ...appearance, skin: { ...appearance.skin!, layout: { ...layout, title: { ...layout.title, components: [...layout.title.components, { ...layout.title.components[0]!, id: "layout_image", kind: "image", text: "Missing decoration", action: "preferences", assetId: "" }] } } } });
  render(<PlayerShell project={project} />); expect(screen.getByText("Missing decoration")).toBeVisible(); fireEvent.click(screen.getByRole("button", { name: "Custom start" })); expect(screen.getByRole("button", { name: "继续下一句" })).toHaveTextContent("A saved sentence");
});
it("removes custom device-hidden actions from keyboard and pointer access without removing the original entry", async () => {
  const original = fixture(), appearance = original.ui.preservedFields!.webPlayerAppearance as unknown as typeof DEFAULT_WEB_PLAYER_APPEARANCE;
  const layout = appearance.skin!.layout!, project = applyWebPlayerAppearance(original, { ...appearance, skin: { ...appearance.skin!, layout: { ...layout, title: { ...layout.title, components: layout.title.components.map(row => ({ ...row, visibility: "desktop" })) } } } });
  vi.stubGlobal("innerWidth", 390); vi.stubGlobal("innerHeight", 844);
  const { container } = render(<PlayerShell project={project} />);
  expect(screen.queryByRole("button", { name: "Custom start" })).not.toBeInTheDocument(); expect(container.querySelector("[data-layout-component]")).toBeNull();
  expect(screen.getByRole("button", { name: "开始故事" })).toBeEnabled();
  vi.stubGlobal("innerWidth", 1280); fireEvent(window, new Event("resize"));
  await waitFor(() => expect(screen.getByRole("button", { name: "Custom start" })).toBeInTheDocument());
});
it("keeps the original default interface when a component has only been collected into the library", () => {
  const base = createProjectTemplate("默认界面", "018f08d8-71a1-7bc2-a627-2f4a843ee455"), view = render(<PlayerShell project={base} />);
  const title = view.container.querySelector('.player-title-screen')!.textContent;
  const component: WebLayoutComponent = { id: "layout_collected", text: "仅存库的组件", kind: "button", action: "start", assetId: "", fit: "contain", desktop: defaultWebPlayerLayout().title.desktop.primary, mobile: null };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), libraryOnly: "native", componentTemplates: [{ id: "component_1", name: "收藏入口", surface: "title", component }] } });
  view.rerender(<PlayerShell project={project} />); expect(view.container.querySelector('main')).not.toHaveAttribute('data-player-skin'); expect(view.container.querySelector('.player-title-screen')!.textContent).toBe(title); expect(screen.queryByText('仅存库的组件')).toBeNull();
});
