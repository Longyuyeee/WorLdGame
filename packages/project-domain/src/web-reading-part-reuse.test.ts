import { expect, it } from "vitest";
import { applyWebReadingPartFields } from "./web-reading-part-reuse";
import { isWebReadingEffectPresets } from "./web-reading-effect-presets";
import { defaultWebPlayerSkin, isWebPlayerSkin, remapWebPlayerSkinReferences, webPlayerSkinReferences } from "./web-player-skin";

it("exchanges independent local styles in the existing skin library without literal identities or asset references", () => {
  const row = { id: "readingfx_part", name: "轻弹重音", kind: "part", value: { effect: "custom", y: 8, scale: 70, duration: 650, delay: 1200, stagger: 55, color: "#ffd58a", bold: true } };
  expect(isWebReadingEffectPresets([row])).toBe(true);
  const skin = JSON.parse(JSON.stringify({ ...defaultWebPlayerSkin(), readingEffectPresets: [row] }));
  expect(isWebPlayerSkin(skin)).toBe(true); expect(webPlayerSkinReferences(skin)).toEqual([]);
  expect(remapWebPlayerSkinReferences(skin, id => `new_${id}`).readingEffectPresets).toEqual([row]);
  for (const value of [{}, { ...row.value, text: "原句" }, { ...row.value, phraseId: "source" }, { delay: 4001 }, { color: "red" }, { bold: "true" }, { duration: 99 }]) expect(isWebReadingEffectPresets([{ ...row, value }])).toBe(false);
});
it("takes only chosen local fields, preserves target literals and unselected overrides, and restores inheritance explicitly", () => {
  const target = { text: "自己的文字 ", value: { effect: "fade" as const, x: 19, duration: 300, delay: 800, color: "#123456", underline: true } }, source = { effect: "custom" as const, y: 8, duration: 650, stagger: 55, color: "#ffd58a" };
  const result = applyWebReadingPartFields(target, source, ["duration", "delay", "stagger"]);
  expect(result).toEqual({ ...target, value: { effect: "fade", x: 19, duration: 650, stagger: 55, color: "#123456", underline: true } });
  expect(applyWebReadingPartFields(target, source, ["delay"], true)).toEqual(target);
  expect(applyWebReadingPartFields({ text: "目标", value: { delay: 10 } }, source, ["delay"])).toEqual({ text: "目标" });
  expect(target.value.delay).toBe(800); expect(source).not.toHaveProperty("delay"); expect(result.value).not.toBe(target.value);
});
it("rejects empty field choices and invalid local parameters before applying", () => {
  expect(() => applyWebReadingPartFields({ text: "目标" }, { delay: 0 }, [])).toThrow();
  expect(() => applyWebReadingPartFields({ text: "目标" }, { duration: 1601 }, ["duration"])).toThrow();
});
