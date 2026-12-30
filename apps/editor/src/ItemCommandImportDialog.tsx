import { useEffect, useMemo, useRef, useState } from "react";
import {
  commandOriginKey,
  itemFeedbackStageAssetOptions,
  sharedItemInspectionPoints,
  webPlayerCoverAssets,
  type CanonicalProject,
  type SharedInventory,
} from "@world-studio/project-domain";
import { rehearsalAnchors } from "./item-command-authoring";
import type { AssetLibraryReader } from "./asset-library-card";
import {
  buttonPositions,
  defaultRuleButtonPlacement,
  placePackagedButton,
  type RuleButtonPlacement,
} from "./item-command-button-look";
import { LAYOUT_VARIABLE_TYPE_LABELS } from "./layout-interaction-reuse";
import { ItemCommandButtonPreview } from "./ItemCommandButtonPreview";
import {
  newReference,
  readItemCommandPackage,
  referenceKey,
  ruleItemCandidates,
  type ItemRuleReference,
} from "./item-command-package";
import {
  alreadyGrantsAtRuleAnchor,
  emptyDependencyChoices,
  inspectionViewArtKey,
  inspectionWipeArtLabels,
  noArt,
  packageArt,
  preparePortableItemCommand,
  readPortableItemCommand,
  ruleAcquisitionAnchors,
  ruleReadingButtons,
  ruleWithoutDependencies,
  RULE_ARCHIVE_LIMIT,
  type PortableItemCommand,
  type PortableItemCommandPlan,
} from "./item-command-portability";
import { readAssetFile } from "./asset-file-import";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/item-rule-reuse.css";

