import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebReadingTextMotion, DEFAULT_WEB_READING_RHYTHM, isWebPlayerSkin, readWebPlayerAppearance, remapWebPlayerSkinReferences, webReadingEmphasisMatches, type WebReadingEmphasisRule } from "./index";
import { applyWebReadingTextMotionFields, isWebReadingTextMotion, type WebReadingTextMotion } from "./web-reading-text-effects";
import { applyWebReadingTextEffect, captureWebReadingTextEffect, isWebReadingObject, isWebReadingDevices, type WebReadingTextEntrance } from "./index";
const rule = (phrase = "月光", id = "emphasis_1"): WebReadingEmphasisRule => ({ id, phrase, enabled: true, match: "all", bold: true, underline: false, color: "#ffeedd", background: "transparent", motion: defaultWebReadingTextMotion("glow") });
it("round trips body rhythm, emphasis and continuous motion in the skin and named library without changing scripts", () => {
  const text = { reveal: { effect: "rise" as const, interval: 60, duration: 240, rhythm: DEFAULT_WEB_READING_RHYTHM }, emphasis: [rule()], textMotion: defaultWebReadingTextMotion("wave") }, original = createProjectTemplate("文字节奏", "018f08d8-71a1-7bc2-a627-2f4a843ee462");
  const skin = { ...defaultWebPlayerSkin(), readingObjects: { text }, readingObjectPresets: [{ id: "reading_poem", name: "诗意正文", target: "text" as const, object: structuredClone(text) }] };
  expect(isWebPlayerSkin(skin)).toBe(true); const project = applyWebPlayerAppearance(original, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin }); expect(readWebPlayerAppearance(project)?.skin).toEqual(skin); expect(project.scripts).toEqual(original.scripts);
  expect(remapWebPlayerSkinReferences(skin, () => "").readingObjects?.text).toEqual(text);
});
it("rejects misplaced, excessive, duplicate and unsafe text effect data", () => {
  const wave = defaultWebReadingTextMotion("wave"), rhythm = DEFAULT_WEB_READING_RHYTHM;
  for (const readingObjects of [{ choice: { emphasis: [rule()] } }, { name: { textMotion: wave } }, { text: { emphasis: [rule(), rule()] } }, { text: { emphasis: Array.from({ length: 13 }, (_, index) => rule("词", `emphasis_${index}`)) } }, { text: { emphasis: [{ ...rule(), phrase: " " }] } }, { text: { emphasis: [{ ...rule(), phrase: "词\n语" }] } }, { text: { emphasis: [{ ...rule(), color: "url(x)" }] } }, { text: { emphasis: [{ ...rule(), motion: { ...wave, period: NaN } }] } }, { text: { textMotion: { ...wave, effect: "script" } } }, { text: { textMotion: { ...wave, amplitude: 13 } } }, { text: { reveal: { effect: "rise", interval: 60, duration: 240, rhythm: { ...rhythm, sentence: 1501 } } } }, { text: { reveal: { effect: "rise", interval: 60, duration: 240, rhythm: { ...rhythm, custom: true } } } }]) expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), readingObjects })).toBe(false);
});
it("matches literal text on whole unit boundaries with first-match and overlap priority", () => {
  const units = ["月光", "雨", "雨", "👨‍👩‍👧‍👦", "e\u0301", "[", ".", "+", "]"].map(text => ({ text }));
  const matches = webReadingEmphasisMatches(units, [rule("光"), { ...rule("雨", "emphasis_rain"), match: "first" }, rule("月光", "emphasis_moon"), rule("👨", "emphasis_partial"), rule("👨‍👩‍👧‍👦", "emphasis_family"), rule("e\u0301", "emphasis_accent"), rule("[.+]", "emphasis_literal"), rule("雨雨", "emphasis_overlap")]);
  expect(matches.map(row => row?.id)).toEqual(["emphasis_moon", "emphasis_rain", undefined, "emphasis_family", "emphasis_accent", "emphasis_literal", "emphasis_literal", "emphasis_literal", "emphasis_literal"]);
  expect(webReadingEmphasisMatches(units, [{ ...rule("雨"), enabled: false }]).filter(Boolean)).toHaveLength(0);
});
it("validates authored start and repeat settings and takes selected fields from older or newer presets", () => {
  const wave = defaultWebReadingTextMotion("wave");
  const timed: WebReadingTextMotion = { ...wave, start: "after-line", delay: 260, repeat: 3 };
  expect(isWebReadingTextMotion(wave)).toBe(true);
  expect(isWebReadingTextMotion(timed)).toBe(true);
  for (const patch of [{ start: "other" }, { delay: -1 }, { repeat: 0 }, { repeat: 13 }, { repeat: undefined }]) {
    expect(isWebReadingTextMotion({ ...timed, ...patch })).toBe(false);
  }
  expect(applyWebReadingTextMotionFields(wave, timed, ["start", "repeat"])).toEqual({ ...wave, start: "after-line", repeat: 3 });
  expect(applyWebReadingTextMotionFields(timed, wave, ["repeat"])).toEqual({ ...wave, delay: 260, start: "after-line" });
  expect(applyWebReadingTextMotionFields(timed, wave, ["repeat"], true)).toEqual(timed);
});
it("reuses validated block entrance independently of glyph timing and device overrides", () => {
  const textEntrance: WebReadingTextEntrance = { delay: 240, duration: 680, opacity: 30, x: 0, y: 18, rotate: 0, blur: 3, scale: 100, easing: "ease-out" };
  const original = { reveal: { effect: "fade" as const, interval: 70, duration: 320 }, textMotion: defaultWebReadingTextMotion("wave") };
  const source = captureWebReadingTextEffect({ textEntrance });
  expect(source).toEqual({ textEntrance });
  expect(applyWebReadingTextEffect(original, source, ["textEntrance"])).toEqual({ ...original, textEntrance });
  expect(isWebReadingDevices({ mobile: { "text:textEntrance": textEntrance } })).toBe(true);
  expect(isWebReadingObject({ textEntrance: { ...textEntrance, opacity: 101 } }, "text")).toBe(false);
  expect(isWebReadingObject({ textEntrance }, "dialogue")).toBe(false);
});
