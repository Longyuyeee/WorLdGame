import { expect, it } from "vitest";
import { defaultWebLayoutMotionCue, webLayoutMotionSchedule, type WebLayoutMotionCue } from "@world-studio/project-domain";
import { layoutMotionPreviewCue } from "./layout-motion-preview";
const cue: WebLayoutMotionCue = { ...defaultWebLayoutMotionCue("emphasis", "pulse"), mode: "sequence", effectId: "effect_1", effectName: "呼吸", effectEnabled: true, loop: true, effects: [{ ...defaultWebLayoutMotionCue("emphasis", "glow"), id: "effect_2", name: "光", enabled: true }, { ...defaultWebLayoutMotionCue("emphasis", "float"), id: "effect_3", name: "浮", enabled: true }] };
it("previews a finite range in source order with local delays, leaving the authored loop untouched", () => {
  const selected = layoutMotionPreviewCue(cue, { phase: "emphasis", effectIds: ["effect_3", "effect_2"], serial: 1 })!;
  expect(selected).not.toHaveProperty("loop"); expect(selected.effectId).toBe("effect_2"); expect(selected.effects![0]!.id).toBe("effect_3"); expect(webLayoutMotionSchedule(selected, "emphasis")[0]!.start).toBe(200); expect(cue.loop).toBe(true); expect(cue.effectId).toBe("effect_1");
});
it("fails closed on stale, empty or duplicate ranges and preserves ordinary whole-group and single previews", () => {
  for (const ids of [[], ["missing"], ["effect_2", "effect_2"]]) expect(layoutMotionPreviewCue(cue, { phase: "emphasis", effectIds: ids, serial: 1 })).toBeUndefined();
  expect(layoutMotionPreviewCue(cue, { phase: "emphasis", effectId: "effect_1", effectIds: ["effect_1"], serial: 1 })).toBeUndefined();
  expect(layoutMotionPreviewCue(cue, { phase: "emphasis", serial: 1 })).toBe(cue);
  expect(layoutMotionPreviewCue(cue, { phase: "emphasis", effectId: "effect_2", serial: 1 })).toEqual(defaultWebLayoutMotionCue("emphasis", "glow"));
});
