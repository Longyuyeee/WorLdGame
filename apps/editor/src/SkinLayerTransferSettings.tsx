import type { SkinTransferPage } from "./skin-page-transfer";
import { compatibleSkinLayer, defaultSkinLayerSelection, skinLayerFields, skinLayerName, skinLayerSummary, skinTransferLayers, takeSkinLayer,
  type SkinLayer, type SkinLayerSelection, type SkinLayerTarget } from "./skin-layer-transfer";

const layerNumber = (index: number) => String(index + 1).padStart(2, "0");

export function SkinLayerTransferSettings({ pages, sourceId, onSource, targetPage, originalPage, target, selections, onChange, active, onActive, disabled }: {
  pages: readonly SkinTransferPage[];
  sourceId: string;
  onSource: (id: string) => void;
  targetPage: SkinTransferPage | undefined;
  originalPage?: SkinTransferPage | undefined;
  target: SkinLayerTarget;
  selections: Readonly<Record<string, SkinLayerSelection>>;
  onChange: (id: string, selection: SkinLayerSelection) => void;
  active: string;
  onActive: (id: string) => void;
  disabled: boolean;
}) {
  const sourceLayers = skinTransferLayers(pages.find(page => page.id === sourceId));
  const targetLayers = skinTransferLayers(targetPage);
  const originalLayers = skinTransferLayers(originalPage);
  return <section className="skin-layer-transfer" aria-label="逐个取用图层">
    <label>从哪个页面取用<select aria-label="图层来源页" value={sourceId} onChange={event => onSource(event.target.value)} disabled={disabled}>
      <option value="">选择包内页面</option>
      {pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
    </select></label>
    {target.layers.map(layer => {
      const row = targetLayers.find(item => item.kind === layer.kind && item.row.id === layer.id);
      if (!row) return null;
      const original = originalLayers.find(item => item.kind === layer.kind && item.row.id === layer.id) ?? row;
      const selection = selections[layer.id] ?? defaultSkinLayerSelection(row, []);
      const choices = sourceLayers.filter(item => compatibleSkinLayer(row, item));
      const picked = choices.find(item => item.row.id === selection.sourceId);
      const fields = picked ? skinLayerFields(picked) : [];
      const label = skinLayerName(row);
      const result = picked && !selection.keep && fields.some(field => !selection.excluded.includes(field.key))
        ? takeSkinLayer(original, picked, selection) : original;
      const sourceLabel = (item: SkinLayer) => {
        const name = skinLayerName(item);
        return choices.filter(other => skinLayerName(other) === name).length > 1
          ? `${name} · 图层 ${layerNumber(sourceLayers.indexOf(item))}` : name;
      };
      return <fieldset key={layer.id} className="skin-layer-transfer-row">
        <legend>{label}{row.kind === "container" ? " · 容器" : ""} · 图层 {layerNumber(targetLayers.indexOf(row))}</legend>
        <label className="skin-bundle-checkbox"><input type="checkbox" checked={selection.keep} disabled={disabled}
          onChange={event => onChange(layer.id, { ...selection, keep: event.target.checked })}/>{originalPage ? "沿用首次取用前的设置" : "保留此图层的设置"}</label>
        {!selection.keep && <>
          <label>从哪个图层取用<select aria-label={`图层来源 ${label} ${layer.id}`} value={selection.sourceId}
            aria-invalid={!!sourceId && !picked || undefined} disabled={disabled || !sourceId} onChange={event =>
              onChange(layer.id, { ...selection, sourceId: event.target.value, excluded: [] })}>
            <option value="">选择同类图层</option>
            {choices.map(item => <option key={item.row.id} value={item.row.id}>{sourceLabel(item)}</option>)}
          </select></label>
          {!choices.length && sourceId && <small>这个来源页没有同类图层。可以换来源页或勾选保留。</small>}
          {picked && row.kind === "container" && <label>应用到<select value={selection.device} disabled={disabled} onChange={event =>
            onChange(layer.id, { ...selection, device: event.target.value as SkinLayerSelection["device"] })}>
            <option value="both">桌面和手机</option><option value="desktop">仅桌面</option><option value="mobile">仅手机</option>
          </select></label>}
          {picked && (fields.length ? <details className="skin-layer-field-list">
            <summary>取用参数 · {fields.filter(field => !selection.excluded.includes(field.key)).length}/{fields.length}</summary>
            <div>{fields.map(field => <label key={field.key} className="skin-bundle-checkbox">
              <input type="checkbox" checked={!selection.excluded.includes(field.key)} disabled={disabled}
                onChange={event => onChange(layer.id, { ...selection, excluded: event.target.checked
                  ? selection.excluded.filter(key => key !== field.key) : [...selection.excluded, field.key] })}/>{field.label}
            </label>)}</div>
          </details> : <small>来源没有单独设置样式、字体或动效。</small>)}
        </>}
        <dl className="skin-layer-diff"><dt>当前</dt><dd>{skinLayerSummary(row)}</dd>
          <dt>取用后</dt><dd>{selection.keep && !originalPage ? "保留当前设置" : !selection.keep && !picked ? "待选择来源" : skinLayerSummary(result)}</dd></dl>
        <button type="button" aria-pressed={active === layer.id} disabled={disabled} onClick={() => onActive(layer.id)}>在画面定位</button>
      </fieldset>;
    })}
  </section>;
}
