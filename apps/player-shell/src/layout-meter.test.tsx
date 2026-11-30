import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMeter, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, type WebLayoutComponent } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { PlayerLayoutComponents } from "./PlayerLayout";
import { PlayerShell } from "./PlayerShell";
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
const row: WebLayoutComponent = { id: "layout_1", name: "好感进度", kind: "meter", text: "好感未知", assetId: "", action: "preferences", fit: "contain", desktop: { anchor: "top-left", x: 0, y: 25, width: 36, height: 12 }, mobile: null, layer: "foreground", meter: defaultWebLayoutMeter("score") };
it("updates the existing fill with typed values, direction, hidden labels, fallback, and reduced motion", () => {
  const props = { rows: [{ component: row, rect: { left: 0, top: 0, width: 250, height: 80 }, inline: false }], media: [], disabled: false, onAction: vi.fn(), actionEnabled: () => true };
  const view = render(<PlayerLayoutComponents {...props} variableValues={{ score: 10 }} />), node = screen.getByRole("meter", { name: "好感进度" }), fill = node.firstElementChild;
  expect(fill).toHaveStyle({ width: "10%" }); expect(node).toHaveAttribute("aria-valuenow", "10"); expect(node.parentElement).toHaveStyle({ "--meter-duration": "300ms" });
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ score: 140 }} />); expect(screen.getByRole("meter")).toBe(node); expect(fill).toHaveStyle({ width: "100%" }); expect(node).toHaveAttribute("aria-valuenow", "100"); expect(node).toHaveAttribute("aria-valuetext", "好感度 140 / 100");
  view.rerender(<PlayerLayoutComponents {...props} rows={[{ ...props.rows[0]!, component: { ...row, meter: { ...row.meter!, direction: "up", label: "none" } } }]} variableValues={{ score: 35 }} reducedMotion />); expect(fill).toHaveStyle({ height: "35%" }); expect(node.parentElement).toHaveStyle({ "--meter-duration": "0ms" }); expect(view.container.querySelector(".player-layout-meter-label")).toBeNull();
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ score: "35" }} />); expect(screen.queryByRole("meter")).toBeNull(); expect(screen.getByText("好感未知")).toBeVisible();
});
it("displays defaults on the title and responds to actual Runtime button operations without advancing the current line", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000); vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(560);
  const base = createProjectTemplate("数值仪表", "layout-meter-runtime"), id = base.manifest.entrySceneId;
  const button: WebLayoutComponent = { id: "layout_2", kind: "button", text: "获得好感", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("reading").desktop.primary, mobile: null, interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 25 }] } };
  const page = { ...defaultWebPageLayout("title"), enabled: true, components: [row, button] };
  const project = applyWebPlayerAppearance({ ...base, settings: withProjectSettings(base.settings, { text: { revealMode: "instant" } }), variables: { schemaVersion: 1, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }] }, scripts: { [id]: { ...base.scripts[id]!, statements: [{ id: "one", kind: "narration", textId: "word_one", text: "留在这一句话" }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: page, reading: page } } });
  render(<PlayerShell project={project} />); expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "10"); fireEvent.click(screen.getByRole("button", { name: "开始故事" })); fireEvent.click(screen.getByRole("button", { name: "获得好感" })); await screen.findByText("好感度 35 / 100"); expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "35"); expect(screen.getByRole("button", { name: "继续下一句" })).toHaveTextContent("留在这一句话"); expect(project.variables.variables[0]!.defaultValue).toBe(10);
});
