import { isItemCommand, itemCommandProblem, compileItemCommand, type ItemCommand } from "./item-commands";
import type { CanonicalProject, JsonObject, JsonValue, ScriptDocument } from "./types";
import { readWebPlayerAppearance, webPlayerCoverAssets } from "./web-player-appearance";
import { isItemBookAppearance, resolveItemBookAppearance, type ItemBookAppearance, type ItemBookArchiveMode } from "./item-book-appearance";
import { isItemArchiveNote, type ItemArchiveHistoryMode } from "./item-archive-history";
import { isItemDurability, itemDurabilityValue, itemDurabilityVariableId, type ItemDurability } from "./item-durability";
import { isItemSourceRules, itemSourceRuleProblem, type ItemSourceRules } from "./item-source-rules";
import { isItemSourceFeedback, itemSourceFeedbackStatuses, type ItemSourceFeedback } from "./item-source-feedback";
import { readInvestigationPoint } from "./investigation-point";
import { isGameplayButtonLook, isGameplayWindowLayout, type GameplayButtonLook, type GameplayDevice, type GameplayWindowLayout } from "./web-gameplay-layout";

export interface SharedItemCategory extends JsonObject {
  id: string;
  name: string;
}
export interface SharedItemArchive extends JsonObject {
  hidden?: boolean;
  history?: boolean;
  status?: string;
  detail?: string;
}
export interface SharedItemInspectionPoint extends JsonObject {
  id: string;
  label: string;
  detail: string;
  x: number;
  y: number;
  surface?: ItemInspectionSurfacePoint;
  discoveryFlag?: string;
  visibleAfterFlag?: string;
  tool?: SharedItemInspectionTool;
}
export interface SharedItemInspectionTool extends JsonObject {
  itemId: string;
  consume: boolean;
  pendingDetail: string;
  mismatch: string;
  wipe?: SharedItemInspectionWipe;
}
export interface SharedItemInspectionWipe extends JsonObject {
  threshold: number;
  cover: string;
  mark: string;
  instruction: string;
  frame?: SharedItemWipeFrame;
  coverImage?: string;
  initialImage?: string;
  revealImage?: string;
  overlayMark?: boolean;
  region?: SharedItemWipeRegion;
  trace?: SharedItemWipeTrace;
  traceFirst?: boolean;
  operationOrder?: SharedItemWipeOperation[];
  traceMiss?: "return";
  boards?: SharedItemWipeBoards;
  phaseBoards?: SharedItemWipePhaseBoards;
  phaseHeadings?: SharedItemWipePhaseHeadings;
  buttonLooks?: SharedItemWipeButtonLooks;
  preparation?: SharedItemWipePreparation;
  clearBatch?: number;
  clearMicrophone?: SharedItemWipeMicrophone;
}
export interface SharedItemWipeMicrophone extends JsonObject {
  threshold: number;
  holdMs: number;
}
export interface SharedItemWipePreparation extends JsonObject {
  threshold: number;
  instruction: string;
}
export type SharedItemWipeBoards = Partial<Record<GameplayDevice, GameplayWindowLayout>>;
export const sharedItemWipePhases = { apply: "施加介质", wipe: "擦拭", trace: "定位痕迹", record: "记录结果" } as const;
export type SharedItemWipePhase = keyof typeof sharedItemWipePhases;
export const sharedItemWipeOperations = ["apply", "wipe", "trace"] as const;
export type SharedItemWipeOperation = typeof sharedItemWipeOperations[number];
export interface SharedItemWipeHeading extends JsonObject {
  title?: string;
  hideContext?: boolean;
}
export type SharedItemWipePhaseHeadings = Partial<Record<SharedItemWipePhase, SharedItemWipeHeading>>;
export function sharedItemWipeStageLabel(settings: Pick<SharedItemInspectionWipe, "clearBatch">, phase: SharedItemWipePhase) {
  return phase === "wipe" && settings.clearBatch !== undefined ? "清除覆盖层" : sharedItemWipePhases[phase];
}
export function sharedItemWipeDialogTitle(settings: Pick<SharedItemInspectionWipe, "clearBatch" | "preparation" | "phaseHeadings" | "operationOrder">,
  phase: SharedItemWipePhase) {
  return settings.phaseHeadings?.[phase]?.title ?? (settings.operationOrder || settings.preparation || settings.clearBatch !== undefined
    ? sharedItemWipeStageLabel(settings, phase) : "擦拭检查");
}
export function sharedItemWipeOrderProblem(order: readonly SharedItemWipeOperation[]) {
  if (!order.length) return "至少保留一个操作步骤。";
  if (new Set(order).size !== order.length) return "每种操作只可加入一次。";
  if (order.includes("wipe") && order.indexOf("apply") > order.indexOf("wipe")) return "施加介质必须在清除之前。";
  return undefined;
}
type SharedItemWipeOrderSettings = Pick<SharedItemInspectionWipe, "preparation" | "trace" | "traceFirst" | "operationOrder">;
export function sharedItemWipeStageList(settings: SharedItemWipeOrderSettings): SharedItemWipePhase[] {
  if (settings.operationOrder) return [...settings.operationOrder, "record"];
  const stages: SharedItemWipePhase[] = settings.preparation ? ["apply", "wipe"] : ["wipe"];
  if (settings.trace) {
    if (settings.traceFirst) stages.unshift("trace");
    else stages.push("trace");
  }
  return [...stages, "record"];
}
export function sharedItemWipeTraceBeforeClear(settings: SharedItemWipeOrderSettings) {
  const stages = sharedItemWipeStageList(settings);
  const trace = stages.indexOf("trace");
  return trace >= 0 && trace < stages.indexOf("wipe");
}
export const sharedItemWipeButtonActions = { back: "wipeReturn", assist: "wipeAssist", primary: "wipePrimary", mic: "wipeMic" } as const;
export const sharedItemWipeButtonTextureStates = { normal: "常态", hover: "悬停", pressed: "按下", disabled: "不可用" } as const;
export type SharedItemWipeButton = keyof typeof sharedItemWipeButtonActions;
export type SharedItemWipeButtonLooks = Partial<Record<SharedItemWipePhase, Partial<Record<SharedItemWipeButton, GameplayButtonLook>>>>;
export const sharedItemWipeButtonLabels = {
  apply: { back: "返回选物", primary: "施加下一块" },
  wipe: { back: "返回选物", assist: "擦拭下一块", primary: "记录结果", mic: "启用麦克风" },
  trace: { back: "返回选物", primary: "确认位置" },
  record: { back: "返回选物", primary: "记录结果" },
} as const satisfies Record<SharedItemWipePhase, Partial<Record<SharedItemWipeButton, string>>>;

