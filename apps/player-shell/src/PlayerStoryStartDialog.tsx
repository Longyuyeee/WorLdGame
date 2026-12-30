import type { WebStoryStart } from "@world-studio/project-domain";
import { useId, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { fitStageDialog } from "./fit-stage-dialog";
import "./player-story-start.css";

export function PlayerStoryStartDialog({ title, entries, posters = false, directory = false, cover, imageFor, onClose, onStart }: {
  title: string;
  entries: readonly WebStoryStart[];
  posters?: boolean;
  directory?: boolean;
  cover?: string | undefined;
  imageFor?: (id: string) => string | undefined;
  onClose: () => void;
  onStart: (sceneId: string, input: "keyboard" | "pointer" | "touch") => void;
}) {
  const heading = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const initial = useRef<HTMLButtonElement>(null);
  const touch = useRef(false);
  const [selectedId, setSelectedId] = useState(entries[0]?.sceneId);
  const selected = entries.find(row => row.sceneId === selectedId) ?? entries[0];
  const index = selected ? entries.indexOf(selected) : -1;
  function recordPointer(event: PointerEvent<HTMLButtonElement>) { touch.current = event.pointerType === "touch"; }
  function start(event: MouseEvent<HTMLButtonElement>) {
    if (selected) onStart(selected.sceneId, event.detail === 0 ? "keyboard" : touch.current ? "touch" : "pointer");
  }
  function turn(next: number) {
    const entry = entries[next];
    if (!entry) return;
    setSelectedId(entry.sceneId);
    initial.current?.focus({preventScroll:true});
  }
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    const stage = element.closest<HTMLElement>(".player-stage");
    const release = (posters || directory) && stage ? fitStageDialog(element, stage) : undefined;
    initial.current?.focus({ preventScroll: true });
    return () => { release?.(); if (element.open) element.close?.(); };
  }, [posters, directory]);
  if ((posters || directory) && selected) {
    function art(entry: WebStoryStart) {
      const background = (entry.coverAssetId && imageFor?.(entry.coverAssetId)) || cover;
      const figure = entry.figureAssetId && imageFor?.(entry.figureAssetId);
      return <>{background && <img key={background} src={background} alt="" onError={event => {event.currentTarget.hidden = true;}}/>}
        {figure && <img className="player-episode-figure" key={`figure:${figure}`} src={figure} alt="" onError={event => {event.currentTarget.hidden = true;}}/>}</>;
    }
    if (directory) {
      const pageSize = 4;
      const offset = Math.floor(index / pageSize) * pageSize;
      return <dialog className="player-story-start player-episode-directory" ref={dialog} aria-label="选择章节"
        onCancel={event => {event.preventDefault(); onClose();}} onKeyDown={event => {
          event.stopPropagation();
          const delta = { ArrowUp:-1, ArrowDown:1, ArrowLeft:-1, ArrowRight:1, PageUp:-pageSize, PageDown:pageSize }[event.key];
          if (delta) {
            event.preventDefault();
            turn(Math.max(0, Math.min(entries.length - 1, index + delta)));
          } else if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
        }}>
        <div className="episode-list">
          <small>{title}</small>
          <h2>选择章节</h2>
          <div role="group" aria-label="章节目录">
            {entries.slice(offset, offset + pageSize).map((entry, i) =>
              <button key={entry.sceneId} type="button" aria-pressed={entry === selected} aria-controls={heading} onClick={() => turn(offset + i)}>
                <b>{String(offset + i + 1).padStart(2,"0")}</b><span>{entry.title}</span>
              </button>)}
          </div>
          {entries.length > pageSize && <nav aria-label="目录翻页">
            <button type="button" disabled={!offset} onClick={() => turn(offset - pageSize)}>上一页</button>
            <span>{offset / pageSize + 1} / {Math.ceil(entries.length / pageSize)}</span>
            <button type="button" disabled={offset + pageSize >= entries.length} onClick={() => turn(offset + pageSize)}>下一页</button>
          </nav>}
          <footer>
            <button type="button" ref={initial} aria-label={`从「${selected.title}」开始`} aria-describedby={heading}
              onPointerDown={recordPointer} onClick={start}>开始本章 ›</button>
            <button type="button" onClick={onClose}>返回标题</button>
          </footer>
        </div>
        <div className="episode-preview">{art(selected)}
          <div id={heading} aria-live="polite" aria-atomic="true">
            <strong>{selected.title}</strong>{selected.description && <p>{selected.description}</p>}
          </div>
        </div>
      </dialog>;
    }
    const neighbour = (offset: -1 | 1) => {
      const entry = entries[index + offset];
      if (!entry) return null;
      return <button className="player-episode-side" data-side={offset < 0 ? "previous" : "next"} type="button"
        aria-label={`${offset < 0 ? "上一章" : "下一章"}：${entry.title}`} onClick={() => turn(index + offset)}>
        {art(entry)}<b aria-hidden="true">{offset < 0 ? "«" : "»"}</b>
      </button>;
    };
    return <dialog className="player-story-start player-episode-picker" ref={dialog} aria-label="选择章节"
      onCancel={event => {event.preventDefault(); onClose();}} onKeyDown={event => {
        event.stopPropagation();
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault(); turn(index + (event.key === "ArrowLeft" ? -1 : 1));
        } else if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
      }}>
      {neighbour(-1)}
      <button className="player-episode-current" type="button" ref={initial} aria-label={`从「${selected.title}」开始`}
        aria-describedby={heading} onPointerDown={recordPointer} onClick={start}>
        {art(selected)}
        <span className="player-episode-caption" id={heading} aria-live="polite" aria-atomic="true">
          <small>第 {index + 1} 章</small><strong>{selected.title}</strong>{selected.description && <span>{selected.description}</span>}
        </span>
      </button>
      {neighbour(1)}
      <footer><button type="button" onPointerDown={recordPointer} onClick={start}><kbd aria-hidden="true">Enter</kbd> 开始本章</button><button type="button" onClick={onClose}><kbd aria-hidden="true">Esc</kbd> 返回标题</button></footer>
    </dialog>;
  }
  return <dialog className="player-story-start" ref={dialog} aria-labelledby={heading}
    onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={event => event.stopPropagation()}>
    <header>
      <div><h2 id={heading}>选择段落</h2><p>{title}</p></div>
      <button type="button" onClick={onClose}>返回标题</button>
    </header>
    <div className="player-story-start__entries" role="group" aria-label="开始位置">
      {entries.map((row, index) => <button ref={index === 0 ? initial : undefined} key={row.sceneId} type="button"
        aria-pressed={selected?.sceneId === row.sceneId} onClick={() => setSelectedId(row.sceneId)}>
        <strong>{row.title}</strong>{row.description && <span>{row.description}</span>}
      </button>)}
    </div>
    <footer>
      {selected && <button type="button" className="player-story-start__confirm"
        onPointerDown={recordPointer} onClick={start}>
        从「{selected.title}」开始
      </button>}
    </footer>
  </dialog>;
}
