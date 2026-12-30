import { useMemo, useState } from "react";
import {
  commandOriginKey,
  itemCommandRoutesForTarget,
  itemOutcomeMatches,
  itemDurabilityVariableId,
  sharedItemDurability,
  sharedItemHolding,
  type CanonicalProject,
  type ItemCommand,
  type SharedInventory,
} from "@world-studio/project-domain";
import { type RuntimeScalar } from "@world-studio/runtime";
import { prepareItemRehearsal, rehearseItemCommand } from "./item-command-rehearsal";
import { rehearsalAnchors } from "./item-command-authoring";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/item-rule-reuse.css";

const lineKey = (line: { sceneId: string; stepId: string }) => JSON.stringify([line.sceneId, line.stepId]);
const format = (value: unknown) => (value === true ? "是" : value === false ? "否" : String(value ?? "—"));
export function ItemRehearsalDialog({
  project,
  config,
  command,
  onClose,
}: {
  project: CanonicalProject;
  config: SharedInventory;
  command: ItemCommand;
  onClose: () => void;
}) {
  const prepared = useMemo(() => {
    try {
      return { program: prepareItemRehearsal(project, config, command), error: "" };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [project, config, command]);
  const anchors = rehearsalAnchors(project).filter((anchor) =>
    anchor.optionId
      ? command.origins.some((row) => commandOriginKey(row) === anchor.key)
      : command.lines?.some((row) => lineKey(row) === anchor.key),
  );
  const [anchorKey, setAnchor] = useState(anchors[0]?.key ?? "");
  const [targetId, setTarget] = useState(command.targets?.[0]?.id ?? "");
  const [itemId, setItem] = useState("");
  const [overrides, setOverrides] = useState<Record<string, RuntimeScalar>>({});
  const [extra, setExtra] = useState<string[]>([]);
  const anchor = anchors.find((row) => row.key === anchorKey);
  const target = command.targets?.find((row) => row.id === targetId);
  const routes = itemCommandRoutesForTarget(command, config.items, target?.id);
  const item = config.items.find(
    (row) => row.id === (itemId || routes.keys().next().value || config.items[0]?.id),
  );
  const route = item && routes.get(item.id);
  const defaults = prepared.program?.variableLifecycle?.variables ?? [];
  const labels = new Map(project.variables.variables.map((variable) => [variable.id, variable.name]));
  for (const row of config.items) {
    labels.set(row.stock, row.name + " · 持有");
    if (row.discoveryId) labels.set(row.discoveryId, row.name + " · 曾经取得");
    if (row.durability) labels.set(itemDurabilityVariableId(row.stock), row.name + " · " + row.durability.label);
  }
  const variableIds = new Set([
    ...extra,
    ...(route?.outcomes ?? []).flatMap((outcome) => [
      ...(outcome.onceVariableId ? [outcome.onceVariableId] : []),
      ...outcome.conditions.map((row) => row.variableId),
      ...outcome.effects.flatMap((effect) => (effect.kind === "set" || effect.kind === "add" ? [effect.variableId] : [])),
    ]),
  ]);
  const inputs = defaults.filter((row) => variableIds.has(row.id) && row.id !== item?.stock);
  const values = item
    ? {
        [item.stock]: Math.max(Number(defaults.find((row) => row.id === item.stock)?.defaultValue ?? 0), 1),
        ...overrides,
      }
    : { ...overrides };
  let preview: ReturnType<typeof rehearseItemCommand> | undefined,
    previewError = "";
  if (prepared.program && anchor && item) {
    try {
      preview = rehearseItemCommand(prepared.program, anchor, command.id, item.id, target?.id, values);
    } catch (error) {
      previewError = error instanceof Error ? error.message : String(error);
    }
  }
  const plan = preview?.plan;
  const before = preview?.before ?? {};
  const durability = item && sharedItemDurability(item, before);
  const matched =
    route?.outcomes?.flatMap((outcome, index) => (itemOutcomeMatches(outcome, before, durability?.value) ? [index] : [])) ?? [];
  const overlaps = matched.filter((index) => route?.outcomes?.[index]?.conditions.length);
  const winner = matched[0];
  const changes = plan && [
    ...new Set([
      ...(item ? [item.stock] : []),
      ...Object.keys(plan.variables).filter((id) => before[id] !== plan.variables[id]),
    ]),
  ];
  function edit(id: string, value: RuntimeScalar) {
    setOverrides((previous) => ({ ...previous, [id]: value }));
  }
  return (
    <WorkspaceDialog
      title="试演道具命令"
      location={command.label}
      className="item-reuse-dialog"
      onClose={onClose}
      footer={
        <footer className="item-reuse-footer">
          <button type="button" onClick={onClose}>
            关闭试演
          </button>
        </footer>
      }
    >
      <div className="item-reuse-grid">
        <section aria-label="试演状态">
          <h3>试演状态</h3>
          <label>
            剧情入口
            <select
              aria-label="试演剧情入口"
              value={anchorKey}
              onChange={(event) => setAnchor(event.target.value)}
            >
              {!anchors.length && <option value="">先绑定一句台词或选项</option>}
              {anchors.map((row) => (
                <option key={row.key} value={row.key}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          {!!command.targets?.length && (
            <label>
              使用对象
              <select
                aria-label="试演对象"
                value={targetId}
                onChange={(event) => {
                  setTarget(event.target.value);
                  setItem("");
                }}
              >
                {command.targets.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            使用道具
            <select
              aria-label="试演道具"
              value={item?.id ?? ""}
              onChange={(event) => setItem(event.target.value)}
            >
              {!item && <option value="">先添加道具</option>}
              {config.items.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                  {routes.has(row.id) ? "" : " · 不适用"}
                </option>
              ))}
            </select>
          </label>
          {item && (
            <label>
              {item.caseKey ? "证物状态" : "持有数量"}
              {item.caseKey ? (
                <select
                  aria-label="试演数量"
                  value={Number(values[item.stock])}
                  onChange={(event) => edit(item.stock, Number(event.target.value))}
                >
                  <option value={0}>未取得</option>
                  <option value={1}>持有</option>
                  <option value={2}>已核实</option>
                </select>
              ) : (
                <input
                  aria-label="试演数量"
                  type="number"
                  min={0}
                  max={item.limit}
                  value={Number(values[item.stock])}
                  onChange={(event) =>
                    edit(item.stock, Math.max(0, Math.min(item.limit, Math.trunc(Number(event.target.value)))))
                  }
                />
              )}
            </label>
          )}
          {item?.durability && <label>
            {item.durability.label}
            <input type="number" aria-label="试演耐久" min={0} max={item.durability.maximum}
              value={sharedItemDurability(item, overrides)?.value ?? 0}
              onChange={(event) => edit(itemDurabilityVariableId(item.stock), Math.max(0, Math.min(item.durability!.maximum, Math.trunc(Number(event.target.value)))))} />
          </label>}
          {inputs.map((row) => {
            const value = overrides[row.id] ?? row.defaultValue;
            const name = String(labels.get(row.id) ?? row.id);
            return (
              <label key={row.id}>
                {name}
                {typeof value === "boolean" ? (
                  <select
                    aria-label={"试演变量 " + name}
                    value={String(value)}
                    onChange={(event) => edit(row.id, event.target.value === "true")}
                  >
                    <option value="false">否</option>
                    <option value="true">是</option>
                  </select>
                ) : (
                  <input
                    aria-label={"试演变量 " + name}
                    type={typeof value === "number" ? "number" : "text"}
                    value={typeof value === "number" ? value : String(value ?? "")}
                    onChange={(event) =>
                      edit(row.id, typeof value === "number" ? Number(event.target.value) : event.target.value)
                    }
                  />
                )}
              </label>
            );
          })}
          <label>
            附加状态变量
            <select value="" onChange={(event) => setExtra((rows) => [...rows, event.target.value])}>
              <option value="" disabled>
                用于检查选项可见条件或填入其他状态
              </option>
              {defaults
                .filter((row) => row.id !== item?.stock && !variableIds.has(row.id))
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {String(labels.get(row.id) ?? row.id)}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setOverrides({});
              setExtra([]);
            }}
          >
            恢复初始试演值
          </button>
        </section>
        <section className="item-reuse-result" aria-label="试演结果" aria-live="polite">
          <h3>试演结果</h3>
          {plan && item && changes ? (
            <>
              <p>
                <strong>
                  {winner === undefined
                    ? "命中基础回应"
                    : route?.outcomes?.[winner]?.conditions.length
                      ? "命中结果 " + (winner + 1)
                      : "命中其他情况"}
                </strong>
              </p>
              {target && route && <p>采用{target.routes.includes(route) ? "「" + target.label + "」的规则" : "通用规则"}</p>}
              {route?.categoryId && (
                <p>匹配分类 · {config.categories?.find((row) => row.id === route.categoryId)?.name}</p>
              )}
              {overlaps.length > 1 && (
                <p role="status">
                  结果 {overlaps.map((index) => index + 1).join("、")} 同时满足，按优先级采用第 {winner! + 1}{" "}
                  条。
                </p>
              )}
              <p>
                {plan.consume ? "交付 " + plan.consumedQuantity + " 件" : "保留道具"} ·{" "}
                {plan.target
                  ? "进入「" +
                    (project.scenes.find((row) => row.id === plan.target)?.title ?? plan.target) +
                    "」"
                  : "停在当前处"}
              </p>
              {plan.feedbackLook?.title && <p><strong>{plan.feedbackLook.title}</strong></p>}
              {plan.feedback && <p>{plan.feedback}</p>}
              <table>
                <thead>
                  <tr>
                    <th>项目</th>
                    <th>使用前</th>
                    <th>使用后</th>
                  </tr>
                </thead>
                <tbody>
                  {changes.map((id) => (
                    <tr key={id}>
                      <th>{String(labels.get(id) ?? id)}</th>
                      <td>
                        {id === item.stock ? sharedItemHolding(item, before).quantity : format(before[id])}
                      </td>
                      <td>
                        {id === item.stock
                          ? sharedItemHolding(item, plan.variables).quantity
                          : format(plan.variables[id])}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p>
              {prepared.error ||
                previewError ||
                preview?.unavailable || preview?.problem ||
                (item && !route
                  ? "此对象不接受所选道具。"
                  : item && Number(values[item.stock]) === 0
                    ? "当前没有持有这件道具。"
                    : "当前状态下无法确认。")}
            </p>
          )}
          <small>这里使用临时状态。回应场景名称用于核对去向。</small>
        </section>
      </div>
    </WorkspaceDialog>
  );
}
