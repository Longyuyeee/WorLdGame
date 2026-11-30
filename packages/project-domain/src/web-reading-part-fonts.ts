import type { WebReadingReveal, WebReadingRevealPartStyle } from "./web-player-reading-objects";

export const webReadingRevealPartStyles = (reveal: WebReadingReveal | undefined): readonly WebReadingRevealPartStyle[] => reveal?.phrases?.flatMap(row => row.parts.flatMap(part => part.value ? [part.value] : [])) ?? [];
export const webReadingPartFontId = (style: WebReadingRevealPartStyle): string => style.font?.startsWith("asset:") ? style.font.slice(6) : "";
export const webReadingRevealFontReferences = (reveal: WebReadingReveal | undefined): readonly string[] => [...new Set(webReadingRevealPartStyles(reveal).map(webReadingPartFontId).filter(Boolean))];
export function remapWebReadingPartFont(style: WebReadingRevealPartStyle, replacement: (id: string) => string): WebReadingRevealPartStyle {
  const id = webReadingPartFontId(style); if (!id) return style;
  const next = replacement(id); return { ...style, font: next ? `asset:${next}` : "sans" };
}
export function remapWebReadingRevealFonts(reveal: WebReadingReveal, replacement: (id: string) => string): WebReadingReveal {
  return reveal.phrases ? { ...reveal, phrases: reveal.phrases.map(row => ({ ...row, parts: row.parts.map(part => part.value ? { ...part, value: remapWebReadingPartFont(part.value, replacement) } : part) })) } : reveal;
}
