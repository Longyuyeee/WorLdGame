import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { parsePlayerRichTextV1 } from "./player-typography";

export function PlayerRichText({ text, locale }: { text: string; locale: string }) {
  return <>{parsePlayerRichTextV1(text).map((part, i) => part.kind === "text"
    ? <Fragment key={i}>{part.text}</Fragment>
    : <ruby key={i} lang={locale}>{part.base}<rp>（</rp><rt>{part.annotation}</rt><rp>）</rp></ruby>)}</>;
}

// A single moving boundary in the original rich text. A long paragraph needs
// the same number of DOM nodes as a short one, regardless of where it wraps.
export function readingBoundaries(text: string, locale: string) {
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(locale, { granularity: "grapheme" }) : null;
  const ends = [0];
  for (const part of parsePlayerRichTextV1(text)) {
    const start = ends[ends.length - 1]!;
    if (part.kind === "ruby") {
      ends.push(start + part.base.length + part.annotation.length + 3);
    } else if (segmenter) {
      for (const glyph of segmenter.segment(part.text)) ends.push(start + glyph.index + glyph.segment.length);
    } else {
      for (const point of part.text) ends.push(ends[ends.length - 1]! + point.length);
    }
  }
  return ends;
}

export function usePacedReading(text: string, locale: string, pageKey: string, rate: number, punctuationPause = 0, suspended = false) {
  const ends = useMemo(() => readingBoundaries(text, locale), [text, locale]);
  const [cursor, setCursor] = useState({pageKey, count:0});
  const count = cursor.pageKey === pageKey ? Math.min(cursor.count, ends.length - 1) : 0;
  const revealing = rate > 0 && count < ends.length - 1;
  useEffect(() => {
    if (!revealing || suspended) return;
    const previous = text.slice(ends[Math.max(0, count - 1)], ends[count]);
    const delay = 1000 / rate + (/[，。！？、；：,.!?;:]$/u.test(previous) ? punctuationPause : 0);
    const timer = window.setTimeout(() => setCursor({pageKey, count:count + 1}), delay);
    return () => window.clearTimeout(timer);
  }, [revealing, suspended, text, ends, pageKey, count, rate, punctuationPause]);
  return { revealing, boundary:revealing ? ends[count]! : text.length, reveal:() => setCursor({pageKey, count:ends.length - 1}) };
}

interface Props { text: string; locale: string; duration: number; offset?: number; sample?: boolean; paused?: boolean; }
export function OrderedReadingText({ text, locale, duration, offset = 0, sample = false, paused = false }: Props) {
  const ends = useMemo(() => readingBoundaries(text, locale), [text, locale]);
  const count = ends.length - 1;
  const [elapsed, setElapsed] = useState(0);
  const progress = useRef(0);
  useEffect(() => {
    progress.current = 0;
    setElapsed(0);
  }, [count, duration, offset, sample, text]);
  useEffect(() => {
    if (paused || sample || duration <= offset || !count) return;
    const start = performance.now() - progress.current;
    let timer: number;
    const tick = () => {
      const now = performance.now() - start;
      setElapsed(now);
      if (now + offset < duration) timer = window.setTimeout(tick, Math.max(16, Math.min(duration / count, duration - offset - now)));
    };
    timer = window.setTimeout(tick, Math.max(0, Math.min(duration / count - Math.min(0, offset), duration - offset)));
    return () => {
      progress.current = performance.now() - start;
      window.clearTimeout(timer);
    };
  }, [count, duration, offset, sample, text, paused]);
  const time = offset + (sample ? 0 : elapsed);
  const n = duration <= 0 ? count : Math.min(count, Math.max(0, Math.floor(time * count / duration)));
  return <ReadingTextSlice text={text} locale={locale} boundary={ends[n]!}/>;
}

export function ReadingTextSlice({text, locale, boundary}: {text: string; locale: string; boundary: number}) {
  if (boundary >= text.length) return <PlayerRichText text={text} locale={locale}/>;
  return <>
    <span className="player-reading-visual" aria-hidden="true"><PlayerRichText text={text.slice(0, boundary)} locale={locale}/><span data-reading-pending="" style={{opacity:0}}><PlayerRichText text={text.slice(boundary)} locale={locale}/></span></span>
    <span className="player-reading-accessible"><PlayerRichText text={text} locale={locale}/></span>
  </>;
}
