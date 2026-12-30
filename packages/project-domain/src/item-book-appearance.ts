import type { JsonObject } from "./types";
import { isItemArchiveTimeFormat, itemArchiveHistoryModes, itemArchiveTimeToken, type ItemArchiveHistoryMode } from "./item-archive-history";

export const itemBookLayoutOptions = {
  desktop: ["left", "right", "stack"],
  mobile: ["stack", "rail"],
  items: ["inherit", "list", "tiles", "strip", "caseFile", "belt"],
  targets: ["pills", "grid", "list"],
  art: ["side", "above", "hidden"],
  density: ["default", "compact"],
  recordViews: ["tabs", "command", "commandC", "commandR"],
  retryMode: ["off", "reject", "stay"],
  recordSubmit: ["bar", "focus", "preview"],
  recordComparison: ["off", "button", "open", "retry"],
  recordActivation: ["select", "info", "document", "inspect"],
  beltSummary: ["full", "name"],
} as const;
type LayoutOptions = { [K in keyof typeof itemBookLayoutOptions]: (typeof itemBookLayoutOptions)[K][number] };
export function isItemBookStrip(layout: LayoutOptions["items"]) {
  return layout === "strip" || layout === "caseFile" || layout === "belt";
}
export const itemBookArchiveModes = ["off", "released", "discovered"] as const;
export type ItemBookArchiveMode = (typeof itemBookArchiveModes)[number];
export type ItemBookView = "held" | "archive" | "profiles";
export const itemBookDefaultWords = {
  title: "",
  chooseTarget: "选择使用对象",
  targetRequired: "先选择对象，再选择道具。",
  emptyInventory: "还没有获得道具。",
  emptyCommand: "当前没有可用于这次操作的道具。",
  emptyTarget: "当前没有可用于这个对象的道具。",
  retry: "重新选物",
  previousPick: "上次选择",
  chooseItem: "选择一件道具，查看详情后确认。",
  selectedItem: "已选择",
  pendingSelection: "尚未选择",
  readOnlyItem: "仅供查阅",
  readOnlySelection: "可以查看这件道具的详情。当前操作无法提交它。",
  consume: "确认后消耗 1 件",
  multiConsume: "交付 {数量} 件 · 持有 {持有} → {剩余}",
  shortage: "需要 {数量} 件，持有 {持有} 件，还差 {缺少} 件。",
  completed: "已经完成，本次不再扣除。",
  keep: "确认后保留这件道具",
  acquired: "已取得",
  verified: "已核实",
  menu: "阅读菜单",
  back: "",
  heldTab: "持有道具",
  archiveTab: "道具档案",
  profilesTab: "人物档案",
  emptyProfiles: "当前没有可出示的人物档案。",
  chooseProfile: "选择一份人物档案，查看资料后确认。",
  keepProfile: "确认后保留这份人物资料",
  emptyArchive: "还没有可查阅的档案。",
  archiveStatus: "已不持有",
  archiveVerified: "曾核实",
  allArchiveCategories: "全部分类",
  emptyArchiveCategory: "这个分类暂时没有档案。",
  historyTitle: "流转记录",
  historyAcquired: "已取得",
  historyVerified: "已核实",
  historyRemoved: "已离手",
  historyKept: "已提交 · 保留原件",
  historyWorn: "已扣减",
  historyRestored: "已恢复",
  durabilityAfter: "确认后",
  itemInfo: "物品说明",
};
export type ItemBookWord = keyof typeof itemBookDefaultWords;
export const itemBookVisibility = ["showQuantity", "showStatus", "showPrompt", "groupSeries", "showDurability", "showMenu", "requireSelection", "showSelection", "showKeepHint", "showAllHeldForSubmit"] as const;
export const itemBookColors = ["surface", "ink", "accent", "recordText"] as const;
export const caseFilePalette = { surface: "#1b5b85", ink: "#f7f6f2", accent: "#fbc51f", recordText: "#25282a" } as const;
export type ItemBookAppearance = Partial<LayoutOptions> &
  Partial<Record<(typeof itemBookVisibility)[number], boolean>> &
  Partial<Record<(typeof itemBookColors)[number], string>> & {
    listWidth?: number;
    recordColumns?: number;
    rightClickBack?: boolean;
    archiveMode?: ItemBookArchiveMode;
    archiveDefaultView?: Exclude<ItemBookView, "profiles">;
    archiveCategoryFilter?: boolean;
    archiveHistory?: ItemArchiveHistoryMode;
    showArchiveTime?: boolean;
    archiveTimeFormat?: string;
    words?: Partial<Record<ItemBookWord, string>>;
  };

const defaultLayout = {
  desktop: "left",
  mobile: "stack",
  items: "inherit",
  targets: "pills",
  art: "side",
  density: "default",
  recordViews: "tabs",
  retryMode: "off",
  recordSubmit: "bar",
  recordComparison: "off",
  recordActivation: "select",
  beltSummary: "full",
  listWidth: 30,
  recordColumns: 0,
  rightClickBack: false,
  showQuantity: true,
  showStatus: true,
  showPrompt: true,
  groupSeries: true,
  showDurability: true,
  showMenu: true,
  requireSelection: false,
  showSelection: false,
  showKeepHint: true,
  showAllHeldForSubmit: false,
  archiveMode: "off",
  archiveDefaultView: "held",
  archiveCategoryFilter: true,
  archiveHistory: "off",
  showArchiveTime: true,
  archiveTimeFormat: itemArchiveTimeToken,
} satisfies LayoutOptions & ItemBookAppearance;

export function resolveItemBookAppearance(project?: ItemBookAppearance, local?: ItemBookAppearance) {
  return {
    ...defaultLayout,
    ...project,
    ...local,
    words: { ...itemBookDefaultWords, ...project?.words, ...local?.words },
  };
}
export type ResolvedItemBookAppearance = ReturnType<typeof resolveItemBookAppearance>;
const object = (value: unknown): value is JsonObject =>
  !!value && typeof value === "object" && !Array.isArray(value);
export function isItemBookAppearance(value: unknown): value is ItemBookAppearance {
  if (!object(value)) return false;
  return Object.entries(value).every(([key, row]) => {
    if (key === "recordColumns") return typeof row === "number" && Number.isInteger(row) && (row === 0 || row >= 2 && row <= 10);
    if (key === "listWidth")
      return typeof row === "number" && Number.isSafeInteger(row) && row >= 22 && row <= 50;
    if (key === "archiveMode") return itemBookArchiveModes.some((mode) => mode === row);
    if (key === "archiveDefaultView") return row === "held" || row === "archive";
    if (key === "archiveCategoryFilter" || key === "rightClickBack") return typeof row === "boolean";
    if (key === "archiveHistory") return itemArchiveHistoryModes.some((mode) => mode === row);
    if (key === "showArchiveTime") return typeof row === "boolean";
    if (key === "archiveTimeFormat") return isItemArchiveTimeFormat(row);
    if (key === "words")
      return (
        object(row) &&
        Object.entries(row).every(
          ([field, text]) =>
            Object.hasOwn(itemBookDefaultWords, field) &&
            typeof text === "string" &&
            !!text.trim() &&
            text.length <= 100,
        )
      );
    if (itemBookVisibility.some((field) => field === key)) return typeof row === "boolean";
    if (itemBookColors.some((field) => field === key))
      return typeof row === "string" && /^#[0-9a-f]{6}$/iu.test(row);
    return (
      Object.hasOwn(itemBookLayoutOptions, key) &&
      itemBookLayoutOptions[key as keyof LayoutOptions].some((option) => option === row)
    );
  });
}
