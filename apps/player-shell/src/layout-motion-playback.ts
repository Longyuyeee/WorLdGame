import { webLayoutMotionSchedule, type WebLayoutMotionCue, type WebLayoutMotionPhase } from "@world-studio/project-domain";
import { composedLayoutMotionFrames, layoutMotionFrames } from "./layout-motion-frames";

/** A phase owns every child animation; cancelling it prevents subsequent loop cycles. */
export function startLayoutMotion(target: HTMLElement, cue: WebLayoutMotionCue, phase: WebLayoutMotionPhase, opacityScale = 1, exitSnapshot = false) {
  let cancelled = false;
  const active = new Map<Animation, boolean>();
  const opacity = Number.parseFloat(target.ownerDocument.defaultView?.getComputedStyle(target).opacity ?? ""), customOpacity = exitSnapshot ? opacityScale : Number.isFinite(opacity) ? opacity : 1;
  // Native containers own their appearance opacity on the animated element itself.
  const presetOpacity = !exitSnapshot && target.dataset.readingNativeMotion === "true" ? customOpacity : opacityScale;
  const frames = (rows: Keyframe[], custom = false) => rows.map(row => ({ ...row, ...((row.scale || row.rotate || /(?:scale|rotate)\(/u.test(String(row.transform ?? "")))?{transformOrigin:row.transformOrigin ?? "50% 50%"}:{}), ...(typeof row.opacity === "number" ? { opacity: row.opacity * (custom ? customOpacity : presetOpacity) } : {}) }));
  const cancelChildren = () => { for (const animation of active.keys()) animation.cancel(); active.clear(); };
  const cancel = () => { if (cancelled) return; cancelled = true; cancelChildren(); };
  const settle = () => { for (const [animation, hold] of active) if (!hold) { animation.cancel(); active.delete(animation); } return active.size > 0; };
  const cycle = (): Promise<void> => {
    try {
      if (!cue.mode) {
        const hold = cue.finish === "hold" || cue.finish === undefined && phase === "exit";
        const animation = target.animate(frames(layoutMotionFrames(cue), cue.preset === "custom"), { id: `layout-${phase}`, duration: cue.duration, delay: cue.delay, easing: cue.easing, iterations: phase === "emphasis" && cue.loop ? Infinity : cue.repeats, fill: hold ? exitSnapshot || phase !== "exit" ? "both" : "forwards" : "backwards" });
        active.set(animation, hold); return animation.finished.then(() => {});
      }
      const effects = webLayoutMotionSchedule(cue, phase).filter(row => row.start !== null);
      if (!effects.length) return Promise.resolve();
        let first = true;
        const pending: Promise<unknown>[] = [];
        // Create in list order so overlapping writes to the same property have a stable priority.
        for (const row of effects) {
          if (cancelled || target.ownerDocument.hidden) { cancelChildren(); return Promise.resolve(); }
          const effect = row.effect, delay = row.start!;
          const hold = effect.finish === "hold" || effect.finish === undefined && phase === "exit";
          const animation = target.animate(frames(composedLayoutMotionFrames(effect), effect.preset === "custom"), { id: `layout-${phase}:${effect.id}`, duration: effect.duration, delay, easing: effect.easing, iterations: effect.repeats, fill: hold ? first && phase !== "exit" ? "both" : "forwards" : first ? "backwards" : "none" });
          first = false;
          active.set(animation, hold); pending.push(animation.finished);
          // Observe immediately: a later animate() may throw before Promise.all is reached.
          void animation.finished.catch(() => {});
        }
        return Promise.all(pending).then(() => {
          if (cancelled || target.ownerDocument.hidden || phase !== "emphasis" || !cue.loop) return;
          cancelChildren(); return cycle();
        });
    } catch (error) { cancelChildren(); throw error; }
  };
  const finished = cycle().catch(error => { cancelChildren(); throw error; });
  return { finished, cancel, settle };
}
