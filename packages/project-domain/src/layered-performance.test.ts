import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "./index";
import {
  isPortraitMouthMarks, isPortraitPerformance, portraitBlinkAt, portraitMouthAt, portraitMouthCues, writePortraitMouthCue,
} from "./layered-performance";

const eyes = { layerId: "eyes", role: "eyes", assetId: "resting", x: 50, y: 30, width: 40, anchorX: 50, anchorY: 50, opacity: 100, visible: true } as const;
const mouth = { layerId: "mouth", imageAssetId: "talk", speakerId: "person_a", source: "voice", cadenceMs: 150, sensitivity: 55 } as const;
const blink = { layerId: "eyes", imageAssetId: "shut", intervalMs: 1000, variationMs: 0, closedMs: 150 } as const;

it("keeps an editable default and validates motion against visible, correctly typed layers", () => {
  const layers = [eyes, { ...eyes, layerId: "mouth", role: "mouth" as const }];
  expect(isPortraitPerformance({ blink, mouth, fadeMs: 250 }, layers)).toBe(true);
  expect(isPortraitPerformance({ blink: { ...blink, layerId: "mouth" }, fadeMs: 0 }, layers)).toBe(false);
  expect(isPortraitPerformance({ blink: { ...blink, variationMs: 400 }, fadeMs: 0 }, layers)).toBe(false);
  expect(isPortraitPerformance({ blink, fadeMs: 0 }, [{ ...eyes, visible: false }])).toBe(false);
});

it("samples independent blink windows, bounded text rhythm and explicit mouth marks", () => {
  expect(portraitBlinkAt(blink, 999, 1)).toBe(false);
  expect(portraitBlinkAt(blink, 1080, 1)).toBe(true);
  expect(portraitBlinkAt(blink, 1150, 1)).toBe(false);
  expect(portraitBlinkAt({ ...blink, intervalMs: 1700 }, 1080, 2)).toBe(false);
  expect(portraitMouthAt(mouth, 150, 4)).toBe(true);
  expect(portraitMouthAt(mouth, 600, 4)).toBe(false);
  const marks = [{ at: 300, duration: 140 }, { at: 1400, duration: 100 }];
  expect(portraitMouthAt(mouth, 0, 10, marks)).toBe(false);
  expect(portraitMouthAt(mouth, 300, 0, marks)).toBe(true);
  expect(portraitMouthAt(mouth, 440, 10, marks)).toBe(false);
  expect(isPortraitMouthMarks([{ at: 20, duration: 60 }, { at: 75, duration: 120 }])).toBe(false);
});

it("persists and clears a single expression’s mouth marks only on the chosen line", () => {
  const base = createProjectTemplate("对白口型", "facial-marks-fixture");
  const sceneId = base.manifest.entrySceneId;
  const a = { sceneId, textId: "face_text", portraitAssetId: "calm" };
  const b = { ...a, portraitAssetId: "smile" };
  const configured = writePortraitMouthCue(writePortraitMouthCue(base, a, [{ at: 240, duration: 180 }]), b, []);
  const reopened = loadProject(saveProject(configured));
  expect(portraitMouthCues(reopened)).toEqual([{ ...a, marks: [{ at: 240, duration: 180 }] }, { ...b, marks: [] }]);
  expect(portraitMouthCues(writePortraitMouthCue(reopened, a, undefined))).toEqual([{ ...b, marks: [] }]);
});
