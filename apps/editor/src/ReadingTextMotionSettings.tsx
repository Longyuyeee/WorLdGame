import { defaultWebReadingTextMotion, WEB_READING_TEXT_MOTION_LABELS, WEB_READING_TEXT_MOTION_STARTS, type WebReadingTextMotion } from "@world-studio/project-domain";
import { ReadingEffectNumberField } from "./ReadingTextFields";

export function ReadingTextMotionSettings({ label, value, inherit = false, onChange }: { label: string; value: WebReadingTextMotion | undefined; inherit?: boolean; onChange: (value: WebReadingTextMotion | undefined) => void }) {
  const active = value && value.effect !== "none" ? value : undefined;
  return <section className="reading-text-motion-settings" aria-label={`${label}连续动效`}>
    <div className="reading-text-motion-starts" role="group" aria-label={`${label}动效起点`}>{(["wave", "float", "shake", "glow"] as const).map(effect => <button type="button" key={effect} aria-pressed={value?.effect === effect} onClick={() => onChange(defaultWebReadingTextMotion(effect))}><span aria-hidden="true">{{ wave: "≈", float: "↑", shake: "⌁", glow: "✧" }[effect]}</span>{WEB_READING_TEXT_MOTION_LABELS[effect]}</button>)}</div>
    <div className="reading-text-motion-starts" role="group" aria-label={`${label}短动效预设`}>
      <button type="button" onClick={() => onChange({ ...defaultWebReadingTextMotion("shake"), period: 450, stagger: 15, start: "after-glyph", repeat: 2 })}>短促轻颤</button>
      <button type="button" onClick={() => onChange({ ...defaultWebReadingTextMotion("glow"), stagger: 0, start: "after-line", delay: 200, repeat: 2 })}>句末微光</button>
    </div>
    <label>{label}动效<select aria-label={`${label}动效`} value={value?.effect ?? (inherit ? "inherit" : "none")} onChange={event => {
      const effect = event.target.value;
      if (effect === "inherit" || !inherit && effect === "none") onChange(undefined);
      else if (effect === "none") onChange(defaultWebReadingTextMotion(effect));
      else onChange({ ...(active ?? defaultWebReadingTextMotion(effect as WebReadingTextMotion["effect"])), effect: effect as WebReadingTextMotion["effect"] });
    }}>{inherit && <option value="inherit">继承正文动效</option>}{Object.entries(WEB_READING_TEXT_MOTION_LABELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    {active && <>
      <div className="reading-text-fields">{([["amplitude", `${label}动效幅度 px`, 0, 12, 1], ["period", `${label}动效周期 ms`, 400, 4000, 100], ["stagger", `${label}相邻字错开 ms`, 0, 240, 10]] as const).map(([key, name, min, max, step]) => <ReadingEffectNumberField key={key} label={name} min={min} max={max} step={step} value={active[key]} onChange={next => onChange({ ...active, [key]: next })} />)}</div>
      <fieldset className="reading-text-motion-timing">
        <legend>动效何时播放</legend>
        <div className="reading-text-fields">
          <label>{label}动效开始时机<select aria-label={`${label}动效开始时机`} value={active.start ?? "default"} onChange={event => {
            const { start: _old, ...rest } = active;
            const start = event.target.value as NonNullable<WebReadingTextMotion["start"]> | "default";
            onChange(start === "default" ? rest : { ...rest, start });
          }}><option value="default">默认节奏</option>{Object.entries(WEB_READING_TEXT_MOTION_STARTS).map(([start, title]) => <option key={start} value={start}>{title}</option>)}</select></label>
          <ReadingEffectNumberField label={`${label}动效延迟 ms`} min={0} max={3000} step={10} value={active.delay ?? 0} onChange={delay => onChange({ ...active, delay })}/>
          <label>{label}动效播放方式<select aria-label={`${label}动效播放方式`} value={active.repeat === undefined ? "loop" : "finite"} onChange={event => {
            const { repeat: _old, ...rest } = active;
            onChange(event.target.value === "loop" ? rest : { ...rest, repeat: 2 });
          }}><option value="loop">持续循环</option><option value="finite">播放指定次数</option></select></label>
          {active.repeat !== undefined && <ReadingEffectNumberField label={`${label}动效播放次数`} min={1} max={12} value={active.repeat} onChange={repeat => onChange({ ...active, repeat })}/>}
        </div>
        <small>按出字时序计算起点。指定次数播完后，文字回到静止状态。</small>
      </fieldset>
    </>}
    <small>{inherit ? "可覆盖正文动效，或选择静止让所选文字保持稳定。" : ""}玩家减少动效／闪烁时关闭文字运动。</small>
  </section>;
}
