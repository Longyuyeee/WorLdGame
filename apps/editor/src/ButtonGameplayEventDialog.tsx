import { useId, useMemo, useState } from "react";
import {
  WEB_LAYOUT_ACTION_LABELS, WEB_LAYOUT_ACTION_LIMIT, WEB_LAYOUT_CONDITION_OPERATORS,
  WEB_LAYOUT_EVENT_GROUP_LIMIT, WEB_LAYOUT_VARIABLE_ACTION_LABELS, isWebLayoutInteraction,
  planWebLayoutInteraction, readWebPlayerAppearance, webLayoutInteractionConditions, webLayoutInteractionOperations, webLayoutVariableValues,
  type CanonicalProject, type WebLayoutActionSequence, type WebLayoutComponent, type WebLayoutConditionGroup,
  type WebLayoutConditionRule, type WebLayoutInteraction, type WebLayoutInteractionPlan, type WebLayoutVariableAction, type WebLayoutVariableValue,
} from "@world-studio/project-domain";
import { layoutVariableReferences } from "./layout-interaction-reuse";
import { variableOptionLabels } from "./variable-option-labels";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/button-gameplay-event.css";

type Branch = "matched" | "otherwise";
const branchLabels = { matched: "条件满足", otherwise: "条件未满足" } as const;
const idle: WebLayoutActionSequence = { operations: [], then: "none" };
const displayValue = (value: WebLayoutVariableValue | undefined) =>
  value === undefined ? "缺失" : value === true ? "是" : value === false ? "否" : value === "" ? "空文本" : String(value);

function ValueField({ label, value, onChange, min }: {
  label: string; value: WebLayoutVariableValue; onChange: (value: WebLayoutVariableValue) => void; min?: number | undefined;
}) {
  if (typeof value === "boolean") return <select aria-label={label} value={String(value)} onChange={event => onChange(event.target.value === "true")}>
    <option value="false">否</option><option value="true">是</option>
  </select>;
  return <input aria-label={label} type={typeof value === "number" ? "number" : "text"} step={1} min={min} maxLength={200}
    value={typeof value === "number" && !Number.isFinite(value) ? "" : value}
    onChange={event => onChange(typeof value === "number" ? event.currentTarget.valueAsNumber : event.currentTarget.value)}/>;
}

