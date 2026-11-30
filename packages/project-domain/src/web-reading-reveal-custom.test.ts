import { expect, it } from "vitest";
import { applyWebPlayerAppearance, applyWebReadingPartFields, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, isWebReadingObject, isWebReadingEffectPresets, isWebReadingRevealPartStyle, loadProject, readWebPlayerAppearance, saveProject, type WebReadingReveal } from "./index";
const reveal: WebReadingReveal = { effect: "custom", interval: 65, duration: 420, group: "word", order: "center", groupInterval: 650, x: -20, y: 16, scale: 75, rotate: -24, blur: 6, arrivalOpacity: 42, arrivalOrigin: "bottom", easing: "cubic-bezier(0.34,1.56,0.64,1)", rhythm: { comma: 140, sentence: 320, newline: 420 } };
it("accepts old and custom appearance, rejects unknown fields, nonfinite, range and injected easing values", () => {
  expect(isWebReadingObject({ reveal: { effect: "rise", interval: 40, duration: 220 } }, "text")).toBe(true);
  expect(isWebReadingObject({ reveal }, "text")).toBe(true);
  expect(isWebReadingObject({ reveal: { effect: "custom", interval: 40, duration: 220 } }, "text")).toBe(true);
  expect(isWebReadingObject({ reveal }, "name")).toBe(false);
  for (const invalid of [{ x: -81 }, { y: NaN }, { scale: 201 }, { rotate: 90.5 }, { blur: 17 }, { easing: "url(https://example.invalid)" }, { opacity: .5 }, { x: undefined }, {group:"line"}, {order:"random"}, {groupInterval:2401}, {groupInterval:14}, {groupInterval:NaN}]) expect(isWebReadingObject({ reveal: { ...reveal, ...invalid } }, "text")).toBe(false);
  for (const invalid of [{ arrivalOpacity: -1 }, { arrivalOpacity: 101 }, { arrivalOpacity: .5 }, { arrivalOrigin: "50% 20%" }, { arrivalOrigin: undefined }]) {
    expect(isWebReadingObject({ reveal: { ...reveal, ...invalid } }, "text")).toBe(false);
    expect(isWebReadingRevealPartStyle(invalid)).toBe(false);
  }
});

it("takes only the selected local appearance field and supports clearing it to inherit", () => {
  const target = { text: "雨", value: { arrivalOpacity: 30, arrivalOrigin: "left", delay: 350 } } as const;
  const source = { arrivalOpacity: 80, arrivalOrigin: "top" } as const;
  expect(applyWebReadingPartFields(target, source, ["arrivalOrigin"])).toEqual({ ...target, value: { ...target.value, arrivalOrigin: "top" } });
  expect(applyWebReadingPartFields(target, {}, ["arrivalOpacity"])).toEqual({ text: "雨", value: { arrivalOrigin: "left", delay: 350 } });
});
it("roundtrips custom timing and geometry through project and independent effect-library snapshots", () => {
  const original = createProjectTemplate("入场字体", "018f08d8-71a1-7bc2-a627-2f4a843ee540");
  const preset = { id: "readingfx_arrival", name: "旋开来信", kind: "text" as const, value: { reveal: structuredClone(reveal) } };
  const project = applyWebPlayerAppearance(original, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal } }, readingEffectPresets: [preset] } });
  const saved = loadProject(saveProject(project)), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.readingObjects?.text?.reveal).toEqual(reveal); expect(skin.readingEffectPresets).toEqual([preset]); expect(saved.scripts).toEqual(original.scripts);
  expect(isWebReadingEffectPresets([{ ...preset, value: { reveal: { ...reveal, blur: 100 } } }])).toBe(false);
});
