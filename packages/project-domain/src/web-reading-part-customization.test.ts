import { expect, it } from "vitest";
import { applyWebReadingPartFields } from "./web-reading-part-reuse";
import { isWebReadingRevealPartStyle } from "./web-player-reading-objects";
import { defaultWebPlayerSkin, isWebPlayerSkin, webPlayerSkinReferences, remapWebPlayerSkinReferences, type WebPlayerSkin } from "./web-player-skin";
import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE } from "./web-player-appearance";
import { createProjectTemplate } from "./index";

it("validates bounded local typography, explicit off states and complete continuous effects", () => {
  const style = { font: "asset:font", fontScale: 125, background: "#334455", stroke: null, shadow: { x: 0, y: 1, blur: 8, color: "#123456", opacity: 70 }, textMotion: { effect: "float", amplitude: 4, period: 2000, stagger: 35 } };
  expect(isWebReadingRevealPartStyle(style)).toBe(true);
  for (const patch of [{ font: "url(bad)" }, { fontScale: 201 }, { fontScale: 49 }, { background: "red" }, { stroke: { width: 4.1, color: "#123456" } }, { shadow: { ...style.shadow, opacity: 101 } }, { textMotion: { ...style.textMotion, period: 399 } }, { textMotion: { effect: "wave" } }]) expect(isWebReadingRevealPartStyle({ ...style, ...patch })).toBe(false);
  expect(isWebReadingRevealPartStyle({ stroke: null, shadow: null, background: "transparent", textMotion: { effect: "none", amplitude: 0, period: 400, stagger: 0 } })).toBe(true);
});
it("tracks and maps local fonts in active objects and all library holders, with explicit system fallback", () => {
  const reveal = { effect: "instant" as const, interval: 40, duration: 200, phrases: [{ id: "revealphrase_font", enabled: true, match: "all" as const, parts: [{ text: "文字", value: { font: "asset:font" as const } }] }] }, skin: WebPlayerSkin = { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal } }, readingObjectPresets: [{ id: "reading_saved", name: "阅读", target: "text", object: { reveal } }], readingEffectPresets: [{ id: "readingfx_body", name: "正文", kind: "text", value: { reveal } }, { id: "readingfx_part", name: "组", kind: "part", value: { font: "asset:library" } }] };
  expect(isWebPlayerSkin(skin)).toBe(true); expect(webPlayerSkinReferences(skin)).toEqual(["font", "library"]);
  const mapped = remapWebPlayerSkinReferences(skin, id => `new_${id}`); expect(webPlayerSkinReferences(mapped)).toEqual(["new_font", "new_library"]); expect(isWebPlayerSkin(mapped)).toBe(true);
  const fallback = remapWebPlayerSkinReferences(skin, () => ""); expect(webPlayerSkinReferences(fallback)).toEqual([]); expect(fallback.readingObjects!.text!.reveal!.phrases![0]!.parts[0]!.value!.font).toBe("sans"); expect(skin.readingObjects!.text!.reveal!.phrases![0]!.parts[0]!.value!.font).toBe("asset:font");
  const project = createProjectTemplate("字体", "018f08d8-71a1-7bc2-a627-2f4a843ee544"); expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })).toThrow("字体缺失"); expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: fallback })).not.toThrow();
});
it("takes only a continuous period, retains off and inheritance semantics, and clones nested looks", () => {
  const target = { text: "目标", value: { color: "#123456", textMotion: { effect: "shake" as const, amplitude: 1, period: 600, stagger: 25 } } }, source = { shadow: { x: 0, y: 2, blur: 8, color: "#ffd58a", opacity: 65 }, stroke: null, textMotion: { effect: "float" as const, amplitude: 4, period: 2000, stagger: 35 } };
  expect(applyWebReadingPartFields(target, source, ["textMotionPeriod"]).value).toEqual({ ...target.value, textMotion: { ...target.value.textMotion, period: 2000 } });
  expect(applyWebReadingPartFields({ text: "无循环" }, source, ["textMotionPeriod"]).value!.textMotion!.effect).toBe("none");
  const inherited = { effect: "wave" as const, amplitude: 3, period: 600, stagger: 110 }; expect(applyWebReadingPartFields({ text: "正文波浪" }, source, ["textMotionPeriod"], false, inherited).value!.textMotion).toEqual({ ...inherited, period: 2000 });
  const look = applyWebReadingPartFields(target, source, ["shadow", "stroke"]); expect(look.value!.shadow).toEqual(source.shadow); expect(look.value!.shadow).not.toBe(source.shadow); expect(look.value!.stroke).toBeNull();
  expect(() => applyWebReadingPartFields(target, { font: "serif" }, ["textMotionPeriod"])).toThrow("全部四项"); expect(applyWebReadingPartFields(target, {}, ["textMotionPeriod"], true)).toEqual(target);
  expect(applyWebReadingPartFields(target, {}, ["textMotionEffect", "textMotionAmplitude", "textMotionPeriod", "textMotionStagger"]).value).toEqual({ color: "#123456" });
});
