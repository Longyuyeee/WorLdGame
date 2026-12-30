import type { JsonObject } from "./types";
import { isWebLayoutComponentStyle, type WebLayoutComponentStyle, type WebLayoutVisualState } from "./web-layout-component-appearance";
import { WEB_LAYOUT_VISUAL_STATES } from "./web-layout-component-resources";
import { isWebLayoutComponentMotion, type WebLayoutMotionCue } from "./web-layout-component-motion";
import { isItemTileProfile, type ItemTileProfile } from "./web-item-book-tiles";
import { canPlaceGameplayBox, isGameplayBox, type GameplayBox } from "./gameplay-box";

export const gameplaySurfaces = { investigation: "现场调查布局", itemBook: "道具册布局", testimony: "盘问操作布局" } as const;
export type GameplaySurface = keyof typeof gameplaySurfaces;
const gameplaySurfaceKeys = Object.keys(gameplaySurfaces) as GameplaySurface[];
export type GameplayDevice = "desktop" | "mobile";
export const gameplayAlignments = { fill: "填满", start: "靠左", center: "居中", end: "靠右" } as const;
export const gameplayButtonIcons = { none: "", back: "‹", forward: "›", menu: "☰", book: "▤", mark: "✦", confirm: "✓" } as const;
const itemInspectionButtons = {
  inspectOpen: { label: "查看细节", region: "inspection" },
  inspectBack: { label: "返回道具", region: "inspection" },
  inspectPrevious: { label: "上一个角度", region: "inspection" },
  inspectNext: { label: "下一个角度", region: "inspection" },
  inspectRecord: { label: "记录线索", region: "inspection" },
  inspectTool: { label: "使用道具", region: "inspection" },
  inspectRecorded: { label: "已记录线索", region: "inspection" },
} as const;
export type ItemInspectionAction = keyof typeof itemInspectionButtons;
export const gameplayButtons = {
  investigation: {
    investigationBack: { label: "返回现场", region: "return" },
    panLeft: { label: "向左观察", region: "pan" },
    panRight: { label: "向右观察", region: "pan" },
    revealHotspots: { label: "显示全部热点", region: "hotspots" },
  },
  itemBook: {
    bookMenu: { label: "阅读菜单", region: "return" },
    bookBack: { label: "返回原句", region: "return" },
    bookHeld: { label: "持有道具", region: "filters" },
    bookArchive: { label: "道具档案", region: "filters" },
    bookProfiles: { label: "人物档案", region: "filters" },
    confirmKeep: { label: "确认出示", region: "confirm" },
    confirmConsume: { label: "确认使用", region: "confirm" },
    ...itemInspectionButtons,
  },
  testimony: {
    testimonyPress: { label: "追问", region: "commands" },
    testimonyPresent: { label: "出示", region: "commands" },
    testimonyPrevious: { label: "上一句", region: "navigation" },
    testimonyNext: { label: "下一句", region: "navigation" },
    testimonyList: { label: "返回证词列表", region: "return" },
    testimonyReview: { label: "查看证物", region: "return" },
  },
} as const;

export type TestimonyAction = keyof typeof gameplayButtons.testimony;
export type GameplayButtonId = keyof typeof gameplayButtons.investigation | keyof typeof gameplayButtons.itemBook | TestimonyAction;
export type GameplayActionId = GameplayButtonId | "wipeReturn" | "wipeAssist" | "wipePrimary" | "wipeMic";
export function gameplayButtonFeedbackPhase(action: GameplayActionId): "click" | "entrance" | undefined {
  if (action === "inspectRecorded") return "entrance";
  if (action === "inspectRecord" || action === "inspectTool" || action === "inspectPrevious" || action === "inspectNext") return "click";
}
export const testimonyShortcutOptions = {
  "": "不绑定", ArrowLeft: "←", ArrowRight: "→", Tab: "Tab", q: "Q", e: "E", r: "R", f: "F", a: "A", d: "D", s: "S", j: "J", k: "K",
} as const;
export type TestimonyShortcut = keyof typeof testimonyShortcutOptions;
const defaultTestimonyShortcuts = {
  testimonyPress: "q", testimonyPresent: "e", testimonyPrevious: "ArrowLeft", testimonyNext: "ArrowRight", testimonyList: "", testimonyReview: "",
} as const satisfies Record<TestimonyAction, TestimonyShortcut>;

export function testimonyShortcuts(profiles: GameplayProfiles | undefined): Record<TestimonyAction, TestimonyShortcut> {
  return { ...defaultTestimonyShortcuts, ...profiles?.shortcuts };
}

