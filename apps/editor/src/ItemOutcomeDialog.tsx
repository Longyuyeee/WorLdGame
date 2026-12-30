import { useRef, useState } from "react";
import {
  createStableId, createVariableEntity, type JsonObject,
  itemOutcomeProblem,
  itemArchiveNoteLimit,
  itemDurabilityMax,
  itemDurabilityVariableId,
  selectedItemDurability,
  type CanonicalProject,
  type ItemCommandRoute,
  type ItemComparison,
  type ItemOutcome,
  type ItemUseEffect,
  type SharedItem,
} from "@world-studio/project-domain";
import { ItemRuleScalarField as ScalarField, itemRuleComparisons } from "./ItemRuleValues";
import { ItemCostField } from "./ItemCostField";
import { withImportedRuleVariables } from "./item-command-package";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { ItemFeedbackDialog } from "./ItemFeedbackDialogs";
import type { ItemFeedbackStageLocation } from "./ItemFeedbackStageSettings";
import type { AssetLibraryReader } from "./asset-library-card";
import "./styles/item-outcome-dialog.css";

const compares = itemRuleComparisons;
type Variable = { id: string; name: string; type: "number" | "boolean" | "string" };
const initial = (variable?: Variable) =>
  variable?.type === "boolean" ? false : variable?.type === "number" ? 0 : "";
