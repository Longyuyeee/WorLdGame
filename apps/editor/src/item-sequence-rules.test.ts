import { expect, it } from "vitest";
import { matchingItemOutcome, type ItemCommandRoute } from "@world-studio/project-domain";
import { buildItemSequenceRoutes, mergeItemSequenceRoutes } from "./item-sequence-rules";

const draft = {
  variableId: "phase", start: 4, completeSceneId: "accept", wrongFeedback: "重新核对",
  steps: [{ itemId: "first", feedback: "继续", consume: false }, { itemId: "last", feedback: "完成", consume: true }],
  decoys: ["wrong"], penalty: { variableId: "chances", amount: 2, failureSceneId: "dismissed" },
};

it("advances only the matching phase and preserves phase and inventory after a wrong answer", () => {
  const [first, last, wrong] = buildItemSequenceRoutes(draft);
  expect(matchingItemOutcome(first!.outcomes!, { phase: 4, chances: 1 })).toMatchObject({
    destination: "stay", effects: [{ variableId: "phase", value: 5 }], consume: false,
  });
  expect(matchingItemOutcome(last!.outcomes!, { phase: 4, chances: 3 })).toMatchObject({
    destination: "stay", effects: [{ variableId: "chances", value: -2, min: 0 }], consume: false,
  });
  expect(matchingItemOutcome(wrong!.outcomes!, { phase: 5, chances: 2 })).toMatchObject({ targetSceneId: "dismissed", consume: false });
  expect(matchingItemOutcome(last!.outcomes!, { phase: 5, chances: 1 })).toMatchObject({ targetSceneId: "accept", consume: true });
  expect(matchingItemOutcome(wrong!.outcomes!, { phase: 6, chances: 1 })).toMatchObject({ destination: "stay", effects: [] });
});

it("supports reusing a non-consumed proof and replaces only the selected explicit routes", () => {
  const generated = buildItemSequenceRoutes({ ...draft, steps: draft.steps.map(step => ({ ...step, itemId: "first" })) });
  const custom: ItemCommandRoute = { itemId: "other", consume: true, targetSceneId: "side" };
  const category: ItemCommandRoute = { itemId: "", categoryId: "records", consume: false, targetSceneId: "" };
  const previous = [category, { itemId: "first", consume: true, targetSceneId: "old" }, custom];
  const merged = mergeItemSequenceRoutes(previous, generated);
  expect(merged).toEqual([category, generated[0], custom, generated[1]]);
  expect(generated[0]!.outcomes!.slice(0, 2).map(row => row.conditions[0]?.value)).toEqual([4, 5]);
});
