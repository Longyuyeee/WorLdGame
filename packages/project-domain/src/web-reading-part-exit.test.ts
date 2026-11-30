import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT as exit, applyWebReadingPartFields, webReadingPartChangedFields, webReadingPartFieldValue, isWebReadingRevealPartStyle, isWebReadingEffectPresets, defaultWebPlayerSkin, isWebPlayerSkin } from "./index";

it("accepts five optional exit orders, keeps old snapshots valid and rejects invalid order data", () => {
  for (const order of ["forward", "reverse", "center", "edges", "together"]) expect(isWebReadingRevealPartStyle({ exit: { ...exit, order } })).toBe(true);
  for (const order of ["random", "", null, 0, undefined]) expect(isWebReadingRevealPartStyle({ exit: { ...exit, order } })).toBe(false);
  expect(isWebReadingRevealPartStyle({ exit })).toBe(true); expect(webReadingPartFieldValue({ exit }, "exitOrder")).toBe("forward");
  expect(webReadingPartChangedFields({ exit }, { exit: { ...exit, order: "forward" } })).toEqual([]);
  expect(webReadingPartChangedFields({ exit }, { exit: { ...exit, order: "reverse" } })).toEqual(["exitOrder"]);
});
it("borrows exit order alone, including the effective forward order in old fragments, without copying their pose or timing", () => {
  const target = { text: "目标", value: { duration: 800, exit: { ...exit, hold: 700, x: -24, order: "center" as const } } }, source = { exit: { ...exit, duration: 900, order: "reverse" as const } };
  const reversed = applyWebReadingPartFields(target, source, ["exitOrder"]); expect(reversed.value).toEqual({ ...target.value, exit: { ...target.value.exit, order: "reverse" } });
  expect(applyWebReadingPartFields(target, { exit }, ["exitOrder"]).value!.exit).toEqual({ ...target.value.exit, order: "forward" }); expect(source.exit.duration).toBe(900);
});

it("validates complete local exit settings and rejects unknown or out-of-range values", () => {
  expect(isWebReadingRevealPartStyle({ exit })).toBe(true);
  for (const patch of [{ hold: 8001 }, { hold: -1 }, { duration: 99 }, { stagger: 241 }, { scale: 201 }, { x: NaN }, { easing: "bogus" }, { effect: "none" }, { extra: 1 }]) expect(isWebReadingRevealPartStyle({ exit: { ...exit, ...patch } })).toBe(false);
  expect(isWebReadingRevealPartStyle({ exit: { effect: "fade" } })).toBe(false); expect(isWebReadingRevealPartStyle({ exit: null })).toBe(false);
  expect(isWebReadingRevealPartStyle({ exit: { ...exit, hold: 0, duration: 1600, stagger: 240, x: -80, blur: 16 } })).toBe(true);
});
it("takes individual exit parameters without replacing another group's timing, pose, entrance or ink", () => {
  const target = { text: "目标原文", value: { duration: 800, at: 1200, color: "#abcdef", exit: { ...exit, effect: "custom" as const, hold: 600, y: 20, blur: 3 } } }, source = { exit: { ...exit, hold: 2000, duration: 900, blur: 8 } };
  const result = applyWebReadingPartFields(target, source, ["exitHold", "exitDuration"]);
  expect(result).toEqual({ ...target, value: { ...target.value, exit: { ...target.value.exit, hold: 2000, duration: 900 } } });
  expect(result.value!.exit).not.toBe(source.exit); expect(target.value.exit.hold).toBe(600);
  expect(webReadingPartChangedFields(target.value, result.value)).toEqual(["exitHold", "exitDuration"]);
});
it("requires an explicit whole mode to enable or cancel exit and distinguishes mode changes from parameter edits", () => {
  expect(() => applyWebReadingPartFields({ text: "保持" }, { exit }, ["exitHold"])).toThrow("未启用");
  const target = { text: "退场", value: { exit, duration: 800 } };
  expect(() => applyWebReadingPartFields(target, {}, ["exitHold"])).toThrow("完整停留与退出"); expect(applyWebReadingPartFields(target, {}, ["exitHold"], true)).toEqual(target);
  expect(applyWebReadingPartFields(target, {}, ["exit", "exitHold"]).value).toEqual({ duration: 800 });
  expect(applyWebReadingPartFields({ text: "保持" }, { exit }, ["exit", "exitHold"]).value).toEqual({ exit });
  expect(webReadingPartChangedFields({}, { exit })).toEqual(["exit"]); expect(webReadingPartChangedFields({ exit }, {})).toEqual(["exit"]);
});
it("retains exit settings in text, part and composition library snapshots and JSON skins", () => {
  const part = { text: "月光", value: { exit } }, reveal = { effect: "custom", interval: 100, duration: 500, phrases: [{ id: "revealphrase_moon", enabled: true, match: "all", parts: [part] }] };
  const library = [{ id: "readingfx_exit", name: "飘散", kind: "part", value: part.value }, { id: "readingfx_combo", name: "双组", kind: "composition", value: { version: 1, groups: [{ offset: 0, style: part.value }] } }, { id: "readingfx_text", name: "正文", kind: "text", value: { reveal } }];
  expect(isWebReadingEffectPresets(library)).toBe(true); expect(isWebPlayerSkin(JSON.parse(JSON.stringify({ ...defaultWebPlayerSkin(), readingEffectPresets: library, readingObjects: { text: { reveal } } })))).toBe(true);
});
