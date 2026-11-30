import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, type WebLayoutComponent } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { PlayerLayoutComponents } from "./PlayerLayout";
import { PlayerShell } from "./PlayerShell";
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
const row: WebLayoutComponent = { id: "layout_1", name: "线索图标", kind: "image", text: "尚未获得", assetId: "locked", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, imageStates: { effect: "fade", durationMs: 300, rules: [{ id: "image_1", name: "已获得", text: "已经获得", assetId: "open", when: { match: "all", rules: [{ variableId: "flag", operator: "eq", value: true }] } }] } };
it("switches actual images and descriptions, preserves the node for unchanged state, falls back on failure, and respects reduced motion", () => {
  const props = { rows: [{ component: row, rect: { left: 0, top: 0, width: 200, height: 80 }, inline: false }], media: [{ assetId: "locked", displayName: "locked", mimeType: "image/png", url: "https://example.test/locked.png" }, { assetId: "open", displayName: "open", mimeType: "image/png", url: "https://example.test/open.png" }], disabled: false, actionEnabled: () => true, onAction: vi.fn() };
  const view = render(<PlayerLayoutComponents {...props} variableValues={{ flag: false }} />); expect(screen.getByRole("img")).toHaveAttribute("src", props.media[0]!.url);
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ flag: true }} />); const image = screen.getByRole("img", { name: "已经获得" }); expect(image).toHaveAttribute("src", props.media[1]!.url); expect(image).toHaveStyle({ animation: "world-layout-state-image-in 300ms ease-out" });
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ flag: true, extra: 1 }} reducedMotion />); expect(screen.getByRole("img")).toBe(image); expect(image.style.animation).toBe("");
  fireEvent.error(image); expect(screen.queryByRole("img")).toBeNull(); expect(screen.getByText("已经获得")).toBeVisible();
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{}} />); expect(screen.getByRole("img")).toHaveAttribute("alt", "尚未获得");
});
it("responds to actual Runtime switch changes without moving the current story line", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000); vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(560);
  const base = createProjectTemplate("状态图片", "image-state-runtime"), id = base.manifest.entrySceneId, image: WebLayoutComponent = { ...row, assetId: "", imageStates: { ...row.imageStates!, rules: [{ ...row.imageStates!.rules[0]!, assetId: "" }] } }, button: WebLayoutComponent = { ...row, id: "layout_2", kind: "button", text: "获得线索", assetId: "", interaction: { then: "none", operations: [{ variableId: "flag", operation: "set", value: true }] } };
  delete (button as { imageStates?: unknown }).imageStates;
  const project = applyWebPlayerAppearance({ ...base, settings: withProjectSettings(base.settings, { text: { revealMode: "instant" } }), variables: { schemaVersion: 1, variables: [{ id: "flag", name: "线索开关", type: "boolean", defaultValue: false, scope: "story" }] }, scripts: { [id]: { ...base.scripts[id]!, statements: [{ id: "line", textId: "word", kind: "narration", text: "这一句保持" }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), reading: { ...defaultWebPageLayout("reading"), enabled: true, components: [image, button] } } } });
  render(<PlayerShell project={project} />); fireEvent.click(screen.getByRole("button", { name: "开始故事" })); expect(screen.getByText("尚未获得")).toBeVisible(); fireEvent.click(screen.getByRole("button", { name: "获得线索" })); await screen.findByText("已经获得"); expect(screen.getByRole("button", { name: "继续下一句" })).toHaveTextContent("这一句保持"); expect(project.variables.variables[0]!.defaultValue).toBe(false);
});
