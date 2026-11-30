import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { WebReadingSequence } from "@world-studio/project-domain";
import { ReadingSequenceSegmentEditor } from "./ReadingSequenceSegmentEditor";
const profile = [{ at: 0, weight: 80 }, { at: 200, weight: 100 }, { at: 400, weight: 120 }, { at: 650, weight: 160 }, { at: 1000, weight: 90 }], initial: WebReadingSequence = { curve: "linear", batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 500 }], segments: [{ from: 1, to: 6, speed: 125, profile, profileInterpolation: "ease-in" }] };
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name })), change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } }), node = (n: number) => screen.getByRole("button", { name: `选择入场权重点：第${n}点` });
function setup() {
  const write = vi.fn(); let last = initial;
  function Host() { const [value, setValue] = useState(initial); return <><button onClick={() => setValue(initial)}>还原曲线</button><button onClick={() => setValue(last)}>恢复曲线</button><ReadingSequenceSegmentEditor value={value} stagger={60} order="forward" phase="入场" prefix="" reference={Array.from("甲乙丙丁戊己", text => ({ text }))} onChange={next => { write(next); last = next; setValue(next); }} /></>; }
  render(<Host />); fireEvent.click(screen.getByText("入场局部速度段 · 1段", { exact: true })); change("入场选择速度段", "1"); fireEvent.click(screen.getByText("入场段内节奏与字词权重 · 5点", { exact: true }));
  const plot = screen.getByLabelText("入场段内权重曲线图"); vi.spyOn(plot, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: 1000, height: 150, right: 1000, bottom: 150, toJSON() {} }); return { write, plot };
}
it("previews and commits background boxes, unions additive selections and cancels without changing the curve", () => {
  const { write, plot } = setup();
  const down = (id: number, x: number, y: number, shiftKey = false) => fireEvent.pointerDown(plot, { button: 0, pointerId: id, clientX: x, clientY: y, shiftKey });
  const move = (id: number, x: number, y: number) => fireEvent.pointerMove(plot, { pointerId: id, clientX: x, clientY: y });
  const up = (id: number, x: number, y: number) => fireEvent.pointerUp(plot, { pointerId: id, clientX: x, clientY: y });
  down(1, 150, 20); move(1, 700, 110); expect(screen.getByLabelText("入场节点框选预览")).toHaveTextContent("选中3点"); expect(node(2)).toHaveAttribute("aria-pressed", "true"); expect(node(1)).toHaveAttribute("aria-pressed", "false"); fireEvent.keyDown(plot, { key: "Escape" }); up(1, 700, 110); expect(node(1)).toHaveAttribute("aria-pressed", "true"); expect(screen.queryByLabelText("入场节点框选预览")).toBeNull();
  down(2, 700, 110); move(2, 150, 20); up(2, 150, 20); expect(screen.getByText("批量编辑入场权重点 · 3点", { exact: true })).toBeInTheDocument(); expect(node(4)).toHaveAttribute("aria-pressed", "true");
  down(3, 850, 80, true); move(3, 1100, 150); fireEvent.pointerCancel(plot, { pointerId: 3 }); expect(node(5)).toHaveAttribute("aria-pressed", "false");
  down(4, 850, 80, true); move(4, 1100, 150); up(4, 1100, 150); expect(screen.getByText("批量编辑入场权重点 · 4点", { exact: true })).toBeInTheDocument(); expect(node(5)).toHaveAttribute("aria-pressed", "true");
  down(5, 100, 20); up(5, 101, 21); expect(node(5)).toHaveAttribute("aria-pressed", "true"); expect(write).not.toHaveBeenCalled();
  fireEvent.doubleClick(plot, { clientX: 500, clientY: 50 }); expect(screen.getByLabelText("入场选择权重点").children).toHaveLength(6); expect(write).not.toHaveBeenCalled();
}, 15000);
it("aligns and redistributes selected nodes through difference previews, adoption and exact history restoration", () => {
  const { write } = setup(); fireEvent.click(screen.getByText("批量编辑入场权重点 · 1点", { exact: true })); press("只选入场中间点"); change("入场节点批量操作", "align"); change("入场节点权重对齐参照", "average"); expect(screen.getByLabelText("入场节点批量差异")).toHaveTextContent("20%／127%"); expect(screen.getByLabelText("入场节点批量曲线预览").querySelectorAll("svg")).toHaveLength(2); expect(write).not.toHaveBeenCalled(); press("将入场节点批量调整填入曲线");
  change("入场节点批量操作", "distribute"); change("入场节点分布范围", "custom"); change("入场节点分布起点 %", "10"); change("入场节点分布终点 %", "70"); expect(screen.getByLabelText("入场节点批量差异")).toHaveTextContent("70%／127%"); press("将入场节点批量调整填入曲线"); expect(node(2)).toHaveAttribute("title", "10%位置 · 127%用时"); expect(node(4)).toHaveAttribute("title", "70%位置 · 127%用时"); expect(write).not.toHaveBeenCalled(); press("采用入场速度段修改");
  expect(write.mock.lastCall![0]).toEqual({ ...initial, segments: [{ ...initial.segments![0], profile: [profile[0], { at: 100, weight: 127 }, { at: 400, weight: 127 }, { at: 700, weight: 127 }, profile[4]] }] }); press("还原曲线"); expect(node(2)).toHaveAttribute("title", "20%位置 · 100%用时"); expect(node(4)).toHaveAttribute("aria-pressed", "true"); press("恢复曲线"); expect(node(2)).toHaveAttribute("title", "10%位置 · 127%用时"); expect(node(4)).toHaveAttribute("aria-pressed", "true"); expect(screen.getByLabelText("入场段内过渡方式")).toHaveValue("ease-in");
}, 15000);
it("previews a relative weight ramp and refuses endpoint movement, collisions and excess position precision", () => {
  const { write } = setup(); fireEvent.click(screen.getByText("批量编辑入场权重点 · 1点", { exact: true })); press("只选入场中间点"); change("入场节点批量操作", "ramp"); expect(screen.getByLabelText("入场节点批量差异")).toHaveTextContent("40%／127%"); press("将入场节点批量调整填入曲线"); expect(node(3)).toHaveAttribute("title", "40%位置 · 127%用时");
  change("入场节点批量操作", "distribute"); change("入场节点分布范围", "custom"); change("入场节点分布起点 %", "0"); expect(screen.getByRole("alert")).toHaveTextContent("未选节点"); expect(screen.getByRole("button", { name: "将入场节点批量调整填入曲线" })).toBeDisabled(); change("入场节点分布起点 %", "10.01"); expect(screen.getByRole("alert")).toHaveTextContent("精度"); change("入场节点分布起点 %", "10"); press("选择全部入场权重点"); expect(screen.getByRole("alert")).toHaveTextContent("首尾节点位置固定"); expect(write).not.toHaveBeenCalled();
}, 15000);
