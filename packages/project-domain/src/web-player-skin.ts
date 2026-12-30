import { isVariableLayouts, type VariableLayouts } from "./web-variable-lists";
import { isSystemMenu, type SystemMenuConfig } from "./web-system-menu";
import { isReadingFrame, type ReadingFrame } from "./web-reading-frame";
import {isWebButtonLooks,remapWebButtonLooks,webButtonLookReferences,type WebButtonLooks} from "./web-button-looks";
import {isWebReadingToolbar,remapWebReadingToolbarReferences,webReadingToolbarFontReferences,webReadingToolbarImageReferences,type WebReadingToolbar} from './web-reading-toolbar';
import {isWebLayoutContainerPresets,type WebLayoutContainerPreset} from './web-layout-container-presets';
import {isWebLayoutArrangementPresets,type WebLayoutArrangementPreset} from './web-layout-arrangements';
import {isWebLayoutComponentGroups,type WebLayoutComponentGroup} from './web-layout-component-groups';
import {webScreenImageReferences,webScreenRegionFontReferences,remapWebScreenRegionFonts} from './web-player-screens';
import {isWebReadingDevices,webReadingDeviceFontReferences,remapWebReadingDevices,type WebReadingDevices} from './web-reading-devices';
import {isWebReadingViewportRules,remapWebReadingViewportFonts,webReadingViewportFontReferences} from './web-reading-viewport';
import type {WebLayoutViewportRule} from './web-layout-viewport-rules';
import {readingEventStageReferences} from './web-reading-event-stage';
import {isWebReadingEvents,readingEventFontReferences,remapReadingEvent,type WebReadingEvent} from './web-reading-events';
import {webReadingLookFontReferences,remapWebReadingLooks} from './web-reading-looks';
import {isContactBehaviorPresets,type ContactBehaviorPreset} from './web-contact-behaviors';
import {isContactEditingPresets,type ContactEditingPreset} from './web-contact-presets';
import {isConversationMotionPresets,type ConversationMotionPreset} from './web-conversation-motion';
import {contactIdentityImageReferences,remapContactIdentityImages} from './web-contact-identity';
import {isConversationFragments,isConversationStyles,type ConversationFragment,type ConversationStylePreset} from './web-conversation-library';
import {isCustomRichFragments,type CustomRichFragment} from './web-custom-rich-fragments';
import {isCustomListCompositions,customCompositionComponents,customCompositionImageReferences,remapCustomCompositionPages,type CustomListComposition} from './web-custom-list-compositions';
import {customRichImageReferences,remapCustomRichImages} from './web-custom-rich-content';
import {isCustomListStylePresets,type CustomListStylePreset} from './web-custom-list-presentation';
import { isWebReadingEnsemblePresets,type WebReadingEnsemblePreset } from "./web-reading-ensembles";
import {isWebReadingLinePerformances,type WebReadingLinePerformance} from "./web-reading-lines";
import {isWebReadingSpeakerPerformances,type WebReadingSpeakerPerformance} from "./web-reading-speakers";
import {isWebChoiceEnsemblePresets,type WebChoiceEnsemblePreset} from "./web-choice-ensembles";
import { isWebReadingEffectPresets, type WebReadingEffectPreset } from "./web-reading-effect-presets";
import { webReadingRevealPartStyles, webReadingPartFontId, remapWebReadingPartFont, remapWebReadingRevealFonts } from "./web-reading-part-fonts";
import { isWebReadingGroupPresets, type WebReadingGroupPreset } from "./web-reading-group-presets";
import { resolveWebChoiceOptionLook, isWebReadingBaseStyle, type WebReadingBaseStyle, isWebReadingObjects, isWebReadingObjectPresets, webReadingObjectComponent, type WebReadingObject, type WebReadingObjects, type WebReadingObjectPreset, type WebReadingObjectTarget } from "./web-player-reading-objects";
import type { CanonicalProject, JsonObject } from "./types";
import { isWebPlayerScreens, type WebPlayerScreens } from "./web-player-screens";
import { isWebPlayerSkinImages, type WebPlayerSkinImages } from "./web-player-skin-images";
import { isWebPlayerSkinTemplate, type WebPlayerSkinTemplate } from "./web-player-skin-template";
import { isWebRouteMapSettings, type WebRouteMapSettings } from "./web-route-map";
import { isWebPlayerLayout, WEB_OPTIONAL_LAYOUT_SURFACES, type WebPlayerLayout, type WebPageLayout, type WebLayoutComponent } from "./web-player-layout";
import { webLayoutPlacedComponents, webLayoutComponentImageReferences, webLayoutComponentFontReferences, remapWebLayoutComponentResources } from "./web-layout-component-resources";
import { isWebLayoutComponentTemplates, type WebLayoutComponentTemplate } from "./web-layout-component-templates";
import { isWebLayoutKeyframeFragments,type WebLayoutKeyframeFragment } from "./web-layout-keyframe-fragments";
import { isWebLayoutMotionTemplates, type WebLayoutMotionTemplate } from "./web-layout-motion-templates";
import { isWebLayoutMotionBundles, type WebLayoutMotionBundle } from "./web-layout-motion-bundles";
import { isWebLayoutInteractionPresets, type WebLayoutInteractionPreset } from "./web-layout-interaction-presets";

