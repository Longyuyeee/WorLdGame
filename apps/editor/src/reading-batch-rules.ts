import {
  ALL_WEB_READING_TIMING_FIELDS, mergeWebReadingTiming, type WebReadingMotionTiming, type WebReadingTimingField,
} from "@world-studio/project-domain";

export type ReadingBatchRuleFieldOperation = "keep" | "replace" | "clear";
export type ReadingBatchRuleFields = Readonly<Partial<Record<WebReadingTimingField, ReadingBatchRuleFieldOperation>>>;

export function validReadingBatchRuleFields(fields: ReadingBatchRuleFields): boolean {
  return Object.entries(fields).every(([field, operation]) =>
    ALL_WEB_READING_TIMING_FIELDS.includes(field as WebReadingTimingField) && ["keep", "replace", "clear"].includes(operation));
}

export function changedReadingBatchRuleFields(
  before: WebReadingMotionTiming | undefined, after: WebReadingMotionTiming | undefined,
): ReadingBatchRuleFields | undefined {
  if (!before || !after) return undefined;
  const changed = ALL_WEB_READING_TIMING_FIELDS.filter(field => before[field] !== after[field]);
  return changed.length ? Object.fromEntries(changed.map(field => [field, after[field] === undefined ? "clear" : "replace"])) : undefined;
}

export function replaceReadingBatchRuleFields(fields: readonly WebReadingTimingField[] = ALL_WEB_READING_TIMING_FIELDS): ReadingBatchRuleFields {
  return Object.fromEntries(fields.map(field => [field, "replace"]));
}

export function mergeReadingBatchRuleFields(
  current: WebReadingMotionTiming | undefined, source: WebReadingMotionTiming | null, fields: ReadingBatchRuleFields,
  available: readonly WebReadingTimingField[] = ALL_WEB_READING_TIMING_FIELDS,
): WebReadingMotionTiming | null | undefined {
  const replace = available.filter(field => fields[field] === "replace");
  const clear = ALL_WEB_READING_TIMING_FIELDS.filter(field => fields[field] === "clear");
  return replace.length || clear.length ? mergeWebReadingTiming(current, source, replace, clear) : current;
}
