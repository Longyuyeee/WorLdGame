import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, defaultWebLayoutMeter, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, isWebLayoutMeter, loadProject, migrateS0Project, type WebLayoutComponent } from "@world-studio/project-domain";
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
it("fills whole and partial cells in order and changes color only at the configured score", () => {
  const meter = { ...defaultWebLayoutMeter("score", "attempts"), direction: "up" as const, lowFill: { atOrBelow: 1.5, color: "#ff7655" } };
  expect(isWebLayoutMeter(meter)).toBe(true);
  expect(isWebLayoutMeter({ ...meter, segments: { count: 25, gap: 6 } })).toBe(false);
  const component = { ...row, meter };
  const props = { rows: [{ component, rect: { left: 0, top: 0, width: 120, height: 160 }, inline: false }], media: [], disabled: false, onAction: vi.fn(), actionEnabled: () => true };
  const view = render(<PlayerLayoutComponents {...props} variableValues={{ score: 1.5 }} />);
  const node = screen.getByRole("meter");
  const sizes = () => Array.from(node.querySelectorAll<HTMLElement>(".player-layout-meter-fill"), fill => fill.style.height);
  expect(sizes()).toEqual(["100%", "50%", "0%"]);
  expect(node).toHaveAttribute("aria-valuenow", "1.5");
  expect(node.parentElement).toHaveAttribute("data-meter-low", "true");
  expect(node.parentElement).toHaveStyle({ "--meter-fill": "#ff7655" });
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ score: 2 }} />);
  expect(sizes()).toEqual(["100%", "100%", "0%"]);
  expect(node.parentElement).not.toHaveAttribute("data-meter-low");
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{}} />);
  expect(view.container.querySelector("[data-meter-low]")).toBeNull();
  expect(view.container.querySelectorAll(".player-layout-meter-fill")).toHaveLength(3);
});

it("clips the full-size texture in the chosen direction and uses the low color if its artwork is unavailable", () => {
  const meter = { ...defaultWebLayoutMeter("score", "attempts"), direction: "left" as const,
    artwork: { trackAssetId: "track", fillAssetId: "fill", lowAssetId: "low", fit: "contain" as const } };
  const props = {
    rows: [{ component: { ...row, meter }, rect: { left: 0, top: 0, width: 250, height: 80 }, inline: false }],
    media: [{ assetId: "track", displayName: "底图", url: "/track.png", mimeType: "image/png" },
      { assetId: "fill", displayName: "常态", url: "/fill.png", mimeType: "image/png" }],
    disabled: false, onAction: vi.fn(), actionEnabled: () => true,
  };
  const view = render(<PlayerLayoutComponents {...props} variableValues={{ score: 1.5 }}/>);
  const node = screen.getByRole("meter"), hud = node.parentElement!;
  expect(hud.style.getPropertyValue("--meter-fill-image")).toBe('url("/fill.png")');
  expect(hud.style.getPropertyValue("--meter-track-image")).toBe('url("/track.png")');
  expect(hud.style.getPropertyValue("--meter-image-size")).toBe("contain");
  const fills = node.querySelectorAll<HTMLElement>(".player-layout-meter-fill");
  expect(fills[1]!.style.clipPath).toBe("inset(0 0 0 50%)");
  expect(fills[1]!.style.width).toBe("");
  view.rerender(<PlayerLayoutComponents {...props} variableValues={{ score: 1 }}/>);
  expect(hud.style.getPropertyValue("--meter-fill-image")).toBe("");
  expect(hud.style.getPropertyValue("--meter-fill")).toBe("#e78c83");
  view.rerender(<PlayerLayoutComponents {...props}
    media={[...props.media, { assetId: "low", displayName: "警示", url: "/low.png", mimeType: "image/png" }]}
    variableValues={{ score: 1 }}/>);
  expect(hud.style.getPropertyValue("--meter-fill-image")).toBe('url("/low.png")');
});
it("displays defaults on the title and responds to actual Runtime button operations without advancing the current line", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000); vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(560);
  const base = loadProject(migrateS0Project({ schemaVersion: 0, id: "layout_meter_runtime", title: "数值仪表", entrySceneId: "entry", characters: [], scenes: [
    { id: "entry", title: "开头", statements: [
      { id: "one", kind: "narration", textId: "word_one", text: "留在这一句话" },
      { id: "choose", kind: "choice", prompt: "继续吗？", options: [{ id: "choice_go", label: "确认选择", targetSceneId: "exit" }] },
    ] },
    { id: "exit", title: "结局", statements: [{ id: "done", kind: "end", endingName: "结束" }] },
  ] }).files);
  const button: WebLayoutComponent = { id: "layout_2", kind: "button", text: "获得好感", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("reading").desktop.primary, mobile: null, interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 25 }] } };
  const page = { ...defaultWebPageLayout("title"), enabled: true, components: [{ ...row, meter: { ...row.meter!, showDuringChoices: true } }, button] };
  const project = applyWebPlayerAppearance({ ...base, settings: withProjectSettings(base.settings, { text: { revealMode: "instant" } }), variables: { schemaVersion: 1, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 10, scope: "story" }] } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: page, reading: page } } });
  render(<PlayerShell project={project} />); expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "10"); fireEvent.click(screen.getByRole("button", { name: "开始故事" })); fireEvent.click(screen.getByRole("button", { name: "获得好感" })); await screen.findByText("好感度 35 / 100"); expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "35"); expect(screen.getByRole("button", { name: "继续下一句" })).toHaveTextContent("留在这一句话"); expect(project.variables.variables[0]!.defaultValue).toBe(10);
  fireEvent.click(screen.getByRole("button", { name: "继续下一句" }));
  await screen.findByRole("button", { name: /确认选择/ });
  expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "35");
});
