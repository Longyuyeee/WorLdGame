import { createContext, useCallback, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cycleHistoryPanelFocus as cyclePanelFocus } from "./history-panel-focus";

export function capturePlayerReturn(trigger: HTMLElement, host: HTMLElement) {
  const positions: { element: HTMLElement; top: number; left: number }[] = [];
  for (let element = trigger.parentElement; element; element = element.parentElement) {
    positions.push({ element, top: element.scrollTop, left: element.scrollLeft });
  }
  const resolve = (element: HTMLElement) => {
    if (element.isConnected) return element;
    const id = element.dataset.layoutContainer;
    if (id) return Array.from(host.querySelectorAll<HTMLElement>("[data-layout-container]"))
      .find(node => node.dataset.layoutContainer === id);
  };
  const restoreScroll = () => {
    for (const { element, top, left } of positions) {
      const target = resolve(element);
      if (!target) continue;
      if (target.scrollTop !== top) target.scrollTop = top;
      if (target.scrollLeft !== left) target.scrollLeft = left;
    }
  };
  const focusContainer = () => positions.some(({ element }) => {
    if (!element.hasAttribute("data-layout-container")) return false;
    const target = resolve(element);
    return target?.tabIndex === 0 && focusVisiblePlayerReturn(target, host, restoreScroll);
  });
  return { restoreScroll, focusContainer };
}

export function focusPlayerReturn(node: HTMLElement | null | undefined) {
  if (!node?.isConnected || node.matches(':disabled') || node.closest('[hidden], [inert]')) return false;
  node.focus({ preventScroll: true });
  return node.ownerDocument.activeElement === node;
}

function revealPlayerReturn(node: HTMLElement, host: HTMLElement) {
  const view = node.ownerDocument.defaultView;
  if (!view || !host.contains(node)) return false;
  let { left, right, top, bottom } = node.getBoundingClientRect();
  const viewport = node.ownerDocument.documentElement;
  if (right <= left || bottom <= top) return viewport.getBoundingClientRect().width === 0;
  for (let parent = node.parentElement; parent && host.contains(parent); parent = parent.parentElement) {
    const box = parent.getBoundingClientRect();
    const innerLeft = box.left + parent.clientLeft, innerTop = box.top + parent.clientTop;
    const innerRight = innerLeft + parent.clientWidth, innerBottom = innerTop + parent.clientHeight;
    const { overflowX, overflowY } = view.getComputedStyle(parent);
    if (parent.clientWidth > 0) {
      if (overflowX === "auto" || overflowX === "scroll") {
        const saved = parent.scrollLeft;
        if (left >= innerRight) parent.scrollLeft += left - innerLeft;
        else if (right <= innerLeft) parent.scrollLeft += right - innerRight;
        left -= parent.scrollLeft - saved;
        right -= parent.scrollLeft - saved;
      }
      if (overflowX && overflowX !== "visible") {
        left = Math.max(left, innerLeft);
        right = Math.min(right, innerRight);
      }
    }
    if (parent.clientHeight > 0) {
      if (overflowY === "auto" || overflowY === "scroll") {
        const saved = parent.scrollTop;
        if (top >= innerBottom) parent.scrollTop += top - innerTop;
        else if (bottom <= innerTop) parent.scrollTop += bottom - innerBottom;
        top -= parent.scrollTop - saved;
        bottom -= parent.scrollTop - saved;
      }
      // Outer containers can only reveal the part that survived inner clipping.
      if (overflowY && overflowY !== "visible") {
        top = Math.max(top, innerTop);
        bottom = Math.min(bottom, innerBottom);
      }
    }
    if (right <= left || bottom <= top) return false;
  }
  if (viewport.clientWidth) {
    left = Math.max(left, 0);
    right = Math.min(right, viewport.clientWidth);
  }
  if (viewport.clientHeight) {
    top = Math.max(top, 0);
    bottom = Math.min(bottom, viewport.clientHeight);
  }
  return right > left && bottom > top;
}

export function focusVisiblePlayerReturn(node: HTMLElement | null | undefined, host: HTMLElement, restoreScroll: () => void) {
  if (!node || !host.contains(node) || !focusPlayerReturn(node)) return false;
  if (revealPlayerReturn(node, host)) return true;
  restoreScroll();
  return false;
}

