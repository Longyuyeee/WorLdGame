import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { defaultHeadlineCard, type NarrationCard } from "@world-studio/project-domain";
import { PlayerRichText, readingBoundaries } from "./OrderedReadingText";
import "./narration-headline.css";

export function NarrationHeadline({ card, text, locale = "zh-CN" }: { card: NarrationCard; text: string; locale?: string }) {
  const title = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = title.current;
    if (!element) return;
    const fit = () => {
      element.style.removeProperty("font-size");
      const maximum = parseFloat(getComputedStyle(element).fontSize);
      // Measure the laid-out text. The entrance animation can paint outside the box.
      const fits = () => Array.from(element.children).every(child => {
        const word = child as HTMLElement;
        return word.offsetHeight <= element.clientHeight + 1 && word.scrollWidth <= word.clientWidth + 1;
      });
      if (!element.clientHeight || fits()) return;
      let low = 1, high = Math.ceil(maximum);
      while (high - low > 1) {
        const mid = Math.floor((low + high) / 2);
        element.style.fontSize = mid + "px";
        if (fits()) low = mid;
        else high = mid;
      }
      element.style.fontSize = low + "px";
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => { observer.disconnect(); document.fonts?.removeEventListener("loadingdone", fit); };
  }, [text, locale, card.rulingDelayMs]);
  if (card.rulingDelayMs !== undefined) {
    const ends=readingBoundaries(text,locale);
    const newline=text.indexOf("\n");
    const split=newline>=0 ? newline : ends[Math.ceil((ends.length-1)/2)] ?? text.length;
    const parts=[text.slice(0,split),text.slice(split).trimStart()];
    const longest=Math.max(...parts.map(part=>readingBoundaries(part,locale).length-1),1);
    const style={"--phase-ink":card.ink,"--phase-subject-ink":card.subjectInk ?? defaultHeadlineCard.subjectInk,
      "--ruling-size":Math.min(23,36/Math.min(longest,8))+"cqw","--ruling-delay":card.rulingDelayMs+"ms"} as CSSProperties;
    return <span className="narration-headline narration-ruling" style={style}>
      <span className="narration-ruling__words" ref={title}>{parts.map((part,index)=><span key={index}><PlayerRichText text={part} locale={locale}/></span>)}</span>
      {card.subject && <span className="narration-ruling__subject">{card.subject}</span>}
      <span className="narration-headline__next" aria-hidden="true">›</span>
    </span>;
  }
  return <span className="narration-headline" style={{ "--phase-ink": card.ink, "--phase-subject-ink": card.subjectInk ?? defaultHeadlineCard.subjectInk } as CSSProperties}>
    <span className="narration-headline__title" ref={title}><span><PlayerRichText text={text} locale={locale}/></span></span>
    <span className="narration-headline__band">{card.subject && <span>{card.subject}</span>}<span className="narration-headline__next" aria-hidden="true">›</span></span>
  </span>;
}
