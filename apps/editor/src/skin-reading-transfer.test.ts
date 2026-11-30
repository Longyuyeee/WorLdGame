import { expect, it } from "vitest";
import {
  applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPlayerSkin,
  resolveWebChoiceOptionLook, webReadingLinePerformance,
} from "@world-studio/project-domain";
import { branchAuthoringFixture } from "./branch-authoring-fixture";
import { choiceSelectionKey } from "./choice-customization";
import type { SkinBundle } from "./player-skin-bundle";
import { currentSkinAppearance } from "./skin-page-transfer";
import {
  buildSkinReadingCandidate, captureSkinReadingRevision, defaultReadingTake, restoreSkinReadingRevision, type SkinReadingTarget,
} from "./skin-reading-transfer";

const pack: SkinBundle = {
  name: "雨夜", blobs: new Map(), assets: [], publicCredits: "", records: [],
  appearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: {
    ...defaultWebPlayerSkin(), readingObjects: {
      dialogue: { appearance: { normal: { radius: 11, background: "#163e3b" } } },
      choice: { appearance: { normal: { radius: 7, background: "#653048" } } },
    },
    readingObjectPresets: [{
      id: "reading_named", name: "确认后淡出", target: "choice", object: { appearance: { normal: { radius: 13 } } },
      choiceStages: { exit: defaultWebLayoutMotionCue("exit", "fade-out") },
    }],
  } },
};

it("borrows fields on one real line and can revise them back without changing defaults", () => {
  const fixture = branchAuthoringFixture(), initial = currentSkinAppearance(fixture);
  const project = applyWebPlayerAppearance(fixture, { ...initial, skin: {
    ...initial.skin, readingSpeakerPerformances: [{
      speakerId: null, value: { looks: { dialogue: { normal: { radius: 23 } } } },
    }],
  } });
  const base = currentSkinAppearance(project);
  const target: SkinReadingTarget = { type: "line", scope: { sceneId: "entry", textId: "intro_text" }, objects: [{ target: "dialogue", label: "对白" }] };
  const staged = buildSkinReadingCandidate(pack, project, target, { dialogue: { ...defaultReadingTake, excluded: ["style.radius"] } });
  expect(staged.appearance.skin.readingObjects).toEqual(base.skin.readingObjects);
  expect(webReadingLinePerformance(staged.appearance.skin, target.scope)?.value.looks?.dialogue?.normal).toEqual({ radius: 23, background: "#163e3b" });
  const history = captureSkinReadingRevision(base.skin, staged.appearance.skin, target);
  const applied = applyWebPlayerAppearance(project, staged.appearance);
  const revised = buildSkinReadingCandidate(pack, applied, target, { dialogue: { ...defaultReadingTake, excluded: ["style.background"] } }, history);
  expect(webReadingLinePerformance(revised.appearance.skin, target.scope)?.value.looks?.dialogue?.normal).toEqual({ radius: 11 });
  expect(restoreSkinReadingRevision(staged.appearance.skin, history).readingLinePerformances).toBeUndefined();
  expect(() => restoreSkinReadingRevision(revised.appearance.skin, history)).toThrow(/后来已修改/u);
});

it("takes a named style and phase onto only the selected real branch option", () => {
  const project = branchAuthoringFixture(), base = currentSkinAppearance(project);
  const target: SkinReadingTarget = { type: "choice", objects: [
    { target: "choice", scope: { sceneId: "entry", choiceId: "choice", optionId: "option_a" }, label: "留在车站" },
    { target: "choice", scope: { sceneId: "entry", choiceId: "choice", optionId: "option_b" }, label: "乘车出发" },
  ] };
  const [first, second] = target.objects;
  const candidate = buildSkinReadingCandidate(pack, project, target, {
    [choiceSelectionKey(first!)]: { ...defaultReadingTake, sourceId: "reading_named" },
    [choiceSelectionKey(second!)]: { ...defaultReadingTake, keep: true },
  });
  const object = candidate.appearance.skin.readingObjects?.choice;
  expect(candidate.appearance.skin.libraryOnly).toBe("native");
  expect(object?.choiceOptionLooks).toHaveLength(1);
  expect(resolveWebChoiceOptionLook(object, first!.scope)?.appearance?.normal).toEqual({ radius: 13 });
  expect(resolveWebChoiceOptionLook(object, second!.scope)?.appearance).toBeUndefined();
  expect(object?.choiceOptionMotions?.[0]).toMatchObject({ optionId: "option_a", phases: { exit: { preset: "fade-out" } } });
  const applied = currentSkinAppearance(applyWebPlayerAppearance(project, candidate.appearance));
  const restored = restoreSkinReadingRevision(applied.skin, captureSkinReadingRevision(base.skin, applied.skin, target));
  expect(restored.readingObjects?.choice).toBeUndefined();
});
