import { expect, it } from "vitest";
import { applyWebReadingPartFields, webReadingPartChangedFields, webReadingPartFieldValue, WEB_READING_PART_LOOKS, isWebReadingRevealPartStyle, isWebReadingEffectPresets, defaultWebPlayerSkin, isWebPlayerSkin, type WebReadingRevealPartStyle } from "./index";
const shadow = { x: 3, y: -2, blur: 7, color: "#123456", opacity: 35 }, stroke = { width: .5, color: "#334455" };
it("validates local em spacing and each built-in look through skin and composition snapshots", () => {
  for (const letterSpacing of [-.1, -.01, 0, .12, .5]) expect(isWebReadingRevealPartStyle({ letterSpacing })).toBe(true);
  for (const letterSpacing of [-.11, .51, .001, NaN, Infinity, "0.1"]) expect(isWebReadingRevealPartStyle({ letterSpacing })).toBe(false);
  for (const look of WEB_READING_PART_LOOKS) expect(isWebReadingRevealPartStyle(look.value)).toBe(true);
  const library = [{ id: "readingfx_detail", name: "字距与装饰", kind: "part", value: { letterSpacing: -.05, shadow } }, { id: "readingfx_combo", name: "组合", kind: "composition", value: { version: 1, groups: [{ offset: 0, style: { letterSpacing: .12, stroke } }] } }];
  expect(isWebReadingEffectPresets(library)).toBe(true); expect(isWebPlayerSkin(JSON.parse(JSON.stringify({ ...defaultWebPlayerSkin(), readingEffectPresets: library })))).toBe(true);
});
it("borrows just nested shadow and stroke fields, preserves every other target setting and clones the result", () => {
  const target = { text: "保留原文", value: { at: 1200, shadow, stroke, letterSpacing: .02 } }, source = { shadow: { x: 0, y: 0, blur: 18, color: "#ffaa66", opacity: 80 }, stroke: { width: 2, color: "#778899" } };
  const result = applyWebReadingPartFields(target, source, ["shadowBlur", "shadowColor", "strokeWidth"]);
  expect(result).toEqual({ ...target, value: { ...target.value, shadow: { ...shadow, blur: 18, color: "#ffaa66" }, stroke: { ...stroke, width: 2 } } }); expect(result.value!.shadow).not.toBe(shadow); expect(result.value!.shadow).not.toBe(source.shadow); expect(webReadingPartFieldValue(result.value, "shadowOpacity")).toBe(35);
  expect(target.value.shadow).toEqual(shadow);
});
it("uses current inherited decoration as the target basis and protects explicit disabled effects", () => {
  const source = { shadow: { ...shadow, color: "#ffaa66" }, stroke: { ...stroke, width: 2 } };
  const result = applyWebReadingPartFields({ text: "继承正文", value: { color: "#ffffff" } }, source, ["shadowColor", "strokeWidth"], false, undefined, { shadow, stroke });
  expect(result.value).toEqual({ color: "#ffffff", shadow: { ...shadow, color: "#ffaa66" }, stroke: { ...stroke, width: 2 } });
  expect(() => applyWebReadingPartFields({ text: "关闭", value: { shadow: null } }, source, ["shadowColor"], false, undefined, { shadow })).toThrow("未启用"); expect(() => applyWebReadingPartFields({ text: "未启用" }, source, ["strokeWidth"])).toThrow("未启用");
  expect(applyWebReadingPartFields({ text: "明确取用", value: { shadow: null } }, source, ["shadow", "shadowColor"]).value!.shadow).toEqual(source.shadow);
});
it("keeps missing nested sources only on explicit overlay and restores or disables whole modes independently", () => {
  const target = { text: "文字", value: { shadow, stroke, letterSpacing: .12 } };
  expect(() => applyWebReadingPartFields(target, {}, ["shadowBlur"])).toThrow("完整项"); expect(() => applyWebReadingPartFields(target, { stroke: null }, ["strokeColor"])).toThrow("完整项"); expect(applyWebReadingPartFields(target, {}, ["shadowBlur"], true)).toEqual(target);
  expect(applyWebReadingPartFields(target, {}, ["shadow", "shadowBlur", "letterSpacing"]).value).toEqual({ stroke }); expect(applyWebReadingPartFields(target, { shadow: null }, ["shadow", "shadowBlur"]).value!.shadow).toBeNull();
});
it("diffs edits at subfield level and travels off/inherit transitions as explicit whole modes", () => {
  const value: WebReadingRevealPartStyle = { shadow, stroke, letterSpacing: .02, duration: 800 };
  expect(webReadingPartChangedFields(value, { ...value, shadow: { ...shadow, color: "#ffaa66" }, stroke: { ...stroke, width: 2 }, letterSpacing: .12 })).toEqual(["letterSpacing", "strokeWidth", "shadowColor"]);
  expect(webReadingPartChangedFields(value, { ...value, shadow: null })).toEqual(["shadow"]); expect(webReadingPartChangedFields({ shadow: null }, { shadow })).toEqual(["shadow"]); expect(webReadingPartChangedFields({ stroke }, undefined)).toEqual(["stroke"]);
});