import { gameplayLayoutImageReferences, isWebGameplayLayouts, remapGameplayLayoutImages, type WebGameplayLayouts } from './web-gameplay-layout';

export type WebPlayerFontSelection = "inherit" | "sans" | "serif" | `asset:${string}`;
export interface WebPlayerSkin extends JsonObject {
  readonly variableLists?: VariableLayouts;
  readonly systemMenu?: SystemMenuConfig;
  readonly readingFrame?: ReadingFrame;
  readonly gameplayLayouts?: WebGameplayLayouts;
  readonly routeMap?: WebRouteMapSettings;
  readonly conversationFragments?:readonly ConversationFragment[];
  readonly contactBehaviors?:readonly ContactBehaviorPreset[];
  readonly contactPresets?:readonly ContactEditingPreset[];
  readonly conversationMotions?:readonly ConversationMotionPreset[];
  readonly conversationStyles?:readonly ConversationStylePreset[];
  readonly richFragments?:readonly CustomRichFragment[];
  readonly listCompositions?:readonly CustomListComposition[];
  readonly listStyles?:readonly CustomListStylePreset[];
  /** Keeps the built-in skin while applying scoped reading or native object settings. */
  readonly libraryOnly?: "native" | "base";
  readonly containerPresets?: readonly WebLayoutContainerPreset[];
  readonly arrangementPresets?:readonly WebLayoutArrangementPreset[];
  readonly componentGroups?:readonly WebLayoutComponentGroup[];
  readonly componentTemplates?: readonly WebLayoutComponentTemplate[];
  readonly motionPresets?: readonly WebLayoutMotionTemplate[];
  readonly motionBundles?: readonly WebLayoutMotionBundle[];
  readonly keyframeFragments?: readonly WebLayoutKeyframeFragment[];
  readonly interactionPresets?: readonly WebLayoutInteractionPreset[];
  readonly layout?: WebPlayerLayout;
  readonly template?: WebPlayerSkinTemplate;
  readonly images?: WebPlayerSkinImages;
  readonly screens?: WebPlayerScreens;
  readonly readingObjects?: WebReadingObjects;
  readonly readingDevices?:WebReadingDevices;
  readonly buttonLooks?:WebButtonLooks;
  readonly readingToolbar?:WebReadingToolbar;
  readonly readingViewportRules?:readonly WebLayoutViewportRule[];
  readonly readingObjectPresets?: readonly WebReadingObjectPreset[];
  readonly readingEnsemblePresets?:readonly WebReadingEnsemblePreset[];
  readonly readingEvents?:readonly WebReadingEvent[];
  readonly readingLinePerformances?:readonly WebReadingLinePerformance[];
  readonly readingSpeakerPerformances?:readonly WebReadingSpeakerPerformance[];
  readonly choiceEnsemblePresets?:readonly WebChoiceEnsemblePreset[];
  readonly readingGroupPresets?: readonly WebReadingGroupPreset[];
  readonly readingEffectPresets?: readonly WebReadingEffectPreset[];
  readonly schemaVersion: 1;
  readonly colors: { readonly background: string; readonly panel: string; readonly text: string; readonly muted: string; readonly accent: string; readonly buttonText: string; readonly speaker: string; readonly border: string };
  readonly title: { readonly composition?: "poster" | "sidebar" | "stack"; readonly logoAssetId?: string; readonly foreground?: { readonly assetId: string; readonly align: "left" | "center" | "right"; readonly width: number }; readonly align: "left" | "center" | "right"; readonly width: number; readonly fontSize: number; readonly panelOpacity: number; readonly coverOpacity: number; readonly coverMode: "card" | "stage"; readonly buttonRadius: number; readonly actionRadius?: number; readonly startLabel: string };
  readonly reading: WebReadingBaseStyle;
  readonly fonts: { readonly body: WebPlayerFontSelection; readonly title: WebPlayerFontSelection; readonly name: WebPlayerFontSelection; readonly ui: WebPlayerFontSelection };
  readonly motion: { readonly title: "none" | "fade" | "rise"; readonly dialogue: "none" | "fade" | "rise"; readonly text: "none" | "ink"; readonly controls: "none" | "lift" | "glow"; readonly duration: number };
}

