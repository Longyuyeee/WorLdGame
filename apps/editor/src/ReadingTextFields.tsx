export function ReadingEffectNumberField({ label, value, min, max, step = 1, onChange, disabled = false }: { label: string; value: number; min: number; max: number; step?: number; disabled?: boolean; onChange: (value: number) => void }) {
  return <label>{label}<input type="number" aria-label={label} min={min} max={max} step={step} disabled={disabled} value={Number.isFinite(value) ? value : ""} onChange={event => onChange(event.target.value === "" ? NaN : Number(event.target.value))} /></label>;
}
export function ReadingEffectColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label>{label}<span className="reading-text-color"><input aria-label={label} type="color" value={/^#[a-f\d]{6}$/iu.test(value) ? value : "#111425"} onChange={event => onChange(event.target.value)} /><input aria-label={`${label}HEX`} type="text" maxLength={7} spellCheck={false} value={value} onChange={event => onChange(event.target.value)} /></span></label>;
}
