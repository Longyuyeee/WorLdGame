import type { CanonicalProject, WebPlayerSkin } from "@world-studio/project-domain";
import { defaultReadingTake, readingTakeFields, readingTakeSources, readingTakeSummary, skinReadingRows, type SkinReadingTarget } from "./skin-reading-transfer";
import type { SkinLayerSelection } from "./skin-layer-transfer";

export function SkinReadingTransferSettings({ project, target, source, current, candidate, selections, onChange, active, onActive, disabled, hasPrevious }: {
  project: CanonicalProject;
  target: SkinReadingTarget;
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
  return <section className="skin-layer-transfer" aria-label="逐个取用阅读对象">
    {skinReadingRows(target).map(row => {
      const selection = selections[row.id] ?? defaultReadingTake;
      const fields = readingTakeFields(source, row.target, selection.sourceId);
      const sources = readingTakeSources(source, row.target);
      return <fieldset key={row.id} className="skin-layer-transfer-row">
        <legend>{row.label}</legend>
        <label className="skin-bundle-checkbox"><input type="checkbox" checked={selection.keep} disabled={disabled}
          onChange={event => onChange(row.id, { ...selection, keep: event.target.checked })}/>
          {hasPrevious ? "沿用首次取用前的设置" : "保留此对象的设置"}</label>
        {!selection.keep && sources.length > 0 && <label>取用来源<select aria-label="取用来源" value={selection.sourceId} disabled={disabled}
          onChange={event => onChange(row.id, { ...selection, sourceId: event.target.value, excluded: [] })}>
          <option value="">风格包当前样式</option>
          {sources.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
        </select></label>}
        {!selection.keep && (fields.length ? <details className="skin-layer-field-list" open>
          <summary>取用参数 · {fields.filter(field => !selection.excluded.includes(field.key)).length}/{fields.length}</summary>
          <div>{fields.map(field => <label key={field.key} className="skin-bundle-checkbox">
            <input type="checkbox" checked={!selection.excluded.includes(field.key)} disabled={disabled}
              onChange={event => onChange(row.id, { ...selection, excluded: event.target.checked
                ? selection.excluded.filter(key => key !== field.key) : [...selection.excluded, field.key] })}/>{field.label}
          </label>)}</div>
        </details> : <small>风格包没有为这个对象设置可取用的参数。</small>)}
        <dl className="skin-layer-diff">
          <dt>当前</dt><dd>{readingTakeSummary(project, current, target, row.id)}</dd>
          {candidate && <><dt>取用后</dt><dd>{readingTakeSummary(project, candidate, target, row.id)}</dd></>}
        </dl>
        <button type="button" aria-pressed={active === row.id} disabled={disabled} onClick={() => onActive(row.id)}>在画面定位</button>
      </fieldset>;
    })}
  </section>;
}
