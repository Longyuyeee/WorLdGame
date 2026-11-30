import { useEffect, useRef, useState } from "react";
import { isWebReadingObject, type WebReadingObject } from "@world-studio/project-domain";

export interface ReadingTimingPreview { readonly object: WebReadingObject; readonly sample: number | null; readonly replay: number; }
export function isReadingTimingPreview(value: unknown): value is ReadingTimingPreview {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Object.keys(row).length === 3 && isWebReadingObject(row.object, "text") && (row.sample === null || Number.isInteger(row.sample) && Number(row.sample) >= 0 && Number(row.sample) <= 30000) && Number.isSafeInteger(row.replay) && Number(row.replay) >= 0;
}
/** Transient renderer overrides, enabled only by the editor's initial payload. */
export function useReadingTimingPreview(initial: ReadingTimingPreview | undefined, token: string | undefined, projectId: string) {
  const initialRef = useRef(initial); initialRef.current = initial;
  const [state, setState] = useState(() => ({ value: initial, revision: 0 }));
  useEffect(() => {
    if (!initialRef.current || !token) return;
    let revision = 0;
    setState({ value: initialRef.current, revision: 0 });
    const receive = (event: MessageEvent) => {
      const message = event.data;
      if (event.source !== window.parent || message?.kind !== "world-reading-timing-set" || message.token !== token || message.projectId !== projectId || !Number.isSafeInteger(message.revision) || message.revision <= revision || !isReadingTimingPreview(message.value)) return;
      revision = message.revision;
      setState(current => ({ value: { ...message.value, object: JSON.stringify(current.value?.object) === JSON.stringify(message.value.object) ? current.value!.object : message.value.object }, revision }));
    };
    window.addEventListener("message", receive);
    if (window.parent !== window) window.parent.postMessage({ kind: "world-reading-timing-ready", token, projectId }, "*");
    return () => window.removeEventListener("message", receive);
  }, [!!initial, token, projectId]);
  return initial ? state : undefined;
}
