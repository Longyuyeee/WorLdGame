import { useEffect, useRef, type RefObject } from "react";
import type { WebLayoutComponentMotion, WebLayoutMotionCue, WebLayoutMotionPhase, WebLayoutVisualState } from "@world-studio/project-domain";
import { startLayoutMotion } from "./layout-motion-playback";
export { layoutMotionFrames } from "./layout-motion-frames";
import { webLayoutEmphasisPolicy } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "./layout-component-appearance";
import { layoutMotionPreviewCue } from "./layout-motion-preview";
import type { LayoutConditionSignal } from "./use-layout-condition-signal";

export interface DynamicLayoutEmphasis { readonly key: string; readonly cue: WebLayoutMotionCue | undefined; readonly retrigger: "restart" | "ignore"; readonly signal: LayoutConditionSignal; }

/** Visual feedback never awaits or dispatches a game action. */
export function useLayoutComponentMotion(root: RefObject<HTMLElement | null>, motion: WebLayoutComponentMotion | undefined, enabled: boolean, previewState: WebLayoutVisualState, previewExit = false, previewEmphasis = false, motionPreview?: LayoutMotionPreview, conditionSignal?: LayoutConditionSignal, dynamicEmphasis?: DynamicLayoutEmphasis) {
  const key = JSON.stringify(motion ?? {});
  const previewKey = JSON.stringify(motionPreview ?? {});
  const conditionLatest = useRef(conditionSignal); conditionLatest.current = conditionSignal;
  const dynamicLatest = useRef(dynamicEmphasis); dynamicLatest.current = dynamicEmphasis;
  const dynamicKey = JSON.stringify(dynamicEmphasis ? [dynamicEmphasis.key, dynamicEmphasis.cue, dynamicEmphasis.retrigger] : null);
  const conditionSync = useRef<(() => void) | null>(null);
  useEffect(() => {
    const element = root.current;
    if (!element || !enabled || !motion || !element.animate) return;
    const document = element.ownerDocument, button = element instanceof HTMLButtonElement ? element : element.querySelector("button"), continuous = !!motion.emphasis?.loop;
    const policy = webLayoutEmphasisPolicy(motion.emphasis), demonstration = previewExit || previewEmphasis || !!motionPreview;
    const layered = continuous || !!motion.emphasis && ["trigger", "stopOn", "retrigger"].some(field => Object.hasOwn(motion.emphasis!, field));
    type Channel = "background" | "feedback";
    const active: Record<Channel, { animation: ReturnType<typeof startLayoutMotion>; phase: WebLayoutMotionPhase } | null> = { background: null, feedback: null };
    const held = new Map<WebLayoutMotionPhase, ReturnType<typeof startLayoutMotion>>();
    let alive = true, pointer = false, focused = false, touch = false, stopped = false, entranceReady = false, conditionPlayed = false, activeDynamicKey = "";
    const status = () => {
      for (const channel of ["background", "feedback"] as const) {
        const phase = active[channel]?.phase;
        if (phase) element.setAttribute(`data-layout-motion-${channel}`, phase); else element.removeAttribute(`data-layout-motion-${channel}`);
      }
      const phase = active.feedback?.phase ?? active.background?.phase;
      if (phase) element.setAttribute("data-layout-motion-playing", phase); else element.removeAttribute("data-layout-motion-playing");
      if (held.size) element.setAttribute("data-layout-motion-held", [...held.keys()].join(" ")); else element.removeAttribute("data-layout-motion-held");
    };
    const release = (phase: WebLayoutMotionPhase) => { held.get(phase)?.cancel(); held.delete(phase); status(); };
    const stop = (channel: Channel) => { const previous = active[channel]; active[channel] = null; previous?.animation.cancel(); status(); };
    const stopAll = () => { stop("feedback"); stop("background"); for (const animation of held.values()) animation.cancel(); held.clear(); status(); };
    const play = async (phase: WebLayoutMotionPhase, cue: WebLayoutMotionCue): Promise<boolean> => {
      if (!alive || document.hidden) return false;
      const feedback = phase === "hover" || phase === "click", channel: Channel = feedback ? "feedback" : "background";
      if (feedback && !layered) stop("background");
      stop(channel);
      release(phase);
      let animation: ReturnType<typeof startLayoutMotion> | undefined;
      try {
        animation = startLayoutMotion(feedback && button ? button : element, cue, phase);
        active[channel] = { animation, phase }; status();
        await animation.finished;
        if (!alive || active[channel]?.animation !== animation) return false;
        if (phase !== "exit") {
          if (animation.settle()) held.set(phase, animation);
          active[channel] = null; status();
        }
        return true;
      } catch { if (animation && active[channel]?.animation === animation) stop(channel); return false; }
    };
    const beginEmphasis = () => { if (motion.emphasis) { stopped = false; void play("emphasis", motion.emphasis); } };
    const endEmphasis = () => { stopped = true; stop("background"); release("emphasis"); };
    const conditional = policy.trigger === "condition" && !!motion.emphasis?.condition;
    const syncCondition = () => {
      const dynamic = dynamicLatest.current;
      if (dynamic && !demonstration && previewState === "normal") {
        const identity = JSON.stringify([dynamic.key, dynamic.cue, dynamic.retrigger]);
        if (identity !== activeDynamicKey) {
          if (active.background?.phase === "emphasis") stop("background");
          release("emphasis"); activeDynamicKey = identity; conditionPlayed = false;
        }
        if (!dynamic.signal.matched || !dynamic.cue) { if (active.background?.phase === "emphasis" || held.has("emphasis")) endEmphasis(); return; }
        const request = dynamic.signal.request;
        if (!entranceReady || !request || request.consumed) return;
        request.consumed = true;
        if (document.hidden || active.background?.phase === "emphasis" && dynamic.retrigger === "ignore") return;
        request.onPlay?.(); conditionPlayed = true; stopped = false;
        void play("emphasis", dynamic.cue); return;
      }
      if (!conditional || demonstration || previewState !== "normal") return;
      const signal = conditionLatest.current, cue = motion.emphasis!, whileMatched = cue.condition!.mode === "while";
      if (!signal?.matched) { if ((whileMatched || policy.stopOn === "unmatch") && (active.background?.phase === "emphasis" || held.has("emphasis"))) endEmphasis(); return; }
      const request = signal.request;
      if (!request || request.consumed || !entranceReady) return;
      request.consumed = true;
      if (document.hidden || active.background?.phase === "emphasis" && policy.retrigger === "ignore") return;
      request.onPlay?.();
      conditionPlayed = true; stopped = false;
      void play("emphasis", whileMatched ? { ...cue, loop: true } : cue);
    };
    conditionSync.current = syncCondition;
    const hover = () => { if (motion.hover && previewState === "normal" && active.feedback?.phase !== "click") void play("hover", motion.hover); };
    const engage = () => { if (policy.trigger === "hover") beginEmphasis(); hover(); };
    const disengage = () => { if (active.feedback?.phase === "hover") stop("feedback"); release("hover"); if (policy.stopOn === "leave") endEmphasis(); };
    const enter = (event: PointerEvent) => { if (event.pointerType === "touch") return; touch = false; if (!pointer && !focused) engage(); pointer = true; };
    const leave = () => { pointer = false; if (!focused) disengage(); };
    const focus = () => { if (touch) return; if (!pointer && !focused) engage(); focused = true; };
    const blur = () => { focused = false; if (!pointer) disengage(); };
    const click = () => {
      if (previewState !== "normal" || !button || button.disabled || button.getAttribute("aria-disabled") === "true") return;
      if (motion.emphasis && policy.stopOn === "click") endEmphasis();
      else if (motion.emphasis && policy.trigger === "click") {
        const playing = active.background?.phase === "emphasis";
        if ((playing || held.has("emphasis")) && policy.retrigger === "toggle") endEmphasis();
        else if (!playing || policy.retrigger !== "ignore") beginEmphasis();
      }
      if (active.feedback?.phase === "click" && motion.click?.retrigger === "ignore") return;
      stop("feedback"); if (!layered) stop("background");
      if (motion.click) void play("click", motion.click);
    };
    const visibility = () => {
      if (document.hidden) { pointer = false; focused = false; stopAll(); }
      else if (!demonstration && dynamicLatest.current) {
        const dynamic = dynamicLatest.current;
        if (conditionPlayed && dynamic.signal.resumeLoop && dynamic.signal.matched && dynamic.cue && previewState === "normal") void play("emphasis", dynamic.cue);
      }
      else if (!demonstration && !stopped && policy.trigger === "appear" && continuous && motion.emphasis && previewState === "normal") beginEmphasis();
      else if (!demonstration && conditional && conditionPlayed && (motion.emphasis?.condition?.mode === "while" || conditionLatest.current?.resumeLoop) && conditionLatest.current?.matched && previewState === "normal") void play("emphasis", { ...motion.emphasis!, loop: true });
    };
    const down = (event: PointerEvent) => { touch = event.pointerType === "touch"; };
    const keyboard = () => { touch = false; };
    const run = async () => {
      if (motionPreview) {
        const cue = motion[motionPreview.phase];
        if (!cue) return;
        const selected = layoutMotionPreviewCue(cue, motionPreview);
        if (selected) await play(motionPreview.phase, selected);
        return;
      }
      if (previewExit) { if (motion.exit) await play("exit", motion.exit); return; }
      if (previewEmphasis) { if (motion.emphasis) await play("emphasis", motion.emphasis); return; }
      if (previewState === "hover") { if (motion.hover) await play("hover", motion.hover); return; }
      if (previewState === "pressed") { if (motion.click) await play("click", motion.click); return; }
      if (previewState !== "normal") return;
      const entered = !motion.entrance || await play("entrance", motion.entrance);
      entranceReady = true; syncCondition();
      if (!entered) return;
      if (!stopped && policy.trigger === "appear" && motion.emphasis) await play("emphasis", motion.emphasis);
    };
    void run();
    if (button && !demonstration && previewState === "normal") {
      element.addEventListener("pointerenter", enter); element.addEventListener("pointerleave", leave);
      element.addEventListener("focusin", focus); element.addEventListener("focusout", blur); element.addEventListener("click", click);
      element.addEventListener("pointerdown", down); document.addEventListener("keydown", keyboard, true);
    }
    document.addEventListener("visibilitychange", visibility);
    return () => {
      alive = false; stopAll();
      if (conditionSync.current === syncCondition) conditionSync.current = null;
      element.removeEventListener("pointerenter", enter); element.removeEventListener("pointerleave", leave);
      element.removeEventListener("focusin", focus); element.removeEventListener("focusout", blur); element.removeEventListener("click", click);
      element.removeEventListener("pointerdown", down); document.removeEventListener("keydown", keyboard, true); document.removeEventListener("visibilitychange", visibility);
    };
  }, [root, key, enabled, previewState, previewExit, previewEmphasis, previewKey, !!dynamicEmphasis]);
  useEffect(() => { conditionSync.current?.(); }, [conditionSignal, key, enabled, dynamicEmphasis?.signal, dynamicKey]);
}
