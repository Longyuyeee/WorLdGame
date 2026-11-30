import type { StoryVariable } from "@world-studio/story-core";
import { choiceAvailabilityResult } from "./choice-availability";
import {
  CHOICE_RULE_LIMIT, CHOICE_RULE_OPERATORS, choiceConditionSource, defaultChoiceRule, newChoiceCondition, readChoiceCondition, writeChoiceRule,
  type ChoiceConditionInput, type ChoiceConditionRule, type ChoiceRuleOperator,
} from "./choice-condition-rules";
import { variableOptionLabels } from "./variable-option-labels";

export const CHOICE_CONDITION_LABELS = { visibleWhen: "显示条件", enabledWhen: "可选条件" } as const;
export type ChoiceConditionField = keyof typeof CHOICE_CONDITION_LABELS;

export function ChoiceConditionControl({ field, value, variables, trial, onChange }: {
  readonly field: ChoiceConditionField;
  readonly value: ChoiceConditionInput | undefined;
  readonly variables: readonly StoryVariable[];
  readonly trial: Readonly<Record<string, boolean | number | string>> | null;
  readonly onChange: (value: ChoiceConditionInput | undefined) => void;
}) {
  const title = CHOICE_CONDITION_LABELS[field];
  const labels = variableOptionLabels(variables.map(item => ({ ...item })));
  const source = value ? choiceConditionSource(value, variables) : "";
  const convertible = value?.kind === "expression" ? readChoiceCondition(value.source, variables) : value;
  const update = (index: number, rule: ChoiceConditionRule) => {
    if (value?.kind !== "rules") return;
    onChange({ kind: "rules", match: value.match, rules: value.rules.map((row, i) => i === index ? rule : row) });
  };
  const add = () => {
    if (value?.kind !== "rules" || value.rules.length >= CHOICE_RULE_LIMIT) return;
    const variable = variables.find(item => !value.rules.some(rule => rule.variable === item.id)) ?? variables[0];
    if (variable) onChange({ kind: "rules", match: value.match, rules: [...value.rules, defaultChoiceRule(variable)] });
  };
  return <fieldset className="choice-condition-control" aria-label={title}>
    <label className="choice-condition-toggle"><input type="checkbox" checked={value !== undefined}
      onChange={event => onChange(event.currentTarget.checked ? newChoiceCondition(variables) : undefined)}/>
      {field === "visibleWhen" ? "满足条件才显示" : "满足条件才可选择"}</label>
    {value && <>
      <nav className="choice-condition-modes" aria-label="条件编辑方式">
        <button type="button" aria-pressed={value.kind === "rules"} disabled={convertible?.kind !== "rules"}
          onClick={() => { if (convertible?.kind === "rules") onChange(convertible); }}>变量规则</button>
        <button type="button" aria-pressed={value.kind === "expression"} disabled={value.kind === "rules" && !source}
          onClick={() => onChange({ kind: "expression", source })}>编辑表达式</button>
      </nav>
      {value.kind === "expression" ? <>
        <label>条件表达式<input aria-label={`${title}表达式`} value={source} maxLength={2000}
          onChange={event => onChange({ kind: "expression", source: event.currentTarget.value })}/></label>
        {convertible?.kind !== "rules" && variables.length > 0 && <div className="choice-expression-replace">
          <small>这个表达式可以继续手动编辑。改用新规则会替换它，可以撤销。</small>
          <button type="button" onClick={() => onChange(newChoiceCondition(variables))}>用新规则替换表达式</button>
        </div>}
        {variables.length > 0 && <details className="choice-expression-variables"><summary>查看变量标识</summary>
          <ul>{variables.map(variable => <li key={variable.id}>{labels[variable.id]} <code>{variable.id}</code></li>)}</ul>
        </details>}
      </> : <>
        <label>匹配方式<select aria-label={`${title}匹配方式`} value={value.match}
          onChange={event => onChange({ kind: "rules", match: event.currentTarget.value === "any" ? "any" : "all", rules: value.rules })}>
          <option value="all">全部满足</option><option value="any">任一满足</option>
        </select></label>
        <ol className="choice-condition-rules" aria-label={`${title}规则列表`}>{value.rules.map((rule, index) => {
          const variable = variables.find(item => item.id === rule.variable);
          const expression = writeChoiceRule(rule, variables);
          const result = expression && trial ? choiceAvailabilityResult({ enabledWhen: expression }, trial, variables) : null;
          const label = `${title}规则 ${index + 1}`;
          return <li className="choice-condition-rule" key={index}>
            <div className="choice-rule-heading"><strong>规则 {index + 1}</strong>
              {result && !result.problem && <span className="choice-rule-match" data-matched={result.enabled}>{result.enabled ? "满足" : "未满足"}</span>}
              {value.rules.length > 1 && <button type="button" aria-label={`删除${label}`} onClick={() => onChange({
                kind: "rules", match: value.match, rules: value.rules.filter((_, i) => i !== index),
              })}>删除</button>}
            </div>
            <label>变量<select aria-label={`${label} 变量`} value={rule.variable} onChange={event => {
              const next = variables.find(item => item.id === event.currentTarget.value);
              if (next) update(index, defaultChoiceRule(next));
            }}>{variables.map(item => <option key={item.id} value={item.id}>{labels[item.id]}</option>)}</select></label>
            <label>比较<select aria-label={`${label} 比较方式`} value={rule.operator}
              onChange={event => update(index, { ...rule, operator: event.currentTarget.value as ChoiceRuleOperator })}>
              {Object.entries(CHOICE_RULE_OPERATORS).filter(([id]) => variable?.type === "number" || id === "==" || id === "!=")
                .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            <label>值{variable?.type === "boolean" ? <select aria-label={`${label} 比较值`} value={rule.value}
              onChange={event => update(index, { ...rule, value: event.currentTarget.value })}>
              <option value="true">是</option><option value="false">否</option>
            </select> : <input aria-label={`${label} 比较值`} type={variable?.type === "number" ? "number" : "text"}
              step="any" maxLength={200} value={rule.value} aria-invalid={!expression}
              onChange={event => update(index, { ...rule, value: event.currentTarget.value })}/>}</label>
          </li>;
        })}</ol>
        <button type="button" className="choice-rule-add" disabled={value.rules.length >= CHOICE_RULE_LIMIT} onClick={add}>＋ 添加规则</button>
      </>}
    </>}
  </fieldset>;
}
