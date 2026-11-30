import { evaluateRuntimeExpressionV1 } from "@world-studio/runtime";
import type { StoryVariable } from "@world-studio/story-core";
import { parseTypedExpression, type ExpressionNode } from "@world-studio/story-language";
import { CHOICE_RULE_OPERATORS, choiceRuleFromNode } from "./choice-condition-rules";
import { expressionProblem } from "./expression-edit";

type Scalar = boolean | number | string;
export type ChoiceRuleState = "met" | "unmet" | "skipped" | "waiting" | "error";
type Trial = Readonly<Record<string, Scalar>> | null;
type TrialPair<T> = readonly [T, T];
type Branch = "&&" | "||" | "!";

interface RuleRow {
  readonly key: string;
  readonly label: string;
  readonly depth: number;
  readonly states: TrialPair<ChoiceRuleState>;
  readonly values: TrialPair<readonly { name: string; value: string }[]>;
}

function branchFor(node: ExpressionNode): Branch | undefined {
  if (node.kind === "binary" && (node.operator === "&&" || node.operator === "||")) return node.operator;
  if (node.kind === "unary" && node.operator === "!" && branchFor(node.operand)) return "!";
}

const names = { "&&": "全部满足", "||": "任一满足", "!": "以下条件不成立" } as const;
const labelValue = (value: Scalar) => typeof value === "boolean" ? (value ? "是" : "否") : JSON.stringify(value);

export function explainChoiceCondition(source: string, variables: readonly StoryVariable[], trials: TrialPair<Trial>) {
  const types = Object.fromEntries(variables.map(variable => [variable.id, variable.type]));
  const parsed = parseTypedExpression(source, types);
  if (!parsed.root || parsed.issues.length || parsed.valueType !== "boolean") {
    return { problem: expressionProblem(source, types, "boolean") ?? "请检查条件表达式。", summary: "条件有误", rows: [] };
  }

  const labels = Object.fromEntries(variables.map(({ id, name }) => [id, name]));
  const variableName = (id: string) => labels[id] ?? id;
  const format = (node: ExpressionNode): string => {
    switch (node.kind) {
      case "identifier": return variableName(node.name);
      case "literal": return labelValue(node.value);
      case "unary": return `${node.operator}${format(node.operand)}`;
      case "binary": return `(${format(node.left)} ${node.operator} ${format(node.right)})`;
    }
  };

  // Logical branches follow the same left-to-right short circuit as the runtime.
  // Leaf expressions use the runtime evaluator, including its errors and type checks.
  function visit(node: ExpressionNode, active: TrialPair<ChoiceRuleState | undefined>, depth: number, parent?: Branch): { states: TrialPair<ChoiceRuleState>; rows: RuleRow[] } {
    const branch = branchFor(node);
    const key = `${node.start}:${node.end}`;
    if (branch && node.kind !== "identifier" && node.kind !== "literal") {
      const showGroup = branch !== parent;
      const childDepth = showGroup ? depth + 1 : depth;
      const first = visit(node.kind === "unary" ? node.operand : node.left, active, childDepth, branch === "!" ? undefined : branch);
      const rightNeeded = branch === "&&" ? "met" : "unmet";
      const second = node.kind === "binary" ? visit(node.right, [
        active[0] ?? (first.states[0] === rightNeeded ? undefined : "skipped"),
        active[1] ?? (first.states[1] === rightNeeded ? undefined : "skipped"),
      ], childDepth, branch) : null;
      const outcome = (i: 0 | 1): ChoiceRuleState => {
        const state = first.states[i];
        if (branch === "!") return state === "met" ? "unmet" : state === "unmet" ? "met" : state;
        return second && state === rightNeeded ? second.states[i] : state;
      };
      const states: TrialPair<ChoiceRuleState> = [outcome(0), outcome(1)];
      const rows: RuleRow[] = showGroup ? [{ key, label: names[branch], depth, states, values: [[], []] }] : [];
      return { states, rows: [...rows, ...first.rows, ...second?.rows ?? []] };
    }

    const rule = choiceRuleFromNode(node, types);
    const label = rule ? `${variableName(rule.variable)} ${CHOICE_RULE_OPERATORS[rule.operator]} ${labelValue(
      types[rule.variable] === "boolean" ? rule.value === "true" : types[rule.variable] === "number" ? Number(rule.value) : rule.value,
    )}` : format(node);
    const references = [...new Set(parsed.identifiers.filter(row => row.start >= node.start && row.end <= node.end).map(row => row.name))];
    const values = (i: 0 | 1) => references.flatMap(id => {
      const value = trials[i]?.[id];
      return value === undefined ? [] : [{ name: variableName(id), value: labelValue(value) }];
    });
    const evaluate = (i: 0 | 1): ChoiceRuleState => {
      if (active[i]) return active[i];
      const trial = trials[i];
      if (!trial) return "waiting";
      const result = evaluateRuntimeExpressionV1(node, trial);
      return !result.ok || typeof result.value !== "boolean" ? "error" : result.value ? "met" : "unmet";
    };
    const states: TrialPair<ChoiceRuleState> = [evaluate(0), evaluate(1)];
    return { states, rows: [{ key, label, depth, states, values: [values(0), values(1)] }] };
  }

  const branch = branchFor(parsed.root);
  const { rows } = visit(parsed.root, [trials[0] ? undefined : "waiting", trials[1] ? undefined : "waiting"], 0, branch);
  return { problem: null, summary: branch ? names[branch] : "满足下列规则", rows };
}
