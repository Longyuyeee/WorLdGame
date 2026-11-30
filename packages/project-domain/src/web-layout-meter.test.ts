import { expect, it } from "vitest";
import { defaultWebLayoutMeter, isWebLayoutMeter, resolveWebLayoutMeter, WEB_LAYOUT_METER_PRESETS } from "./web-layout-meter";
import { defaultWebLayoutTextBinding } from "./web-layout-text-binding";
import { defaultWebPageLayout, isWebLayoutComponent } from "./web-player-layout";

it("validates editable starters, requires meter content only for meters, and rejects malformed parameters", () => {
  const meter = defaultWebLayoutMeter("score");
  for (const id of Object.keys(WEB_LAYOUT_METER_PRESETS)) expect(isWebLayoutMeter(defaultWebLayoutMeter("", id as keyof typeof WEB_LAYOUT_METER_PRESETS))).toBe(true);
  for (const patch of [{ min: 100 }, { max: -1 }, { min: NaN }, { max: Infinity }, { max: 1e10 }, { variableId: "bad id" }, { fill: "red" }, { radius: 61 }, { digits: .5 }, { digits: 4 }, { transitionMs: 3001 }, { borderWidth: -1 }, { direction: "spin" }, { prefix: "x".repeat(81) }, { formula: "score/100" }]) expect(isWebLayoutMeter({ ...meter, ...patch })).toBe(false);
  const row = { id: "layout_1", kind: "meter", text: "未获得数值", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, layer: "foreground", meter };
  expect(isWebLayoutComponent(row, "title")).toBe(true); expect(isWebLayoutComponent({ ...row, meter: undefined }, "title")).toBe(false); expect(isWebLayoutComponent({ ...row, kind: "button" }, "title")).toBe(false); expect(isWebLayoutComponent({ ...row, textBinding: defaultWebLayoutTextBinding("score", "number") }, "title")).toBe(false);
});
it("normalizes arbitrary ranges, clamps fill and keeps actual numeric labels while handling zero and unavailable data", () => {
  const meter = { ...defaultWebLayoutMeter("score"), min: 20, max: 120, digits: 1, prefix: "信赖 ", suffix: " 点" };
  expect(resolveWebLayoutMeter(meter, "等待数值", { score: 70 })).toMatchObject({ ratio: .5, clamped: 70, text: "信赖 70.0 / 120.0 点", valid: true });
  expect(resolveWebLayoutMeter(meter, "等待数值", { score: 150 })).toMatchObject({ ratio: 1, clamped: 120, value: 150, text: "信赖 150.0 / 120.0 点" });
  expect(resolveWebLayoutMeter({ ...meter, label: "percent" }, "等待数值", { score: 70 }).text).toBe("信赖 50.0% 点");
  expect(resolveWebLayoutMeter({ ...meter, min: -100, max: 100, label: "value" }, "等待数值", { score: 0 })).toMatchObject({ ratio: .5, text: "信赖 0.0 点" });
  expect(resolveWebLayoutMeter(meter, "等待数值", { score: -5 })).toMatchObject({ ratio: 0, value: -5 });
  for (const values of [{}, { score: "70" }, { score: false }, { score: Infinity }]) expect(resolveWebLayoutMeter(meter, "等待数值", values)).toMatchObject({ valid: false, ratio: 0, text: "等待数值" });
});
