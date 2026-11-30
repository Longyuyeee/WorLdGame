import type { StoryVariable } from "@world-studio/story-core";
import { CHOICE_CONDITION_LABELS, type ChoiceConditionField } from "./ChoiceConditionControl";
import { explainChoiceCondition, type ChoiceRuleState } from "./choice-condition-explanation";
import type { ChoiceDraft } from "./choice-edit";

const fields = ["visibleWhen", "enabledWhen"] as const;
const ruleLabels: Record<ChoiceRuleState, string> = {
  met: "满足", unmet: "未满足", skipped: "已跳过", waiting: "待输入", error: "无法计算",
};
export const CHOICE_OUTCOME_LABELS = { waiting: "待输入", error: "条件有误", hidden: "隐藏", ready: "可选", locked: "锁定" } as const;
export type ChoiceOutcome = keyof typeof CHOICE_OUTCOME_LABELS;
type Values = Readonly<Record<string, boolean | number | string>>;

export function ChoiceResultExplanation({ choice, variables, values, outcomes, onEdit }: {
  readonly choice: ChoiceDraft["options"][number];
  readonly variables: readonly StoryVariable[];
  readonly values: readonly [Values | null, Values | null];
  readonly outcomes: readonly [ChoiceOutcome, ChoiceOutcome];
  readonly onEdit: (field: ChoiceConditionField) => void;
}) {
  return <>
    <div className="choice-explanation-outcomes">
      {outcomes.map((state, index) => <strong key={index} className="choice-comparison-state" data-result={state}>
        情境 {index === 0 ? "A" : "B"} · {CHOICE_OUTCOME_LABELS[state]}
      </strong>)}
    </div>
    {fields.map(field => {
      const source = choice[field];
      const title = CHOICE_CONDITION_LABELS[field];
      const explanation = source === undefined ? null : explainChoiceCondition(source, variables, values);
      return <article key={field} className="choice-explanation-rule" aria-label={title}>
        <header><div><h4>{title}</h4><small>{explanation?.summary ?? (field === "visibleWhen" ? "未设置，始终显示" : "未设置，显示后可选")}</small></div>
          <button type="button" onClick={() => onEdit(field)}>编辑{title}</button>
        </header>
        {explanation?.problem && <p role="alert">{explanation.problem}</p>}
        {!!explanation?.rows.length && <table className="choice-comparison-table" aria-label={`${title}逐条结果`}>
          <thead><tr><th scope="col">规则</th><th scope="col">情境 A</th><th scope="col">情境 B</th></tr></thead>
          <tbody>{explanation.rows.map(({ key, label, depth, states, values: rowValues }) => <tr key={key}>
            <th scope="row" style={{ paddingInlineStart: `${5 + Math.min(depth, 4) * 8}px` }}>{label}</th>
            {states.map((state, index) => <td key={index} data-rule-state={state}>
              <strong className="choice-comparison-state">{ruleLabels[state]}</strong>
              {rowValues[index]?.map(({ name, value }, i) => <small key={i}>{name} · {value}</small>)}
            </td>)}
          </tr>)}</tbody>
        </table>}
      </article>;
    })}
  </>;
}
