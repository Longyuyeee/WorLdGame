import { useCallback, useRef, type ButtonHTMLAttributes, type RefObject } from "react";
import { offsetWebLayoutEntrance, type WebPlayerSkin, type WebLayoutComponentMotion, type WebReadingNativeMotionTarget, type WebReadingObject } from "@world-studio/project-domain";
import { DEFAULT_READING_MOTION_STATE, useReadingMotionSignal, type ReadingMotionState } from "./use-reading-motion-signal";
import type { ReadingObjectPreview } from "./player-reading-objects";
import { useLayoutComponentMotion, type DynamicLayoutEmphasis } from "./use-layout-component-motion";
import { useLayoutComponentExit } from "./use-layout-component-exit";
import type { LayoutConditionSignal } from "./use-layout-condition-signal";

export function useReadingObjectMotion(root: RefObject<HTMLElement | null>, target: WebReadingNativeMotionTarget, skin: WebPlayerSkin | undefined, preview: ReadingObjectPreview | undefined, enabled: boolean, identity: string = target, state: ReadingMotionState = DEFAULT_READING_MOTION_STATE, entranceDelay = 0, exitEnabled = true, nativeCondition?: { policy: { stop: "unmatch" | "keep"; retrigger: "restart" | "ignore" }; signal: LayoutConditionSignal }, dynamicEmphasis?: DynamicLayoutEmphasis, overrideObject?: WebReadingObject) {
  const object = overrideObject ?? skin?.readingObjects?.[target], motion = object?.motion, timing = object?.motionTiming;
  const ensemble=preview?.readingEnsemblePhase && ["dialogue","name","indicator"].includes(target);
  const request = ensemble && preview!.readingEnsemblePhase!=="emphasis"?{phase:preview!.readingEnsemblePhase!,serial:1}:preview?.target === target ? preview.motionPreview : undefined;
  const lineScoped=!!(skin?.readingLinePerformances?.length || skin?.readingSpeakerPerformances?.length) && ["dialogue","name","indicator"].includes(target),readingTiming=timing ?? (lineScoped?{when:"appear" as const,replay:"once" as const,stop:"keep" as const,retrigger:"restart" as const}:undefined);
  const bounded=!!timing?.until && timing.until!=="condition",dynamicReading=lineScoped || bounded;
  const signal = useReadingMotionSignal(readingTiming, state, enabled && !request, !!motion?.emphasis?.loop, JSON.stringify(motion?.emphasis ?? {}));
  const policy = nativeCondition?.policy ?? (timing && bounded?{...timing,stop:"unmatch" as const}:timing);
  const timed: WebLayoutComponentMotion | undefined = policy && motion?.emphasis ? { ...motion, emphasis: { ...motion.emphasis, trigger: "condition", condition: { target: "visible", mode: "each", initial: true }, stopOn: policy.stop === "unmatch" ? "unmatch" : "none", retrigger: policy.retrigger } } : motion;
  const effectiveDynamic=dynamicEmphasis ?? (dynamicReading?{key:JSON.stringify([readingTiming,motion?.emphasis,timing?.until==="next-line"?state.lineKey:timing?.until==="speaker-change"?state.speakerKey:null]),cue:timed?.emphasis,retrigger:readingTiming!.retrigger,signal:{...signal,matched:signal.matched || !bounded && readingTiming?.stop==="keep"}}:undefined);
  const active = effectiveDynamic && !request ? Object.fromEntries(Object.entries(timed ?? {}).filter(([phase]) => phase !== "emphasis")) as WebLayoutComponentMotion : timed;
  const adapted = entranceDelay && active?.entrance && (!request || ("includeEntranceOffset" in request && request.includeEntranceOffset)) ? { ...active, entrance: offsetWebLayoutEntrance(active.entrance,entranceDelay) } : active;
  useLayoutComponentExit(root, `reading:${target}:${identity}`, motion?.exit, enabled && exitEnabled && !ensemble && !request && !preview?.motionTest && !preview?.choiceMotionTest,!ensemble && target==="dialogue"?["name","indicator"].flatMap(target=>{const cue=skin?.readingObjects?.[target as "name"|"indicator"]?.motion?.exit;return cue?[{selector:`[data-reading-object="${target}"]`,cue}]:[];}):[]);
  useLayoutComponentMotion(root, adapted, enabled, "normal", false, false, request, nativeCondition?.signal ?? signal, request ? undefined : effectiveDynamic);
}

/** Owns the window lifecycle while preserving the original button and reading ref. */
export function PlayerReadingWindow({ skin, preview, motionEnabled, motionState, bindElement, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  skin: WebPlayerSkin | undefined; preview: ReadingObjectPreview | undefined; motionEnabled: boolean;
  motionState?: ReadingMotionState;
  bindElement: (element: HTMLButtonElement | null) => void | (() => void);
}) {
  const root = useRef<HTMLButtonElement | null>(null);
  useReadingObjectMotion(root, "dialogue", skin, preview, motionEnabled, "dialogue", motionState);
  const bind = useCallback((element: HTMLButtonElement | null) => {
    root.current = element;
    const release = bindElement(element);
    if (element) return () => { release?.(); root.current = null; };
  }, [bindElement]);
  return <button {...props} ref={bind}>{children}</button>;
}
