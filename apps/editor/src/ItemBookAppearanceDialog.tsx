import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  defaultWebPlayerSkin,
  gameplayLayoutImageReferences,
  appendItemArchiveHistory,
  isItemArchiveTimeFormat,
  itemArchiveHistoryModes,
  itemArchiveTimeLimit,
  itemArchiveTimeToken,
  itemArchiveTimeValue,
  itemBookArchiveModes,
  caseFilePalette,
  itemBookColors,
  itemBookLayoutOptions,
  itemBookVisibility,
  readWebPlayerAppearance,
  isItemBookStrip,
  resolveItemBookAppearance,
  webPlayerCoverAssets,
  type CanonicalProject,
  type ItemArchiveTime,
  type ItemBookAppearance,
  type ItemBookWord,
  type ItemCommand,
  type JsonObject,
  type SharedItem,
  type SharedItemCategory,
  type sharedItemClockVariables,
} from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "@world-studio/player-shell";
import type { BlobDigest } from "@world-studio/project-persistence";
import { SharedItemBook } from "@world-studio/player-shell/item-book";
import type { AssetLibraryReader } from "./asset-library-card";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/item-book-authoring.css";

const layoutLabels = {
  desktop: { label: "横屏道具列表", left: "列表在左", right: "列表在右", stack: "列表在上" },
  mobile: { label: "手机道具列表", stack: "竖向列表", rail: "横向滑动" },
  items: { label: "道具呈现", inherit: "随页面工作台", list: "文字列表", tiles: "缩略图卡片", strip: "横向图带 · 上方详情", caseFile: "证物卷宗 · 上方阅览", belt: "随身物品栏 · 双排翻选" },
  targets: { label: "对象列表", pills: "自动换行", grid: "网格按钮", list: "竖向按钮" },
  art: { label: "详情插画", side: "放在文字旁", above: "放在文字上方", hidden: "隐藏插画" },
  density: { label: "内容留白", default: "舒展", compact: "紧凑" },
  recordViews: { label: "资料分类入口", tabs: "顶部页签", command: "底部切换按钮", commandC: "底部按钮 · C 切换", commandR: "底部按钮 · R 切换" },
  retryMode: { label: "回应后重选", off: "关闭", reject: "未通过且留在原处", stay: "所有留在原处的回应" },
  recordSubmit: { label: "卷宗提交方式", bar: "沿用操作栏", focus: "先选物件，再用主按钮确认", preview: "先预览，再选择确认" },
  recordComparison: { label: "卷宗对照", off: "一次查看一件", button: "允许玩家并排对照", open: "有两件以上时默认并排对照", retry: "回应后重选时对照上次选择" },
  recordActivation: { label: "在物品上按 Enter 或双击", select: "选中物品", info: "打开物品说明", document: "阅览附件，无附件时看说明", inspect: "检查实物，无细节时看说明" },
  beltSummary: { label: "物品栏显示内容", full: "名称与完整详情", name: "仅名称，另开说明" },
} as const;
const visibilityLabels = {
  showQuantity: "显示持有数量",
  showStatus: "显示取得或核实状态",
  showPrompt: "显示原句或选项提示",
  showMenu: "显示阅读菜单入口",
  requireSelection: "出示或使用前要求手动选择",
  showSelection: "确认区显示已选道具名称",
  showKeepHint: "出示后保留原件时显示提示",
  showAllHeldForSubmit: "出示或使用时可查阅全部持有项",
  groupSeries: "按系列分组道具",
  showDurability: "显示道具耐久与次数",
};
const windowColorLabels = { surface: "窗口背景", ink: "窗口文字", accent: "按钮强调", recordText: "卷宗正文" };
const caseFileColorLabels = { surface: "卷宗边栏", ink: "卷宗纸面", accent: "选中强调", recordText: "卷宗正文" };
const exampleColors = { surface: "#26363e", ink: "#f3ebd8", accent: "#e7bf83" };
function projectBookColors(project: CanonicalProject) {
  const look = readWebPlayerAppearance(project);
  return (look?.skin ?? defaultWebPlayerSkin(look?.theme, look?.accent)).colors;
}
const words: Record<ItemBookWord, string> = {
  itemInfo: "物品说明按钮文字",
  title: "窗口标题",
  chooseTarget: "对象列表标题",
  targetRequired: "尚未选择对象",
  retry: "重新选物按钮",
  previousPick: "上次选择提示",
  chooseItem: "尚未选择道具",
  pendingSelection: "尚未选择",
  selectedItem: "确认区选中提示",
  readOnlyItem: "仅供查阅的标签",
  readOnlySelection: "所选道具不能提交的提示",
  emptyInventory: "背包为空",
  emptyCommand: "没有可用道具",
  emptyTarget: "对象没有可用道具",
  consume: "确认消耗提示",
  multiConsume: "多件交付提示",
  shortage: "库存不足提示",
  completed: "已完成提示",
  keep: "确认保留提示",
  acquired: "已取得的标签",
  verified: "已核实的标签",
  menu: "阅读菜单按钮文字",
  back: "返回按钮文字",
  heldTab: "持有页签名称",
  archiveTab: "档案页签名称",
  profilesTab: "人物档案页签名称",
  emptyProfiles: "人物档案为空",
  chooseProfile: "尚未选择人物档案",
  keepProfile: "确认保留人物资料提示",
  emptyArchive: "档案为空",
  archiveStatus: "档案默认状态标签",
  archiveVerified: "曾核实的标签",
  allArchiveCategories: "全部分类的名称",
  emptyArchiveCategory: "分类档案为空",
  historyTitle: "记录标题",
  historyAcquired: "取得事件文字",
  historyVerified: "核实事件文字",
  historyRemoved: "离手事件文字",
  historyKept: "保留原件事件文字",
  historyWorn: "耐久减少事件文字",
  historyRestored: "耐久恢复事件文字",
  durabilityAfter: "耐久变化提示",
};
const historyWords = ["historyTitle", "historyAcquired", "historyVerified", "historyRemoved", "historyKept", "historyWorn", "historyRestored"] as const;
const archiveWords = ["heldTab", "archiveTab", "emptyArchive", "archiveStatus", "archiveVerified", "allArchiveCategories", "emptyArchiveCategory"] as const;
const historyLabels = { off: "不显示", changes: "取得、核实与离手", all: "也记录提交后保留原件" };
const archiveLabels = { off: "关闭档案", released: "曾经取得、现在已不持有", discovered: "所有曾经取得的道具" };
const scenarios = {
  browse: "查阅背包",
  targets: "先选对象",
  keep: "确认后保留",
  retry: "回应后重选",
  consume: "确认后消耗",
  multiConsume: "交付两件",
  shortage: "库存不足",
  completed: "已完成",
  empty: "空背包",
  unavailable: "没有可用道具",
  targetEmpty: "对象没有可用道具",
  archive: "离手后的档案",
  archiveEmpty: "档案为空",
};
type Scenario = keyof typeof scenarios;

