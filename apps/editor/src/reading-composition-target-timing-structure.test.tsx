import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { type WebReadingComposition, type WebReadingReveal } from "@world-studio/project-domain";
import { readingGlyphs } from "@world-studio/player-shell/reading";
import { readingCompositionPreview } from "./reading-composition-edit";
import { ReadingCompositionTransferPanel } from "./ReadingCompositionTransferPanel";

it("clears positional mappings and time overrides when a split changes group boundaries without changing the overall reference text", () => {
  const basis: WebReadingReveal = { effect: "custom", interval: 100, duration: 500, group: "word", order: "forward", groupInterval: 200 }, source: WebReadingComposition = { version: 1, groups: [{ offset: 0, style: { duration: 700 } }, { offset: 400, style: { duration: 500 } }] }, before = readingCompositionPreview(source, basis, [readingGlyphs("Every ", "und")!, readingGlyphs("cue ", "und")!]), change = vi.fn();
  const props = { library: [{ id: "readingfx_source", name: "来源", kind: "composition" as const, value: source }], object: {}, disabled: false, onChange: change, onError: vi.fn(), onLibraryChange: vi.fn() };
  const { rerender } = render(<ReadingCompositionTransferPanel {...props} value={before.value} text={before.text} keys={before.keys} />); fireEvent.change(screen.getByLabelText("来源与目标对应"), { target: { value: "manual" } }); fireEvent.change(screen.getByLabelText("目标第1组取用来源"), { target: { value: "0" } }); fireEvent.change(screen.getByLabelText("跨组合取用范围"), { target: { value: "entrance" } }); fireEvent.click(screen.getByText("逐组时间覆盖与毫秒换算 · 0组覆盖", { exact: true })); fireEvent.click(screen.getByLabelText("本组覆盖：入场节奏")); fireEvent.change(screen.getByLabelText("本组入场节奏比例 %"), { target: { value: "50" } }); expect(screen.getByLabelText("本组覆盖：入场节奏")).toBeChecked();
  const after = readingCompositionPreview({ version: 1, groups: [source.groups[0]!, { offset: 200, style: source.groups[0]!.style }, source.groups[1]!] }, basis, [readingGlyphs("Ev", "und")!, readingGlyphs("ery ", "und")!, readingGlyphs("cue ", "und")!]); expect(after.text).toBe(before.text); rerender(<ReadingCompositionTransferPanel {...props} value={after.value} text={after.text} keys={after.keys} />); expect(screen.getByLabelText("目标第1组取用来源")).toHaveValue("keep"); expect(screen.getByLabelText("目标第2组取用来源")).toHaveValue("keep"); expect(screen.getByLabelText("本组覆盖：入场节奏")).not.toBeChecked(); expect(screen.getByText("逐组时间覆盖与毫秒换算 · 0组覆盖", { exact: true })).toBeInTheDocument(); expect(change).not.toHaveBeenCalled();
});
