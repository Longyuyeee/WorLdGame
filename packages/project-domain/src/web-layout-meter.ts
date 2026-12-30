import type { JsonObject } from "./types";
import type { WebLayoutVariableValues } from "./web-layout-component-conditions";

interface WebLayoutMeterSegments extends JsonObject {
  readonly count: number;
  readonly gap: number;
}

interface WebLayoutMeterLowFill extends JsonObject {
  readonly atOrBelow: number;
  readonly color: string;
}

export const WEB_LAYOUT_METER_ARTWORK_LABELS = {
  trackAssetId: "轨道贴图",
  fillAssetId: "常态填充贴图",
  lowAssetId: "低值填充贴图",
} as const;

export interface WebLayoutMeterArtwork extends JsonObject {
  readonly trackAssetId: string;
  readonly fillAssetId: string;
  readonly lowAssetId: string;
  readonly fit: "stretch" | "cover" | "contain";
}

export const defaultWebLayoutMeterArtwork: WebLayoutMeterArtwork = {
  trackAssetId: "", fillAssetId: "", lowAssetId: "", fit: "stretch",
};

export interface WebLayoutMeter extends JsonObject {
  readonly variableId: string;
  readonly min: number; readonly max: number;
  readonly direction: "right" | "left" | "up" | "down";
  readonly fill: string; readonly track: string; readonly borderColor: string;
  readonly borderWidth: number; readonly radius: number;
  readonly label: "none" | "value" | "fraction" | "percent";
  readonly digits: number; readonly prefix: string; readonly suffix: string;
  readonly transitionMs: number;
  readonly segments?: WebLayoutMeterSegments;
  readonly lowFill?: WebLayoutMeterLowFill;
  readonly showDuringChoices?: boolean;
  readonly artwork?: WebLayoutMeterArtwork;
}
export const WEB_LAYOUT_METER_PRESETS = { affection: "♥ 好感度", clues: "◆ 线索数量", completion: "◉ 完成比例", energy: "ϟ 能量槽", attempts: "剩余机会" } as const;
export function defaultWebLayoutMeter(variableId = "", preset: keyof typeof WEB_LAYOUT_METER_PRESETS = "affection"): WebLayoutMeter {
  const base: WebLayoutMeter = { variableId, min: 0, max: 100, direction: "right", fill: "#ed80b5", track: "#332c48", borderColor: "#997193", borderWidth: 1, radius: 16, label: "fraction", digits: 0, prefix: "好感度 ", suffix: "", transitionMs: 300 };
  return preset === "clues" ? { ...base, max: 5, fill: "#e6b95b", track: "#393021", borderColor: "#a48b59", prefix: "线索 ", suffix: " 条" }
    : preset === "completion" ? { ...base, max: 1, label: "percent", fill: "#9d8cfa", track: "#2b2943", borderColor: "#7c70b2", prefix: "完成度 " }
    : preset === "energy" ? { ...base, direction: "up", fill: "#5ed6bc", track: "#203a3a", borderColor: "#5c9d98", label: "value", prefix: "能量 " }
    : preset === "attempts" ? { ...base, max: 3, fill: "#7dc1af", track: "#405154", borderColor: "#728581", radius: 4,
      prefix: "剩余机会 ", segments: { count: 3, gap: 6 }, lowFill: { atOrBelow: 1, color: "#e78c83" }, showDuringChoices: true } : base;
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
const integer = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const range = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e9;
const color = (v: unknown) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/u.test(v);
const assetId = (v: unknown) => typeof v === "string" && (v === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(v));

export function isWebLayoutMeter(value: unknown): value is WebLayoutMeter {
  if (!object(value)) return false;
  const row = value, fields = ["variableId", "min", "max", "direction", "fill", "track", "borderColor", "borderWidth", "radius", "label", "digits", "prefix", "suffix", "transitionMs"];
  const { segments, lowFill } = row;
  if (Object.hasOwn(row, "segments")) {
    if (!object(segments) || Object.keys(segments).length !== 2 || !integer(segments.count, 2, 24) || !integer(segments.gap, 0, 12)) return false;
    fields.push("segments");
  }
  if (Object.hasOwn(row, "lowFill")) {
    if (!object(lowFill) || Object.keys(lowFill).length !== 2 || !range(lowFill.atOrBelow) || !color(lowFill.color)) return false;
    fields.push("lowFill");
  }
  if (Object.hasOwn(row, "showDuringChoices")) {
    if (typeof row.showDuringChoices !== "boolean") return false;
    fields.push("showDuringChoices");
  }
  if (Object.hasOwn(row, "artwork")) {
    const artwork = row.artwork;
    if (!object(artwork) || Object.keys(artwork).length !== 4 ||
      !Object.keys(WEB_LAYOUT_METER_ARTWORK_LABELS).every(key => assetId(artwork[key])) ||
      !["stretch", "cover", "contain"].includes(String(artwork.fit))) return false;
    fields.push("artwork");
  }
  return Object.keys(row).sort().join(",") === fields.sort().join(",") && typeof row.variableId === "string" && (row.variableId === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(row.variableId)) &&
    range(row.min) && range(row.max) && row.max > row.min && ["right", "left", "up", "down"].includes(String(row.direction)) &&
    [row.fill, row.track, row.borderColor].every(color) && integer(row.borderWidth, 0, 8) && integer(row.radius, 0, 60) &&
    ["none", "value", "fraction", "percent"].includes(String(row.label)) && integer(row.digits, 0, 3) && integer(row.transitionMs, 0, 3000) &&
    typeof row.prefix === "string" && row.prefix.length <= 80 && typeof row.suffix === "string" && row.suffix.length <= 80;
}
export function resolveWebLayoutMeter(meter: WebLayoutMeter, fallback: string, values: WebLayoutVariableValues) {
  const value = Object.hasOwn(values, meter.variableId) ? values[meter.variableId] : undefined;
  const valid = typeof value === "number" && Number.isFinite(value), actual = valid ? value : meter.min;
  const clamped = Math.max(meter.min, Math.min(meter.max, actual)), ratio = (clamped - meter.min) / (meter.max - meter.min);
  const format = (n: number, percent = false) => new Intl.NumberFormat("en-US", { style: percent ? "percent" : "decimal", minimumFractionDigits: meter.digits, maximumFractionDigits: meter.digits, useGrouping: false }).format(n);
  const text = !valid ? fallback : `${meter.prefix}${meter.label === "percent" ? format(ratio, true) : meter.label === "fraction" ? `${format(actual)} / ${format(meter.max)}` : format(actual)}${meter.suffix}`;
  const low = valid && meter.lowFill !== undefined && actual <= meter.lowFill.atOrBelow;
  return { valid, value: actual, clamped, ratio, text, low, fill: low ? meter.lowFill!.color : meter.fill };
}
