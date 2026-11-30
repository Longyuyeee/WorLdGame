import type { JsonObject } from "./types";
import type { WebLayoutVariableValues } from "./web-layout-component-conditions";

interface BindingBase extends JsonObject { readonly variableId: string; readonly prefix: string; readonly suffix: string; }
export interface WebLayoutNumberTextBinding extends BindingBase {
  readonly type: "number"; readonly format: "decimal" | "percent"; readonly digits: number; readonly grouping: boolean;
}
export interface WebLayoutStringTextBinding extends BindingBase { readonly type: "string"; }
export interface WebLayoutBooleanTextBinding extends BindingBase { readonly type: "boolean"; readonly trueText: string; readonly falseText: string; }
export type WebLayoutTextBinding = WebLayoutNumberTextBinding | WebLayoutStringTextBinding | WebLayoutBooleanTextBinding;
export function defaultWebLayoutTextBinding(variableId: string, type: WebLayoutTextBinding["type"]): WebLayoutTextBinding {
  const base = { variableId, prefix: "", suffix: "" };
  return type === "number" ? { ...base, type, format: "decimal", digits: 0, grouping: false }
    : type === "boolean" ? { ...base, type, trueText: "已获得", falseText: "未获得" } : { ...base, type };
}
export function isWebLayoutTextBinding(value: unknown): value is WebLayoutTextBinding {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>, text = (value: unknown, max: number) => typeof value === "string" && value.length <= max;
  const fields = row.type === "number" ? ["format", "digits", "grouping"] : row.type === "boolean" ? ["trueText", "falseText"] : row.type === "string" ? [] : null;
  return fields !== null && Object.keys(row).sort().join(",") === ["variableId", "prefix", "suffix", "type", ...fields].sort().join(",") &&
    typeof row.variableId === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(row.variableId) && text(row.prefix, 80) && text(row.suffix, 80) &&
    (row.type === "string" || row.type === "number" && ["decimal", "percent"].includes(String(row.format)) && typeof row.digits === "number" && Number.isInteger(row.digits) && row.digits >= 0 && row.digits <= 3 && typeof row.grouping === "boolean" || row.type === "boolean" && text(row.trueText, 80) && text(row.falseText, 80));
}
/** Missing and mismatched values use the author's literal fallback, without affixes. No expressions or markup are evaluated. */
export function resolveWebLayoutText(component: { readonly text: string; readonly textBinding?: WebLayoutTextBinding }, values: WebLayoutVariableValues): string {
  const binding = component.textBinding;
  if (!binding) return component.text;
  const value = Object.hasOwn(values, binding.variableId) ? values[binding.variableId] : undefined;
  if (typeof value !== binding.type || typeof value === "number" && !Number.isFinite(value)) return component.text;
  const content = binding.type === "boolean" ? value ? binding.trueText : binding.falseText : binding.type === "number"
    ? new Intl.NumberFormat("en-US", { style: binding.format === "percent" ? "percent" : "decimal", minimumFractionDigits: binding.digits, maximumFractionDigits: binding.digits, useGrouping: binding.grouping }).format(value as number)
    : String(value);
  return `${binding.prefix}${content}${binding.suffix}`;
}
