import { useState } from "react";
import type { WebReadingEffectPreset, WebReadingReveal } from "@world-studio/project-domain";

export interface ReadingTimingSnapshot { readonly value: WebReadingReveal; readonly library: readonly WebReadingEffectPreset[]; readonly composition?: { readonly text: string; readonly selection: readonly string[] }; }
export function readingTimingEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => readingTimingEqual(item, b[i]));
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => Object.hasOwn(b, key) && readingTimingEqual(Reflect.get(a, key), Reflect.get(b, key)));
}
const equal = readingTimingEqual;
export function useReadingTimingHistory(initial: ReadingTimingSnapshot) {
  const [state, setState] = useState(() => ({ current: structuredClone(initial), past: [] as ReadingTimingSnapshot[], future: [] as ReadingTimingSnapshot[] }));
  return {
    current: state.current, canUndo: !!state.past.length, canRedo: !!state.future.length,
    update: (next: ReadingTimingSnapshot, record = true) => setState(current => equal(current.current, next) ? current : { current: next, past: record ? [...current.past, current.current].slice(-40) : current.past, future: record ? [] : current.future }),
    finishGesture: (basis: ReadingTimingSnapshot) => setState(current => equal(basis, current.current) ? current : { ...current, past: [...current.past, basis].slice(-40), future: [] }),
    undo: () => setState(current => current.past.length ? { current: current.past.at(-1)!, past: current.past.slice(0, -1), future: [current.current, ...current.future].slice(0, 40) } : current),
    redo: () => setState(current => current.future.length ? { current: current.future[0]!, past: [...current.past, current.current].slice(-40), future: current.future.slice(1) } : current)
  };
}
