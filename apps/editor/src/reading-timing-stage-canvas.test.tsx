import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { ReadingTimingStageCanvas, readingTimingStageHits, readingTimingStageGlyphHits, type ReadingTimingStageBinding } from "./ReadingTimingStageCanvas";
const rect = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON() {} });
function fixture() {
  const frame = document.createElement("iframe"); document.body.append(frame); const doc = frame.contentDocument!;
  doc.body.innerHTML = '<div style="overflow-x:hidden;overflow-y:hidden"><span class="player-reading-visual"><span data-reading-reveal-group="0" style="opacity:0">月</span><span data-reading-reveal-group="0"><ruby>光<rp>（</rp><rt>hikari</rt><rp>）</rp></ruby></span><span data-reading-reveal-group="1">来</span></span></div>';
  const glyphs = doc.querySelectorAll<HTMLElement>("[data-reading-reveal-group]");
  glyphs.forEach((glyph, i) => { glyph.getClientRects = () => [i === 0 ? rect(20, 30, 15, 20) : i === 1 ? rect(20, 60, 15, 20) : rect(195, 60, 20, 20)] as unknown as DOMRectList; });
  doc.body.firstElementChild!.getBoundingClientRect = () => rect(0, 0, 200, 200);
  return { frame, doc };
}
const groups = [{ text: "月光", selected: true, local: true }, { text: "来", selected: false, local: false }];
it("picks individual glyph slots with ruby base text and routes Shift and Escape to range selection", async () => {
  const { frame, doc } = fixture(), host = document.createElement("div"), frameRef = createRef<HTMLIFrameElement>(), hostRef = createRef<HTMLDivElement>(); frameRef.current = frame; hostRef.current = host;
  expect(readingTimingStageGlyphHits(doc, .5, groups, 0).map(hit => [hit.glyph, hit.text, hit.x, hit.y])).toEqual([[0, "月", 10, 15], [1, "光", 10, 30]]); expect(readingTimingStageGlyphHits(doc, 1, [{ ...groups[0]!, text: "已变化" }], 0)).toEqual([]);
  const range = { group: 0, phase: "入场" as const, picking: true, selected: [1], onSelect: vi.fn(), onEndPicking: vi.fn() }, binding: ReadingTimingStageBinding = { baseProject: createProjectTemplate("范围", "glyph-canvas"), text: "月光来", value: { object: {}, sample: 0, replay: 0 }, groups, picking: false, onSelect: vi.fn(), onEndPicking: vi.fn(), range };
  const view = render(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={1} scale={1} binding={binding} />); const glyph = await screen.findByRole("button", { name: "画面选择入场文字：第2单元「光」" }); fireEvent.click(glyph, { shiftKey: true }); expect(range.onSelect).toHaveBeenLastCalledWith(1, true); expect(binding.onSelect).not.toHaveBeenCalled(); fireEvent.keyDown(glyph, { key: "Escape" }); expect(range.onEndPicking).toHaveBeenCalledOnce();
  view.rerender(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={1} scale={1} binding={{ ...binding, range: { ...range, purpose: "weights", eligible: [1] } }} />); expect(screen.getByRole("button", { name: "画面选择入场权重文字：第1单元「月」" })).toBeDisabled(); fireEvent.click(screen.getByRole("button", { name: "画面选择入场权重文字：第2单元「光」" })); expect(range.onSelect).toHaveBeenLastCalledWith(1, false);
  view.rerender(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={1} scale={1} binding={{ ...binding, range: { ...range, purpose: "inspect", focus: 1, eligible: [1] } }} />); const inspect = screen.getByRole("button", { name: "画面选择入场联动文字：第2单元「光」" }); expect(inspect).toHaveAttribute("data-focused", "true"); expect(inspect).toHaveAttribute("aria-pressed", "true"); expect(screen.getByRole("button", { name: "画面选择入场联动文字：第1单元「月」" })).toBeDisabled(); fireEvent.click(inspect); expect(range.onSelect).toHaveBeenLastCalledWith(1, false); fireEvent.keyDown(inspect, { key: "Escape" }); expect(range.onEndPicking).toHaveBeenCalledTimes(2); view.unmount(); frame.remove();
});
it("measures invisible glyph slots, ruby base text and wrapped segments with viewport clipping", () => {
  const { frame, doc } = fixture(); expect(readingTimingStageHits(doc, .5, groups)).toEqual([{ index: 0, line: 0, x: 10, y: 15, width: 7.5, height: 10 }, { index: 0, line: 1, x: 10, y: 30, width: 7.5, height: 10 }, { index: 1, line: 0, x: 97.5, y: 30, width: 2.5, height: 10 }]);
  expect(readingTimingStageHits(doc, 1, [{ ...groups[0]!, text: "其他文字" }])).toEqual([]); expect(readingTimingStageHits(doc, 0, groups)).toEqual([]); frame.remove();
});
it("selects actual group segments, supports modifier toggles and Escape, and keeps passive selection without intercepting playback", async () => {
  const { frame } = fixture(), host = document.createElement("div"), frameRef = createRef<HTMLIFrameElement>(), hostRef = createRef<HTMLDivElement>(); frameRef.current = frame; hostRef.current = host;
  const binding: ReadingTimingStageBinding = { baseProject: createProjectTemplate("画面文字", "text-canvas"), text: "月光来", value: { object: {}, sample: 0, replay: 0 }, groups, picking: true, onSelect: vi.fn(), onEndPicking: vi.fn() };
  const view = render(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={1} scale={1} binding={binding} />);
  const secondLine = await screen.findByRole("button", { name: "画面文字组：月光（局部）第2行" }); expect(secondLine).toHaveAttribute("aria-pressed", "true"); fireEvent.click(secondLine, { ctrlKey: true }); expect(binding.onSelect).toHaveBeenLastCalledWith(0, true); fireEvent.click(screen.getByRole("button", { name: "画面文字组：来（自动）" })); expect(binding.onSelect).toHaveBeenLastCalledWith(1, false); fireEvent.keyDown(secondLine, { key: "Escape" }); expect(binding.onEndPicking).toHaveBeenCalledOnce();
  view.rerender(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={1} scale={1} binding={{ ...binding, picking: false }} />); expect(screen.queryByRole("button")).toBeNull(); expect(view.container.querySelectorAll('[data-selected]')).toHaveLength(2); view.unmount(); frame.remove();
});

