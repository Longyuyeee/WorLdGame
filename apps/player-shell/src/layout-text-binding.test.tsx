import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutTextBinding, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, type WebLayoutComponent } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { PlayerLayoutComponents } from "./PlayerLayout";
import { PlayerShell } from "./PlayerShell";
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
const row: WebLayoutComponent = { id: "layout_1", kind: "text", layer: "foreground", text: "好感未知", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, textBinding: { ...defaultWebLayoutTextBinding("score", "number"), prefix: "好感：" } };
it("updates the existing text node and button name, safely renders literal text, and falls back on unavailable values", () => {
  const props = { rows: [{ component: row, rect: { left: 0, top: 0, width: 200, height: 60 }, inline: false }], media: [], disabled: false, onAction: vi.fn(), actionEnabled: () => true };
  const view = render(<PlayerLayoutComponents {...props} variableValues={{ score: 0 }} />), node = screen.getByText("好感：0");
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ score: 25 }} />); expect(screen.getByText("好感：25")).toBe(node);
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ score: "25" }} />); expect(node).toHaveTextContent("好感未知"); expect(node.parentElement).toHaveAttribute("data-layout-layer", "foreground");
  view.rerender(<PlayerLayoutComponents {...props} rows={[{ ...props.rows[0]!, component: { ...row, kind: "button", textBinding: defaultWebLayoutTextBinding("name", "string") } }]} variableValues={{ name: "<img src=x onerror=bad>" }} />);
  const button = screen.getByRole("button", { name: "<img src=x onerror=bad>" }); expect(button.querySelector("img")).toBeNull(); fireEvent.click(button); expect(props.onAction).toHaveBeenCalledWith("preferences", button, "keyboard");
});
function fixture() {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000); vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(560);
  const base = createProjectTemplate("动态界面", "text-binding-shell"), id = base.manifest.entrySceneId;
  const flag: WebLayoutComponent = { ...row, id: "layout_2", text: "线索未知", textBinding: { ...defaultWebLayoutTextBinding("flag", "boolean"), prefix: "线索：" } }, action: WebLayoutComponent = { ...row, id: "layout_3", kind: "button", text: "增加好感", interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 5 }, { variableId: "flag", operation: "toggle" }] } };
  delete (action as { textBinding?: unknown }).textBinding; delete (action as { layer?: unknown }).layer;
  const page = { ...defaultWebPageLayout("title"), enabled: true, components: [row, flag, action] };
  return applyWebPlayerAppearance({ ...base, settings: withProjectSettings(base.settings, { text: { revealMode: "instant" } }), variables: { schemaVersion: 1, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "线索", type: "boolean", defaultValue: false, scope: "story" }] }, scripts: { [id]: { ...base.scripts[id]!, statements: [{ id: "one", textId: "text_one", kind: "narration", text: "阅读保持在这一句" }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: page, reading: page } } });
}
it("uses defaults on the title, updates from actual runtime actions, and retains values when opening a panel", async () => {
  const project = fixture(); render(<PlayerShell project={project} />); expect(screen.getByText("好感：10")).toBeVisible(); expect(screen.getByText("线索：未获得")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "开始故事" })); fireEvent.click(screen.getByRole("button", { name: "增加好感" }));
  await screen.findByText("好感：15"); expect(screen.getByText("线索：已获得")).toBeVisible(); expect(screen.getByRole("button", { name: "继续下一句" })).toHaveTextContent("阅读保持在这一句");
  fireEvent.click(screen.getByRole("button", { name: "打开阅读菜单" })); fireEvent.click(screen.getByRole("button", { name: "打开玩家设置" })); await screen.findByRole("heading", { name: "玩家设置" }); fireEvent.click(screen.getByRole("button", { name: "返回故事" })); expect(screen.getByText("好感：15")).toBeVisible(); expect(project.variables.variables[0]!.defaultValue).toBe(10);
});
it("lets silent title experiments update visible text without changing project defaults or starting the story", async () => {
  const project = fixture(), view = render(<PlayerShell project={project} editorPreview={{ autoStart: false }} />); fireEvent.click(screen.getByRole("button", { name: "增加好感" }));
  await waitFor(() => expect(screen.getByText("好感：15")).toBeVisible()); expect(screen.getByText("线索：已获得")).toBeVisible(); expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted", "true"); expect(view.container.querySelector("main")).toHaveAttribute("data-history-cursor", "0"); expect(project.variables.variables[0]!.defaultValue).toBe(10);
});
