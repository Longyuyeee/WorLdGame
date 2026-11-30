import { useLayoutEffect, useRef, useState } from "react";
import { resolveWebChoiceButtonStateMotion, resolveWebChoiceStateMotion, type WebChoiceButtonEffectState, type WebChoiceButtonStateMotion, type WebChoiceStateMotion } from "@world-studio/project-domain";
import type { ChoiceInteractionState } from "./use-choice-interaction-state";
import type { LayoutConditionSignal } from "./use-layout-condition-signal";
import type { DynamicLayoutEmphasis } from "./use-layout-component-motion";

/** Quotas belong to each state, and count only after its animation really starts. */
export function useChoiceStateMotion(profile: WebChoiceStateMotion | WebChoiceButtonStateMotion | undefined, interaction: ChoiceInteractionState, index: number | undefined, eligible: boolean, buttonDisabled?:boolean): DynamicLayoutEmphasis | undefined {
  const winner = buttonDisabled === undefined?resolveWebChoiceStateMotion(profile as WebChoiceStateMotion|undefined,interaction,index):resolveWebChoiceButtonStateMotion(profile as WebChoiceButtonStateMotion|undefined,interaction,index ?? 0,buttonDisabled), configKey = JSON.stringify(profile ?? {});
  const memory = useRef({ key: "", owner: "", eligible: false, played: new Set<WebChoiceButtonEffectState>() });
  const [signal, setSignal] = useState<LayoutConditionSignal & { identity: string; slot: string }>({ matched: false, request: null, identity: "", slot: "" });
  const ownerKey = winner ? `${winner.state}:${winner.owner}` : "";
  const identity = JSON.stringify([configKey, ownerKey, eligible]);
  const slot = JSON.stringify([configKey, winner?.state, eligible]);
  useLayoutEffect(() => {
    let previous = memory.current;
    const reset = previous.key !== configKey;
    if (reset) previous = { key: configKey, owner: "", eligible: false, played: new Set() };
    const changed = previous.owner !== ownerKey, row = winner?.row, state = winner?.state;
    const rising = !!row?.cue && eligible && (changed || !previous.eligible && (!state || !previous.played.has(state) || !!row.cue.loop));
    const fire = rising && !!state && (row!.replay === "each" || !previous.played.has(state) || !!row!.cue?.loop && !previous.eligible);
    memory.current = { ...previous, key: configKey, owner: ownerKey, eligible };
    setSignal(current => {
      if ((reset || changed || !eligible) && current.request) current.request.consumed = true;
      const request = fire ? { consumed: false, onPlay: () => { if (memory.current.key === configKey && memory.current.owner === ownerKey) memory.current.played.add(state!); } } : reset || changed || !eligible ? null : current.request;
      const matched = !!row?.cue && eligible, resumeLoop = matched && !!row?.cue?.loop;
      return current.identity === identity && current.matched === matched && current.request === request && current.resumeLoop === resumeLoop ? current : { matched, request, resumeLoop, identity, slot };
    });
  }, [configKey, ownerKey, eligible]);
  if (!profile?.enabled) return undefined;
  return { key: winner?.state ?? "none", cue: winner?.row.cue, retrigger: winner?.row.retrigger ?? "restart", signal: signal.slot === slot ? signal : { matched: false, request: null } };
}
