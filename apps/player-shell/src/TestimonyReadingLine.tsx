import { useId, useLayoutEffect, useRef } from "react";
import type { TestimonyReading } from "@world-studio/project-domain";
import { ReadingTextSlice, usePacedReading } from "./OrderedReadingText";
import type { InspectionTextTiming } from "./InspectionDialogue";

export function TestimonyReadingLine({ text, reading, timing, readBefore, comparing, nextLabel, onRead, onNext }: {
  text: string;
  reading: TestimonyReading;
  timing: InspectionTextTiming;
  readBefore: boolean;
  comparing?: boolean;
  nextLabel?: string | undefined;
  onRead: () => void;
  onNext?: ((input: "pointer" | "touch" | "keyboard", trigger: HTMLButtonElement) => void) | undefined;
}) {
  const description = useId();
  const touch = useRef(false);
  const rate = reading.speed === "project" ? timing.projectSpeed : reading.speed * timing.speedMultiplier;
  const { revealing, boundary, reveal } = usePacedReading(text, timing.locale, text,
    reading.instantReread && readBefore ? 0 : rate, reading.pause ?? timing.punctuationPause, timing.suspended);
  useLayoutEffect(() => {
    if (comparing && reading.completeOnRecord && revealing) reveal();
  }, [comparing, reading.completeOnRecord, revealing, reveal]);
  useLayoutEffect(() => { if (!revealing && !timing.suspended) onRead(); }, [revealing, timing.suspended, onRead]);
  const canTurn = !!(reading.advanceOnText && onNext);
  return <>
    <span className="player-testimony-body" id={description} data-statement-revealing={revealing || undefined}>
      <ReadingTextSlice text={text} locale={timing.locale} boundary={boundary}/>
    </span>
    {(revealing || canTurn) && <button type="button" className="player-statement-read-target"
      data-finish-statement={revealing && reading.advanceOnText && !reading.directTurn && !timing.suspended || undefined}
      aria-label={revealing ? "显示完整证词" : nextLabel ? "阅读证词 · "+nextLabel : "阅读下一句证词"} aria-describedby={description}
      onPointerDown={event => { touch.current = event.pointerType === "touch"; }}
      onKeyDown={event => { if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault(); }}
      onClick={event => {
        if (timing.suspended) return;
        if (revealing) reveal();
        else onNext?.(!event.detail ? "keyboard" : touch.current ? "touch" : "pointer", event.currentTarget);
      }}/>}
  </>;
}
