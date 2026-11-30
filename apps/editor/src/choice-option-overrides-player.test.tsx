import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { choiceOptionProject, optionObject, optionRow, optionScope, otherOptionScene } from "./choice-option-test-fixture";
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); if (original) Object.defineProperty(HTMLElement.prototype, "animate", original); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
function animations() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false); vi.spyOn(document, "hasFocus").mockReturnValue(false);
  const rows: { target: HTMLElement; options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn> }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn(function (this: HTMLElement, _frames: Keyframe[], options: KeyframeAnimationOptions) { let reject!: () => void; const finished = new Promise<void>((_yes, no) => { reject = no; }), cancel = vi.fn(reject); rows.push({ target: this, options, cancel }); return { finished, cancel }; }) }); return rows;
}
const normal = { autoStart: true, readingObject: { target: "choiceNumber" as const, state: "normal" as const } };
function pointer(target: Element, type: string) { const event = new Event(type, { bubbles: true }); Object.defineProperty(event, "pointerType", { value: "mouse" }); fireEvent(target, event); }
it("uses the actual pending scene and choice for each option and preserves immediate choice input and muted preview", () => {
  const rows = animations(), object = { ...optionObject(), choiceOptionStates: [{ ...optionScope, states: { hover: optionRow(1200) } }] }, view = render(<PlayerShell project={choiceOptionProject(object)} editorPreview={normal} />), buttons = screen.getAllByRole("button", { name: /留在庭院|去车站/u }), numbers = [...view.container.querySelectorAll('[data-choice-number]')];
  pointer(buttons[0]!, "pointerover"); expect(rows.at(-1)!.options.duration).toBe(500); pointer(buttons[1]!, "pointerover"); expect(rows.at(-1)!.target).toBe(numbers[1]); expect(rows.at(-1)!.options.duration).toBe(1200);
  expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted', 'true'); fireEvent.keyDown(window, { key: "2" }); expect(screen.getByText("一封回信")).toBeVisible();
});
it("follows the original option after reordering, while another branch inherits global motion", () => {
  const rows = animations(), project = choiceOptionProject({ ...optionObject(), choiceOptionStates: [{ ...optionScope, states: { hover: optionRow(1200) } }] }), statement = project.scripts.garden!.statements[0]!;
  const reversed = { ...project, scripts: { ...project.scripts, garden: { ...project.scripts.garden!, statements: [{ ...statement, options: Array.isArray(statement.options) ? [...statement.options].reverse() : [] }] } } };
  const first = render(<PlayerShell project={reversed} editorPreview={normal} />); pointer(screen.getByRole("button", { name: "去车站迎接来信的人" }), "pointerover"); expect(rows.at(-1)!.target).toBe(first.container.querySelector('[data-choice-number]')); expect(rows.at(-1)!.options.duration).toBe(1200);
  first.unmount(); render(<PlayerShell project={{ ...project, manifest: { ...project.manifest, entrySceneId: otherOptionScene } }} editorPreview={normal} />); pointer(screen.getByRole("button", { name: "去车站迎接来信的人" }), "pointerover"); expect(rows.at(-1)!.options.duration).toBe(500);
});
it("supports a local static winner and local return to common emphasis without suppressing the other option", () => {
  const rows = animations(), object = { ...optionObject(), choiceOptionStates: [{ ...optionScope, states: { hover: { enabled: true, replay: "each" as const, retrigger: "restart" as const } } }, { ...optionScope, optionId: "take_left", enabled: false, states: {} }] };
  const view = render(<PlayerShell project={choiceOptionProject(object)} editorPreview={normal} />), buttons = screen.getAllByRole("button", { name: /留在庭院|去车站/u }), before = rows.length;
  expect(rows.at(-1)!.options.duration).toBe(600); pointer(buttons[1]!, "pointerover"); expect(rows).toHaveLength(before); expect(view.container.querySelectorAll('[data-choice-number]')[1]).toHaveAttribute('data-choice-effect-state', 'hover');
  pointer(buttons[1]!, "pointerout"); fireEvent.focusIn(buttons[1]!); expect(rows.at(-1)!.options.duration).toBe(700);
});
it("isolates a local single-stage audition to the requested numbered instance and blocks branch shortcuts", () => {
  const rows = animations(), view = render(<PlayerShell project={choiceOptionProject()} editorPreview={{ ...normal, readingObject: { ...normal.readingObject, motionPreview: { phase: "emphasis", serial: 1 }, motionInstance: 1 } }} />), numbers = [...view.container.querySelectorAll('[data-choice-number]')];
  expect(rows).toHaveLength(1); expect(rows[0]!.target).toBe(numbers[1]); expect(view.container.querySelector('.player-choice')).toHaveAttribute('inert'); fireEvent.keyDown(window, { key: "2" }); expect(screen.queryByText("一封回信")).toBeNull();
});
