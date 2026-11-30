import { useLayoutEffect, useRef, type RefObject } from "react";
import type { WebLayoutMotionCue } from "@world-studio/project-domain";
import { startLayoutMotion } from "./layout-motion-playback";
import { webLayoutMotionCycleDuration } from "@world-studio/project-domain";

export interface LayoutChildExit {readonly selector:string;readonly cue:WebLayoutMotionCue;}
interface ExitHost { live: Map<string, symbol>; exits: Map<string, () => void>; captured: WeakSet<HTMLElement>; ancestors: Map<string, readonly HTMLElement[]>; }
const hosts = new WeakMap<HTMLElement, ExitHost>();

function available(shell: HTMLElement) {
  return shell.isConnected && !shell.ownerDocument.hidden && shell.dataset.effectiveReduceMotion !== "true" && shell.dataset.editorLayoutMotionPaused !== "true" && shell.dataset.hostActivity !== "suspended";
}

/** Capture before React removes the node. The copy has no React handlers or game state. */
function leave(element: HTMLElement, shell: HTMLElement, host: ExitHost, key: string, cue: WebLayoutMotionCue, children:readonly LayoutChildExit[]) {
  if (!available(shell) || !element.animate) return;
  // A native window snapshot already contains its name and continue indicator.
  for (let parent = element.parentElement; parent && parent !== shell; parent = parent.parentElement) if (host.captured.has(parent)) return;
  const document = element.ownerDocument, window = document.defaultView!, rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height || window.getComputedStyle(element).visibility === "hidden") return;
  host.captured.add(element);
  // A window may leave while a previously replaced child is still fading out.
  for (const [exitKey, parents] of host.ancestors) if (parents.includes(element)) host.exits.get(exitKey)?.();
  const layer = document.createElement("div"), copy = element.cloneNode(true) as HTMLElement;
  layer.setAttribute("data-layout-exit-layer", ""); layer.setAttribute("aria-hidden", "true"); layer.setAttribute("inert", "");
  Object.assign(layer.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden", zIndex: "16" });
  const originals = [element, ...element.querySelectorAll<HTMLElement>("*")], copies = [copy, ...copy.querySelectorAll<HTMLElement>("*")];
  originals.forEach((original, index) => {
    const target = copies[index]!, computed = window.getComputedStyle(original);
    for (const property of Array.from(computed)) target.style.setProperty(property, computed.getPropertyValue(property));
    target.removeAttribute("id"); target.removeAttribute("data-layout-component"); target.removeAttribute("autofocus");
    target.removeAttribute("data-layout-motion-playing"); target.removeAttribute("data-layout-motion-background"); target.removeAttribute("data-layout-motion-feedback");
    target.removeAttribute("data-layout-motion-held");
    target.style.setProperty("pointer-events", "none", "important"); target.style.animation = "none"; target.style.transition = "none";
    if (target.matches("button,[tabindex]")) target.tabIndex = -1;
  });
  copy.setAttribute("data-layout-exit", key); copy.setAttribute("data-layout-motion-playing", "exit");
  layer.append(copy); shell.append(layer);
  const bounds = layer.getBoundingClientRect(), scaleX = layer.clientWidth ? bounds.width / layer.clientWidth : 1, scaleY = layer.clientHeight ? bounds.height / layer.clientHeight : 1;
  Object.assign(copy.style, { position: "absolute", left: `${(rect.left - bounds.left) / scaleX}px`, top: `${(rect.top - bounds.top) / scaleY}px`, right: "auto", bottom: "auto", margin: "0", width: `${rect.width / scaleX}px`, height: `${rect.height / scaleY}px`, transform: "none", translate: "none", rotate: "none", scale: "none" });
  const animations:ReturnType<typeof startLayoutMotion>[]=[];let timer: ReturnType<typeof setTimeout> | undefined, disposed = false;
  const observer = new MutationObserver(() => { if (!available(shell)) dispose(); });
  const dispose = () => {
    if (disposed) return; disposed = true;
    if (timer !== undefined) clearTimeout(timer);
    observer.disconnect(); document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("resize", dispose); document.removeEventListener("scroll", dispose, true);
    animations.forEach(animation=>animation.cancel()); layer.remove(); if (host.exits.get(key) === dispose) { host.exits.delete(key); host.ancestors.delete(key); }
  };
  const visibility = () => { if (document.hidden) dispose(); };
  host.exits.get(key)?.(); host.exits.set(key, dispose);
  const parents: HTMLElement[] = []; for (let parent = element.parentElement; parent && parent !== shell; parent = parent.parentElement) parents.push(parent);
  host.ancestors.set(key, parents);
  observer.observe(document, { childList: true, subtree: true });
  observer.observe(shell, { attributes: true, attributeFilter: ["data-effective-reduce-motion", "data-editor-layout-motion-paused", "data-host-activity"] });
  document.addEventListener("visibilitychange", visibility); window.addEventListener("resize", dispose); document.addEventListener("scroll", dispose, true);
  try {
    const opacity = Number(copy.style.opacity || 1);
    animations.push(startLayoutMotion(copy, cue, "exit", opacity, true));
    for(const child of children){const target=copy.querySelector<HTMLElement>(child.selector);if(target && target.style.visibility!=="hidden" && target.style.display!=="none" && !target.hidden)animations.push(startLayoutMotion(target,child.cue,"exit",Number(target.style.opacity || 1),true));}
    void Promise.all(animations.map(animation=>animation.finished)).then(dispose,dispose);
    // A suspended or incomplete browser animation must never retain a copy indefinitely.
    timer = setTimeout(dispose, Math.max(webLayoutMotionCycleDuration(cue, "exit"),...children.map(child=>webLayoutMotionCycleDuration(child.cue,"exit"))) + 100);
  } catch { dispose(); }
}

export function useLayoutComponentExit(root: RefObject<HTMLElement | null>, key: string, cue: WebLayoutMotionCue | undefined, enabled: boolean,children:readonly LayoutChildExit[]=[]) {
  const latest = useRef({ cue, enabled,children }); latest.current = { cue, enabled,children };
  useLayoutEffect(() => {
    const element = root.current, shell = element?.closest<HTMLElement>(".player-shell");
    if (!element || !shell) return;
    let host = hosts.get(shell);
    if (!host) { host = { live: new Map(), exits: new Map(), captured: new WeakSet(), ancestors: new Map() }; hosts.set(shell, host); }
    host.captured.delete(element);
    const token = Symbol(key); host.exits.get(key)?.(); host.live.set(key, token);
    return () => {
      if (host.live.get(key) !== token) return;
      host.live.delete(key);
      if (latest.current.enabled && latest.current.cue) leave(element, shell, host, key, latest.current.cue,latest.current.children);
    };
  }, [root, key]);
}
