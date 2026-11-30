import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { readingCompositionReference, readingCompositionStructure } from "./reading-composition-structure";
import { transferReadingComposition } from "./reading-composition-transfer";
import { copyReadingCompositionTime as copy, fitReadingCompositionCompletion as fit, measureReadingCompositionGroup as measure, type ReadingCompositionMeasureContext } from "./reading-composition-time-planning";

const common = { offsets: 100, entrance: 100, hold: 100, exit: 100 };
const reference = "｜庭院《ていえん》👨‍👩‍👧‍👦A ", glyphs = readingCompositionReference(reference), plain = glyphs.map(unit => unit.text).join("");
const reveal: WebReadingReveal = { effect: "custom", interval: 100, duration: 500, group: "word", order: "center", groupInterval: 900, phrases: [{ id: "revealphrase_composition", enabled: true, match: "first", parts: [{ text: plain, value: { at: 300, duration: 400, fontScale: 125 } }] }] };
const source = { duration: 800, stagger: 40, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 1000, duration: 600, stagger: 50, order: "edges" as const } };
const context: ReadingCompositionMeasureContext = { reveal, base: reveal.phrases![0]!.parts[0]!, glyphs, source, fields: ["duration", "stagger", "exit"], keepUnset: true, relative: true, at: 300, anchor: 300, offset: 0 };

it("measures full display units, stagger and symmetric exit ranks exactly like an actual transfer", () => {
  const timing = { offsets: 75, entrance: 75, hold: 125, exit: 50 }, time = measure(context, timing);
  const changed = transferReadingComposition(reveal, reference, { version: 1, groups: [{ offset: 0, style: source }] }, [0], { mode: "replace", targets: ["revealphrase_composition:0"], mapping: "repeat", fields: context.fields, relative: true, keepUnset: true, timeScale: timing });
  const row = readingCompositionStructure(changed.value, changed.text)[0]!;
  expect(glyphs).toHaveLength(4); expect(time).toEqual({ at: 300, entrance: 690, hold: 1250, exit: 325, duration: 2265, end: 2565, glyphs: 4, hasExit: true });
  expect(time.at).toBe(row.at); expect(time.entrance).toBe(row.arrivedAt - row.at); expect(time.end).toBe(row.endAt); expect(row.part.value!.fontScale).toBe(125);
  expect(measure({ ...context, relative: false, offset: 1000 }, timing).at).toBe(300);
  expect(measure({ ...context, offset: 1000 }, timing).at).toBe(1050);
});

it("fits only the chosen phase, shows integer rounding and refuses unreachable, absent and flat stages", () => {
  const read = (timing: typeof common) => measure(context, timing);
  expect(fit(read, common, "entrance", "entrance", 690)).toMatchObject({ percent: 75, value: 690, difference: 0 });
  const current = { ...common, entrance: 75 }, fitted = fit(read, current, "duration", "hold", 1840);
  expect(fitted).toMatchObject({ percent: 50, value: 1840, time: { entrance: 690, hold: 500, exit: 650 } });
  expect(fit(read, current, "end", "hold", 2140).percent).toBe(50);
  expect(fit(read, common, "entrance", "entrance", 691)).toMatchObject({ value: 690, difference: -1 });
  expect(() => fit(read, common, "entrance", "entrance", 100)).toThrow("超出范围");
  expect(() => fit(timing => measure({ ...context, fields: ["fontScale"] }, timing), common, "entrance", "entrance", 100)).toThrow("不会改变");
  expect(() => fit(timing => measure({ ...context, fields: ["duration"] }, timing), common, "exit", "exit", 500)).toThrow("未启用退出");
  expect(() => fit(read, common, "duration", "hold", NaN)).toThrow("整数");
  expect(() => measure({ ...context, anchor: 24001 }, common)).toThrow("24000");
});

it("copies selected effective or explicit methods, preserves unrelated overrides and rejects kept or stale targets", () => {
  const shared = { ...common, entrance: 75 }, values = [{ hold: 50 }, { entrance: 125, exit: 150 }, null, null], kept = [false, false, false, true];
  const effective = copy(shared, values, kept, 0, [1, 2], ["entrance"], "effective", true);
  expect(effective.values).toEqual([{ hold: 50 }, { entrance: 75, exit: 150 }, { entrance: 75 }, null]); expect(effective.changes).toHaveLength(2);
  expect(copy(shared, values, kept, 0, [1], ["entrance"], "overrides", true).changes).toEqual([]);
  expect(copy(shared, values, kept, 0, [1], ["entrance", "hold"], "overrides", false).values).toEqual([{ hold: 50 }, { exit: 150, hold: 50 }, null, null]);
  expect(effective.values[0]).not.toBe(values[0]); expect(values[1]).toEqual({ entrance: 125, exit: 150 });
  for (const targets of [[3], [0], [2, 2], [4], []]) expect(() => copy(shared, values, kept, 0, targets, ["exit"], "effective", true)).toThrow("有效的参与组");
  expect(() => copy(shared, values.slice(1), kept, 0, [1], ["hold"], "overrides", true)).toThrow();
});
