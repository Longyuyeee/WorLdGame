import type { WebReadingReveal, WebReadingRhythm, WebReadingRevealPartStyle, WebReadingSequence } from "@world-studio/project-domain";
import { webReadingSegmentWeight } from "@world-studio/project-domain";

import { readingRevealPhraseGroups } from "./reading-reveal-phrases";

export interface ReadingGlyph { readonly text: string; readonly annotation?: string; }
export interface ReadingRevealGroup { readonly start: number; readonly end: number; readonly rank: number; readonly at: number; readonly arrivedAt: number; readonly exitAt?: number; readonly endAt: number; readonly phraseId?: string; readonly partIndex?: number; readonly value?: WebReadingRevealPartStyle; }
const continuation = (text: string) => /^[\s，、,；;：:。！？!?…."'”’」』】）》)\]»—]+$/u.test(text);
function pauseAt(glyphs: readonly ReadingGlyph[], index: number, rhythm: WebReadingRhythm): number {
  const text = glyphs[index]!.text;
  const decimal = text === "." && /\d$/u.test(glyphs[index - 1]?.text ?? "") && /^\d/u.test(glyphs[index + 1]?.text ?? "");
  return /[\r\n]/u.test(text) ? rhythm.newline : /[。！？!?…]$/u.test(text) || !decimal && /\.$/u.test(text) ? rhythm.sentence : /[，、,；;：:—]$/u.test(text) ? rhythm.comma : 0;
}
export function readingRhythmOffsets(glyphs: readonly ReadingGlyph[], interval: number, rhythm: WebReadingRhythm, speed = 1): readonly number[] {
  const offsets: number[] = []; let clock = 0, pending = 0;
  for (let index = 0; index < glyphs.length; index++) {
    offsets.push(clock); pending = Math.max(pending, pauseAt(glyphs, index, rhythm) / speed);
    if (index < glyphs.length - 1) { clock += interval; if (!continuation(glyphs[index + 1]!.text)) { clock += pending; pending = 0; } }
  }
  return offsets;
}
/** Word boundaries are accepted only between whole graphemes/ruby units. Punctuation follows its preceding group. */
export function readingRevealGroups(glyphs: readonly ReadingGlyph[], mode: NonNullable<WebReadingReveal["group"]> = "character", locale = "und"): readonly { readonly start: number; readonly end: number }[] {
  if (!glyphs.length) return [];
  if (mode === "character") return glyphs.map((_, index) => ({ start: index, end: index + 1 }));
  const starts = [0];
  if (mode === "word") {
    const boundaries = new Map<number, number>(); let text = "";
    glyphs.forEach((unit, index) => { boundaries.set(text.length, index); text += unit.text; });
    if (typeof Intl.Segmenter === "function") {
      const segmenter = new Intl.Segmenter(locale === "und" ? undefined : locale, { granularity: "word" });
      let seenWord = false;
      for (const part of segmenter.segment(text)) if (part.isWordLike) { const boundary = boundaries.get(part.index); if (seenWord && boundary !== undefined && boundary > 0) starts.push(boundary); seenWord = true; }
    } else {
      for (let index = 1; index < glyphs.length; index++) if (!continuation(glyphs[index]!.text) && continuation(glyphs[index - 1]!.text)) starts.push(index);
    }
  } else {
    let pending = false;
    for (let index = 0; index < glyphs.length; index++) {
      const unit = glyphs[index]!.text;
      if (pending && !continuation(unit)) { starts.push(index); pending = false; }
      const decimal = unit === "." && /\d$/u.test(glyphs[index - 1]?.text ?? "") && /^\d/u.test(glyphs[index + 1]?.text ?? "");
      if (/[。！？!?…\r\n]/u.test(unit) || unit === "." && !decimal) pending = true;
    }
  }
  return starts.map((start, index) => ({ start, end: starts[index + 1] ?? glyphs.length }));
}
export function readingRevealRanks(count: number, order: NonNullable<WebReadingReveal["order"]> = "forward"): readonly number[] {
  const weights = Array.from({ length: count }, (_, index) => order === "reverse" ? count - 1 - index : order === "center" ? Math.abs(2 * index - (count - 1)) : order === "edges" ? Math.min(index, count - 1 - index) : order === "together" ? 0 : index);
  const sorted = [...new Set(weights)].sort((a, b) => a - b), ranks = new Map(sorted.map((value, rank) => [value, rank]));
  return weights.map(value => ranks.get(value)!);
}
/** Curves reshape the stagger span; each completed batch adds a separate pause. Paired ranks stay simultaneous. */
export function readingSequenceOffsets(count: number, stagger: number, order: NonNullable<WebReadingReveal["order"]> = "forward", sequence?: WebReadingSequence): readonly number[] {
  const ranks = readingRevealRanks(count, order), last = Math.max(0, ...ranks);
  const times = [0]; let previous = 0;
  for (let rank = 1; rank <= last; rank++) {
    const p = rank / last, curved = sequence?.curve === "accelerate" ? 1 - (1 - p) ** 2 : sequence?.curve === "decelerate" ? p ** 2 : p, base = Math.round(curved * last * stagger);
    const segment = sequence?.segments?.find(row => rank >= row.from && rank < row.to), speed = segment?.speed ?? 100, weight = segment ? webReadingSegmentWeight(segment, rank) : 100;
    times.push(times[rank - 1]! + Math.round((base - previous) * weight / speed)); previous = base;
  }
  return ranks.map(rank => times[rank]! + (sequence ? Math.floor(rank / sequence.batchSize) * sequence.batchPause : 0) + (sequence?.pauses?.reduce((wait, point) => wait + (rank >= point.after ? point.duration : 0), 0) ?? 0));
}
export function readingRevealSchedule(glyphs: readonly ReadingGlyph[], config: WebReadingReveal, locale = "und", speed = 1, glyphDuration = config.effect === "typewriter" ? 1 : config.duration / speed) {
  const group = config.group ?? "character", order = config.order ?? "forward", groups = readingRevealPhraseGroups(glyphs, readingRevealGroups(glyphs, group, locale), config.phrases), ranks = readingRevealRanks(groups.length, order);
  const interval = (group === "character" ? config.interval : config.groupInterval ?? 400) / speed, offsets: number[] = new Array(glyphs.length).fill(0);
  if (group === "character" && order === "forward" && !groups.some(row => "phraseId" in row)) {
    const times = config.rhythm ? readingRhythmOffsets(glyphs, interval, config.rhythm, speed) : glyphs.map((_, index) => index * interval);
    offsets.splice(0, offsets.length, ...times);
  } else {
    const tiers: number[][] = [];
    ranks.forEach((rank, index) => (tiers[rank] ??= []).push(index));
    let clock = 0, pending = 0;
    for (let tier = 0; tier < tiers.length; tier++) {
      for (const index of tiers[tier]!) {
        const range = groups[index]!;
        for (let glyph = range.start; glyph < range.end; glyph++) offsets[glyph] = clock;
        if (config.rhythm) {
          for (let glyph = range.end - 1; glyph >= range.start && continuation(glyphs[glyph]!.text); glyph--) pending = Math.max(pending, pauseAt(glyphs, glyph, config.rhythm) / speed);
        }
      }
      if (tier < tiers.length - 1) {
        clock += interval;
        if (tiers[tier + 1]!.some(index => glyphs.slice(groups[index]!.start, groups[index]!.end).some(unit => !continuation(unit.text)))) { clock += pending; pending = 0; }
      }
    }
  }
  const durations: number[] = new Array(glyphs.length).fill(glyphDuration);
  for (const range of groups) {
    const value = "value" in range ? range.value : undefined;
    if (!value) continue;
    const effect = value.effect ?? config.effect;
    const localOffsets = readingSequenceOffsets(range.end - range.start, value.stagger ?? 0, value.glyphOrder, value.sequence);
    for (let index = range.start; index < range.end; index++) {
      offsets[index] = (value.at !== undefined ? value.at / speed : offsets[index]! + (value.delay ?? 0) / speed) + localOffsets[index - range.start]! / speed;
      durations[index] = effect === "instant" || effect === "typewriter" ? 1 : value.duration !== undefined ? value.duration / speed : config.effect === "typewriter" || config.effect === "instant" ? config.duration / speed : glyphDuration;
    }
  }
  let scale = offsets.reduce((factor, time, index) => time > 0 ? Math.min(factor, Math.max(0, 30000 - durations[index]!) / time) : factor, 1);
  for (const range of groups) {
    const exit = "value" in range ? range.value?.exit : undefined;
    if (!exit) continue;
    const tail = Math.max(...readingSequenceOffsets(range.end - range.start, exit.stagger, exit.order, exit.sequence));
    for (let glyph = range.start; glyph < range.end; glyph++) {
      const clock = offsets[glyph]! + (exit.hold + tail) / speed, fixed = durations[glyph]! + (exit.effect === "instant" ? 1 : exit.duration / speed);
      if (clock > 0) scale = Math.min(scale, Math.max(0, 30000 - fixed) / clock);
    }
  }
  const startTimes = groups.map(range => Math.min(...offsets.slice(range.start, range.end)) * scale), actualRanks = new Map([...new Set(startTimes)].sort((a, b) => a - b).map((time, rank) => [time, rank]));
  const exitOffsets: (number | undefined)[] = new Array(glyphs.length).fill(undefined), exitDurations: (number | undefined)[] = new Array(glyphs.length).fill(undefined);
  const scheduled = groups.map((range, index): ReadingRevealGroup => {
    const arrivedAt = Math.max(...offsets.slice(range.start, range.end).map((time, i) => time * scale + durations[range.start + i]!)), exit = "value" in range ? range.value?.exit : undefined;
    let exitAt: number | undefined, endAt = arrivedAt;
    if (exit) {
      exitAt = arrivedAt + exit.hold / speed * scale;
      const localOffsets = readingSequenceOffsets(range.end - range.start, exit.stagger, exit.order, exit.sequence);
      for (let glyph = range.start; glyph < range.end; glyph++) { exitOffsets[glyph] = exitAt + localOffsets[glyph - range.start]! / speed * scale; exitDurations[glyph] = exit.effect === "instant" ? 1 : exit.duration / speed; }
      endAt = Math.max(...exitOffsets.slice(range.start, range.end).map((time, i) => time! + exitDurations[range.start + i]!));
    }
    return { ...range, rank: actualRanks.get(startTimes[index]!)!, at: startTimes[index]!, arrivedAt, ...(exitAt !== undefined ? { exitAt } : {}), endAt };
  });
  return { offsets: offsets.map(time => time * scale), durations, exitOffsets, exitDurations, groups: scheduled, duration: Math.min(30000, Math.ceil(Math.max(0, ...scheduled.map(row => row.endAt)))), interval: interval * scale, timeScale: scale };
}
