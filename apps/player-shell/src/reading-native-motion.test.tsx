import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_INDICATOR } from "@world-studio/project-domain";
import { PlayerShell, type PlayerEditorPreviewOptions } from "./PlayerShell";
import { PlayerReadingWindow } from "./PlayerReadingWindow";
const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); if (originalAnimate) Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
function animations() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ x: 40, y: 60, left: 40, top: 60, right: 240, bottom: 140, width: 200, height: 80, toJSON: () => ({}) });
  const rows: { target: HTMLElement; frames: Keyframe[]; options: KeyframeAnimationOptions; finish: () => void; cancel: ReturnType<typeof vi.fn> }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn(function(this: HTMLElement, _frames: Keyframe[], options: KeyframeAnimationOptions) {
    let finish!: () => void, reject!: () => void; const finished = new Promise<void>((yes, no) => { finish = yes; reject = no; }); const cancel = vi.fn(reject);
    rows.push({ target: this, frames: _frames, options, finish, cancel }); return { finished, cancel } as unknown as Animation;
  }) }); return rows;
}
function fixture() {
  const base = createProjectTemplate("原生窗体", "018f08d8-71a1-7bc2-a627-2f4a843ee582"), id = base.manifest.entrySceneId;
  return applyWebPlayerAppearance({ ...base, characters: { ...base.characters, characters: [{ id: "speaker_a", displayName: "来信者" }, { id: "speaker_b", displayName: "收信者" }] }, scripts: { ...base.scripts, [id]: { ...base.scripts[id]!, statements: [
    { id: "line_1", kind: "dialogue", speakerId: "speaker_a", textId: "text_1", text: "今天的第一封信。" },
    { id: "line_2", kind: "dialogue", speakerId: "speaker_a", textId: "text_2", text: "同一个人继续说。" },
    { id: "line_3", kind: "dialogue", speakerId: "speaker_b", textId: "text_3", text: "现在换我说话。" },
    { id: "end", kind: "end", endingName: "约定" }
  ] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: {
    dialogue: { entrance: "rise", motion: { entrance: cue("entrance", "fade"), emphasis: { ...cue("emphasis", "glow"), loop: true }, exit: cue("exit", "sink") } },
    name: { motion: { entrance: cue("entrance", "rise"), exit: cue("exit", "fade-out") } },
    indicator: { indicator: { ...DEFAULT_WEB_READING_INDICATOR, motion: "bounce" }, motion: { entrance: cue("entrance", "fade"), exit: cue("exit", "shrink") } }
  } } });
}
const preview: PlayerEditorPreviewOptions = { autoStart: true };
it("keeps predefined native fades relative to the object's own appearance opacity", () => {
  const rows=animations(),skin={...defaultWebPlayerSkin(),readingObjects:{dialogue:{motion:{entrance:{...cue("entrance","fade"),strength:100}}}}};
  render(<main className="player-shell"><PlayerReadingWindow skin={skin} preview={undefined} motionEnabled bindElement={()=>{}} data-reading-native-motion="true" style={{opacity:.4}}>淡入窗体</PlayerReadingWindow></main>);
  expect(rows[0]!.frames.map(row=>row.opacity)).toEqual([0,.4]);
});
it("keeps the window across lines, animates speaker changes and creates one inert window exit while the ending is immediately usable", async () => {
  const rows = animations(), view = render(<PlayerShell project={fixture()} editorPreview={preview} />);
  const reader = screen.getByRole("button", { name: "继续下一句" }), windowEntries = () => rows.filter(row => row.target === reader);
  expect(reader).toHaveAttribute("data-reading-entrance", "none"); expect(windowEntries()).toHaveLength(1); expect(view.container.querySelector('[data-reading-object="indicator"]')).toHaveAttribute("data-indicator-motion", "none");
  await act(async () => windowEntries()[0]!.finish()); expect(windowEntries()).toHaveLength(2); expect(windowEntries()[1]!.options.iterations).toBe(Infinity);
  fireEvent.click(reader); expect(reader).toHaveTextContent("同一个人继续说。"); expect(windowEntries()).toHaveLength(2);
  fireEvent.click(reader); expect(reader).toHaveTextContent("现在换我说话。"); expect(view.container.querySelectorAll('[data-layout-exit="reading:name:speaker_a"]')).toHaveLength(1);
  expect(windowEntries()).toHaveLength(2);
  fireEvent.click(reader); expect(screen.getByText("约定")).toBeInTheDocument();
  const exits = [...view.container.querySelectorAll('[data-layout-exit-layer]')]; expect(exits).toHaveLength(1); expect(exits[0]).toHaveAttribute("inert"); expect(exits[0]).toHaveAttribute("aria-hidden", "true"); expect(exits[0]!.querySelector('[data-layout-exit]')).toHaveAttribute("data-layout-exit", "reading:dialogue:dialogue");
  await act(async () => rows.filter(row => row.options.id === "layout-exit").forEach(row => row.finish())); expect(view.container.querySelector('[data-layout-exit-layer]')).toBeNull();
});
it("isolates the native selected phase in a muted preview, blocks advancement and restores reading", () => {
  const rows = animations(), project = fixture(), demo: PlayerEditorPreviewOptions = { autoStart: true, readingObject: { target: "dialogue", state: "normal", motionPreview: { phase: "exit", serial: 1 } } }, view = render(<PlayerShell project={project} editorPreview={demo} />), reader = screen.getByRole("button", { name: "继续下一句" });
  expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted", "true"); expect(reader).toHaveAttribute("inert"); expect(rows.filter(row => row.target === reader).map(row => row.options.id)).toEqual(["layout-exit"]);
  fireEvent.click(reader); expect(reader).toHaveTextContent("今天的第一封信。"); view.rerender(<PlayerShell project={project} editorPreview={preview} />); expect(reader).not.toHaveAttribute("inert"); fireEvent.click(reader); expect(reader).toHaveTextContent("同一个人继续说。");
});
it("stops native animations and skips exit snapshots while preview motion is paused", async () => {
  const rows = animations(), project = fixture(), view = render(<PlayerShell project={project} editorPreview={preview} />);
  expect(rows.length).toBeGreaterThan(0); view.rerender(<PlayerShell project={project} editorPreview={{ ...preview, layoutMotionPaused: true }} />); expect(rows.every(row => row.cancel.mock.calls.length)).toBe(true);
  const reader = screen.getByRole("button", { name: "继续下一句" }); fireEvent.click(reader); fireEvent.click(reader); fireEvent.click(reader); expect(screen.getByText("约定")).toBeInTheDocument(); expect(view.container.querySelector('[data-layout-exit-layer]')).toBeNull(); view.unmount(); await act(async () => {});
});
