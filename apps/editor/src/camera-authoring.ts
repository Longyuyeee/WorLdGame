import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { inspectDirectiveArguments, STAGE_EASINGS, type P0BatchOperation, type StageEasing } from "@world-studio/story-language";
import { derivePreviewStagePlan, resolvePreviewCameraGeometry, resolvePreviewCharacterGeometry, type PreviewCameraGeometry } from "./preview-media-runtime";

export interface CameraSettings extends PreviewCameraGeometry { readonly duration: number; readonly easing: StageEasing }
export interface CameraPreset { readonly name: string; readonly camera: CameraSettings }
export type CameraReuse = "all" | "composition" | "position" | "lens" | "timing";
export const CAMERA_DEFAULT: CameraSettings = { x: 0, y: 0, zoom: 1, rotation: 0, duration: 600, easing: "ease-in-out" };
export const CAMERA_FIELDS = ["x", "y", "zoom", "rotation", "duration", "easing"] as const;
export const CAMERA_STARTERS: readonly CameraPreset[] = [
  { name: "温柔推近", camera: { ...CAMERA_DEFAULT, zoom: 1.25, duration: 1600, easing: "ease-out" } },
  { name: "左侧特写", camera: { ...CAMERA_DEFAULT, x: 18, y: 5, zoom: 1.6, duration: 900, easing: "ease-out" } },
  { name: "右侧特写", camera: { ...CAMERA_DEFAULT, x: -18, y: 5, zoom: 1.6, duration: 900, easing: "ease-out" } },
  { name: "轻微倾斜", camera: { ...CAMERA_DEFAULT, zoom: 1.15, rotation: -4, duration: 700 } },
  { name: "回到全景", camera: { ...CAMERA_DEFAULT, duration: 1200 } }
];
export const cameraEqual = (a: CameraSettings, b: CameraSettings) => CAMERA_FIELDS.every(k => a[k] === b[k]);
export function validCamera(value: unknown): value is CameraSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as CameraSettings;
  return Object.keys(p).sort().join() === [...CAMERA_FIELDS].sort().join()
    && [p.x, p.y, p.zoom, p.rotation, p.duration].every(n => typeof n === "number" && Number.isFinite(n))
    && Math.abs(p.x) <= 100 && Math.abs(p.y) <= 100 && p.zoom >= .5 && p.zoom <= 3 && Math.abs(p.rotation) <= 30
    && p.duration >= 0 && p.duration <= 10_000 && (STAGE_EASINGS as readonly unknown[]).includes(p.easing);
}
export function cameraContext(statements: readonly StoryStatement[], selectedId: string) {
  const index = statements.findIndex(s => s.id === selectedId), selected = statements[index];
  if (!selected || !(selected.kind === "dialogue" || selected.kind === "narration" || selected.kind === "direction" && selected.command === "camera" && inspectDirectiveArguments(selected.summary).parameters.action !== "effect")) return null;
  let cue = selected.kind === "direction" ? selected : null;
  if (!cue) for (let i = index - 1; i >= 0; i--) { const row = statements[i]!; if (row.kind !== "direction") break; if (row.command === "camera" && inspectDirectiveArguments(row.summary).parameters.action !== "effect") { if (row.id.startsWith("camera_cue_")) cue = row; break; } }
  const plan = derivePreviewStagePlan(statements.slice(0, index + 1), index), sourceIndex = cue ? statements.indexOf(cue) : index;
  const before = derivePreviewStagePlan(statements.slice(0, sourceIndex), sourceIndex - 1);
  const parameters = cue ? inspectDirectiveArguments(cue.summary).parameters : {};
  const duration = /^(\d+(?:\.\d+)?)(ms|s)$/u.exec(parameters.duration ?? "");
  const settings: CameraSettings = {
    ...resolvePreviewCameraGeometry(plan.camera),
    duration: duration ? Math.min(10_000, Number(duration[1]) * (duration[2] === "s" ? 1000 : 1)) : CAMERA_DEFAULT.duration,
    easing: (STAGE_EASINGS as readonly string[]).includes(parameters.easing ?? "") ? parameters.easing as StageEasing : CAMERA_DEFAULT.easing
  };
  return { index, cue, from: resolvePreviewCameraGeometry(before.camera), settings };
}
const raw = (p: Record<string, string | number>) => Object.entries(p).map(([key, value]) => `${key}=${value}`).join(" ");
export function cameraApplication(statements: readonly StoryStatement[], selectedId: string, sceneId: string, value: CameraSettings, createId: (prefix: string) => string): readonly P0BatchOperation[] {
  const context = cameraContext(statements, selectedId);
  if (!context || !validCamera(value)) throw Error("请选择对白、旁白或镜头步骤，并修正镜头参数。");
  if (cameraEqual(context.settings, value)) return [];
  const argumentsRaw = raw({ action: "move", x: value.x, y: value.y, zoom: value.zoom, rotation: value.rotation, duration: `${value.duration}ms`, easing: value.easing });
  return context.cue ? [{ kind: "update", statementId: context.cue.id, patch: { argumentsRaw } }]
    : [{ kind: "insert", afterId: statements[context.index - 1]?.id ?? sceneId, node: { kind: "directive", id: createId("camera_cue"), command: "camera", argumentsRaw } }];
}
/** A single local composition, without audio or character animations. Camera playback uses this native stage. */
export function cameraPreview(project: CanonicalProject, statements: readonly StoryStatement[], selectedId: string, value: CameraSettings): CanonicalProject | null {
  const context = cameraContext(statements, selectedId), scene = project.scenes[0], chapter = project.chapters[0];
  if (!context || !scene || !chapter || !validCamera(value)) return null;
  const stage = derivePreviewStagePlan(statements.slice(0, context.index + 1), context.index), rows: JsonObject[] = [];
  if (stage.background) rows.push({ id: "camera_background", kind: "direction", command: "background", summary: raw({ action: "set", asset: stage.background.assetId }) });
  for (const [i, actor] of stage.characters.filter(p => !p.exiting).entries()) rows.push({ id: `camera_actor_${i}`, kind: "direction", command: "show", summary: raw({ action: "show", asset: actor.assetId, slot: actor.slot ?? "primary", z: actor.z ?? 0, ...resolvePreviewCharacterGeometry(actor), ...(actor.expression ? { expression: actor.expression } : {}), motion: "none" }) });
  rows.push({ id: "camera_target", kind: "direction", command: "camera", summary: raw({ action: "move", x: value.x, y: value.y, zoom: value.zoom, rotation: value.rotation, duration: "0ms", easing: "linear" }) },
    { id: "camera_line", kind: "narration", textId: "camera_words", text: "镜头构图 · 静音预览" }, { id: "camera_end", kind: "end", endingName: "镜头预览" });
  return { ...project, manifest: { ...project.manifest, projectId: "camera_authoring_preview", entrySceneId: scene.id }, chapters: [{ ...chapter, scenePaths: [`scenes/${scene.id}.json`] }], scenes: [scene], scripts: { [scene.id]: { schemaVersion: 1, sceneId: scene.id, statements: rows } }, layouts: { [scene.id]: { schemaVersion: 1, sceneId: scene.id, nodes: [] } }, testRoutes: { schemaVersion: 1, routes: [] } };
}
export function reuseCamera(current: CameraSettings, preset: CameraPreset, content: CameraReuse): CameraSettings {
  if (!validPreset(preset)) throw Error("镜头方案无效。");
  const source = preset.camera;
  switch (content) {
    case "all": return { ...source };
    case "composition": return { ...current, x: source.x, y: source.y, zoom: source.zoom, rotation: source.rotation };
    case "position": return { ...current, x: source.x, y: source.y };
    case "lens": return { ...current, zoom: source.zoom, rotation: source.rotation };
    case "timing": return { ...current, duration: source.duration, easing: source.easing };
  }
}
function validPreset(value: unknown): value is CameraPreset {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as CameraPreset;
  return Object.keys(p).sort().join() === "camera,name" && typeof p.name === "string" && p.name.trim() === p.name && p.name.length > 0 && p.name.length <= 60 && validCamera(p.camera);
}
function validLibrary(list: unknown): list is readonly CameraPreset[] {
  return Array.isArray(list) && list.length <= 32 && list.every(validPreset) && new Set(list.map(p => p.name)).size === list.length;
}
export function readCameraPresets(project: CanonicalProject): readonly CameraPreset[] {
  const list = project.ui.preservedFields?.cameraPresets ?? [];
  if (!validLibrary(list)) throw Error("镜头方案库无效，请保留工程并修正配置。");
  return list;
}
export function writeCameraPresets(project: CanonicalProject, list: readonly CameraPreset[]): CanonicalProject {
  if (!validLibrary(list)) throw Error("最多保存32个有效且名称不同的镜头方案，名称为1–60字。");
  return { ...project, ui: { ...project.ui, preservedFields: { ...project.ui.preservedFields, cameraPresets: JSON.parse(JSON.stringify(list)) as JsonObject[] } } };
}
export const cameraNumber = (n: number, min: number, max: number) => Number(Math.max(min, Math.min(max, n)).toFixed(4));
export type CameraMode = "pan" | "zoom" | "rotation";
export function cameraGesture(from: CameraSettings, mode: CameraMode, start: { x: number; y: number }, at: { x: number; y: number }, size: { width: number; height: number }, snap: boolean, axis: boolean): CameraSettings {
  if (![start.x, start.y, at.x, at.y, size.width, size.height].every(Number.isFinite) || size.width <= 0 || size.height <= 0) return from;
  if (mode === "pan") {
    let x = (at.x - start.x) / size.width * 100, y = (at.y - start.y) / size.height * 100;
    if (axis) { if (Math.abs(at.x - start.x) > Math.abs(at.y - start.y)) y = 0; else x = 0; }
    if (snap) { x = Math.round(x * 10) / 10; y = Math.round(y * 10) / 10; }
    return { ...from, x: x ? cameraNumber(from.x + x, -100, 100) : from.x, y: y ? cameraNumber(from.y + y, -100, 100) : from.y };
  }
  if (Math.hypot(start.x, start.y) < 1) return from;
  if (mode === "zoom") { let zoom = from.zoom * Math.hypot(at.x, at.y) / Math.hypot(start.x, start.y); if (snap) zoom = Math.round(zoom * 100) / 100; return { ...from, zoom: cameraNumber(zoom, .5, 3) }; }
  const angle = ((Math.atan2(at.y, at.x) - Math.atan2(start.y, start.x)) * 180 / Math.PI + 540) % 360 - 180;
  let rotation = from.rotation + angle; if (snap) rotation = Math.round(rotation / 5) * 5;
  return { ...from, rotation: cameraNumber(rotation, -30, 30) };
}
