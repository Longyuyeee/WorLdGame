import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { BranchInvestigationPointDetail, InvestigationReading } from "@world-studio/project-domain";
import { ReadingTextSlice, readingBoundaries, usePacedReading } from "./OrderedReadingText";
import { DeferredAtlasImage } from "./DeferredAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

export interface InspectionTextTiming {
  locale: string;
  projectSpeed: number;
  speedMultiplier: number;
  punctuationPause: number;
  suspended: boolean;
}

export function InspectionDialogue({ detail, reading, media, timing, disabled, backLabel, onBack, onFinish }: {
  detail: BranchInvestigationPointDetail; reading: InvestigationReading; backLabel: string; onBack: () => void;
  media: readonly PlayerMediaAssetSourceV1[];
  timing?: InspectionTextTiming | undefined;
  disabled?:boolean | undefined;
  onFinish: (button: HTMLButtonElement, input: "pointer" | "keyboard" | "touch") => void;
}) {
  const [index, setIndex] = useState(0);
  const [offset, setOffset] = useState(0);
  const [length, setLength] = useState(0);
  const description = useId();
  const measure = useRef<HTMLSpanElement>(null);
  const advance = useRef<HTMLButtonElement>(null);
  const touch = useRef(false);
  const page = index === 0 ? { speaker: reading.speaker, portrait: reading.portrait, text: detail.text } : reading.pages[index - 1]!;
  const portrait = page.portrait && media.find(asset => asset.assetId === page.portrait?.asset);
  const remaining = page.text.slice(offset);
  const locale = timing?.locale ?? (document.documentElement.lang || "zh-CN");
  const boundaries = useMemo(() => readingBoundaries(remaining, locale), [remaining, locale]);
  // Use actual font metrics, so a short landscape or a large font creates another
  // turn of dialogue instead of a scrollbar. The authored page stays intact.
  useLayoutEffect(() => {
    const probe = measure.current;
    if (!probe) return;
    function fit() {
      if (!probe || !probe.clientWidth) return;
      const limit = parseFloat(getComputedStyle(probe).lineHeight) * 3 + 1;
      let low = 1, high = boundaries.length - 1;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        probe.textContent = remaining.slice(0, boundaries[middle]);
        if (probe.getBoundingClientRect().height <= limit) low = middle;
        else high = middle - 1;
      }
      setLength(boundaries[low] ?? remaining.length);
    }
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(probe.parentElement!);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => { resize.disconnect(); document.fonts?.removeEventListener("loadingdone", fit); };
  }, [remaining, boundaries]);
  const moreText = length > 0 && length < remaining.length;
  const last = index === reading.pages.length && !moreText;
  const words = remaining.slice(0, length);
  const rate = reading.pace === "project" ? timing?.projectSpeed ?? 0 : (reading.pace ?? 0) * (timing?.speedMultiplier ?? 1);
  const {revealing, boundary, reveal} = usePacedReading(words, locale, index + "/" + offset, rate, timing?.punctuationPause, timing?.suspended);
  useLayoutEffect(() => { advance.current?.focus({ preventScroll: true }); }, []);
  // Keep the width stable while measuring the last authored page. It may
  // span several lines or require more than one advance on a small screen.
  const finishLabel=index===reading.pages.length && !disabled && reading.finish==="option" ? reading.finishLabel : undefined;
  const finish=last && finishLabel;
  return <div className="player-inspection-dialogue">
    {portrait && <DeferredAtlasImage key={portrait.assetId} className="player-inspection-portrait" data-position={page.portrait?.position}
      data-asset-id={portrait.assetId} src={portrait.url} atlas={portrait.atlas} alt="" draggable={false} />}
    <button type="button" className="player-inspection-advance" ref={advance}
      aria-label={revealing ? "显示完整调查对白" : finish || (last ? "读完调查对白" : "下一页调查对白")} aria-describedby={description}
      onKeyDown={event => { if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault(); }}
      onPointerDown={event => { touch.current = event.pointerType === "touch"; }}
      onClick={event => {
        if (revealing) reveal();
        else if (last) onFinish(event.currentTarget, !event.detail ? "keyboard" : touch.current ? "touch" : "pointer");
        else if (moreText) setOffset(offset + length);
        else { setOffset(0); setIndex(index + 1); }
      }}>
      <span id={description} className="player-reading-accessible">{page.speaker && page.speaker + "　"}{words}</span>
      <span className="player-inspection-line" data-finish={!!finishLabel || undefined} aria-hidden="true">
        {page.speaker && <strong>{page.speaker}</strong>}<span className="player-inspection-copy">
          <span>{reading.pace ? <ReadingTextSlice text={words} locale={locale} boundary={boundary}/> : words}</span><span ref={measure} aria-hidden="true" className="player-inspection-measure"/>
        </span>{!revealing && <i data-operation={!!finish || undefined} aria-hidden="true">{finish && <>{finish}　</>}»</i>}
      </span>
    </button>
    <button type="button" className="player-inspection-back" onClick={onBack}>‹　{backLabel}</button>
  </div>;
}
