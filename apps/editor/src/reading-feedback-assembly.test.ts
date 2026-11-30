import { expect, it } from "vitest";
import {
  DEFAULT_WEB_READING_MOTION_TIMING, readWebPlayerAppearance, resolveWebReadingDeviceSkin, resolveWebReadingPerformanceSkin,
  type WebPlayerSkin, type WebReadingEnsemblePreset,
} from "@world-studio/project-domain";
import { ensembleCueStart } from "./choice-ensemble";
import { READING_ENSEMBLE_STARTS } from "./reading-ensemble";
import { readingEnsembleFixture } from "./reading-ensemble-fixture";
import {
  assembleReadingFeedback, readReadingFeedbackFile, readingFeedbackPicksFromPreset,
  saveReadingFeedbackPreset, writeReadingFeedbackFile,
} from "./reading-feedback-assembly";
import { applyReadingLineBatch, readingBatchSource, replaceReadingLineValues } from "./reading-line-batch";

it("combines independent stages, keeps their durations and preserves the device layer and omitted rules", () => {
  const project = readingEnsembleFixture();
  const base = readWebPlayerAppearance(project)!.skin!;
  const phoneEntrance = base.readingObjects!.dialogue!.motion!.entrance!;
  const skin: WebPlayerSkin = { ...base, readingDevices: { mobile: { "dialogue:entrance": phoneEntrance } } };
  const [letter, float] = READING_ENSEMBLE_STARTS;
  const { preset, skin: result, issues } = assembleReadingFeedback(skin, READING_ENSEMBLE_STARTS, {
    dialogue: {
      stages: { entrance: { source: letter!.id, start: "230" }, emphasis: { source: float!.id } },
      rules: { context: "value:continuation", retrigger: "value:ignore" },
    },
    name: { stages: { exit: { source: "clear" } } },
  });
  expect(issues).toEqual({});
  const entrance = result!.readingObjects!.dialogue!.motion!.entrance!;
  expect(ensembleCueStart(entrance, "entrance")).toBe(230);
  expect(entrance.duration).toBe(letter!.tracks[0]!.phases.entrance!.duration);
  expect(result!.readingObjects!.dialogue!.motion!.emphasis).toEqual(float!.tracks[0]!.phases.emphasis);
  expect(result!.readingObjects!.dialogue!.motion!.exit).toEqual(base.readingObjects!.dialogue!.motion!.exit);
  expect(result!.readingObjects!.dialogue!.motionTiming).toEqual({
    ...base.readingObjects!.dialogue!.motionTiming, context: "continuation", retrigger: "ignore",
  });
  expect(preset!.tracks[0]!.timingFields).toEqual(["context", "retrigger"]);
  expect(preset!.tracks[1]!.phases.exit).toBeNull();
  expect(result!.readingObjects!.name!.motion!.exit).toBeUndefined();
  expect(result!.readingObjects!.indicator).toEqual(base.readingObjects!.indicator);
  expect(resolveWebReadingDeviceSkin(result!, "mobile").readingObjects!.dialogue!.motion!.entrance).toEqual(phoneEntrance);
});

it("validates the final rule as a unit and blocks all changes on a conflict or an out-of-range action", () => {
  const skin = readWebPlayerAppearance(readingEnsembleFixture())!.skin!;
  const timing = DEFAULT_WEB_READING_MOTION_TIMING;
  const sources: readonly WebReadingEnsemblePreset[] = [
    { id: "readingensemble_start", name: "读到底后", tracks: [{ target: "dialogue", phases: {}, timing: { ...timing, when: "page-read" }, timingFields: ["when"] }] },
    { id: "readingensemble_end", name: "到下一句", tracks: [{ target: "dialogue", phases: {}, timing: { ...timing, until: "next-line" }, timingFields: ["until"] }] },
  ];
  const previous: WebPlayerSkin = { ...skin, readingObjects: { ...skin.readingObjects,
    dialogue: { ...skin.readingObjects!.dialogue, motionTiming: { ...timing, until: "page-read" } } } };
  const conflict = assembleReadingFeedback(previous, sources, {
    dialogue: { rules: { when: sources[0]!.id } }, name: { stages: { exit: { source: "clear" } } },
  });
  expect(conflict.issues.dialogue).toContain("开始与结束时机冲突");
  expect(conflict.skin).toBeUndefined();
  expect(conflict.preset).toBeUndefined();
  const repaired = assembleReadingFeedback(previous, sources, { dialogue: { rules: { when: sources[0]!.id, until: sources[1]!.id } } });
  expect(repaired.skin!.readingObjects!.dialogue!.motionTiming).toEqual({ ...timing, when: "page-read", until: "next-line" });
  const late = assembleReadingFeedback(skin, READING_ENSEMBLE_STARTS, {
    dialogue: { stages: { entrance: { source: "current", start: "4950" } } },
  });
  expect(late.issues.dialogue).toContain("5000");
  expect(late.skin).toBeUndefined();
});

it("keeps the same sparse scope through the file, preset library and batch reuse", () => {
  const project = readingEnsembleFixture(), skin = readWebPlayerAppearance(project)!.skin!;
  const scope = (textId: string) => ({ sceneId: project.manifest.entrySceneId, textId });
  const timing = { ...DEFAULT_WEB_READING_MOTION_TIMING, context: "narration", when: "auto", replay: "each" } as const;
  const baseline = replaceReadingLineValues(skin, [{ scope: scope("letter_2"), value: { tracks: [{ target: "dialogue", phases: {}, timing }] } }]);
  const original = assembleReadingFeedback(skin, READING_ENSEMBLE_STARTS, {
    dialogue: { rules: { retrigger: "value:ignore" } }, name: { stages: { exit: { source: "clear" } } },
  }).preset!;
  const file = writeReadingFeedbackFile(original, "港湾读信");
  const imported = readReadingFeedbackFile(file);
  expect(() => readReadingFeedbackFile(file.replace('"version": 1', '"version": 2'))).toThrow();
  expect(() => readReadingFeedbackFile(JSON.stringify({ ...JSON.parse(file), text: {} }))).toThrow();
  expect(imported.tracks).toEqual(original.tracks);
  const assembled = assembleReadingFeedback(skin, [imported], readingFeedbackPicksFromPreset(imported)).preset!;
  const saved = saveReadingFeedbackPreset(assembled, [], imported.name);
  expect(() => saveReadingFeedbackPreset(assembled, [saved], imported.name)).toThrow("同名");
  const library = { ...baseline, readingEnsemblePresets: [saved] };
  const source = readingBatchSource(project, library, scope("letter_1"), saved.id);
  const updated = applyReadingLineBatch(project, library, source, [scope("letter_2")], { "dialogue:timing": "replace", "name:exit": "replace" });
  const result = resolveWebReadingPerformanceSkin(updated.skin, scope("letter_2"), "reader_a");
  expect(result.readingObjects!.dialogue!.motionTiming).toEqual({ ...timing, retrigger: "ignore" });
  expect(result.readingObjects!.name!.motion!.exit).toBeUndefined();
  expect(result.readingObjects!.name!.motion!.entrance).toEqual(skin.readingObjects!.name!.motion!.entrance);
});
