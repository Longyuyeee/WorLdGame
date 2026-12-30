import { itemCommandRouteKey, type ItemCommandRoute, type ItemOutcome } from "@world-studio/project-domain";

export interface ItemSequenceStep {
  readonly itemId: string;
  readonly feedback: string;
  readonly consume: boolean;
  readonly consumeQuantity?: number;
}

export interface ItemSequenceDraft {
  readonly variableId: string;
  readonly start: number;
  readonly steps: readonly ItemSequenceStep[];
  readonly decoys: readonly string[];
  readonly completeSceneId: string;
  readonly wrongFeedback: string;
  readonly penalty?: { readonly variableId: string; readonly amount: number; readonly failureSceneId: string };
}

/** Compile the authoring form into the same ordered results as manual editing. */
export function buildItemSequenceRoutes(draft: ItemSequenceDraft): ItemCommandRoute[] {
  const hits = new Map<string, ItemOutcome[]>();
  draft.steps.forEach((step, index) => {
    if (!hits.has(step.itemId)) hits.set(step.itemId, []);
    const next = draft.start + index + 1;
    const targetSceneId = index === draft.steps.length - 1 ? draft.completeSceneId : "";
    hits.get(step.itemId)!.push({
      conditions: [{ variableId: draft.variableId, compare: "eq", value: next - 1 }],
      effects: [{ kind: "set", variableId: draft.variableId, value: next }],
      ...(step.consume && step.consumeQuantity !== undefined ? { consumeQuantity: step.consumeQuantity } : {}),
      consume: step.consume, destination: targetSceneId ? "scene" : "stay", targetSceneId, feedback: step.feedback.trim(),
    });
  });
  const penalty = draft.penalty;
  const wrong: ItemOutcome = {
    conditions: [],
    effects: penalty ? [{ kind: "add", variableId: penalty.variableId, value: -penalty.amount, min: 0 }] : [],
    consume: false, destination: "stay", targetSceneId: "", feedback: draft.wrongFeedback.trim(),
  };
  const complete: ItemOutcome = {
    ...wrong, effects: [], feedback: "这一轮已经完成。",
    conditions: [{ variableId: draft.variableId, compare: "gte", value: draft.start + draft.steps.length }],
  };
  const depleted: ItemOutcome[] = penalty?.failureSceneId ? [{
    ...wrong, destination: "scene", targetSceneId: penalty.failureSceneId,
    conditions: [{ variableId: penalty.variableId, compare: "lte", value: penalty.amount }],
  }] : [];
  return [...new Set([...hits.keys(), ...draft.decoys])].map(itemId => ({
    itemId, consume: false, targetSceneId: "",
    outcomes: [...(hits.get(itemId) ?? []), complete, ...depleted, wrong],
  }));
}

export function mergeItemSequenceRoutes(previous: readonly ItemCommandRoute[], generated: readonly ItemCommandRoute[]): ItemCommandRoute[] {
  const replacements = new Map(generated.map(route => [itemCommandRouteKey(route), route]));
  return [...previous.map(route => {
    const key = itemCommandRouteKey(route);
    const replacement = replacements.get(key);
    replacements.delete(key);
    return replacement ?? route;
  }), ...replacements.values()];
}