export function ItemOutcomeDialog({
  project,
  reader,
  origin,
  items,
  route,
  itemName,
  onLine,
  onApply,
  onClose,
}: {
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  origin?: ItemFeedbackStageLocation | undefined;
  items: readonly SharedItem[];
  route: ItemCommandRoute;
  itemName: string;
  onLine: boolean;
  onApply: (outcomes: ItemOutcome[] | undefined, variables?: JsonObject[]) => void;
  onClose: () => void;
}) {
  const fallback: ItemOutcome = {
    conditions: [],
    effects: [],
    consume: route.consume,
    ...(route.consumeQuantity !== undefined ? { consumeQuantity: route.consumeQuantity } : {}),
    destination: route.targetSceneId ? "scene" : onLine ? "stay" : "option",
    targetSceneId: route.targetSceneId,
    feedback: "",
  };
  const [outcomes, setOutcomes] = useState(route.outcomes ?? [fallback]);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const feedbackTrigger = useRef<HTMLButtonElement>(null);
  function closeFeedback() {
    setFeedbackOpen(false);
    requestAnimationFrame(() => feedbackTrigger.current?.focus({ preventScroll: true }));
  }
  const active = outcomes[index]!;
  const presentingProfile = items.some(item => item.id === route.itemId && !!item.profile);
  const hasDurability = items.some((item) => item.durability && (route.categoryId ? item.categoryIds?.includes(route.categoryId) : item.id === route.itemId));
  const internal = new Set(items.map((item) => itemDurabilityVariableId(item.stock)));
  const projectVariables: Variable[] = project.variables.variables.flatMap((variable) => {
    const { id, name, type } = variable;
    return typeof id === "string" && !internal.has(id) && ["number", "boolean", "string"].includes(String(type))
      ? [{ id, name: String(name ?? id), type: type as Variable["type"] }]
      : [];
  });
  const variables: Variable[] = hasDurability ? [{ id: selectedItemDurability, name: "选中道具的当前耐久", type: "number" }, ...projectVariables] : projectVariables;
  const writable = projectVariables.filter(
    (variable) => !items.some((item) => [item.stock, item.discoveryId, item.archivedVerificationId, item.archiveHistoryId].includes(variable.id)),
  );
  const [created, setCreated] = useState<JsonObject[]>([]);
  const used = created.filter(v => outcomes.some(o => o.onceVariableId === v.id));
  const switches = writable.filter(v => v.type === "boolean" &&
    project.variables.variables.some(row => row.id === v.id && row.scope === "story"));
  function replaceActive(next: ItemOutcome) {
    setOutcomes(rows => rows.map((row, i) => i === index ? next : row));
    setError("");
  }
  function mark(id: string) {
    const { onceVariableId: _previous, ...row } = active;
    replaceActive(id ? { ...row, onceVariableId: id } : row);
  }
  const numeric = writable.filter((variable) => variable.type === "number");
  const modify = (
    patch: Partial<
      Pick<ItemOutcome, "conditions" | "effects" | "consume" | "destination" | "targetSceneId" | "feedback" | "archiveNote">
    >,
  ) => {
    setOutcomes((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setError("");
  };
  function showVariables(
    rows: readonly Variable[],
    currentId: string,
    label: string,
    change: (variable: Variable) => void,
  ) {
    return (
      <select
        aria-label={label}
        value={currentId}
        onChange={(event) => {
          const variable = rows.find((row) => row.id === event.target.value);
          if (variable) change(variable);
        }}
      >
        {!rows.some((row) => row.id === currentId) && <option value={currentId}>请选择变量</option>}
        {rows.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name}
          </option>
        ))}
      </select>
    );
  }
  function addResult() {
    const variable = variables[0];
    if (!variable) return;
    const next: ItemOutcome = {
      ...fallback,
      conditions: [{ variableId: variable.id, compare: "eq", value: initial(variable) }],
    };
    setOutcomes([...outcomes.slice(0, -1), next, outcomes.at(-1)!]);
    setIndex(outcomes.length - 1);
    setError("");
  }
  function move(direction: -1 | 1) {
    const next = [...outcomes],
      to = index + direction;
    [next[index], next[to]] = [next[to]!, next[index]!];
    setOutcomes(next);
    setIndex(to);
  }
  const availableEffects = { add: numeric.length > 0, set: writable.length > 0, grant: items.length > 0 };
  function starter(kind: ItemUseEffect["kind"]): ItemUseEffect {
    if (kind === "grant") return { kind, itemId: items[0]?.id ?? "", amount: 1 };
    if (kind === "durability") return { kind, amount: -1 };
    if (kind === "add") return { kind, variableId: numeric[0]?.id ?? "", value: 1 };
    return { kind, variableId: writable[0]?.id ?? "", value: initial(writable[0]) };
  }
  function modifyEffect(effectIndex: number, value: ItemUseEffect) {
    modify({ effects: active.effects.map((effect, i) => (i === effectIndex ? value : effect)) });
  }
  return (
    <WorkspaceDialog title="编辑使用结果" location={itemName} onClose={onClose} className="item-outcome-dialog"
      footer={
        <footer className="item-outcome-toolbar writer-dialog-footer">
          <span className="item-settlement-summary" role="status">
            {error || <>{active.consume ? "确认后扣 " + (active.consumeQuantity ?? 1) + " 件" : "出示后保留"}
              {active.onceVariableId ? " · 完成标记开启前可提交" : " · 不限次数"}</>}
          </span>
          {route.outcomes && (
            <button type="button" onClick={() => onApply(undefined)}>
              恢复基础回应
            </button>
          )}
          <button type="button" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="studio-primary"
            onClick={() => {
              const issue = used.some(v => !String(v.name).trim()) ? "请填写开关名称。"
                : itemOutcomeProblem(withImportedRuleVariables(project, used), items, outcomes, onLine, route);
              if (issue) setError(issue);
              else onApply(outcomes, used);
            }}
          >
            采用结果
          </button>
        </footer>
      }>
      <p>按从左到右的顺序检查条件，使用第一条匹配的结果。</p>
      <nav className="item-outcome-toolbar" aria-label="使用结果">
        {outcomes.map((row, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={index === i}
            onClick={() => {
              setIndex(i);
              setError("");
            }}
          >
            {row.conditions.length === 1
              ? `${i + 1} · ${variables.find((variable) => variable.id === row.conditions[0]!.variableId)?.name ?? "缺失变量"} ${compares[row.conditions[0]!.compare]} ${String(row.conditions[0]!.value)}`
              : row.conditions.length
                ? `${i + 1} · ${row.conditions.length} 条条件`
                : "其他情况"}
          </button>
        ))}
        <button type="button" disabled={!variables.length} onClick={addResult}>
          添加条件结果
        </button>
      </nav>
      {active.conditions.length > 0 && (
        <section className="item-outcome-group" aria-label="命中条件">
          <h3>同时满足这些条件</h3>
          {active.conditions.map((condition, i) => {
            const replace = (value: typeof condition) =>
              modify({ conditions: active.conditions.map((row, j) => (j === i ? value : row)) });
            return (
              <div className="item-outcome-row" key={i}>
                {showVariables(variables, condition.variableId, `条件 ${i + 1} 的变量`, (variable) =>
                  replace({ variableId: variable.id, compare: "eq", value: initial(variable) }),
                )}
                <select
                  aria-label={`条件 ${i + 1} 的比较方式`}
                  value={condition.compare}
                  onChange={(event) => replace({ ...condition, compare: event.target.value as ItemComparison })}
                >
                  {(Object.keys(compares) as ItemComparison[])
                    .filter((key) => typeof condition.value === "number" || ["eq", "ne"].includes(key))
                    .map((key) => (
                      <option key={key} value={key}>
                        {compares[key]}
                      </option>
                    ))}
                </select>
                <ScalarField
                  label={`条件 ${i + 1} 的值`}
                  value={condition.value}
                  onChange={(value) => replace({ ...condition, value })}
                />
                <button
                  type="button"
                  disabled={active.conditions.length === 1}
                  onClick={() => modify({ conditions: active.conditions.filter((_, j) => i !== j) })}
                >
                  移除条件
                </button>
              </div>
            );
          })}
          <div className="item-outcome-toolbar">
            <button
              type="button"
              onClick={() => modify({ conditions: [...active.conditions, { ...active.conditions[0]! }] })}
            >
              再加条件
            </button>
            <button type="button" disabled={index === 0} onClick={() => move(-1)}>
              提高优先级
            </button>
            <button type="button" disabled={index >= outcomes.length - 2} onClick={() => move(1)}>
              降低优先级
            </button>
            <button
              type="button"
              onClick={() => {
                setOutcomes(outcomes.filter((_, i) => i !== index));
                setIndex(Math.max(0, index - 1));
                setError("");
              }}
            >
              删除此结果
            </button>
          </div>
        </section>
      )}
      <section className="item-outcome-group" aria-label="结果效果">
        <h3>命中后的效果</h3>
        <div className="item-settlement">
          {!presentingProfile && <ItemCostField cost={active} label="" onChange={replaceActive} />}
          <div className="item-marker-field">
            <label>完成标记
              <select value={active.onceVariableId ?? ""} aria-label="完成标记" onChange={e => mark(e.target.value)}>
                <option value="">不限次数</option>
                {[...switches, ...created].map(v => <option key={String(v.id)} value={String(v.id)}>{String(v.name)}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => {
              const id = createStableId("item_done", crypto.randomUUID());
              const name = itemName + "已完成 " + (created.length + 1);
              setCreated([...created, createVariableEntity(id, name, "boolean", false, "story")]);
              mark(id);
            }}>新建开关</button>
            {created.filter(v => v.id === active.onceVariableId).map(v =>
              <label key={String(v.id)}>开关名称
                <input value={String(v.name)} onChange={e => {
                  setCreated(created.map(row => row === v ? { ...row, name: e.target.value } : row));
                  setError("");
                }} />
              </label>)}
          </div>
          <small>成功后自动开启。共用同一个标记的规则只能完成一次，关闭开关后可再次提交。</small>
        </div>
        {active.effects.map((effect, i) => (
          <div className="item-outcome-row" key={i}>
            <select
              aria-label={`效果 ${i + 1} 的类型`}
              value={effect.kind}
              onChange={(event) => modifyEffect(i, starter(event.target.value as ItemUseEffect["kind"]))}
            >
              <option value="add" disabled={!availableEffects.add}>
                增加或减少数值
              </option>
              <option value="set" disabled={!availableEffects.set}>
                设置变量
              </option>
              <option value="grant" disabled={!availableEffects.grant}>
                给予道具
              </option>
              {hasDurability && <option value="durability">调整选中道具的耐久</option>}
            </select>
            {effect.kind === "grant" ? (
              <>
                <select
                  aria-label={`效果 ${i + 1} 给予的道具`}
                  value={effect.itemId}
                  onChange={(event) => modifyEffect(i, { ...effect, itemId: event.target.value })}
                >
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <label>
                  数量
                  <input
                    type="number"
                    aria-label={`效果 ${i + 1} 发放数量`}
                    min={1}
                    max={items.find((item) => item.id === effect.itemId)?.limit}
                    value={effect.amount}
                    onChange={(event) => modifyEffect(i, { ...effect, amount: Number(event.target.value) })}
                  />
                </label>
              </>
            ) : effect.kind === "durability" ? (
              <label>变化量<input type="number" aria-label={`效果 ${i + 1} 耐久变化量`} min={-itemDurabilityMax} max={itemDurabilityMax}
                value={effect.amount} onChange={(event) => modifyEffect(i, { ...effect, amount: Number(event.target.value) })} /></label>
            ) : (
              <>
                {showVariables(
                  effect.kind === "add" ? numeric : writable,
                  effect.variableId,
                  `效果 ${i + 1} 的变量`,
                  (variable) =>
                    modifyEffect(
                      i,
                      effect.kind === "add"
                        ? { ...effect, variableId: variable.id }
                        : { ...effect, variableId: variable.id, value: initial(variable) },
                    ),
                )}
                {effect.kind === "add" ? (
                  <>
                    <label>
                      变化量
                      <input
                        type="number"
                        aria-label={`效果 ${i + 1} 变化量`}
                        value={effect.value}
                        onChange={(event) => modifyEffect(i, { ...effect, value: Number(event.target.value) })}
                      />
                    </label>
                    {(["min", "max"] as const).map((key) => (
                      <label key={key}>
                        {key === "min" ? "下限" : "上限"}
                        <input
                          type="number"
                          aria-label={`效果 ${i + 1} ${key === "min" ? "下限" : "上限"}`}
                          value={effect[key] ?? ""}
                          onChange={(event) => {
                            const result = { ...effect };
                            if (event.target.value === "") delete result[key];
                            else result[key] = Number(event.target.value);
                            modifyEffect(i, result);
                          }}
                        />
                      </label>
                    ))}
                  </>
                ) : (
                  <ScalarField
                    label={`效果 ${i + 1} 的值`}
                    value={effect.value}
                    onChange={(value) => modifyEffect(i, { ...effect, value })}
                  />
                )}
              </>
            )}
            <button type="button" onClick={() => modify({ effects: active.effects.filter((_, j) => i !== j) })}>
              移除效果
            </button>
          </div>
        ))}
        <div className="item-outcome-toolbar">
          {(
            [
              ["add", "添加数值效果"],
              ["set", "添加变量效果"],
              ["grant", "添加道具奖励"],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              disabled={!availableEffects[kind]}
              onClick={() => modify({ effects: [...active.effects, starter(kind)] })}
            >
              {label}
            </button>
          ))}
          {hasDurability && <button type="button" onClick={() => modify({ effects: [...active.effects, starter("durability")] })}>
            添加耐久变化
          </button>}
        </div>
      </section>
      <section className="item-outcome-group" aria-label="结果去向">
        <label>
          继续方式
          <select
            aria-label="继续方式"
            value={active.destination}
            onChange={(event) => modify({ destination: event.target.value as ItemOutcome["destination"] })}
          >
            <option value="stay">停在当前处</option>
            {!onLine && <option value="option">沿用原选项去向</option>}
            <option value="scene">跳到回应场景</option>
          </select>
        </label>
        {active.destination === "scene" && (
          <label>
            回应场景
            <select
              aria-label="回应场景"
              value={active.targetSceneId}
              onChange={(event) => modify({ targetSceneId: event.target.value })}
            >
              <option value="">请选择场景</option>
              {project.scenes.map((scene) => (
                <option key={scene.id} value={scene.id}>
                  {scene.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          玩家反馈
          <input
            aria-label="玩家反馈"
            value={active.feedback}
            maxLength={220}
            onChange={(event) => modify({ feedback: event.target.value })}
          />
        </label>
        <label>本结果的档案说明（可留空）<input aria-label="本结果的档案说明" maxLength={itemArchiveNoteLimit}
          placeholder="沿用命令的提交档案说明" value={active.archiveNote ?? ""}
          onChange={(event) => modify({ archiveNote: event.target.value })} /></label>
        <button
          ref={feedbackTrigger}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setFeedbackOpen(true)}
        >
          设置反馈演出
        </button>
        {active.feedbackLook && (
          <small>已设置反馈样式{active.feedbackLook.title ? " · " + active.feedbackLook.title : ""}</small>
        )}
        {active.feedbackStage && <small>已设置 {active.feedbackStage.cues.length} 项舞台动作</small>}
      </section>
      {feedbackOpen && (
        <ItemFeedbackDialog
          location={itemName + " · 使用结果 " + (index + 1)}
          previewItem={items.find(item => route.categoryId ? item.categoryIds?.includes(route.categoryId) : item.id === route.itemId)}
          initial={{ message: active.feedback, look: active.feedbackLook, stage: active.feedbackStage }}
          project={project}
          reader={reader}
          previewLocation={active.destination === "scene" ? { sceneId: active.targetSceneId } : origin}
          onClose={closeFeedback}
          onApply={(cue) => {
            setOutcomes((rows) =>
              rows.map((row, n) => {
                if (n !== index) return row;
                const { feedbackLook: _look, feedbackStage: _stage, ...rest } = row;
                return { ...rest, feedback: cue.message, ...(cue.look ? { feedbackLook: cue.look } : {}),
                  ...(cue.stage ? { feedbackStage: cue.stage } : {}) };
              }),
            );
            setError("");
            closeFeedback();
          }}
        />
      )}
    </WorkspaceDialog>
  );
}