interface ExcerptSource {
  id: string;
  text: string;
  name: string;
  fullContent?: ReactNode;
  richComponentId?: string | undefined;
  trigger: HTMLButtonElement;
  scrollAnchor?: HTMLButtonElement | undefined;
  returnFocus?: ((host: HTMLElement) => HTMLElement | null | undefined) | undefined;
}
type ReadingAnchor = { id: string; offset: number; height: number };
type GalleryPosition = { left: number; photo?: { id: string; offset: number; width: number } | undefined };
type StripSize = { width: number; limit: number };
type ReadingPosition = { top: number; anchor?: ReadingAnchor | undefined; galleries: ReadonlyMap<string, GalleryPosition> };
type OpenExcerpt = ExcerptSource & { host: HTMLElement; position?: ReadingPosition | undefined; returnPosition: ReturnType<typeof capturePlayerReturn> };
const galleryStrip = '[data-gallery-layout="strip"]';
const richBlocks = '[data-rich-block]';
const galleryPhotos = '[data-gallery-photo]';

function stripSize(strip: HTMLElement): StripSize {
  return { width: strip.clientWidth, limit: Math.max(0, strip.scrollWidth - strip.clientWidth) };
}

function sameStripSize(first: StripSize | undefined, second: StripSize) {
  return first?.width === second.width && first.limit === second.limit;
}

function readGalleryPhoto(strip: HTMLElement): GalleryPosition['photo'] {
  const start = strip.getBoundingClientRect().left + strip.clientLeft;
  for (const figure of strip.querySelectorAll<HTMLElement>(galleryPhotos)) {
    const { left, right, width } = figure.getBoundingClientRect();
    const id = figure.dataset.galleryPhoto;
    if (id && width > 0 && right > start + 1) return { id, offset: start - left, width };
  }
}

function resolveGalleryLeft(strip: HTMLElement, position: GalleryPosition) {
  const photo = position.photo;
  if (!photo) return position.left;
  const figure = Array.from(strip.querySelectorAll<HTMLElement>(galleryPhotos)).find(row => row.dataset.galleryPhoto === photo.id);
  const rect = figure?.getBoundingClientRect();
  if (!rect || rect.width <= 0) return position.left;
  const offset = photo.offset > 0 ? photo.offset * rect.width / photo.width : photo.offset;
  return strip.scrollLeft + rect.left - strip.getBoundingClientRect().left - strip.clientLeft + offset;
}

function bodyDimensions(body: HTMLElement) {
  return `${body.clientWidth}:${body.clientHeight}:${body.scrollHeight}`;
}

function readAnchor(body: HTMLElement): ReadingAnchor | undefined {
  const viewportTop = body.getBoundingClientRect().top + body.clientTop;
  for (const block of body.querySelectorAll<HTMLElement>(richBlocks)) {
    const { top, bottom, height } = block.getBoundingClientRect();
    const id = block.dataset.richBlock;
    if (id && height > 0 && bottom > viewportTop) return { id, offset: viewportTop - top, height };
  }
}

function resolveReadingTop(body: HTMLElement, top: number, anchor: ReadingAnchor | undefined) {
  if (anchor) {
    const block = Array.from(body.querySelectorAll<HTMLElement>(richBlocks)).find(row => row.dataset.richBlock === anchor.id);
    const rect = block?.getBoundingClientRect();
    if (rect && rect.height > 0) {
      const offset = anchor.offset > 0 ? anchor.offset * rect.height / anchor.height : anchor.offset;
      top = body.scrollTop + rect.top - body.getBoundingClientRect().top - body.clientTop + offset;
    }
  }
  return top;
}

