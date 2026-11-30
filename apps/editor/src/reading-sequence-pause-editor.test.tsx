import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { type WebReadingSequence, type WebReadingRevealPart } from "@world-studio/project-domain";
import { ReadingSequencePauseEditor } from "./ReadingSequencePauseEditor";
import { ReadingRevealPartLibrary } from "./ReadingRevealPartLibrary";
const sequence: WebReadingSequence = { curve: "linear", batchSize: 1, batchPause: 0, pauses: [{ after: 1, duration: 300 }, { after: 3, duration: 500 }] };
it("previews dragging locally, commits once on release and cancels a later gesture", () => {
  const change = vi.fn(); function Host() { const [value, setValue] = useState(sequence); return <ReadingSequencePauseEditor value={value} stagger={100} order="forward" prefix="" phase="入场" reference={Array.from("甲乙丙丁戊", text => ({ text }))} onChange={next => { change(next); setValue(next); }} />; }
  render(<Host />); fireEvent.click(screen.getByText("入场局部停顿与时间点 · 2处", { exact: true })); const axis = screen.getByLabelText("入场停顿时间轴"), handle = screen.getByRole("slider", { name: "调整入场第1步后停顿" }); vi.spyOn(axis, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: 1000, height: 100, right: 1000, bottom: 100, toJSON() {} });
  fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 100 }); fireEvent.pointerMove(handle, { pointerId: 1, clientX: 200 }); expect(change).not.toHaveBeenCalled(); expect(handle).toHaveAttribute("aria-valuenow", "500"); fireEvent.pointerUp(handle, { pointerId: 1, clientX: 200 }); expect(change).toHaveBeenCalledTimes(1); expect(change.mock.lastCall![0].pauses).toEqual([{ after: 1, duration: 500 }, { after: 3, duration: 500 }]);
  fireEvent.pointerDown(handle, { pointerId: 2, button: 0, clientX: 100 }); fireEvent.pointerMove(handle, { pointerId: 2, clientX: 250 }); fireEvent.keyDown(handle, { key: "Escape" }); fireEvent.pointerUp(handle, { pointerId: 2, clientX: 250 }); expect(change).toHaveBeenCalledTimes(1); expect(handle).toHaveAttribute("aria-valuenow", "500"); fireEvent.keyDown(handle, { key: "ArrowRight", shiftKey: true }); expect(change.mock.lastCall![0].pauses[0].duration).toBe(600);
});
it("keeps same-length pause list changes visible in fragment comparison and preserves unrelated style on apply", () => {
  const change = vi.fn(), target: WebReadingRevealPart = { text: "目标", value: { color: "#abcdef", sequence } }, input = { ...sequence, pauses: [{ after: 1, duration: 600 }, { after: 3, duration: 500 }] };
  render(<ReadingRevealPartLibrary part={target} library={[{ id: "readingfx_pause", name: "停顿", kind: "part", value: { sequence: input } }]} onLibraryChange={() => {}} onChange={change} valid />); fireEvent.click(screen.getByText("保存与取用文字组片段 · 1份", { exact: true })); const apply = screen.getByRole("button", { name: "应用片段到本组" }); expect(apply).toBeEnabled(); fireEvent.click(apply); expect(change.mock.lastCall![0]).toEqual({ text: "目标", value: { color: "#abcdef", sequence: input } });
});
