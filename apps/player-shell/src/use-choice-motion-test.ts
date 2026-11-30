import { useEffect, useRef, useState } from "react";
import type { ChoiceInteractionState } from "./use-choice-interaction-state";
export interface ChoiceMotionTest extends ChoiceInteractionState { readonly serial: number; }
export function isChoiceMotionTest(value: unknown): value is ChoiceMotionTest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return ["hovered","focused","current","serial"].every(key=>Object.hasOwn(row,key)) && Object.keys(row).every(key=>["hovered","focused","current","serial","pressed","disabled"].includes(key)) && ["hovered", "focused", "current",...["pressed","disabled"].filter(key=>Object.hasOwn(row,key))].every(key => row[key] === null || Number.isSafeInteger(row[key]) && Number(row[key]) >= 0 && Number(row[key]) <= 255) && Number.isSafeInteger(row.serial) && Number(row.serial) >= 1 && Number(row.serial) <= 1000000;
}
export function useChoiceMotionTest(initial: ChoiceMotionTest | undefined, token: string | undefined, projectId: string) {
  const latest = useRef(initial); latest.current = initial;
  const [live, setLive] = useState(initial);
  useEffect(() => { if (isChoiceMotionTest(initial)) setLive(initial); }, [JSON.stringify(initial)]);
  useEffect(() => {
    if (!latest.current || !token) return;
    let revision = 0;
    const receive = (event: MessageEvent) => {
      const message = event.data;
      if (event.source !== window.parent || message?.kind !== "world-choice-motion-test-set" || message.token !== token || message.projectId !== projectId || !Number.isSafeInteger(message.revision) || message.revision <= revision || !isChoiceMotionTest(message.value)) return;
      revision = message.revision; setLive(message.value);
    };
    window.addEventListener("message", receive);
    if (window.parent !== window) window.parent.postMessage({ kind: "world-choice-motion-test-ready", token, projectId }, "*");
    return () => window.removeEventListener("message", receive);
  }, [!!initial, token, projectId]);
  return initial && isChoiceMotionTest(live) ? live : undefined;
}