export function usePlayerExcerptViewer() {
  const [active, setActive] = useState<OpenExcerpt | null>(null);
  const reading = useRef<Map<string, ReadingPosition & { text: string }> | null>(null);
  const cancelReturn = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => cancelReturn.current?.(), []);
  const open = (source: ExcerptSource) => {
    cancelReturn.current?.();
    const { trigger, text, id } = source;
    const host = trigger.closest<HTMLElement>("dialog, main.player-shell") ?? trigger.ownerDocument.body;
    const previous = reading.current?.get(id);
    setActive({ ...source, host, position: previous?.text === text ? previous : undefined, returnPosition: capturePlayerReturn(source.scrollAnchor ?? trigger, host) });
  };
  const close = (position: ReadingPosition) => {
    if (!active) return;
    (reading.current ??= new Map()).set(active.id, { text: active.text, ...position });
    const { trigger, host, returnPosition: { restoreScroll, focusContainer } } = active;
    const returnToExcerpt = () => {
      restoreScroll();
      const focus = (node: HTMLElement | null | undefined) => focusVisiblePlayerReturn(node, host, restoreScroll);
      const owner = trigger.closest<HTMLElement>('[data-layout-excerpt-owner]');
      const original = !owner || owner.dataset.layoutExcerptOwner === active.id ? trigger : null;
      if (!focus(original) && !focus(active.returnFocus?.(host)) && !focusContainer()) {
        const anchors = Array.from(host.querySelectorAll<HTMLElement>('[data-custom-back], [data-player-excerpt-return]'));
        if (!anchors.some(focus)) focusPlayerReturn(host);
      }
    };
    returnToExcerpt();
    const { ownerDocument } = host, view = ownerDocument.defaultView;
    if (view) {
      // A resize can replace the restored control after the dialog has closed.
      let frame = view.requestAnimationFrame(() => {
        frame = view.requestAnimationFrame(() => {
          cancelReturn.current = null;
          if (ownerDocument.activeElement === ownerDocument.body && host.isConnected && !host.matches('dialog:not([open])')) returnToExcerpt();
        });
      });
      cancelReturn.current = () => view.cancelAnimationFrame(frame);
    }
    setActive(null);
  };
  return { active, open, close };
}

type ExcerptViewer = ReturnType<typeof usePlayerExcerptViewer>;
export const PlayerExcerptContext = createContext<ExcerptViewer | null>(null);

export function PlayerExcerptPanel({ viewer, fullContent }: { viewer: ExcerptViewer; fullContent?: ReactNode }) {
  const { active } = viewer;
  const heading = useId(), dialog = useRef<HTMLDialogElement>(null), content = useRef<HTMLDivElement>(null);
  const fullText = useRef<HTMLDivElement>(null);
  const readingTop = useRef(0);
  const readingAnchor = useRef<ReadingAnchor | undefined>(undefined);
  const dimensions = useRef('');
  const closed = useRef(false);
  const galleries = useRef(new Map<string, GalleryPosition>());
  const stripSizes = useRef(new Map<HTMLElement, StripSize>());
  const galleryId = (strip: HTMLElement) => strip.closest<HTMLElement>('[data-rich-block]')?.dataset.richBlock;
  const rememberGallery = (strip: HTMLElement) => {
    const id = galleryId(strip);
    if (!id) return;
    const size = stripSize(strip), known = stripSizes.current.get(strip), previous = galleries.current.get(id);
    const left = strip.scrollLeft;
    if (previous?.photo && known && !sameStripSize(known, size)) return;
    if (left === previous?.left || (left === size.limit && (previous?.left ?? 0) > size.limit)) return;
    galleries.current.set(id, { left, photo: readGalleryPhoto(strip) });
  };
  const rememberScroll = (body: HTMLDivElement) => {
    const limit = Math.max(0, body.scrollHeight - body.clientHeight);
    if (readingAnchor.current && dimensions.current !== bodyDimensions(body)) return;
    if (body.scrollTop < limit || readingTop.current <= limit) {
      readingTop.current = body.scrollTop;
      readingAnchor.current = readAnchor(body);
    }
  };
  useLayoutEffect(() => {
    const panel = dialog.current;
    const body = content.current;
    if (!active || !panel || !body) return;
    closed.current = false;
    panel.showModal();
    body.focus({ preventScroll: true });
    readingAnchor.current = active.position?.anchor;
    dimensions.current = bodyDimensions(body);
    readingTop.current = resolveReadingTop(body, active.position?.top ?? 0, readingAnchor.current);
    body.scrollTop = readingTop.current;
    galleries.current = new Map(active.position?.galleries);
    const sizes = stripSizes.current;
    sizes.clear();
    const restoreGalleries = () => {
      for (const strip of sizes.keys()) {
        if (body.contains(strip) && strip.matches(galleryStrip)) continue;
        observer?.unobserve(strip);
        sizes.delete(strip);
      }
      for (const strip of body.querySelectorAll<HTMLElement>(galleryStrip)) {
        const size = stripSize(strip), previous = sizes.get(strip);
        if (sameStripSize(previous, size)) continue;
        if (previous === undefined) observer?.observe(strip);
        sizes.set(strip, size);
        const id = galleryId(strip), position = id ? galleries.current.get(id) : undefined;
        if (id && position) {
          const left = resolveGalleryLeft(strip, position);
          galleries.current.set(id, { ...position, left });
          if (strip.scrollLeft !== left) strip.scrollLeft = left;
        }
      }
    };
    const adjust = () => {
      restoreGalleries();
      const next = bodyDimensions(body);
      if (next === dimensions.current) return;
      dimensions.current = next;
      readingTop.current = resolveReadingTop(body, readingTop.current, readingAnchor.current);
      body.scrollTop = Math.max(0, Math.min(readingTop.current, body.scrollHeight - body.clientHeight));
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(adjust);
    observer?.observe(body);
    if (fullText.current) observer?.observe(fullText.current);
    restoreGalleries();
    const mutations = new MutationObserver(restoreGalleries);
    mutations.observe(body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-gallery-layout'] });
    body.addEventListener('load', adjust, true);
    const view = body.ownerDocument.defaultView;
    view?.addEventListener('resize', adjust);
    return () => {
      observer?.disconnect();
      mutations.disconnect();
      body.removeEventListener('load', adjust, true);
      view?.removeEventListener('resize', adjust);
      if (panel.open) panel.close();
    };
  }, [active]);
  if (!active) return null;
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    if (content.current) {
      rememberScroll(content.current);
      content.current.querySelectorAll<HTMLElement>(galleryStrip).forEach(rememberGallery);
    }
    if (dialog.current?.open) dialog.current.close();
    viewer.close({ top: readingTop.current, anchor: readingAnchor.current, galleries: galleries.current });
  };
  return createPortal(<dialog ref={dialog} className="player-layout-excerpt-dialog" aria-labelledby={heading}
    onClose={event => {
      if (event.target === event.currentTarget && !event.currentTarget.open) close();
    }}
    onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault(); event.stopPropagation(); close();
    }}
    onKeyDown={event => {
      if (!(event.target instanceof Element) || event.target.closest("dialog[open]") !== event.currentTarget) return;
      event.stopPropagation();
      if (event.key === "Escape") { event.preventDefault(); close(); }
      else if (event.key === "Tab" && cyclePanelFocus(event.currentTarget, event.shiftKey)) event.preventDefault();
    }} onClick={event => event.stopPropagation()}>
    <header><h2 id={heading} title={active.name}>{active.name} · 全文</h2><button type="button" onClick={close}>收起全文</button></header>
    <div ref={content} tabIndex={0} className="player-layout-excerpt-fulltext" role="region" aria-label="全文正文"
      onScrollCapture={event => { if (event.target instanceof HTMLElement && event.target.matches(galleryStrip)) rememberGallery(event.target); }}
      onScroll={event => rememberScroll(event.currentTarget)}><div ref={fullText} className="player-layout-excerpt-content">
        {fullContent ?? active.fullContent ?? active.text}
      </div></div>
  </dialog>, active.host);
}

