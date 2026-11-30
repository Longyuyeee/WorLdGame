import { isReadingRevealAppearanceField, READING_REVEAL_APPEARANCE_SETTINGS, READING_TEXT_PARAMETER_SETTINGS, type ReadingTextParameterGroup } from "./reading-text-parameter-reuse";

export function ReadingTextParameterPicker({
  group, picked, formatValue, formatOriginalValue, fields, scopeLabel = "", onChange,
}: {
  group: ReadingTextParameterGroup;
  picked: readonly string[];
  formatValue?: ((field: string) => string) | undefined;
  formatOriginalValue?: ((field: string) => string) | undefined;
  fields?: readonly string[];
  scopeLabel?: string;
  onChange: (value: readonly string[]) => void;
}) {
  const settings = READING_TEXT_PARAMETER_SETTINGS[group], visible = fields ?? Object.keys(settings.fields);
  const appearance = group === "reveal" ? visible.filter(isReadingRevealAppearanceField) : [];
  if (!appearance.length) return <ReadingParameterPicker settings={settings} picked={picked}
    formatValue={formatValue} formatOriginalValue={formatOriginalValue} fields={visible} scopeLabel={scopeLabel} onChange={onChange}/>;

  const cadence = visible.filter(field => !isReadingRevealAppearanceField(field));
  const pickedAppearance = picked.filter(isReadingRevealAppearanceField);
  const pickedCadence = picked.filter(field => !isReadingRevealAppearanceField(field));
  const lookControls = <ReadingParameterPicker settings={READING_REVEAL_APPEARANCE_SETTINGS} picked={pickedAppearance}
    formatValue={formatValue} formatOriginalValue={formatOriginalValue} fields={appearance} scopeLabel={scopeLabel}
    onChange={next => onChange([...pickedCadence, ...next])}/>;
  return <>
    {!!cadence.length && <ReadingParameterPicker settings={settings} picked={pickedCadence} formatValue={formatValue}
      formatOriginalValue={formatOriginalValue} fields={cadence} scopeLabel={scopeLabel} onChange={next => onChange([...next, ...pickedAppearance])}/>}
    {cadence.length ? <details className="reading-text-parameter-appearance" open={pickedAppearance.length ? true : undefined}>
      <summary>单字入场外观 · 已选 {pickedAppearance.length} / {appearance.length}</summary>{lookControls}
    </details> : lookControls}
  </>;
}

export function ReadingParameterPicker({ settings, picked, formatValue, formatOriginalValue, fields, scopeLabel = "", onChange }: {
  settings: { label: string; fields: Readonly<Record<string, string>>; shortcuts: readonly (readonly [string, readonly string[]])[] };
  picked: readonly string[];
  formatValue?: ((field: string) => string) | undefined;
  formatOriginalValue?: ((field: string) => string) | undefined;
  fields?: readonly string[] | undefined;
  scopeLabel?: string;
  onChange: (value: readonly string[]) => void;
}) {
  const action = formatValue ? "取用" : "保留";
  const available = fields ?? Object.keys(settings.fields);
  const shortcuts = settings.shortcuts.map(([label, selection]) => [label, selection.filter(field => available.includes(field))] as const)
    .filter(([, selection]) => selection.length > 0);
  return <div className="reading-text-parameter-picker">
    {formatValue && !!shortcuts.length && <div className="reading-text-parameter-picker-actions">
      {shortcuts.map(([label, selection]) => <button type="button" key={label} onClick={() => onChange(selection)}>{label}</button>)}
    </div>}
    <fieldset className="reading-text-parameter-picker-fields">
      <legend>{formatValue ? "要取用的" : "本句保留的"}{scopeLabel}{settings.label}参数</legend>
      {available.map(field => <label key={field} className="reading-text-check">
        <input type="checkbox" aria-label={`${action}${scopeLabel}${settings.label}参数：${settings.fields[field]}`}
          checked={picked.includes(field)} onChange={event => onChange(event.target.checked
            ? [...picked, field] : picked.filter(key => key !== field))}/>
        <span>{settings.fields[field]}{formatValue && <small>{formatValue(field)}</small>}
          {formatOriginalValue && <small>原值 · {formatOriginalValue(field)}</small>}</span>
      </label>)}
    </fieldset>
  </div>;
}
