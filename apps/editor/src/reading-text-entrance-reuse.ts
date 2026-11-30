import { WEB_READING_REVEAL_EASINGS, type WebReadingTextEntrance } from "@world-studio/project-domain";

export const READING_TEXT_ENTRANCE_FIELDS = {
  delay: "等待时间",
  duration: "播放时长",
  opacity: "起始不透明度",
  x: "横向位移",
  y: "纵向位移",
  scale: "起始缩放",
  rotate: "起始旋转",
  blur: "起始柔焦",
  easing: "缓动",
} as const;
export type ReadingTextEntranceField = keyof typeof READING_TEXT_ENTRANCE_FIELDS;
export const READING_ENTRANCE_TIME_FIELDS = ["delay", "duration"] as const;
export const READING_ENTRANCE_VISUAL_FIELDS = ["opacity", "x", "y", "scale", "rotate", "blur", "easing"] as const;
export function readingTextEntranceValue(value: WebReadingTextEntrance, field: ReadingTextEntranceField): string {
  if (field === "easing") return WEB_READING_REVEAL_EASINGS[value.easing];
  const units = { delay: " ms", duration: " ms", opacity: "%", x: " px", y: " px", scale: "%", rotate: "°", blur: " px" };
  return `${value[field]}${units[field]}`;
}

/** Partial reuse leaves an absent entrance off and never takes unselected source values. */
export function takeReadingTextEntranceFields(
  current: WebReadingTextEntrance | undefined, source: WebReadingTextEntrance | undefined,
  fields: readonly ReadingTextEntranceField[],
): WebReadingTextEntrance | undefined {
  if (!current || !source || fields.every(field => current[field] === source[field])) return current;
  return { ...current, ...Object.fromEntries(fields.map(field => [field, source[field]])) };
}
