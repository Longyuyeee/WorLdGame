import {
  DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerScreens, defaultWebPlayerSkin, defaultWebPlayerSkinImages,
  defaultWebPlayerSkinTemplate, mergeWebReadingDevices, pruneWebLayoutContainers, readWebPlayerAppearance,
  remapWebPlayerSkinReferences, webPlayerSkinReferences, WEB_READING_DEVICES, WEB_READING_OBJECT_LABELS, WEB_OPTIONAL_LAYOUT_SURFACES,
  WEB_ADDITIONAL_LAYOUT_LABELS, WEB_LAYOUT_SURFACE_LABELS, WEB_PLAYER_SCREEN_LABELS, WEB_LAYOUT_VISUAL_STATES,
  type CanonicalProject, type JsonObject, type WebCustomPage, type WebLayoutComponent, type WebPageLayout,
  type WebLayoutSurface, type WebPlayerSkinSurface, type WebPlayerSkin, type WebReadingDeviceLayout, type WebReadingDevices, type WebReadingObject, type WebReadingObjectTarget,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { applyLayoutComponentGroup, captureLayoutComponentGroup, emptyLayoutGroupPlan, type LayoutGroupScope } from "./layout-component-groups";
import { withoutLayoutInteraction } from "./layout-interaction-reuse";
import { prepareSkinCandidate, type SkinAssetChoice, type SkinBundle, type SkinBundleAsset } from "./player-skin-bundle";
import { REVIEW_SKIN_PAGE_MAPPING, SKIP_SKIN_PAGE_OBJECT, takeStateStyles } from "./skin-transfer-style";
import { takeNativeScreen } from "./skin-native-page-transfer";
import { takePanelButtons, takeReadingToolbar } from "./skin-page-button-transfer";
import { LAYOUT_BATCH_STYLE_KEYS, type LayoutBatchStyleKey } from "./layout-batch-plan";

export const SKIN_PAGE_SCOPES = { layout: "布局", appearance: "样式", fonts: "字体", motion: "动效", viewport: "阅读画幅规则" } as const;
export type SkinPageScope = keyof typeof SKIN_PAGE_SCOPES;
export { SKIP_SKIN_PAGE_OBJECT } from "./skin-transfer-style";
export interface SkinPageSelection {
  readonly sourceId: string;
  readonly targetId: string;
  readonly scopes: readonly SkinPageScope[];
  readonly objects: Readonly<Record<string, string>>;
  readonly routes: Readonly<Record<string, string>>;
  readonly nativeObjects?: Readonly<Record<string, string>>;
  readonly keepBackground?: boolean;
  readonly styleExclusions?: Readonly<Record<string, readonly LayoutBatchStyleKey[]>>;
}
type SkinAppearance = SkinBundle["appearance"];
export interface SkinTransferPage {
  readonly id: string;
  readonly name: string;
  readonly surface: WebLayoutSurface;
  readonly layout: WebPageLayout;
  readonly custom?: WebCustomPage;
}

export const defaultSkinPageSelection = (page: SkinTransferPage, targetId = page.custom ? "" : page.id): SkinPageSelection => ({
  sourceId: page.id, targetId, scopes: ["appearance","fonts"], objects: {}, routes: {},
});

export function skinTransferPages(skin: WebPlayerSkin): readonly SkinTransferPage[] {
  const layout = skin.layout ?? defaultWebPlayerLayout();
  return [
    { id: "title", name: "标题画面", surface: "title", layout: layout.title },
    { id: "reading", name: "阅读与选项", surface: "reading", layout: layout.reading },
    ...WEB_OPTIONAL_LAYOUT_SURFACES.map(surface => ({
      id: surface, surface, name: surface === "ending" ? WEB_PLAYER_SCREEN_LABELS.ending : WEB_LAYOUT_SURFACE_LABELS[surface],
      layout: layout[surface] ?? defaultWebPageLayout(surface),
    })),
    ...(layout.pages ?? []).map(page => ({ id: page.id, name: page.name, surface: "menu" as const, layout: page.layout, custom: page })),
  ];
}

export const hasSkinReadingViewport = (skin: WebPlayerSkin) =>
  !!(skin.readingViewportRules?.length || skin.readingToolbar?.rules?.length);

export function skinTransferComponents(page:SkinTransferPage, scopes:readonly SkinPageScope[]) {
  if(!page.layout.enabled) return [];
  return page.layout.components.filter(component =>
    scopes.some(scope=>scope==="layout" || scope==="appearance" || scope==="motion") ||
    scopes.includes("fonts") && WEB_LAYOUT_VISUAL_STATES.some(state=>component.appearance?.[state]?.font!==undefined));
}

export function skinPageStyleFields(component: WebLayoutComponent, scopes: readonly SkinPageScope[]) {
  return LAYOUT_BATCH_STYLE_KEYS.filter(key =>
    scopes.includes(key === "font" ? "fonts" : "appearance")
    && WEB_LAYOUT_VISUAL_STATES.some(state => component.appearance?.[state]?.[key] !== undefined));
}

export function currentSkinAppearance(project: CanonicalProject): SkinAppearance {
  const current = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
  return { ...current, skin: current.skin ?? defaultWebPlayerSkin(current.theme, current.accent) };
}

export function suggestSkinPageObjects(source: SkinTransferPage, target: SkinTransferPage) {
  const key = (row: WebLayoutComponent) => row.name ?? row.text;
  return Object.fromEntries(source.layout.components.flatMap(row => {
    const matches = target.layout.components.filter(other => other.kind === row.kind && key(other) === key(row));
    const unique = source.layout.components.filter(other => other.kind === row.kind && key(other) === key(row)).length === 1;
    return matches.length === 1 && unique ? [[row.id, matches[0]!.id]] : [];
  }));
}

function detachMovedObjects(page: WebPageLayout, ids: ReadonlySet<string>): WebPageLayout {
  if (!page.containers?.length || !ids.size) return page;
  const remaining = pruneWebLayoutContainers({ ...page, components: page.components.filter(row => !ids.has(row.id)) });
  return { ...remaining, components: page.components };
}

function takePageLayout(source: SkinTransferPage, target: SkinTransferPage, selection: SkinPageSelection, project: CanonicalProject) {
  const { objects, routes, scopes } = selection;
  const geometry = scopes.includes("layout");
  const base = target.layout;
  const componentScopes = scopes.filter((scope): scope is LayoutGroupScope & SkinPageScope =>
    scope === "layout" || scope === "appearance" || scope === "motion");
  const enabled = skinTransferComponents(source,scopes).filter(row => objects[row.id] !== SKIP_SKIN_PAGE_OBJECT);
  const mapped = new Set<string>();
  for (const row of enabled) {
    const targetRow = base.components.find(candidate => candidate.id === objects[row.id] && candidate.kind === row.kind);
    if (!targetRow) throw Error(`为「${source.name}」的「${row.name ?? row.text}」选择同类目标组件，或跳过此项。`);
    if (mapped.has(targetRow.id)) throw Error(`「${target.name}」的同一组件只能对应一次。`);
    mapped.add(targetRow.id);
  }
  let page = geometry && source.layout.enabled
    ? { ...base, enabled: true, inset: source.layout.inset, desktop: source.layout.desktop, mobile: source.layout.mobile } : base;
  if (enabled.length && componentScopes.length) {
    const move = geometry ? new Set(base.components.filter(row => mapped.has(row.id) && !row.locked).map(row => row.id)) : new Set<string>();
    page = detachMovedObjects(page, move);
    const portable = { ...source.layout, components: source.layout.components.map(sourceRow => {
      const { appearance: _appearance, appearanceStates: _conditional, imageStates: _images, ...row } = withoutLayoutInteraction(sourceRow);
      return row;
    }) };
    const group = captureLayoutComponentGroup(portable, source.surface, enabled.map(row => row.id), "component_group_1", "页面表现");
    page = applyLayoutComponentGroup(page, target.surface, group, {
      ...emptyLayoutGroupPlan(group, page), mode: "replace", mapping: objects, scopes: componentScopes,
      allowMissingVariables: true,
    }, project).page;
  }
  if (enabled.length && (scopes.includes("appearance") || scopes.includes("fonts"))) {
    const byTarget = new Map(enabled.map(row => [objects[row.id], row]));
    page = { ...page, components: page.components.map(row => {
      const sourceRow = byTarget.get(row.id);
      if (!sourceRow) return row;
      const appearance = takeStateStyles(row.appearance, sourceRow.appearance, scopes.includes("appearance"), scopes.includes("fonts"), selection.styleExclusions?.[sourceRow.id]);
      return appearance && appearance !== row.appearance ? { ...row, appearance } : row;
    }) };
  }
  const bound = new Set(target.custom?.detailBindings?.actions?.map(row => row.componentId));
  const destinations = new Set(currentSkinAppearance(project).skin.layout?.pages?.filter(row => row.layout.enabled).map(row => row.id));
  for (const sourceRow of enabled) {
    const route = routes[sourceRow.id];
    if (!route) continue;
    if (route === REVIEW_SKIN_PAGE_MAPPING) throw Error(`请确认「${sourceRow.name ?? sourceRow.text}」在当前作品中的按钮去向。`);
    const id = objects[sourceRow.id]!;
    const existing = base.components.find(row => row.id === id)!;
    if (sourceRow.kind !== "button" || bound.has(id) || existing.interaction?.then === "none") {
      throw Error("目标按钮的操作由当前工程控制，请保留原去向。");
    }
    if (route !== "none" && !(route === "back" && target.surface === "menu") && !(route.startsWith("page:") && destinations.has(route.slice(5)))) {
      throw Error("按钮目标页已变化，请重新对应。");
    }
    page = { ...page, components: page.components.map(row => {
      if (row.id !== id) return row;
      const { navigation: _navigation, ...rest } = row;
      return route === "none" ? rest : { ...rest, navigation: route === "back" ? { kind: "back" } : { kind: "page", pageId: route.slice(5) } };
    }) };
  }
  return page;
}

const readingMotionFields = ["entrance", "duration", "distance", "reveal", "stagger", "feedback", "motion",
  "motionTiming", "choiceMotionTiming", "choiceStateMotion", "choiceButtonStateMotion", "emphasis", "textMotion"] as const;
function takeReadingObjects(target: WebPlayerSkin, source: WebPlayerSkin, scopes: readonly SkinPageScope[]): WebPlayerSkin {
  const style = scopes.includes("appearance"), motion = scopes.includes("motion"), fonts = scopes.includes("fonts");
  if (!style && !motion && !fonts) return target;
  const readingObjects = { ...target.readingObjects };
  for (const id of Object.keys(WEB_READING_OBJECT_LABELS) as WebReadingObjectTarget[]) {
    const src = source.readingObjects?.[id];
    const fields: readonly (keyof WebReadingObject)[] = [...(style ? ["typography", "prompt", "number", "indicator"] : []), ...(motion ? readingMotionFields : [])];
    const incoming: WebReadingObject = Object.fromEntries(fields.flatMap(field => src?.[field] === undefined ? [] : [[field, src[field]]]));
    const local = fonts && id === "choice" && source.fonts.ui !== "inherit" && src?.appearance?.normal?.font === undefined
      ? { ...src?.appearance, normal: { ...src?.appearance?.normal, font: source.fonts.ui } } : src?.appearance;
    const appearance = takeStateStyles(readingObjects[id]?.appearance, local, style, fonts);
    if (Object.keys(incoming).length || appearance && appearance!==readingObjects[id]?.appearance)
      readingObjects[id] = { ...readingObjects[id], ...incoming, ...(appearance ? { appearance } : {}) };
  }
  return Object.keys(readingObjects).length ? { ...target, readingObjects } : target;
}

function takeReadingDevices(target: WebPlayerSkin, source: WebPlayerSkin, scopes: readonly SkinPageScope[]): WebReadingDevices | undefined {
  const patch = Object.fromEntries(WEB_READING_DEVICES.flatMap(device => {
    const row = Object.fromEntries(Object.entries(source.readingDevices?.[device] ?? {}).flatMap(([key, value]) => {
      if (key === "layout") {
        if (!scopes.includes("layout") || !value || typeof value !== "object") return [];
        const { components: _sourceComponents, ...geometry } = value as WebReadingDeviceLayout;
        const targetLayout = target.readingDevices?.[device]?.layout;
        const components = targetLayout && (targetLayout as WebReadingDeviceLayout).components;
        return [[key, { ...geometry, ...(components ? { components } : {}) }]];
      }
      if (key.endsWith(":appearance")) {
        const style = scopes.includes("appearance"), fonts = scopes.includes("fonts");
        if (value === null || value === false) return style && fonts ? [[key, value]] : [];
        const { font, ...other } = value as JsonObject;
        const fields = { ...(style ? other : {}), ...(fonts && font !== undefined ? { font } : {}) };
        return Object.keys(fields).length ? [[key, fields]] : [];
      }
      return scopes.includes(key === "text:typography" ? "appearance" : "motion") ? [[key, value]] : [];
    }));
    return Object.keys(row).length ? [[device, row]] : [];
  }));
  return Object.keys(patch).length ? mergeWebReadingDevices(target.readingDevices, patch) : target.readingDevices;
}

function takePageBackground(target: WebPlayerSkin, source: WebPlayerSkin, surface: WebLayoutSurface) {
  if (!source.images || !Object.hasOwn(source.images.backgrounds,surface)) return target;
  const images = target.images ?? defaultWebPlayerSkinImages();
  return { ...target, images: { ...images, backgrounds: { ...images.backgrounds, [surface]: source.images.backgrounds[surface as WebPlayerSkinSurface] } } };
}

function takeNativePage(current: SkinAppearance, source: SkinAppearance, selection: SkinPageSelection, sharedCatalogScopes:readonly SkinPageScope[]): SkinAppearance {
  const { scopes, sourceId } = selection;
  const geometry = scopes.includes("layout"), style = scopes.includes("appearance"), motion = scopes.includes("motion"), fonts = scopes.includes("fonts");
  let { skin } = current;
  const origin = source.skin;
  let coverAssetId = current.coverAssetId;
  if(style && !selection.keepBackground && (sourceId!=="additional" || sharedCatalogScopes.includes("appearance")))skin=takePageBackground(skin,origin,sourceId as WebLayoutSurface);
  if (sourceId === "title") {
    if (geometry) skin = { ...skin, title: { ...skin.title, width: origin.title.width, align: origin.title.align } };
    if (style) {
      skin = { ...skin, title: { ...origin.title, width: skin.title.width, align: skin.title.align, startLabel: skin.title.startLabel,
        ...(selection.keepBackground ? { coverMode: skin.title.coverMode, coverOpacity: skin.title.coverOpacity } : {}) } };
      if (!selection.keepBackground) coverAssetId = source.coverAssetId;
    }
    if (fonts) skin = { ...skin, fonts: { ...skin.fonts, title: origin.fonts.title } };
    if (motion) skin = { ...skin, motion: { ...skin.motion, title: origin.motion.title } };
    skin = takePanelButtons(skin, origin, "title", scopes);
  } else if (sourceId === "reading") {
    if (geometry) {
      const { position, width, padding, choiceLayout } = origin.reading;
      skin = { ...skin, reading: { ...skin.reading, position, width, padding, choiceLayout } };
    }
    if (style) {
      const { position, width, padding, choiceLayout } = skin.reading;
      skin = { ...skin, reading: { ...origin.reading, position, width, padding, choiceLayout } };
      if (origin.template) {
        const template = skin.template ?? defaultWebPlayerSkinTemplate();
        skin = { ...skin, template: { ...template, name: origin.template.name,
          frames: { ...template.frames, name: origin.template.frames.name, window: origin.template.frames.window } } };
      }
    }
    if (fonts) skin = { ...skin, fonts: { ...skin.fonts, body: origin.fonts.body, name: origin.fonts.name } };
    if (motion) {
      const { dialogue, text, controls } = origin.motion;
      skin = { ...skin, motion: { ...skin.motion, dialogue, text, controls } };
    }
    skin = takeReadingObjects(skin, origin, scopes);
    const readingDevices = takeReadingDevices(skin, origin, scopes);
    if (readingDevices) skin = { ...skin, readingDevices };
    if (scopes.includes("viewport") && origin.readingViewportRules) skin = { ...skin, readingViewportRules: origin.readingViewportRules };
    skin = takeReadingToolbar(skin, origin, scopes);
  } else {
    skin = takeNativeScreen(skin, origin, sourceId as typeof WEB_OPTIONAL_LAYOUT_SURFACES[number], scopes, selection.nativeObjects,
      sourceId==="additional"?sharedCatalogScopes:scopes);
    if(sourceId==="save")skin=takePanelButtons(skin, origin, "save", scopes);
  }
  return { ...current, coverAssetId, skin };
}

export interface SkinPageCandidate {
  readonly appearance: SkinAppearance;
  readonly assets: readonly SkinBundleAsset[];
  readonly aliases: ReadonlyMap<string, string>;
  readonly pageNames: readonly string[];
}

/** Alias package assets before merging, so a same-ID target asset can never be remapped along with a selected source field. */
export function aliasSkinTransferSource(bundle: SkinBundle, project: CanonicalProject, current: SkinAppearance) {
  const used = new Set([current.coverAssetId, ...webPlayerSkinReferences(current.skin), ...bundle.assets.map(asset => asset.assetId),
    ...project.assets.assets.map(row => String(row.assetId ?? row.id))]);
  const aliases = new Map<string, string>();
  let index = 0;
  for (const asset of bundle.assets) {
    let id: string;
    do { id = "skin_page_asset_" + (++index); } while (used.has(id));
    aliases.set(asset.assetId, id);
  }
  const source = { ...bundle.appearance, coverAssetId: aliases.get(bundle.appearance.coverAssetId) ?? "",
    skin: remapWebPlayerSkinReferences(bundle.appearance.skin, id => aliases.get(id) ?? id) };
  return { source, aliases };
}

export type SkinTransferContext = ReturnType<typeof aliasSkinTransferSource> & { readonly current: SkinAppearance };

export function finishSkinTransfer(bundle: SkinBundle, appearance: SkinAppearance, aliases: ReadonlyMap<string, string>, pageNames: readonly string[]): SkinPageCandidate {
  const references = new Set([appearance.coverAssetId, ...webPlayerSkinReferences(appearance.skin)]);
  return { appearance, assets: bundle.assets.filter(asset => references.has(aliases.get(asset.assetId)!)), aliases, pageNames };
}

export function buildSkinStyleCandidate(bundle: SkinBundle, project: CanonicalProject): SkinPageCandidate {
  const current = currentSkinAppearance(project);
  const { source, aliases } = aliasSkinTransferSource(bundle, project, current);
  const { colors, fonts, motion } = source.skin;
  const { libraryOnly: _libraryOnly, ...active } = current.skin;
  return finishSkinTransfer(bundle, {
    ...current, theme: source.theme, accent: source.accent,
    skin: { ...active, colors, fonts, motion },
  }, aliases, []);
}

export interface SkinReviewPage {
  readonly id: string;
  readonly name: string;
  readonly before?: SkinTransferPage | undefined;
  readonly after?: SkinTransferPage | undefined;
}

export function skinReviewPages(current: WebPlayerSkin, next: WebPlayerSkin): readonly SkinReviewPage[] {
  const before = skinTransferPages(current), after = skinTransferPages(next);
  const matched = new Set<string>();
  const pairs: SkinReviewPage[] = after.map(page => {
    const candidates = before.filter(row => page.custom ? row.custom && row.name === page.name : row.id === page.id);
    // Custom IDs can collide between works. A duplicate name alone cannot identify a counterpart.
    const original = current === next ? candidates.find(row => row.id === page.id)
      : candidates.length === 1 && !matched.has(candidates[0]!.id) && (!page.custom || after.filter(row => row.custom && row.name === page.name).length === 1)
        ? candidates[0] : undefined;
    if (original) matched.add(original.id);
    return { id: page.id, name: page.name, before: original, after: page };
  });
  const reading = pairs.findIndex(page => page.id === "reading");
  pairs.splice(reading + 1, 0, {
    ...pairs[reading]!, id: "reading:choice", name: "分支选项",
  });
  return [...pairs, ...before.filter(row => !matched.has(row.id)).map(row =>
    ({ id: `before:${row.id}`, name: row.name, before: row }))];
}

export function buildSkinPageCandidate(bundle: SkinBundle, project: CanonicalProject, selections: readonly SkinPageSelection[]): SkinPageCandidate {
  const current = currentSkinAppearance(project);
  const { source, aliases } = aliasSkinTransferSource(bundle, project, current);
  const sources = skinTransferPages(source.skin), targets = skinTransferPages(current.skin);
  const { libraryOnly: _libraryOnly, ...active } = current.skin;
  let appearance: SkinAppearance = { ...current, skin: active };
  if (!selections.length || selections.some(row => !row.scopes.length)) throw Error("每个已选页面至少选择一个取用类别。");
  const pages = new Set<string>(), sourceIds = new Set<string>(), pageNames: string[] = [];
  const sharedCatalogScopes = (["layout","appearance","motion"] as const).filter(scope=>
    Object.keys(WEB_ADDITIONAL_LAYOUT_LABELS).every(id=>selections.some(row=>row.sourceId===id&&row.scopes.includes(scope))));
  for (const selection of selections) {
    const from = sources.find(row => row.id === selection.sourceId), to = targets.find(row => row.id === selection.targetId);
    if (!from || !to || (from.custom ? !to.custom : to.id!==from.id || !!to.custom)) throw Error(`请为「${from?.name ?? "来源页面"}」选择对应的目标页。`);
    if (pages.has(to.id) || sourceIds.has(from.id)) throw Error("同一来源或目标页每次只能使用一次。");
    if (selection.scopes.some(scope => !Object.hasOwn(SKIN_PAGE_SCOPES, scope) || scope === "viewport" && (from.id !== "reading" || !hasSkinReadingViewport(source.skin)))) {
      throw Error("所选页面没有这类设置。");
    }
    pages.add(to.id); sourceIds.add(from.id); pageNames.push(to.name);
    const page = takePageLayout(from, to, selection, project);
    const layout = appearance.skin.layout ?? defaultWebPlayerLayout();
    if (to.custom) {
      appearance = { ...appearance, skin: { ...appearance.skin, layout: { ...layout, pages: layout.pages!.map(row =>
        row.id === to.id ? { ...row, layout: page,
          ...(selection.scopes.includes("layout") && from.custom ? { headerMode: from.custom.headerMode ?? "full" } : {}),
          ...(selection.scopes.includes("appearance") && !selection.keepBackground ?
          { background: from.custom!.background, backgroundAssetId: from.custom!.backgroundAssetId } : {}) } : row) } } };
    } else {
      appearance = takeNativePage(appearance, source, selection, sharedCatalogScopes);
      if (page !== to.layout) appearance = { ...appearance, skin: { ...appearance.skin, layout: { ...layout, [to.surface]: page } } };
    }
  }
  if (!current.skin.screens && (appearance.skin.screens || !current.skin.images && appearance.skin.images)) {
    const screens=appearance.skin.screens??defaultWebPlayerScreens();
    appearance={...appearance,skin:{...appearance.skin,screens:{...screens,nativeObjectCustomization:{
      defaultLayoutSurfaces:screens.nativeObjectCustomization?.defaultLayoutSurfaces??[],preserveBuiltinPanels:!current.skin.images,
    }}}};
  }
  return finishSkinTransfer(bundle, appearance, aliases, pageNames);
}

export async function prepareSkinPageImport(bundle: SkinBundle, project: CanonicalProject, candidate: SkinPageCandidate,
  choices: Readonly<Record<string, SkinAssetChoice>>, reader: AssetLibraryReader | null, includeCredits: boolean, signal?: AbortSignal) {
  const selected = new Set(candidate.assets.map(row => row.assetId));
  const alias = (id: string) => candidate.aliases.get(id)!;
  return prepareSkinCandidate({
    assets: candidate.assets.map(row => ({ ...row, assetId: alias(row.assetId) })),
    blobs: bundle.blobs,
    records: bundle.records.filter(row => selected.has(row.assetId)).map(row => ({ ...row, assetId: alias(row.assetId) })),
    publicCredits: includeCredits && candidate.assets.length ? bundle.publicCredits : "",
  }, project, candidate.appearance, Object.fromEntries(candidate.assets.flatMap(row => choices[row.assetId]
    ? [[alias(row.assetId), choices[row.assetId]!]] : [])), reader, signal);
}
