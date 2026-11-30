import { useLayoutEffect, useRef, useState } from "react";
import type { StoryVariable } from "@world-studio/story-core";
import { choiceAvailabilityResult, choiceTrialDefaults, readChoiceTrial, type ChoiceTrialValues } from "./choice-availability";
import type { ChoiceDraft } from "./choice-edit";
import type { ChoiceConditionField } from "./ChoiceConditionControl";
import { CHOICE_OUTCOME_LABELS, ChoiceResultExplanation, type ChoiceOutcome } from "./ChoiceResultExplanation";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/choice-trial-comparison.css";

const cases = ["A", "B"] as const;
type TrialCase = typeof cases[number];
export type ChoiceTrialCases = Readonly<Record<TrialCase, ChoiceTrialValues>>;

export function ChoiceTrialComparisonDialog({ draft, variables, referenced, values, onChange, onClose, onTry, onEdit }: {
  readonly draft: ChoiceDraft;
  readonly variables: readonly StoryVariable[];
  readonly referenced: ReadonlySet<string>;
  readonly values: ChoiceTrialCases;
  readonly onChange: (values: ChoiceTrialCases) => void;
  readonly onClose: () => void;
  readonly onTry: (which: TrialCase) => void;
  readonly onEdit: (optionId: string, field?: ChoiceConditionField) => void;
}) {
  const [pane, setPane] = useState<"variables" | "results">("variables");
  const [explanationId, setExplanationId] = useState<string>();
  const resultsPane = useRef<HTMLElement>(null);
  const explanationHeading = useRef<HTMLHeadingElement>(null);
  const explanationEntries = useRef(new Map<string, HTMLButtonElement>());
  const previousResult = useRef<{ id: string; top: number } | undefined>(undefined);
  const trials = cases.map(which => {
    const { values: trial, invalid } = readChoiceTrial(variables, values[which]);
    const outcomes = draft.options.map(option => choiceAvailabilityResult(option, trial, variables));
    return { which, trial, invalid, outcomes, available: outcomes.filter(row => row.visible && row.enabled && !row.problem).length,
      canTry: !invalid.size && outcomes.every(row => !row.problem) };
  });
  const explanationIndex = draft.options.findIndex(option => option.id === explanationId);
  const explainedOption = draft.options[explanationIndex];
  const stateFor = ({ invalid, outcomes }: typeof trials[number], index: number): ChoiceOutcome => {
    const result = outcomes[index]!;
    return invalid.size ? "waiting" : result.problem ? "error" : !result.visible ? "hidden" : result.enabled ? "ready" : "locked";
  };
  useLayoutEffect(() => {
    if (explanationId) {
      if (resultsPane.current) resultsPane.current.scrollTop = 0;
      explanationHeading.current?.focus({ preventScroll: true });
    } else if (previousResult.current) {
      if (resultsPane.current) resultsPane.current.scrollTop = previousResult.current.top;
      explanationEntries.current.get(previousResult.current.id)?.focus({ preventScroll: true });
      previousResult.current = undefined;
    }
  }, [explanationId]);
  const used = variables.filter(variable => referenced.has(variable.id));
  const extra = variables.filter(variable => !referenced.has(variable.id));
  const editValue = (which: TrialCase, id: string, value: string) => onChange({ ...values, [which]: { ...values[which], [id]: value } });
  const variableTable = (rows: readonly StoryVariable[], label: string) => <table className="choice-comparison-table" aria-label={label}>
    <thead><tr><th scope="col">变量</th>{cases.map(which => <th scope="col" key={which}>情境 {which}</th>)}</tr></thead>
    <tbody>{rows.map(variable => <tr key={variable.id}><th scope="row">{variable.name}</th>{trials.map(({ which, invalid }) => {
      const label = `情境 ${which} ${variable.name}`;
      const value = values[which][variable.id] ?? String(variable.defaultValue);
      return <td key={which}>{variable.type === "boolean" ? <select aria-label={label} value={value}
        onChange={event => editValue(which, variable.id, event.currentTarget.value)}><option value="true">是</option><option value="false">否</option></select>
        : <input aria-label={label} aria-invalid={invalid.has(variable.id)} type={variable.type === "number" ? "number" : "text"}
          step="any" maxLength={variable.type === "string" ? 200 : undefined} value={value}
          onChange={event => editValue(which, variable.id, event.currentTarget.value)}/>}</td>;
    })}</tr>)}</tbody>
  </table>;

  return <WorkspaceDialog title="分支情境对照" location={draft.prompt} className="choice-trial-comparison-dialog" onClose={onClose}>
    <nav aria-label="分支情境对照工作区" className="choice-comparison-mobile">
      <button type="button" aria-pressed={pane === "variables"} onClick={() => setPane("variables")}>变量值</button>
      <button type="button" aria-pressed={pane === "results"} onClick={() => setPane("results")}>分支结果</button>
    </nav>
    <div className="choice-comparison-body" data-pane={pane}>
      <section className="choice-comparison-variables" aria-label="设置两组变量">
        <h3>设置两组变量</h3>
        <div className="choice-comparison-tools">
          <button type="button" onClick={() => onChange({ ...values, B: values.A })}>复制 A 到 B</button>
          {cases.map(which => <button type="button" key={which} onClick={() => onChange({ ...values, [which]: choiceTrialDefaults(variables) })}>
            恢复 {which} 默认值
          </button>)}
        </div>
        {variableTable(used.length ? used : extra, "情境变量")}
        {used.length > 0 && extra.length > 0 && <details className="choice-comparison-extra"><summary>其他变量</summary>{variableTable(extra, "其他情境变量")}</details>}
        {trials.some(row => row.invalid.size > 0) && <p role="alert">请输入有效数值，再试看片段。</p>}
      </section>
      <section ref={resultsPane} className="choice-comparison-results" aria-label={explainedOption ? "分支结果原因" : "比较各选项"}>
        {explainedOption ? <>
          <div className="choice-explanation-heading"><h3 ref={explanationHeading} tabIndex={-1}>{explainedOption.label}</h3>
            <button type="button" onClick={() => setExplanationId(undefined)}>返回选项列表</button>
          </div>
          <ChoiceResultExplanation choice={explainedOption} variables={variables}
            values={[trials[0]!.invalid.size ? null : trials[0]!.trial, trials[1]!.invalid.size ? null : trials[1]!.trial]}
            outcomes={[stateFor(trials[0]!, explanationIndex), stateFor(trials[1]!, explanationIndex)]}
            onEdit={field => onEdit(explainedOption.id, field)}/>
        </> : <>
        <h3>比较各选项</h3>
        <table className="choice-comparison-table" aria-label="情境分支结果">
          <thead><tr><th scope="col">选项</th>{trials.map(({ which, canTry, available }) => <th scope="col" key={which}>
            情境 {which}<small>{canTry ? `${available} 项可选` : "需要检查"}</small>
          </th>)}</tr></thead>
          <tbody>{draft.options.map((option, index) => <tr key={option.id}>
            <th scope="row"><button type="button" aria-label={`编辑条件：${option.label}`} onClick={() => onEdit(option.id)}>{option.label}</button>
              <button className="choice-explanation-entry" type="button" aria-label={`查看原因：${option.label}`} ref={element => {
                if (element) explanationEntries.current.set(option.id, element);
                else explanationEntries.current.delete(option.id);
              }} onClick={() => {
                previousResult.current = { id: option.id, top: resultsPane.current?.scrollTop ?? 0 };
                setExplanationId(option.id);
              }}>查看原因</button></th>
            {trials.map(trial => {
              const state = stateFor(trial, index);
              return <td key={trial.which} data-result={state}><strong className="choice-comparison-state">{CHOICE_OUTCOME_LABELS[state]}</strong>
                {state === "locked" && <small>{option.disabledReason ?? "尚未满足选择条件"}</small>}
                {state === "error" && <small>{trial.outcomes[index]!.problem}</small>}</td>;
            })}
          </tr>)}</tbody>
        </table></>}
      </section>
    </div>
    <footer className="choice-comparison-footer"><small>情境值只用于试看。</small><div>
      {trials.map(({ which, canTry }) => <button type="button" key={which} className={which === "B" ? "choice-comparison-primary" : undefined}
        disabled={!canTry} onClick={() => onTry(which)}>用情境 {which} 试看</button>)}
    </div></footer>
  </WorkspaceDialog>;
}