// Keep the authored stacking order. A covered excerpt gets another entry in the
// page chrome, outside the canvas and its scroll containers.
function useCoveredExcerptEntry(trigger: HTMLButtonElement | null, entry: RefObject<HTMLButtonElement | null>, enabled: boolean, panelOpen: boolean) {
  const [entryHost, setEntryHost] = useState<HTMLElement | null>(null);
  const shown = useRef<{ trigger: HTMLButtonElement; width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const page = trigger?.closest<HTMLDialogElement>("dialog[data-custom-page]");
    const host = page?.querySelector<HTMLElement>("[data-custom-excerpt-recovery]");
    const doc = trigger?.ownerDocument, view = doc?.defaultView;
    if (!enabled || !trigger || !page || !host || !doc || !view?.matchMedia) {
      shown.current = null;
      setEntryHost(null);
      return;
    }
    // The modal itself covers the page while open. Retain the entry for focus return.
    if (panelOpen) return;
    const narrow = view.matchMedia("(max-width: 560px), (max-height: 360px)");
    let frame = 0;
    const measure = () => {
      frame = 0;
      const width = view.innerWidth, height = view.innerHeight, previous = shown.current;
      if (previous) {
        // Adding the footer changes the canvas size. Keep the entry stable
        // until the viewport changes, even if the extra row clears the overlap.
        if (previous.trigger === trigger && previous.width === width && previous.height === height) return;
        if (entry.current && doc.activeElement === entry.current) {
          const {restoreScroll,focusContainer}=capturePlayerReturn(trigger,page);
          if (!focusVisiblePlayerReturn(trigger,page,restoreScroll) && !focusContainer()) {
            focusPlayerReturn(page.querySelector<HTMLElement>("[data-custom-back]"));
          }
        }
        shown.current = null;
        setEntryHost(null);
        schedule();
        return;
      }
      const label = trigger.querySelector(".player-layout-excerpt-action"), owner = trigger.closest("[data-layout-component]");
      const rect = label?.getBoundingClientRect();
      const hit = narrow.matches && page.open && rect?.width && rect.height
        ? doc.elementFromPoint?.(rect.left + rect.width / 2, rect.top + rect.height / 2) : null;
      const cover = hit?.closest("[data-layout-component]");
      if (cover && owner && cover !== owner && page.contains(cover)) {
        shown.current = { trigger, width, height };
        setEntryHost(host);
      }
    };
    const schedule = () => { if (!frame) frame = view.requestAnimationFrame(measure); };
    const observer = new MutationObserver(schedule);
    observer.observe(page, { attributes: true, attributeFilter: ["open", "style", "class"], childList: true, subtree: true });
    doc.addEventListener("scroll", schedule, true);
    view.addEventListener("resize", schedule);
    schedule();
    return () => {
      view.cancelAnimationFrame(frame);
      observer.disconnect();
      doc.removeEventListener("scroll", schedule, true);
      view.removeEventListener("resize", schedule);
    };
  }, [trigger, entry, enabled, panelOpen]);
  return entryHost;
}

