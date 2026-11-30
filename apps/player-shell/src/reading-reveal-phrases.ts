import type { WebReadingRevealPartStyle, WebReadingRevealPhrase } from "@world-studio/project-domain";
import type { ReadingGlyph } from "./reading-reveal-sequence";
export interface ReadingPhrasePart { readonly start: number; readonly end: number; readonly phraseId: string; readonly partIndex: number; readonly value?: WebReadingRevealPartStyle; }
export interface ReadingPhraseMatch { readonly start: number; readonly end: number; readonly phraseId: string; readonly parts: readonly ReadingPhrasePart[]; }
/** Earlier rules own overlaps. Every boundary must align to a whole display unit, including ruby. */
export function readingRevealPhraseMatches(glyphs: readonly ReadingGlyph[], phrases: readonly WebReadingRevealPhrase[] = []): readonly ReadingPhraseMatch[] {
  const boundaries = new Map<number, number>(), claimed = new Set<number>(), matches: ReadingPhraseMatch[] = []; let text = "";
  glyphs.forEach((glyph, index) => { boundaries.set(text.length, index); text += glyph.text; }); boundaries.set(text.length, glyphs.length);
  for (const phrase of phrases) {
    if (!phrase.enabled) continue;
    const literal = phrase.parts.map(part => part.text).join(""); if (!literal) continue;
    let cursor = 0;
    while (cursor <= text.length - literal.length) {
      const found = text.indexOf(literal, cursor); if (found < 0) break; cursor = found + 1;
      let position = found; const parts: ReadingPhrasePart[] = [];
      for (let index = 0; index < phrase.parts.length; index++) {
        const part = phrase.parts[index]!, start = boundaries.get(position), end = boundaries.get(position + part.text.length); position += part.text.length;
        if (start === undefined || end === undefined || start >= end) break;
        parts.push({ start, end, phraseId: phrase.id, partIndex: index, ...(part.value ? { value: part.value } : {}) });
      }
      if (parts.length !== phrase.parts.length) continue;
      const start = parts[0]!.start, end = parts.at(-1)!.end;
      if (Array.from({ length: end - start }, (_, index) => start + index).some(index => claimed.has(index))) continue;
      for (let index = start; index < end; index++) claimed.add(index);
      matches.push({ start, end, phraseId: phrase.id, parts });
      if (phrase.match === "first") break; cursor = found + literal.length;
    }
  }
  return matches.sort((a, b) => a.start - b.start);
}
export function readingRevealPhraseGroups(glyphs: readonly ReadingGlyph[], automatic: readonly { readonly start: number; readonly end: number }[], phrases: readonly WebReadingRevealPhrase[] = []): readonly { readonly start: number; readonly end: number; readonly phraseId?: string; readonly partIndex?: number; readonly value?: WebReadingRevealPartStyle }[] {
  const matches = readingRevealPhraseMatches(glyphs, phrases); if (!matches.length) return automatic;
  const boundaries = new Set(automatic.flatMap(row => [row.start, row.end])), parts = new Map<number, ReadingPhrasePart>();
  for (const match of matches) {
    for (const point of boundaries) if (point > match.start && point < match.end) boundaries.delete(point);
    for (const part of match.parts) { boundaries.add(part.start); boundaries.add(part.end); parts.set(part.start, part); }
  }
  const starts = [...boundaries].sort((a, b) => a - b);
  return starts.slice(0, -1).map((start, index) => ({ start, end: starts[index + 1]!, ...parts.get(start) }));
}
