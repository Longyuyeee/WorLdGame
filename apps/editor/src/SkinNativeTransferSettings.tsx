import type { WebPlayerSkin } from "@world-studio/project-domain";
import { LAYOUT_BATCH_STYLE_LABELS } from "./layout-batch-plan";
import type { SkinLayerSelection } from "./skin-layer-transfer";
import { defaultSkinNativeSelection, skinNativeFields, skinNativeSources, skinNativeStyleValue, type SkinNativeTarget } from "./skin-native-object-transfer";

const stateLabels = { normal: "普通", hover: "悬停", pressed: "按下", selected: "选中", disabled: "禁用" };
const deviceLabel = (area: string) => area === "mobile" ? "手机覆盖" : "通用";

export function SkinNativeTransferSettings({ target, source, current, candidate, selections, onChange, active, onActive, disabled, hasPrevious }: {
  target: SkinNativeTarget;
  source: WebPlayerSkin;
  current: WebPlayerSkin;
  candidate: WebPlayerSkin | undefined;
  selections: Readonly<Record<string, SkinLayerSelection>>;
  onChange: (id: string, selection: SkinLayerSelection) => void;
  active: string;
  onActive: (id: string) => void;
  disabled: boolean;
  hasPrevious: boolean;
}) {
  return <section className="skin-layer-transfer" aria-label="逐个取用页面对象">
    {target.objects.map(object => {
      const { id, label } = object;
      const selection = selections[id] ?? defaultSkinNativeSelection(source, target.surface, object);
      const sources = skinNativeSources(source, target.surface, object);
      const fields = skinNativeFields(sources.find(row => row.id === selection.sourceId)?.style);
      const selectedCount = fields.filter(field => !selection.excluded.includes(field.key) && (
        selection.device === "both" || (selection.device === "mobile") === field.key.startsWith("mobile."))).length;
      return <fieldset key={id} className="skin-layer-transfer-row">
        <legend>{label}</legend>
        <label className="skin-bundle-checkbox"><input type="checkbox" checked={selection.keep} disabled={disabled}
          onChange={event => onChange(id, { ...selection, keep: event.target.checked })}/>
          {hasPrevious ? "沿用首次取用前的设置" : "保留此对象的设置"}</label>
        {!sources.length && <small>风格包没有这个类型的对象样式。</small>}
        {!selection.keep && sources.length > 0 && <label>取用来源<select aria-label={`${label}的取用来源`} value={selection.sourceId}
          aria-invalid={!selection.sourceId || undefined} disabled={disabled}
          onChange={event => onChange(id, { ...selection, sourceId: event.target.value, excluded: [] })}>
          <option value="">请选择来源</option>{sources.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select></label>}
        {!selection.keep && !!fields.length && <>
          <label>参数范围<select aria-label={`${label}的参数范围`} value={selection.device} disabled={disabled}
            onChange={event => onChange(id, { ...selection, device: event.target.value as SkinLayerSelection["device"] })}>
            <option value="both">通用与手机覆盖</option><option value="desktop">只取用通用参数</option><option value="mobile">只取用手机覆盖</option>
          </select></label>
          <details className="skin-layer-field-list" open={active === id || undefined}>
            <summary>取用参数 · {selectedCount}/{fields.length}</summary>
            <div>{fields.map(({ key, value }) => {
              const [area, state, field] = key.split(".");
              const inRange = selection.device === "both" || (selection.device === "mobile") === (area === "mobile");
              const before = skinNativeStyleValue(current, target.surface, id, key) || "默认";
              const taking = inRange && !selection.excluded.includes(key);
              const after = candidate ? skinNativeStyleValue(candidate, target.surface, id, key) || "默认" : taking ? value : before;
              return <label key={key} className="skin-bundle-checkbox"><input type="checkbox" checked={taking}
                disabled={disabled || !inRange} onChange={event => onChange(id, { ...selection, excluded: event.target.checked
                  ? selection.excluded.filter(excluded => excluded !== key) : [...selection.excluded, key] })}/>
                <span>{deviceLabel(area!)} · {stateLabels[state as keyof typeof stateLabels]} · {LAYOUT_BATCH_STYLE_LABELS[field as keyof typeof LAYOUT_BATCH_STYLE_LABELS] ?? field}
                  <small> {before} → {after}</small></span></label>;
            })}</div>
          </details>
        </>}
        <button type="button" aria-pressed={active === id} disabled={disabled} onClick={() => onActive(id)}>在画面定位</button>
      </fieldset>;
    })}
  </section>;
}