export const WEB_PLAYER_SKIN_COLOR_LABELS = { background: "舞台底色", panel: "窗体颜色", text: "正文颜色", muted: "辅助文字", accent: "强调颜色", buttonText: "主按钮文字", speaker: "姓名颜色", border: "边框颜色" } as const;
export const WEB_PLAYER_FONT_ROLE_LABELS = { body: "正文字体", title: "标题字体", name: "姓名字体", ui: "按钮与菜单字体" } as const;
export function defaultWebPlayerSkin(theme: "midnight" | "paper" = "midnight", accent: "violet" | "teal" | "rose" = "violet"): WebPlayerSkin {
  const paper = theme === "paper";
  return {
    schemaVersion: 1,
    colors: { background: paper ? "#eee3d3" : "#090b18", panel: paper ? "#fff8ed" : "#111425", text: paper ? "#302b31" : "#f8f7ff", muted: paper ? "#625965" : "#c1bed2", accent: accent === "teal" ? "#67d8c4" : accent === "rose" ? "#f2a3bd" : "#b9a1ff", buttonText: "#201627", speaker: paper ? "#6b3659" : "#d2bbff", border: paper ? "#bcb1a5" : "#686080" },
    title: { align: "center", width: 66, fontSize: 72, panelOpacity: 94, coverOpacity: 24, coverMode: "card", buttonRadius: 18, startLabel: "开始故事" },
    reading: { position: "bottom", width: 90, opacity: 88, radius: 24, padding: 28, fontSize: 21, nameSize: 16, lineHeight: 1.75, letterSpacing: 0, windowAssetId: "", choiceRadius: 16, choiceLayout: "inherit" },
    fonts: { body: "inherit", title: "inherit", name: "inherit", ui: "inherit" },
    motion: { title: "none", dialogue: "none", text: "none", controls: "none", duration: 450 }
  };
}
export function webPlayerSkinPreset(id: "midnight" | "letter" | "ocean"): WebPlayerSkin {
  const base = defaultWebPlayerSkin(id === "midnight" ? "midnight" : "paper", id === "ocean" ? "teal" : id === "letter" ? "rose" : "violet");
  if (id === "letter") return { ...base, title: { ...base.title, align: "left", coverMode: "stage", panelOpacity: 90 }, reading: { ...base.reading, radius: 8, padding: 26 }, fonts: { ...base.fonts, title: "serif", body: "serif" }, motion: { ...base.motion, title: "fade", text: "ink" } };
  if (id === "ocean") return { ...base, colors: { ...base.colors, background: "#d9eeeb", panel: "#f3fffc", text: "#173a38", muted: "#486c68", border: "#97c9c1", speaker: "#08796a" }, title: { ...base.title, align: "right", coverMode: "stage", width: 56, buttonRadius: 28 }, reading: { ...base.reading, radius: 28 }, motion: { ...base.motion, title: "rise", dialogue: "rise", controls: "lift" } };
  return { ...base, title: { ...base.title, coverMode: "stage", panelOpacity: 72 }, motion: { ...base.motion, title: "fade", dialogue: "fade", controls: "glow" } };
}

function object(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value); }
function keys(value: unknown, names: readonly string[]): value is Record<string, unknown> { return object(value) && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name)); }
const number = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const enumeration = (value: unknown, values: readonly string[]) => typeof value === "string" && values.includes(value);
export const webPlayerSkinAssetIdValid = (value: unknown): value is string => typeof value === "string" && (value === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(value));
export function webPlayerSkinFontAssetId(selection: string): string { return selection.startsWith("asset:") ? selection.slice(6) : ""; }
function font(value: unknown) { return enumeration(value, ["inherit", "sans", "serif"]) || typeof value === "string" && value.startsWith("asset:") && value.length > 6 && webPlayerSkinAssetIdValid(value.slice(6)); }
function localChoiceObjects(value: unknown) {
  return object(value) && Object.entries(value).every(([target, entry]) => ["choice", "choiceNumber"].includes(target)
    && object(entry) && Object.keys(entry).every(field =>
      ["choiceOptionLooks", "choiceOptionMotions", "choiceOptionButtonStates"].includes(field)));
}

