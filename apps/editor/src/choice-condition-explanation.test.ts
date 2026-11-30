import { expect, it } from "vitest";
import type { StoryVariable } from "@world-studio/story-core";
import { explainChoiceCondition } from "./choice-condition-explanation";

const variables: readonly StoryVariable[] = [
  { id: "clue", name: "核对灯号", type: "boolean", defaultValue: false, scope: "story" },
  { id: "count", name: "复核次数", type: "number", defaultValue: 0, scope: "story" },
];

it("separates two failed AND conditions and shows the values used", () => {
  const result = explainChoiceCondition("clue && count >= 1", variables, [{ clue: false, count: 0 }, { clue: true, count: 0 }]);
  expect(result.summary).toBe("全部满足");
  expect(result.rows).toMatchObject([
    { label: "核对灯号 等于 是", states: ["unmet", "met"] },
    { label: "复核次数 至少 1", states: ["skipped", "unmet"], values: [[{ name: "复核次数", value: "0" }], [{ name: "复核次数", value: "0" }]] },
  ]);
});

it("explains nested OR, negation and an error only for cases that reach the operand", () => {
  const result = explainChoiceCondition("!(clue || 1 / count >= 1) && count >= 1", variables, [
    { clue: true, count: 0 }, { clue: false, count: 0 },
  ]);
  expect(result.rows.map(row => [row.depth, row.states])).toEqual([
    [0, ["unmet", "error"]], [1, ["met", "error"]], [2, ["met", "unmet"]],
    [2, ["skipped", "error"]], [0, ["skipped", "skipped"]],
  ]);
});

it("keeps an incomplete trial pending independently and reports invalid expressions", () => {
  const result = explainChoiceCondition("clue || count >= 1", variables, [null, { clue: false, count: 1 }]);
  expect(result.rows.map(row => row.states)).toEqual([["waiting", "unmet"], ["waiting", "met"]]);
  expect(explainChoiceCondition("unknown && clue", variables, [null, null]).problem).toContain("未登记");
});
