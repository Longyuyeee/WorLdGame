import {webScreenImageFrames} from './web-player-screens';
import {readingEventStageReferences} from './web-reading-event-stage';
import type { CanonicalProject, JsonObject } from "./types";
import { isWebPlayerSkin, webPlayerFontAssets, webPlayerSkinFontAssetId, webPlayerSkinImageReferences, webPlayerSkinLocalFontReferences, type WebPlayerSkin } from "./web-player-skin";
import { isWebPlayerLayout, WEB_LAYOUT_COMPONENT_LIMIT } from "./web-player-layout";
import { webPlayerSkinComponents } from "./web-player-skin";
import { effectiveWebLayoutComponentImage, webLayoutComponentFontReferences, webLayoutComponentImageReferences, WEB_LAYOUT_VISUAL_STATES } from "./web-layout-component-resources";
import { mergeWebLayoutAppearanceState } from "./web-layout-appearance-states";
import { resolveWebSaveButtonLook, webSavedButtonLookLayers, WEB_SAVE_BUTTON_SAMPLES } from "./web-button-looks";
import { resolveWebReadingToolbarButton, WEB_READING_TOOLBAR_STATES, WEB_READING_TOOLBAR_TARGETS } from "./web-reading-toolbar";

export interface WebPlayerAppearance {
  readonly schemaVersion: 1;
  readonly theme: "midnight" | "paper";
  readonly accent: "violet" | "teal" | "rose";
  readonly titleTagline: string;
  readonly coverAssetId: string;
  readonly landscapeFrame?: "fit";
  readonly storyStarts?: readonly WebStoryStart[];
  readonly newGameEntry?: "first";
  readonly storyStartLayout?: "directory";
  readonly skin?: WebPlayerSkin;
}
export interface WebStoryStart extends JsonObject {
  readonly sceneId: string;
  readonly title: string;
  readonly description: string;
  readonly coverAssetId?: string;
  readonly figureAssetId?: string;
}
export function webStoryStartImageIds(entries: readonly WebStoryStart[] = []): string[] {
  return entries.flatMap(row => [row.coverAssetId, row.figureAssetId].filter((id): id is string => !!id));
}
export const WEB_STORY_START_LIMIT = 16;
export const WEB_STORY_START_TITLE_LIMIT = 48;
export const WEB_STORY_START_DESCRIPTION_LIMIT = 180;