export function testimonyOptionAction(scene: string | undefined, optionId: string): TestimonyAction | undefined {
  if (!scene || !/^scene_play_[a-z0-9]+_(line|revised)_[a-z0-9]+$/u.test(scene)) return;
  const prefix = "option_" + scene.slice("scene_play_".length) + "_menu_";
  if (!optionId.startsWith(prefix)) return;
  const suffix = optionId.slice(prefix.length);
  if (suffix === "press") return "testimonyPress";
  if (suffix === "dossier") return "testimonyPresent";
  if (suffix === "list") return "testimonyList";
  if (suffix.startsWith("nav_previous_")) return "testimonyPrevious";
  if (suffix.startsWith("nav_next_")) return "testimonyNext";
}
export interface GameplayButtonLook extends JsonObject {
  readonly label?: string;
  readonly icon?: keyof typeof gameplayButtonIcons;
  readonly iconAssetId?: string;
  readonly textures?: Partial<Record<WebLayoutVisualState, string>>;
  readonly imageFit?: NonNullable<WebLayoutComponentStyle["imageFit"]>;
  readonly fill?: string;
  readonly ink?: string;
  readonly edge?: string;
  readonly activeFill?: string;
  readonly radius?: number;
  readonly feedbackMotion?: WebLayoutMotionCue | false;
}
export type GameplayButtonLooks = Partial<Record<GameplayButtonId, GameplayButtonLook>>;

export const gameplayButtonRegion = (id: GameplayButtonId): string => "button:" + id;
export function gameplayButtonCatalog(surface: GameplaySurface) {
  const entries: Readonly<Partial<Record<GameplayButtonId, { label: string; region: string }>>> = gameplayButtons[surface];
  return Object.entries(entries).map(([id, definition]) => ({ id: id as GameplayButtonId, ...definition }));
}

export interface GameplayRegion extends JsonObject {
  readonly id: string;
  readonly columns: number;
  readonly align: keyof typeof gameplayAlignments;
}

export const testimonyStatementLayouts = { left: "证词在左", right: "证词在右", above: "证词在上", dock: "舞台底部一体式", witness: "证人席 · 双侧翻句" } as const;
export const witnessColors = { text: "#a4f086", plate: "#24638e", panel: "#101629", gauge: "#248dbc" } as const;
export type TestimonyStatementLayout = keyof typeof testimonyStatementLayouts;

export interface GameplayProfiles extends JsonObject {
  readonly desktop?: readonly GameplayRegion[];
  readonly mobile?: readonly GameplayRegion[];
  readonly buttonLooks?: Partial<Record<GameplayDevice, GameplayButtonLooks>>;
  readonly itemTiles?: Partial<Record<GameplayDevice, ItemTileProfile>>;
  readonly windows?: Partial<Record<GameplayDevice, GameplayWindowLayout>>;
  readonly submissionWindows?: Partial<Record<GameplayDevice, GameplayWindowLayout>>;
  readonly shortcuts?: Partial<Record<TestimonyAction, TestimonyShortcut>>;
  readonly statementLayout?: TestimonyStatementLayout;
  readonly witnessColors?: Partial<Record<keyof typeof witnessColors, string>>;
}

export interface GameplayWindowLayout extends JsonObject {
  readonly enabled: boolean;
  readonly height: number;
  readonly positions: Readonly<Record<string, GameplayBox>>;
  readonly overlays?: readonly string[];
}
export const gameplayWindowMinimum = { width: 16, height: 9 } as const;
export const testimonyWindowHeight = { min: 160, max: 480 } as const;

export function gameplayWindowOverlapAllowed(anchor: string | undefined, overlays: readonly string[] | undefined,
  id: string, otherId: string): boolean {
  if (!anchor || !overlays) return false;
  return (id === anchor && overlays.includes(otherId)) || (otherId === anchor && overlays.includes(id));
}

export function defaultTestimonyWindow(device: GameplayDevice): GameplayWindowLayout {
  return device === "desktop" ? { enabled: true, height: 194, positions: {
    [gameplayButtonRegion("testimonyPress")]: { x: 2, y: 2, width: 46, height: 35 },
    [gameplayButtonRegion("testimonyPresent")]: { x: 52, y: 2, width: 46, height: 35 },
    navigation: { x: 2, y: 47, width: 56, height: 33 },
    return: { x: 62, y: 47, width: 36, height: 33 },
  } } : { enabled: true, height: 178, positions: {
    commands: { x: 1, y: 1, width: 98, height: 30 },
    navigation: { x: 1, y: 35, width: 98, height: 29 },
    return: { x: 1, y: 68, width: 98, height: 29 },
  } };
}

