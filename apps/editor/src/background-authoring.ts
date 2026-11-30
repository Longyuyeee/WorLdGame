import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import { backgroundAppearanceMotionEqual, DEFAULT_BACKGROUND_APPEARANCE_MOTION, BACKGROUND_COLOR_FIELDS, BACKGROUND_COMPOSITION_FIELDS, DEFAULT_BACKGROUND_APPEARANCE, backgroundAppearanceEqual, backgroundAppearanceParameters, DEFAULT_BACKGROUND_EFFECT, backgroundEffectParameters, readBackgroundEffect, validBackgroundEffect, type BackgroundEffect, type StoryStatement } from "@world-studio/story-core";
import { inspectDirectiveArguments, type P0BatchOperation } from "@world-studio/story-language";
import { derivePreviewStagePlan, resolvePreviewCharacterGeometry } from "./preview-media-runtime";
export interface BackgroundSettings { readonly assetId: string | null; readonly effect: BackgroundEffect }
export interface BackgroundPreset { readonly name: string; readonly background: BackgroundSettings }
export type BackgroundReuse = "all" | "image" | "effect" | "timing" | "mask" | "maskStyle" | "appearance" | "composition" | "color" | "motion" | "motionStart" | "motionTiming" | "motionComposition" | "motionColor";
export const BACKGROUND_STARTERS: readonly { name: string; description: string; effect: BackgroundEffect }[] = [
  { name: "直接切换", description: "不播放过渡，立即换图", effect: { ...DEFAULT_BACKGROUND_EFFECT } },
  { name: "柔和叠化", description: "前后两张图平滑交接", effect: { ...DEFAULT_BACKGROUND_EFFECT, kind: "dissolve", duration: 900 } },
  { name: "夜幕淡出淡入", description: "经过深色再进入新场景", effect: { ...DEFAULT_BACKGROUND_EFFECT, kind: "fade", duration: 1400 } },
  { name: "从右侧滑入", description: "新背景从右边移入", effect: { ...DEFAULT_BACKGROUND_EFFECT, kind: "slide", duration: 700, easing: "ease-out" } },
  { name: "从下方揭幕", description: "从下向上展开新背景", effect: { ...DEFAULT_BACKGROUND_EFFECT, kind: "wipe", direction: "down", duration: 1000 } },
  { name: "圆形展开", description: "从画面中心打开新背景", effect: { ...DEFAULT_BACKGROUND_EFFECT, kind: "iris", duration: 1200 } }
];
export const backgroundEqual = (a: BackgroundSettings, b: BackgroundSettings) => a.assetId === b.assetId && ([...Object.keys(DEFAULT_BACKGROUND_EFFECT), "maskAssetId", "maskSoftness", "maskInverted"] as (keyof BackgroundEffect)[]).every(k => a.effect[k] === b.effect[k]) && backgroundAppearanceEqual(a.effect.appearance, b.effect.appearance) && backgroundAppearanceMotionEqual(a.effect.appearanceMotion,b.effect.appearanceMotion);
export function backgroundAsset(project: CanonicalProject, id: string) { return project.assets.assets.find(a => (a.assetId ?? a.id) === id && (a.kind === "background" || a.kind === "cg") && (!a.source || String((a.source as JsonObject).mimeType).startsWith("image/"))); }
export function backgroundMaskAsset(project: CanonicalProject, id: string) { return project.assets.assets.find(a => (a.assetId ?? a.id) === id && (!a.source ? a.kind !== "audio" && a.kind !== "video" && a.kind !== "font" : String((a.source as JsonObject).mimeType).startsWith("image/"))); }
export function backgroundUsable(project: CanonicalProject, value: BackgroundSettings) { return validBackground(value) && (value.assetId === null || !!backgroundAsset(project, value.assetId)) && (value.effect.kind !== "mask" || !!backgroundMaskAsset(project, value.effect.maskAssetId!)); }
export function backgroundContext(statements: readonly StoryStatement[], selectedId: string) {
  const index = statements.findIndex(s => s.id === selectedId), selected = statements[index];
  if (!selected || !(selected.kind === "dialogue" || selected.kind === "narration" || selected.kind === "direction" && selected.command === "background")) return null;
  let cue = selected.kind === "direction" ? selected : null;
  if (!cue) for (let i = index - 1; i >= 0; i--) { const row = statements[i]!; if (row.kind !== "direction") break; if (row.command === "background") { if (row.id.startsWith("background_cue_")) cue = row; break; } }
  const sourceIndex = cue ? statements.indexOf(cue) : index;
  const stage = derivePreviewStagePlan(statements.slice(0, index + 1), index), before = derivePreviewStagePlan(statements.slice(0, sourceIndex), sourceIndex - 1);
  const parameters = cue ? inspectDirectiveArguments(cue.summary).parameters : {};
  const settings: BackgroundSettings = { assetId: stage.background?.assetId ?? null, effect: cue ? readBackgroundEffect(parameters, { duration: 360, easing: "linear" }) : { ...DEFAULT_BACKGROUND_EFFECT, ...(stage.background?.backgroundEffect?.appearance ? { appearance: stage.background.backgroundEffect.appearance } : {}) } };
  return { index, cue, settings, fromAssetId: before.background?.assetId ?? null, fromAppearance: before.background?.backgroundEffect?.appearance };
}
export function validBackground(value: unknown): value is BackgroundSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as BackgroundSettings;
  return Object.keys(p).sort().join() === "assetId,effect" && (p.assetId === null || typeof p.assetId === "string" && /^[A-Za-z][A-Za-z0-9._:-]{0,127}$/u.test(p.assetId)) && validBackgroundEffect(p.effect);
}
const raw = (p: Record<string, string | number>) => Object.entries(p).map(([k, v]) => `${k}=${v}`).join(" ");
export function backgroundApplication(project: CanonicalProject, statements: readonly StoryStatement[], selectedId: string, sceneId: string, value: BackgroundSettings, createId: (prefix: string) => string): readonly P0BatchOperation[] {
  const context = backgroundContext(statements, selectedId);
  if (!context || !backgroundUsable(project, value)) throw Error("请选择可用背景／CG和遮罩图片，并修正转场参数。");
  if (backgroundEqual(context.settings, value)) return [];
  const argumentsRaw = raw({ action: value.assetId ? "set" : "clear", ...(value.assetId ? { asset: value.assetId } : {}), ...backgroundEffectParameters(value.effect) });
  return context.cue ? [{ kind: "update", statementId: context.cue.id, patch: { argumentsRaw } }] : [{ kind: "insert", afterId: statements[context.index - 1]?.id ?? sceneId, node: { kind: "directive", id: createId("background_cue"), command: "background", argumentsRaw } }];
}
export function backgroundPreview(project: CanonicalProject, statements: readonly StoryStatement[], selectedId: string, value: BackgroundSettings): CanonicalProject | null {
  const context = backgroundContext(statements, selectedId), scene = project.scenes[0], chapter = project.chapters[0];
  if (!context || !scene || !chapter || !backgroundUsable(project, value)) return null;
  const stage = derivePreviewStagePlan(statements.slice(0, context.index + 1), context.index), rows: JsonObject[] = [];
  if (context.fromAssetId) rows.push({ id: "background_from", kind: "direction", command: "background", summary: raw({ action: "set", asset: context.fromAssetId, ...(context.fromAppearance ? backgroundAppearanceParameters(context.fromAppearance) : {}) }) });
  rows.push({ id: "background_target", kind: "direction", command: "background", summary: raw({ action: value.assetId ? "set" : "clear", ...(value.assetId ? { asset: value.assetId } : {}), ...backgroundEffectParameters(value.effect) }) });
  if (stage.camera) rows.push({ id: "background_camera", kind: "direction", command: "camera", summary: raw({ action: "move", x: stage.camera.x, y: stage.camera.y, zoom: stage.camera.zoom, rotation: stage.camera.rotation, duration: "0ms" }) });
  for (const [i, actor] of stage.characters.filter(a => !a.exiting).entries()) rows.push({ id: `background_actor_${i}`, kind: "direction", command: "show", summary: raw({ action: "show", asset: actor.assetId, slot: actor.slot ?? "primary", z: actor.z ?? 0, ...resolvePreviewCharacterGeometry(actor), ...(actor.expression ? { expression: actor.expression } : {}), motion: "none" }) });
  rows.push({ id: "background_line", kind: "narration", textId: "background_words", text: "背景转场 · 静音参考" }, { id: "background_end", kind: "end", endingName: "背景预览" });
  return { ...project, manifest: { ...project.manifest, projectId: "background_authoring_preview", entrySceneId: scene.id }, chapters: [{ ...chapter, scenePaths: [`scenes/${scene.id}.json`] }], scenes: [scene], scripts: { [scene.id]: { schemaVersion: 1, sceneId: scene.id, statements: rows } }, layouts: { [scene.id]: { schemaVersion: 1, sceneId: scene.id, nodes: [] } }, testRoutes: { schemaVersion: 1, routes: [] } };
}
function validPreset(value: unknown): value is BackgroundPreset {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as BackgroundPreset;
  return Object.keys(p).sort().join() === "background,name" && typeof p.name === "string" && p.name.trim() === p.name && p.name.length > 0 && p.name.length <= 60 && validBackground(p.background);
}
function validLibrary(value: unknown): value is readonly BackgroundPreset[] { return Array.isArray(value) && value.length <= 32 && value.every(validPreset) && new Set(value.map(p => p.name)).size === value.length; }
export function readBackgroundPresets(project: CanonicalProject): readonly BackgroundPreset[] { const list = project.ui.preservedFields?.backgroundPresets ?? []; if (!validLibrary(list)) throw Error("背景方案库无效，请保留工程并修正配置。"); return list; }
export function writeBackgroundPresets(project: CanonicalProject, list: readonly BackgroundPreset[]): CanonicalProject { if (!validLibrary(list)) throw Error("最多保存32个有效且名称不同的背景方案，名称为1–60字。"); return { ...project, ui: { ...project.ui, preservedFields: { ...project.ui.preservedFields, backgroundPresets: JSON.parse(JSON.stringify(list)) as JsonObject[] } } }; }
export function reuseBackground(project: CanonicalProject, current: BackgroundSettings, preset: BackgroundPreset, content: BackgroundReuse): BackgroundSettings {
  if (!validPreset(preset)) throw Error("背景方案无效。");
  const source = preset.background;
  if ((content === "all" || content === "image") && source.assetId && !backgroundAsset(project, source.assetId)) throw Error("方案图片已缺失；可只借用转场，或先重新选择背景。");
  if ((content === "all" || content === "effect" || content === "mask") && source.effect.maskAssetId && !backgroundMaskAsset(project, source.effect.maskAssetId)) throw Error("方案遮罩图片已缺失；可只借用用时、边缘设置或背景图片。");
  if (content === "mask") {
    if (!source.effect.maskAssetId) throw Error("这个方案没有遮罩图片。");
    return { ...current, effect: { ...current.effect, kind: "mask", maskAssetId: source.effect.maskAssetId } };
  }
  if (content === "maskStyle") return { ...current, effect: { ...current.effect, maskSoftness: source.effect.maskSoftness ?? 25, maskInverted: source.effect.maskInverted ?? false } };
  if (content === "all") return { ...source, effect: { ...source.effect } };
  if (content === "image") return { ...current, assetId: source.assetId };
  if (content === "effect") { const { appearance: _look, appearanceMotion:_motion, ...transition } = source.effect; return { ...current, effect: { ...transition, ...(current.effect.appearance ? { appearance: { ...current.effect.appearance } } : {}), ...(current.effect.appearanceMotion?{appearanceMotion:current.effect.appearanceMotion}:{}) } }; }
  if (["motion","motionStart","motionTiming","motionComposition","motionColor"].includes(content)) {
    const m=source.effect.appearanceMotion;if(!m)throw Error("这个方案没有背景外观变化，可先启用并保存。");
    const base=current.effect.appearanceMotion??DEFAULT_BACKGROUND_APPEARANCE_MOTION;
    const motion=content==="motion"?m:content==="motionStart"?{...base,source:m.source,from:m.from}:content==="motionComposition"?{...base,composition:m.composition}:content==="motionColor"?{...base,color:m.color}:{...base,composition:{...base.composition,duration:m.composition.duration,delay:m.composition.delay,easing:m.composition.easing},color:{...base.color,duration:m.color.duration,delay:m.color.delay,easing:m.color.easing}};
    return {...current,effect:{...current.effect,appearanceMotion:JSON.parse(JSON.stringify(motion))}};
  }
  if (content === "appearance" || content === "composition" || content === "color") {
    const look = source.effect.appearance ?? DEFAULT_BACKGROUND_APPEARANCE;
    const fields = content === "composition" ? BACKGROUND_COMPOSITION_FIELDS : content === "color" ? BACKGROUND_COLOR_FIELDS : [...BACKGROUND_COMPOSITION_FIELDS, ...BACKGROUND_COLOR_FIELDS];
    return { ...current, effect: { ...current.effect, appearance: { ...DEFAULT_BACKGROUND_APPEARANCE, ...current.effect.appearance, ...Object.fromEntries(fields.map(key => [key, look[key]])) } } };
  }
  return { ...current, effect: { ...current.effect, duration: source.effect.duration, easing: source.effect.easing } };
}
