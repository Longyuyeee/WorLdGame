import type { LayeredPortrait, PortraitLayer } from "./layered-portrait";
import type { CanonicalProject, JsonObject } from "./types";

export interface PortraitBlink extends JsonObject {
  readonly layerId: string;
  readonly imageAssetId: string;
  readonly intervalMs: number;
  readonly variationMs: number;
  readonly closedMs: number;
}

export interface PortraitMouth extends JsonObject {
  readonly layerId: string;
  readonly imageAssetId: string;
  readonly speakerId: string;
  readonly source: "voice" | "text" | "reveal";
  readonly cadenceMs: number;
  readonly sensitivity: number;
}

export interface PortraitPerformance extends JsonObject {
  readonly blink?: PortraitBlink;
  readonly mouth?: PortraitMouth;
  readonly fadeMs: number;
}

export interface PortraitMouthMark extends JsonObject {
  readonly at: number;
  readonly duration: number;
}

export interface PortraitMouthCue extends JsonObject {
  readonly sceneId: string;
  readonly textId: string;
  readonly portraitAssetId: string;
  readonly marks: readonly PortraitMouthMark[];
}

export const PORTRAIT_EYE_DEFAULTS = { intervalMs: 2800, variationMs: 450, closedMs: 140 };
export const PORTRAIT_MOUTH_DEFAULTS = { cadenceMs: 125, sensitivity: 55 };
export const PORTRAIT_MARK_LIMIT = 32;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u.test(value);
const whole = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

export function isPortraitPerformance(value: unknown, layers: readonly PortraitLayer[]): value is PortraitPerformance {
  if (!object(value) || !whole(value.fadeMs, 0, 1600)) return false;
  const hasLayer = (layerId: unknown, role: "eyes" | "mouth") => layers.some(row => row.layerId === layerId && row.role === role && row.visible && row.opacity > 0);
  const blink = value.blink, mouth = value.mouth;
  return (blink === undefined || object(blink) && hasLayer(blink.layerId, "eyes") && id(blink.imageAssetId)
      && whole(blink.intervalMs, 600, 12000) && whole(blink.variationMs, 0, Math.floor(blink.intervalMs / 4))
      && whole(blink.closedMs, 50, 300))
    && (mouth === undefined || object(mouth) && hasLayer(mouth.layerId, "mouth") && id(mouth.imageAssetId) && id(mouth.speakerId)
      && (mouth.source === "voice" || mouth.source === "text" || mouth.source === "reveal") && whole(mouth.cadenceMs, 80, 320) && whole(mouth.sensitivity, 1, 100));
}

export function isPortraitMouthMarks(value: unknown): value is readonly PortraitMouthMark[] {
  if (!Array.isArray(value) || value.length > PORTRAIT_MARK_LIMIT) return false;
  let end = 0;
  for (const mark of value) {
    if (!object(mark) || !whole(mark.at, 0, 120000) || !whole(mark.duration, 40, 5000) || mark.at < end) return false;
    end = mark.at + mark.duration;
  }
  return true;
}

export function portraitMouthCues(project: CanonicalProject): readonly PortraitMouthCue[] {
  const raw = project.characters.preservedFields?.portraitMouthCues;
  if (!Array.isArray(raw)) return [];
  const cues: PortraitMouthCue[] = [];
  for (const entry of raw) {
    if (object(entry) && id(entry.sceneId) && id(entry.textId) && id(entry.portraitAssetId) && isPortraitMouthMarks(entry.marks)) {
      cues.push({ sceneId: entry.sceneId, textId: entry.textId, portraitAssetId: entry.portraitAssetId, marks: entry.marks });
    }
  }
  return cues;
}

export function writePortraitMouthCue(project: CanonicalProject, scope: Pick<PortraitMouthCue, "sceneId" | "textId" | "portraitAssetId">,
  marks: readonly PortraitMouthMark[] | undefined): CanonicalProject {
  const rows = portraitMouthCues(project);
  const remaining = rows.filter(row => row.sceneId !== scope.sceneId || row.textId !== scope.textId || row.portraitAssetId !== scope.portraitAssetId);
  if (!marks && remaining.length === rows.length) return project;
  if (marks && !isPortraitMouthMarks(marks)) throw Error("口型标记应按时间排列，张嘴区间不能重叠。");
  return { ...project, characters: { ...project.characters, preservedFields: {
    ...project.characters.preservedFields, portraitMouthCues: marks ? [...remaining, { ...scope, marks }] : remaining,
  } } };
}

export function portraitPerformanceAssets(portrait: LayeredPortrait): readonly string[] {
  const { blink, mouth } = portrait.performance ?? {};
  if (!blink && !mouth) return [];
  return [...new Set([portrait.bodyAssetId, ...portrait.layers.filter(row => row.visible && row.opacity > 0).map(row => row.assetId),
    ...(blink ? [blink.imageAssetId] : []), ...(mouth ? [mouth.imageAssetId] : [])])];
}

export function portraitBlinkAt(blink: PortraitBlink, ms: number, seed: number): boolean {
  const current = Math.floor(ms / blink.intervalMs);
  return [current, current + 1].some(cycle => {
    if (cycle < 1) return false;
    const hash = (Math.imul(seed ^ cycle, 2654435761) >>> 0) % 1024;
    const start = cycle * blink.intervalMs + (hash / 511.5 - 1) * blink.variationMs;
    return ms >= start && ms < start + blink.closedMs;
  });
}

export function portraitMouthAt(mouth: PortraitMouth, ms: number, glyphs: number, marks?: readonly PortraitMouthMark[]): boolean {
  if (marks) return marks.some(mark => ms >= mark.at && ms < mark.at + mark.duration);
  if (ms >= Math.min(8000, glyphs * mouth.cadenceMs) || ms < 0) return false;
  return ms % mouth.cadenceMs < mouth.cadenceMs * 0.56;
}

export function portraitLayerBox(layer: PortraitLayer, size: { width: number; height: number }, image: { width: number; height: number }) {
  const width = size.width * layer.width / 100, height = width * image.height / image.width;
  return {
    width, height,
    x: size.width * layer.x / 100 - width * layer.anchorX / 100,
    y: size.height * layer.y / 100 - height * layer.anchorY / 100,
  };
}