export function sharedItemWipeLookEntries(looks: SharedItemWipeButtonLooks | undefined) {
  return (Object.keys(sharedItemWipePhases) as SharedItemWipePhase[]).flatMap(phase =>
    (Object.keys(sharedItemWipeButtonLabels[phase]) as SharedItemWipeButton[]).flatMap(button => {
      const look = looks?.[phase]?.[button];
      return look ? [{ phase, button, look }] : [];
    }));
}
export type SharedItemWipePhaseBoards = Partial<Record<Exclude<SharedItemWipePhase, "wipe">, SharedItemWipeBoards>>;
export type SharedItemWipeLayoutSettings = Pick<SharedItemInspectionWipe, "boards" | "phaseBoards" | "phaseHeadings">;
export const sharedItemWipeWindowRegions = {
  heading: "窗口标题", back: "返回按钮",
  picture: "物证画面", instruction: "操作说明", feedback: "进度与反馈",
  assist: "辅助操作", primary: "主操作", mic: "麦克风控件",
} as const;
const itemWipeWindowRegionIds = new Set<string>(Object.keys(sharedItemWipeWindowRegions));
export const sharedItemWipeWindowHeight = { min: 360, max: 800 } as const;
export function sharedItemWipeWindow(settings: SharedItemWipeLayoutSettings, phase: SharedItemWipePhase, device: GameplayDevice) {
  return (phase === "wipe" ? undefined : settings.phaseBoards?.[phase]?.[device]) ?? settings.boards?.[device];
}
export function defaultSharedItemWipeBoard(device: GameplayDevice, phase: SharedItemWipePhase = "wipe"): GameplayWindowLayout {
  if (phase === "apply") {
    const board = defaultSharedItemWipeBoard(device);
    const { assist: _assist, ...positions } = board.positions;
    return { ...board, positions: device === "desktop" ? positions : { ...positions, primary: { x: 3, y: 86, width: 94, height: 11 } } };
  }
  if (phase === "trace") return device === "desktop" ? { enabled: true, height: 480, positions: {
    picture: { x: 12, y: 3, width: 76, height: 66 },
    instruction: { x: 4, y: 71, width: 56, height: 10 },
    feedback: { x: 4, y: 83, width: 56, height: 16 },
    primary: { x: 66, y: 81, width: 29, height: 14 },
  } } : { enabled: true, height: 490, positions: {
    instruction: { x: 3, y: 2, width: 94, height: 11 },
    picture: { x: 3, y: 15, width: 94, height: 51 },
    feedback: { x: 3, y: 68, width: 94, height: 16 },
    primary: { x: 3, y: 86, width: 94, height: 11 },
  } };
  if (phase === "record") return device === "desktop" ? { enabled: true, height: 420, positions: {
    picture: { x: 37, y: 4, width: 60, height: 87 },
    instruction: { x: 3, y: 4, width: 31, height: 24 },
    feedback: { x: 3, y: 31, width: 31, height: 35 },
    primary: { x: 3, y: 76, width: 31, height: 15 },
  } } : { enabled: true, height: 460, positions: {
    picture: { x: 3, y: 2, width: 94, height: 53 },
    instruction: { x: 3, y: 57, width: 94, height: 10 },
    feedback: { x: 3, y: 69, width: 94, height: 15 },
    primary: { x: 3, y: 86, width: 94, height: 11 },
  } };
  return device === "desktop" ? { enabled: true, height: 420, positions: {
    picture: { x: 3, y: 4, width: 61, height: 88 },
    instruction: { x: 67, y: 4, width: 30, height: 22 },
    feedback: { x: 67, y: 29, width: 30, height: 29 },
    assist: { x: 67, y: 64, width: 30, height: 12 },
    primary: { x: 67, y: 81, width: 30, height: 12 },
  } } : { enabled: true, height: 490, positions: {
    instruction: { x: 3, y: 2, width: 94, height: 12 },
    picture: { x: 3, y: 17, width: 94, height: 49 },
    feedback: { x: 3, y: 68, width: 94, height: 16 },
    assist: { x: 3, y: 86, width: 46, height: 11 },
    primary: { x: 51, y: 86, width: 46, height: 11 },
  } };
}
export interface SharedItemWipeTrace extends JsonObject {
  region: SharedItemWipeRegion;
  instruction: string;
  label?: string;
  order?: SharedItemWipeTraceOrder;
  additional?: SharedItemWipeTraceTarget[];
}
export interface SharedItemWipeTraceTarget extends JsonObject {
  label: string;
  region: SharedItemWipeRegion;
}
export const SHARED_ITEM_WIPE_TRACE_LIMIT = 6;
export type SharedItemWipeTraceOrder = "any" | "sequence";

export function sharedItemWipeTraceTargets(trace: SharedItemWipeTrace): SharedItemWipeTraceTarget[] {
  return [{ label: trace.label ?? "痕迹 1", region: trace.region }, ...(trace.additional ?? [])];
}

