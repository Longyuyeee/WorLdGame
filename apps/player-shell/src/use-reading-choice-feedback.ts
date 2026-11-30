import { useCallback, useEffect, useRef, type RefObject } from "react";
import { resolveWebChoicePromptMotion,webChoiceBranchMotion,resolveWebChoiceOptionButtonStateMotion, resolveWebChoiceOptionMotion, webChoiceOptionMotion, webLayoutMotionCycleDuration, type WebChoiceOptionScope, type WebPlayerSkin, type WebLayoutComponentMotion, type WebLayoutMotionCue, type WebLayoutMotionPhase } from "@world-studio/project-domain";
import type { ReadingObjectPreview } from "./player-reading-objects";
import { startLayoutMotion } from "./layout-motion-playback";
import { layoutMotionPreviewCue } from "./layout-motion-preview";

/** Native choices share the component motion engine, while gameplay never waits for visual feedback. */
export function useReadingChoiceFeedback(root: RefObject<HTMLDivElement | null>, motion: WebLayoutComponentMotion | undefined, enabled: boolean, choiceKey: string, preview?: ReadingObjectPreview, options?: {skin:WebPlayerSkin|undefined;scopes:readonly (WebChoiceOptionScope|undefined)[]}) {
  const snapshots = useRef(new Set<() => void>());
  const motionKey = JSON.stringify([motion,options]), previewKey = JSON.stringify(preview);
  const optionMotion=(index:number,target:"choice"|"choiceNumber"="choice")=>options?resolveWebChoiceOptionMotion(options.skin?.readingObjects?.[target],target,options.scopes[index],options.skin?.motion.duration):target === "choice"?motion ?? {}:{};
  const promptObject=options?.skin?.readingObjects?.choicePrompt,promptScope=options?.scopes.find(Boolean),promptLocal=webChoiceBranchMotion(promptObject,promptScope);
  const customPrompt=Object.hasOwn(promptLocal?.phases ?? {},"exit") || !!promptObject?.motion?.exit;
  const promptExit=customPrompt?resolveWebChoicePromptMotion(promptObject,promptScope,options?.skin?.motion.duration).exit:motion?.exit;
  const independent=(index:number)=>!!resolveWebChoiceOptionButtonStateMotion(options?.skin?.readingObjects?.choice?.choiceButtonStateMotion,options?.skin?.readingObjects?.choice?.choiceOptionButtonStates,options?.scopes[index])?.enabled;
  const clearSnapshots = () => { for (const dispose of [...snapshots.current]) dispose(); };
  useEffect(() => {
    const document = root.current?.ownerDocument ?? globalThis.document;
    const hide = () => { if (document.hidden) clearSnapshots(); };
    document.addEventListener("visibilitychange", hide);
    if (!enabled) clearSnapshots();
    return () => { clearSnapshots(); document.removeEventListener("visibilitychange", hide); };
  }, [enabled]);
  useEffect(() => {
    const element = root.current;
    if (!element || !enabled || !element.animate) return;
    const document = element.ownerDocument;
    const active = new Map<HTMLElement, { animation: ReturnType<typeof startLayoutMotion>; phase: WebLayoutMotionPhase; held: boolean }>();
    let alive = true, pointer: HTMLElement | null = null, focused: HTMLElement | null = null, touch = false;
    const stop = (target: HTMLElement) => { active.get(target)?.animation.cancel(); active.delete(target); target.removeAttribute("data-reading-feedback"); };
    const stopAll = () => { for (const target of [...active.keys()]) stop(target); };
    const play = (target: HTMLElement, phase: WebLayoutMotionPhase, cue: WebLayoutMotionCue) => {
      if (!alive || document.hidden) return;
      stop(target);
      try {
        const animation = startLayoutMotion(target, cue, phase), entry = { animation, phase, held: false };
        active.set(target, entry); target.setAttribute("data-reading-feedback", phase);
        void animation.finished.then(() => {
          if (!alive || active.get(target) !== entry) return;
          if (animation.settle()) entry.held = true; else { active.delete(target); target.removeAttribute("data-reading-feedback"); }
        }).catch(() => { if (active.get(target) === entry) stop(target); });
      } catch { stop(target); }
    };
    const button = (target: EventTarget | null) => {
      const node = target instanceof Element ? target.closest<HTMLElement>('[data-reading-object="choice"]') : null;
      return node && element.contains(node) && !(node as HTMLButtonElement).disabled ? node : null;
    };
    const engage = (target: HTMLElement) => { if (!independent([...element.querySelectorAll<HTMLElement>('[data-reading-object="choice"]')].indexOf(target)) && motion?.hover && active.get(target)?.phase !== "click") play(target, "hover", motion.hover); };
    const disengage = (target: HTMLElement | null) => { if (target && target !== pointer && target !== focused && active.get(target)?.phase === "hover") stop(target); };
    const over = (event: PointerEvent) => { if (event.pointerType === "touch") return; const target = button(event.target); if (target === pointer) return; const previous = pointer; pointer = target; disengage(previous); if (target && target !== focused) engage(target); };
    const out = (event: PointerEvent) => { const next = button(event.relatedTarget); if (next === pointer) return; const previous = pointer; pointer = next; disengage(previous); };
    const focus = (event: FocusEvent) => { const target = button(event.target), previous = focused; focused = target; disengage(previous); if (target && target !== pointer && !touch) engage(target); };
    const blur = (event: FocusEvent) => { const previous = focused; focused = button(event.relatedTarget); disengage(previous); };
    const down = (event: PointerEvent) => { touch = event.pointerType === "touch"; };
    const keyboard = () => { touch = false; };
    const click = (event: MouseEvent) => { const target = button(event.target),cue=target?optionMotion([...element.querySelectorAll<HTMLElement>('[data-reading-object="choice"]')].indexOf(target)).click:undefined; if (target && cue && !(cue.retrigger === "ignore" && active.get(target)?.phase === "click" && !active.get(target)?.held)) play(target, "click", cue); };
    const hide = () => { if (document.hidden) { pointer = null; focused = null; stopAll(); } };
    const demonstration = preview?.choiceEnsemblePhase === "exit" || !!preview?.choiceMotionTest || preview?.target === "choice" && (preview.state !== "normal" || !!preview.motionPreview);
    if(preview?.choiceEnsemblePhase === "exit") {
      const prompt=element.querySelector<HTMLElement>('[data-reading-object="choicePrompt"]');if(prompt && promptExit)play(prompt,"exit",promptExit);
      [...element.querySelectorAll<HTMLElement>('[data-reading-object="choice"]')].forEach((target,index)=>{const cue=optionMotion(index).exit,number=target.querySelector<HTMLElement>('[data-reading-object="choiceNumber"]'),numberCue=optionMotion(index,"choiceNumber").exit;if(cue)play(target,"exit",cue);if(number && numberCue)play(number,"exit",numberCue);});
    } else if (preview?.choiceMotionTest) {
      const indices = new Set([preview.choiceMotionTest.hovered, preview.choiceMotionTest.focused]);
      if (motion?.hover) [...element.querySelectorAll<HTMLElement>('[data-reading-object="choice"]')].forEach((target,index)=>{if(indices.has(index) && !independent(index))play(target,"hover",motion.hover!);});
    } else if (demonstration) {
      const request = preview.motionPreview, phase = request?.phase ?? (preview.state === "hover" ? "hover" : preview.state === "pressed" ? "click" : undefined);
      const cue = phase ? motion?.[phase] : undefined, selected = cue && request ? layoutMotionPreviewCue(cue, request) : cue;
      if(request && request.phase !== "entrance" && preview.motionInstance !== undefined){const index=preview.motionInstance,target=element.querySelectorAll<HTMLElement>('[data-reading-object="choice"]')[index],cue=optionMotion(index)[request.phase],selectedCue=cue?layoutMotionPreviewCue(cue,request):undefined;if(target && selectedCue)play(target,request.phase,selectedCue);}
      else if (phase && phase !== "entrance" && selected) {
        if (phase === "exit") play(element, phase, selected);
        else for (const target of element.querySelectorAll<HTMLElement>('[data-reading-object="choice"]')) play(target, phase, selected!);
      }
    } else {
      element.addEventListener("pointerover", over); element.addEventListener("pointerout", out); element.addEventListener("pointerdown", down);
      element.addEventListener("focusin", focus); element.addEventListener("focusout", blur); element.addEventListener("click", click);
      document.addEventListener("keydown", keyboard, true);
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      alive = false; stopAll();
      element.removeEventListener("pointerover", over); element.removeEventListener("pointerout", out); element.removeEventListener("pointerdown", down);
      element.removeEventListener("focusin", focus); element.removeEventListener("focusout", blur); element.removeEventListener("click", click);
      document.removeEventListener("keydown", keyboard, true); document.removeEventListener("visibilitychange", hide);
    };
  }, [root, enabled, choiceKey, motionKey, previewKey]);

  return useCallback((index: number) => {
    const source = root.current, surface = source?.closest<HTMLElement>(".player-choice-surface"), shell = source?.closest<HTMLElement>(".player-shell");
    const customized=customPrompt || options?.scopes.some(scope=>{const button=webChoiceOptionMotion(options.skin?.readingObjects?.choice,scope),number=webChoiceOptionMotion(options.skin?.readingObjects?.choiceNumber,scope);return button && ["click","exit"].some(phase=>Object.hasOwn(button.phases,phase)) || number && Object.hasOwn(number.phases,"exit");});
    const clickCue=optionMotion(index).click;
    const buttonMotions=(options?.scopes ?? []).map((_,position)=>optionMotion(position)),numberMotions=(options?.scopes ?? []).map((_,position)=>optionMotion(position,"choiceNumber"));
    if (!source || !surface || !shell || !enabled || !source.animate || source.ownerDocument.hidden || !clickCue && !motion?.exit && !promptExit && !(customized && [...buttonMotions,...numberMotions].some(row=>row.exit))) return;
    // At most two noninteractive visual layers may survive fast successive choices.
    if (snapshots.current.size >= 2) snapshots.current.values().next().value?.();
    const layer = surface.cloneNode(false) as HTMLElement, clone = source.cloneNode(true) as HTMLElement;
    const box = surface.getBoundingClientRect(), outer = shell.getBoundingClientRect(), content = source.getBoundingClientRect();
    layer.classList.add("player-choice-exit-layer"); layer.inert = true; layer.setAttribute("aria-hidden", "true"); layer.removeAttribute("id");
    Object.assign(layer.style, { left: `${box.left - outer.left - shell.clientLeft}px`, top: `${box.top - outer.top - shell.clientTop}px`, width: `${box.width}px`, height: `${box.height}px`, right: "auto", bottom: "auto", padding: "0px" });
    clone.removeAttribute("id"); clone.removeAttribute("aria-labelledby"); clone.removeAttribute("inert");
    Object.assign(clone.style, { position: "absolute", left: `${content.left - box.left}px`, top: `${content.top - box.top}px`, width: `${content.width}px`, height: `${content.height}px`, margin: "0px" });
    for (const node of clone.querySelectorAll<HTMLElement>("*")) {
      node.removeAttribute("id"); node.removeAttribute("data-reading-entrance"); node.removeAttribute("data-reading-edit-selected"); node.removeAttribute("data-reading-feedback"); node.removeAttribute("data-reading-preview-state");
      node.style.animation="none";
    }
    const buttons = [...clone.querySelectorAll<HTMLButtonElement>('[data-reading-object="choice"]')], selected = buttons[index];
    if (!selected) return;
    const prompt=clone.querySelector<HTMLElement>('[data-reading-object="choicePrompt"]');
    if(customized && prompt && !promptExit && !customPrompt)prompt.style.visibility="hidden";
    buttons.forEach((node, position) => { node.classList.toggle("is-selected", position === index); if (position !== index) node.style.opacity = ".35"; });
    layer.append(clone); shell.append(layer);
    const animations = new Set<ReturnType<typeof startLayoutMotion>>(); let alive = true;
    const dispose = () => { if (!alive) return; alive = false; clearTimeout(timer); animations.forEach(animation => animation.cancel()); layer.remove(); snapshots.current.delete(dispose); };
    const exitDuration=customized?Math.max(promptExit?webLayoutMotionCycleDuration(promptExit,"exit"):0,...[...buttonMotions,...numberMotions].map(row=>row.exit?webLayoutMotionCycleDuration(row.exit,"exit"):0)):motion?.exit?webLayoutMotionCycleDuration(motion.exit,"exit"):0;
    const deadline = (clickCue ? webLayoutMotionCycleDuration(clickCue, "click") : 0) + exitDuration + 200;
    const timer = setTimeout(dispose, deadline); snapshots.current.add(dispose);
    const play = async (target: HTMLElement, cue: WebLayoutMotionCue, phase: WebLayoutMotionPhase) => {
      const animation = startLayoutMotion(target, cue, phase, 1, true); animations.add(animation); await animation.finished; if (alive) animation.settle();
    };
    void (async () => { try {
      if(clickCue)await play(selected,clickCue,"click");
      if(alive && customized)await Promise.all([...(prompt && promptExit?[play(prompt,promptExit,"exit")]:[]),...buttons.flatMap((target,position)=>{const tasks:Promise<void>[]=[],cue=buttonMotions[position]?.exit,number=target.querySelector<HTMLElement>('[data-reading-object="choiceNumber"]'),numberCue=numberMotions[position]?.exit;if(cue)tasks.push(play(target,cue,"exit"));if(number && numberCue)tasks.push(play(number,numberCue,"exit"));return tasks;})]);
      else if(alive && motion?.exit)await play(clone,motion.exit,"exit");
    } catch { /* Visual failure must never affect the committed branch. */ } finally { dispose(); } })();
  }, [enabled, motionKey, root]);
}
