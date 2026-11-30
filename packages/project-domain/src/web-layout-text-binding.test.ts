import { expect, it } from "vitest";
import { defaultWebLayoutTextBinding, isWebLayoutTextBinding, resolveWebLayoutText } from "./web-layout-text-binding";
import { defaultWebPageLayout, isWebLayoutComponent } from "./web-player-layout";

it("formats numbers, percent, zero, negative and text/switch values while keeping literal fallbacks", () => {
  const number = { ...defaultWebLayoutTextBinding("score", "number"), type: "number" as const, format: "decimal" as const, digits: 2, grouping: true, prefix: "好感：", suffix: " 点" }, row = { text: "暂无好感", textBinding: number };
  expect(resolveWebLayoutText(row, { score: 1234.567 })).toBe("好感：1,234.57 点");
  expect(resolveWebLayoutText(row, { score: 0 })).toBe("好感：0.00 点");
  expect(resolveWebLayoutText(row, { score: -8 })).toBe("好感：-8.00 点");
  expect(resolveWebLayoutText({ ...row, textBinding: { ...number, format: "percent", digits: 1, suffix: "" } }, { score: .755 })).toBe("好感：75.5%");
  for (const values of [{}, { score: "5" }, { score: Infinity }, { score: NaN }]) expect(resolveWebLayoutText(row, values)).toBe("暂无好感");
  const text = { text: "未命名", textBinding: { ...defaultWebLayoutTextBinding("name", "string"), prefix: "你好，" } };
  expect(resolveWebLayoutText(text, { name: "" })).toBe("你好，"); expect(resolveWebLayoutText(text, { name: "<img onerror=evil>" })).toBe("你好，<img onerror=evil>");
  const flag = { text: "状态未知", textBinding: defaultWebLayoutTextBinding("flag", "boolean") };
  expect(resolveWebLayoutText(flag, { flag: false })).toBe("未获得"); expect(resolveWebLayoutText(flag, { flag: true })).toBe("已获得"); expect(resolveWebLayoutText(flag, {})).toBe("状态未知");
});
it("strictly validates typed options, bounds and component kinds", () => {
  const binding = defaultWebLayoutTextBinding("score", "number");
  expect(isWebLayoutTextBinding(binding)).toBe(true);
  for (const patch of [{ digits: -1 }, { digits: 4 }, { digits: .5 }, { digits: NaN }, { grouping: "yes" }, { format: "money" }, { variableId: "bad id" }, { prefix: "a".repeat(81) }, { suffix: null }, { type: "boolean" }, { expression: "score+1" }]) expect(isWebLayoutTextBinding({ ...binding, ...patch })).toBe(false);
  expect(isWebLayoutTextBinding({ ...defaultWebLayoutTextBinding("flag", "boolean"), trueText: "x".repeat(81) })).toBe(false);
  const row = { id: "layout_1", kind: "text", text: "回退", assetId: "", fit: "contain", action: "preferences", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, textBinding: binding };
  expect(isWebLayoutComponent(row, "title")).toBe(true); expect(isWebLayoutComponent({ ...row, layer: "foreground" }, "title")).toBe(true); expect(isWebLayoutComponent({ ...row, kind: "button", layer: "foreground" }, "title")).toBe(false); expect(isWebLayoutComponent({ ...row, layer: "unknown" }, "title")).toBe(false); expect(isWebLayoutComponent({ ...row, kind: "button" }, "title")).toBe(true); expect(isWebLayoutComponent({ ...row, kind: "image" }, "title")).toBe(false);
});
