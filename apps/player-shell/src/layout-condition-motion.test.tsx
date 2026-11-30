import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { defaultWebLayoutMotionCue, defaultWebPageLayout, type WebLayoutComponent, type WebLayoutMotionCue } from "@world-studio/project-domain";
import { PlayerLayoutComponents } from "./PlayerLayout";
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); if (original) Object.defineProperty(HTMLElement.prototype, "animate", original); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
function host() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const rows: { options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn>; finish: () => void }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn(function (_frames: Keyframe[], options: KeyframeAnimationOptions) { let resolve!: () => void, reject!: (error: Error) => void; const finished = new Promise<void>((yes, no) => { resolve = yes; reject = no; }); const cancel = vi.fn(() => reject(Error("cancelled"))); rows.push({ options, cancel, finish: resolve }); return { finished, cancel }; }) });
  return rows;
}
const rule = { match: "all" as const, rules: [{ variableId: "score", operator: "gte" as const, value: 50 }] };
const cue = (mode: "once" | "each" | "while" = "each", initial = false): WebLayoutMotionCue => ({ ...defaultWebLayoutMotionCue("emphasis", "glow"), delay: 0, trigger: "condition", condition: { target: "selected", mode, initial }, stopOn: "unmatch" });
const component = (value = cue()): WebLayoutComponent => ({ id: "layout_1", kind: "button", action: "preferences", text: "入口", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, conditions: { selected: rule }, motion: { emphasis: value } });
const props = (row: WebLayoutComponent) => ({ rows: [{ component: row, inline: false, rect: { left: 0, top: 0, width: 200, height: 60 } }], scope: "title" as const, media: [], disabled: false, actionEnabled: () => true, onAction: vi.fn() });
it("fires on selected transitions, keeps clicks immediate, and ignores unchanged matching values", async () => {
  const animations = host(), p = props(component()), view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 10 }} />); expect(animations).toHaveLength(0);
  view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 50 }} />); expect(animations).toHaveLength(1); expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 90 }} />); expect(animations).toHaveLength(1); fireEvent.click(screen.getByRole("button")); expect(p.onAction).toHaveBeenCalledOnce();
  view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(2); await act(async () => animations[1]!.finish()); expect(view.container.firstChild).not.toHaveAttribute("data-layout-motion-playing");
});
it("retains once-only memory when text is hidden and shown by its condition", () => {
  const animations = host(), value = { ...cue("once"), condition: { ...cue("once").condition!, target: "visible" as const } }, p = props({ ...component(value), kind: "text", conditions: { visible: rule } });
  const view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); expect(screen.queryByText("入口")).toBeNull(); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 50 }} />); expect(animations).toHaveLength(1);
  view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 50 }} />); expect(screen.getByText("入口")).toBeVisible(); expect(animations).toHaveLength(1);
  view.rerender(<PlayerLayoutComponents {...p} scope="reading" variableValues={{ score: 0 }} />); view.rerender(<PlayerLayoutComponents {...p} scope="reading" variableValues={{ score: 50 }} />); expect(animations).toHaveLength(2);
});
it("opts into initial matches, loops only while matched and cancels for reduction or unavailable controls", () => {
  const animations = host(), p = props(component(cue("while", true))), view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(1); expect(animations[0]!.options.iterations).toBe(Infinity);
  view.rerender(<PlayerLayoutComponents {...p} reducedMotion variableValues={{ score: 80 }} />); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(2);
  view.rerender(<PlayerLayoutComponents {...p} actionEnabled={() => false} variableValues={{ score: 80 }} />); expect(animations[1]!.cancel).toHaveBeenCalledOnce(); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); expect(animations).toHaveLength(2);
});
it("does not replay a consumed once request after disabling, previewing or matching without an initial trigger", () => {
  const animations = host(), p = props(component(cue("once"))), view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(0);
  view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(1);
  view.rerender(<PlayerLayoutComponents {...p} disabled variableValues={{ score: 80 }} />); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(1);
  view.rerender(<PlayerLayoutComponents {...p} statePreview={{ componentId: "layout_1", state: "selected" }} variableValues={{ score: 80 }} />); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(1);
});
it("waits for entrance, drops a transient match and then accepts a later real transition", async () => {
  const animations = host(), p = props({ ...component(), motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise"), emphasis: cue() } }), view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />);
  view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(1); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(1); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(2);
});
it.each(["restart", "ignore"] as const)("respects %s for a renewed match while the previous effect is finishing", retrigger => {
  const animations = host(), p = props(component({ ...cue(), stopOn: "none", retrigger })), view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); expect(animations[0]!.cancel).not.toHaveBeenCalled(); view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(retrigger === "restart" ? 2 : 1);
});
it("does not invent missing rules or variables, and explicit demonstration remains separate", () => {
  const animations = host(), p = props({ ...component(cue("each", true)), conditions: {} }), view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(0);
  view.rerender(<PlayerLayoutComponents {...props(component(cue("each", true)))} variableValues={{ score: "bad type" }} />); expect(animations).toHaveLength(0);
  view.rerender(<PlayerLayoutComponents {...p} statePreview={{ componentId: "layout_1", state: "normal", emphasisPreview: 1 }} />); expect(animations).toHaveLength(1);
});
it("suspends conditional loops when hidden and resumes only while the same condition still matches", () => {
  const animations = host(), hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false), p = props(component(cue("while", true))), view = render(<PlayerLayoutComponents {...p} variableValues={{ score: 80 }} />); expect(animations).toHaveLength(1);
  hidden.mockReturnValue(true); fireEvent(document, new Event("visibilitychange")); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); hidden.mockReturnValue(false); fireEvent(document, new Event("visibilitychange")); expect(animations).toHaveLength(2);
  view.rerender(<PlayerLayoutComponents {...p} variableValues={{ score: 0 }} />); hidden.mockReturnValue(true); fireEvent(document, new Event("visibilitychange")); hidden.mockReturnValue(false); fireEvent(document, new Event("visibilitychange")); expect(animations).toHaveLength(2);
});
