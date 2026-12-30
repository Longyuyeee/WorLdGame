import type { ItemComparison } from "@world-studio/project-domain";

export const itemRuleComparisons: Record<ItemComparison, string> = {
  eq: "等于", ne: "不等于", lt: "小于", lte: "小于或等于", gt: "大于", gte: "大于或等于",
};

export function ItemRuleScalarField({ value, label, onChange }: {
  value: string | number | boolean;
  label: string;
  onChange: (value: string | number | boolean) => void;
}) {
  return typeof value === "boolean" ? (
    <select aria-label={label} value={String(value)} onChange={(event) => onChange(event.target.value === "true")}>
      <option value="false">否</option>
      <option value="true">是</option>
    </select>
  ) : (
    <input aria-label={label} type={typeof value === "number" ? "number" : "text"} value={value} maxLength={200}
      onChange={(event) => onChange(typeof value === "number" ? Number(event.target.value) : event.target.value)} />
  );
}