function validStoryStarts(value: unknown): value is readonly WebStoryStart[] {
  if (!Array.isArray(value) || value.length > WEB_STORY_START_LIMIT) return false;
  const ids = new Set<string>();
  return value.every(row => {
    if (!row || typeof row.sceneId !== "string" || !row.sceneId.trim() || ids.has(row.sceneId) ||
        typeof row.title !== "string" || !row.title.trim() || row.title.length > WEB_STORY_START_TITLE_LIMIT ||
        typeof row.description !== "string" || row.description.length > WEB_STORY_START_DESCRIPTION_LIMIT ||
        [row.coverAssetId, row.figureAssetId].some(id => id !== undefined && (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(id)))) return false;
    ids.add(row.sceneId);
    return true;
  });
}
export function readWebStoryStarts(project: CanonicalProject): readonly WebStoryStart[] {
  const appearance = project.ui.preservedFields?.webPlayerAppearance;
  if (!appearance || typeof appearance !== "object" || Array.isArray(appearance)) return [];
  const { schemaVersion, storyStarts } = appearance as JsonObject;
  return schemaVersion === 1 && validStoryStarts(storyStarts)
    ? storyStarts.filter(row => project.scenes.some(scene => scene.id === row.sceneId)) : [];
}
export const DEFAULT_WEB_PLAYER_APPEARANCE: WebPlayerAppearance = {
  schemaVersion: 1, theme: "midnight", accent: "violet", titleTagline: "", coverAssetId: ""
};
export function isWebPlayerAppearance(value: unknown): value is WebPlayerAppearance {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return item.schemaVersion === 1 && typeof item.theme === "string" && ["midnight", "paper"].includes(item.theme) &&
    typeof item.accent === "string" && ["violet", "teal", "rose"].includes(item.accent) &&
    typeof item.titleTagline === "string" && item.titleTagline.length <= 200 &&
    (item.landscapeFrame === undefined || item.landscapeFrame === "fit") &&
    (item.storyStartLayout === undefined || item.storyStartLayout === "directory") &&
    (item.newGameEntry === undefined || item.newGameEntry === "first") &&
    typeof item.coverAssetId === "string" && (item.coverAssetId === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(item.coverAssetId)) &&
    (item.skin === undefined || isWebPlayerSkin(item.skin));
}
export function readWebPlayerAppearance(project: CanonicalProject): WebPlayerAppearance | null {
  const value = project.ui.preservedFields?.webPlayerAppearance;
  if (!isWebPlayerAppearance(value)) return null;
  const starts = readWebStoryStarts(project);
  return { schemaVersion: 1, theme: value.theme, accent: value.accent, titleTagline: value.titleTagline, coverAssetId: value.coverAssetId,
    ...(value.landscapeFrame ? { landscapeFrame: value.landscapeFrame } : {}),
    ...(starts.length ? { storyStarts: starts, ...(value.storyStartLayout ? {storyStartLayout:value.storyStartLayout} : {}), ...(value.newGameEntry ? {newGameEntry:value.newGameEntry} : {}) } : {}), ...(value.skin ? { skin: JSON.parse(JSON.stringify(value.skin)) as WebPlayerSkin } : {}) };
}
export function webPlayerCoverAssets(project: CanonicalProject): readonly JsonObject[] {
  return project.assets.assets.filter(asset => {
    const source = asset.source as JsonObject | undefined;
    const metadata = asset.assetIndexMetadata as JsonObject | undefined;
    const inspection = metadata?.inspection as JsonObject | undefined;
    return ["image/png", "image/jpeg", "image/webp"].includes(String(source?.mimeType)) &&
      typeof source?.byteLength === "number" && source.byteLength > 0 && source.byteLength <= 8 * 1024 * 1024 &&
      inspection?.status === "pass" && Number.isSafeInteger(inspection.width) && Number.isSafeInteger(inspection.height) &&
      Number(inspection.width) > 0 && Number(inspection.height) > 0 && Number(inspection.width) * Number(inspection.height) <= 4_194_304;
  });
}
export function applyWebPlayerAppearance(project: CanonicalProject, value: WebPlayerAppearance): CanonicalProject {
  if (value?.skin?.layout !== undefined && !isWebPlayerLayout(value.skin.layout)) throw new Error(`请检查自由布局：偏移 -50～50、宽度 12～100、高度 8～90、安全间距 12～40，均为整数；每页最多${WEB_LAYOUT_COMPONENT_LIMIT}个组件，按钮文字最多 48 字，其他文字最多 200 字。动作需使用本页支持的功能。`);
  if (!isWebPlayerAppearance(value)) throw new Error("请检查玩家主题、配色、外观参数和标题简介（最多 200 字）。");
  if (value.storyStarts !== undefined && (!validStoryStarts(value.storyStarts) ||
      value.storyStarts.some(row => !project.scenes.some(scene => scene.id === row.sceneId)))) {
    throw new Error("请选择有效且不重复的开始场景，并填写段落名称。");
  }
  if (value.storyStarts?.length) {
    const images = new Set(webPlayerCoverAssets(project).map(asset => asset.assetId ?? asset.id));
    const missing = value.storyStarts.find(entry => webStoryStartImageIds([entry]).some(id => !images.has(id)));
    if (missing) throw new Error(`请为「${missing.title}」重新选择可用的章节封面或前景图。`);
  }
  if (value.coverAssetId && !webPlayerCoverAssets(project).some(asset => String(asset.assetId ?? asset.id) === value.coverAssetId)) {
    throw new Error("封面素材缺失或不受支持，请重新选择。支持已检查、不超过 8 MB / 400 万像素的 PNG/JPEG/WebP。");
  }
  if (value.skin) {
    for(const id of (value.skin.readingEvents??[]).flatMap(r=>readingEventStageReferences(r.stage))){const asset=project.assets.assets.find(a=>(a.assetId??a.id)===id),mime=(asset?.source as JsonObject|undefined)?.mimeType;if(!asset||typeof mime==='string'&&!mime.startsWith('image/'))throw Error(`条件舞台图片“${id}”缺失或类型不符，请重新对应。`);}
    const fonts = new Set(webPlayerFontAssets(project).map(asset => String(asset.assetId ?? asset.id)));
    if (Object.values(value.skin.fonts).some(selection => webPlayerSkinFontAssetId(selection) && !fonts.has(webPlayerSkinFontAssetId(selection)))) throw new Error("所选字体缺失或未通过检查，请先导入字体或改用系统字体。");
    if (webPlayerSkinLocalFontReferences(value.skin).some(id => !fonts.has(id))) throw new Error("文字组或效果片段使用的字体缺失或未通过检查，请重新对应工程字体或改用系统字体。");
    if (value.skin.reading.windowAssetId && !webPlayerCoverAssets(project).some(asset => String(asset.assetId ?? asset.id) === value.skin!.reading.windowAssetId)) throw new Error("对话框图片缺失或不受支持，请重新选择。");
    const images = new Set(webPlayerCoverAssets(project).map(asset => String(asset.assetId ?? asset.id)));
    const components = webPlayerSkinComponents(value.skin);
    const missingFont = components.find(row => webLayoutComponentFontReferences(row).some(id => !fonts.has(id)));
    if (missingFont) throw new Error(`组件或模板“${missingFont.name ?? missingFont.text}”的字体缺失或未通过检查，请重新选择组件字体。`);
    const missingTemplate = value.skin.componentTemplates?.find(row => webLayoutComponentImageReferences(row.component).some(id => !images.has(id)));
    if (missingTemplate) throw new Error(`组件模板“${missingTemplate.name}”的图片缺失或不受支持，请在组件库重新选择图片或不使用图片。`);
    const buttonVariants = components.filter(row => row.kind === "button").flatMap(row => [row, ...(row.appearanceStates?.rules.map(state => mergeWebLayoutAppearanceState(row, state)) ?? [])]);
    const checkFrame = ({assetId,frame}: ReturnType<typeof effectiveWebLayoutComponentImage>, label: string) => {
      if (!assetId || !frame.enabled) return;
      const asset = project.assets.assets.find(row => (row.assetId ?? row.id) === assetId), inspection = (asset?.assetIndexMetadata as JsonObject | undefined)?.inspection as JsonObject | undefined;
      if (images.has(assetId) && (frame.left + frame.right >= Number(inspection?.width) || frame.top + frame.bottom >= Number(inspection?.height))) throw new Error(`${label}九宫格切边超出图片尺寸，请减小切边或更换图片。`);
    };
    const stateLabels = { normal: "普通", selected: "选中", hover: "悬停", pressed: "按下", disabled: "禁用" } as const;
    for (const component of buttonVariants) for (const state of WEB_LAYOUT_VISUAL_STATES) {
      checkFrame(effectiveWebLayoutComponentImage(component, state, value.skin.images?.buttons, value.skin.template?.frames.buttons),
        `组件“${component.name ?? component.text}”的${stateLabels[state]}状态`);
    }
    const toolbar=value.skin.readingToolbar;
    for (const buttons of [toolbar?.buttons,...(toolbar?.presets?.map(preset=>preset.buttons)??[])]) {
      if (!buttons) continue;
      for (const target of ["shared","menu","artwork"] as const) {
        const button=resolveWebReadingToolbarButton(buttons,target);
        for (const state of WEB_READING_TOOLBAR_STATES) checkFrame(effectiveWebLayoutComponentImage(button,state),
          `快捷栏“${WEB_READING_TOOLBAR_TARGETS[target]}”的${stateLabels[state]}状态`);
      }
    }
    const looks=value.skin.buttonLooks;
    const effectiveSaveLooks=looks?.saveScopes?WEB_SAVE_BUTTON_SAMPLES.map(scope=>resolveWebSaveButtonLook(looks,scope)):[];
    for(const look of [...webSavedButtonLookLayers(looks),...effectiveSaveLooks]) {
      if(!look)continue;
      for(const state of WEB_LAYOUT_VISUAL_STATES) checkFrame(effectiveWebLayoutComponentImage(look,state),
        `按钮样式的${stateLabels[state]}状态`);
    }
    if (webPlayerSkinImageReferences(value.skin).some(id => !images.has(id))) throw new Error("界面图片缺失或未通过检查，请重新选择图片或改用纯色。");
    for(const row of webScreenImageFrames(value.skin.screens)){const asset=project.assets.assets.find(a=>(a.assetId??a.id)===row.assetId),inspection=(asset?.assetIndexMetadata as JsonObject|undefined)?.inspection as JsonObject|undefined;if(row.frame.left+row.frame.right>=Number(inspection?.width)||row.frame.top+row.frame.bottom>=Number(inspection?.height))throw Error(`原生部件“${row.label}”的九宫格切边超出图片尺寸。`);}
    const template = value.skin.template;
    if (template) {
      if (template.portrait.bindings.some(row => !project.characters.characters.some(character => character.id === row.characterId))) throw new Error("头像对应的角色已不存在，请在阅读页重新对应或移除该头像。");
      const groups = [[template.frames.window, [value.skin.reading.windowAssetId]], [template.frames.buttons, Object.values(value.skin.images?.buttons ?? {})], [template.frames.name, [template.name.backgroundAssetId]]] as const;
      for (const [frame, ids] of groups) if (frame.enabled) for (const assetId of ids.filter(Boolean)) {
        const asset = project.assets.assets.find(row => (row.assetId ?? row.id) === assetId), inspection = (asset?.assetIndexMetadata as JsonObject | undefined)?.inspection as JsonObject | undefined;
        if (frame.left + frame.right >= Number(inspection?.width) || frame.top + frame.bottom >= Number(inspection?.height)) throw new Error(`素材“${String(asset?.displayName ?? assetId)}”的九宫格切边超出图片尺寸，请减小切边或更换图片，需保留中间区域。`);
      }
    }
  }
  return { ...project, ui: { ...project.ui, preservedFields: { ...project.ui.preservedFields,
    webPlayerAppearance: { schemaVersion: 1, theme: value.theme, accent: value.accent,
      titleTagline: value.titleTagline.trim(), coverAssetId: value.coverAssetId,
      ...(value.landscapeFrame ? { landscapeFrame: value.landscapeFrame } : {}),
      ...(value.storyStarts?.length ? {
        ...(value.storyStartLayout ? {storyStartLayout:value.storyStartLayout} : {}),
        ...(value.newGameEntry ? {newGameEntry:value.newGameEntry} : {}),
        storyStarts: value.storyStarts.map(({ sceneId, title, description, coverAssetId, figureAssetId }) =>
          ({ sceneId, title: title.trim(), description: description.trim(), ...(coverAssetId ? { coverAssetId } : {}), ...(figureAssetId ? {figureAssetId} : {}) })) } : {}),
      ...(value.skin ? { skin: JSON.parse(JSON.stringify(value.skin)) as JsonObject } : {}) } } } };
}
