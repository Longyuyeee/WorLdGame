import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, type WebLayoutComponent } from "@world-studio/project-domain";
import { PlayerLayoutComponents } from "./PlayerLayout";
import { PlayerShell } from "./PlayerShell";
import { layoutComponentAppearance, layoutComponentImageStyle } from "./layout-component-appearance";
import { withProjectSettings } from "@world-studio/gal-settings";

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
const condition = { match: "all" as const, rules: [{ variableId: "affection", operator: "gte" as const, value: 50 }] };
const row: WebLayoutComponent = { id: "layout_condition", kind: "button", text: "好感入口", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, conditions: { enabled: condition, selected: condition }, appearance: { normal: { background: "#112233", fontSize: 18 }, selected: { background: "#fedcba", imageAssetId: "selected" }, hover: { color: "#fefefe" } } };
const props = { rows: [{ component: row, rect: { left: 0, top: 0, width: 200, height: 60 }, inline: false }], media: [], disabled: false, onAction: vi.fn(), actionEnabled: () => true };
it("updates availability, selection, original actions and visibility as variables change", () => {
  const view = render(<PlayerLayoutComponents {...props} variableValues={{ affection: 0 }} />);
  expect(screen.getByRole("button")).toBeDisabled(); expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ affection: 80 }} />);
  expect(screen.getByRole("button")).toBeEnabled(); expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true"); fireEvent.click(screen.getByRole("button")); expect(props.onAction).toHaveBeenCalledWith("preferences", expect.any(HTMLButtonElement), "keyboard");
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ affection: 80 }} statePreview={{ componentId: row.id, state: "hover" }} />); expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true"); expect(screen.getByRole("button").parentElement!.style.getPropertyValue("--layout-background")).toBe("#fedcba");
  view.rerender(<PlayerLayoutComponents {...props} actionEnabled={() => false} variableValues={{ affection: 80 }} />); expect(screen.getByRole("button")).toBeDisabled();
  const hidden = { ...props, rows: [{ ...props.rows[0]!, component: { ...row, conditions: { ...row.conditions, visible: condition } } }] };
  view.rerender(<PlayerLayoutComponents {...hidden} variableValues={{ affection: 0 }} />); expect(screen.queryByRole("button")).toBeNull();
  view.rerender(<PlayerLayoutComponents {...hidden} variableValues={{ affection: 80 }} />); expect(screen.getByRole("button")).toBeEnabled();
});
it("inherits selected appearance and resources under hover and disabled overrides without modifying base styles", () => {
  expect(layoutComponentAppearance(row, true)).toMatchObject({ "--layout-background": "#fedcba", "--layout-font-size": "18px", "--layout-hover-color": "#fefefe" });
  const styles = layoutComponentImageStyle(row, [{ assetId: "selected", displayName: "选中图片", mimeType: "image/png", url: "blob:selected" }], undefined, undefined, true) as Record<string, string>;
  expect(styles["--layout-normal-image"]).toContain("blob:selected"); expect(styles["--layout-hover-image"]).toContain("blob:selected"); expect(styles["--layout-disabled-image"]).toContain("blob:selected"); expect(row.appearance!.normal!.background).toBe("#112233");
});
function fixture() {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000); vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(560);
  const base = createProjectTemplate("条件实际流程", "layout-conditions"), id = base.manifest.entrySceneId;
  const runtimeRow = { ...row, appearance: { normal: row.appearance!.normal!, selected: { background: "#fedcba" } } };
  return applyWebPlayerAppearance({ ...base, settings: withProjectSettings(base.settings, { text: { revealMode: "instant" } }), variables: { schemaVersion: 1, variables: [{ id: "affection", name: "好感度", type: "number", defaultValue: 0, scope: "story" }] }, scripts: { [id]: { ...base.scripts[id]!, statements: [{ id: "one", textId: "text_one", kind: "narration", text: "第一句" }, { id: "raise", kind: "set", variable: "affection", expression: "80" }, { id: "two", textId: "text_two", kind: "narration", text: "第二句" }, { id: "end", kind: "end", endingName: "完成" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [runtimeRow] }, reading: { ...defaultWebPageLayout("reading"), enabled: true, components: [runtimeRow] } } } });
}
it("uses actual story values after authored set instructions and keeps original settings actions", async () => {
  render(<PlayerShell project={fixture()} />); expect(screen.getByRole("button", { name: row.text })).toBeDisabled(); fireEvent.click(screen.getByRole("button", { name: "开始故事" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "继续下一句" })).toHaveTextContent("第一句")); expect(screen.getByRole("button", { name: row.text })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "继续下一句" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "继续下一句" })).toHaveTextContent("第二句")); expect(screen.getByRole("button", { name: row.text })).toBeEnabled(); expect(screen.getByRole("button", { name: row.text })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: row.text })); expect(screen.getByRole("heading", { name: "玩家设置" })).toBeVisible();
});
it("isolates editor test values from runtime state and respects actual action restrictions", () => {
  const project = fixture(), view = render(<PlayerShell project={project} editorPreview={{ autoStart: false, layoutVariableValues: { affection: 80 } }} />);
  expect(screen.getByRole("button", { name: row.text })).toBeEnabled(); expect(project.variables.variables[0]!.defaultValue).toBe(0);
  view.rerender(<PlayerShell project={project} editorPreview={{ autoStart: false }} />); expect(screen.getByRole("button", { name: row.text })).toBeDisabled();
});