const sampleItems: readonly SharedItem[] = [
  {
    id: "sample_record",
    stock: "sample_record_stock",
    name: "巡查记录",
    detail: "这份记录记下了上一次交接的时间。",
    image: "",
    limit: 1,
  },
  {
    id: "sample_supply",
    stock: "sample_supply_stock",
    name: "备用补给",
    detail: "可以在路上按照规则使用。",
    image: "",
    limit: 3,
  },
];

function BookPreview({
  project,
  items,
  categories,
  command,
  inherited,
  draft,
  reader,
  archiveAuthoring,
  sampleTime,
}: {
  project: CanonicalProject;
  items: readonly SharedItem[];
  categories: readonly SharedItemCategory[];
  command?: ItemCommand | undefined;
  inherited?: ItemBookAppearance | undefined;
  draft: ItemBookAppearance;
  reader: AssetLibraryReader | null;
  archiveAuthoring: boolean;
  sampleTime: ItemArchiveTime | undefined;
}) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [scenario, setScenario] = useState<Scenario>(command?.mode === "submit" ? "keep" : "browse");
  const [status, setStatus] = useState("");
  const layoutProfiles = useMemo(() => readWebPlayerAppearance(project)?.skin?.gameplayLayouts?.itemBook, [project]);
  const effective = resolveItemBookAppearance(inherited, draft);
  const canArchive = command?.mode !== "submit" && effective.archiveMode !== "off";
  useEffect(() => {
    if (archiveAuthoring && canArchive) setScenario("archive");
    if (!canArchive) setScenario((current) => current === "archive" || current === "archiveEmpty" ? "browse" : current);
  }, [archiveAuthoring, canArchive]);
  const archiveScenario = scenario === "archive" || scenario === "archiveEmpty";
  const settlement = scenario === "multiConsume" || scenario === "shortage" || scenario === "completed";
  const preview = useMemo(() => {
    if (settlement) {
      const example = items.find(item => !item.profile && !item.caseKey && item.limit >= 2) ?? sampleItems[1]!;
      return { list: [example], allowed: [example] };
    }
    const rules = [...(command?.routes ?? []), ...(command?.targets ?? []).flatMap((target) => target.routes)];
    const relevant = items.filter((item) =>
      rules.some(
        (route) =>
          route.itemId === item.id || (route.categoryId && item.categoryIds?.includes(route.categoryId)),
      ),
    );
    const extra = effective.showAllHeldForSubmit && items.find(item => !relevant.includes(item));
    const list = relevant.length && extra ? [...relevant.slice(0, 3), extra]
      : (relevant.length ? relevant : items.length ? items : sampleItems).slice(0, 4);
    const allowed = command?.mode === "submit" ? relevant : list.length > 1 ? list.slice(0, -1) : list;
    return { list, allowed };
  }, [items, command, effective.showAllHeldForSubmit, settlement]);
  const { list } = preview;
  const [media, setMedia] = useState<PlayerMediaAssetSourceV1[]>([]);
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    setMedia([]);
    if (!reader) return;
    const ids = new Set(list.map((item) => item.image).filter(Boolean));
    if (layoutProfiles) for (const id of gameplayLayoutImageReferences({ itemBook: layoutProfiles })) ids.add(id);
    const assets = webPlayerCoverAssets(project).filter((row) => ids.has(String(row.assetId ?? row.id)));
    void Promise.all(
      assets.map(async (row) => {
        const source = row.source as JsonObject;
        if (typeof source.digest !== "string" || typeof source.mimeType !== "string") return;
        try {
          const bytes = await reader.read(source.digest as BlobDigest);
          if (!live || !bytes) return;
          const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: source.mimeType }));
          urls.push(url);
          return {
            assetId: String(row.assetId ?? row.id),
            displayName: String(row.displayName ?? ""),
            mimeType: source.mimeType,
            url,
          };
        } catch {
          return;
        }
      }),
    ).then((resolved) => {
      if (live) setMedia(resolved.flatMap((result) => (result ? [result] : [])));
    });
    return () => {
      live = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [list, project, reader, layoutProfiles]);
  const browse = scenario === "browse" || scenario === "empty" || archiveScenario;
  const routes = list.filter(item => !effective.showAllHeldForSubmit || preview.allowed.includes(item))
    .map((item) => ({ itemId: item.id, targetSceneId: "", consume: settlement || (scenario === "consume" && !item.profile),
      ...(settlement ? { consumeQuantity: 2 } : {}),
      ...(scenario === "completed" ? { outcomes: [{
        conditions: [], effects: [], consume: true, consumeQuantity: 2, destination: "stay" as const,
        feedback: "", targetSceneId: "", onceVariableId: "preview_done",
      }] } : {}),
    }));
  const targets = command?.targets?.length
    ? command.targets.map(({ id, label }) => ({ id, label, routes: [] }))
    : [
        { id: "person", label: "值班员", routes: [] },
        { id: "counter", label: "交接柜台", routes: [] },
      ];
  const demonstration: ItemCommand | undefined = browse
    ? undefined
    : {
        id: "preview_book",
        label: command?.label || "使用道具",
        mode: "submit",
        trigger: "menu",
        origins: [],
        routes,
        ...(scenario === "targets" || scenario === "targetEmpty" ? { targets } : {}),
        ...(command?.targetLabel ? { targetLabel: command.targetLabel } : {}),
        ...(command?.confirmLabel ? { confirmLabel: command.confirmLabel } : {}),
      };
  const previewItems = archiveScenario ? list.map((item, index) => ({ ...item,
    discoveryId: item.discoveryId ?? `sample_discovery_${index}`,
    archiveHistoryId: item.archiveHistoryId ?? `sample_history_${index}`,
    ...(item.caseKey ? { archivedVerificationId: item.archivedVerificationId ?? `sample_verified_${index}` } : {}),
  })) : list;
  const values = Object.fromEntries(
    previewItems.flatMap((item, index) => [[
      item.stock,
      ["empty", "unavailable", "targetEmpty", "archiveEmpty"].includes(scenario) || scenario === "archive" && (effective.archiveMode === "released" || index === 0)
        ? 0
        : item.caseKey
          ? 2
          : scenario === "shortage" ? 1 : Math.min(item.limit, 2),
    ], ...(scenario === "archive" ? [
      ...(item.discoveryId ? [[item.discoveryId, true]] : []),
      ...(item.archivedVerificationId ? [[item.archivedVerificationId, true]] : []),
      ...(item.archiveHistoryId ? [[item.archiveHistoryId, previewHistory(!!item.caseKey, effective.archiveMode === "released" || index === 0, sampleTime)]] : []),
    ] : [])]),
  );
  const appearance = command
    ? browse
      ? { ...inherited, ...draft, words: { ...inherited?.words, ...draft.words } }
      : inherited
    : draft;
  const colors = useMemo(() => projectBookColors(project), [project]);
  const previewTheme = {
    "--player-panel": colors.panel,
    "--player-accent": colors.accent,
    "--skin-border": colors.border,
    color: colors.text,
    background: colors.panel,
  } as CSSProperties;
  if (demonstration && command) demonstration.book = draft;
  return (
    <section className="item-book-preview" aria-label="玩家预览">
      <h3>玩家预览</h3>
      <div className="item-book-preview-tools">
        <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>
          横屏预览
        </button>
        <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>
          手机预览
        </button>
        <select
          aria-label="预览情境"
          value={scenario}
          onChange={(event) => {
            setScenario(event.target.value as Scenario);
            setStatus("");
          }}
        >
          {Object.entries(scenarios).filter(([key]) => canArchive || key !== "archive" && key !== "archiveEmpty").map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="item-book-preview-stage" data-preview-device={device} style={previewTheme}>
        <SharedItemBook
          key={`${scenario}:${effective.archiveDefaultView}:${effective.recordComparison}:${effective.recordSubmit}`}
          appearance={appearance}
          layoutProfiles={layoutProfiles}
          layoutPreviewDevice={device}
          command={demonstration}
          items={previewItems}
          retryItem={scenario==="retry" ? previewItems.find(item=>!item.profile)?.id : undefined}
          categories={categories}
          initialView={archiveScenario ? "archive" : scenario === "empty" ? "held" : undefined}
          values={scenario === "completed" ? { ...values, preview_done: true } : values}
          media={media}
          title={demonstration?.label ?? "持有道具"}
          prompt={demonstration ? "交接前，先看看手里的东西。" : undefined}
          onSubmit={() => setStatus("已预览确认")}
          onMenu={() => setStatus("已预览返回阅读菜单")}
          onClose={() => setStatus("已预览返回原句")}
        />
      </div>
      {status && (
        <small className="item-book-preview-action" role="status">
          {status}
        </small>
      )}
    </section>
  );
}

