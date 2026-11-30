import {
  applyWebReadingTextEffect, isWebReadingTextEffect, WEB_READING_TEXT_EFFECT_PART_LABELS,
  type WebReadingEffectPreset, type WebReadingObject, type WebReadingTextEffect, type WebReadingTextEffectPart,
} from "@world-studio/project-domain";
import type { ReadingTextParameterGroup } from "./reading-text-parameter-reuse";

export type ReadingTextPreset = Extract<WebReadingEffectPreset, { kind: "text" }>;

export const READING_TEXT_PRESET_STAGES = {
  reveal: "逐字呈现", textEntrance: "整段入场", textMotion: "连续动效",
} as const satisfies Record<ReadingTextParameterGroup, string>;
export const READING_TEXT_PRESET_STAGE_IDS = Object.keys(READING_TEXT_PRESET_STAGES) as ReadingTextParameterGroup[];
export const READING_TEXT_EFFECT_PARTS = Object.keys(WEB_READING_TEXT_EFFECT_PART_LABELS) as WebReadingTextEffectPart[];

/** Show only the preset's affected groups against the current sample's other settings. */
export function readingTextPresetAudition(object: WebReadingObject, before: WebReadingTextEffect, after: WebReadingTextEffect) {
  const parts = READING_TEXT_EFFECT_PARTS.filter(part => Object.hasOwn(before, part) || Object.hasOwn(after, part));
  return {
    parts,
    before: applyWebReadingTextEffect(object, before, parts),
    after: isWebReadingTextEffect(after) ? applyWebReadingTextEffect(object, after, parts) : undefined,
  };
}