const groups = [
  ["line", "对白与旁白"],
  ["choice", "剧情选项"],
  ["item", "道具"],
  ["category", "分类"],
  ["variable", "变量"],
  ["character", "角色"],
  ["scene", "回应场景"],
  ["stage-asset", "反馈演出素材"],
] as const;
const groupLabels = {
  line: "语句",
  choice: "选项",
  item: "道具",
  category: "分类",
  variable: "变量",
  character: "角色",
  scene: "场景",
  "stage-asset": "演出素材",
};
const types = { number: "数值", boolean: "布尔", string: "文字" };
const scopes = { story: "本局", chapter: "本章", scene: "本场", meta: "作品进度" };
export function ItemCommandImportDialog({
  project,
  config,
  reader,
  onApply,
  onClose,
}: {
  project: CanonicalProject;
  config: SharedInventory;
  reader: AssetLibraryReader | null;
  onApply: (plan: PortableItemCommandPlan) => void;
  onClose: () => void;
}) {
  const [bundle, setBundle] = useState<PortableItemCommand>();
  const [dependencies, setDependencies] = useState(emptyDependencyChoices);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const fileRead = useRef<AbortController | undefined>(undefined);
  const [reading, setReading] = useState(false);
  const [showButtonPreview, setShowButtonPreview] = useState(false);
  const previewTrigger = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");
  useEffect(() => () => fileRead.current?.abort(), []);
  const occupied = new Set(
    (config.commands ?? []).flatMap((command) => [
      ...command.origins.map(commandOriginKey),
      ...(command.lines ?? []).map((line) => JSON.stringify([line.sceneId, line.stepId])),
    ]),
  );
  const anchors = rehearsalAnchors(project).filter((anchor) => !occupied.has(anchor.key));
  const acquisitionAnchors = useMemo(() => ruleAcquisitionAnchors(project), [project]);
  const buttons = useMemo(() => ruleReadingButtons(project), [project]);
  const images = useMemo(() => webPlayerCoverAssets(project), [project]);
  const existingInventory = useMemo(() => ruleItemCandidates(project, config), [project, config]);
  const references = bundle?.rule.references;
  const inspectionConditions = new Set(references?.flatMap(ref =>
    ref.kind === "item" && choices[referenceKey(ref)] === newReference
      ? sharedItemInspectionPoints(ref).map(point => point.visibleAfterFlag)
      : []));
  const plan = useMemo(() => {
    if (!bundle) return null;
    try {
      return {
        value: preparePortableItemCommand(
          bundle,
          project,
          config,
          choices,
          dependencies,
          (prefix) => prefix + crypto.randomUUID().replaceAll("-", ""),
        ),
        issue: "",
      };
    } catch (reason) {
      return { issue: reason instanceof Error ? reason.message : String(reason) };
    }
  }, [bundle, project, config, choices, dependencies]);
  async function chooseFile(file?: File) {
    if (!file) return;
    fileRead.current?.abort();
    const read = new AbortController();
    fileRead.current = read;
    setReading(true);
    setError("");
    setBundle(undefined);
    try {
      const zip = /\.zip$/i.test(file.name);
      const bytes = await readAssetFile(file, {
        maxBytes: RULE_ARCHIVE_LIMIT,
        signal: read.signal,
      });
      const parsed = zip
        ? await readPortableItemCommand(bytes, read.signal)
        : ruleWithoutDependencies(
            readItemCommandPackage(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
          );
      if (read.signal.aborted) return;
      setBundle(parsed);
      setDependencies(emptyDependencyChoices());
      setChoices(
        Object.fromEntries(
          parsed.rule.references.flatMap((ref) =>
            ref.kind === "category" || (ref.kind === "item" && ref.required && !ref.verified)
              ? [[referenceKey(ref), newReference]]
              : [],
          ),
        ),
      );
    } catch (reason) {
      if (read.signal.aborted) return;
      setBundle(undefined);
      setError(
        reason instanceof SyntaxError
          ? "规则包的说明文件不是有效的 JSON。"
          : reason instanceof Error
            ? reason.message
            : String(reason),
      );
    } finally {
      if (!read.signal.aborted) setReading(false);
    }
  }
  function options(ref: ItemRuleReference): { id: string; name: string }[] {
    switch (ref.kind) {
      case "item":
        return [
          ...config.items,
          ...existingInventory.map((row) => ({
            id: row.id,
            name: row.name + (row.caseKey ? " · 接入原案件库存" : " · 接入旧背包库存"),
          })),
        ];
      case "category":
        return config.categories ?? [];
      case "scene":
        return project.scenes.map((row) => ({ id: row.id, name: row.title }));
      case "stage-asset":
        return itemFeedbackStageAssetOptions(project, ref.type).map((row) => ({
          id: String(row.assetId ?? row.id), name: String(row.displayName ?? row.assetId ?? row.id),
        }));
      case "character":
        return project.characters.characters.map((row) => ({
          id: String(row.id),
          name: String(row.displayName),
        }));
      case "variable":
        return project.variables.variables
          .filter((row) => row.type === ref.type)
          .map((row) => ({
            id: String(row.id),
            name:
              String(row.name ?? row.id) +
              " · " +
              (scopes[row.scope as keyof typeof scopes] ?? String(row.scope)),
          }));
      case "line":
      case "choice":
        return anchors
          .filter((anchor) => !!anchor.optionId === (ref.kind === "choice"))
          .map((anchor) => ({ id: anchor.key, name: anchor.label }));
    }
  }
  return (
    <>
      <WorkspaceDialog
        title="导入道具命令"
        className="item-reuse-dialog"
        onClose={onClose}
        location={bundle ? bundle.rule.command.label + " · 来自 " + bundle.rule.source : project.manifest.title}
        footer={
          <footer className="item-reuse-footer">
            <button type="button" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="studio-primary"
              disabled={!plan?.value}
              onClick={() => {
                if (plan?.value) onApply(plan.value);
              }}
            >
              采用到命令草稿
            </button>
          </footer>
        }
      >
        <div className="item-reuse-grid">
          <section aria-label="对应目标作品的内容">
            <label>
              道具规则包
              <input
                aria-label="道具规则包"
                type="file"
                accept=".json,.zip,application/json,application/zip"
                onChange={(event) => {
                  void chooseFile(event.target.files?.[0]);
                }}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            {reading && <p role="status">正在读取规则包及插画…</p>}
            {references &&
              groups.map(([kind, title]) => {
                const refs = references.filter((ref) => ref.kind === kind);
                if (!refs.length) return null;
                return (
                  <div className="item-portable-list" key={kind}>
                    <h3>{title}</h3>
                    {kind === "stage-asset" && <small>选择目标作品里的素材。未对应时会跳过用到它的动作。</small>}
                    {refs.map((ref) => {
                      const key = referenceKey(ref);
                      const inspectionCondition = ref.kind === "variable" && inspectionConditions.has(ref.id);
                      const required =
                        ref.kind === "item"
                          ? ref.required
                          : ref.kind === "scene"
                            ? ref.required !== false
                            : ref.kind === "variable" ? ref.required !== false || inspectionCondition : ref.kind === "category";
                      const mayCreate =
                        ref.kind === "item" || ref.kind === "category" || ref.kind === "variable";
                      return (
                        <label key={key}>
                          <span>
                            {ref.name}
                            {ref.kind === "variable" && " · " + types[ref.type]}
                            {inspectionCondition && " · 检查点出现条件"}
                          </span>
                          {ref.kind === "variable" && ref.itemId ? (
                            <small>沿用所选道具的{ref.cell === "stock" ? "库存" : "取得记录"}</small>
                          ) : (
                            <select
                              aria-label={"对应" + groupLabels[ref.kind] + " " + ref.name}
                              value={choices[key] ?? ""}
                              onChange={(event) =>
                                setChoices((current) => ({ ...current, [key]: event.target.value }))
                              }
                            >
                              <option value="">
                                {required
                                  ? "请选择"
                                  : ref.kind === "item"
                                    ? "暂不带入"
                                    : ref.kind === "character"
                                      ? "保留为自定义对象"
                                      : "暂不绑定"}
                              </option>
                              {mayCreate && (
                                <option value={newReference}>新建{groupLabels[ref.kind]}副本</option>
                              )}
                              {options(ref).map((row) => (
                                <option key={row.id} value={row.id}>
                                  {row.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </label>
                      );
                    })}
                  </div>
                );
              })}
            {!!bundle?.sources.length && (
              <section className="item-portable-dependency" aria-label="获取来源">
                <h3>获取来源</h3>
                <p>可对应本作品的场景入口、台词或剧情选项。</p>
                {bundle.sources.map((row, index) => {
                  const ref = references?.find((ref) => ref.kind === "item" && ref.id === row.item);
                  const mapped = choices["item:" + row.item];
                  const selected = dependencies.sources[index] ?? {
                    anchor: "",
                    amount: row.amount,
                    once: row.once,
                    useCycle: !!row.rules?.cycleVariableId,
                  };
                  const targetItem =
                    config.items.find((item) => item.id === mapped) ??
                    existingInventory.find((item) => item.id === mapped);
                  const anchor = acquisitionAnchors.find((point) => point.key === selected.anchor);
                  const existing =
                    targetItem &&
                    anchor &&
                    alreadyGrantsAtRuleAnchor(project, targetItem, config.sources, anchor);
                  const update = (change: Partial<typeof selected>) =>
                    setDependencies((current) => ({
                      ...current,
                      sources: { ...current.sources, [index]: { ...selected, ...change } },
                    }));
                  return (
                    <div className="item-portable-list" key={index}>
                      <label>
                        <span>
                          {row.name}
                          <small>
                            {ref?.name} · {row.amount} 件 · {row.rules?.cycleVariableId ? "每个周期一次" : row.once ? "本局一次" : "每次触发"}
                            {!!row.rules?.conditions?.length && ` · ${row.rules.conditions.length} 条领取条件`}
                            {row.feedback && ` · ${Object.keys(row.feedback).length} 项领取反馈`}
                          </small>
                        </span>
                        <select
                          aria-label={"获取来源 " + row.name}
                          disabled={!mapped}
                          value={mapped ? selected.anchor : ""}
                          onChange={(event) => update({ anchor: event.target.value })}
                        >
                          <option value="">暂不带入</option>
                          {(
                            [
                              ["进入场景", (anchor: (typeof acquisitionAnchors)[number]) => !anchor.stepId],
                              [
                                "对白与旁白",
                                (anchor: (typeof acquisitionAnchors)[number]) =>
                                  !!anchor.stepId && !anchor.optionId,
                              ],
                              [
                                "剧情选项与调查点",
                                (anchor: (typeof acquisitionAnchors)[number]) => !!anchor.optionId,
                              ],
                            ] as const
                          ).map(([name, accepts]) => (
                            <optgroup key={name} label={name}>
                              {acquisitionAnchors.filter(accepts).map((anchor) => (
                                <option key={anchor.key} value={anchor.key}>
                                  {anchor.label}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </label>
                      {existing && <small>此处已有发放来源，将沿用原数量和领取方式。</small>}
                      {!!mapped && !!selected.anchor && !existing && (
                        <div className="item-portable-source-fields">
                          <label>
                            发放数量
                            <input
                              type="number"
                              min={1}
                              max={targetItem?.limit ?? (ref?.kind === "item" ? ref.limit : 999999)}
                              value={selected.amount || ""}
                              onChange={(event) => update({ amount: Number(event.target.value) })}
                            />
                          </label>
                          <label>
                            领取方式
                            <select
                              value={selected.useCycle ? "cycle" : selected.once ? "once" : "repeat"}
                              onChange={(event) => update({ once: event.target.value === "once", useCycle: event.target.value === "cycle" })}
                            >
                              <option value="once">本局一次</option>
                              <option value="repeat">每次触发</option>
                              {row.rules?.cycleVariableId && <option value="cycle">每个周期一次</option>}
                            </select>
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
            {!!bundle && !!Object.keys(bundle.art).length && (
              <section className="item-portable-dependency" aria-label="道具插画">
                <h3>道具插画</h3>
                {references
                  ?.flatMap((ref) => {
                    if (ref.kind !== "item") return [];
                    const hasBase = Object.hasOwn(bundle.art, ref.id);
                    const viewNames = (ref.inspectionViews ?? [])
                      .filter(view => Object.hasOwn(bundle.art, inspectionViewArtKey(ref.id, view.id)))
                      .map(view => view.label);
                    const wipeImages = inspectionWipeArtLabels(ref, bundle.art);
                    if (!hasBase && !viewNames.length && !wipeImages.length) return [];
                    const mapped = choices[referenceKey(ref)];
                    const choice = dependencies.art[ref.id] ?? (mapped === newReference ? packageArt : "");
                    const image = bundle.images.get(bundle.art[ref.id]!);
                    return [(
                      <div className="item-portable-list" key={ref.id}>
                        <label>
                          <span>
                            {ref.name}
                            <small>{image?.name}</small>
                            {!!viewNames.length && mapped === newReference && <small>包内检查视图 · {viewNames.join("、")}</small>}
                            {!!wipeImages.length && mapped === newReference && <small>包内擦拭图片 · {wipeImages.join("、")}</small>}
                          </span>
                          <select
                            aria-label={"插画 " + ref.name}
                            disabled={!mapped || (!hasBase && mapped !== newReference)}
                            value={mapped ? choice : ""}
                            onChange={(event) =>
                              setDependencies((current) => ({
                                ...current,
                                art: { ...current.art, [ref.id]: event.target.value },
                              }))
                            }
                          >
                            <option value="">
                              {mapped === newReference ? "不带入插画" : "保留本作品插画"}
                            </option>
                            <option value={packageArt}>使用包内插画</option>
                            {hasBase && mapped !== newReference && <option value={noArt}>清除插画</option>}
                            {hasBase && images.map((row) => (
                              <option key={String(row.assetId ?? row.id)} value={String(row.assetId ?? row.id)}>
                                {String(row.displayName ?? row.id)}
                              </option>
                            ))}
                          </select>
                        </label>
                        {image?.credit && <small>公开署名 · {image.credit}</small>}
                      </div>
                    )];
                  })}
              </section>
            )}
            {!!bundle?.buttons.length && (
              <section className="item-portable-dependency" aria-label="阅读页按钮">
                <h3>阅读页按钮</h3>
                <p>可沿用原入口、绑定本地按钮，或把包内外观带入阅读页。</p>
                {bundle.buttons.map((row) => {
                  const placement =
                    row.look && (dependencies.placements?.[row.id] ?? defaultRuleButtonPlacement(row.look));
                  const updatePlacement = (patch: Partial<RuleButtonPlacement>) => {
                    if (!placement) return;
                    setDependencies((current) => ({
                      ...current,
                      placements: { ...current.placements, [row.id]: { ...placement, ...patch } },
                    }));
                  };
                  return (
                    <div key={row.id} className="item-portable-list">
                      <label>
                        {row.name}
                        <select
                          aria-label={"对应阅读按钮 " + row.name}
                          value={dependencies.buttons[row.id] ?? ""}
                          onChange={(event) => {
                            const value = event.target.value;
                            setDependencies((current) => ({
                              ...current,
                              buttons: { [row.id]: value },
                              ...(value === placePackagedButton && placement
                                ? { placements: { ...current.placements, [row.id]: placement } }
                                : {}),
                            }));
                          }}
                        >
                          <option value="">沿用剧情入口</option>
                          {row.look && <option value={placePackagedButton}>带入按钮外观</option>}
                          {buttons.map((button) => (
                            <option key={button.id} value={button.id}>
                              {button.name || button.text || "阅读页按钮"}
                              {button.visibility === "desktop"
                                ? " · 仅横屏"
                                : button.visibility === "mobile"
                                  ? " · 仅手机"
                                  : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      {dependencies.buttons[row.id] === placePackagedButton && placement && row.look && (
                        <div className="item-portable-button-fields">
                          <label>
                            新按钮文字
                            <input
                              maxLength={48}
                              value={placement.text}
                              onChange={(event) => updatePlacement({ text: event.target.value })}
                            />
                          </label>
                          <div className="item-portable-source-fields">
                            <label>
                              放置位置
                              <select
                                aria-label="放置位置"
                                value={placement.position}
                                onChange={(event) =>
                                  updatePlacement({
                                    position: event.target.value as RuleButtonPlacement["position"],
                                  })
                                }
                              >
                                {Object.entries(buttonPositions).map(([id, name]) => (
                                  <option key={id} value={id}>
                                    {name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              显示设备
                              <select
                                aria-label="显示设备"
                                value={placement.device}
                                onChange={(event) =>
                                  updatePlacement({
                                    device: event.target.value as RuleButtonPlacement["device"],
                                  })
                                }
                              >
                                <option value="original">沿用原设备</option>
                                <option value="all">横屏和手机</option>
                                <option value="desktop">仅横屏</option>
                                <option value="mobile">仅手机</option>
                              </select>
                            </label>
                          </div>
                          {!!row.look.variables.length && (
                            <>
                              <label>
                                条件和变量文字
                                <select
                                  aria-label="条件和变量文字"
                                  value={placement.keepConditions ? "map" : "static"}
                                  onChange={(event) =>
                                    updatePlacement({ keepConditions: event.target.value === "map" })
                                  }
                                >
                                  <option value="static">使用静态外观</option>
                                  <option value="map">对应目标作品变量</option>
                                </select>
                              </label>
                              {placement.keepConditions &&
                                row.look.variables.map((ref) => (
                                  <label key={ref.id}>
                                    {ref.name} · {LAYOUT_VARIABLE_TYPE_LABELS[ref.type]}
                                    <select
                                      aria-label={"按钮变量 " + ref.name}
                                      value={placement.variables[ref.id] ?? ""}
                                      onChange={(event) =>
                                        updatePlacement({
                                          variables: { ...placement.variables, [ref.id]: event.target.value },
                                        })
                                      }
                                    >
                                      <option value="">请选择</option>
                                      {project.variables.variables
                                        .filter((variable) => variable.type === ref.type)
                                        .map((variable) => (
                                          <option key={String(variable.id)} value={String(variable.id)}>
                                            {String(variable.name)}
                                          </option>
                                        ))}
                                    </select>
                                  </label>
                                ))}
                            </>
                          )}
                          <small>
                            新按钮只在对应的剧情位置可用时显示。设备或条件使它无法使用时，玩家仍可走原入口。
                          </small>
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </section>
          <section className="item-reuse-result" aria-label="导入预览" aria-live="polite">
            <h3>导入预览</h3>
            {plan?.value ? (
              <>
                <p>
                  添加 1 条命令、{plan.value.createdItems} 件新道具、{plan.value.createdCategories} 个新分类和{" "}
                  {plan.value.variables.length} 个新变量。
                </p>
                <p>
                  绑定 {plan.value.command.origins.length + (plan.value.command.lines?.length ?? 0)}{" "}
                  处剧情入口。
                </p>
                {!!plan.value.emptyCategories.length && (
                  <p>暂无目录成员的分类：{plan.value.emptyCategories.join("、")}。</p>
                )}
                {plan.value.unbound > 0 && <p>{plan.value.unbound} 处原剧情入口将跳过。</p>}
                {plan.value.unboundFeedback > 0 && (
                  <p>{plan.value.unboundFeedback} 处回应反馈未对应场景，或对应后没有可播放内容，将跳过。</p>
                )}
                {plan.value.unboundStageCues > 0 && <p>{plan.value.unboundStageCues} 项舞台动作缺少已对应素材，将跳过。</p>}
                {!!bundle?.sources.length && (
                  <p>
                    添加 {plan.value.importedSources} 处获取来源
                    {plan.value.reusedSources ? "，沿用 " + plan.value.reusedSources + " 处已有来源" : ""}。
                  </p>
                )}
                {!!bundle && !!Object.keys(bundle.art).length && (
                  <p>
                    带入 {plan.value.itemArtCount} 张插画，引用 {plan.value.linkedArt} 处本地插画。
                  </p>
                )}
                {!!bundle?.buttons.length && (
                  <p>
                    {plan.value.placedButton
                      ? "新增 1 个阅读页按钮。"
                      : "绑定 " + plan.value.boundButtons + " 个阅读页按钮。"}
                  </p>
                )}
                {plan.value.previewButton && (
                  <button
                    type="button"
                    ref={previewTrigger}
                    aria-haspopup="dialog"
                    onClick={() => setShowButtonPreview(true)}
                  >
                    预览阅读页按钮
                  </button>
                )}
              </>
            ) : (
              <p>{plan?.issue || "选择规则包后，逐项对应这个作品的内容。"}</p>
            )}
            <p>复用现有道具时沿用它在本作品的分类。新道具副本会带上已对应的分类。</p>
            {references?.some(
              (ref) =>
                ref.kind === "item" &&
                ref.illustrated &&
                !Object.hasOwn(bundle?.art ?? {}, ref.id) &&
                choices[referenceKey(ref)] === newReference,
            ) && <p>有些道具副本需要在目标作品中重新选择插画。</p>}
            <small>采用只加入当前草稿。可以先试演，确认后再提交到作品。</small>
          </section>
        </div>
      </WorkspaceDialog>
      {showButtonPreview && plan?.value?.previewButton && (
        <ItemCommandButtonPreview
          project={project}
          plan={plan.value}
          reader={reader}
          onClose={() => {
            setShowButtonPreview(false);
            requestAnimationFrame(() => previewTrigger.current?.focus({ preventScroll: true }));
          }}
        />
      )}
    </>
  );
}
