import { useLayoutEffect, useRef, useState } from "react";
import type { WebChoiceMotionTiming } from "@world-studio/project-domain";
import type { ChoiceInteractionState } from "./use-choice-interaction-state";
import type { LayoutConditionSignal } from "./use-layout-condition-signal";

export function choiceMotionOwner(timing: WebChoiceMotionTiming | undefined, state: ChoiceInteractionState, index?: number): number | null {
  if (!timing) return null;
  if (timing.when === "appear") return -1;
  const owners = timing.when === "engaged" ? [state.hovered, state.focused] : [timing.when === "hover" ? state.hovered : timing.when === "focus" ? state.focused : state.current];
  return index === undefined ? owners.find(owner => owner !== null) ?? null : owners.includes(index) ? index : null;
}
/** Counts actual plays, coalesces hover/focus ownership and replaces stale entrance-pending requests. */
export function useChoiceMotionSignal(timing: WebChoiceMotionTiming | undefined, state: ChoiceInteractionState, index: number | undefined, eligible: boolean, loop: boolean, effectKey: string): LayoutConditionSignal {
  const key = JSON.stringify([timing, effectKey]), owner = choiceMotionOwner(timing, state, index), matched = owner !== null;
  const memory = useRef({ key: "", owner: null as number | null, eligible: false, fired: false });
  const [signal, setSignal] = useState<LayoutConditionSignal>({ matched: false, request: null });
  useLayoutEffect(() => {
    let previous = memory.current;
    const reset = previous.key !== key;
    if (reset) previous = { key, owner: null, eligible: false, fired: false };
    const changed = owner !== previous.owner, rising = matched && (changed || !previous.eligible && (!previous.fired || loop));
    const fire = !!timing && eligible && rising && (timing.replay === "each" || !previous.fired || loop && !previous.eligible);
    memory.current = { ...previous, key, owner, eligible };
    setSignal(current => {
      if ((reset || !matched || !eligible || changed) && current.request) current.request.consumed = true;
      const request = fire ? { consumed: false, onPlay: () => { if (memory.current.key === key && memory.current.owner === owner) memory.current.fired = true; } } : reset || !matched || !eligible || changed ? null : current.request;
      const resumeLoop = matched && loop;
      return current.matched === matched && current.request === request && current.resumeLoop === resumeLoop ? current : { matched, request, resumeLoop };
    });
  }, [key, owner, eligible, loop, matched]);
  return signal;
}