export function isWebPlayerSkin(value: unknown): value is WebPlayerSkin {
  if (object(value) && Object.hasOwn(value, "variableLists")) {
    const { variableLists, ...rest } = value;
    if (!isVariableLayouts(variableLists)) return false;
    value = rest;
  }
  if (object(value) && Object.hasOwn(value, "systemMenu")) {
    const { systemMenu, ...rest } = value;
    if (!isSystemMenu(systemMenu)) return false;
    value = rest;
  }
  if (object(value) && Object.hasOwn(value, "readingFrame")) {
    const { readingFrame, ...rest } = value;
    if (!isReadingFrame(readingFrame)) return false;
    value = rest;
  }
  if (object(value) && Object.hasOwn(value, "routeMap")) {
    const { routeMap, ...rest } = value;
    if (!isWebRouteMapSettings(routeMap)) return false;
    value = rest;
  }
  if (!object(value) || (Object.hasOwn(value,"gameplayLayouts") && !isWebGameplayLayouts(value.gameplayLayouts)) || (Object.hasOwn(value,"buttonLooks") && !isWebButtonLooks(value.buttonLooks)) || (Object.hasOwn(value,"readingToolbar") && !isWebReadingToolbar(value.readingToolbar)) || !keys(value, [...(Object.hasOwn(value,"gameplayLayouts")?["gameplayLayouts"]:[]),...(Object.hasOwn(value,"buttonLooks")?["buttonLooks"]:[]),...(Object.hasOwn(value,"readingToolbar")?["readingToolbar"]:[]),...(Object.hasOwn(value,"conversationMotions")?["conversationMotions"]:[]),...(Object.hasOwn(value,"contactPresets")?["contactPresets"]:[]),...(Object.hasOwn(value,"contactBehaviors")?["contactBehaviors"]:[]),...(Object.hasOwn(value,"conversationFragments")?["conversationFragments"]:[]),...(Object.hasOwn(value,"conversationStyles")?["conversationStyles"]:[]),...(Object.hasOwn(value,"richFragments")?["richFragments"]:[]),...(Object.hasOwn(value,"listCompositions")?["listCompositions"]:[]),...(Object.hasOwn(value,"listStyles")?["listStyles"]:[]),"schemaVersion", "colors", "title", "reading", "fonts", "motion",...(Object.hasOwn(value,"readingDevices")?["readingDevices"]:[]),...(Object.hasOwn(value,"readingViewportRules")?["readingViewportRules"]:[]), ...(Object.hasOwn(value, "readingObjects") ? ["readingObjects"] : []), ...(Object.hasOwn(value, "readingObjectPresets") ? ["readingObjectPresets"] : []), ...(Object.hasOwn(value,"readingEvents")?["readingEvents"]:[]),...(Object.hasOwn(value,"readingLinePerformances")?["readingLinePerformances"]:[]), ...(Object.hasOwn(value,"readingSpeakerPerformances")?["readingSpeakerPerformances"]:[]), ...(Object.hasOwn(value, "readingEnsemblePresets") ? ["readingEnsemblePresets"] : []), ...(Object.hasOwn(value, "choiceEnsemblePresets") ? ["choiceEnsemblePresets"] : []), ...(Object.hasOwn(value, "readingGroupPresets") ? ["readingGroupPresets"] : []), ...(Object.hasOwn(value, "readingEffectPresets") ? ["readingEffectPresets"] : []), ...(Object.hasOwn(value, "screens") ? ["screens"] : []), ...(Object.hasOwn(value, "images") ? ["images"] : []), ...(Object.hasOwn(value, "template") ? ["template"] : []), ...(Object.hasOwn(value, "layout") ? ["layout"] : []), ...(Object.hasOwn(value,"containerPresets")?["containerPresets"]:[]), ...(Object.hasOwn(value,"arrangementPresets")?["arrangementPresets"]:[]), ...(Object.hasOwn(value,"componentGroups")?["componentGroups"]:[]), ...(Object.hasOwn(value, "componentTemplates") ? ["componentTemplates"] : []), ...(Object.hasOwn(value, "keyframeFragments") ? ["keyframeFragments"] : []), ...(Object.hasOwn(value, "motionBundles") ? ["motionBundles"] : []), ...(Object.hasOwn(value, "motionPresets") ? ["motionPresets"] : []), ...(Object.hasOwn(value, "interactionPresets") ? ["interactionPresets"] : []), ...(Object.hasOwn(value, "libraryOnly") ? ["libraryOnly"] : [])]) || Object.hasOwn(value,"contactBehaviors") && !isContactBehaviorPresets(value.contactBehaviors) || Object.hasOwn(value,"contactPresets") && !isContactEditingPresets(value.contactPresets) || Object.hasOwn(value,"conversationMotions") && !isConversationMotionPresets(value.conversationMotions) || Object.hasOwn(value,"conversationFragments")&&!isConversationFragments(value.conversationFragments) || Object.hasOwn(value,"conversationStyles")&&!isConversationStyles(value.conversationStyles) || Object.hasOwn(value,"richFragments")&&!isCustomRichFragments(value.richFragments) || Object.hasOwn(value,"listCompositions")&&!isCustomListCompositions(value.listCompositions) || Object.hasOwn(value,"listStyles")&&!isCustomListStylePresets(value.listStyles) || Object.hasOwn(value,"readingDevices")&&!isWebReadingDevices(value.readingDevices) || Object.hasOwn(value,"readingViewportRules")&&!isWebReadingViewportRules(value.readingViewportRules) || value.schemaVersion !== 1 || Object.hasOwn(value, "readingObjects") && !isWebReadingObjects(value.readingObjects) || Object.hasOwn(value, "readingObjectPresets") && !isWebReadingObjectPresets(value.readingObjectPresets) || Object.hasOwn(value,"readingSpeakerPerformances") && !isWebReadingSpeakerPerformances(value.readingSpeakerPerformances) || Object.hasOwn(value,"readingEvents") && !isWebReadingEvents(value.readingEvents) || Object.hasOwn(value,"readingLinePerformances") && !isWebReadingLinePerformances(value.readingLinePerformances) || Object.hasOwn(value,"readingEnsemblePresets") && !isWebReadingEnsemblePresets(value.readingEnsemblePresets) || Object.hasOwn(value,"choiceEnsemblePresets") && !isWebChoiceEnsemblePresets(value.choiceEnsemblePresets) || Object.hasOwn(value, "readingGroupPresets") && !isWebReadingGroupPresets(value.readingGroupPresets) || Object.hasOwn(value, "readingEffectPresets") && !isWebReadingEffectPresets(value.readingEffectPresets) || Object.hasOwn(value, "screens") && !isWebPlayerScreens(value.screens) || Object.hasOwn(value, "images") && !isWebPlayerSkinImages(value.images) || Object.hasOwn(value, "template") && !isWebPlayerSkinTemplate(value.template) || Object.hasOwn(value, "layout") && !isWebPlayerLayout(value.layout) || Object.hasOwn(value,"containerPresets")&&!isWebLayoutContainerPresets(value.containerPresets) || Object.hasOwn(value,"arrangementPresets")&&!isWebLayoutArrangementPresets(value.arrangementPresets) || Object.hasOwn(value,"componentGroups")&&!isWebLayoutComponentGroups(value.componentGroups) || Object.hasOwn(value, "componentTemplates") && !isWebLayoutComponentTemplates(value.componentTemplates) || Object.hasOwn(value, "keyframeFragments") && !isWebLayoutKeyframeFragments(value.keyframeFragments) || Object.hasOwn(value, "motionBundles") && !isWebLayoutMotionBundles(value.motionBundles) || Object.hasOwn(value, "motionPresets") && !isWebLayoutMotionTemplates(value.motionPresets) || Object.hasOwn(value, "interactionPresets") && !isWebLayoutInteractionPresets(value.interactionPresets)) return false;
  if (Object.hasOwn(value, "libraryOnly") && (!enumeration(value.libraryOnly, ["native", "base"])
    || ["layout", "images", "template", "readingViewportRules"].some(key => Object.hasOwn(value, key))
    || Object.hasOwn(value, "screens") && !(value.screens as WebPlayerScreens).nativeObjectCustomization?.preserveBuiltinPanels
    || Object.hasOwn(value, "readingObjects") && !localChoiceObjects(value.readingObjects))) return false;
  const { colors: c, title: t, reading: r, fonts: f, motion: m } = value;
  return keys(c, Object.keys(WEB_PLAYER_SKIN_COLOR_LABELS)) && Object.values(c).every(color => typeof color === "string" && /^#[0-9a-f]{6}$/iu.test(color)) &&
    keys(t, ["align", "width", "fontSize", "panelOpacity", "coverOpacity", "coverMode", "buttonRadius", "startLabel", ...["actionRadius", "composition", "logoAssetId", "foreground"].filter(key => Object.hasOwn(t ?? {}, key))]) && (t.composition === undefined || t.composition === "poster" || t.composition === "sidebar" || t.composition === "stack") && (t.logoAssetId === undefined || webPlayerSkinAssetIdValid(t.logoAssetId)) && (t.foreground === undefined || (keys(t.foreground, ["assetId","align","width"]) && webPlayerSkinAssetIdValid(t.foreground.assetId) && enumeration(t.foreground.align, ["left","center","right"]) && number(t.foreground.width, 10, 100))) && enumeration(t.align, ["left", "center", "right"]) && number(t.width, 38, 92) && number(t.fontSize, 28, 96) && number(t.panelOpacity, 0, 100) && number(t.coverOpacity, 0, 100) && enumeration(t.coverMode, ["card", "stage"]) && number(t.buttonRadius, 0, 40) && (!Object.hasOwn(t, "actionRadius") || number(t.actionRadius, 0, 40)) && typeof t.startLabel === "string" && t.startLabel.trim().length > 0 && t.startLabel.length <= 24 &&
    isWebReadingBaseStyle(r) &&
    keys(f, Object.keys(WEB_PLAYER_FONT_ROLE_LABELS)) && Object.values(f).every(font) && keys(m, ["title", "dialogue", "text", "controls", "duration"]) && enumeration(m.title, ["none", "fade", "rise"]) && enumeration(m.dialogue, ["none", "fade", "rise"]) && enumeration(m.text, ["none", "ink"]) && enumeration(m.controls, ["none", "lift", "glow"]) && number(m.duration, 100, 1600);
}
export function webPlayerFontAssets(project: CanonicalProject): readonly JsonObject[] {
  return project.assets.assets.filter(asset => {
    const source = asset.source as JsonObject | undefined;
    const inspection = (asset.assetIndexMetadata as JsonObject | undefined)?.inspection as JsonObject | undefined;
    return asset.kind === "font" && ["font/woff", "font/woff2", "font/ttf", "font/otf"].includes(String(source?.mimeType)) && typeof source?.byteLength === "number" && source.byteLength > 0 && source.byteLength <= 32 * 1024 * 1024 && inspection?.status === "pass";
  });
}
const readingComponents = (target: WebReadingObjectTarget, object: WebReadingObject, name?: string) => [webReadingObjectComponent(target,object,name),...(object.choiceOptionLooks ?? []).map(row=>webReadingObjectComponent(target,resolveWebChoiceOptionLook(object,row),name))];
export const webPlayerReadingComponents = (skin: WebPlayerSkin): readonly WebLayoutComponent[] => [...Object.entries(skin.readingObjects ?? {}).flatMap(([target, object]) => readingComponents(target as WebReadingObjectTarget, object as WebReadingObject)), ...(skin.readingObjectPresets?.flatMap(row => readingComponents(row.target, row.object, row.name)) ?? []), ...(skin.readingGroupPresets?.flatMap(row => Object.entries(row.objects).flatMap(([target, object]) => readingComponents(target as WebReadingObjectTarget, object as WebReadingObject, row.name))) ?? [])];
export const webPlayerSkinComponents = (skin: WebPlayerSkin): readonly WebLayoutComponent[] => [...(skin.listCompositions?.flatMap(row=>customCompositionComponents(row.pages))??[]),...webPlayerReadingComponents(skin), ...webLayoutPlacedComponents(skin.layout), ...(skin.componentTemplates?.map(row => row.component) ?? []),...(skin.componentGroups?.flatMap(row=>row.components)??[])];
export function webPlayerSkinImageReferences(skin: WebPlayerSkin): readonly string[] { return [...new Set([skin.title.logoAssetId ?? "",skin.title.foreground?.assetId ?? "",...gameplayLayoutImageReferences(skin.gameplayLayouts),...webScreenImageReferences(skin.screens),...webReadingToolbarImageReferences(skin.readingToolbar),...webButtonLookReferences(skin.buttonLooks).images,...(skin.richFragments?.flatMap(row=>customRichImageReferences(row.content))??[]),...(skin.listCompositions?.flatMap(row=>customCompositionImageReferences(row.pages))??[]),skin.reading.windowAssetId, ...(skin.readingGroupPresets?.flatMap(row => [row.reading.windowAssetId, row.template.name.backgroundAssetId]) ?? []), ...Object.values(skin.images?.backgrounds ?? {}).map(row => row.assetId), ...Object.values(skin.images?.buttons ?? {}), skin.template?.name.backgroundAssetId ?? "", ...(skin.template?.portrait.bindings.map(row => row.assetId) ?? []), ...(skin.layout?.pages??[]).flatMap(p=>[p.backgroundAssetId,...(p.lists??[]).flatMap(list=>list.items.flatMap(item=>[item.assetId,...contactIdentityImageReferences(item),...customRichImageReferences(item.detailContent)]))]), ...webPlayerSkinComponents(skin).flatMap(webLayoutComponentImageReferences)].filter(Boolean))]; }
export function webPlayerSkinLocalFontReferences(skin: WebPlayerSkin): readonly string[] {
  const objects = [...Object.values(skin.readingObjects ?? {}), ...(skin.readingObjectPresets?.map(row => row.object) ?? []), ...(skin.readingGroupPresets?.flatMap(row => Object.values(row.objects)) ?? [])] as WebReadingObject[];
  const styles = [...(skin.readingSpeakerPerformances?.flatMap(row=>webReadingRevealPartStyles(row.value.text?.reveal ?? undefined)) ?? []),...(skin.readingLinePerformances?.flatMap(row=>webReadingRevealPartStyles(row.value.text?.reveal ?? undefined)) ?? []),...objects.flatMap(row => webReadingRevealPartStyles(row.reveal)),...(skin.readingEnsemblePresets?.flatMap(row=>webReadingRevealPartStyles(row.text?.reveal ?? undefined)) ?? []), ...(skin.readingEffectPresets?.flatMap(row => row.kind === "composition" ? row.value.groups.map(group => group.style) : row.kind === "part" ? [row.value] : row.kind === "text" ? webReadingRevealPartStyles(row.value.reveal) : []) ?? [])];
  return [...new Set([...webScreenRegionFontReferences(skin.screens),...webReadingDeviceFontReferences(skin.readingDevices),...webReadingViewportFontReferences(skin.readingViewportRules),...webReadingToolbarFontReferences(skin.readingToolbar),...webButtonLookReferences(skin.buttonLooks).fonts,...(skin.readingLinePerformances??[]).flatMap(r=>webReadingDeviceFontReferences(r.value.devices)),...(skin.readingSpeakerPerformances??[]).flatMap(r=>webReadingDeviceFontReferences(r.value.devices)),...(skin.readingEnsemblePresets??[]).flatMap(r=>webReadingDeviceFontReferences(r.devices)),...(skin.readingEvents??[]).flatMap(readingEventFontReferences),...styles.map(webReadingPartFontId).filter(Boolean),...(skin.readingLinePerformances??[]).flatMap(row=>webReadingLookFontReferences(row.value.looks)),...(skin.readingSpeakerPerformances??[]).flatMap(row=>webReadingLookFontReferences(row.value.looks)),...(skin.readingEnsemblePresets??[]).flatMap(row=>webReadingLookFontReferences(row.looks))])];
}
export function webPlayerSkinFontReferences(skin: WebPlayerSkin): readonly string[] { return [...new Set([...Object.values(skin.fonts).map(webPlayerSkinFontAssetId),...(skin.readingEvents??[]).flatMap(readingEventFontReferences), ...webPlayerSkinComponents(skin).flatMap(webLayoutComponentFontReferences), ...webPlayerSkinLocalFontReferences(skin)].filter(Boolean))]; }
export function webPlayerSkinReferences(skin: WebPlayerSkin): readonly string[] { return [...new Set([...webPlayerSkinImageReferences(skin), ...(skin.readingEvents??[]).flatMap(r=>readingEventStageReferences(r.stage)), ...webPlayerSkinFontReferences(skin)])]; }
/** A single mapping authority for configuration, portable packages and explicit missing-image fallback. */
export function remapWebPlayerSkinReferences(skin: WebPlayerSkin, replacement: (id: string) => string): WebPlayerSkin {
  const map = (id: string) => id ? replacement(id) : "";
  const mapPage = (page: WebPageLayout): WebPageLayout => ({ ...page, components: page.components.map(component => remapWebLayoutComponentResources(component, map)) });
  const mapObject = (target: WebReadingObjectTarget, object: import("./web-player-reading-objects").WebReadingObject) => {
    const appearance = remapWebLayoutComponentResources(webReadingObjectComponent(target, object), map).appearance;
    const { appearance: _appearance, ...rest } = object;
    return { ...rest, ...(appearance ? { appearance } : {}), ...(object.choiceOptionLooks ? {choiceOptionLooks:object.choiceOptionLooks.map(row=>({...row,...(row.appearance?{appearance:remapWebLayoutComponentResources(webReadingObjectComponent(target,{appearance:row.appearance}),map).appearance!}:{})}))} : {}), ...(object.reveal ? { reveal: remapWebReadingRevealFonts(object.reveal, map) } : {}) };
  };
  return { ...skin, title: { ...skin.title, ...(skin.title.logoAssetId ? {logoAssetId:map(skin.title.logoAssetId)} : {}), ...(skin.title.foreground ? {foreground:{...skin.title.foreground, assetId:map(skin.title.foreground.assetId)}} : {}) },
    ...(skin.screens?{screens:remapWebScreenRegionFonts(skin.screens,map)}:{}),
    ...(skin.readingDevices?{readingDevices:remapWebReadingDevices(skin.readingDevices,map)}:{}),
    ...(skin.buttonLooks?{buttonLooks:remapWebButtonLooks(skin.buttonLooks,map)}:{}),
    ...(skin.gameplayLayouts ? { gameplayLayouts: remapGameplayLayoutImages(skin.gameplayLayouts, map) } : {}),
    ...(skin.readingToolbar?{readingToolbar:remapWebReadingToolbarReferences(skin.readingToolbar,map)}:{}),
    ...(skin.readingViewportRules?{readingViewportRules:remapWebReadingViewportFonts(skin.readingViewportRules,map)}:{}),
    ...(skin.readingEvents?{readingEvents:skin.readingEvents.map(rule=>remapReadingEvent(rule,map))}:{}),
    ...(skin.richFragments?{richFragments:skin.richFragments.map(row=>({...row,content:remapCustomRichImages(row.content,map)}))}:{}),
    ...(skin.listCompositions?{listCompositions:skin.listCompositions.map(row=>({...row,pages:remapCustomCompositionPages(row.pages,map)}))}:{}),
    ...(skin.readingSpeakerPerformances?{readingSpeakerPerformances:skin.readingSpeakerPerformances.map(row=>({...row,value:{...row.value,...(row.value.devices?{devices:remapWebReadingDevices(row.value.devices,map)}:{}),...(row.value.looks?{looks:remapWebReadingLooks(row.value.looks,map)}:{})}})).map(row=>row.value.text?.reveal?{...row,value:{...row.value,text:{...row.value.text,reveal:remapWebReadingRevealFonts(row.value.text.reveal,map)}}}:row)}:{}),
    ...(skin.readingLinePerformances?{readingLinePerformances:skin.readingLinePerformances.map(row=>({...row,value:{...row.value,...(row.value.devices?{devices:remapWebReadingDevices(row.value.devices,map)}:{}),...(row.value.looks?{looks:remapWebReadingLooks(row.value.looks,map)}:{})}})).map(row=>row.value.text?.reveal?{...row,value:{...row.value,text:{...row.value.text,reveal:remapWebReadingRevealFonts(row.value.text.reveal,map)}}}:row)}:{}),
    ...(skin.readingEnsemblePresets?{readingEnsemblePresets:skin.readingEnsemblePresets.map(row=>({...row,...(row.devices?{devices:remapWebReadingDevices(row.devices,map)}:{}),...(row.looks?{looks:remapWebReadingLooks(row.looks,map)}:{})})).map(row=>row.text?.reveal?{...row,text:{...row.text,reveal:remapWebReadingRevealFonts(row.text.reveal,map)}}:row)}:{}),
    ...(skin.readingEffectPresets ? { readingEffectPresets: skin.readingEffectPresets.map(row => row.kind === "composition" ? { ...row, value: { ...row.value, groups: row.value.groups.map(group => ({ ...group, style: remapWebReadingPartFont(group.style, map) })) } } : row.kind === "part" ? { ...row, value: remapWebReadingPartFont(row.value, map) } : row.kind === "text" && row.value.reveal ? { ...row, value: { ...row.value, reveal: remapWebReadingRevealFonts(row.value.reveal, map) } } : row) } : {}),
    ...(skin.readingGroupPresets ? { readingGroupPresets: skin.readingGroupPresets.map(row => ({ ...row, objects: Object.fromEntries(Object.entries(row.objects).map(([target, object]) => [target, mapObject(target as WebReadingObjectTarget, object as WebReadingObject)])), reading: { ...row.reading, windowAssetId: map(row.reading.windowAssetId) }, template: { ...row.template, name: { ...row.template.name, backgroundAssetId: map(row.template.name.backgroundAssetId) } } })) } : {}),
    ...(skin.readingObjects ? { readingObjects: Object.fromEntries(Object.entries(skin.readingObjects).map(([target, object]) => [target, mapObject(target as WebReadingObjectTarget, object as WebReadingObject)])) } : {}),
    ...(skin.readingObjectPresets ? { readingObjectPresets: skin.readingObjectPresets.map(row => ({ ...row, object: mapObject(row.target, row.object) })) } : {}), reading: { ...skin.reading, windowAssetId: map(skin.reading.windowAssetId) },
    ...(skin.componentGroups?{componentGroups:skin.componentGroups.map(row=>({...row,components:row.components.map(component=>remapWebLayoutComponentResources(component,map))}))}:{}),
    ...(skin.componentTemplates ? { componentTemplates: skin.componentTemplates.map(row => ({ ...row, component: remapWebLayoutComponentResources(row.component, map) })) } : {}),
    ...(skin.layout ? { layout: { ...(skin.layout.pages?{pages:skin.layout.pages.map(p=>({...p,backgroundAssetId:map(p.backgroundAssetId),layout:mapPage(p.layout),...(p.lists?{lists:p.lists.map(list=>({...list,items:list.items.map(item=>({...item,...(item.detailContent?{detailContent:remapCustomRichImages(item.detailContent,map)}:{}),assetId:map(item.assetId),...(item.contact?.identity?{contact:{...item.contact,identity:remapContactIdentityImages(item.contact.identity,map)}}:{}),button:remapWebLayoutComponentResources(item.button,map)}))}))}:{})}))}:{}), title: mapPage(skin.layout.title), reading: mapPage(skin.layout.reading), ...Object.fromEntries(WEB_OPTIONAL_LAYOUT_SURFACES.flatMap(surface => skin.layout![surface] ? [[surface, mapPage(skin.layout![surface]!)]] : [])) } } : {}),
    ...(skin.template ? { template: { ...skin.template, name: { ...skin.template.name, backgroundAssetId: map(skin.template.name.backgroundAssetId) }, portrait: { ...skin.template.portrait, bindings: skin.template.portrait.bindings.flatMap(row => map(row.assetId) ? [{ ...row, assetId: map(row.assetId) }] : []) } } } : {}),
    fonts: Object.fromEntries(Object.entries(skin.fonts).map(([role, selection]) => [role, selection.startsWith("asset:") ? map(selection.slice(6)) ? `asset:${map(selection.slice(6))}` : "sans" : selection])) as WebPlayerSkin["fonts"],
    ...(skin.images ? { images: { backgrounds: Object.fromEntries(Object.entries(skin.images.backgrounds).map(([surface, row]) => [surface, { ...row, assetId: map(row.assetId) }])) as WebPlayerSkinImages["backgrounds"], buttons: Object.fromEntries(Object.entries(skin.images.buttons).map(([state, id]) => [state, map(id)])) as WebPlayerSkinImages["buttons"] } } : {}) };
}