export function sharedItemWipeTraceOverlaps(targets: readonly SharedItemWipeTraceTarget[]): boolean {
  return targets.some(({ region: a }, index) => targets.slice(index + 1).some(({ region: b }) =>
    a.column < b.column + b.width && b.column < a.column + a.width &&
    a.row < b.row + b.height && b.row < a.row + a.height));
}
export interface SharedItemWipeRegion extends JsonObject {
  column: number;
  row: number;
  width: number;
  height: number;
  showOutline: boolean;
  missHint: string;
}
export const sharedItemWipeGrid = { columns: 12, rows: 6 } as const;
export const defaultSharedItemWipeRegion: SharedItemWipeRegion = {
  column: 4, row: 2, width: 4, height: 2, showOutline: false,
  missHint: "这里没有线索，试试其他位置。",
};
export function sharedItemWipeRegionPosition({ column, row, width, height }: SharedItemWipeRegion) {
  const { columns, rows } = sharedItemWipeGrid;
  return {
    left: `${column * 100 / columns}%`, top: `${row * 100 / rows}%`,
    width: `${width * 100 / columns}%`, height: `${height * 100 / rows}%`,
  };
}
export function sharedItemWipeTargetCells(region?: SharedItemWipeRegion) {
  const { columns, rows } = sharedItemWipeGrid;
  if (!region) return Array.from({ length: columns * rows }, (_, index) => index);
  return Array.from({ length: region.width * region.height }, (_, index) =>
    (Math.floor(index / region.width) + region.row) * columns + region.column + index % region.width);
}
export function sharedItemWipeProgress(cleared: ReadonlySet<number>, target: readonly number[]) {
  const count = target.reduce((sum, cell) => sum + Number(cleared.has(cell)), 0);
  return Math.floor(count * 100 / target.length);
}
export const sharedItemWipeFrames = { wide: "2:1 宽幅", classic: "4:3 横向", square: "1:1 方形" } as const;
export type SharedItemWipeFrame = keyof typeof sharedItemWipeFrames;
export const sharedItemWipeArtSlots = { coverImage: "遮盖图", revealImage: "显露底图" } as const;
export type SharedItemWipeArtSlot = keyof typeof sharedItemWipeArtSlots;
export const sharedItemWipePreparationThreshold = { min: 10, max: 100 } as const;
export const sharedItemWipeClearBatch = { min: 1, max: 72, start: 7 } as const;
export const sharedItemWipeMicThreshold = { min: 1, max: 35 } as const;
export const sharedItemWipeMicHold = { min: 150, max: 1500 } as const;
export const defaultSharedItemWipeMicrophone: SharedItemWipeMicrophone = { threshold: 5, holdMs: 300 };
export const defaultSharedItemWipePreparation: SharedItemWipePreparation = { threshold: 75, instruction: "在目标区域施加介质。" };
export const sharedItemWipeThreshold = { min: 40, max: 90 } as const;
export const defaultSharedItemInspectionWipe: SharedItemInspectionWipe = {
  threshold: 65,
  cover: "#716454",
  mark: "已显露",
  instruction: "按住并移动，擦去表面的遮盖。",
};
export type ItemInspectionRecordResult = "recorded" | "mismatch" | "unavailable";
export interface ItemInspectionSurfacePoint extends JsonObject { x: number; y: number; z: number }
export const ITEM_INSPECTION_MODEL_MIME = "model/gltf-binary";
export interface SharedItemInspectionView extends JsonObject {
  id: string;
  label: string;
  image: string;
  points: SharedItemInspectionPoint[];
}
export const SHARED_ITEM_INSPECTION_LIMIT = 8;
export type SharedItemInspectionMode = "rotate" | "flip" | "box" | "model";
export function isSharedItemInspectionMode(value: unknown): value is SharedItemInspectionMode {
  return value === "rotate" || value === "flip" || value === "box" || value === "model";
}
export const itemInspectionBoxFaces = {
  front: "正面", right: "右侧", back: "背面", left: "左侧", top: "顶面", bottom: "底面",
} as const;
export type ItemInspectionBoxFace = keyof typeof itemInspectionBoxFaces;
export type ItemInspectionMappedBoxFace = Exclude<ItemInspectionBoxFace, "front">;
export interface SharedItemInspectionBox extends JsonObject {
  height: number;
  depth: number;
  color: string;
  faces: Partial<Record<ItemInspectionMappedBoxFace, string>>;
}
export const defaultSharedItemInspectionBox: SharedItemInspectionBox = { height: 80, depth: 60, color: "#805d3d", faces: {} };
export const SHARED_ITEM_INSPECTION_ZOOM_LEVELS = [2, 3, 4] as const;
export type SharedItemInspectionZoom = (typeof SHARED_ITEM_INSPECTION_ZOOM_LEVELS)[number];
export const SHARED_ITEM_INSPECTION_STACKS = ["image-top", "notes-top"] as const;
export const SHARED_ITEM_INSPECTION_ARRANGEMENTS = ["image-left", "notes-left", ...SHARED_ITEM_INSPECTION_STACKS] as const;
export const SHARED_ITEM_INSPECTION_TURN_POSITIONS = ["bar", "left", "right"] as const;
export const SHARED_ITEM_INSPECTION_RECORD_POSITIONS = ["notes", "picture"] as const;
export interface SharedItemInspectionControls extends JsonObject {
  previous?: (typeof SHARED_ITEM_INSPECTION_TURN_POSITIONS)[number];
  next?: (typeof SHARED_ITEM_INSPECTION_TURN_POSITIONS)[number];
  record?: (typeof SHARED_ITEM_INSPECTION_RECORD_POSITIONS)[number];
}
export interface SharedItemInspectionLayout extends JsonObject {
  desktop?: (typeof SHARED_ITEM_INSPECTION_ARRANGEMENTS)[number];
  mobile?: (typeof SHARED_ITEM_INSPECTION_STACKS)[number];
  zoomTools?: "above" | "below";
  controls?: Partial<Record<"desktop" | "mobile", SharedItemInspectionControls>>;
  boards?: Partial<Record<GameplayDevice, GameplayWindowLayout>>;
}
export const sharedItemInspectionRegions = {
  picture: "检查插画", notes: "检查点与说明", previous: "上一面", views: "观察角度",
  next: "下一面", zoom: "缩放工具", record: "记录线索",
} as const;
const itemInspectionRegionIds = new Set<string>(Object.keys(sharedItemInspectionRegions));
export function defaultSharedItemInspectionBoard(device: GameplayDevice): GameplayWindowLayout {
  return device === "desktop" ? { enabled: true, height: 560, positions: {
    picture: { x: 3, y: 3, width: 61, height: 58 },
    notes: { x: 68, y: 3, width: 29, height: 69 },
    previous: { x: 3, y: 64, width: 19, height: 10 },
    views: { x: 25, y: 64, width: 20, height: 10 },
    next: { x: 47, y: 64, width: 17, height: 10 },
    zoom: { x: 3, y: 78, width: 61, height: 10 },
    record: { x: 68, y: 78, width: 29, height: 12 },
  } } : { enabled: true, height: 640, positions: {
    picture: { x: 3, y: 2, width: 94, height: 42 },
    previous: { x: 3, y: 47, width: 23, height: 9 },
    views: { x: 29, y: 47, width: 42, height: 9 },
    next: { x: 74, y: 47, width: 23, height: 9 },
    zoom: { x: 3, y: 58, width: 94, height: 9 },
    notes: { x: 3, y: 68, width: 94, height: 22 },
    record: { x: 3, y: 91, width: 94, height: 9 },
  } };
}
export interface SharedCharacterDossier extends JsonObject {
  role: string;
  startsVisible: boolean;
}
export interface SharedItemDocument extends JsonObject {
  label: string;
  pages: { title: string; text: string }[];
}
export const itemDocumentLimits = { pages: 32, label: 24, title: 80, text: 4000 } as const;
export function isSharedItemDocument(value: unknown): value is SharedItemDocument {
  const validText = (text: unknown, max: number) => typeof text === "string" && !!text.trim() && text.length <= max;
  return obj(value) && validText(value.label, itemDocumentLimits.label) && Array.isArray(value.pages) &&
    value.pages.length > 0 && value.pages.length <= itemDocumentLimits.pages &&
    value.pages.every(page => obj(page) && validText(page.title, itemDocumentLimits.title) && validText(page.text, itemDocumentLimits.text));
}
export interface SharedItem extends JsonObject {
  document?: SharedItemDocument;
  profile?: SharedCharacterDossier;
  categoryIds?: string[];
  seriesId?: string;
  durability?: ItemDurability;
  id: string;
  name: string;
  detail: string;
  image: string;
  stock: string;
  limit: number;
  carryAcrossRoutes?: boolean;
  discoveryId?: string;
  archivedVerificationId?: string;
  archiveHistoryId?: string;
  archive?: SharedItemArchive;
  inspection?: SharedItemInspectionPoint[];
  inspectionViews?: SharedItemInspectionView[];
  inspectionZoom?: SharedItemInspectionZoom;
  inspectionMode?: SharedItemInspectionMode;
  inspectionBox?: SharedItemInspectionBox;
  inspectionModel?: string;
  inspectionLayout?: SharedItemInspectionLayout;
  caseKey?: string;
  clue?: string;
  verifiedDetail?: string;
}
export interface ItemSource extends JsonObject {
  id: string;
  item: string;
  scene: string;
  step: string;
  option: string;
  amount: number;
  once: boolean;
  rules?: ItemSourceRules;
  feedback?: ItemSourceFeedback;
  archiveNote?: string;
}
export interface SharedInventory extends JsonObject {
  version: 1;
  items: SharedItem[];
  categories?: SharedItemCategory[];
  sources: ItemSource[];
  menu: boolean;
  readingButton?: string;
  book?: ItemBookAppearance;
  archiveClockId?: string;
  commands?: ItemCommand[];
}
export const emptySharedInventory = (): SharedInventory => ({
  version: 1,
  items: [],
  sources: [],
  menu: false,
});
const obj = (v: unknown): v is JsonObject => !!v && typeof v === "object" && !Array.isArray(v);
const isCharacterDossier = (value: unknown): value is SharedCharacterDossier => obj(value) &&
  typeof value.role === "string" && value.role.length <= 64 && typeof value.startsVisible === "boolean";