it("drops stale hit geometry immediately when composition groups shrink or reorder, then binds freshly rendered groups", async () => {
  const { frame, doc } = fixture(), host = document.createElement("div"), frameRef = createRef<HTMLIFrameElement>(), hostRef = createRef<HTMLDivElement>(); frameRef.current = frame; hostRef.current = host;
  const binding: ReadingTimingStageBinding = { baseProject: createProjectTemplate("结构变化", "composition-canvas"), text: "月光来", value: { object: {}, sample: 0, replay: 0 }, groups, picking: true, onSelect: vi.fn(), onEndPicking: vi.fn() };
  const view = render(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={1} scale={1} binding={binding} />); await screen.findByRole("button", { name: "画面文字组：来（自动）" });
  const shrunk = { ...binding, text: "来", groups: [{ text: "来", selected: true, local: true }] }; view.rerender(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={1} scale={1} binding={shrunk} />); expect(screen.queryByRole("button")).toBeNull();
  doc.body.innerHTML = '<span class="player-reading-visual"><span data-reading-reveal-group="0">来</span></span>'; doc.querySelector<HTMLElement>("[data-reading-reveal-group]")!.getClientRects = () => [rect(20, 30, 20, 20)] as unknown as DOMRectList;
  view.rerender(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={2} scale={1} binding={shrunk} />); fireEvent.click(await screen.findByRole("button", { name: "画面文字组：来（局部）" })); expect(binding.onSelect).toHaveBeenLastCalledWith(0, false);
  view.rerender(<ReadingTimingStageCanvas frame={frameRef} host={hostRef} revision={2} scale={1} binding={{ ...binding, groups: [...groups].reverse() }} />); expect(screen.queryByRole("button")).toBeNull(); view.unmount(); frame.remove();
});
