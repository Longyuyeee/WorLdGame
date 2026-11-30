import type { StoryVariable } from "@world-studio/story-core";
import { parseTypedExpression, type ExpressionNode } from "@world-studio/story-language";
import { expressionLiteral } from "./expression-edit";

export const CHOICE_RULE_LIMIT = 8;
const comparisons = ["==", "!=", ">=", ">", "<=", "<"] as const;
export type ChoiceRuleOperator = typeof comparisons[number];
export const CHOICE_RULE_OPERATORS: Readonly<Record<ChoiceRuleOperator, string>> = {
  "==": "等于", "!=": "不等于", ">=": "至少", ">": "大于", "<=": "至多", "<": "小于",
};
export type ChoiceConditionRule = { readonly variable: string; readonly operator: ChoiceRuleOperator; readonly value: string };
export type ChoiceRuleGroup = { readonly match: "all" | "any"; readonly rules: readonly ChoiceConditionRule[] };
export type ChoiceConditionInput =
  | { readonly kind: "expression"; readonly source: string }
  | ({ readonly kind: "rules"; readonly original?: string } & ChoiceRuleGroup);

export function defaultChoiceRule(variable: StoryVariable): ChoiceConditionRule {
  return {
    variable: variable.id,
    operator: variable.type === "number" ? ">=" : "==",
    value: variable.type === "number" ? "1" : variable.type === "boolean" ? "true" : String(variable.defaultValue),
  };
}

export function newChoiceCondition(variables: readonly StoryVariable[]): ChoiceConditionInput {
  const first = variables[0];
  return first ? { kind: "rules", match: "all", rules: [defaultChoiceRule(first)] } : { kind: "expression", source: "true" };
}

export function choiceRuleFromNode(node: ExpressionNode, types: Readonly<Record<string, StoryVariable["type"]>>): ChoiceConditionRule | undefined {
  if (node.kind === "identifier" && types[node.name] === "boolean") return { variable: node.name, operator: "==", value: "true" };
  if (node.kind === "unary" && node.operator === "!" && node.operand.kind === "identifier" && types[node.operand.name] === "boolean") {
    return { variable: node.operand.name, operator: "==", value: "false" };
  }
  if (node.kind !== "binary" || node.left.kind !== "identifier" || !comparisons.some(operator => operator === node.operator)) return;
  const rhs = node.right;
  const literal = rhs.kind === "literal" ? rhs.value
    : rhs.kind === "unary" && rhs.operator === "-" && rhs.operand.kind === "literal" && typeof rhs.operand.value === "number"
      ? -rhs.operand.value : undefined;
  if (literal === undefined || typeof literal !== types[node.left.name] || (typeof literal === "string" && literal.length > 200)) return;
  const value = String(literal);
  try { expressionLiteral(types[node.left.name]!, value); } catch { return; }
  return { variable: node.left.name, operator: node.operator as ChoiceRuleOperator, value };
}

/** Accept only expressions the visual editor can reproduce. Keep the original source until an author edits the rules. */
export function readChoiceCondition(source: string, variables: readonly StoryVariable[]): ChoiceConditionInput {
  const types = Object.fromEntries(variables.map(({ id, type }) => [id, type]));
  const parsed = parseTypedExpression(source, types);
  const root = parsed.root;
  const advanced = { kind: "expression", source } as const;
  if (!root || parsed.valueType !== "boolean" || parsed.issues.length) return advanced;
  const operator = root.kind === "binary" && root.operator === "||" ? "||" : "&&";
  const rules: ChoiceConditionRule[] = [];
  const collect = (node: ExpressionNode): boolean => {
    if (rules.length >= CHOICE_RULE_LIMIT) return false;
    if (node.kind === "binary" && node.operator === operator) return collect(node.left) && collect(node.right);
    const rule = choiceRuleFromNode(node, types);
    if (!rule) return false;
    rules.push(rule);
    return true;
  };
  return collect(root) ? { kind: "rules", match: operator === "||" ? "any" : "all", rules, original: source } : advanced;
}

export function writeChoiceRule(rule: ChoiceConditionRule, variables: readonly StoryVariable[]): string | null {
  const variable = variables.find(item => item.id === rule.variable);
  if (!variable) return null;
  try { return `${rule.variable} ${rule.operator} ${expressionLiteral(variable.type, rule.value)}`; }
  catch { return null; }
}

export function choiceConditionSource(input: ChoiceConditionInput, variables: readonly StoryVariable[]): string {
  if (input.kind === "expression") return input.source;
  if (input.original !== undefined) return input.original;
  const rules = input.rules.map(rule => writeChoiceRule(rule, variables));
  return rules.some(rule => rule === null) ? "" : rules.join(input.match === "all" ? " && " : " || ");
}
