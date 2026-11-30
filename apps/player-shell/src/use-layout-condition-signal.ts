import { useLayoutEffect, useRef, useState } from "react";
import { evaluateWebLayoutCondition, type WebLayoutComponent, type WebLayoutVariableValues } from "@world-studio/project-domain";

export interface LayoutConditionSignal {
  readonly matched: boolean;
  /** A request is consumed once, including across condition-driven hide/show. */
  readonly request: { consumed: boolean; onPlay?: () => void } | null;
  /** Native reading events can resume eligible loops after browser visibility returns. */
  readonly resumeLoop?: boolean;
}
export function useLayoutConditionSignal(component: WebLayoutComponent, values: WebLayoutVariableValues, eligible: boolean): LayoutConditionSignal {
  const cue = component.motion?.emphasis, condition = cue?.trigger === "condition" ? cue.condition : undefined;
  const group = condition && component.conditions?.[condition.target];
  const matched = !!group && evaluateWebLayoutCondition(group, values) === true;
  const key = JSON.stringify([condition, group]);
  const memory = useRef({ key: "", initialized: false, previous: false, eligible: false, fired: false });
  const [signal, setSignal] = useState<LayoutConditionSignal>({ matched: false, request: null });
  useLayoutEffect(() => {
    let previous = memory.current;
    const reset = previous.key !== key;
    if (reset) previous = { key, initialized: false, previous: false, eligible: false, fired: false };
    const rising = matched && (!previous.initialized ? condition?.initial === true : !previous.previous);
    const resume = condition?.mode === "while" && matched && previous.fired && eligible && !previous.eligible;
    const fire = !!condition && eligible && (rising && (condition.mode !== "once" || !previous.fired) || resume);
    memory.current = { key, initialized: true, previous: matched, eligible, fired: previous.fired || fire };
    setSignal(current => {
      if (reset || !matched || !eligible) { if (current.request) current.request.consumed = true; }
      const request = fire ? { consumed: false } : reset ? null : current.request;
      return current.matched === matched && current.request === request ? current : { matched, request };
    });
  }, [key, matched, eligible]);
  return signal;
}
