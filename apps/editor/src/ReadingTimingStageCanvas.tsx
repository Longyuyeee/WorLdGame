import { useLayoutEffect, useState, type RefObject } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { ReadingTimingPreview } from "@world-studio/player-shell/reading";

export interface ReadingTimingStageBinding {
  readonly baseProject: CanonicalProject;
  readonly value: ReadingTimingPreview;
  readonly text: string;
  readonly groups: readonly { text: string; selected: boolean; local: boolean }[];
  readonly picking: boolean;
  readonly onSelect: (index: number, append: boolean) => void;
  readonly onEndPicking: () => void;
  readonly range?: { readonly group: number; readonly phase: "入场" | "退出"; readonly purpose?: "range" | "weights" | "inspect"; readonly eligible?: readonly number[] | undefined; readonly focus?: number | undefined; readonly picking: boolean; readonly selected: readonly number[]; readonly onSelect: (index: number, extend: boolean) => void; readonly onEndPicking: () => void } | undefined;
}
interface Hit { index: number; line: number; x: number; y: number; width: number; height: number; }
/** Measure glyph slots rather than animated ink, keeping future/invisible words selectable. */
export function readingTimingStageHits(document: Document, scale: number, groups: ReadingTimingStageBinding["groups"]): Hit[] {
  const view = document.defaultView; if (!view || !Number.isFinite(scale) || scale <= 0) return [];
  const hits: Hit[] = [];
  groups.forEach((group, index) => {
    const glyphs = [...document.querySelectorAll<HTMLElement>(`.player-reading-visual [data-reading-reveal-group="${index}"]`)];
    const text = glyphs.map(glyph => { const base = glyph.querySelector("ruby")?.cloneNode(true) as HTMLElement | undefined; base?.querySelectorAll("rp,rt").forEach(node => node.remove()); return base?.textContent ?? glyph.textContent; }).join("");
    if (!group.text.trim() || text !== group.text) return;
    const lines: { left: number; top: number; right: number; bottom: number }[] = [];
    for (const glyph of glyphs) for (const rect of glyph.getClientRects()) {
      const style = view.getComputedStyle(glyph); if (glyph.closest("[hidden]") || style.display === "none" || style.visibility === "hidden" || rect.width <= 0 || rect.height <= 0) continue;
      let left = Math.max(0, rect.left), top = Math.max(0, rect.top), right = Math.min(view.innerWidth, rect.right), bottom = Math.min(view.innerHeight, rect.bottom);
      for (let parent = glyph.parentElement; parent; parent = parent.parentElement) {
        const clip = view.getComputedStyle(parent), bounds = parent.getBoundingClientRect();
        if (/(auto|scroll|hidden|clip)/u.test(clip.overflowX)) { left = Math.max(left, bounds.left); right = Math.min(right, bounds.right); }
        if (/(auto|scroll|hidden|clip)/u.test(clip.overflowY)) { top = Math.max(top, bounds.top); bottom = Math.min(bottom, bounds.bottom); }
      }
      if (right <= left || bottom <= top) continue;
      const line = lines.find(row => Math.min(row.bottom, bottom) - Math.max(row.top, top) > Math.min(row.bottom - row.top, bottom - top) * .5);
      if (line) { line.left = Math.min(line.left, left); line.top = Math.min(line.top, top); line.right = Math.max(line.right, right); line.bottom = Math.max(line.bottom, bottom); }
      else lines.push({ left, top, right, bottom });
    }
    lines.forEach((line, i) => hits.push({ index, line: i, x: line.left * scale, y: line.top * scale, width: (line.right - line.left) * scale, height: (line.bottom - line.top) * scale }));
  });
  return hits;
}
interface GlyphHit extends Hit { glyph: number; text: string; }
export function readingTimingStageGlyphHits(document: Document, scale: number, groups: ReadingTimingStageBinding["groups"], index: number): GlyphHit[] {
  const view = document.defaultView, group = groups[index]; if (!view || !group || !Number.isFinite(scale) || scale <= 0) return [];
  const glyphs = [...document.querySelectorAll<HTMLElement>(`.player-reading-visual [data-reading-reveal-group="${index}"]`)];
  const texts = glyphs.map(glyph => { const base = glyph.querySelector("ruby")?.cloneNode(true) as HTMLElement | undefined; base?.querySelectorAll("rp,rt").forEach(node => node.remove()); return base?.textContent ?? glyph.textContent ?? ""; });
  if (!group.text.trim() || texts.join("") !== group.text) return [];
  return glyphs.flatMap((glyph, i) => [...glyph.getClientRects()].flatMap((rect, line) => {
    const style = view.getComputedStyle(glyph); if (glyph.closest("[hidden]") || style.display === "none" || style.visibility === "hidden" || rect.width <= 0 || rect.height <= 0) return [];
    let left = Math.max(0, rect.left), top = Math.max(0, rect.top), right = Math.min(view.innerWidth, rect.right), bottom = Math.min(view.innerHeight, rect.bottom);
    for (let parent = glyph.parentElement; parent; parent = parent.parentElement) {
      const clip = view.getComputedStyle(parent), bounds = parent.getBoundingClientRect();
      if (/(auto|scroll|hidden|clip)/u.test(clip.overflowX)) { left = Math.max(left, bounds.left); right = Math.min(right, bounds.right); }
      if (/(auto|scroll|hidden|clip)/u.test(clip.overflowY)) { top = Math.max(top, bounds.top); bottom = Math.min(bottom, bounds.bottom); }
    }
    return right > left && bottom > top ? [{ index, glyph: i, text: texts[i]!, line, x: left * scale, y: top * scale, width: (right - left) * scale, height: (bottom - top) * scale }] : [];
  }));
}
export function ReadingTimingStageCanvas({ frame, host, revision, scale, binding }: { frame: RefObject<HTMLIFrameElement | null>; host: RefObject<HTMLDivElement | null>; revision: number; scale: number; binding: ReadingTimingStageBinding }) {
  const groupKey = `${revision}:${scale}:${binding.range?.group ?? ""}:${JSON.stringify(binding.groups.map(row => row.text))}`;
  const [measured, setMeasured] = useState<{ key: string; hits: Hit[]; glyphHits: GlyphHit[] }>({ key: "", hits: [], glyphHits: [] });
  const hits = measured.key === groupKey ? measured.hits : [], glyphHits = measured.key === groupKey ? measured.glyphHits : [];
  useLayoutEffect(() => {
    const document = frame.current?.contentDocument, view = document?.defaultView;
    if (!document?.body || !view || !host.current) { setMeasured({ key: groupKey, hits: [], glyphHits: [] }); return; }
    let pending = 0, disposed = false;
    const measure = () => { pending = 0; if (disposed) return; const next = readingTimingStageHits(document, scale, binding.groups), nextGlyphs = binding.range ? readingTimingStageGlyphHits(document, scale, binding.groups, binding.range.group) : []; setMeasured(current => current.key === groupKey && JSON.stringify([current.hits, current.glyphHits]) === JSON.stringify([next, nextGlyphs]) ? current : { key: groupKey, hits: next, glyphHits: nextGlyphs }); };
    const schedule = () => { if (!disposed && !pending) pending = requestAnimationFrame(measure); };
    const mutation = new MutationObserver(schedule); mutation.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "hidden", "data-reading-timing-revision"] });
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule); resize?.observe(host.current); const words = document.querySelector(".player-reading-words"); if (words) resize?.observe(words);
    document.addEventListener("scroll", schedule, true); view.addEventListener("resize", schedule); void document.fonts?.ready.then(schedule); schedule();
    return () => { disposed = true; cancelAnimationFrame(pending); mutation.disconnect(); resize?.disconnect(); document.removeEventListener("scroll", schedule, true); view.removeEventListener("resize", schedule); };
  }, [frame, host, revision, scale, groupKey]);
  return <div className="reading-timing-stage-canvas" role="group" aria-label="从实际画面选择文字组" onKeyDown={event => { if (event.key === "Escape" && (binding.picking || binding.range?.picking)) { event.preventDefault(); event.stopPropagation(); if (binding.range?.picking) binding.range.onEndPicking(); else binding.onEndPicking(); } }}>{hits.map(hit => {
    const group = binding.groups[hit.index]!; if (!binding.picking && !group.selected) return null;
    const style = { left: hit.x, top: hit.y, width: hit.width, height: hit.height }, label = `画面文字组：${group.text.trim()}（${group.local ? "局部" : "自动"}）${hit.line ? `第${hit.line + 1}行` : ""}`;
    return binding.picking ? <button type="button" key={`${hit.index}:${hit.line}`} className="reading-timing-stage-hit" data-selected={group.selected || undefined} style={style} aria-label={label} aria-pressed={group.selected} title={label} onClick={event => binding.onSelect(hit.index, event.ctrlKey || event.metaKey)}><span>{group.text.trim()}</span></button> : <span key={`${hit.index}:${hit.line}`} className="reading-timing-stage-hit" data-selected style={style} aria-hidden="true" />;
  })}{binding.range?.picking && glyphHits.map(hit => { const range = binding.range!, selected = range.selected.includes(hit.glyph), label = `画面选择${range.phase}${range.purpose === "weights" ? "权重" : range.purpose === "inspect" ? "联动" : ""}文字：第${hit.glyph + 1}单元「${hit.text.trim() || "空白"}」`; return <button type="button" key={`glyph:${hit.glyph}:${hit.line}`} className="reading-timing-glyph-hit" disabled={!!range.eligible && !range.eligible.includes(hit.glyph)} data-selected={selected || undefined} data-focused={range.purpose === "inspect" && range.focus === hit.glyph || undefined} aria-label={label} aria-pressed={selected} title={label} style={{ left: hit.x, top: hit.y, width: hit.width, height: hit.height }} onClick={event => range.onSelect(hit.glyph, event.shiftKey)}><span>{hit.text.trim() || "空白"}</span></button>; })}{binding.range?.picking && !glyphHits.length && <p role="status">正在定位参照组显示单元，可先用左侧实际文字条选择范围。</p>}{binding.picking && !hits.length && <p role="status">正在定位文字；若当前画面没有可定位的组，可从左侧时间轨道选择。</p>}</div>;
}
