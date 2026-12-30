import { useMemo, useRef, useState } from "react";
import {
  createVariableEntity,
  defaultItemDurability,
  isItemDurability,
  itemDurabilityMax,
  itemDurabilityVariableId,
  itemArchiveNoteLimit,
  readWebPlayerAppearance,
  readSharedInventory,
  sharedItemCandidates,
  sharedItemCaseOrigin,
  sharedInventoryHistoryMode,
  sharedItemClockVariables,
  setSharedItemSeries,
  sha256,
  sourceReceipt,
  sourceCycleReceipt,
  type CanonicalProject,
  type ItemSource,
  type ItemDurability,
  type ItemSourceFeedback,
  type ItemSourceRules,
  type SharedInventory,
  type SharedItem,
  type SharedItemArchive,
  type SharedItemCategory,
  type JsonObject,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { ItemBookAppearanceDialog } from "./ItemBookAppearanceDialog";
import { ItemDocumentDialog } from "./ItemDocumentDialog";
import { ItemSourceRulesDialog } from "./ItemSourceRulesDialog";
import { ItemSourceFeedbackDialog } from "./ItemFeedbackDialogs";
import type { AssetLibraryReader } from "./asset-library-card";
import { SharedItemInspectionDialog } from "./SharedItemInspectionDialog";
import "./styles/item-targets.css";
import "./styles/shared-inventory.css";

const fresh = (prefix: string) => prefix + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
const sceneEntrySource = "@entry";
const object = (v: unknown): v is JsonObject => !!v && typeof v === "object" && !Array.isArray(v);
export function sharedInventoryCommands(project: CanonicalProject, config: SharedInventory) {
  const hasArchive = (mode: string | undefined) => mode === "released" || mode === "discovered";
  const archivesEnabled = hasArchive(config.book?.archiveMode) || config.commands?.some((command) =>
    command.mode === "browse" && hasArchive(command.book?.archiveMode));
  const recordHistory = sharedInventoryHistoryMode(config) !== "off";
  const prepared = archivesEnabled ? { ...config, items: config.items.map((item) => {
    if (item.profile) return item;
    const suffix = sha256(item.stock).slice(0, 24);
    return { ...item, discoveryId: item.discoveryId ?? `seen_archive_${suffix}`,
      ...(recordHistory && !item.archive?.hidden && item.archive?.history !== false ?
        { archiveHistoryId: item.archiveHistoryId ?? `item_journal_${suffix}` } : {}),
      ...(item.caseKey ? { archivedVerificationId: item.archivedVerificationId ?? `verified_archive_${suffix}` } : {}) };
  }) } : config;
  const vars = new Set(project.variables.variables.map((v) => v.id));
  const commands: Record<string, unknown>[] = [];
  function add(id: string, name: string, type: "number" | "boolean" | "string", value: number | boolean | string) {
    if (vars.has(id)) return;
    vars.add(id);
    commands.push({
      kind: "variable.create",
      variable: createVariableEntity(id, name, type, value, "story"),
    });
  }
  for (const item of prepared.items) {
    if (item.profile && item.stock.startsWith("stock_profile_")) {
      const value = item.profile.startsVisible ? 1 : 0;
      const existing = project.variables.variables.find(row => row.id === item.stock);
      if (!existing) add(item.stock, item.name + " · 档案解锁", "number", value);
      else if (existing.defaultValue !== value) commands.push({
        kind: "variable.update", variableId: item.stock, patch: { defaultValue: value },
      });
    } else if (!item.caseKey && item.stock.startsWith("stock_item_")) {
      add(item.stock, item.name + " · 持有数量", "number", 0);
    }
    if (item.discoveryId) add(item.discoveryId, item.name + " · 曾经取得", "boolean", false);
    if (item.archivedVerificationId) add(item.archivedVerificationId, item.name + " · 曾经核实", "boolean", false);
    if (item.archiveHistoryId) add(item.archiveHistoryId, item.name + " · 流转记录", "string", "");
    if (item.durability) add(itemDurabilityVariableId(item.stock), item.name + " · " + item.durability.label, "number", -1);
  }
  for (const source of config.sources) {
    const name = config.items.find((item) => item.id === source.item)?.name ?? source.item;
    if (source.once) add(sourceReceipt(source), "已领取 · " + name, "boolean", false);
    if (source.rules?.cycleVariableId) add(sourceCycleReceipt(source), "最近领取周期 · " + name, "string", "");
  }
  return [...commands, { kind: "project.shared-inventory", config: prepared }];
}
function options(step: JsonObject | undefined) {
  return Array.isArray(step?.options) ? step.options.filter(object) : [];
}
function label(step: JsonObject) {
  return String(step.text ?? step.prompt ?? step.id)
    .replace(/\s+/gu, " ")
    .slice(0, 70);
}
function sourceLabel(project: CanonicalProject, source: ItemSource) {
  if (!source.step)
    return (project.scenes.find((scene) => scene.id === source.scene)?.title ?? "场景") + " · 进入场景时";
  const step = project.scripts[source.scene]?.statements.find((s) => s.id === source.step);
  const option = options(step).find((o) => o.id === source.option);
  return (
    [project.scenes.find((s) => s.id === source.scene)?.title, step && label(step), option?.label]
      .filter(Boolean)
      .join(" · ") || "来源已移除"
  );
}

function ItemArchiveEntryDialog({ item, onApply, onClose }: {
  item: SharedItem;
  onApply: (entry: SharedItemArchive | undefined) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<SharedItemArchive>(item.archive ?? {});
  return <WorkspaceDialog title="道具档案说明" location={item.name} className="item-archive-entry-dialog" onClose={onClose}
    footer={<footer className="item-book-authoring-footer">
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" onClick={() => {
        const next: SharedItemArchive = {};
        if (draft.hidden) next.hidden = true;
        if (draft.history === false) next.history = false;
        if (draft.status?.trim()) next.status = draft.status.trim();
        if (draft.detail?.trim()) next.detail = draft.detail.trim();
        onApply(Object.keys(next).length ? next : undefined);
      }}>采用到道具草稿</button>
    </footer>}>
    <div className="item-archive-entry-fields">
      <label><input type="checkbox" checked={!draft.hidden} onChange={(event) => setDraft({ ...draft, hidden: !event.target.checked })} /> 收录到档案</label>
      <label className="item-archive-checkbox"><input type="checkbox" checked={draft.history !== false} disabled={draft.hidden}
        onChange={(event) => setDraft({ ...draft, history: event.target.checked })} /> 保留流转记录</label>
      <label>不再持有时的标签<input maxLength={80} value={draft.status ?? ""} placeholder="使用档案的默认标签"
        onChange={(event) => setDraft({ ...draft, status: event.target.value })} /></label>
      <label>不再持有时的说明<textarea rows={4} maxLength={2000} value={draft.detail ?? ""} placeholder="沿用原有详情"
        onChange={(event) => setDraft({ ...draft, detail: event.target.value })} /></label>
      <small>留空时沿用原有说明。曾核实的证物会使用核实后的说明。</small>
    </div>
  </WorkspaceDialog>;
}

