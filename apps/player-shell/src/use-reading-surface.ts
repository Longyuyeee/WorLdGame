import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { matchingWebLayoutViewportRule, type WebLayoutViewportRule } from '@world-studio/project-domain';
import { hasUnreadBelow } from './player-reading';
import { ReadingPosition, type ReadingAnchor } from './reading-position';
export function useCompactReadingLayout(fittedFrame = false) {
  // At 720 × 405 the 16:9 frame still has room for the separate name and
  // action bands. A short window alone shouldn't replace them mid-sentence.
  return useReadingMediaQuery(fittedFrame
    ? '(max-width: 640px), (max-height: 480px) and (width < 720px), (height < 405px)'
    : '(max-width: 640px), (max-height: 480px)');
}
export function useReadingMediaQuery(query: string | null) {
  // The stage, native controls and authored viewport rules must read the same
  // breakpoint during a resize. A queued state update can paint the old skin first.
  const media = useMemo(() => query ? globalThis.matchMedia?.(query) : undefined, [query]);
  const subscribe = useMemo(() => (notify: () => void) => {
    if (!media) return () => {};
    media.addEventListener?.('change', notify);
    const unsubscribe = subscribeViewportResize(notify);
    return () => {
      unsubscribe();
      media?.removeEventListener?.('change', notify);
    };
  }, [media]);
  return useSyncExternalStore(subscribe, () => media?.matches ?? false, () => false);
}
// An embedded viewport can change after the browser dispatched its media
// events. Re-read all breakpoint snapshots in the pre-paint resize step too.
// These subscriptions return booleans or stable rules, not per-pixel state.
const resizeListeners = new Set<() => void>();
let viewportObserver: ResizeObserver | undefined;
function notifyViewportResize() {
  resizeListeners.forEach(listener => listener());
}
function subscribeViewportResize(listener: () => void) {
  resizeListeners.add(listener);
  if (resizeListeners.size === 1) {
    window.addEventListener('resize', notifyViewportResize);
    if (typeof ResizeObserver !== 'undefined') {
      viewportObserver = new ResizeObserver(notifyViewportResize);
      viewportObserver.observe(document.documentElement);
    }
  }
  return () => {
    resizeListeners.delete(listener);
    if (!resizeListeners.size) {
      window.removeEventListener('resize', notifyViewportResize);
      viewportObserver?.disconnect();
      viewportObserver = undefined;
    }
  };
}
const noViewportSubscription = () => () => {};
export function useReadingViewportRule(rules: readonly WebLayoutViewportRule[] | undefined) {
  return useSyncExternalStore(rules ? subscribeViewportResize : noViewportSubscription, () =>
    matchingWebLayoutViewportRule(rules, { width: window.innerWidth, height: window.innerHeight }), () => undefined);
}
export function useReadingSurface(identity: string, layoutRevision: unknown, inputEnabled = true) {
  const element = useRef<HTMLButtonElement | null>(null), previous = useRef('');
  const position = useRef<ReadingPosition | null>(null);
  const [unread, setUnread] = useState(false);
  const gesture = useRef<{ x: number; y: number; pointerId: number; released: boolean } | null>(null);
  // A press belongs to the paragraph and active surface where it began. A late
  // release must not consume the new paragraph after Auto, a load or host return.
  useLayoutEffect(() => { gesture.current = null; }, [identity, inputEnabled]);
  useEffect(() => {
    const cancel = () => { gesture.current = null; };
    window.addEventListener('blur', cancel); window.addEventListener('pagehide', cancel);
    return () => { window.removeEventListener('blur', cancel); window.removeEventListener('pagehide', cancel); };
  }, []);
  const updateUnread = () => setUnread(element.current !== null && hasUnreadBelow(element.current));
  const measure = () => { position.current?.scroll(); updateUnread(); };
  useLayoutEffect(() => {
    const current = element.current;
    if (!current) { position.current = null; setUnread(false); return; }
    if (previous.current !== identity || position.current?.element !== current) { position.current = new ReadingPosition(current); previous.current = identity; }
    else position.current.reflow(true);
    updateUnread();
    const reflow = () => { position.current?.reflow(); updateUnread(); };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(reflow) : null;
    observer?.observe(current);
    if (current.firstElementChild) observer?.observe(current.firstElementChild);
    const text = current.querySelector('.player-dialogue__text'); if (text) observer?.observe(text);
    // The observer sees the final text and box sizes before paint. Reading
    // clientWidth during window.resize would force layout of the old skin
    // before the responsive controls have switched to the new breakpoint.
    if (!observer) window.addEventListener('resize', reflow);
    return () => { observer?.disconnect(); window.removeEventListener('resize', reflow); };
  }, [identity, layoutRevision]);
  return { element, unread, measure, identity,
    pointerDown(event: { clientX: number; clientY: number; pointerId: number; isPrimary: boolean; button: number }) {
      if (!inputEnabled || event.isPrimary === false || event.button > 0) { gesture.current = null; return; }
      gesture.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, released: false };
    },
    pointerMove(event: { clientX: number; clientY: number; pointerId: number }) {
      const press = gesture.current;
      if (press && event.pointerId === press.pointerId && Math.abs(event.clientX - press.x) + Math.abs(event.clientY - press.y) > 10) gesture.current = null;
    },
    pointerUp(event: { pointerId: number }) {
      const press = gesture.current;
      if (press && event.pointerId === press.pointerId) press.released = true;
    },
    cancelPointer() { gesture.current = null; },
    acceptClick(detail: number) {
      const press = gesture.current; gesture.current = null;
      // Keyboard and assistive activation have no preceding pointer sequence.
      return inputEnabled && (detail === 0 || press?.released === true);
    },
    capture() { return previous.current === identity ? position.current?.snapshot() ?? null : null; },
    restore(anchor: ReadingAnchor) { if (previous.current !== identity || !position.current) return false; const restored = position.current.restore(anchor); updateUnread(); return restored; },
    nextPage() {
      const current = element.current;
      if (!current || !hasUnreadBelow(current)) return false;
      current.scrollTop += Math.max(40, current.clientHeight * .8);
      measure(); return true;
    }
  };
}
