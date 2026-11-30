import type { JsonObject } from "@world-studio/project-domain";
import { variableOptionLabels } from "./variable-option-labels";
import { LAYOUT_VARIABLE_TYPE_LABELS, type LayoutVariableMapping, type LayoutVariableReference } from "./layout-interaction-reuse";
import "./styles/layout-interaction-reuse.css";

export function LayoutVariableMappingFields({ references, variables, mapping, onChange }: {
  references: readonly LayoutVariableReference[]; variables: readonly JsonObject[]; mapping: LayoutVariableMapping; onChange: (next: LayoutVariableMapping) => void;
}) {
  const labels = variableOptionLabels(variables);
  if (!references.length) return null;
  return <section className="layout-variable-mapping" aria-label="对应作品变量"><h4>对应当前作品的变量</h4><p>只显示类型相符的变量。自动对应后仍可调整；作品的初始值保持。</p>
    {references.map(reference => {
      const candidates = variables.filter(row => row.type === reference.type && typeof row.id === "string"), selected = candidates.find(row => row.id === mapping[reference.id]);
      return <label key={reference.id}><span title={`来源变量标识：${reference.id}`}>{reference.name} · {LAYOUT_VARIABLE_TYPE_LABELS[reference.type]}</span>{references.filter(row => row.name === reference.name).length > 1 && <small>来源标识：{reference.id}</small>}
        <select aria-label={`对应变量：${reference.name}`} value={selected ? mapping[reference.id] : ""} onChange={event => onChange({ ...mapping, [reference.id]: event.target.value })}><option value="">请选择{LAYOUT_VARIABLE_TYPE_LABELS[reference.type]}变量</option>{candidates.map(row => <option key={String(row.id)} value={String(row.id)}>{labels[String(row.id)]}</option>)}</select>
        {selected && <small>当前作品初始值：{String(selected.defaultValue)}</small>}{!candidates.length && <small>当前作品还没有此类型变量，可先到“变量与状态”创建后再使用。</small>}
      </label>;
    })}
  </section>;
}