const addSeriesOption = "$new";
function ItemDurabilityDialog({ item, onApply, onClose }: { item: SharedItem;
  onApply: (rule: ItemDurability | undefined) => void; onClose: () => void }) {
  const [enabled, setEnabled] = useState(!!item.durability);
  const [draft, setDraft] = useState(item.durability ?? defaultItemDurability);
  const valid = !enabled || item.limit === 1 && isItemDurability(draft);
  return <WorkspaceDialog title="耐久与次数" location={item.name} className="shared-item-series-dialog" onClose={onClose}
    footer={<footer className="item-book-authoring-footer">
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!valid}
        onClick={() => onApply(enabled ? { ...draft, label: draft.label.trim(), empty: draft.empty.trim() } : undefined)}>采用到道具草稿</button>
    </footer>}>
    <div className="item-archive-entry-fields">
      <label className="item-archive-checkbox"><input type="checkbox" checked={enabled} disabled={item.limit !== 1}
        onChange={(event) => setEnabled(event.target.checked)} /> 启用独立耐久</label>
      {item.limit !== 1 && <small>持有上限设为一后可启用。多件同款可通过系列分别建档。</small>}
      {enabled && <>
        <label>显示名称<input aria-label="耐久显示名称" maxLength={24} value={draft.label}
          onChange={(event) => setDraft({ ...draft, label: event.target.value })} /></label>
        <div className="shared-inventory-fields">
          <label>上限<input aria-label="耐久上限" type="number" min={1} max={itemDurabilityMax} value={draft.maximum}
            onChange={(event) => setDraft({ ...draft, maximum: Number(event.target.value) })} /></label>
          <label>初始值<input aria-label="初始耐久" type="number" min={0} max={draft.maximum} value={draft.initial}
            onChange={(event) => setDraft({ ...draft, initial: Number(event.target.value) })} /></label>
        </div>
        <label>耗尽提示<input aria-label="耗尽提示" maxLength={80} value={draft.empty}
          onChange={(event) => setDraft({ ...draft, empty: event.target.value })} /></label>
        <label className="item-archive-checkbox"><input type="checkbox" checked={draft.resetOnAcquire}
          onChange={(event) => setDraft({ ...draft, resetOnAcquire: event.target.checked })} /> 重新取得时恢复初始值</label>
        {!valid && <small role="alert">请填写显示名称，并将初始值设在 0 到上限之间。</small>}
        <small>在「道具命令 → 使用结果」用当前值判断，再设置扣减或恢复。</small>
      </>}
    </div>
  </WorkspaceDialog>;
}