export function ButtonGameplayEventDialog({ project, component, origin, story, onClose, onApply }: {
  project: CanonicalProject; component: Pick<WebLayoutComponent, "name" | "text" | "interaction" | "navigation"> & Partial<Pick<WebLayoutComponent,"action">>;
  story?: { trigger: string; destination: string }; origin?: string | undefined;
  onClose: () => void; onApply: (interaction: WebLayoutInteraction | undefined) => void;
}) {
  const variables = project.variables.variables;
  const defaults = useMemo(() => webLayoutVariableValues(variables), [variables]);
  const labels = variableOptionLabels(variables);
  const names = Object.fromEntries(variables.map(variable => [String(variable.id), String(variable.name ?? variable.id)]));
  const availableIds = Object.keys(defaults);
  const initialRule = (id = availableIds[0] ?? ""): WebLayoutConditionRule => ({ variableId: id, operator: "eq", value: story && typeof defaults[id] === "boolean" ? true : defaults[id] ?? false });
  const pages = readWebPlayerAppearance(project)?.skin?.layout?.pages ?? [];
  const navigation = component.navigation;
  const destination = story?.destination ?? (navigation?.kind === "page" ? "打开「" + (pages.find(page => page.id === navigation.pageId)?.name ?? "目标页面") + "」"
    : navigation?.kind === "back" ? "返回上一页" : component.action ? WEB_LAYOUT_ACTION_LABELS[component.action] : "按原剧情继续");
  const existing = component.interaction;
  const [groups, setGroups] = useState<readonly WebLayoutConditionGroup[]>(() =>
    existing?.event?.groups ?? (story ? [] : availableIds.length ? [{ match: "all", rules: [initialRule()] }] : []));
  const [match, setMatch] = useState<WebLayoutConditionGroup["match"]>(existing?.event?.match ?? "all");
  const [matched, setMatched] = useState<WebLayoutActionSequence>(() => existing
    ? { then: existing.then, operations: existing.operations } : { operations: [], then: story ? "none" : "action" });
  const [otherwise, setOtherwise] = useState<WebLayoutActionSequence>(existing?.event?.otherwise ?? idle);
  const [branch, setBranch] = useState<Branch>("matched");
  const [selected, setSelected] = useState<number | null>(null);
  const [pane, setPane] = useState<"settings" | "test">("settings");
  const [temporary, setTemporary] = useState<Record<string, WebLayoutVariableValue>>({});
  const [trial, setTrial] = useState<WebLayoutInteractionPlan | null>(null);
  const settingsId = useId(), testId = useId();
  const draft: WebLayoutInteraction = story && !groups.length ? matched : { ...matched, event: { match, groups, otherwise } };
  const usedIds = new Set([...webLayoutInteractionConditions(draft), ...webLayoutInteractionOperations(draft)].map(row => row.variableId));
  const branchValue = branch === "matched" ? matched : otherwise;
  const selectedAction = selected === null ? undefined : branchValue.operations[selected];
  let problem = "";
  try {
    if (story && !groups.length && otherwise.operations.length) throw Error("未满足分支仍有动作，请恢复条件组或先移除该分支的动作。");
    if (!isWebLayoutInteraction(draft)) throw Error(groups.length ? "请填写有效的条件和动作参数。" : story ? "请添加变量动作或条件组。" : "请添加至少一组判断条件。");
    if (!matched.operations.length && matched.then === "none" && !otherwise.operations.length && otherwise.then === "none") {
      throw Error("请给至少一条分支添加动作。");
    }
    const invalid = layoutVariableReferences({ interaction: draft }, variables).find(reference => typeof defaults[reference.id] !== reference.type);
    if (invalid) throw Error("请重新选择变量「" + invalid.name + "」，它已缺失或类型已改变。");
  } catch (error) { problem = (error as Error).message; }

  const updateGroups = (value: readonly WebLayoutConditionGroup[]) => {
    setGroups(value);
    setTrial(null);
    if (story && !value.length) { setBranch("matched"); setSelected(null); }
  };
  const editGroup = (index: number, next: WebLayoutConditionGroup) =>
    updateGroups(next.rules.length ? groups.map((group, i) => i === index ? next : group) : groups.filter((_, i) => i !== index));
  const editRule = (groupAt: number, ruleAt: number, next: WebLayoutConditionRule) => {
    const group = groups[groupAt]!;
    editGroup(groupAt, { ...group, rules: group.rules.map((row, i) => i === ruleAt ? next : row) });
  };
  const updateBranch = (value: WebLayoutActionSequence) => {
    if (branch === "matched") setMatched(value); else setOtherwise(value);
    setTrial(null);
  };
  const updateActions = (operations: readonly WebLayoutVariableAction[]) => updateBranch({ ...branchValue, operations });
  const addAction = (action?: WebLayoutVariableAction) => {
    const defaultId = availableIds[0];
    if (!defaultId) return;
    updateActions([...branchValue.operations, action ?? { variableId: defaultId, operation: "set", value: defaults[defaultId]! }]);
    setSelected(branchValue.operations.length);
  };
  const actionText = (action: WebLayoutVariableAction) =>
    (names[action.variableId] ?? action.variableId) + " · " + WEB_LAYOUT_VARIABLE_ACTION_LABELS[action.operation]
    + (action.operation === "toggle" ? "" : " " + displayValue(action.value));
  const chooseVariable = (label: string, id: string, onChange: (value: string) => void) => <select aria-label={label} value={id} onChange={event => onChange(event.target.value)}>
    {!availableIds.includes(id) && <option value={id}>缺失变量 · {id}</option>}
    {availableIds.map(key => <option key={key} value={key}>{labels[key]}</option>)}
  </select>;
  const branchSummary = (value: WebLayoutActionSequence) => [
    ...(value.operations.length ? [value.operations.length + " 项变量动作"] : []),
    story || value.then === "action" ? destination : "停留当前画面",
  ].join(" · ");
  const primary = labels[availableIds[0] ?? ""];

  return <WorkspaceDialog title={story ? "编辑条件与试算" : "按钮事件"} location={[origin, component.name ?? component.text].filter(Boolean).join(" › ")}
    className="button-gameplay-dialog" onClose={onClose}>
    <nav className="button-gameplay-narrow" aria-label="按钮事件面板">
      <button type="button" aria-pressed={pane === "settings"} aria-controls={settingsId} onClick={() => setPane("settings")}>规则设置</button>
      <button type="button" aria-pressed={pane === "test"} aria-controls={testId} onClick={() => setPane("test")}>试算结果</button>
    </nav>
    <div className="button-gameplay-body" data-pane={pane}>
      <section id={settingsId} className="button-gameplay-settings" aria-label="按钮事件规则">
        <div className="button-gameplay-source"><div><small>触发来源</small><h3>{component.text}</h3></div><span>{story?.trigger ?? "玩家点击"}</span></div>
        <section className="button-gameplay-card" aria-label="判断条件">
          <div className="button-gameplay-row"><h3>判断条件</h3><select aria-label="条件组之间的关系" value={match}
            onChange={event => { setMatch(event.target.value as typeof match); setTrial(null); }}>
            <option value="all">全部条件组满足</option><option value="any">任一条件组满足</option>
          </select></div>
          {story && !groups.length && <p>每次触发都执行。添加条件组后，可分别设置满足和未满足时的动作。</p>}
          {!availableIds.length && <p>先在「章节与角色 → 变量」创建一个剧情变量。</p>}
          {groups.map((group, gi) => <fieldset className="button-gameplay-condition-group" key={gi}>
            <legend>条件组 {gi + 1}</legend>
            <div className="button-gameplay-row">
              <select aria-label={`条件组 ${gi + 1} 组内关系`} value={group.match} onChange={event => editGroup(gi, { ...group, match: event.target.value as typeof match })}>
                <option value="all">组内全部满足</option><option value="any">组内任一满足</option>
              </select>
              <button type="button" aria-label={`移除条件组 ${gi + 1}`} onClick={() => updateGroups(groups.filter((_, i) => i !== gi))}>移除组</button>
            </div>
            {group.rules.map((rule, ri) => {
              const caption = `条件 ${gi + 1}.${ri + 1}`;
              return <div className="button-gameplay-condition" key={ri}>
                {chooseVariable(caption + " 变量", rule.variableId, id => editRule(gi, ri, initialRule(id)))}
                <select aria-label={caption + " 比较"} value={rule.operator}
                  onChange={event => editRule(gi, ri, { ...rule, operator: event.target.value as WebLayoutConditionRule["operator"] })}>
                  {Object.entries(WEB_LAYOUT_CONDITION_OPERATORS).filter(([key]) => typeof rule.value === "number" || key === "eq" || key === "ne")
                    .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <ValueField label={caption + " 比较值"} value={rule.value} onChange={value => editRule(gi, ri, { ...rule, value })}/>
                <button type="button" aria-label={"移除" + caption} onClick={() => editGroup(gi, { ...group, rules: group.rules.filter((_, i) => i !== ri) })}>×</button>
              </div>;
            })}
            <button type="button" disabled={!primary || group.rules.length >= 8} onClick={() => editGroup(gi, { ...group, rules: [...group.rules, initialRule()] })}>添加条件</button>
          </fieldset>)}
          <button type="button" disabled={!primary || groups.length >= WEB_LAYOUT_EVENT_GROUP_LIMIT}
            onClick={() => updateGroups([...groups, { match: "all", rules: [initialRule()] }])}>添加条件组</button>
        </section>
        <nav className="button-gameplay-branches" aria-label="按钮事件分支">
          {(["matched", "otherwise"] as const).map(key => <button type="button" key={key} disabled={!!story && !groups.length && key === "otherwise"} aria-pressed={branch === key}
            onClick={() => { setBranch(key); setSelected(null); }}>
            <strong>{story && !groups.length && key === "matched" ? "每次触发" : branchLabels[key]}</strong><small>{branchSummary(key === "matched" ? matched : otherwise)}</small>
          </button>)}
        </nav>
        <section className="button-gameplay-card" aria-label={branchLabels[branch] + "时"}>
          <div className="button-gameplay-row"><h3>{story && !groups.length ? "每次触发" : branchLabels[branch] + "时"}</h3><button type="button"
            disabled={!primary || branchValue.operations.length >= WEB_LAYOUT_ACTION_LIMIT} onClick={() => addAction()}>添加变量动作</button></div>
          {branchValue.operations.map((action, index) => <button type="button" className="button-gameplay-step" key={index}
            aria-pressed={selected === index} onClick={() => setSelected(selected === index ? null : index)}>
            <span>{index + 1}</span><strong>{actionText(action)}</strong>
          </button>)}
          {selectedAction && selected !== null && <fieldset className="button-gameplay-action-detail">
            <legend>变量动作 {selected + 1}</legend>
            {chooseVariable("动作目标变量", selectedAction.variableId, id => updateActions(branchValue.operations.map((item, i) =>
              i === selected ? { variableId: id, operation: "set", value: defaults[id]! } : item)))}
            <select aria-label="变量修改方式" value={selectedAction.operation} onChange={event => {
              const operation = event.target.value as WebLayoutVariableAction["operation"];
              const variableId = selectedAction.variableId;
              const action: WebLayoutVariableAction = operation === "toggle" ? { variableId, operation }
                : operation === "set" ? { variableId, operation, value: defaults[variableId] ?? false } : { variableId, operation, value: 1 };
              updateActions(branchValue.operations.map((item, i) => i === selected ? action : item));
            }}>
              {Object.entries(WEB_LAYOUT_VARIABLE_ACTION_LABELS).filter(([key]) => key === "set" || (key === "toggle"
                ? typeof defaults[selectedAction.variableId] === "boolean" : typeof defaults[selectedAction.variableId] === "number"))
                .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            {selectedAction.operation !== "toggle" && <ValueField label="动作值" value={selectedAction.value} min={selectedAction.operation === "set" ? undefined : 0}
              onChange={value => updateActions(branchValue.operations.map((item, i) => i === selected
                ? { ...selectedAction, value } as WebLayoutVariableAction : item))}/>}
            <div className="button-gameplay-actions">
              {([-1, 1] as const).map(delta => <button type="button" key={delta} disabled={selected + delta < 0 || selected + delta >= branchValue.operations.length}
                onClick={() => { const operations = [...branchValue.operations]; [operations[selected], operations[selected + delta]] = [operations[selected + delta]!, operations[selected]!]; updateActions(operations); setSelected(selected + delta); }}>{delta === -1 ? "上移" : "下移"}</button>)}
              <button type="button" disabled={branchValue.operations.length >= WEB_LAYOUT_ACTION_LIMIT} onClick={() => addAction(selectedAction)}>复制动作</button>
              <button type="button" onClick={() => { updateActions(branchValue.operations.filter((_, i) => i !== selected)); setSelected(null); }}>移除动作</button>
            </div>
          </fieldset>}
          {story ? <p>去向 · {destination}</p> : <label>分支结束后<select aria-label="分支结束后的动作" value={branchValue.then}
            onChange={event => updateBranch({ ...branchValue, then: event.target.value as WebLayoutActionSequence["then"] })}>
            <option value="none">停留当前画面</option><option value="action">执行按钮原动作 · {destination}</option>
          </select></label>}
        </section>
      </section>

      <section id={testId} className="button-gameplay-test" aria-label="按钮事件试算">
        <div className="button-gameplay-row"><h3>试算结果</h3><span className="button-gameplay-tag">临时变量</span></div>
        {availableIds.filter(id => usedIds.has(id)).map(id => <label key={id}>{names[id]}
          <ValueField label={`试算变量 · ${names[id]}`} value={temporary[id] ?? defaults[id]!}
            onChange={value => { setTemporary({ ...temporary, [id]: value }); setTrial(null); }}/>
        </label>)}
        <div className="button-gameplay-actions">
          <button type="button" className="button-gameplay-primary" disabled={!!problem}
            onClick={() => setTrial(planWebLayoutInteraction(draft, variables, { ...defaults, ...temporary }))}>运行试算</button>
          <button type="button" onClick={() => { setTemporary({}); setTrial(null); }}>恢复初始值</button>
        </div>
        {trial ? trial.ok ? <>
          <div className="button-gameplay-result" role="status"><strong>{story && !groups.length ? "每次触发" : "走「" + branchLabels[trial.branch] + "」分支"}</strong>
            {story && trial.updates.length > 0 && <strong>{trial.summary}</strong>}
            <p>{trial.updates.length ? `执行 ${trial.actions.length} 项变量动作。` : "本分支没有变量动作。"}{story || trial.sequence.then === "action" ? destination + "。" : "停留当前画面。"}</p></div>
          <ol className="button-gameplay-trace">
            {trial.conditions.map((group, index) => <li key={`group-${index}`}><div><strong>条件组 {index + 1} · {group.result ? "满足" : "未满足"}</strong>
              {group.checks.map(({ rule, actual, result }, i) => <small key={i}>{result ? "✓ " : "× "}{names[rule.variableId]} · {displayValue(actual)} {WEB_LAYOUT_CONDITION_OPERATORS[rule.operator]} {displayValue(rule.value)}</small>)}</div></li>)}
            {trial.actions.map((step, index) => <li key={`action-${index}`}><div><strong>{actionText(step.operation)}</strong><small>{displayValue(step.before)} → {displayValue(step.after)}</small></div></li>)}
            <li><div><strong>{story || trial.sequence.then === "action" ? destination : "停留当前画面"}</strong></div></li>
          </ol>
        </> : <p role="alert">{trial.message}</p> : <p>改一个临时值，运行试算就能看见条件、变量变化和去向。</p>}
      </section>
    </div>
    <footer className="button-gameplay-footer">
      <small role={problem ? "alert" : undefined}>{problem || (story ? "采用后返回事件草稿，试算值不会保存" : "规则随外观草稿保存")}</small>
      <div className="button-gameplay-actions">
        {!story && existing?.event && <button type="button" onClick={() => onApply(existing.operations.length ? { operations: existing.operations, then: existing.then } : undefined)}>移除事件</button>}
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="button-gameplay-primary" disabled={!!problem} onClick={() => onApply(draft)}>{story ? "采用条件与结果" : "采用按钮事件"}</button>
      </div>
    </footer>
  </WorkspaceDialog>;
}
