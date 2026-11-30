import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { WebReadingSequence } from "@world-studio/project-domain";
import { ReadingSequenceSegmentEditor } from "./ReadingSequenceSegmentEditor";

const initial: WebReadingSequence = { curve: "linear", batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 500 }], segments: [{ from: 1, to: 6, speed: 100, profile: [{ at: 0, weight: 80 }, { at: 1000, weight: 180 }] }] };
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
function setup() {
  const write = vi.fn(); let previous = initial, next = initial;
  function Host() {
    const [value, setValue] = useState(initial);
    return <><button onClick={() => setValue(previous)}>测试撤销</button><button onClick={() => setValue(next)}>测试重做</button><ReadingSequenceSegmentEditor value={value} stagger={100} order="forward" phase="入场" prefix="" reference={Array.from("ABCDEF", text => ({ text }))} onChange={updated => { previous = value; next = updated; write(updated); setValue(updated); }} /></>;
  }
  render(<Host />);
  fireEvent.click(screen.getByText("入场局部速度段 · 1段", { exact: true })); change("入场选择速度段", "1");
  fireEvent.click(screen.getByText("入场段内节奏与字词权重 · 2点", { exact: true }));
  return write;
}

it("previews mode-only changes in real timings and recomputes time planning before explicit adoption", () => {
  const write = setup();
  fireEvent.click(screen.getByText("按入场本段用时调速度", { exact: true }));
  expect(screen.getByLabelText("入场本段用时换算结果")).toHaveTextContent("参照650 ms");
  change("入场段内过渡方式", "step-end");
  const rows = within(screen.getByRole("table", { name: "入场速度段前后时间" })).getAllByRole("row");
  expect(rows.at(-1)).toHaveTextContent("F617501600");
  expect(screen.getByLabelText("入场本段用时换算结果")).toHaveTextContent("参照500 ms");
  expect(screen.getByLabelText("入场段内权重曲线图").querySelector("polyline")).toHaveAttribute("points", "0,120 1000,120 1000,20");
  expect(write).not.toHaveBeenCalled();
  change("入场段内过渡方式", "linear"); expect(screen.getByLabelText("入场本段用时换算结果")).toHaveTextContent("参照650 ms");
  change("入场段内过渡方式", "step-end"); press("采用入场速度段修改");
  expect(write).toHaveBeenCalledTimes(1); expect(write.mock.lastCall![0]).toEqual({ ...initial, segments: [{ ...initial.segments![0], profileInterpolation: "step-end" }] });
  expect(screen.getByRole("button", { name: "采用入场速度段修改" })).toBeDisabled();
});

it("compares adjustable presets, fills only the draft, adopts and restores mode with history and sampled node insertion", () => {
  const write = setup(); fireEvent.click(screen.getByText("可调入场节奏预设", { exact: true }));
  change("入场可调节奏预设", "focus"); change("入场预设强度 %", "80"); change("入场预设强调位置 %", "40"); change("入场预设过渡方式", "ease-in");
  expect(screen.getByRole("table", { name: "入场可调预设字词权重" })).toHaveTextContent("169.6%");
  expect(screen.getByRole("group", { name: "入场可调预设曲线对比" })).toHaveTextContent("先慢后快过渡");
  expect(screen.getByLabelText("入场段内过渡方式")).toHaveValue("linear"); expect(write).not.toHaveBeenCalled();
  change("入场预设强度 %", "101"); expect(screen.getByRole("button", { name: "将入场可调预设填入曲线" })).toBeDisabled();
  change("入场预设强度 %", "80"); press("将入场可调预设填入曲线");
  expect(screen.getByLabelText("入场段内过渡方式")).toHaveValue("ease-in"); expect(write).not.toHaveBeenCalled();
  press("采用入场速度段修改");
  expect(write.mock.lastCall![0]).toEqual({ ...initial, segments: [{ from: 1, to: 6, speed: 100, profile: [{ at: 0, weight: 84 }, { at: 400, weight: 172 }, { at: 1000, weight: 84 }], profileInterpolation: "ease-in" }] });
  press("测试撤销"); expect(screen.getByLabelText("入场段内过渡方式")).toHaveValue("linear"); expect(screen.getByLabelText("入场选择权重点").children).toHaveLength(2);
  press("测试重做"); expect(screen.getByLabelText("入场段内过渡方式")).toHaveValue("ease-in"); expect(screen.getByLabelText("入场选择权重点").children).toHaveLength(3);
  press("在入场最大空隙添加权重点"); expect(screen.getByLabelText("入场权重点位置 %")).toHaveValue(70); expect(screen.getByLabelText("入场权重点用时权重 %")).toHaveValue(150);
  expect(write).toHaveBeenCalledTimes(1); expect(screen.getByLabelText("入场段内过渡方式")).toHaveValue("ease-in");
}, 15000);