const id = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u.test(v);
const integer = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v <= 999999;
function isSharedItemWipeRegion(value: unknown): value is SharedItemWipeRegion {
  if (!obj(value)) return false;
  const { column, row, width, height, showOutline, missHint } = value;
  return typeof column === "number" && Number.isInteger(column) && column >= 0 &&
    typeof row === "number" && Number.isInteger(row) && row >= 0 &&
    typeof width === "number" && Number.isInteger(width) && width > 0 && column + width <= sharedItemWipeGrid.columns &&
    typeof height === "number" && Number.isInteger(height) && height > 0 && row + height <= sharedItemWipeGrid.rows &&
    typeof showOutline === "boolean" && typeof missHint === "string" && missHint.length <= 120;
}
function isSharedItemWipeBoards(value: unknown): value is SharedItemWipeBoards {
  return obj(value) && Object.entries(value).every(([device, board]) =>
    (device === "desktop" || device === "mobile") && isGameplayWindowLayout(board, itemWipeWindowRegionIds, sharedItemWipeWindowHeight, "picture"));
}
function isSharedItemWipePhaseHeadings(value: unknown): value is SharedItemWipePhaseHeadings {
  return obj(value) && Object.entries(value).every(([phase, heading]) => Object.hasOwn(sharedItemWipePhases, phase) && obj(heading) &&
    Object.entries(heading).every(([key, field]) => key === "title"
      ? typeof field === "string" && !!field.trim() && field.length <= 48 && !/[\r\n]/u.test(field)
      : key === "hideContext" && typeof field === "boolean"));
}
function isSharedItemWipeTrace(value: unknown): value is SharedItemWipeTrace {
  const isLabel = (label: unknown): label is string => typeof label === "string" && !!label.trim() && label.length <= 36 && !/[\r\n]/u.test(label);
  if (!obj(value) || !isSharedItemWipeRegion(value.region) ||
    typeof value.instruction !== "string" || !value.instruction.trim() || value.instruction.length > 240 ||
    (value.label !== undefined && !isLabel(value.label)) ||
    (value.order !== undefined && value.order !== "any" && value.order !== "sequence") ||
    (value.additional !== undefined && (!Array.isArray(value.additional) || value.additional.length >= SHARED_ITEM_WIPE_TRACE_LIMIT ||
      !value.additional.every(target => obj(target) && isLabel(target.label) && isSharedItemWipeRegion(target.region))))) return false;
  const targets = sharedItemWipeTraceTargets(value as SharedItemWipeTrace);
  return new Set(targets.map(target => target.label.trim())).size === targets.length && !sharedItemWipeTraceOverlaps(targets);
}
function isSharedItemInspectionWipe(value: unknown): value is SharedItemInspectionWipe {
  return obj(value) && typeof value.threshold === "number" && Number.isInteger(value.threshold) &&
    value.threshold >= sharedItemWipeThreshold.min && value.threshold <= sharedItemWipeThreshold.max &&
    typeof value.cover === "string" && /^#[0-9a-f]{6}$/iu.test(value.cover) &&
    (value.frame === undefined || typeof value.frame === "string" && Object.hasOwn(sharedItemWipeFrames, value.frame)) &&
    (value.coverImage === undefined || id(value.coverImage)) &&
    (value.initialImage === undefined || id(value.initialImage)) &&
    (value.revealImage === undefined || id(value.revealImage)) &&
    (value.overlayMark === undefined || typeof value.overlayMark === "boolean") &&
    (value.region === undefined || isSharedItemWipeRegion(value.region)) &&
    (value.preparation === undefined || obj(value.preparation) &&
      typeof value.preparation.threshold === "number" && Number.isInteger(value.preparation.threshold) &&
      value.preparation.threshold >= sharedItemWipePreparationThreshold.min && value.preparation.threshold <= sharedItemWipePreparationThreshold.max &&
      typeof value.preparation.instruction === "string" && !!value.preparation.instruction.trim() && value.preparation.instruction.length <= 240) &&
    (value.clearBatch === undefined || typeof value.clearBatch === "number" && Number.isInteger(value.clearBatch) &&
      value.clearBatch >= sharedItemWipeClearBatch.min && value.clearBatch <= sharedItemWipeClearBatch.max) &&
    (value.clearMicrophone === undefined || value.clearBatch !== undefined && obj(value.clearMicrophone) &&
      typeof value.clearMicrophone.threshold === "number" && Number.isInteger(value.clearMicrophone.threshold) &&
      value.clearMicrophone.threshold >= sharedItemWipeMicThreshold.min && value.clearMicrophone.threshold <= sharedItemWipeMicThreshold.max &&
      typeof value.clearMicrophone.holdMs === "number" && Number.isInteger(value.clearMicrophone.holdMs) &&
      value.clearMicrophone.holdMs >= sharedItemWipeMicHold.min && value.clearMicrophone.holdMs <= sharedItemWipeMicHold.max) &&
    (value.trace === undefined || isSharedItemWipeTrace(value.trace)) &&
    (value.traceFirst === undefined || typeof value.traceFirst === "boolean") &&
    (value.operationOrder === undefined || Array.isArray(value.operationOrder) && value.operationOrder.every((step: unknown) =>
      step === "wipe" || step === "apply" && !!value.preparation || step === "trace" && !!value.trace) &&
      !sharedItemWipeOrderProblem(value.operationOrder)) &&
    (value.traceMiss === undefined || value.traceMiss === "return") &&
    (value.boards === undefined || isSharedItemWipeBoards(value.boards)) &&
    (value.phaseBoards === undefined || obj(value.phaseBoards) && Object.entries(value.phaseBoards).every(([phase, boards]) =>
      phase !== "wipe" && Object.hasOwn(sharedItemWipePhases, phase) && isSharedItemWipeBoards(boards))) &&
    (value.phaseHeadings === undefined || isSharedItemWipePhaseHeadings(value.phaseHeadings)) &&
    (value.buttonLooks === undefined || obj(value.buttonLooks) && Object.entries(value.buttonLooks).every(([phase, buttons]) =>
      Object.hasOwn(sharedItemWipeButtonLabels, phase) && obj(buttons) && Object.entries(buttons).every(([button, look]) =>
        Object.hasOwn(sharedItemWipeButtonLabels[phase as SharedItemWipePhase], button) &&
        isGameplayButtonLook(look, sharedItemWipeButtonActions[button as SharedItemWipeButton]) &&
        (look.textures === undefined || Object.keys(look.textures).every(state => Object.hasOwn(sharedItemWipeButtonTextureStates, state)))))) &&
    typeof value.mark === "string" && !!value.mark.trim() && value.mark.length <= 40 &&
    typeof value.instruction === "string" && !!value.instruction.trim() && value.instruction.length <= 240;
}
export function isSharedItemInspection(value: unknown): value is SharedItemInspectionPoint[] {
  return Array.isArray(value) && value.length <= SHARED_ITEM_INSPECTION_LIMIT &&
    value.every(row => obj(row) && id(row.id) && !!readInvestigationPoint(row) &&
      (row.surface === undefined || isItemInspectionSurfacePoint(row.surface)) &&
      (row.discoveryFlag === undefined || id(row.discoveryFlag)) &&
      (row.visibleAfterFlag === undefined || id(row.visibleAfterFlag)) &&
      (row.tool === undefined || id(row.discoveryFlag) && obj(row.tool) && id(row.tool.itemId) &&
        typeof row.tool.consume === "boolean" && typeof row.tool.pendingDetail === "string" &&
        !!row.tool.pendingDetail.trim() && row.tool.pendingDetail.length <= 500 &&
        typeof row.tool.mismatch === "string" && !!row.tool.mismatch.trim() && row.tool.mismatch.length <= 500 &&
        (row.tool.wipe === undefined || isSharedItemInspectionWipe(row.tool.wipe))) &&
      typeof row.label === "string" && !!row.label.trim() && row.label.length <= 48 &&
      typeof row.detail === "string" && !!row.detail.trim() && row.detail.length <= 500) &&
    new Set(value.map(row => row.id)).size === value.length;
}
export function isItemInspectionSurfacePoint(value: unknown): value is ItemInspectionSurfacePoint {
  return obj(value) && [value.x, value.y, value.z].every(axis => typeof axis === "number" && Number.isFinite(axis) && Math.abs(axis) <= 1.01);
}
export function isSharedItemInspectionViews(value: unknown): value is SharedItemInspectionView[] {
  return Array.isArray(value) &&
    value.every(view => obj(view) && id(view.id) && (view.image === "" || id(view.image)) &&
      typeof view.label === "string" && !!view.label.trim() && view.label.length <= 48 &&
      view.label.trim() !== "原插画" && isSharedItemInspection(view.points)) &&
    new Set(value.map(view => view.id)).size === value.length &&
    new Set(value.map(view => view.label.trim())).size === value.length;
}
export function sharedItemInspectionPoints(item: Pick<SharedItem, "inspection" | "inspectionViews">) {
  return [...(item.inspection ?? []), ...(item.inspectionViews ?? []).flatMap(view => view.points)];
}
export function isSharedItemInspectionFlag(variable: JsonObject | undefined): boolean {
  return variable?.type === "boolean" && variable.scope === "story";
}
export function isSharedItemInspectionPointVisible(point: SharedItemInspectionPoint, values: Readonly<Record<string, unknown>>): boolean {
  return !point.visibleAfterFlag || values[point.visibleAfterFlag] === true;
}
export function isSharedItemInspectionZoom(value: unknown): value is SharedItemInspectionZoom {
  return SHARED_ITEM_INSPECTION_ZOOM_LEVELS.some(level => level === value);
}
export function isSharedItemInspectionBox(value: unknown, views: readonly SharedItemInspectionView[] = []): value is SharedItemInspectionBox {
  const proportion = (part: unknown) => typeof part === "number" && Number.isInteger(part) && part >= 25 && part <= 100;
  if (!obj(value) || !proportion(value.height) || !proportion(value.depth) ||
    typeof value.color !== "string" || !/^#[\da-f]{6}$/iu.test(value.color) || !obj(value.faces)) return false;
  const faces = Object.entries(value.faces);
  return faces.every(([face, viewId]) => face !== "front" && Object.hasOwn(itemInspectionBoxFaces, face) &&
    views.some(view => view.id === viewId)) && new Set(faces.map(([, viewId]) => viewId)).size === faces.length;
}
export function isSharedItemInspectionLayout(value: unknown): value is SharedItemInspectionLayout {
  return obj(value) &&
    (value.desktop === undefined || SHARED_ITEM_INSPECTION_ARRANGEMENTS.some(layout => layout === value.desktop)) &&
    (value.mobile === undefined || SHARED_ITEM_INSPECTION_STACKS.some(layout => layout === value.mobile)) &&
    (value.zoomTools === undefined || value.zoomTools === "above" || value.zoomTools === "below") &&
    (value.boards === undefined || obj(value.boards) && Object.entries(value.boards).every(([device, board]) =>
      (device === "desktop" || device === "mobile") && isGameplayWindowLayout(board, itemInspectionRegionIds, undefined, "picture"))) &&
    (value.controls === undefined || obj(value.controls) && Object.entries(value.controls).every(([device, controls]) =>
      (device === "desktop" || device === "mobile") && obj(controls) && Object.entries(controls).every(([key, position]) =>
        key === "record" ? SHARED_ITEM_INSPECTION_RECORD_POSITIONS.some(slot => slot === position) :
          (key === "previous" || key === "next") && SHARED_ITEM_INSPECTION_TURN_POSITIONS.some(slot => slot === position))));
}
export function sharedItemInspectionArrangement(layout: SharedItemInspectionLayout | undefined, device: "desktop" | "mobile") {
  return layout?.[device] ?? (device === "mobile" ? "image-top" : "image-left");
}
export function sharedItemInspectionControls(layout: SharedItemInspectionLayout | undefined, device: "desktop" | "mobile") {
  const controls = layout?.controls?.[device];
  return { previous: controls?.previous ?? "bar", next: controls?.next ?? "bar", record: controls?.record ?? "notes" };
}
export function isSharedItemArchive(value: unknown): value is SharedItemArchive {
  return obj(value) && Object.entries(value).every(([key, entry]) =>
    key === "hidden" || key === "history" ? typeof entry === "boolean" :
      (key === "status" || key === "detail") && typeof entry === "string" && entry.length <= (key === "status" ? 80 : 2000));
}
export function sharedInventoryHistoryMode(config: SharedInventory): ItemArchiveHistoryMode {
  const windows = [resolveItemBookAppearance(config.book), ...(config.commands ?? [])
    .filter((command) => command.mode === "browse")
    .map((command) => resolveItemBookAppearance(config.book, command.book))];
  const active = windows.filter((look) => look.archiveMode !== "off");
  if (active.some((look) => look.archiveHistory === "all")) return "all";
  return active.some((look) => look.archiveHistory === "changes") ? "changes" : "off";
}
export const sourceReceipt = (source: ItemSource) => "receipt_" + source.id;
export const sourceCycleReceipt = (source: ItemSource) => "cycle_" + source.id;
export function sharedItemClockVariables(project: CanonicalProject, inventory: Pick<SharedInventory, "items" | "sources">) {
  const internal = new Set([
    ...inventory.items.flatMap((item) => [item.stock, item.discoveryId, item.archivedVerificationId, item.archiveHistoryId, itemDurabilityVariableId(item.stock)]),
    ...inventory.sources.flatMap((source) => [sourceReceipt(source), sourceCycleReceipt(source)]),
  ]);
  return project.variables.variables.flatMap((variable) => {
    if (typeof variable.id !== "string" || internal.has(variable.id) || variable.scope === "meta" ||
      (variable.type !== "number" && variable.type !== "string")) return [];
    return [{ id: variable.id, name: String(variable.name ?? variable.id), type: variable.type, scope: variable.scope }];
  });
}
export function readSharedInventory(project: CanonicalProject): SharedInventory {
  const raw = project.variables.preservedFields?.sharedInventory;
  if (raw === undefined) return emptySharedInventory();
  if (
    !obj(raw) ||
    raw.version !== 1 ||
    typeof raw.menu !== "boolean" ||
    (raw.readingButton !== undefined && !id(raw.readingButton)) ||
    (raw.book !== undefined && !isItemBookAppearance(raw.book)) ||
    (raw.archiveClockId !== undefined && !id(raw.archiveClockId)) ||
    (raw.commands !== undefined && (!Array.isArray(raw.commands) || !raw.commands.every(isItemCommand))) ||
    (raw.categories !== undefined &&
      (!Array.isArray(raw.categories) ||
        !raw.categories.every(
          (category) => obj(category) && id(category.id) && typeof category.name === "string",
        ))) ||
    !Array.isArray(raw.items) ||
    !Array.isArray(raw.sources) ||
    !raw.items.every(
      (i) =>
        obj(i) &&
        id(i.id) &&
        id(i.stock) &&
        integer(i.limit) &&
        typeof i.name === "string" &&
        typeof i.detail === "string" &&
        (i.document === undefined || isSharedItemDocument(i.document)) &&
        typeof i.image === "string" &&
        (i.carryAcrossRoutes === undefined || typeof i.carryAcrossRoutes === "boolean" && !i.profile) &&
        (i.profile === undefined || isCharacterDossier(i.profile)) &&
        (i.categoryIds === undefined || (Array.isArray(i.categoryIds) && i.categoryIds.every(id))) &&
        (i.seriesId === undefined || id(i.seriesId)) &&
        (i.durability === undefined || isItemDurability(i.durability)) &&
        (i.discoveryId === undefined || id(i.discoveryId)) &&
        (i.archivedVerificationId === undefined || (id(i.archivedVerificationId) && !!i.caseKey)) &&
        (i.archiveHistoryId === undefined || id(i.archiveHistoryId)) &&
        (i.archive === undefined || isSharedItemArchive(i.archive)) &&
        (i.inspection === undefined || isSharedItemInspection(i.inspection)) &&
        (i.inspectionViews === undefined || isSharedItemInspectionViews(i.inspectionViews)) &&
        (i.inspectionZoom === undefined || isSharedItemInspectionZoom(i.inspectionZoom)) &&
        (i.inspectionMode === undefined || isSharedItemInspectionMode(i.inspectionMode)) &&
        (i.inspectionMode === "box" ? isSharedItemInspectionBox(i.inspectionBox, i.inspectionViews) : i.inspectionBox === undefined) &&
        (i.inspectionMode === "model" ? id(i.inspectionModel) : i.inspectionModel === undefined) &&
        (i.inspectionLayout === undefined || isSharedItemInspectionLayout(i.inspectionLayout)) &&
        (i.caseKey === undefined ||
          (typeof i.caseKey === "string" && typeof i.clue === "string" && i.limit === 1)),
    ) ||
    !raw.sources.every(
      (s) =>
        obj(s) &&
        id(s.id) &&
        id(s.item) &&
        id(s.scene) &&
        ((s.step === "" && s.option === "") || id(s.step)) &&
        typeof s.option === "string" &&
        integer(s.amount) &&
        typeof s.once === "boolean" &&
        (s.rules === undefined || isItemSourceRules(s.rules)) &&
        (s.archiveNote === undefined || isItemArchiveNote(s.archiveNote)) &&
        (s.feedback === undefined || isItemSourceFeedback(s.feedback)),
    )
  )
    throw Error("共享道具配置无法读取，请检查工程版本和道具字段。");
  return raw as SharedInventory;
}
export function sharedItemCandidates(project: CanonicalProject): SharedItem[] {
  const items: SharedItem[] = [];
  for (const ch of project.chapters) {
    const recipe = ch.preservedFields?.interactiveCaseV1;
    if (!obj(recipe) || !Array.isArray(recipe.clues) || !ch.id.startsWith("chapter_play_")) continue;
    const key = ch.id.slice("chapter_play_".length);
    for (const c of recipe.clues.filter(obj)) {
      const stock = "var_play_" + key + "_owned_" + c.id;
      items.push({
        id: stock,
        stock,
        name: String(c.name),
        detail: String(c.detail ?? ""),
        verifiedDetail: String(c.updated ?? ""),
        image: String(c.image ?? ""),
        limit: 1,
        caseKey: key,
        clue: String(c.id),
      });
    }
  }
  const pages = readWebPlayerAppearance(project)?.skin?.layout?.pages ?? [];
  for (const page of pages)
    for (const list of page.lists ?? [])
      for (const row of list.items) {
        if (!row.inventory) continue;
        const stock = row.inventory.quantityVariableId;
        items.push({
          id: stock,
          stock,
          name: row.button.text,
          detail: row.detailText || row.description,
          image: row.assetId,
          limit: 999999,
        });
      }
  return items;
}
/** Identify the reward the case's existing script already grants on this exact option. */
export function sharedItemCaseOrigin(project: CanonicalProject, item: SharedItem) {
  if (!item.caseKey || !item.clue) return;
  const prefix = "scene_play_" + item.caseKey + "_";
  const recipe = project.chapters.find((c) => c.id === "chapter_play_" + item.caseKey)?.preservedFields
    ?.interactiveCaseV1;
  if (!obj(recipe) || !Array.isArray(recipe.clues)) return;
  const clue = recipe.clues.find((c) => obj(c) && c.id === item.clue);
  if (!obj(clue)) return;
  if (!clue.place) {
    const scene = prefix + "entry";
    const seed = project.scripts[scene]?.statements.find(
      (s) => s.id === "step_" + item.caseKey + "_entry_clue_" + item.clue,
    );
    if (seed?.kind === "set" && seed.variable === item.stock && String(seed.expression) === "1")
      return { scene, step: String(seed.id), option: "", label: "进入案件时" };
    return;
  }
  const scene = prefix + "place_" + clue.place,
    target = prefix + "find_" + item.clue;
  const grants = project.scripts[target]?.statements.some(
    (s) => s.kind === "set" && s.variable === item.stock && String(s.expression) === "1",
  );
  if (!grants) return;
  for (const step of project.scripts[scene]?.statements ?? []) {
    if (step.kind !== "choice" || !Array.isArray(step.options)) continue;
    const option = step.options.find((o) => obj(o) && o.targetSceneId === target);
    if (obj(option))
      return {
        scene,
        step: String(step.id),
        option: String(option.id),
        label: [project.scenes.find((s) => s.id === scene)?.title, option.label].filter(Boolean).join(" · "),
      };
  }
}
export function sharedItemHolding(item: SharedItem, values: Readonly<Record<string, unknown>>) {
  const value = values[item.stock],
    raw = typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;
  return {
    discovered: raw > 0 || (!!item.discoveryId && values[item.discoveryId] === true),
    quantity: item.caseKey ? Math.min(1, raw) : raw,
    verified: !!item.caseKey && raw >= 2,
  };
}

export function setSharedItemSeries(item: SharedItem, seriesId: string | undefined): SharedItem {
  const { seriesId: _previous, ...rest } = item;
  return seriesId ? { ...rest, seriesId, categoryIds: [...new Set([...(item.categoryIds ?? []), seriesId])] } : rest;
}

export function sharedItemDurability(item: SharedItem, values: Readonly<Record<string, unknown>>) {
  const rule = item.durability;
  return rule ? { ...rule, value: itemDurabilityValue(rule, values[itemDurabilityVariableId(item.stock)]) } : undefined;
}
export function sharedItemArchiveRows(items: readonly SharedItem[], values: Readonly<Record<string, unknown>>, mode: ItemBookArchiveMode) {
  if (mode === "off") return [];
  return items.filter((item) => {
    if (item.profile || item.archive?.hidden) return false;
    const holding = sharedItemHolding(item, values);
    return holding.discovered && (mode === "discovered" || holding.quantity === 0);
  });
}
export function sharedItemArchiveDetail(item: SharedItem, values: Readonly<Record<string, unknown>>) {
  const verified = !!item.archivedVerificationId && values[item.archivedVerificationId] === true;
  return { verified, detail: item.archive?.detail?.trim() || (verified && item.verifiedDetail ? item.verifiedDetail : item.detail) };
}
export function sharedInventoryProblem(project: CanonicalProject, config: SharedInventory) {
  const vars = new Map(project.variables.variables.map((v) => [v.id, v]));
  const toolIds = new Set(config.items.filter(item => !item.profile).map(item => item.id));
  const wipeImages = new Set(webPlayerCoverAssets(project).map(asset => asset.assetId ?? asset.id));
  const categories = config.categories ?? [];
  const categoryIds = new Set(categories.map((category) => category.id));
  const names = new Set(categories.map((category) => category.name.trim()));
  if (
    categoryIds.size !== categories.length ||
    names.size !== categories.length ||
    categories.some((category) => !category.name.trim() || category.name.length > 48)
  )
    return "请为每个道具分类填写不同的名称。";
  const seen = new Set<string>(),
    stocks = new Set<string>(), historyFlags = new Set<string>();
  for (const item of config.items) {
    if (seen.has(item.id) || stocks.has(item.stock)) return "同一库存只能接入一次。";
    seen.add(item.id);
    stocks.add(item.stock);
    if (
      item.categoryIds &&
      (new Set(item.categoryIds).size !== item.categoryIds.length ||
        item.categoryIds.some((category) => !categoryIds.has(category)))
    )
      return "「" + item.name + "」的道具分类缺失或重复。";
    if (item.seriesId && (!categoryIds.has(item.seriesId) || !item.categoryIds?.includes(item.seriesId)))
      return "「" + item.name + "」所属的显示系列需要一个已有道具分类。";
    if (!item.name.trim() || !integer(item.limit)) return "请填写道具名称和有效的持有上限。";
    if (item.document !== undefined && !isSharedItemDocument(item.document)) return "「" + item.name + "」的文字附件需要入口名称，每页须有标题与正文。";
    if (item.carryAcrossRoutes !== undefined && (typeof item.carryAcrossRoutes !== "boolean" || item.profile))
      return "只有道具可以设置路线图回跳时保留库存。";
    if (item.profile && (!isCharacterDossier(item.profile) || item.limit !== 1 || item.caseKey || item.durability || item.seriesId))
      return "人物档案必须是独立资料，不能设置库存堆叠、系列、耐久或案件核实状态。";
    const variable = vars.get(item.stock);
    if (!variable || variable.type !== "number" || variable.scope !== "story")
      return "「" + item.name + "」需要本局数值库存。";
    if (item.durability) {
      const durability = vars.get(itemDurabilityVariableId(item.stock));
      if (item.limit !== 1 || !isItemDurability(item.durability)) return "只有持有上限为一的道具可设置独立耐久。";
      if (durability?.type !== "number" || durability.scope !== "story" || durability.defaultValue !== -1)
        return "「" + item.name + "」需要独立的本局耐久记录。";
    }
    if (item.archive !== undefined && !isSharedItemArchive(item.archive)) return "道具档案说明无效。";
    if (item.inspection !== undefined && !isSharedItemInspection(item.inspection)) return "道具插画检查点无效。";
    if (item.inspectionViews !== undefined && !isSharedItemInspectionViews(item.inspectionViews)) return "道具检查视图无效。";
    if (item.inspectionViews?.some(view => view.image && !project.assets.assets.some(asset => (asset.assetId ?? asset.id) === view.image)))
      return "「" + item.name + "」的检查视图引用了不可用的插画。";
    if (sharedItemInspectionPoints(item).some(point => point.discoveryFlag && !isSharedItemInspectionFlag(vars.get(point.discoveryFlag))))
      return "「" + item.name + "」的插画检查点需要绑定有效的本局开关。";
    if (sharedItemInspectionPoints(item).some(point => point.visibleAfterFlag && !isSharedItemInspectionFlag(vars.get(point.visibleAfterFlag))))
      return "「" + item.name + "」的检查点出现条件需要绑定有效的本局开关。";
    if (sharedItemInspectionPoints(item).some(point => point.tool && (point.tool.itemId === item.id || !toolIds.has(point.tool.itemId))))
      return "「" + item.name + "」的检查点需要选择另一件已有道具作为工具。";
    if (sharedItemInspectionPoints(item).some(point => [point.tool?.wipe?.coverImage, point.tool?.wipe?.revealImage, point.tool?.wipe?.initialImage]
      .some(image => image && !wipeImages.has(image))))
      return "「" + item.name + "」的表面操作图片不可用，请检查处理前底图、遮盖图和显露底图。";
    if (sharedItemInspectionPoints(item).some(point => sharedItemWipeLookEntries(point.tool?.wipe?.buttonLooks).some(({ look }) =>
      [look.iconAssetId, ...Object.values(look.textures ?? {})].some(image => image && !wipeImages.has(image)))))
      return "「" + item.name + "」的取证按钮图片不可用，请重新选择图标或纹理。";
    if (item.inspectionZoom !== undefined && !isSharedItemInspectionZoom(item.inspectionZoom)) return "道具插画放大上限无效。";
    if (item.inspectionMode !== undefined && !isSharedItemInspectionMode(item.inspectionMode)) return "道具观察方式无效。";
    if (item.inspectionMode === "box" ? !isSharedItemInspectionBox(item.inspectionBox, item.inspectionViews) : item.inspectionBox !== undefined)
      return "道具盒体比例或盒面视图无效。";
    if (item.inspectionMode === "model" ? !project.assets.assets.some(asset =>
      (asset.assetId ?? asset.id) === item.inspectionModel && (asset.source as JsonObject | undefined)?.mimeType === ITEM_INSPECTION_MODEL_MIME)
      : item.inspectionModel !== undefined) return "道具检查需要选择有效的 GLB 模型。";
    if (item.inspectionLayout !== undefined && !isSharedItemInspectionLayout(item.inspectionLayout)) return "道具检查窗口布局无效。";
    if (item.archivedVerificationId && !item.caseKey) return "只有案件证物可记录曾核实状态。";
    for (const historyId of [item.discoveryId, item.archivedVerificationId]) {
      if (!historyId) continue;
      const flag = vars.get(historyId);
      if (!flag || flag.scope !== "story" || flag.type !== "boolean" || historyFlags.has(historyId))
        return "每件道具需要独立的本局取得或核实记录。";
      historyFlags.add(historyId);
    }
    if (item.archiveHistoryId) {
      const journal = vars.get(item.archiveHistoryId);
      if (!journal || journal.scope !== "story" || journal.type !== "string" || historyFlags.has(item.archiveHistoryId))
        return "每件道具需要独立的本局流转记录。";
      historyFlags.add(item.archiveHistoryId);
    }
    if (item.image && !project.assets.assets.some((a) => (a.assetId ?? a.id) === item.image))
      return "找不到「" + item.name + "」的插画。";
  }
  const receipts = new Set<string>(),
    anchors = new Set<string>();
  const types = new Map([...vars].map(([key, row]) => [String(key), row.type]));
  for (const s of config.sources) {
    const item = config.items.find((i) => i.id === s.item),
      steps = project.scripts[s.scene]?.statements,
      step = s.step ? steps?.find((v) => v.id === s.step) : steps?.[0];
    const nativeOrigin = item && sharedItemCaseOrigin(project, item);
    if (nativeOrigin?.scene === s.scene && nativeOrigin.step === s.step && nativeOrigin.option === s.option)
      return "该调查动作已由案件给予此道具。";
    if (!item || !step) return "来源引用的道具、场景或语句已移除。";
    if (!integer(s.amount) || s.amount > item.limit) return "发放数量须在道具上限内。";
    if (
      s.step
        ? s.option
          ? step.kind !== "choice" ||
            !Array.isArray(step.options) ||
            !step.options.some((o) => obj(o) && o.id === s.option)
          : !["dialogue", "narration"].includes(String(step.kind))
        : !!s.option
    )
      return "请选择有效的场景入口、对白、旁白或分支选项。";
    const anchor = JSON.stringify([s.item, s.scene, s.step, s.option]);
    if (receipts.has(s.id) || anchors.has(anchor)) return "这个来源已配置同一道具。";
    receipts.add(s.id);
    anchors.add(anchor);
    const flag = vars.get(sourceReceipt(s));
    if (s.once && (!flag || flag.type !== "boolean" || flag.scope !== "story")) return "缺少本局领取记录。";
    const ruleProblem = itemSourceRuleProblem(s.rules, types);
    if (ruleProblem) return ruleProblem;
    if (s.feedback !== undefined && !isItemSourceFeedback(s.feedback)) return "领取反馈配置无效。";
    if (s.archiveNote !== undefined && !isItemArchiveNote(s.archiveNote)) return "领取档案说明无效。";
    if (s.rules?.cycleVariableId) {
      const cycle = vars.get(sourceCycleReceipt(s));
      if (s.once || s.rules.cycleVariableId === sourceCycleReceipt(s) || cycle?.type !== "string" || cycle.scope !== "story")
        return "每个周期一次需要独立的本局周期记录。";
    }
  }
  return itemCommandProblem(project, config.items, config.commands ?? [], categories);
}

// Decorate a compilation copy. Authored scripts, option targets and line IDs stay editable.
export function sharedRewardScripts(
  project: CanonicalProject,
  config: SharedInventory,
): Map<string, ScriptDocument> {
  const changes = new Map<string, Map<string, JsonObject>>();
  function patch(scene: string, step: string, field: string, value: JsonValue) {
    const steps = changes.get(scene) ?? new Map<string, JsonObject>();
    changes.set(scene, steps);
    steps.set(step, { ...steps.get(step), [field]: value });
  }
  for (const item of config.items) {
    if (!item.caseKey) continue;
    const scene = "scene_play_" + item.caseKey + "_entry",
      step = "step_" + item.caseKey + "_entry_clue_" + item.clue;
    const init = project.scripts[scene]?.statements.find((s) => s.id === step);
    if (init?.kind === "set" && init.variable === item.stock && ["0", "1"].includes(String(init.expression)))
      patch(scene, step, "sharedItemSeed", true);
  }
  const items = new Map(config.items.map((i) => [i.id, i]));
  for (const command of config.commands ?? []) {
    const origins = [...command.origins, ...(command.lines ?? []).map((line) => ({ ...line, optionId: "" }))];
    for (const origin of origins) {
      const prior = changes.get(origin.sceneId)?.get(origin.stepId)?.itemCommands;
      patch(origin.sceneId, origin.stepId, "itemCommands", [
        ...(Array.isArray(prior) ? prior : []),
        compileItemCommand(command, origin.optionId, items),
      ]);
    }
  }
  for (const s of config.sources) {
    const item = items.get(s.item);
    if (!item) continue;
    const stepId = s.step || project.scripts[s.scene]?.statements[0]?.id;
    if (typeof stepId !== "string") continue;
    const field = s.step ? "sharedItemRewards" : "sharedItemEntryRewards";
    const prior = changes.get(s.scene)?.get(stepId)?.[field];
    const statuses = itemSourceFeedbackStatuses.filter((status) => s.feedback?.[status]);
    patch(s.scene, stepId, field, [
      ...(Array.isArray(prior) ? prior : []),
      {
        option: s.option,
        stock: item.stock,
        limit: item.limit,
        amount: s.amount,
        caseState: !!item.caseKey,
        receipt: s.once ? sourceReceipt(s) : "",
        ...(s.rules ? { rules: s.rules } : {}),
        ...(s.archiveNote?.trim() ? { archiveNote: s.archiveNote.trim() } : {}),
        ...(s.rules?.cycleVariableId ? { cycleReceipt: sourceCycleReceipt(s) } : {}),
        ...(statuses.length ? { feedbackSource: { id: s.id, statuses } } : {}),
      },
    ]);
  }
  return new Map(
    [...changes].flatMap(([scene, steps]) => {
      const script = project.scripts[scene];
      return script
        ? [
            [
              scene,
              {
                ...script,
                statements: script.statements.map((s) =>
                  steps.has(String(s.id)) ? { ...s, ...steps.get(String(s.id)) } : s,
                ),
              },
            ] as const,
          ]
        : [];
    }),
  );
}