function ItemSeriesDialog({ item, items, categories, onApply, onClose }: {
  item: SharedItem;
  items: readonly SharedItem[];
  categories: readonly SharedItemCategory[];
  onApply: (series: SharedItemCategory | undefined, copyName?: string) => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState(item.seriesId ?? "");
  const [newSeries, setNewSeries] = useState("");
  const [copy, setCopy] = useState("");
  const category = categories.find((row) => row.id === choice);
  const name = newSeries.trim();
  const validSeries = choice === "" || !!category || choice === addSeriesOption && !!name && !categories.some((row) => row.name.trim() === name);
  const members = category ? items.filter((row) => row.seriesId === category.id && row.id !== item.id) : [];
  const copyName = copy.trim();
  const duplicateName = [item, ...members].some((row) => row.name.trim() === copyName);

  function apply(createCopy = false) {
    if (!validSeries || createCopy && (!choice || !copyName || duplicateName)) return;
    onApply(choice === addSeriesOption ? { id: fresh("category_"), name } : category, createCopy ? copyName : undefined);
  }

  return <WorkspaceDialog title="同系列道具" location={item.name} className="shared-item-series-dialog" onClose={onClose}
    footer={<footer className="item-book-authoring-footer">
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" disabled={!validSeries} onClick={() => apply()}>采用系列</button>
      <button type="button" className="studio-primary" disabled={!validSeries || !choice || !copyName || duplicateName}
        onClick={() => apply(true)}>新建并归入</button>
    </footer>}>
    <div className="item-archive-entry-fields">
      <label>显示系列<select aria-label="显示系列" value={choice} onChange={(event) => setChoice(event.target.value)}>
        <option value="">独立显示</option>
        {categories.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        <option value={addSeriesOption}>新建系列分类…</option>
      </select></label>
      {choice === addSeriesOption && <label>新系列名称<input aria-label="新系列名称" maxLength={48} value={newSeries}
        onChange={(event) => setNewSeries(event.target.value)} /></label>}
      {members.length > 0 && <small>系列已有 {members.length} 件。{members.slice(0, 3).map((row) => row.name).join("、")}{members.length > 3 ? "等" : ""}</small>}
      <small>系列会同时成为道具分类，可在道具命令里接受整个系列。独立显示也会保留原分类。</small>
      <label>新建同系列道具<input aria-label="新建同系列道具" maxLength={100} value={copy} disabled={!choice}
        placeholder="例如蓝印票 · 02" onChange={(event) => setCopy(event.target.value)} /></label>
      {copyName && duplicateName && <small role="alert">请给新道具一个能区分的名称。</small>}
      <small>新道具沿用插画、基础说明和分类。拥有自己的库存和档案，可独立设置来源与规则。</small>
    </div>
  </WorkspaceDialog>;
}
export function SharedInventoryDialog({
  project,
  sceneId,
  stepId,
  initialOption,
  reader = null,
  error,
  onApply,
  onClose,
}: {
  project: CanonicalProject;
  sceneId: string;
  stepId?: string | undefined;
  initialOption?: string | undefined;
  reader?: AssetLibraryReader | null;
  error: string | null;
  onApply: (config: SharedInventory) => void;
  onClose: () => void;
}) {
  const [config, setConfig] = useState(() => readSharedInventory(project));
  const [bookOpen, setBookOpen] = useState(false);
  const [archiveEntryOpen, setArchiveEntryOpen] = useState(false);
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const [documentOpen, setDocumentOpen] = useState(false);
  const inspectionTrigger = useRef<HTMLButtonElement>(null);
  function closeInspection() {
    setInspectionOpen(false);
    requestAnimationFrame(() => inspectionTrigger.current?.focus({ preventScroll: true }));
  }
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [durabilityOpen, setDurabilityOpen] = useState(false);
  const durabilityTrigger = useRef<HTMLButtonElement>(null);
  function closeDurability() {
    setDurabilityOpen(false);
    requestAnimationFrame(() => durabilityTrigger.current?.focus({ preventScroll: true }));
  }
  const seriesTrigger = useRef<HTMLButtonElement>(null);
  function closeSeries() {
    setSeriesOpen(false);
    requestAnimationFrame(() => seriesTrigger.current?.focus({ preventScroll: true }));
  }
  const archiveEntryTrigger = useRef<HTMLButtonElement>(null);
  function closeArchiveEntry() {
    setArchiveEntryOpen(false);
    requestAnimationFrame(() => archiveEntryTrigger.current?.focus({ preventScroll: true }));
  }
  const bookTrigger = useRef<HTMLButtonElement>(null);
  function closeBook() {
    setBookOpen(false);
    requestAnimationFrame(() => bookTrigger.current?.focus({ preventScroll: true }));
  }
  const candidates = useMemo(() => sharedItemCandidates(project), [project]);
  const skin = useMemo(() => readWebPlayerAppearance(project)?.skin, [project]);
  const readingButtons = skin?.layout?.reading?.components.filter((c) => c.kind === "button") ?? [];
  const [categoryName, setCategoryName] = useState("");
  const categories = config.categories ?? [];
  const usedCategories = new Set(
    (config.commands ?? []).flatMap((command) =>
      [...command.routes, ...(command.targets ?? []).flatMap((target) => target.routes)].map(
        (route) => route.categoryId,
      ),
    ),
  );
  const [selected, select] = useState(config.items[0]?.id ?? "");
  const [editingSource, setEditingSource] = useState("");
  const [removeItem, setRemoveItem] = useState("");
  const [candidate, setCandidate] = useState("");
  const [scene, setScene] = useState(sceneId);
  const [sourceStep, setSourceStep] = useState(stepId ?? "");
  const [optionId, setOptionId] = useState(initialOption ?? "");
  const [amount, setAmount] = useState(1),
    [once, setOnce] = useState(true);
  const [rules, setRules] = useState<ItemSourceRules | undefined>({ capacity: "partial" });
  const [feedback, setFeedback] = useState<ItemSourceFeedback>();
  const [sourceArchiveNote, setSourceArchiveNote] = useState("");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const feedbackTrigger = useRef<HTMLButtonElement>(null);
  const [ruleOpen, setRuleOpen] = useState(false);
  const ruleTrigger = useRef<HTMLButtonElement>(null);
  function closeRules() {
    setRuleOpen(false);
    requestAnimationFrame(() => ruleTrigger.current?.focus({ preventScroll: true }));
  }
  function closeFeedback() {
    setFeedbackOpen(false);
    requestAnimationFrame(() => feedbackTrigger.current?.focus({ preventScroll: true }));
  }
  function resetSourceRules() {
    setEditingSource("");
    setOnce(true);
    setRules({ capacity: "partial" });
    setFeedback(undefined);
    setSourceArchiveNote("");
  }
  const scenes = project.scenes.filter((scene) => project.scripts[scene.id]?.statements.length);
  const activeScene = scenes.some((s) => s.id === scene) ? scene : (scenes[0]?.id ?? "");
  const steps =
    project.scripts[activeScene]?.statements.filter((s) =>
      ["narration", "dialogue", "choice"].includes(String(s.kind)),
    ) ?? [];
  const entry = sourceStep === sceneEntrySource || !steps.length;
  const step = entry ? undefined : (steps.find((row) => row.id === sourceStep) ?? steps[0]);
  const stepKey = entry ? "" : String(step?.id ?? "");
  const opts = options(step);
  const option = opts.find((o) => o.id === optionId) ?? opts[0],
    item = config.items.find((i) => i.id === selected);
  const available = candidates.filter(
    (c, i, all) =>
      !config.items.some((v) => v.stock === c.stock) && all.findIndex((v) => v.stock === c.stock) === i,
  );
  const sourceOption = step?.kind === "choice" ? String(option?.id ?? "") : "";
  const nativeOrigin = useMemo(() => item && sharedItemCaseOrigin(project, item), [project, item]);
  const alreadyGranted =
    !!nativeOrigin &&
    nativeOrigin.scene === activeScene &&
    nativeOrigin.step === step?.id &&
    nativeOrigin.option === sourceOption;
  const duplicate = config.sources.some(
    (s) =>
      s.id !== editingSource &&
      s.scene === activeScene &&
      s.step === stepKey &&
      s.option === sourceOption &&
      s.item === selected,
  );
  function selectItem(id: string) {
    select(id);
    setAmount(1);
    resetSourceRules();
    setRemoveItem("");
  }
  function append(i: SharedItem) {
    setConfig({ ...config, items: [...config.items, { ...i, discoveryId: fresh("seen_") }] });
    selectItem(i.id);
    setCandidate("");
  }
  function patch(value: Partial<Pick<SharedItem, "name" | "limit" | "image" | "detail" | "categoryIds" | "profile" | "carryAcrossRoutes">>) {
    setConfig({ ...config, items: config.items.map((row) => {
      if (row.id !== selected) return row;
      const next = { ...row, ...value };
      return next.seriesId && !next.categoryIds?.includes(next.seriesId) ? setSharedItemSeries(next, undefined) : next;
    }) });
  }

  function applySeries(series: SharedItemCategory | undefined, copyName?: string) {
    if (!item) return;
    const original = setSharedItemSeries(item, series?.id);
    const items = config.items.map((row) => row.id === original.id ? original : row);
    if (series && copyName) {
      const id = fresh("item_");
      items.push({ id, stock: "stock_" + id, discoveryId: fresh("seen_"), name: copyName, limit: 1,
        detail: original.detail, image: original.image, seriesId: series.id, categoryIds: [...(original.categoryIds ?? [])],
        ...(original.inspection?.length ? { inspection: original.inspection.map(point => ({ ...point })) } : {}),
        ...(original.inspectionViews?.length ? { inspectionViews: structuredClone(original.inspectionViews) } : {}),
        ...(original.inspectionZoom ? { inspectionZoom: original.inspectionZoom } : {}),
        ...(original.inspectionMode ? { inspectionMode: original.inspectionMode } : {}),
        ...(original.inspectionBox ? { inspectionBox: structuredClone(original.inspectionBox) } : {}),
        ...(original.inspectionModel ? { inspectionModel: original.inspectionModel } : {}),
        ...(original.inspectionLayout ? { inspectionLayout: { ...original.inspectionLayout } } : {}),
        ...(original.durability ? { durability: { ...original.durability } } : {}) });
      selectItem(id);
    }
    setConfig({ ...config, items, ...(series && !categories.some((row) => row.id === series.id) ? { categories: [...categories, series] } : {}) });
    closeSeries();
  }
  function createCategory() {
    const name = categoryName.trim();
    if (!item || !name || categories.some((row) => row.name.trim() === name)) return;
    const id = fresh("category_");
    setConfig({
      ...config,
      categories: [...categories, { id, name }],
      items: config.items.map((row) =>
        row.id === selected ? { ...row, categoryIds: [...(row.categoryIds ?? []), id] } : row,
      ),
    });
    setCategoryName("");
  }
  function addSource() {
    if (!item || !activeScene || duplicate || alreadyGranted || (!entry && !step)) return;
    const source = {
      id: editingSource || fresh("grant_"),
      item: item.id,
      scene: activeScene,
      step: stepKey,
      option: sourceOption,
      amount,
      once,
      ...(rules && Object.keys(rules).length ? { rules } : {}),
      ...(feedback && Object.keys(feedback).length ? { feedback } : {}),
      ...(sourceArchiveNote.trim() ? { archiveNote: sourceArchiveNote.trim() } : {}),
    };
    setConfig({
      ...config,
      sources: editingSource
        ? config.sources.map((s) => (s.id === editingSource ? source : s))
        : [...config.sources, source],
    });
    resetSourceRules();
  }
  function editSource(source: ItemSource) {
    setEditingSource(source.id);
    setScene(source.scene);
    setSourceStep(source.step || sceneEntrySource);
    setOptionId(source.option);
    setAmount(source.amount);
    setOnce(source.once);
    setRules(source.rules);
    setFeedback(source.feedback);
    setSourceArchiveNote(source.archiveNote ?? "");
  }
  function removeSelected() {
    if (removeItem !== selected) {
      setRemoveItem(selected);
      return;
    }
    const items = config.items.filter((i) => i.id !== selected);
    setConfig({ ...config, items, sources: config.sources.filter((s) => s.item !== selected) });
    selectItem(items[0]?.id ?? "");
  }
  return (
    <WorkspaceDialog
      title="共享道具"
      location={project.manifest.title}
      className="shared-inventory-dialog"
      onClose={onClose}
    >
      <div className="shared-inventory-editor">
        <aside>
          <h3>作品道具</h3>
          <button type="button" aria-haspopup="dialog" ref={bookTrigger} onClick={() => setBookOpen(true)}>
            作品默认选物窗口
          </button>
          {config.items.filter(i => !i.profile).map((i) => (
            <button type="button" key={i.id} aria-pressed={i.id === selected} onClick={() => selectItem(i.id)}>
              {i.name || "未命名道具"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const id = fresh("item_");
              append({ id, stock: "stock_" + id, name: "新道具", detail: "", image: "", limit: 1 });
            }}
          >
            ＋ 新建道具
          </button>
          <h3>人物档案</h3>
          {config.items.filter(i => i.profile).map(i => <button type="button" key={i.id} aria-pressed={i.id === selected}
            onClick={() => selectItem(i.id)}>{i.name || "未命名人物"}</button>)}
          <button type="button" onClick={() => {
            const id = fresh("profile_");
            append({ id, stock: "stock_" + id, name: "新人物", detail: "", image: "", limit: 1,
              profile: { role: "", startsVisible: false } });
          }}>＋ 新建人物档案</button>
          {!!available.length && (
            <label>
              从案件或背包接入
              <select aria-label="已有道具" value={candidate} onChange={(e) => setCandidate(e.target.value)}>
                <option value="">选择已有道具</option>
                {available.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} · {i.caseKey ? "案件" : "背包"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!candidate}
                onClick={() => {
                  const i = available.find((v) => v.id === candidate);
                  if (i) append(i);
                }}
              >
                接入道具
              </button>
            </label>
          )}
        </aside>
        <section>
          {item ? (
            <>
              <div className="shared-inventory-fields">
                <label>
                  {item.profile ? "人物姓名" : "道具名称"}
                  <input value={item.name} onChange={(e) => patch({ name: e.target.value })} />
                </label>
                {item.profile ? <label>身份或关系
                  <input aria-label="身份或关系" maxLength={64} value={item.profile.role}
                    onChange={event => item.profile && patch({ profile: { ...item.profile, role: event.target.value } })}/>
                </label> : <label>
                  持有上限
                  <input
                    type="number"
                    min="1"
                    max="999999"
                    disabled={!!item.caseKey || !!item.durability}
                    value={item.limit}
                    onChange={(e) => patch({ limit: Number(e.target.value) })}
                  />
                </label>}
              </div>
              {item.profile && <label className="shared-item-category-row">
                <input type="checkbox" aria-label="开局可见" checked={item.profile.startsVisible}
                  onChange={event => item.profile && patch({ profile: { ...item.profile, startsVisible: event.target.checked } })}/>
                开局可见
              </label>}
              {!item.profile && <div className="shared-item-route-carry">
                <label className="shared-item-category-row"><input type="checkbox" checked={item.carryAcrossRoutes === true}
                  onChange={event => patch({ carryAcrossRoutes: event.target.checked })}/>
                  从路线图回跳时保留道具状态
                </label>
                <small>保留当前数量、耐久和领取记录。普通剧情回退照常恢复历史状态。</small>
              </div>}
              <label>
                {item.profile ? "人物简介" : "详情"}
                <textarea aria-label={item.profile ? "人物简介" : "详情"} rows={2} value={item.detail} onChange={(e) => patch({ detail: e.target.value })} />
              </label>
              <div className="shared-inventory-section-heading">
                <button type="button" aria-haspopup="dialog" onClick={() => setDocumentOpen(true)}>文字附件</button>
                {item.document && <small>{item.document.label} · {item.document.pages.length} 页</small>}
              </div>
              {documentOpen && <ItemDocumentDialog name={item.name} value={item.document} onClose={() => setDocumentOpen(false)}
                onApply={attachment => {
                  setConfig(previous => ({ ...previous, items: previous.items.map(row => {
                    if (row.id !== item.id) return row;
                    const { document: _old, ...other } = row;
                    return attachment ? { ...other, document: attachment } : other;
                  }) }));
                  setDocumentOpen(false);
                }}/>}
              <label>
                {item.profile ? "档案肖像" : "插画"}
                <select aria-label={item.profile ? "档案肖像" : "插画"} value={item.image} onChange={(e) => patch({ image: e.target.value })}>
                  <option value="">{item.profile ? "无肖像" : "无插画"}</option>
                  {project.assets.assets
                    .filter(
                      (a) =>
                        ["cg", "background", "character", "image"].includes(String(a.kind)) ||
                        a.assetId === item.image,
                    )
                    .map((a) => (
                      <option key={String(a.assetId ?? a.id)} value={String(a.assetId ?? a.id)}>
                        {String(a.displayName ?? a.name ?? a.assetId)}
                      </option>
                    ))}
                </select>
              </label>
              <div className="shared-inventory-section-heading">
                <button type="button" ref={inspectionTrigger} aria-haspopup="dialog"
                  onClick={() => setInspectionOpen(true)}>插画检查点</button>
                {!!item.inspection?.length && <small>{item.inspection.length} 个检查点</small>}
                {item.inspectionZoom && <small>最高 {item.inspectionZoom} 倍</small>}
                {!!item.inspectionViews?.length && <small>{item.inspectionViews.length} 个附加视图</small>}
                {item.inspectionMode === "rotate" && <small>拖动换角度</small>}
                {item.inspectionMode === "flip" && <small>双面连续翻转</small>}
                {item.inspectionMode === "box" && <small>六面立体物件</small>}
                {item.inspectionMode === "model" && <small>GLB 模型取证</small>}
                {item.inspectionLayout && <small>自定义窗口布局</small>}
              </div>
              {inspectionOpen && <SharedItemInspectionDialog item={item} toolItems={config.items} project={project} reader={reader} onClose={closeInspection} onApply={draft => {
                setConfig(current => ({ ...current, items: current.items.map(row => {
                  if (row.id !== item.id) return row;
                  const { inspection: _previous, inspectionViews: _previousViews, inspectionZoom: _previousZoom,
                    inspectionMode: _previousMode, inspectionBox: _previousBox, inspectionModel: _previousModel, inspectionLayout: _previousLayout, ...rest } = row;
                  return { ...rest, ...draft };
                }) }));
                closeInspection();
              }} />}
              {!item.profile && <><div className="shared-inventory-section-heading">
                <button type="button" ref={archiveEntryTrigger} aria-haspopup="dialog" onClick={() => setArchiveEntryOpen(true)}>道具档案说明</button>
                {item.archive?.hidden ? <small>已从档案隐藏</small> : item.archive?.detail || item.archive?.status ? <small>已设档案说明</small> : null}
              </div>
              {archiveEntryOpen && <ItemArchiveEntryDialog item={item} onClose={closeArchiveEntry} onApply={(archive) => {
                setConfig({ ...config, items: config.items.map((row) => {
                  if (row.id !== item.id) return row;
                  const { archive: _previous, ...rest } = row;
                  return archive ? { ...rest, archive } : rest;
                }) });
                closeArchiveEntry();
              }} />}
              <div className="shared-inventory-section-heading">
                <button type="button" ref={seriesTrigger} aria-haspopup="dialog" onClick={() => setSeriesOpen(true)}>同系列道具</button>
                {item.seriesId && <small>{categories.find((row) => row.id === item.seriesId)?.name}</small>}
              </div>
              {seriesOpen && <ItemSeriesDialog item={item} items={config.items} categories={categories}
                onClose={closeSeries} onApply={applySeries} />}
              <div className="shared-inventory-section-heading">
                <button type="button" ref={durabilityTrigger} aria-haspopup="dialog" onClick={() => setDurabilityOpen(true)}>耐久与次数</button>
                {item.durability && <small>{item.durability.label} · 初始 {item.durability.initial} / {item.durability.maximum}</small>}
              </div>
              {durabilityOpen && <ItemDurabilityDialog item={item} onClose={closeDurability} onApply={(durability) => {
                setConfig({ ...config, items: config.items.map((row) => {
                  if (row.id !== item.id) return row;
                  const { durability: _previous, ...rest } = row;
                  return durability ? { ...rest, durability } : rest;
                }) });
                closeDurability();
              }} />}
              <details>
                <summary>道具分类{item.categoryIds?.length ? ` · ${item.categoryIds.length} 个` : ""}</summary>
                <div className="shared-item-category-row">
                  {categories.map((row) => (
                    <label key={row.id}>
                      <input
                        type="checkbox"
                        aria-label={`归入 ${row.name}`}
                        checked={item.categoryIds?.includes(row.id) ?? false}
                        onChange={(event) =>
                          patch({
                            categoryIds: event.target.checked
                              ? [...(item.categoryIds ?? []), row.id]
                              : (item.categoryIds ?? []).filter((id) => id !== row.id),
                          })
                        }
                      />
                      {row.name}
                    </label>
                  ))}
                </div>
                <div className="shared-item-category-row">
                  <label>
                    新分类
                    <input
                      aria-label="新分类名称"
                      maxLength={48}
                      value={categoryName}
                      onChange={(event) => setCategoryName(event.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={
                      !categoryName.trim() || categories.some((row) => row.name.trim() === categoryName.trim())
                    }
                    onClick={createCategory}
                  >
                    新建并归入
                  </button>
                </div>
                {!!categories.length && (
                  <details>
                    <summary>管理分类</summary>
                    {categories.map((row) => (
                      <div className="shared-item-category-row" key={row.id}>
                        <label>
                          分类名称
                          <input
                            aria-label={`分类名称 ${row.name}`}
                            maxLength={48}
                            value={row.name}
                            onChange={(event) =>
                              setConfig({
                                ...config,
                                categories: categories.map((category) =>
                                  category.id === row.id ? { ...category, name: event.target.value } : category,
                                ),
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          disabled={usedCategories.has(row.id)}
                          title={
                            usedCategories.has(row.id) ? "请先在道具命令中取消引用" : "移除此分类和道具上的归类"
                          }
                          onClick={() =>
                            setConfig({
                              ...config,
                              categories: categories.filter((category) => category.id !== row.id),
                              items: config.items.map((item) => {
                                if (!item.categoryIds?.includes(row.id)) return item;
                                const next = { ...item, categoryIds: item.categoryIds.filter((id) => id !== row.id) };
                                return next.seriesId === row.id ? setSharedItemSeries(next, undefined) : next;
                              }),
                            })
                          }
                        >
                          删除分类
                        </button>
                      </div>
                    ))}
                  </details>
                )}
              </details>
              </>}
              <div className="shared-inventory-section-heading">
                <h3>{item.profile ? "档案解锁来源" : "获取来源"}</h3>
                <button
                  type="button"
                  onClick={removeSelected}
                  title="移除目录条目及其来源，原案件和库存变量继续保留"
                >
                  {removeItem === selected ? item.profile ? "确认移除档案和来源" : "确认移除道具和来源" : "从目录移除"}
                </button>
              </div>
              {nativeOrigin && (
                <div className="shared-inventory-source">
                  <span>
                    {nativeOrigin.label}
                    <small>案件原有来源 · 在玩法的线索设置中修改</small>
                  </span>
                </div>
              )}
              {config.sources
                .filter((s) => s.item === selected)
                .map((s) => (
                  <div key={s.id} className="shared-inventory-source">
                    <span>
                      {sourceLabel(project, s)}
                      <small>
                        {s.rules?.cycleVariableId ? "每个周期一次" : s.once ? "本局一次" : "每次触发"} · {s.amount} 件
                        {!!s.rules?.conditions?.length && ` · ${s.rules.conditions.length} 条领取条件`}
                        {s.feedback && ` · ${Object.keys(s.feedback).length} 项反馈`}
                      </small>
                    </span>
                    <button
                      type="button"
                      aria-label={"编辑来源 " + sourceLabel(project, s)}
                      onClick={() => editSource(s)}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      aria-label={"移除来源 " + sourceLabel(project, s)}
                      onClick={() => {
                        setConfig({ ...config, sources: config.sources.filter((v) => v.id !== s.id) });
                        if (editingSource === s.id) resetSourceRules();
                      }}
                    >
                      移除
                    </button>
                  </div>
                ))}
              <div className="shared-inventory-fields">
                <label>
                  来源场景
                  <select
                    aria-label="来源场景"
                    value={activeScene}
                    onChange={(e) => {
                      setScene(e.target.value);
                      setSourceStep("");
                      setOptionId("");
                    }}
                  >
                    {scenes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  来源语句或选择
                  <select
                    aria-label="来源语句或选择"
                    value={entry ? sceneEntrySource : stepKey}
                    onChange={(e) => {
                      setSourceStep(e.target.value);
                      setOptionId("");
                    }}
                  >
                    <option value={sceneEntrySource}>进入场景时</option>
                    {steps.map((s) => (
                      <option key={String(s.id)} value={String(s.id)}>
                        {s.kind === "choice" ? "选择" : "进入台词"} · {label(s)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {step?.kind === "choice" && (
                <label>
                  分支或现场调查点
                  <select
                    aria-label="分支或现场调查点"
                    value={sourceOption}
                    onChange={(e) => setOptionId(e.target.value)}
                  >
                    {opts.map((o) => (
                      <option key={String(o.id)} value={String(o.id)}>
                        {String(o.label)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="shared-inventory-fields">
                {!item.profile && <label>
                  发放数量
                  <input
                    type="number"
                    min="1"
                    max={item.limit}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                  />
                </label>}
                <label>
                  领取方式
                  <select
                    aria-label="领取方式"
                    value={rules?.cycleVariableId ? "cycle" : once ? "once" : "repeat"}
                    onChange={(e) => {
                      setOnce(e.target.value === "once");
                      if (e.target.value !== "cycle" && rules?.cycleVariableId) {
                        const { cycleVariableId: _cycle, ...rest } = rules;
                        setRules(rest);
                      }
                    }}
                  >
                    <option value="once">本局一次</option>
                    <option value="repeat">每次触发</option>
                    {rules?.cycleVariableId && <option value="cycle">每个周期一次</option>}
                  </select>
                </label>
              </div>
              <div className="shared-inventory-section-heading">
                <button type="button" ref={ruleTrigger} aria-haspopup="dialog" onClick={() => setRuleOpen(true)}>领取规则</button>
                <button type="button" ref={feedbackTrigger} aria-haspopup="dialog" onClick={() => setFeedbackOpen(true)}>
                  领取反馈{feedback ? ` · ${Object.keys(feedback).length}` : ""}
                </button>
                <small>{rules?.conditions?.length ? `${rules.conditions.length} 条领取条件 · ` : ""}
                  {rules?.capacity === "all" ? "装得下整笔才发放" : rules?.capacity === "partial" ? "满额可再次领取" : "沿用原容量设置"}</small>
              </div>
              {ruleOpen && <ItemSourceRulesDialog project={project} item={item} location={sourceLabel(project,
                { id: editingSource, scene: activeScene, step: stepKey, option: sourceOption, item: item.id, amount, once })}
                amount={amount} once={once} rules={rules} feedback={feedback} onClose={closeRules}
                onApply={(nextOnce, nextRules) => { setOnce(nextOnce); setRules(nextRules); closeRules(); }} />}
              {feedbackOpen && <ItemSourceFeedbackDialog project={project} item={item} amount={amount} reader={reader}
                location={sourceLabel(project, { id: editingSource, scene: activeScene, step: stepKey, option: sourceOption, item: item.id, amount, once })}
                previewLocation={typeof option?.targetSceneId === "string" ? { sceneId: option.targetSceneId } : { sceneId: activeScene, ...(stepKey ? { stepId: stepKey } : {}) }}
                initial={feedback} onClose={closeFeedback} onApply={(next) => { setFeedback(next); closeFeedback(); }} />}
              <label>取得档案说明（可留空）<input aria-label="取得档案说明" maxLength={itemArchiveNoteLimit}
                placeholder="例如值班员将维修记录放进手记" value={sourceArchiveNote}
                onChange={(event) => setSourceArchiveNote(event.target.value)} /></label>
              <button
                type="button"
                disabled={
                  !activeScene ||
                  duplicate ||
                  alreadyGranted ||
                  !Number.isSafeInteger(amount) ||
                  amount < 1 ||
                  amount > item.limit ||
                  (step?.kind === "choice" && !option)
                }
                onClick={addSource}
              >
                {alreadyGranted
                  ? "案件已从这里给予道具"
                  : duplicate
                    ? "已添加此来源"
                    : editingSource
                      ? "更新来源"
                      : "添加来源"}
              </button>
              {editingSource && (
                <button type="button" onClick={resetSourceRules}>
                  取消编辑来源
                </button>
              )}
            </>
          ) : (
            <p>新建道具，或从作品已有的案件和背包接入。</p>
          )}
        </section>
      </div>
      <footer>
        <label>
          查阅入口
          <select
            aria-label="查阅入口"
            value={config.menu ? "native" : (config.readingButton ?? "")}
            onChange={(e) => {
              const { readingButton: old, ...rest } = config;
              const v = e.target.value;
              setConfig({
                ...rest,
                menu: v === "native",
                ...(v && v !== "native" ? { readingButton: v } : {}),
              });
            }}
          >
            <option value="">暂不绑定</option>
            <option value="native">
              {skin?.readingToolbar?.buttons?.menu?.content?.label || "菜单"}
              （原有阅读菜单）
            </option>
            {readingButtons.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name || b.text} · 阅读按钮
              </option>
            ))}
          </select>
          <small>使用原按钮的位置和样式，阅读时优先打开道具。</small>
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="button" className="studio-primary" onClick={() => onApply(config)}>
          应用
        </button>
      </footer>
      {bookOpen && (
        <ItemBookAppearanceDialog
          project={project}
          items={config.items}
          categories={categories}
          current={config.book}
          archiveClockId={config.archiveClockId}
          clockVariables={sharedItemClockVariables(project, config)}
          reader={reader}
          onClose={closeBook}
          onApply={(book, clockId) => {
            const { book: _previous, archiveClockId: _clock, ...rest } = config;
            setConfig({ ...rest, ...(book ? { book } : {}), ...(clockId ? { archiveClockId: clockId } : {}) });
            closeBook();
          }}
        />
      )}
    </WorkspaceDialog>
  );
}