export function defaultInvestigationWindow(device: GameplayDevice): GameplayWindowLayout {
  return device === "desktop" ? { enabled: true, height: 580, positions: {
    heading: { x: 3, y: 3, width: 65, height: 10 },
    picture: { x: 3, y: 18, width: 65, height: 54 },
    views: { x: 73, y: 18, width: 24, height: 23 },
    hotspots: { x: 73, y: 46, width: 24, height: 25 },
    pan: { x: 3, y: 77, width: 65, height: 12 },
    return: { x: 73, y: 79, width: 24, height: 12 },
  } } : { enabled: true, height: 560, positions: {
    heading: { x: 3, y: 1, width: 94, height: 9 },
    views: { x: 3, y: 13, width: 94, height: 10 },
    picture: { x: 3, y: 25, width: 94, height: 32 },
    pan: { x: 3, y: 60, width: 94, height: 10 },
    hotspots: { x: 3, y: 71, width: 94, height: 17 },
    return: { x: 54, y: 90, width: 43, height: 9 },
  } };
}

export function defaultItemBookWindow(device: GameplayDevice, submitting: boolean): GameplayWindowLayout {
  if (device === "desktop") return submitting ? { enabled: true, height: 550, positions: {
    heading: { x: 3, y: 3, width: 57, height: 19 },
    return: { x: 63, y: 3, width: 34, height: 12 },
    filters: { x: 63, y: 16, width: 34, height: 9 },
    targets: { x: 3, y: 26, width: 94, height: 14 },
    items: { x: 3, y: 42, width: 38, height: 36 },
    detail: { x: 45, y: 42, width: 52, height: 36 },
    confirm: { x: 3, y: 84, width: 63, height: 12 },
  } } : { enabled: true, height: 520, positions: {
    heading: { x: 3, y: 3, width: 57, height: 12 },
    return: { x: 63, y: 3, width: 34, height: 12 },
    filters: { x: 3, y: 18, width: 94, height: 10 },
    items: { x: 57, y: 34, width: 40, height: 60 },
    detail: { x: 3, y: 34, width: 50, height: 60 },
  } };
  return submitting ? { enabled: true, height: 680, positions: {
    heading: { x: 3, y: 2, width: 94, height: 9 },
    filters: { x: 3, y: 11, width: 94, height: 9 },
    targets: { x: 3, y: 21, width: 94, height: 12 },
    items: { x: 3, y: 34, width: 94, height: 13 },
    detail: { x: 3, y: 49, width: 94, height: 26 },
    confirm: { x: 3, y: 76, width: 94, height: 14 },
    return: { x: 3, y: 91, width: 94, height: 9 },
  } } : { enabled: true, height: 640, positions: {
    heading: { x: 3, y: 2, width: 94, height: 9 },
    filters: { x: 3, y: 13, width: 94, height: 12 },
    items: { x: 3, y: 27, width: 94, height: 24 },
    detail: { x: 3, y: 54, width: 94, height: 30 },
    return: { x: 3, y: 87, width: 94, height: 10 },
  } };
}

export interface WebGameplayLayouts extends JsonObject {
  readonly investigation?: GameplayProfiles;
  readonly itemBook?: GameplayProfiles;
  readonly testimony?: GameplayProfiles;
}

export const gameplayRegions = {
  investigation: [
    { id: "heading", label: "地点标题", columns: 8 },
    { id: "return", label: "返回按钮", columns: 4, align: "end" },
    { id: "views", label: "视角切换", columns: 12 },
    { id: "picture", label: "调查画面", columns: 12 },
    { id: "pan", label: "横向观察", columns: 8 },
    { id: "hotspots", label: "热点提示", columns: 4 },
  ],
  itemBook: [
    { id: "heading", label: "道具册标题", columns: 8 },
    { id: "return", label: "菜单和返回", columns: 4, align: "end" },
    { id: "filters", label: "持有和档案筛选", columns: 12 },
    { id: "targets", label: "使用对象", columns: 12 },
    { id: "items", label: "道具列表", columns: 4 },
    { id: "detail", label: "道具详情", columns: 8 },
    { id: "confirm", label: "出示或使用按钮", columns: 12 },
  ],
  testimony: [
    { id: "commands", label: "追问和出示", columns: 12 },
    { id: "navigation", label: "证词翻阅", columns: 8 },
    { id: "return", label: "返回证词列表", columns: 4 },
  ],
} as const;

export function defaultGameplayRegions(surface: GameplaySurface, device: GameplayDevice): readonly GameplayRegion[] {
  return gameplayRegions[surface].map(region => ({
    id: region.id,
    columns: device === "mobile" ? 12 : region.columns,
    align: "align" in region ? region.align : "fill",
  }));
}

