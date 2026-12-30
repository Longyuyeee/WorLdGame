import type { ItemCost } from "@world-studio/project-domain";

export function ItemCostField<T extends ItemCost>({ cost, label, onChange }: {
  cost: T;
  label: string;
  onChange: (next: T) => void;
}) {
  return <div className="item-cost-field">
    <label>确认后
      <select aria-label={label + "确认后"} value={cost.consume ? "pay" : "keep"}
        onChange={event => {
          const next = { ...cost, consume: event.target.value === "pay" };
          if (!next.consume) delete next.consumeQuantity;
          onChange(next);
        }}>
        <option value="keep">出示并保留</option>
        <option value="pay">交付并扣除</option>
      </select>
    </label>
    {cost.consume && <label>扣除数量
      <input type="number" aria-label={label + "扣除数量"} min={1} max={999999} step={1}
        value={cost.consumeQuantity === 0 ? "" : cost.consumeQuantity ?? 1}
        onChange={event => onChange({ ...cost, consumeQuantity: Number(event.target.value) })} /> 件
    </label>}
  </div>;
}
