import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyWebAssetSources,
  applyWebPlayerAppearance,
  caseLocationPresentationOrigin,
  commandOriginKey,
  itemArchiveNoteLimit,
  itemCommandProblem,
  itemCommandRouteKey,
  itemCommandRoutesForTarget,
  readSharedInventory,
  readWebAssetSources,
  sharedItemClockVariables,
  webPlayerSkinReferences,
  type ItemCommand,
  type ItemCommandRoute,
  type ItemCommandTarget,
  type ItemOutcome,
  type CanonicalProject,
  type SharedInventory,
  type JsonObject,
  type WebPlayerAppearance,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { ItemTargetsDialog } from "./ItemTargetsDialog";
import { ItemCostField } from "./ItemCostField";
import { ItemOutcomeDialog } from "./ItemOutcomeDialog";
import { ItemSequenceDialog } from "./ItemSequenceDialog";
import { mergeItemSequenceRoutes } from "./item-sequence-rules";
import { ItemRehearsalDialog } from "./ItemRehearsalDialog";
import { ItemCommandImportDialog } from "./ItemCommandImportDialog";
import { ItemBookAppearanceDialog } from "./ItemBookAppearanceDialog";
import { ItemSceneFeedbackDialog } from "./ItemFeedbackDialogs";
import { exportItemCommandPackage, withImportedRuleVariables } from "./item-command-package";
import {
  exportPortableItemCommand,
  withRuleArt,
  type PortableItemCommandPlan,
  type RuleArtResource,
} from "./item-command-portability";
import { choiceOrigins, readingOrigins } from "./item-command-authoring";
import { CaseCommandMigrationDialog } from "./CaseCommandMigrationDialog";
import { canMigrateCaseCommands } from "./case-command-migration";
import "./styles/item-commands.css";
const fresh = () => crypto.randomUUID().replaceAll("-", "").slice(0, 16);
type RuleDialog = "rehearse" | "import" | "migration" | "book" | "scene-feedback" | "sequence";
export function ItemCommandDialog({
  project,
  sceneId,
  stepId,
  optionId,
  migrationChapterId,
  reader,
  error,
  onApply,
  onClose,
}: {
  project: CanonicalProject;
  sceneId?: string | undefined;
  stepId?: string | undefined;
  optionId?: string | undefined;
  migrationChapterId?: string | undefined;
  error: string | null;
  reader: AssetLibraryReader | null;
  onApply: (
    v: SharedInventory,
    variables: readonly JsonObject[],
    resources: readonly RuleArtResource[],
    appearance?: WebPlayerAppearance,
  ) => Promise<void>;
  onClose: () => void;
}) {
  const [config, setConfig] = useState(() => readSharedInventory(project));
  const [importedVariables, setImportedVariables] = useState<JsonObject[]>([]);
  const [resources, setResources] = useState<RuleArtResource[]>([]);
  const [appearance, setAppearance] = useState<WebPlayerAppearance>();
  const [applying, setApplying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const draftReader = useMemo<AssetLibraryReader>(
    () => ({
      read: async (digest) =>
        resources.find((row) => row.digest === digest)?.input.bytes ?? (await reader?.read(digest)) ?? null,
    }),
    [resources, reader],
  );
  const exportTask = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => exportTask.current?.abort(), []);
  const workingProject = useMemo(() => {
    const withVariables = withImportedRuleVariables(project, importedVariables);
    const withAssets = resources.length
      ? applyWebAssetSources(withRuleArt(withVariables, resources), {
          schemaVersion: 1,
          records: [...readWebAssetSources(withVariables).records, ...resources.map((row) => row.record)],
        })
      : withVariables;
    return appearance ? applyWebPlayerAppearance(withAssets, appearance) : withAssets;
  }, [project, resources, appearance, importedVariables]);
  const [reuseDialog, setReuseDialog] = useState<RuleDialog>();
  useEffect(() => {
    if (migrationChapterId) setReuseDialog("migration");
  }, [migrationChapterId]);
  const reuseTrigger = useRef<HTMLButtonElement | null>(null);
  const commands = config.commands ?? [];
  const choices = useMemo(() => choiceOrigins(project), [project]);
  const byKey = useMemo(() => new Map(choices.map((row) => [row.key, row])), [choices]);
  const local = choices.filter((row) => row.origin.sceneId === sceneId && row.origin.stepId === stepId);
  const lines = useMemo(() => readingOrigins(project), [project]);
  const labelCounts = new Map<string, number>();
  for (const entry of commands) labelCounts.set(entry.label, (labelCounts.get(entry.label) ?? 0) + 1);
  function commandContext(entry: ItemCommand) {
    if ((labelCounts.get(entry.label) ?? 0) < 2) return "";
    const first = entry.origins[0];
    const choice = first && byKey.get(commandOriginKey(first));
    if (choice) return [choice.scene, choice.prompt].filter(Boolean).join(" · ");
    const line = entry.lines?.[0];
    const reading = line && lines.find(row => row.origin.sceneId === line.sceneId && row.origin.stepId === line.stepId);
    return reading ? [reading.scene, reading.text].filter(Boolean).join(" · ") : entry.id;
  }
  const directLine = lines.find((row) => row.origin.sceneId === sceneId && row.origin.stepId === stepId);
  const [lineKey, setLineKey] = useState(directLine?.key ?? "");
  const [outcomeItem, setOutcomeItem] = useState<string | null>(null);
  const [routeSearch, setRouteSearch] = useState("");
  const [targetId, setTargetId] = useState("");
  const [targetsOpen, setTargetsOpen] = useState(false);
  const targetsTrigger = useRef<HTMLButtonElement | null>(null);
  const outcomeTrigger = useRef<HTMLButtonElement | null>(null);
  const exact = local.find((row) => row.origin.optionId === optionId);
  const initial = exact ?? local[0] ?? choices.find((row) => row.origin.sceneId === sceneId) ?? choices[0];
  const [active, setActive] = useState(
    () =>
      commands.find(
        (c) =>
          c.lines?.some((line) => line.sceneId === sceneId && line.stepId === stepId) ||
          c.origins.some(
            (o) => o.sceneId === sceneId && o.stepId === stepId && (!optionId || o.optionId === optionId),
          ),
      )?.id ??
      (exact || directLine ? "" : commands[0]?.id) ??
      "",
  );
  const command = commands.find((c) => c.id === active);
  const targets = command?.targets ?? [];
  const activeTarget = targets.find((target) => target.id === targetId);
  const categories = config.categories ?? [];
  const routes = activeTarget?.routes ?? command?.routes ?? [];
  const editingRoute = routes.find((route) => itemCommandRouteKey(route) === outcomeItem);
  const categoryIndex = new Map(
    routes.filter((route) => route.categoryId).map((route, index) => [route.categoryId, index]),
  );
  const routeChoices = [
    ...[...categories]
      .sort(
        (left, right) => (categoryIndex.get(left.id) ?? Infinity) - (categoryIndex.get(right.id) ?? Infinity),
      )
      .map((category) => ({
        name: category.name,
        heading: "分类 · " + category.name,
        details: config.items
          .filter((item) => !item.profile && item.categoryIds?.includes(category.id))
          .map((item) => item.name),
        profile: false,
        initial: { itemId: "", categoryId: category.id, consume: false, targetSceneId: "" },
      })),
    ...config.items.map((item) => ({
      name: item.name,
      heading: item.name,
      details: null,
      profile: !!item.profile,
      initial: { itemId: item.id, consume: false, targetSceneId: "" },
    })),
  ];
  const editingName = routeChoices.find(
    (choice) => itemCommandRouteKey(choice.initial) === outcomeItem,
  )?.heading;
  const occupiedLines = new Set(
    commands.flatMap((row) => (row.lines ?? []).map((line) => JSON.stringify([line.sceneId, line.stepId]))),
  );
  const cases = project.chapters.filter(canMigrateCaseCommands);
  const [chapter, setChapter] = useState(migrationChapterId ?? cases[0]?.id ?? ""),
    [notice, setNotice] = useState("");
  const [source, setSource] = useState(initial?.key ?? ""),
    [query, setQuery] = useState("");
  const occupied = new Set(commands.flatMap((c) => c.origins.map(commandOriginKey)));
  const available = choices.filter(
    (row) => !occupied.has(row.key) && [row.scene, row.prompt, row.option].join(" ").includes(query.trim()),
  );
  const selected = available.find((row) => row.key === source) ?? available[0];
  const availableLines = lines.filter(
    (row) => !occupiedLines.has(row.key) && [row.scene, row.speaker, row.text].join(" ").includes(query.trim()),
  );
  const pickedLine = availableLines.find((row) => row.key === lineKey) ?? availableLines[0];
  function patch(
    value: Partial<
      Pick<
        ItemCommand,
        | "label"
        | "mode"
        | "trigger"
        | "origins"
        | "lines"
        | "targetLabel"
        | "confirmLabel"
        | "archiveNote"
        | "targets"
        | "routes"
        | "empty"
        | "book"
        | "sceneFeedback"
      >
    >,
  ) {
    setConfig({ ...config, commands: commands.map((c) => (c.id === active ? { ...c, ...value } : c)) });
    setNotice("");
  }
  function append(next: ItemCommand, items = config.items) {
    setConfig({ ...config, items, commands: [...commands, next] });
    setActive(next.id);
    setNotice("");
  }
  function create() {
    const presentation = exact && caseLocationPresentationOrigin(exact.origin.sceneId)?.optionId === exact.origin.optionId;
    append({
      id: "command_" + fresh(),
      label: presentation ? exact.option : "使用道具",
      mode: "submit",
      trigger: directLine ? "menu" : "option",
      routes: [],
      origins: exact && !occupied.has(exact.key) ? [exact.origin] : [],
      ...(presentation ? { targetLabel: "把证物给谁看？", confirmLabel: "确认出示" } : {}),
      ...(directLine && !occupiedLines.has(directLine.key) ? { lines: [directLine.origin] } : {}),
    });
  }
  function setRoutes(next: ItemCommandRoute[]) {
    if (activeTarget)
      patch({
        targets: targets.map((target) =>
          target.id === activeTarget.id ? { ...target, routes: next } : target,
        ),
      });
    else patch({ routes: next });
  }
  function editRoute(key: string, value: Partial<Pick<ItemCommandRoute, "targetSceneId" | "consume">>) {
    setRoutes(routes.map((row) => (itemCommandRouteKey(row) === key ? { ...row, ...value } : row)));
  }
  function moveCategory(categoryId: string, delta: -1 | 1) {
    const ordered = routes.filter((route) => route.categoryId);
    const position = ordered.findIndex((route) => route.categoryId === categoryId);
    const neighbor = ordered[position + delta];
    const current = ordered[position];
    if (!current || !neighbor) return;
    setRoutes(routes.map((route) => (route === current ? neighbor : route === neighbor ? current : route)));
  }
  function openReuse(
    dialog: RuleDialog,
    trigger: HTMLButtonElement,
  ) {
    reuseTrigger.current = trigger;
    setReuseDialog(dialog);
  }
  function closeReuse() {
    setReuseDialog(undefined);
    requestAnimationFrame(() => reuseTrigger.current?.focus({ preventScroll: true }));
  }
  function adoptImport(plan: PortableItemCommandPlan) {
    setConfig(plan.config);
    setImportedVariables((rows) => [...rows, ...plan.variables]);
    setResources((rows) => [...rows, ...plan.resources]);
    if (plan.appearance) setAppearance(plan.appearance);
    setActive(plan.command.id);
    setNotice("");
    closeReuse();
  }
  async function exportRules(portable: boolean) {
    if (!command) return;
    const task = new AbortController();
    if (portable) {
      exportTask.current = task;
      setExporting(true);
    }
    try {
      const content = portable
        ? new Uint8Array(
            await exportPortableItemCommand(workingProject, config, command, draftReader, task.signal),
          )
        : JSON.stringify(exportItemCommandPackage(workingProject, config, command), null, 2);
      if (task.signal.aborted) return;
      const file = new Blob([content], { type: portable ? "application/zip" : "application/json" });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        command.label.replace(/[<>:"/\\|?*]/g, "-") + (portable ? ".worldrule.zip" : ".worldrule.json");
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("");
    } catch (error) {
      if (!task.signal.aborted) setNotice(error instanceof Error ? error.message : String(error));
    } finally {
      if (portable && !task.signal.aborted) setExporting(false);
    }
  }
  function closeTargets() {
    setTargetsOpen(false);
    requestAnimationFrame(() => targetsTrigger.current?.focus({ preventScroll: true }));
  }
  function applyTargets(next: ItemCommandTarget[]) {
    patch({ targets: next });
    if (!next.some((target) => target.id === targetId)) setTargetId(next[0]?.id ?? "");
    closeTargets();
  }
  function closeOutcomes() {
    setOutcomeItem(null);
    requestAnimationFrame(() => outcomeTrigger.current?.focus({ preventScroll: true }));
  }
  function setOutcomes(outcomes: ItemOutcome[] | undefined, variables?: JsonObject[]) {
    if (variables?.length) setImportedVariables(rows => [...rows, ...variables]);
    setRoutes(
      routes.map((route) => {
        if (itemCommandRouteKey(route) !== outcomeItem) return route;
        const { outcomes: _old, ...plain } = route;
        return outcomes ? { ...plain, outcomes } : plain;
      }),
    );
    closeOutcomes();
  }
  return (
    <WorkspaceDialog
      title="道具命令"
      location={project.manifest.title}
      onClose={onClose}
      blocked={applying}
      blockedReason="正在采用命令及素材"
      className="item-command-dialog"
      footer={
        <footer className="item-command-actions">
          {(notice || error) && <p role="alert">{notice || error}</p>}
          <button
            className="studio-primary"
            disabled={applying}
            onClick={async () => {
              const issue = itemCommandProblem(workingProject, config.items, commands, categories);
              if (issue) {
                setNotice(issue);
                return;
              }
              setApplying(true);
              try {
                const needed = new Set([
                  ...config.items.map((item) => item.image),
                  ...(appearance?.skin ? webPlayerSkinReferences(appearance.skin) : []),
                ]);
                await onApply(
                  config,
                  importedVariables,
                  resources.filter((row) => needed.has(row.input.assetId)),
                  appearance,
                );
              } finally {
                setApplying(false);
              }
            }}
          >
            {applying ? "正在采用命令…" : "采用命令"}
          </button>
        </footer>
      }
    >
      <div className="item-command-editor" inert={applying}>
        <aside>
          <h3>作品命令</h3>
          {commands.map((c) => {
            const context = commandContext(c);
            return (
              <button
                key={c.id}
                aria-pressed={active === c.id}
                onClick={() => {
                  setActive(c.id);
                  setNotice("");
                }}
              >
                {c.label || "未命名命令"}
                {context && <small className="item-command-context" title={context}>{context}</small>}
              </button>
            );
          })}
          <button onClick={create}>
            {exact && !occupied.has(exact.key)
              ? `为「${exact.option}」新建命令`
              : directLine && !occupiedLines.has(directLine.key)
                ? "为当前语句新建命令"
                : "新建命令"}
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => openReuse("import", event.currentTarget)}
          >
            导入规则包
          </button>
          {cases.length > 0 && (
            <div className="item-command-template">
              {cases.length > 1 && (
                <select aria-label="已有案件" value={chapter} onChange={(e) => setChapter(e.target.value)}>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={(event) => openReuse("migration", event.currentTarget)}
              >
                预览旧案迁移
              </button>
            </div>
          )}
        </aside>
        <section>
          {!command ? (
            <p>新建命令后，可把它绑定到对白、旁白、剧情选项或调查点。</p>
          ) : (
            <>
              <div className="item-command-reuse">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={(event) => openReuse("book", event.currentTarget)}
                >
                  编辑选物窗口
                </button>
                {command.mode === "submit" && (
                  <>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={(event) => openReuse("rehearse", event.currentTarget)}
                    >
                      试演命令
                    </button>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={(event) => openReuse("scene-feedback", event.currentTarget)}
                    >
                      回应场景反馈{command.sceneFeedback?.length ? " · " + command.sceneFeedback.length : ""}
                    </button>
                  </>
                )}
                <button type="button" onClick={() => void exportRules(false)}>
                  导出规则包
                </button>
                <button type="button" disabled={exporting} onClick={() => void exportRules(true)}>
                  {exporting ? "正在打包…" : "导出规则包及素材"}
                </button>
              </div>
              <div className="item-command-pair">
                <label>
                  按钮文字
                  <input
                    maxLength={80}
                    value={command.label}
                    onChange={(e) => patch({ label: e.target.value })}
                  />
                </label>
                <label>
                  点击行为
                  <select
                    aria-label="点击行为"
                    value={command.mode}
                    onChange={(e) => patch({ mode: e.target.value as ItemCommand["mode"] })}
                  >
                    <option value="submit">选物并确认</option>
                    <option value="browse">只查看物品</option>
                  </select>
                </label>
              </div>
              <label>
                显示位置
                <select
                  aria-label="显示位置"
                  value={command.trigger}
                  disabled={!!command.lines?.length}
                  onChange={(e) => patch({ trigger: e.target.value as ItemCommand["trigger"] })}
                >
                  <option value="option">保留原选项或现场热点</option>
                  <option value="menu">移到原阅读菜单按钮</option>
                </select>
              </label>
              {!!command.lines?.length && <label>对白期间的快捷入口
                <select value={command.lineShortcut ?? ""} onChange={event => {
                  const key = event.target.value;
                  const {lineShortcut, ...rest} = command;
                  const updated: ItemCommand = key === "Tab" || key === "r" || key === "i" ? {...rest,lineShortcut:key} : rest;
                  setConfig({...config,commands:commands.map(row=>row.id===active ? updated : row)});
                }}>
                  <option value="">沿用绑定按钮</option>
                  <option value="Tab">Tab · 显示道具快捷入口</option><option value="r">R · 显示道具快捷入口</option>
                  <option value="i">I · 显示道具快捷入口</option>
                </select></label>}
              <label>
                对象名称（可留空）
                <input
                  aria-label="对象名称"
                  maxLength={48}
                  placeholder="例如自己、检票员、上锁的门"
                  value={command.targetLabel ?? ""}
                  onChange={(event) => patch({ targetLabel: event.target.value })}
                />
              </label>
              {command.mode === "submit" && (
                <label>
                  确认按钮文字（可留空）
                  <input
                    aria-label="确认按钮文字"
                    maxLength={48}
                    placeholder={command.label}
                    value={command.confirmLabel ?? ""}
                    onChange={(event) => patch({ confirmLabel: event.target.value })}
                  />
                </label>
              )}
              {command.mode === "submit" && (
                <div className="item-rule-scope">
                  <label>提交档案说明（可留空）<input aria-label="提交档案说明" maxLength={itemArchiveNoteLimit}
                    placeholder="例如原件交给夜班档案员" value={command.archiveNote ?? ""}
                    onChange={(event) => patch({ archiveNote: event.target.value })} /></label>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    ref={targetsTrigger}
                    onClick={() => setTargetsOpen(true)}
                  >
                    {targets.length ? `编辑可选对象 · ${targets.length} 个` : "设置玩家可选对象"}
                  </button>
                  <small>
                    {targets.length ? "玩家打开入口后先选对象。" : "使用固定对象时可直接选择道具。"}
                  </small>
                </div>
              )}
              <h3>使用这个命令的原选项</h3>
              {command.origins.length > 0 && (
                <ul className="item-command-origins">
                  {command.origins.map((o) => {
                    const k = commandOriginKey(o),
                      row = byKey.get(k);
                    return (
                      <li key={k}>
                        <span>
                          {row ? row.scene + " · " + row.option : "原选项已移除"}
                          {row && (
                            <small>
                              {row.prompt} →{" "}
                              {project.scenes.find((scene) => scene.id === row.target)?.title ?? "原去向已移除"}
                            </small>
                          )}
                        </span>
                        <button
                          aria-label={"解绑 " + (row?.scene ?? o.optionId)}
                          onClick={() =>
                            patch({ origins: command.origins.filter((v) => commandOriginKey(v) !== k) })
                          }
                        >
                          解绑
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <label>
                查找情境
                <input
                  type="search"
                  value={query}
                  aria-label="查找情境"
                  placeholder="按场景、台词、人物或选项文字查找"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="item-command-source">
                <select
                  aria-label="原有选项"
                  value={selected?.key ?? ""}
                  onChange={(e) => setSource(e.target.value)}
                >
                  {available.length === 0 && <option value="">没有匹配的未绑定选项</option>}
                  {available.map((row) => (
                    <option key={row.key} value={row.key}>
                      {row.scene} · {row.option} · {row.prompt}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!selected}
                  onClick={() => selected && patch({ origins: [...command.origins, selected.origin] })}
                >
                  绑定选项
                </button>
              </div>
              <h3>可直接使用的对白与旁白</h3>
              {!!command.lines?.length && (
                <ul className="item-command-origins">
                  {command.lines.map((line) => {
                    const row = lines.find(
                      (info) => info.origin.sceneId === line.sceneId && info.origin.stepId === line.stepId,
                    );
                    return (
                      <li key={JSON.stringify([line.sceneId, line.stepId])}>
                        <span>
                          {row
                            ? [row.scene, row.speaker, row.text].filter(Boolean).join(" · ")
                            : "原语句已移除"}
                        </span>
                        <button
                          aria-label={"解绑语句 " + (row?.text ?? line.stepId)}
                          onClick={() => patch({ lines: command.lines!.filter((other) => other !== line) })}
                        >
                          解绑
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {lines.length > 0 && (
                <div className="item-command-source">
                  <select
                    aria-label="原有对白或旁白"
                    value={pickedLine?.key ?? ""}
                    onChange={(event) => setLineKey(event.target.value)}
                  >
                    {!pickedLine && <option value="">没有匹配的未绑定语句</option>}
                    {availableLines.map((row) => (
                      <option key={row.key} value={row.key}>
                        {[row.scene, row.speaker, row.text].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={!pickedLine}
                    onClick={() =>
                      pickedLine &&
                      patch({ trigger: "menu", lines: [...(command.lines ?? []), pickedLine.origin] })
                    }
                  >
                    绑定语句
                  </button>
                </div>
              )}
              {command.mode === "submit" && (
                <>
                  <h3>可用道具和回应</h3>
                  {!!targets.length && (
                    <div className="item-rule-scope">
                      <label>
                        编辑哪组规则
                        <select
                          aria-label="编辑哪组规则"
                          value={activeTarget?.id ?? ""}
                          onChange={(event) => setTargetId(event.target.value)}
                        >
                          <option value="">通用规则</option>
                          {targets.map((target) => (
                            <option key={target.id} value={target.id}>
                              {target.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {activeTarget && (
                        <label className="item-route-priority">
                          <span>
                            <input
                              type="checkbox"
                              checked={activeTarget.inherit !== false}
                              onChange={(event) =>
                                patch({
                                  targets: targets.map((target) =>
                                    target.id === activeTarget.id
                                      ? { ...target, inherit: event.target.checked }
                                      : target,
                                  ),
                                })
                              }
                            />
                            未单独配置的道具沿用通用规则
                          </span>
                          <small>
                            目前匹配 {itemCommandRoutesForTarget(command, config.items, activeTarget.id).size}{" "}
                            件目录道具。
                          </small>
                        </label>
                      )}
                    </div>
                  )}
                  {!!categories.length && (
                    <small>优先使用对象自己的规则。同一范围内先匹配单件道具，多个分类按列表顺序匹配。</small>
                  )}
                  <label>
                    没有可用道具时
                    <select
                      aria-label="没有可用道具时"
                      value={command.empty ?? "open"}
                      onChange={(e) => patch({ empty: e.target.value as "open" | "disable" | "hide" })}
                    >
                      <option value="open">允许打开，显示空状态</option>
                      <option value="disable">禁用并说明原因</option>
                      <option value="hide">隐藏此选项</option>
                    </select>
                  </label>
                  {!config.items.length && <p>先在「共享道具」新建或接入道具。</p>}
                  {config.items.length > 0 && <button type="button" aria-haspopup="dialog"
                    onClick={event => openReuse("sequence", event.currentTarget)}>按阶段编排出示</button>}
                  {routeChoices.length > 8 && (
                    <label>
                      搜索道具或分类
                      <input
                        type="search"
                        aria-label="搜索道具或分类"
                        value={routeSearch}
                        onChange={(event) => setRouteSearch(event.target.value)}
                      />
                    </label>
                  )}
                  {routeChoices
                    .filter((choice) =>
                      [choice.heading, ...(choice.details ?? [])].join(" ").includes(routeSearch.trim()),
                    )
                    .map((choice) => {
                      const key = itemCommandRouteKey(choice.initial);
                      const route = routes.find((row) => itemCommandRouteKey(row) === key);
                      const position = route?.categoryId ? categoryIndex.get(route.categoryId) : undefined;
                      return (
                        <div className="item-command-route" key={key}>
                          <label>
                            <input
                              type="checkbox"
                              checked={!!route}
                              aria-label={choice.details ? "按分类接受 " + choice.name : choice.name}
                              onChange={(event) =>
                                setRoutes(
                                  event.target.checked
                                    ? [...routes, choice.initial]
                                    : routes.filter((row) => itemCommandRouteKey(row) !== key),
                                )
                              }
                            />
                            <span className="item-route-name">
                              {choice.heading}
                              {choice.profile && <small> · 人物档案</small>}
                              {choice.details && (
                                <small title={choice.details.join("、")}>
                                  {choice.details.length
                                    ? " · " + choice.details.length + " 件道具"
                                    : " · 尚无道具归类"}
                                </small>
                              )}
                            </span>
                          </label>
                          {route && !route.outcomes && (
                            <>
                              <select
                                aria-label={choice.heading + "的回应"}
                                value={route.targetSceneId}
                                onChange={(e) => editRoute(key, { targetSceneId: e.target.value })}
                              >
                                <option value="">
                                  {command.lines?.length ? "停在原句／沿用选项去向" : "沿用各选项原去向"}
                                </option>
                                {project.scenes.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.title}
                                  </option>
                                ))}
                              </select>
                              {!choice.profile && <ItemCostField cost={route} label={choice.heading}
                                onChange={next => setRoutes(routes.map(row => row === route ? next : row))} />}
                            </>
                          )}
                          {route && (
                            <button
                              type="button"
                              aria-haspopup="dialog"
                              aria-label={choice.heading + "的使用结果"}
                              onClick={(event) => {
                                outcomeTrigger.current = event.currentTarget;
                                setOutcomeItem(key);
                              }}
                            >
                              {route.outcomes ? `${route.outcomes.length} 条使用结果` : "设置使用结果"}
                            </button>
                          )}
                          {route?.categoryId && position !== undefined && categoryIndex.size > 1 && (
                            <div className="item-route-priority">
                              <button
                                type="button"
                                disabled={position === 0}
                                aria-label={"提高 " + choice.name + " 优先级"}
                                onClick={() => moveCategory(route.categoryId!, -1)}
                              >
                                前移
                              </button>
                              <button
                                type="button"
                                disabled={position + 1 === categoryIndex.size}
                                aria-label={"降低 " + choice.name + " 优先级"}
                                onClick={() => moveCategory(route.categoryId!, 1)}
                              >
                                后移
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </>
              )}
              <button
                className="item-command-remove"
                onClick={() => {
                  setConfig({ ...config, commands: commands.filter((c) => c.id !== active) });
                  setActive(commands.find((c) => c.id !== active)?.id ?? "");
                  setNotice("");
                }}
              >
                移除命令并恢复原选项
              </button>
            </>
          )}
        </section>
      </div>
      {reuseDialog === "migration" && (
        <CaseCommandMigrationDialog
          project={workingProject}
          config={config}
          chapterId={chapter}
          onClose={closeReuse}
          onApply={(draft) => {
            setConfig({
              ...config,
              items: draft.items,
              sources: draft.sources,
              commands: [...commands, draft.command],
            });
            setActive(draft.command.id);
            setNotice("");
            closeReuse();
          }}
        />
      )}
      {reuseDialog === "import" && (
        <ItemCommandImportDialog
          project={workingProject}
          config={config}
          reader={draftReader}
          onApply={adoptImport}
          onClose={closeReuse}
        />
      )}
      {reuseDialog === "rehearse" && command && (
        <ItemRehearsalDialog project={workingProject} config={config} command={command} onClose={closeReuse} />
      )}
      {reuseDialog === "sequence" && command && (
        <ItemSequenceDialog label={activeTarget ? command.label + " · " + activeTarget.label : command.label}
          project={workingProject} inventory={config} routes={routes} onLine={!!command.lines?.length}
          onClose={closeReuse} onApply={(generated, variable) => {
            setRoutes(mergeItemSequenceRoutes(routes, generated));
            if (variable) setImportedVariables(current => [...current, variable]);
            closeReuse();
          }}/>
      )}
      {reuseDialog === "scene-feedback" && command && (
        <ItemSceneFeedbackDialog
          label={command.label}
          project={workingProject}
          reader={draftReader}
          initial={command.sceneFeedback ?? []}
          onClose={closeReuse}
          onApply={(sceneFeedback) => {
            patch({ sceneFeedback });
            closeReuse();
          }}
        />
      )}
      {reuseDialog === "book" && command && (
        <ItemBookAppearanceDialog
          project={workingProject}
          items={config.items}
          categories={categories}
          command={command}
          current={command.book}
          inherited={config.book}
          archiveClockId={config.archiveClockId}
          clockVariables={sharedItemClockVariables(workingProject, config)}
          reader={draftReader}
          onClose={closeReuse}
          onApply={(book) => {
            if (book) patch({ book });
            else
              setConfig({
                ...config,
                commands: commands.map((row) => {
                  if (row.id !== command.id) return row;
                  const { book: _previous, ...rest } = row;
                  return rest;
                }),
              });
            closeReuse();
          }}
        />
      )}
      {targetsOpen && command && (
        <ItemTargetsDialog project={project} initial={targets} onApply={applyTargets} onClose={closeTargets} />
      )}
      {editingRoute && command && (
        <ItemOutcomeDialog
          project={workingProject}
          reader={draftReader}
          origin={command.lines?.[0] ?? command.origins[0]}
          items={config.items}
          route={editingRoute}
          itemName={editingName ?? "道具"}
          onLine={!!command.lines?.length}
          onApply={setOutcomes}
          onClose={closeOutcomes}
        />
      )}
    </WorkspaceDialog>
  );
}