export function gameplayProfile(profiles: GameplayProfiles | undefined, device: GameplayDevice): readonly GameplayRegion[] | undefined {
  if (device === "desktop") return profiles?.desktop;
  return profiles?.mobile ?? profiles?.desktop?.map(region => ({ ...region, columns: 12 }));
}

export function gameplayWindowLayout(profiles: GameplayProfiles | undefined, device: GameplayDevice, submitting = false) {
  return (submitting ? profiles?.submissionWindows?.[device] : undefined) ?? profiles?.windows?.[device];
}

export function gameplayWindowRegions(surface: GameplaySurface, profiles: GameplayProfiles | undefined, device: GameplayDevice, submitting = false) {
  const regions = gameplayProfile(profiles, device);
  const board = gameplayWindowLayout(profiles, device, submitting);
  if (!board?.enabled) return regions;
  const fallback = regions ?? defaultGameplayRegions(surface, device);
  const existing = new Set(fallback.map(region => region.id));
  const buttons: GameplayRegion[] = gameplayButtonCatalog(surface)
    .filter(row => row.region !== "inspection").map(row => gameplayButtonRegion(row.id))
    .filter(id => Object.hasOwn(board.positions, id) && !existing.has(id))
    .map(id => ({ id, align: "fill", columns: 12 }));
  return [...fallback, ...buttons];
}

export function gameplayControlLook(profiles: GameplayProfiles | undefined, device: GameplayDevice, id: GameplayButtonId) {
  const desktop = profiles?.buttonLooks?.desktop?.[id];
  const mobile = device === "mobile" ? profiles?.buttonLooks?.mobile?.[id] : undefined;
  return mobile ? {
    ...desktop, ...mobile,
    ...(desktop?.textures || mobile.textures ? { textures: { ...desktop?.textures, ...mobile.textures } } : {}),
  } : desktop;
}

export function gameplayLayoutImageReferences(layouts: WebGameplayLayouts | undefined): readonly string[] {
  return [...new Set(gameplaySurfaceKeys.flatMap(surface => Object.values(layouts?.[surface]?.buttonLooks ?? {})
    .flatMap(looks => Object.values(looks).flatMap(look => [look.iconAssetId ?? "", ...Object.values(look.textures ?? {})]))).filter(Boolean))];
}

export function remapGameplayLayoutImages(layouts: WebGameplayLayouts, replacement: (id: string) => string): WebGameplayLayouts {
  return Object.fromEntries(gameplaySurfaceKeys.flatMap(surface => {
    const profile = layouts[surface];
    if (!profile) return [];
    if (!profile.buttonLooks) return [[surface, profile]];
    const buttonLooks = Object.fromEntries(Object.entries(profile.buttonLooks).map(([device, looks]) => [device,
      Object.fromEntries(Object.entries(looks).map(([id, look]) => [id, {
        ...look,
        ...(look.iconAssetId !== undefined ? { iconAssetId: look.iconAssetId ? replacement(look.iconAssetId) : "" } : {}),
        ...(look.textures ? { textures: Object.fromEntries(Object.entries(look.textures).map(([state, assetId]) =>
          [state, assetId ? replacement(assetId) : ""])) } : {}),
      }])),
    ]));
    return [[surface, { ...profile, buttonLooks }]];
  }));
}

