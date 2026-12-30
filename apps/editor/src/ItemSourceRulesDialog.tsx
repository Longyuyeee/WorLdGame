import { useState } from "react";
import {
  itemSourceCycleKey, itemSourceRuleProblem, planItemSourceGrant,
  formatItemSourceFeedback,
  type CanonicalProject, type ItemComparison, type ItemSourceFeedback, type ItemSourceRules, type ItemUseCondition, type SharedItem,
} from "@world-studio/project-domain";
import { ItemRuleScalarField, itemRuleComparisons } from "./ItemRuleValues";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/item-source-rules.css";

export function ItemSourceRulesDialog({ project, item, location, amount, once: initialOnce, rules: initialRules, feedback, onApply, onClose }: {
  project: CanonicalProject;
  item: SharedItem;
  location: string;
  amount: number;
  once: boolean;
  rules: ItemSourceRules | undefined;
  feedback: ItemSourceFeedback | undefined;
  onApply: (once: boolean, rules: ItemSourceRules | undefined) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState(initialRules?.cycleVariableId ? "cycle" : initialOnce ? "once" : "repeat");
  const [cycle, setCycle] = useState(initialRules?.cycleVariableId ?? "");
  const [capacity, setCapacity] = useState(initialRules?.capacity ?? "legacy");
  const [conditions, setConditions] = useState(initialRules?.conditions ?? []);
  const [held, setHeld] = useState(0);
  const [claimed, setClaimed] = useState(false);
  const [sample, setSample] = useState<Record<string, string | number | boolean>>({});
  const variables = project.variables.variables.flatMap((row) => {
    const value = row.defaultValue;
    return typeof row.id === "string" && typeof value === row.type &&
      (typeof value === "number" || typeof value === "string" || typeof value === "boolean") &&
      !String(row.id).startsWith("cycle_grant_") && !String(row.id).startsWith("receipt_grant_")
      ? [{ id: row.id, name: String(row.name ?? row.id), value }] : [];
  });
  const byId = new Map(variables.map((variable) => [variable.id, variable]));
  const rules: ItemSourceRules = {
    ...(mode === "cycle" && cycle ? { cycleVariableId: cycle } : {}),
    ...(capacity === "partial" || capacity === "all" ? { capacity } : {}),
    ...(conditions.length ? { conditions } : {}),
  };
  const conditionError = itemSourceRuleProblem(rules, new Map(variables.map((row) => [row.id, typeof row.value])));
  const issue = conditionError || (mode === "cycle" && !byId.has(cycle) ? "请选择决定补货的周期变量。" : null);
  const once = mode === "once";
  const caseState = !!item.caseKey;
  const tracked = [...new Set([...(mode === "cycle" && cycle ? [cycle] : []), ...conditions.map((row) => row.variableId)])];
  const values = Object.fromEntries(tracked.map((id) => [id, id === item.stock ? held : sample[id] ?? byId.get(id)?.value]));
  const plan = planItemSourceGrant({ held, amount, limit: item.limit, caseState, once, claimed,
    lastCycle: claimed && mode === "cycle" ? itemSourceCycleKey(values[cycle]) : undefined, rules, values });
  const matchedFeedback = feedback?.[plan.status];
  const cue = matchedFeedback && formatItemSourceFeedback(matchedFeedback, item.name, { granted: plan.grant, holding: plan.after });
  const replaceCondition = (index: number, condition: ItemUseCondition) =>
    setConditions((rows) => rows.map((row, slot) => slot === index ? condition : row));
  const addCondition = () => {
    const starter = variables[0];
    if (starter) setConditions([...conditions, { variableId: starter.id, compare: "eq", value: starter.value }]);
  };
  const result = {
    granted: `发放 ${plan.grant} 件`,
    capacity: "库存空间不足",
    condition: "领取条件未满足",
    claimed: mode === "cycle" ? "当前周期已领取" : "本局已领取",
  }[plan.status];
  return <WorkspaceDialog title="领取规则" location={`${item.name} · ${location}`} className="item-source-rule-dialog"
    onClose={onClose} initialFocusLabel="领取次数" footer={<footer className="item-source-rule-footer">
      {issue && <small role="status">{issue}</small>}
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!!issue}
        onClick={() => onApply(once, Object.keys(rules).length ? rules : undefined)}>采用领取规则</button>
    </footer>}>
    <div className="item-source-rule-grid">
      <section aria-label="什么时候可以领">
        <h3>什么时候可以领</h3>
        <div className="item-source-rule-pair">
          <label>领取次数<select aria-label="领取次数" value={mode} onChange={(event) => { setMode(event.target.value); setClaimed(false); }}>
            <option value="once">本局一次</option><option value="repeat">每次触发</option><option value="cycle" disabled={!variables.length}>每个周期一次</option>
          </select></label>
          {mode === "cycle" && <label>周期变量<select aria-label="周期变量" value={cycle} onChange={(event) => setCycle(event.target.value)}>
            <option value="">选择变量</option>{variables.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>}
        </div>
        {mode === "cycle" && <small>当前变量值与上次成功领取时不同，即可再次领取。</small>}
        <label>库存不足以装下时<select aria-label="库存不足以装下时" value={capacity}
          onChange={(event) => setCapacity(event.target.value as typeof capacity)}>
          <option value="partial">发放能装下的数量，零发放可再领</option>
          <option value="all">等待整笔数量都能装下</option>
          {initialRules?.capacity === undefined && <option value="legacy">沿用原来源的领取行为</option>}
        </select></label>
        <h3>领取条件</h3>
        {conditions.length > 1 && <small>这些条件须同时满足。</small>}
        {conditions.map((row, index) => <div className="item-source-rule-condition" key={index}>
          <select aria-label={`领取条件 ${index + 1} 的变量`} value={row.variableId} onChange={(event) => {
            const variable = byId.get(event.target.value);
            if (variable) replaceCondition(index, { variableId: variable.id, compare: "eq", value: variable.value });
          }}>
            {!byId.has(row.variableId) && <option value={row.variableId}>变量已移除</option>}
            {variables.map((variable) => <option key={variable.id} value={variable.id}>{variable.name}</option>)}
          </select>
          <select aria-label={`领取条件 ${index + 1} 的比较方式`} value={row.compare}
            onChange={(event) => replaceCondition(index, { ...row, compare: event.target.value as ItemComparison })}>
            {Object.entries(itemRuleComparisons).filter(([key]) => typeof row.value === "number" || key === "eq" || key === "ne")
              .map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
          <ItemRuleScalarField label={`领取条件 ${index + 1} 的值`} value={row.value}
            onChange={(value) => replaceCondition(index, { ...row, value })} />
          <button type="button" aria-label={`移除领取条件 ${index + 1}`} onClick={() => setConditions(conditions.filter((_, slot) => slot !== index))}>移除</button>
        </div>)}
        <div><button type="button" disabled={!variables.length || conditions.length >= 12} onClick={addCondition}>添加条件</button></div>
      </section>
      <section aria-label="领取试算">
        <h3>领取试算</h3>
        <div className="item-source-rule-pair">
          <label>当前持有量<input aria-label="当前持有量" min={0} max={item.limit} type="number" value={held}
            onChange={(event) => setHeld(Math.max(0, Math.min(item.limit, Math.trunc(Number(event.target.value)) || 0)))} /></label>
          {tracked.filter((id) => id !== item.stock).map((id) => {
            const row = byId.get(id);
            if (!row) return null;
            return <label key={id}>{row.name}<ItemRuleScalarField label={`试算变量 ${row.name}`} value={sample[id] ?? row.value}
              onChange={(value) => setSample((previous) => ({ ...previous, [id]: value }))} /></label>;
          })}
        </div>
        {mode !== "repeat" && <label className="item-source-rule-check">
          <input type="checkbox" checked={claimed} onChange={(event) => setClaimed(event.target.checked)} />
          {once ? "模拟本局已经领过" : "模拟本周期已经领过"}
        </label>}
        <div className="item-source-rule-receipt" data-result={plan.status} role="status">
          {!Number.isSafeInteger(amount) || amount < 1 || amount > item.limit ? <strong>请先填写有效的发放数量。</strong> : issue ?
            <strong>补齐规则后可试算。</strong> : <><strong>{result}</strong>
              <span>持有 {held} → {plan.after} 件{mode !== "repeat" && (plan.recordClaim ? " · 计入一次领取" : !claimed ? " · 保留领取机会" : "")}</span>
              {cue?.look?.title && <span>{cue.look.title}</span>}{cue?.message && <span>{cue.message}</span>}
              {cue?.stage && <small>随结果播放 {cue.stage.cues.length} 项舞台动作</small>}</>}
        </div>
        <small>试算使用这里填写的临时状态。</small>
      </section>
    </div>
  </WorkspaceDialog>;
}
