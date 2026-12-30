import type { CSSProperties } from "react";
export { OrderedReadingText } from "./OrderedReadingText";
import { parsePlayerRichTextV1 } from "./player-typography";
import { galTextRevealDurationMillisecondsV1, type GalSettingsApplicationV1 } from "@world-studio/gal-settings";
import { DEFAULT_WEB_READING_REVEAL_TRANSFORM, webReadingEmphasisMatches, type WebReadingReveal, type WebReadingEmphasisRule, type WebReadingTextMotion, type WebReadingRevealPhrase, type WebReadingRevealPartStyle, type WebReadingTextEntrance } from "@world-studio/project-domain";

import { readingRevealPhraseMatches } from "./reading-reveal-phrases";
export { readingRevealPhraseMatches } from "./reading-reveal-phrases";
import { readingRevealSchedule, type ReadingGlyph, type ReadingRevealGroup } from "./reading-reveal-sequence";
export { readingRevealGroups, readingRevealRanks, readingRevealSchedule, readingRhythmOffsets, readingSequenceOffsets, type ReadingGlyph } from "./reading-reveal-sequence";
export const readingPlainText = (text: string) => parsePlayerRichTextV1(text).map(unit => unit.kind === "ruby" ? unit.base : unit.text).join("");
export function readingGlyphs(text: string, locale: string): readonly ReadingGlyph[] | null {
  if (text.length > 12000) return null;
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(locale === "und" ? undefined : locale, { granularity: "grapheme" }) : null;
  const units: ReadingGlyph[] = [];
  for (const segment of parsePlayerRichTextV1(text)) {
    if (segment.kind === "ruby") units.push({ text: segment.base, annotation: segment.annotation });
    else for (const part of segmenter ? segmenter.segment(segment.text) : Array.from(segment.text).map(segment => ({ segment }))) {
      units.push({ text: part.segment }); if (units.length > 600) return null;
    }
    if (units.length > 600) return null;
  }
  return units;
}
export interface ReadingRevealPlan { readonly effect: "legacy" | "typewriter" | "fade" | "rise" | "custom"; readonly arrival?: WebReadingReveal; readonly groups?: readonly ReadingRevealGroup[]; readonly duration: number; readonly interval: number; readonly glyphDuration: number; readonly offsets?: readonly number[]; readonly durations?: readonly number[]; readonly exitOffsets?: readonly (number | undefined)[]; readonly exitDurations?: readonly (number | undefined)[]; }
const arrivalOrigins = {
  baseline: "50% 65%", center: "50% 50%", left: "0% 50%", right: "100% 50%", top: "50% 0%", bottom: "50% 100%",
} as const satisfies Record<NonNullable<WebReadingReveal["arrivalOrigin"]>, string>;
export function readingTextEntranceTiming(entrance: WebReadingTextEntrance, revealDuration: number, speed: number) {
  const delay = Math.min(entrance.delay / speed, Math.max(0, 30000 - revealDuration));
  const duration = entrance.duration / speed;
  return { delay, duration, end: delay + duration };
}
type ReadingTextEntranceTiming = ReturnType<typeof readingTextEntranceTiming>;
export function readingTextEntranceStyle(entrance: WebReadingTextEntrance, timing: ReadingTextEntranceTiming, offset: number): CSSProperties {
  return {
    "--reading-block-hold": `${timing.delay}ms`, "--reading-block-offset": `${-offset}ms`,
    "--reading-block-start": `${timing.delay - offset}ms`, "--reading-block-duration": `${timing.duration}ms`,
    "--reading-block-opacity": entrance.opacity / 100, "--reading-block-x": `${entrance.x}px`,
    "--reading-block-y": `${entrance.y}px`, "--reading-block-scale": entrance.scale / 100,
    "--reading-block-rotate": `${entrance.rotate}deg`, "--reading-block-blur": `${entrance.blur}px`,
    "--reading-block-easing": entrance.easing,
  } as CSSProperties;
}
export const readingPartHasInk = (value: WebReadingRevealPartStyle | undefined) => !!value && ["color", "bold", "underline", "font", "fontScale", "letterSpacing", "background", "stroke", "shadow", "textMotion"].some(key => value[key] !== undefined);
function localInkStyle(value: WebReadingRevealPartStyle | undefined): CSSProperties {
  if (!value) return {};
  const shadow = value.shadow, hex = shadow?.color;
  const textShadow = shadow === null ? "none" : shadow && hex ? `${shadow.x}px ${shadow.y}px ${shadow.blur}px rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${shadow.opacity / 100})` : undefined;
  return { fontFamily: value.font ? `var(--layout-font-${value.font.startsWith("asset:") ? value.font.slice(6) : value.font}, inherit)` : undefined, fontSize: value.fontScale !== undefined ? `${value.fontScale / 100}em` : undefined,
    letterSpacing: value.letterSpacing !== undefined ? `${value.letterSpacing}em` : undefined,
    WebkitTextStroke: value.stroke === null ? "0px transparent" : value.stroke ? `${value.stroke.width}px ${value.stroke.color}` : undefined,
    ...(textShadow !== undefined ? { textShadow, "--reading-text-shadow": textShadow } : {}) } as CSSProperties;
}
export function readingRevealPlan(text: string, glyphs: readonly ReadingGlyph[] | null, config: WebReadingReveal | undefined, application: GalSettingsApplicationV1, preference: "project" | "instant" | "typewriter", reduced = false, speed = 1, locale = "und"): ReadingRevealPlan {
  const legacy = (duration: number): ReadingRevealPlan => ({ effect: "legacy", duration, interval: 0, glyphDuration: 0 });
  if (!text || reduced || application.accessibility.reduceMotion || preference === "instant") return legacy(0);
  if (!config) {
    const duration = galTextRevealDurationMillisecondsV1(application, text);
    if (!duration || !glyphs?.length) return legacy(duration);
    return { effect: "typewriter", duration, interval: duration / glyphs.length, glyphDuration: 1 };
  }
  if (config.effect === "instant" && preference !== "typewriter") return legacy(0);
  const interval = config.interval / speed;
  if (!glyphs) return legacy(Math.min(30000, galTextRevealDurationMillisecondsV1({ ...application, text: { ...application.text, revealMode: "typewriter", charactersPerSecond: 1000 / interval } }, text)));
  const effect = config.effect === "instant" ? "typewriter" : config.effect === "custom" && glyphs.length > 240 ? "fade" : config.effect;
  const arrival = effect === "custom" || config.phrases?.some(row => row.parts.some(part => part.value?.effect === "custom")) ? { arrival: config } : {};
  const glyphDuration = effect === "typewriter" ? 1 : config.duration / speed;
  if (config.phrases?.length || config.rhythm || config.group && config.group !== "character" || config.order && config.order !== "forward") {
    return { effect, ...arrival, glyphDuration, ...readingRevealSchedule(glyphs, config, locale, speed, glyphDuration) };
  }
  const safeInterval = Math.min(interval, (30000 - glyphDuration) / Math.max(1, glyphs.length - 1));
  return { effect, ...arrival, duration: Math.ceil(Math.max(0, glyphs.length - 1) * safeInterval + glyphDuration), interval: safeInterval, glyphDuration };
}
export function ReadingTextGlyphs({ glyphs, plan, offset, locale, emphasis = [], motion, motionEnabled = true, phrases = [], sampleTime, entrance }: { glyphs: readonly ReadingGlyph[]; plan: ReadingRevealPlan; offset: number; locale: string; emphasis?: readonly WebReadingEmphasisRule[] | undefined; motion?: WebReadingTextMotion | undefined; motionEnabled?: boolean; phrases?: readonly WebReadingRevealPhrase[] | undefined; sampleTime?: number | undefined; entrance?: ReadingTextEntranceTiming | undefined }) {
  const rules = webReadingEmphasisMatches(glyphs, emphasis);
  const local: (WebReadingRevealPartStyle | undefined)[] = [], phraseIds: (string | undefined)[] = [], localIndices: number[] = [];
  const parts = plan.groups ?? readingRevealPhraseMatches(glyphs, phrases).flatMap(match => match.parts);
  for (const part of parts) if (part.phraseId) for (let glyph = part.start; glyph < part.end; glyph++) { local[glyph] = part.value; phraseIds[glyph] = part.phraseId; localIndices[glyph] = glyph - part.start; }
  const motions = glyphs.map((_, index) => rules[index]?.motion ?? local[index]?.textMotion ?? motion);
  const animated = motions.filter(row => row && row.effect !== "none" && row.amplitude > 0).length, animate = motionEnabled && animated <= 240;
  const delay = entrance?.delay ?? 0;
  const lastGlyph = plan.groups?.length ? Math.max(...plan.groups.map(group => group.arrivedAt)) : plan.duration;
  const completedArrival = Math.max(entrance?.end ?? 0, lastGlyph + delay);
  const groupIndices: number[] = []; plan.groups?.forEach((group, index) => { for(let glyph = group.start; glyph < group.end; glyph++) groupIndices[glyph] = index; });
  return <>{glyphs.map((unit, index) => {
    const value = local[index], rawEffect = value?.effect ?? plan.effect, glyphEffect = plan.effect === "legacy" ? undefined : rawEffect === "instant" ? "typewriter" : rawEffect === "custom" && glyphs.length > 240 ? "fade" : rawEffect;
    const rule = rules[index], effect = motions[index], active = animate && effect && effect.effect !== "none" && effect.amplitude > 0;
    const glyphStart = (plan.offsets?.[index] ?? index * plan.interval) + delay;
    const glyphDuration = plan.durations?.[index] ?? plan.glyphDuration;
    const motionIndex = value?.textMotion && !rule?.motion ? localIndices[index] ?? 0 : index;
    let motionDelay: number | undefined;
    if (active) {
      if (effect.start || effect.delay || effect.repeat) {
        const start = effect.start === "after-line" ? completedArrival
          : effect.start === "after-glyph" ? plan.effect === "legacy" ? completedArrival : glyphStart + glyphDuration
          : 0;
        motionDelay = start + (effect.delay ?? 0) + motionIndex * effect.stagger - offset;
      } else {
        motionDelay = -motionIndex * effect.stagger - (sampleTime ?? 0);
      }
    }
    const content = unit.annotation === undefined ? unit.text : <ruby lang={locale}>{unit.text}<rp>（</rp><rt>{unit.annotation}</rt><rp>）</rp></ruby>;
    const transform = { ...DEFAULT_WEB_READING_REVEAL_TRANSFORM, ...plan.arrival, ...value };
    const customArrival = glyphEffect === "custom" && !/^\s+$/u.test(unit.text);
    const text = customArrival ? <span className="player-reading-arrival" style={{
      "--reading-arrival-x": `${transform.x}px`, "--reading-arrival-y": `${transform.y}px`,
      "--reading-arrival-scale": transform.scale / 100, "--reading-arrival-rotate": `${transform.rotate}deg`,
      "--reading-arrival-blur": `${transform.blur}px`, "--reading-arrival-opacity": transform.arrivalOpacity / 100,
      "--reading-arrival-origin": arrivalOrigins[transform.arrivalOrigin], "--reading-arrival-easing": transform.easing,
    } as CSSProperties}>{content}</span> : content;
    const ink = rule || active || readingPartHasInk(value) ? <span className="player-reading-ink" data-reading-emphasis={rule?.id} data-reading-text-motion={active ? effect.effect : undefined} style={{ ...localInkStyle(value), color: rule?.color ?? value?.color, backgroundColor: rule?.background ?? value?.background, fontWeight: rule ? rule.bold ? "bold" : "normal" : value?.bold === undefined ? undefined : value.bold ? "bold" : "normal", textDecoration: rule ? rule.underline ? "underline" : "none" : value?.underline === undefined ? undefined : value.underline ? "underline" : "none", ...(active ? { "--reading-ink-amplitude": `${effect.amplitude}px`, "--reading-ink-period": `${effect.period}ms`, "--reading-ink-phase": `${motionDelay}ms`, ...(effect.repeat !== undefined ? { "--reading-ink-repeats": effect.repeat } : {}) } : {}) } as CSSProperties}>{text}</span> : text;
    const exit = value?.exit, exitAt = plan.exitOffsets?.[index];
    return <span className="player-reading-glyph" data-reading-reveal-group={groupIndices[index]} data-reading-reveal-phrase={phraseIds[index]} data-reading-glyph-reveal={glyphEffect} data-reading-arrival-gate={customArrival && transform.arrivalOpacity > 0 || undefined} key={index} style={{ "--reading-glyph-delay": `${glyphStart - offset}ms`, "--reading-glyph-duration": `${glyphDuration}ms` } as CSSProperties}>{exit && exitAt !== undefined ? <span className="player-reading-departure" data-reading-exit={exit.effect === "custom" && glyphs.length > 240 ? "fade" : exit.effect} style={{ "--reading-exit-delay": `${exitAt + delay - offset}ms`, "--reading-exit-duration": `${plan.exitDurations?.[index]}ms`, "--reading-exit-x": `${exit.x}px`, "--reading-exit-y": `${exit.y}px`, "--reading-exit-scale": exit.scale / 100, "--reading-exit-rotate": `${exit.rotate}deg`, "--reading-exit-blur": `${exit.blur}px`, "--reading-exit-easing": exit.easing } as CSSProperties}>{ink}</span> : ink}</span>;
  })}</>;
}
export type { ReadingTimingPreview } from "./use-reading-timing-preview";