const object = (value: unknown): value is JsonObject => !!value && typeof value === "object" && !Array.isArray(value);
export function isGameplayWindowLayout(value: unknown, regions: ReadonlySet<string>,
  heightLimits = { min: 500, max: 1000 }, overlayAnchor?: string): value is GameplayWindowLayout {
  if (!object(value) || typeof value.enabled !== "boolean" ||
    typeof value.height !== "number" || !Number.isInteger(value.height) ||
    value.height < heightLimits.min || value.height > heightLimits.max || !object(value.positions)) return false;
  const positions = value.positions as GameplayWindowLayout["positions"];
  const overlays = value.overlays;
  if (overlays !== undefined && (!overlayAnchor || !Object.hasOwn(positions, overlayAnchor) ||
    !Array.isArray(overlays) || overlays.length === 0 || new Set(overlays).size !== overlays.length ||
    !overlays.every(id => typeof id === "string" && id !== overlayAnchor && Object.hasOwn(positions, id)))) return false;
  return Object.entries(positions).every(([id, box]) => regions.has(id) && isGameplayBox(box, gameplayWindowMinimum)) &&
    Object.entries(positions).every(([id, box]) => canPlaceGameplayBox(positions, id, box, gameplayWindowMinimum,
      (candidate, other) => gameplayWindowOverlapAllowed(overlayAnchor, overlays, candidate, other)));
}
export function isGameplayButtonLook(value: unknown, action: GameplayActionId): value is GameplayButtonLook {
  return object(value) && Object.entries(value).every(([key, field]) => {
    switch (key) {
      case "label": return typeof field === "string" && !!field.trim() && field.length <= 48 && !/[\r\n]/u.test(field);
      case "icon": return typeof field === "string" && Object.hasOwn(gameplayButtonIcons, field);
      case "iconAssetId": return isWebLayoutComponentStyle({ imageAssetId: field });
      case "imageFit": return isWebLayoutComponentStyle({ imageFit: field });
      case "textures": return object(field) && Object.entries(field).every(([state, assetId]) =>
        WEB_LAYOUT_VISUAL_STATES.some(known => known === state) && isWebLayoutComponentStyle({ imageAssetId: assetId }));
      case "fill":
      case "ink":
      case "edge":
      case "activeFill": return typeof field === "string" && /^#[\da-f]{6}$/iu.test(field);
      case "radius": return typeof field === "number" && Number.isInteger(field) && field >= 0 && field <= 32;
      case "feedbackMotion": {
        const phase = gameplayButtonFeedbackPhase(action);
        return !!phase && (field === false || isWebLayoutComponentMotion({ [phase]: field }, true));
      }
      default: return false;
    }
  });
}

export function isWebGameplayLayouts(value: unknown): value is WebGameplayLayouts {
  return object(value) && Object.entries(value).every(([surface, profiles]) => {
    if (!Object.hasOwn(gameplaySurfaces, surface) || !object(profiles)) return false;
    const ids = new Set<string>(gameplayRegions[surface as GameplaySurface].map(region => region.id));
    const catalog = gameplayButtonCatalog(surface as GameplaySurface);
    const buttons = catalog.map(({ id }) => id);
    const optional = new Set(catalog.filter(row => row.region !== "inspection").map(({ id }) => gameplayButtonRegion(id)));
    return Object.entries(profiles).every(([device, regions]) => {
      if (device === "statementLayout") return surface === "testimony" && typeof regions === "string" && Object.hasOwn(testimonyStatementLayouts, regions);
      if (device === "witnessColors") return surface === "testimony" && object(regions) && Object.entries(regions).every(([key, color]) =>
        Object.hasOwn(witnessColors, key) && typeof color === "string" && /^#[\da-f]{6}$/iu.test(color));
      if (device === "shortcuts") {
        if (surface !== "testimony" || !object(regions) || !Object.entries(regions).every(([action, key]) =>
          Object.hasOwn(defaultTestimonyShortcuts, action) && typeof key === "string" && Object.hasOwn(testimonyShortcutOptions, key))) return false;
        const assigned = Object.values({ ...defaultTestimonyShortcuts, ...regions }).filter(Boolean);
        return new Set(assigned).size === assigned.length;
      }
      if (device === "windows" || device === "submissionWindows") return (device !== "submissionWindows" || surface === "itemBook") &&
        object(regions) && Object.entries(regions).every(([device, board]) => {
        return (device === "desktop" || device === "mobile") &&
          isGameplayWindowLayout(board, new Set([...ids, ...optional]), surface === "testimony" ? testimonyWindowHeight : undefined);
        });
      if (device === "itemTiles") return surface === "itemBook" && object(regions) && Object.entries(regions).every(([device, tiles]) =>
        (device === "desktop" || device === "mobile") && isItemTileProfile(tiles));
      if (device === "buttonLooks") return object(regions) && Object.entries(regions).every(([device, looks]) =>
        (device === "desktop" || device === "mobile") && object(looks) && Object.entries(looks).every(([id, look]) =>
          buttons.includes(id as GameplayButtonId) && isGameplayButtonLook(look, id as GameplayButtonId)));
      if ((device !== "desktop" && device !== "mobile") || !Array.isArray(regions) ||
        regions.length < ids.size || regions.length > ids.size + optional.size) return false;
      const seen = new Set<string>();
      return regions.every((region: unknown) => {
        if (!object(region) || typeof region.id !== "string" || (!ids.has(region.id) && !optional.has(region.id)) || seen.has(region.id) ||
          typeof region.columns !== "number" || !Number.isInteger(region.columns) || region.columns < 3 || region.columns > 12 ||
          typeof region.align !== "string" || !Object.hasOwn(gameplayAlignments, region.align) ||
          Object.keys(region).length !== 3) return false;
        seen.add(region.id);
        return true;
      }) && [...ids].every(id => seen.has(id));
    });
  });
}
