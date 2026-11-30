import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { WebReadingEffectPreset, WebReadingSequence } from "@world-studio/project-domain";
import { ReadingSequenceSegmentEditor } from "./ReadingSequenceSegmentEditor";
import { ReadingCurveLibraryContext } from "./reading-curve-library-context";
const profile = [{ at: 0, weight: 84 }, { at: 100, weight: 139 }, { at: 425, weight: 145 }, { at: 500, weight: 180 }, { at: 750, weight: 150 }, { at: 1000, weight: 84 }];
const initial: WebReadingSequence = { curve: "linear", batchSize: 1, batchPause: 0, segments: [{ from: 1, to: 6, speed: 85, profile, profileInterpolation: "ease-in" }] };
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name })), change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
function setup() {
  const write = vi.fn(); let previous = initial;
  function Host() { const [value, setValue] = useState(initial), [library, setLibrary] = useState<readonly WebReadingEffectPreset[]>([]);
    return <ReadingCurveLibraryContext.Provider value={{ library, onChange: setLibrary }}><output data-testid="library">{JSON.stringify(library)}</output><button onClick={() => setValue(initial)}>撤销采用</button><button onClick={() => setValue(previous)}>重做采用</button><ReadingSequenceSegmentEditor value={value} stagger={50} order="forward" phase="入场" prefix="" reference={[{ text: "始" }, { text: "庭院", annotation: "ていえん" }, { text: "👨‍👩‍👧‍👦" }, { text: "A" }, { text: "B" }, { text: " " }]} onChange={next => { previous = next; write(next); setValue(next); }} /></ReadingCurveLibraryContext.Provider>;
  }
  render(<Host />); fireEvent.click(screen.getByText("入场局部速度段 · 1段", { exact: true })); change("入场选择速度段", "1"); fireEvent.click(screen.getByText("入场段内节奏与字词权重 · 6点", { exact: true })); change("入场选择权重点", "2"); fireEvent.click(screen.getByRole("button", { name: "选择入场权重点：第5点" }), { ctrlKey: true }); fireEvent.click(screen.getByText("入场局部曲线片段 · 0份", { exact: true })); fireEvent.click(screen.getByText("复制与保存所选曲线", { exact: true })); press("复制入场所选曲线片段"); return { write };
}
it("keeps named snapshots independent through capture, rename, update and deletion", () => {
  const { write } = setup(); expect(screen.getByLabelText("入场来源曲线片段")).toHaveTextContent("23.1%位置：180%用时"); change("入场曲线片段名称", "局部强调"); press("另存入场复制曲线片段");
  const stored = JSON.parse(screen.getByTestId("library").textContent!)[0]; expect(stored).toMatchObject({ kind: "curve", name: "局部强调", value: { version: 1, profile: [{ at: 0, weight: 145 }, { at: 231, weight: 180 }, { at: 1000, weight: 150 }], profileInterpolation: "ease-in" } });
  fireEvent.click(screen.getByText("管理所选曲线片段", { exact: true })); change("入场曲线片段新名称", "可复用强调"); press("重命名入场曲线片段"); expect(screen.getByTestId("library")).toHaveTextContent("可复用强调");
  fireEvent.click(screen.getByLabelText("入场截取区间包含中间节点")); press("复制入场所选曲线片段"); change("入场曲线片段来源", stored.id); press("用入场本次复制更新片段"); expect(JSON.parse(screen.getByTestId("library").textContent!)[0].value.profile).toHaveLength(2); expect(stored.value.profile).toHaveLength(3); expect(write).not.toHaveBeenCalled(); press("移除入场曲线片段"); expect(screen.getByTestId("library")).toHaveTextContent("[]"); expect(screen.getByLabelText("入场来源曲线片段")).toHaveTextContent("本次复制");
}, 20000);
it("previews conflicts, protected weights and real word timings before explicit adoption and history restoration", () => {
  const { write } = setup(); change("入场片段目标范围", "custom"); change("入场片段取用方式", "insert"); expect(screen.getByRole("alert")).toHaveTextContent("最多8"); expect(screen.getByRole("button", { name: "将入场曲线片段填入本段" })).toBeDisabled(); change("入场片段取用方式", "replace");
  expect(screen.getByLabelText("入场曲线片段取用预览").querySelectorAll("svg")).toHaveLength(2); expect(screen.getByRole("table", { name: "入场曲线片段字词差异" })).toHaveTextContent("草稿→取用后 ms"); change("入场片段混合强度 %", "0"); expect(screen.getByRole("button", { name: "将入场曲线片段填入本段" })).toBeDisabled(); change("入场片段混合强度 %", "100"); press("将入场曲线片段填入本段"); expect(write).not.toHaveBeenCalled(); expect(screen.getByRole("button", { name: "将入场曲线片段填入本段" })).toBeDisabled(); press("采用入场速度段修改");
  expect(write.mock.lastCall![0]).toEqual({ ...initial, segments: [{ ...initial.segments![0], profile: [{ at: 0, weight: 84 }, { at: 100, weight: 139 }, { at: 200, weight: 140 }, { at: 339, weight: 180 }, { at: 800, weight: 147 }, { at: 1000, weight: 84 }] }] }); press("撤销采用"); expect(screen.getByRole("button", { name: "选择入场权重点：第3点" })).toHaveAttribute("title", "42.5%位置 · 145%用时"); press("重做采用"); expect(screen.getByRole("button", { name: "选择入场权重点：第3点" })).toHaveAttribute("title", "20%位置 · 140%用时");
}, 20000);
it("uses complete annotated words and rejects targets without two different interval positions", () => {
  const { write } = setup(); change("入场片段目标范围", "words"); expect(screen.getByRole("button", { name: "选择入场曲线片段目标字：第1单元「始」" })).toBeDisabled(); expect(screen.getByRole("button", { name: "选择入场曲线片段目标字：第2单元「庭院」" }).querySelector("rt")).toHaveTextContent("ていえん"); press("选择入场曲线片段目标字：第2单元「庭院」"); expect(screen.getByRole("button", { name: "将入场曲线片段填入本段" })).toBeDisabled(); press("选择入场曲线片段目标字：第3单元「👨‍👩‍👧‍👦」"); expect(screen.getByText(/目标0%～25%/u)).toBeInTheDocument(); change("入场片段过渡取用", "source"); fireEvent.click(screen.getByLabelText("入场片段水平反向")); press("将入场曲线片段填入本段"); expect(screen.getByLabelText("入场段内过渡方式")).toHaveValue("ease-out"); expect(write).not.toHaveBeenCalled();
}, 20000);