export function PlayerLayoutExcerpt({ text, name, disabled, children, fullContent, richComponentId, summary = false, available = true, fallback, returnFocus, layoutId }: {
  text: string; name: string; disabled: boolean; children?: ReactNode; fullContent?: ReactNode; summary?: boolean;
  richComponentId?: string | undefined;
  available?: boolean; fallback?: ReactNode; returnFocus?: (host: HTMLElement) => HTMLElement | null | undefined; layoutId?: string;
}) {
  const shared = useContext(PlayerExcerptContext), local = usePlayerExcerptViewer();
  const viewer = layoutId && shared ? shared : local;
  const id = layoutId ?? "local";
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const resolveReturn = useRef(returnFocus);
  useLayoutEffect(()=>{resolveReturn.current=returnFocus;},[returnFocus]);
  const bindEntry = useCallback((node:HTMLButtonElement|null)=>{
    const previous=entry.current;
    entry.current=node;
    if(node||!previous||previous.ownerDocument.activeElement!==previous)return;
    const doc=previous.ownerDocument,page=previous.closest<HTMLDialogElement>("dialog[data-custom-page]");
    doc.defaultView?.requestAnimationFrame(()=>{
      if(!page?.open||!page.isConnected||doc.activeElement!==doc.body)return;
      const original=resolveReturn.current?.(page);
      if(original){
        const {restoreScroll,focusContainer}=capturePlayerReturn(original,page);
        if(focusVisiblePlayerReturn(original,page,restoreScroll)||focusContainer())return;
      }
      focusPlayerReturn(page.querySelector<HTMLElement>("[data-custom-back]"));
    });
  },[]);
  const entryHost = useCoveredExcerptEntry(trigger, entry, available && !disabled && !summary, !!viewer.active);
  return <>
    {available ? <button ref={setTrigger} type="button" className={summary ? "custom-list-summary-trigger" : "player-layout-excerpt-trigger"} data-layout-excerpt-trigger
      disabled={disabled} aria-haspopup="dialog" aria-expanded={viewer.active?.id === id} aria-label={`${summary ? "展开摘要" : "展开全文"}：${name}`}
      onClick={event => {
        event.stopPropagation();
        viewer.open({ id, text, name, fullContent, richComponentId, trigger: event.currentTarget, returnFocus });
      }}>
      {!summary && <span className="player-layout-excerpt-copy">{children}</span>}
      <span className="player-layout-excerpt-action">{summary ? "展开摘要" : "展开全文"} <span aria-hidden="true">↗</span></span>
    </button> : fallback}
    {available && !disabled && trigger && entryHost && createPortal(<button ref={bindEntry} type="button" className="player-custom-excerpt-entry"
      aria-haspopup="dialog" aria-expanded={viewer.active?.id === id} aria-label={`展开全文（备用入口）：${name}`} onClick={event => {
        event.stopPropagation();
        viewer.open({ id, text, name, fullContent, richComponentId, trigger: event.currentTarget, scrollAnchor: trigger, returnFocus });
      }}>全文 · {name}</button>, entryHost)}
    {viewer === local && local.active && <PlayerExcerptPanel viewer={local} fullContent={fullContent}/>}
  </>;
}
