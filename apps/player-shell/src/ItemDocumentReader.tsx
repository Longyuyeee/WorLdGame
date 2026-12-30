import { useId, useLayoutEffect, useRef, useState } from "react";
import type { SharedItemDocument } from "@world-studio/project-domain";
import { itemBookMouseBack } from "./item-book-mouse-back";
import "./item-document-reader.css";

export function ItemDocumentReader({ name, document, trigger, rightClickBack, onClose }: {
  name: string;
  document: SharedItemDocument;
  trigger: HTMLButtonElement;
  rightClickBack: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const paper = useRef<HTMLElement>(null);
  const [page, setPage] = useState(0);
  const titleId = useId();
  const current = document.pages[page]!;
  useLayoutEffect(() => {
    const panel = dialog.current!;
    const book = trigger.closest(".player-item-book");
    const frame = book?.matches('[data-record-presentation="caseFile"]') ? book.querySelector<HTMLElement>(".player-record-frame") : null;
    const align = () => {
      if (!frame) return;
      const rect = frame.getBoundingClientRect();
      panel.style.left = rect.left + "px";
      panel.style.top = rect.top + "px";
      panel.style.width = rect.width + "px";
      panel.style.height = Math.min(Math.max(rect.height, 128), window.innerHeight - rect.top) + "px";
    };
    align();
    const observer = frame && typeof ResizeObserver !== "undefined" ? new ResizeObserver(align) : undefined;
    if (frame) observer?.observe(frame);
    window.addEventListener("resize", align);
    window.addEventListener("scroll", align, true);
    if (typeof panel.showModal === "function") panel.showModal();
    else panel.setAttribute("open", "");
    panel.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", align);
      window.removeEventListener("scroll", align, true);
      if (panel.open) panel.close?.();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);
  useLayoutEffect(() => { if (paper.current) paper.current.scrollTop = 0; }, [page]);
  function turn(direction: number) {
    setPage(index => Math.max(0, Math.min(index + direction, document.pages.length - 1)));
  }
  return <dialog ref={dialog} className="item-document-reader" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onContextMenu={itemBookMouseBack(rightClickBack, onClose)}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return;
      if (event.key === "ArrowLeft") { event.preventDefault(); turn(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); turn(1); }
      if (event.key === "Escape") { event.preventDefault(); if (!event.repeat) onClose(); }
    }}>
    <header><h2 id={titleId}>{name} · {document.label}</h2><span>{page + 1} / {document.pages.length}</span></header>
    <article ref={paper} tabIndex={0} aria-live="polite"><h3>{current.title}</h3><p>{current.text}</p></article>
    <footer><button type="button" onClick={onClose}>返回条目</button>
      {document.pages.length > 1 && <div>
        <button type="button" aria-disabled={page === 0} onClick={() => turn(-1)}>← 上一页</button>
        <button type="button" aria-disabled={page + 1 === document.pages.length} onClick={() => turn(1)}>下一页 →</button>
      </div>}
    </footer>
  </dialog>;
}