function previewHistory(verified: boolean, released: boolean, time: ItemArchiveTime | undefined) {
  const stamp = time === undefined ? {} : { time };
  let records = appendItemArchiveHistory("", { kind: "acquired", quantity: 1, note: "示例 · 从值班员手中取得。", ...stamp });
  if (verified) records = appendItemArchiveHistory(records, { kind: "verified", ...stamp });
  records = appendItemArchiveHistory(records, { kind: "kept", note: "示例 · 查验后归还。", ...stamp });
  return released ? appendItemArchiveHistory(records, { kind: "removed", quantity: 1, note: "示例 · 已交给接收人。", ...stamp }) : records;
}

export function ItemBookAppearanceDialog({
  project,
  items,
  categories = [],
  command,
  inherited,
  current,
  archiveClockId,
  clockVariables,
  reader,
  onApply,
  onClose,
}: {
  project: CanonicalProject;
  items: readonly SharedItem[];
  categories?: readonly SharedItemCategory[];
  command?: ItemCommand | undefined;
  inherited?: ItemBookAppearance | undefined;
  current?: ItemBookAppearance | undefined;
  archiveClockId?: string | undefined;
  clockVariables: ReturnType<typeof sharedItemClockVariables>;
  reader: AssetLibraryReader | null;
  onApply: (value: ItemBookAppearance | undefined, archiveClockId: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ItemBookAppearance>(() => current ?? {});
  const [clockId, setClockId] = useState(archiveClockId ?? "");
  const [previewClock, setPreviewClock] = useState<string>();
  const [tab, setTab] = useState<"layout" | "copy" | "archive" | "history">("layout");
  const desktopLayout = readWebPlayerAppearance(project)?.skin?.gameplayLayouts?.itemBook?.desktop;
  const base = resolveItemBookAppearance(inherited);
  const effective = resolveItemBookAppearance(inherited, draft);
  const clock = clockVariables.find((variable) => variable.id === clockId);
  const timeExample = previewClock ?? (clock?.type === "number" ? "3" : "第三夜 · 夜班");
  const typedExample = clock?.type === "number" && timeExample.trim() ? Number(timeExample) : timeExample;
  const sampleTime = clock && itemArchiveTimeValue(typedExample);
  const { archiveTimeFormat: timeFormatDraft = "", ...otherSettings } = draft;
  const timeFormat = timeFormatDraft.trim();
  const timeFormatValid = !timeFormat || isItemArchiveTimeFormat(timeFormat);
  const previewDraft = { ...otherSettings, ...(timeFormat && timeFormatValid ? { archiveTimeFormat: timeFormat } : {}) };
  const colors = useMemo(() => projectBookColors(project), [project]);
  const caseFile = effective.items === "caseFile";
  const colorLabels = caseFile ? caseFileColorLabels : windowColorLabels;
  const fallbackColors = caseFile
    ? { surface: "#174574", ink: "#f0f3f2", accent: "#ffd252", recordText: effective.surface ?? "#174574" }
    : { surface: colors.panel, ink: colors.text, accent: colors.accent, recordText: colors.text };
  const patch = (value: ItemBookAppearance) => setDraft((previous) => ({ ...previous, ...value }));
  function setWord(key: ItemBookWord, value: string) {
    patch({ words: { ...draft.words, [key]: value } });
  }
  function apply() {
    if (!timeFormatValid) return;
    const copy = Object.fromEntries(
      Object.entries(draft.words ?? {}).flatMap(([key, value]) => {
        const cleaned = value.trim();
        return cleaned ? [[key, cleaned]] : [];
      }),
    );
    const { words: _words, ...fields } = previewDraft;
    const next = { ...fields, ...(Object.keys(copy).length ? { words: copy } : {}) };
    onApply(Object.keys(next).length ? next : undefined, clockId);
  }
  return (
    <WorkspaceDialog
      title="选物窗口"
      location={command ? "当前命令 · " + command.label : "作品默认 · " + project.manifest.title}
      className="item-book-authoring-dialog"
      onClose={onClose}
      footer={
        <footer className="item-book-authoring-footer">
          <button type="button" onClick={onClose}>
            取消
          </button>
          <button type="button" className="studio-primary" onClick={apply} disabled={!timeFormatValid}>
            采用到草稿
          </button>
        </footer>
      }
    >
      <div className="item-book-authoring-grid">
        <section aria-label="选物窗口设置" className="item-book-authoring-fields">
          <div className="item-book-preview-tools">
            <button type="button" aria-pressed={tab === "layout"} onClick={() => setTab("layout")}>
              布局与样式
            </button>
            <button type="button" aria-pressed={tab === "copy"} onClick={() => setTab("copy")}>
              提示文案
            </button>
            {command?.mode !== "submit" && <button type="button" aria-pressed={tab === "archive"} onClick={() => setTab("archive")}>
              道具档案
            </button>}
            {command?.mode !== "submit" && <button type="button" aria-pressed={tab === "history"} onClick={() => setTab("history")}>
              流转记录
            </button>}
          </div>
          {tab === "layout" ? (
            <>
              <h3>快速样式</h3>
              <div className="item-book-preview-tools">
                <button type="button" onClick={() => setDraft(({ words, rightClickBack, archiveMode, archiveDefaultView, archiveCategoryFilter, archiveHistory, showArchiveTime, archiveTimeFormat }) => ({
                  ...(rightClickBack !== undefined ? { rightClickBack } : {}),
                  ...(words ? { words } : {}), ...(archiveMode ? { archiveMode } : {}), ...(archiveDefaultView ? { archiveDefaultView } : {}),
                  ...(archiveCategoryFilter !== undefined ? { archiveCategoryFilter } : {}),
                  ...(archiveHistory ? { archiveHistory } : {}),
                  ...(showArchiveTime !== undefined ? { showArchiveTime } : {}),
                  ...(archiveTimeFormat !== undefined ? { archiveTimeFormat } : {}),
                }))}>
                  {command ? "沿用作品布局" : "恢复默认布局"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      desktop: "right",
                      ...(isItemBookStrip(effective.items) ? { items: "tiles" } : {}),
                      mobile: "rail",
                      targets: "grid",
                      art: "above",
                      density: "default",
                      listWidth: 32,
                      ...exampleColors,
                    })
                  }
                >
                  证物档案
                </button>
                <button type="button" onClick={() => patch({
                  items: "strip", art: "side", showPrompt: false, groupSeries: false,
                  showSelection: false, surface: "#174574", ink: "#f0f3f2", accent: "#ffd252",
                })}>横向证物册</button>
                <button type="button" onClick={() => patch({
                  items: "caseFile", art: "side", groupSeries: false, showPrompt: false, recordViews: "commandC", recordActivation: "document",
                  recordColumns: 8, ...caseFilePalette,
                })}>庭审卷宗</button>
                <button type="button" onClick={() => patch({ items: "belt", beltSummary: "name",
                  recordViews: "commandC", recordActivation: "info", groupSeries: false, showPrompt: false,
                  art: "side", recordColumns: 9, surface: "#252624", ink: "#f1eee3", accent: "#e8bf62",
                })}>随身物品栏</button>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      desktop: "stack",
                      ...(isItemBookStrip(effective.items) ? { items: "list" } : {}),
                      mobile: "rail",
                      targets: "pills",
                      art: "side",
                      density: "compact",
                    })
                  }
                >
                  轻量背包
                </button>
              </div>
              <h3>区域布局</h3>
              {desktopLayout && <p className="item-book-authoring-help">横屏区域位置和宽度在「页面工作台 → 道具册布局」调整。这里仍可调整列表样式、详情和显示内容。</p>}
              <div className="item-book-authoring-pair">
                {(Object.keys(itemBookLayoutOptions) as (keyof typeof itemBookLayoutOptions)[]).map((key) => {
                  if ((key === "recordComparison" || key === "recordSubmit") && effective.items !== "caseFile") return null;
                  if (key === "beltSummary" && effective.items !== "belt") return null;
                  if ((key === "recordViews" || key === "recordActivation") && effective.items !== "belt" && effective.items !== "caseFile") return null;
                  const names: Readonly<Record<string, string>> = layoutLabels[key];
                  return (
                    <label key={key}>
                      {names.label}
                      <select
                        aria-label={names.label}
                        disabled={key === "desktop" && !!desktopLayout || (key === "desktop" || key === "mobile") && isItemBookStrip(effective.items)}
                        value={draft[key] ?? ""}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (value) patch({ [key]: value });
                          else
                            setDraft((previous) => {
                              const { [key]: _removed, ...rest } = previous;
                              return rest;
                            });
                        }}
                      >
                        <option value="">默认 · {names[base[key]]}</option>
                        {itemBookLayoutOptions[key].map((option) => (
                          <option key={option} value={option}>
                            {names[option]}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
                {effective.retryMode !== "off" && <p className="item-book-authoring-help">
                  用于选项中的道具提交。回应需等待确认，且留在原选项并仍有可用物品。{effective.retryMode==="reject" && "仅在回应类型为「驳回」时显示。"}
                  重新选择不会退还已消耗的物品或机会。
                </p>}
                {effective.items === "caseFile" && effective.recordSubmit === "preview" &&
                  <p className="item-book-authoring-help">出示前先显示第一件的详情，悬停或用方向键可预览其他物件。点击或按 Enter 选中后才能确认。选中后，鼠标经过其他物件不会更换提交对象。</p>}
                {effective.items === "caseFile" && effective.recordSubmit === "focus" &&
                  <p className="item-book-authoring-help">{desktopLayout ? "使用自定区域时沿用区域布局。" : "提交时不代选第一件。点选后才可确认，X 只提交当前选择。勾选「显示原句或选项提示」可在顶部对照原文。"}</p>}
                {effective.items === "caseFile" && effective.recordComparison !== "off" &&
                  <p className="item-book-authoring-help">{desktopLayout ? "使用工作台自定区域时不显示并排对照。" : effective.recordComparison==="retry"
                    ? "启用「回应后重选」后，左边保留上次选择，右边预览同类的另一件。玩家点选后才能确认。可切换预览情境查看。"
                    : "同一分类有多件物品时，左侧用作参考，右侧是当前选择。交换不会提交或消耗物品。"}</p>}
                {isItemBookStrip(effective.items) && <label>每行物品格上限
                  <select aria-label="每行物品格上限" value={draft.recordColumns ?? ""} onChange={event => {
                    if (event.target.value) patch({recordColumns:Number(event.target.value)});
                    else setDraft(({recordColumns: _columns, ...rest}) => rest);
                  }}>
                    <option value="">默认 · {base.recordColumns || "随宽度"}</option><option value="0">随宽度</option>
                    {[2,3,4,5,6,7,8,9,10].map(count => <option key={count} value={count}>{count} 格</option>)}
                  </select></label>}
                <label>
                  横屏列表宽度
                  <select
                    aria-label="横屏列表宽度"
                    disabled={!!desktopLayout || effective.desktop === "stack" || isItemBookStrip(effective.items)}
                    value={draft.listWidth ?? ""}
                    onChange={(event) => {
                      if (event.target.value) patch({ listWidth: Number(event.target.value) });
                      else setDraft(({ listWidth: _width, ...rest }) => rest);
                    }}
                  >
                    <option value="">默认 · {base.listWidth}%</option>
                    {[
                      ...new Set([
                        22,
                        26,
                        30,
                        32,
                        36,
                        40,
                        45,
                        50,
                        ...(draft.listWidth ? [draft.listWidth] : []),
                      ]),
                    ]
                      .sort((a, b) => a - b)
                      .map((value) => (
                        <option key={value} value={value}>
                          {value}%
                        </option>
                      ))}
                  </select>
                </label>
              </div>
              <h3>显示信息</h3>
              <div className="item-book-checks">
                {itemBookVisibility.map((key) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      disabled={key === "groupSeries" && isItemBookStrip(effective.items)}
                      checked={effective[key] && !(key === "groupSeries" && isItemBookStrip(effective.items))}
                      onChange={(event) => patch({ [key]: event.target.checked })}
                    />
                    {visibilityLabels[key]}
                  </label>
                ))}
              </div>
              <label>道具册内的鼠标右键
                <select aria-label="道具册内的鼠标右键" value={draft.rightClickBack === undefined ? "" : String(draft.rightClickBack)}
                  onChange={event => {
                    if (event.target.value) patch({ rightClickBack: event.target.value === "true" });
                    else setDraft(({ rightClickBack: _previous, ...rest }) => rest);
                  }}>
                  <option value="">{command ? "跟随作品" : "默认"} · {base.rightClickBack ? "返回上一级" : "浏览器菜单"}</option>
                  <option value="true">返回上一级</option>
                  <option value="false">浏览器菜单</option>
                </select>
              </label>
              <h3>配色</h3>
              <div className="item-book-colors">
                {itemBookColors.filter(key => caseFile || key !== "recordText").map((key) => (
                  <label key={key}>
                    {colorLabels[key]}
                    <input
                      type="color"
                      aria-label={colorLabels[key]}
                      value={effective[key] ?? fallbackColors[key]}
                      onChange={(event) => patch({ [key]: event.target.value })}
                    />
                    <button
                      type="button"
                      disabled={draft[key] === undefined}
                      aria-label={"恢复默认" + colorLabels[key]}
                      onClick={() =>
                        setDraft((previous) => {
                          const { [key]: _removed, ...rest } = previous;
                          return rest;
                        })
                      }
                    >
                      默认
                    </button>
                  </label>
                ))}
              </div>
            </>
          ) : tab === "copy" ? (
            <>
              <p className="item-book-authoring-help">
                {command ? "留空使用作品默认文案。" : "留空使用系统默认文案。"}
                确认按钮本身的文字在道具命令中设置。
                交付提示可插入{"{数量}、{持有}、{剩余}、{缺少}"}，切换预览情境检查实际数值。
              </p>
              <div className="item-book-authoring-pair">
                {(Object.keys(words) as ItemBookWord[]).filter((key) => ![...archiveWords, ...historyWords].some((archiveKey) => archiveKey === key)).map((key) => (
                  <label key={key}>
                    {words[key]}
                    <input
                      aria-label={words[key]}
                      maxLength={100}
                      value={draft.words?.[key] ?? ""}
                      placeholder={
                        base.words[key] ||
                        (key === "title" ? command?.label || "持有道具" : command ? "返回原处" : "返回原句")
                      }
                      onChange={(event) => setWord(key, event.target.value)}
                    />
                  </label>
                ))}
              </div>
              <button type="button" onClick={() => setDraft(({ words: previous, ...rest }) => ({ ...rest,
                ...(previous ? { words: Object.fromEntries(Object.entries(previous).filter(([key]) => [...archiveWords, ...historyWords].some((archiveKey) => archiveKey === key))) } : {}),
              }))}>
                恢复默认文案
              </button>
            </>
          ) : tab === "archive" ? <div className="item-book-archive-settings">
            <h3>档案收录范围</h3>
            <label>显示哪些道具<select aria-label="档案收录范围" value={draft.archiveMode ?? ""} onChange={(event) => {
              const value = event.target.value;
              if (value) patch({ archiveMode: value as NonNullable<ItemBookAppearance["archiveMode"]> });
              else setDraft(({ archiveMode: _mode, ...rest }) => rest);
            }}>
              <option value="">默认 · {archiveLabels[base.archiveMode]}</option>
              {itemBookArchiveModes.map((mode) => <option key={mode} value={mode}>{archiveLabels[mode]}</option>)}
            </select></label>
            {effective.archiveMode !== "off" && <>
              <label>打开时显示<select aria-label="打开时显示" value={draft.archiveDefaultView ?? ""} onChange={(event) => {
                const value = event.target.value;
                if (value === "archive" || value === "held") patch({ archiveDefaultView: value });
                else setDraft(({ archiveDefaultView: _view, ...rest }) => rest);
              }}>
                <option value="">默认 · {base.archiveDefaultView === "archive" ? "档案页签" : "持有页签"}</option>
                <option value="held">持有页签</option><option value="archive">档案页签</option>
              </select></label>
              <label>档案分类筛选<select aria-label="档案分类筛选" value={draft.archiveCategoryFilter === undefined ? "" : String(draft.archiveCategoryFilter)} onChange={(event) => {
                const value = event.target.value;
                if (value) patch({ archiveCategoryFilter: value === "true" });
                else setDraft(({ archiveCategoryFilter: _filter, ...rest }) => rest);
              }}>
                <option value="">默认 · {base.archiveCategoryFilter ? "显示" : "隐藏"}</option>
                <option value="true">显示分类筛选</option><option value="false">隐藏分类筛选</option>
              </select></label>
              <small className="item-book-authoring-help">在「共享道具」打开单件道具的「道具档案说明」，可设置离手说明或隐藏条目。</small>
              <div className="item-book-authoring-pair">
                {archiveWords.map((key) => <label key={key}>{words[key]}
                  <input maxLength={100} aria-label={words[key]} placeholder={base.words[key]} value={draft.words?.[key] ?? ""}
                    onChange={(event) => setWord(key, event.target.value)} /></label>)}
              </div>
            </>}
          </div> : <div className="item-book-archive-settings">
            <h3>流转记录</h3>
            {effective.archiveMode === "off" ? <p className="item-book-authoring-help">请先在「道具档案」选择收录范围。</p> : <>
              <label>玩家可以回看<select aria-label="流转记录范围" value={draft.archiveHistory ?? ""} onChange={(event) => {
                const range = itemArchiveHistoryModes.find((mode) => mode === event.target.value);
                if (range) patch({ archiveHistory: range });
                else setDraft(({ archiveHistory: _range, ...rest }) => rest);
              }}>
                <option value="">默认 · {historyLabels[base.archiveHistory]}</option>
                {itemArchiveHistoryModes.map((mode) => <option key={mode} value={mode}>{historyLabels[mode]}</option>)}
              </select></label>
              {effective.archiveHistory !== "off" && <>
                <small className="item-book-authoring-help">每件道具可单独关闭记录。取得来源和道具命令可以填写公开的档案说明。</small>
                <div className="item-book-authoring-pair">
                  {historyWords.map((key) => <label key={key}>{words[key]}
                    <input maxLength={100} aria-label={words[key]} placeholder={base.words[key]} value={draft.words?.[key] ?? ""}
                      onChange={(event) => setWord(key, event.target.value)} /></label>)}
                </div>
              </>}
            </>}
            <h3>记录时间</h3>
            {command ? <small className="item-book-authoring-help">剧情时钟取自作品设置{clock ? ` · ${clock.name}` : " · 尚未选择"}。</small> :
              <label>剧情时钟变量<select aria-label="剧情时钟变量" value={clockId} onChange={(event) => {
                setClockId(event.target.value);
                setPreviewClock(undefined);
              }}>
                <option value="">不记录时间</option>
                {clockId && !clock && <option value={clockId}>原变量已不可用</option>}
                {clockVariables.map((variable) => <option key={variable.id} value={variable.id}>
                  {variable.name} · {variable.scope === "scene" ? "场景" : variable.scope === "chapter" ? "章节" : "本局"} · {variable.type === "number" ? "数字" : "文字"}
                </option>)}
              </select></label>}
            <small className="item-book-authoring-help">记录事件发生前的值。在写作里用「设置变量」更新时间。只选择可向玩家公开的变量。</small>
            {!command && !clockVariables.length && <small className="item-book-authoring-help">可以在「章节与角色 → 变量」新增数字或文字变量。</small>}
              <label>时间是否显示<select aria-label="时间是否显示" value={draft.showArchiveTime === undefined ? "" : String(draft.showArchiveTime)} onChange={(event) => {
                if (event.target.value) patch({ showArchiveTime: event.target.value === "true" });
                else setDraft(({ showArchiveTime: _time, ...rest }) => rest);
              }}>
                <option value="">{command ? "跟随作品" : "默认"} · {base.showArchiveTime ? "显示" : "隐藏"}</option>
                <option value="true">显示记录时间</option><option value="false">隐藏记录时间</option>
              </select></label>
              <div className="item-book-authoring-pair">
                <label>时间显示格式<input aria-label="时间显示格式" aria-invalid={!timeFormatValid || undefined}
                  maxLength={itemArchiveTimeLimit} value={timeFormatDraft} placeholder={base.archiveTimeFormat}
                  onChange={(event) => patch({ archiveTimeFormat: event.target.value })} /></label>
                {clock && <label>预览时间值<input aria-label="预览时间值" type={clock.type === "number" ? "number" : "text"}
                  maxLength={itemArchiveTimeLimit} value={timeExample} onChange={(event) => setPreviewClock(event.target.value)} /></label>}
              </div>
              {!timeFormatValid && <small role="alert">格式要保留 {itemArchiveTimeToken}，例如「第{itemArchiveTimeToken}班」。</small>}
          </div>}
        </section>
        <BookPreview
          project={project}
          items={items}
          categories={categories}
          command={command}
          inherited={inherited}
          draft={previewDraft}
          reader={reader}
          archiveAuthoring={tab === "archive" || tab === "history"}
          sampleTime={timeFormatValid ? sampleTime : undefined}
        />
      </div>
    </WorkspaceDialog>
  );
}
