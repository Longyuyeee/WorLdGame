import { expect, it } from "vitest";
import { defaultWebPlayerSkin, isWebPlayerSkin, isWebReadingComposition, isWebReadingEffectPresets, remapWebPlayerSkinReferences, webPlayerSkinFontReferences, type WebReadingEffectPreset } from "./index";
const row: WebReadingEffectPreset = { id: "readingfx_combo", name: "错峰浮光", kind: "composition", value: { version: 1, groups: [{ offset: 900, style: { duration: 900, font: "asset:local_font", shadow: null } }, { offset: 0, style: { stagger: 40 } }] } };
it("strictly validates versioned compositions and shares bounded effect library capacity", () => {
  expect(isWebReadingEffectPresets([row])).toBe(true); expect(isWebReadingComposition(row.value)).toBe(true);
  for (const value of [{ ...row.value, version: 2 }, { ...row.value, extra: true }, { version: 1, groups: [] }, { version: 1, groups: [{ offset: 1, style: {} }] }, { version: 1, groups: [{ offset: 0, style: { at: 300 } }] }, { version: 1, groups: [{ offset: 0, style: { fontScale: 201 } }] }, { version: 1, groups: [{ offset: 0, style: {}, text: "不携带原文" }] }, { version: 1, groups: Array.from({ length: 25 }, () => ({ offset: 0, style: {} })) }]) expect(isWebReadingComposition(value)).toBe(false);
  expect(isWebReadingEffectPresets([row, row])).toBe(false); expect(isWebReadingEffectPresets(Array.from({ length: 25 }, (_, i) => ({ ...row, id: `readingfx_${i}` })))).toBe(false);
});
it("round trips unused compositions and remaps or falls back their font references without activating text", () => {
  const skin = { ...defaultWebPlayerSkin(), libraryOnly: "native" as const, readingEffectPresets: [row] }, roundTrip = JSON.parse(JSON.stringify(skin));
  expect(isWebPlayerSkin(roundTrip)).toBe(true); expect(webPlayerSkinFontReferences(skin)).toEqual(["local_font"]);
  const mapped = remapWebPlayerSkinReferences(skin, id => `new_${id}`); expect(webPlayerSkinFontReferences(mapped)).toEqual(["new_local_font"]);
  const fallback = remapWebPlayerSkinReferences(skin, () => ""); expect(webPlayerSkinFontReferences(fallback)).toEqual([]); expect(fallback.libraryOnly).toBe("native"); expect(fallback.readingObjects).toBeUndefined(); expect(skin.readingEffectPresets[0]).toEqual(row);
});
