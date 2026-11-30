import type { JsonObject } from "./types";
import type { WebLayoutVariableValues } from "./web-layout-component-conditions";

export interface WebLayoutMeter extends JsonObject {
  readonly variableId: string;
  readonly min: number; readonly max: number;
  readonly direction: "right" | "left" | "up" | "down";
  readonly fill: string; readonly track: string; readonly borderColor: string;
  readonly borderWidth: number; readonly radius: number;
  readonly label: "none" | "value" | "fraction" | "percent";
  readonly digits: number; readonly prefix: string; readonly suffix: string;
  readonly transitionMs: number;
}
export const WEB_LAYOUT_METER_PRESETS = { affection: "♥ 好感度", clues: "◆ 线索数量", completion: "◉ 完成比例", energy: "ϟ 能量槽" } as const;
export function defaultWebLayoutMeter(variableId = "", preset: keyof typeof WEB_LAYOUT_METER_PRESETS = "affection"): WebLayoutMeter {
  const base: WebLayoutMeter = { variableId, min: 0, max: 100, direction: "right", fill: "#ed80b5", track: "#332c48", borderColor: "#997193", borderWidth: 1, radius: 16, label: "fraction", digits: 0, prefix: "好感度 ", suffix: "", transitionMs: 300 };
  return preset === "clues" ? { ...base, max: 5, fill: "#e6b95b", track: "#393021", borderColor: "#a48b59", prefix: "线索 ", suffix: " 条" }
    : preset === "completion" ? { ...base, max: 1, label: "percent", fill: "#9d8cfa", track: "#2b2943", borderColor: "#7c70b2", prefix: "完成度 " }
    : preset === "energy" ? { ...base, direction: "up", fill: "#5ed6bc", track: "#203a3a", borderColor: "#5c9d98", label: "value", prefix: "能量 " } : base;
}
export function isWebLayoutMeter(value: unknown): value is WebLayoutMeter {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>, fields = ["variableId", "min", "max", "direction", "fill", "track", "borderColor", "borderWidth", "radius", "label", "digits", "prefix", "suffix", "transitionMs"];
  const integer = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
  const range = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e9;
  return Object.keys(row).sort().join(",") === fields.sort().join(",") && typeof row.variableId === "string" && (row.variableId === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(row.variableId)) &&
    range(row.min) && range(row.max) && row.max > row.min && ["right", "left", "up", "down"].includes(String(row.direction)) &&
    [row.fill, row.track, row.borderColor].every(v => typeof v === "string" && /^#[0-9a-fA-F]{6}$/u.test(v)) && integer(row.borderWidth, 0, 8) && integer(row.radius, 0, 60) &&
    ["none", "value", "fraction", "percent"].includes(String(row.label)) && integer(row.digits, 0, 3) && integer(row.transitionMs, 0, 3000) &&
    typeof row.prefix === "string" && row.prefix.length <= 80 && typeof row.suffix === "string" && row.suffix.length <= 80;
}
export function resolveWebLayoutMeter(meter: WebLayoutMeter, fallback: string, values: WebLayoutVariableValues) {
  const value = Object.hasOwn(values, meter.variableId) ? values[meter.variableId] : undefined;
  const valid = typeof value === "number" && Number.isFinite(value), actual = valid ? value : meter.min;
  const clamped = Math.max(meter.min, Math.min(meter.max, actual)), ratio = (clamped - meter.min) / (meter.max - meter.min);
  const format = (n: number, percent = false) => new Intl.NumberFormat("en-US", { style: percent ? "percent" : "decimal", minimumFractionDigits: meter.digits, maximumFractionDigits: meter.digits, useGrouping: false }).format(n);
  const text = !valid ? fallback : `${meter.prefix}${meter.label === "percent" ? format(ratio, true) : meter.label === "fraction" ? `${format(actual)} / ${format(meter.max)}` : format(actual)}${meter.suffix}`;
  return { valid, value: actual, clamped, ratio, text };
}
