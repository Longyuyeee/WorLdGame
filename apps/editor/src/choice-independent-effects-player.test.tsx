import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebChoiceStateMotion, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_NUMBER, DEFAULT_WEB_CHOICE_MOTION_TIMING, type WebChoiceStateMotion } from "@world-studio/project-domain";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { PlayerChoiceDecoration } from "../../player-shell/src/PlayerChoiceDecoration";
import { skinPreviewProject } from "./player-skin-preview";

const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); if (original) Object.defineProperty(HTMLElement.prototype, "animate", original); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
function animations() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false); vi.spyOn(document, "hasFocus").mockReturnValue(false);
  const rows: { target: HTMLElement; frames: Keyframe[]; options: KeyframeAnimationOptions; finish: () => void; cancel: ReturnType<typeof vi.fn> }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn(function (this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
    let finish!: () => void, reject!: () => void;
    const finished = new Promise<void>((yes, no) => { finish = yes; reject = no; }), cancel = vi.fn(reject);
    rows.push({ target: this, frames, options, finish, cancel }); return { finished, cancel };
  }) }); return rows;
}
const item = (preset: "glow" | "pulse" | "float", once = false) => ({ enabled: true, replay: once ? "once" as const : "each" as const, retrigger: "restart" as const, cue: { ...cue("emphasis", preset), duration: preset === "pulse" ? 500 : preset === "glow" ? 700 : 900 } });
const profile = (): WebChoiceStateMotion => ({ ...defaultWebChoiceStateMotion(), states: { hover: item("pulse"), focus: item("glow"), current: item("float") } });
const normal = { autoStart: true, readingObject: { target: "choiceNumber" as const, state: "normal" as const } };
function fixture(target: "choiceNumber" | "choicePrompt" = "choiceNumber", states = profile(), entrance = true) {
  const base = skinPreviewProject(createProjectTemplate("分状态演出", "018f08d8-71a1-7bc2-a627-2f4a843ee595"), "choice", "choice_states_play")!;
  return applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { [target]: { motion: { ...(entrance ? { entrance: cue("entrance", "fade") } : {}), emphasis: cue("emphasis", "sway") }, choiceMotionTiming: DEFAULT_WEB_CHOICE_MOTION_TIMING, choiceStateMotion: states, ...(target === "choiceNumber" ? { number: { ...DEFAULT_WEB_READING_NUMBER, display: "show" } } : {}) } } } });
}
function pointer(target: Element, type: string, relatedTarget: Element | null = null) { const event = new Event(type, { bubbles: true }); Object.defineProperties(event, { pointerType: { value: "mouse" }, relatedTarget: { value: relatedTarget } }); fireEvent(target, event); }
it("switches independent winning cues and held results without replaying entrance or mutating the real branch selection", async () => {
  const rows = animations(), view = render(<PlayerShell project={fixture()} editorPreview={normal} />), buttons = screen.getAllByRole("button", { name: /现在就去|把心意写/u }), numbers = [...view.container.querySelectorAll('[data-choice-number]')];
  await act(async () => rows.filter(row => row.options.id === "layout-entrance").forEach(row => row.finish()));
  const emphasis = () => rows.filter(row => row.options.id === "layout-emphasis");
  expect(emphasis().map(row => [row.target, row.options.duration])).toEqual([[numbers[0], 900]]);
  fireEvent.focusIn(buttons[0]!); expect(emphasis().at(-1)!.options.duration).toBe(700); expect(emphasis()[0]!.cancel).toHaveBeenCalled();
  pointer(buttons[0]!, "pointerover"); expect(emphasis().at(-1)!.options.duration).toBe(500); const played = rows.length;
  fireEvent.focusIn(buttons[0]!); expect(rows).toHaveLength(played);
  pointer(buttons[1]!, "pointerover"); expect(numbers[0]).toHaveAttribute("data-choice-effect-state", "focus"); expect(numbers[1]).toHaveAttribute("data-choice-effect-state", "hover");
  expect(rows.filter(row => row.options.id === "layout-entrance")).toHaveLength(2);
  fireEvent.keyDown(window, { key: "2" }); expect(screen.getByText("外观片段预览完成")).toBeVisible();
});
it("replaces obsolete entrance-pending state requests with the latest winner and supports reordered prompt ownership", async () => {
  const rows = animations(), value = { ...profile(), priority: ["focus", "hover", "current"] as const }, view = render(<PlayerShell project={fixture("choicePrompt", value)} editorPreview={normal} />), buttons = screen.getAllByRole("button", { name: /现在就去|把心意写/u });
  pointer(buttons[0]!, "pointerover"); fireEvent.focusIn(buttons[1]!); pointer(buttons[1]!, "pointerover");
  expect(rows.filter(row => row.options.id === "layout-emphasis")).toHaveLength(0);
  await act(async () => rows.filter(row => row.options.id === "layout-entrance").forEach(row => row.finish()));
  expect(rows.filter(row => row.options.id === "layout-emphasis").map(row => row.options.duration)).toEqual([700]);
  expect(view.container.querySelector('[data-reading-object="choicePrompt"]')).toHaveAttribute("data-choice-effect-state", "focus");
  fireEvent.focusOut(buttons[1]!); expect(rows.filter(row => row.options.id === "layout-emphasis").at(-1)!.options.duration).toBe(500);
  expect(rows.filter(row => row.options.id === "layout-entrance")).toHaveLength(1);
});
it("keeps once quotas separately per state and counts only real plays; explicit static winners block lower effects", async () => {
  const rows = animations(), value: WebChoiceStateMotion = { ...defaultWebChoiceStateMotion(), states: { hover: item("pulse", true), focus: item("glow", true), current: { enabled: true, replay: "each", retrigger: "restart" } } };
  const empty = { hovered: null, focused: null, current: 0 }, hover = { ...empty, hovered: 0 }, focus = { ...empty, focused: 0 };
  function Host({ state = empty, enabled = true }: { state?: typeof empty | typeof hover | typeof focus; enabled?: boolean }) { return <PlayerChoiceDecoration target="choiceNumber" identity="same" index={0} skin={{ ...defaultWebPlayerSkin(), readingObjects: { choiceNumber: { motion: {}, choiceStateMotion: value } } }} media={[]} motionEnabled={enabled} interaction={state}>1</PlayerChoiceDecoration>; }
  const view = render(<Host />); expect(rows).toHaveLength(0);
  view.rerender(<Host state={hover} />); await act(async () => rows[0]!.finish()); view.rerender(<Host state={focus} />); await act(async () => rows[1]!.finish()); view.rerender(<Host />); view.rerender(<Host state={hover} />); view.rerender(<Host state={focus} />); expect(rows).toHaveLength(2);
  view.rerender(<Host state={hover} enabled={false} />); view.rerender(<Host state={hover} />); expect(rows).toHaveLength(2);
});
it("releases held state attributes on replacement, resumes eligible loops and restores dormant common motion when disabled", async () => {
  const rows = animations(), initial = profile(), value = { ...initial, states: { ...initial.states, hover: { ...initial.states.hover!, cue: { ...initial.states.hover!.cue!, finish: "hold" as const } } } };
  const state = { hovered: 0, focused: null, current: 0 };
  function Host({ states = value, enabled = true }: { states?: WebChoiceStateMotion; enabled?: boolean }) { return <PlayerChoiceDecoration target="choiceNumber" identity="same" skin={{ ...defaultWebPlayerSkin(), readingObjects: { choiceNumber: { motion: { emphasis: cue("emphasis", "sway") }, choiceStateMotion: states } } }} media={[]} motionEnabled={enabled} interaction={state}>1</PlayerChoiceDecoration>; }
  const view = render(<Host />); await act(async () => rows[0]!.finish()); expect(rows[0]!.cancel).not.toHaveBeenCalled();
  const loop = { ...value, states: { hover: { ...value.states.hover!, cue: { ...value.states.hover!.cue!, loop: true } } } };
  view.rerender(<Host states={loop} />); expect(rows[0]!.cancel).toHaveBeenCalled(); view.rerender(<Host states={loop} enabled={false} />); expect(rows.at(-1)!.cancel).toHaveBeenCalled(); view.rerender(<Host states={loop} />); expect(rows.at(-1)!.options.iterations).toBe(Infinity);
  view.rerender(<Host states={{ ...value, enabled: false }} />); expect(rows.at(-1)!.options.duration).toBe(cue("emphasis", "sway").duration);
});
it("plays a selected state alone while retaining real entrance and common stage authoring outside trial mode", () => {
  const rows = animations(), project = fixture("choiceNumber", profile(), false), view = render(<PlayerShell project={project} editorPreview={{ ...normal, readingObject: { ...normal.readingObject, motionPreview: { phase: "emphasis", serial: 1 } } }} />);
  expect(rows.filter(row => row.options.id === "layout-emphasis").map(row => row.options.duration)).toEqual([cue("emphasis", "sway").duration, cue("emphasis", "sway").duration]);
  expect(view.container.querySelector('.player-choice')).toHaveAttribute('inert'); expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted', 'true');
  fireEvent.keyDown(window, { key: "2" }); expect(screen.queryByText("外观片段预览完成")).toBeNull();
});
it("preserves a running prompt cue when the same state changes owner under ignore, then permits a later real play", async () => {
  const rows = animations(), value = { ...defaultWebChoiceStateMotion(), states: { hover: { ...item("pulse"), retrigger: "ignore" as const } } };
  render(<PlayerShell project={fixture("choicePrompt", value, false)} editorPreview={normal} />);
  const buttons = screen.getAllByRole("button", { name: /现在就去|把心意写/u });
  pointer(buttons[0]!, "pointerover"); pointer(buttons[1]!, "pointerover");
  const emphasis = () => rows.filter(row => row.options.id === "layout-emphasis");
  expect(emphasis()).toHaveLength(1); expect(emphasis()[0]!.cancel).not.toHaveBeenCalled();
  await act(async () => emphasis()[0]!.finish()); pointer(buttons[1]!, "pointerout"); pointer(buttons[0]!, "pointerover"); expect(emphasis()).toHaveLength(2);
});
