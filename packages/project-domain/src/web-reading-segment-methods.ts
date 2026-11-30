import type { JsonObject } from "./types";
import { isWebReadingSequenceSegments, type WebReadingSequenceSegment } from "./web-player-reading-objects";

export interface WebReadingSegmentTimeTarget extends JsonObject { readonly kind: "ratio" | "milliseconds"; readonly value: number; }
export interface WebReadingSegmentAdaptation extends JsonObject {
  readonly range: "original" | "whole" | "custom";
  readonly content: "both" | "ranges" | "speeds" | "profiles" | "base";
  readonly sourceFrom?: number;
  readonly sourceTo?: number;
  readonly targetFrom?: number;
  readonly targetTo?: number;
  readonly time?: WebReadingSegmentTimeTarget;
}
export interface WebReadingSegmentAdaptations extends JsonObject {
  readonly entrance?: WebReadingSegmentAdaptation;
  readonly exit?: WebReadingSegmentAdaptation;
}
export interface WebReadingSegmentMethod extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly version: 1;
  readonly mode: "merge" | "replace";
  readonly entrance?: readonly WebReadingSequenceSegment[];
  readonly exit?: readonly WebReadingSequenceSegment[];
  readonly adaptation?: WebReadingSegmentAdaptations;
}
function validAdaptation(value: unknown, method: Record<string, unknown>) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length) return false;
  const integer = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  return Object.entries(value).every(([phase, item]) => {
    if (!["entrance", "exit"].includes(phase) || !Array.isArray(method[phase]) || !item || typeof item !== "object" || Array.isArray(item)) return false;
    const row = item as Record<string, unknown>;
    if (!["range", "content"].every(key => Object.hasOwn(row, key)) || Object.keys(row).some(key => !["range", "content", "sourceFrom", "sourceTo", "targetFrom", "targetTo", "time"].includes(key)) || !["original", "whole", "custom"].includes(row.range as string) || !["both", "ranges", "speeds", "profiles", "base"].includes(row.content as string)) return false;
    if (Object.hasOwn(row, "time")) {
      const time = row.time as Record<string, unknown>;
      if (!["both", "speeds", "base"].includes(row.content as string) || !time || typeof time !== "object" || Array.isArray(time) || Object.keys(time).length !== 2 || !["kind", "value"].every(key => Object.hasOwn(time, key)) || !["ratio", "milliseconds"].includes(time.kind as string) || !integer(time.value, time.kind === "ratio" ? 50 : 0, time.kind === "ratio" ? 200 : 60000)) return false;
    }
    if (["profiles", "base"].includes(row.content as string) && row.range !== "original") return false;
    if (row.range === "original") return Object.keys(row).length === (Object.hasOwn(row, "time") ? 3 : 2);
    const sourceFrom = row.sourceFrom, sourceTo = row.sourceTo;
    if (!integer(sourceFrom, 1, 239) || !integer(sourceTo, 2, 240) || sourceTo <= sourceFrom || (method[phase] as WebReadingSequenceSegment[]).some(segment => segment.from < sourceFrom || segment.to > sourceTo)) return false;
    if (row.range === "whole") return !Object.hasOwn(row, "targetFrom") && !Object.hasOwn(row, "targetTo");
    return integer(row.targetFrom, 1, 239) && integer(row.targetTo, 2, 240) && row.targetTo > row.targetFrom;
  });
}
export function isWebReadingSegmentMethods(value: unknown): value is readonly WebReadingSegmentMethod[] {
  return Array.isArray(value) && value.length <= 12 && new Set(value.map(row => row?.id)).size === value.length && [...value].every(row => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return false;
    return ["id", "name", "version", "mode"].every(key => Object.hasOwn(row, key)) && Object.keys(row).every(key => ["id", "name", "version", "mode", "entrance", "exit", "adaptation"].includes(key))
      && typeof row.id === "string" && /^readingspeed_[a-zA-Z0-9_-]{1,80}$/u.test(row.id) && typeof row.name === "string" && row.name.trim().length > 0 && row.name.length <= 48 && row.version === 1 && ["merge", "replace"].includes(row.mode)
      && ["entrance", "exit"].some(key => Object.hasOwn(row, key)) && ["entrance", "exit"].every(key => !Object.hasOwn(row, key) || isWebReadingSequenceSegments(row[key]) && row[key].length > 0)
      && (!Object.hasOwn(row, "adaptation") || validAdaptation(row.adaptation, row));
  });
}
