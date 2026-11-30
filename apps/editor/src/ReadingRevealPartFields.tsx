import { DEFAULT_WEB_READING_REVEAL_TRANSFORM, WEB_READING_REVEAL_EASINGS, WEB_READING_REVEAL_ORIGINS, WEB_READING_TEXT_MOTION_LABELS, type WebReadingReveal, type WebReadingRevealPartStyle, type WebReadingObject } from "@world-studio/project-domain";
import { ReadingRevealPartAppearance, type ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import { ReadingTextMotionSettings } from "./ReadingTextMotionSettings";
import { ReadingRevealPartExit } from "./ReadingRevealPartExit";
import { ReadingSequenceFields } from "./ReadingSequenceFields";
import { useState } from "react";
import type { ReadingGlyph } from "@world-studio/player-shell/reading";
import { ReadingEffectNumberField as NumberField, ReadingEffectColorField as ColorField } from "./ReadingTextFields";
const effects = { instant: "到时立即显示", typewriter: "到时逐字显示", fade: "柔和淡入", rise: "向上浮现", custom: "自定入场" } as const;
export function ReadingRevealPartFields({ base, value, onChange, prefix, label, baseObject, fonts, mode, reference, onSequenceSample }: { mode?: "entrance" | "appearance" | "continuous" | "lifecycle"; reference?: readonly ReadingGlyph[] | undefined; onSequenceSample?: ((phase: "入场" | "退出", time: number) => void) | undefined; label: string; base: WebReadingReveal; value: WebReadingRevealPartStyle | undefined; onChange: (value: WebReadingRevealPartStyle | undefined) => void | boolean; prefix: string; baseObject?: WebReadingObject | undefined; fonts?: readonly ReadingPartFontOption[] | undefined }) {
  const [continuousOpen, setContinuousOpen] = useState(false);
  const patch = (key: keyof WebReadingRevealPartStyle, field: unknown) => { const next = { ...value }; if (field === undefined) delete next[key]; else Object.assign(next, { [key]: field }); onChange(Object.keys(next).length ? next : undefined); };
  const effective = { ...DEFAULT_WEB_READING_REVEAL_TRANSFORM, ...base, ...value };
  return <fieldset className="reading-reveal-part-fields"><legend>{label} · 局部表现</legend><div className="reading-reveal-part-current" aria-hidden="true">{label}<small>局部表现 · 其他文字沿用正文</small></div>
    {(!mode || mode === "entrance") && <><div className="reading-object-looks" role="group" aria-label={`${prefix}局部表现起点`}>{[
      { name: "柔焦点亮", value: { effect: "custom", blur: 8, scale: 112, duration: 600 } },
      { name: "逐字轻弹", value: { effect: "custom", y: 8, scale: 70, duration: 450, stagger: 45, easing: "cubic-bezier(0.34,1.56,0.64,1)" } },
      { name: "瞬间强调", value: { effect: "instant", stagger: 0 } },
      { name: "悬念留白", value: { delay: 650 } }
    ].map(row => <button type="button" key={row.name} onClick={() => onChange({ ...value, ...row.value } as WebReadingRevealPartStyle)}>{row.name}</button>)}</div>
    <label>{prefix}本组出现方式<select aria-label={`${prefix}本组出现方式`} value={value?.effect ?? "inherit"} onChange={event => patch("effect", event.target.value === "inherit" ? undefined : event.target.value)}><option value="inherit">继承正文出现方式</option>{Object.entries(effects).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    <label className="reading-text-check"><input type="checkbox" aria-label={`${prefix}独立设置本组时长`} checked={value?.duration !== undefined} onChange={event => patch("duration", event.target.checked ? base.duration : undefined)} />独立设置本组时长</label>
    {value?.duration !== undefined && <NumberField label={`${prefix}本组动效时长 ms`} value={value.duration} min={100} max={1600} step={20} onChange={duration => patch("duration", duration)} />}
    <label>{prefix}本组开始时间方式<select aria-label={`${prefix}本组开始时间方式`} value={value?.at === undefined ? "automatic" : "fixed"} onChange={event => patch("at", event.target.value === "fixed" ? 0 : undefined)}><option value="automatic">跟随编排与额外延迟</option><option value="fixed">固定在本句的开始时间</option></select></label>{value?.at !== undefined && <NumberField label={`${prefix}本组固定开始时间 ms`} value={value.at} min={0} max={24000} step={10} onChange={at => patch("at", at)} />}
    <div className="reading-text-fields"><NumberField label={`${prefix}本组额外延迟 ms`} disabled={value?.at !== undefined} value={value?.delay ?? 0} min={0} max={4000} step={20} onChange={delay => patch("delay", delay === 0 ? undefined : delay)} /><NumberField label={`${prefix}本组逐字错开 ms`} value={value?.stagger ?? 0} min={0} max={240} step={5} onChange={stagger => patch("stagger", stagger === 0 ? undefined : stagger)} /></div>
    {value?.at !== undefined && <small>固定时间从本句开始计算，额外延迟暂不使用；恢复跟随编排时原延迟重新生效。重复匹配同一规则的组共享设置。</small>}
    <small>延迟加在该组的基础开始时间后，错开按完整显示单元计算。到时立即显示仍遵守分组时间；时长只对有动画的出现方式生效。</small>
    <ReadingSequenceFields phase="入场" prefix={prefix} reference={reference} onSample={onSequenceSample ? time => onSequenceSample("入场", time) : undefined} value={value?.sequence} stagger={value?.stagger ?? 0} order={value?.glyphOrder ?? "forward"} onOrder={order => patch("glyphOrder", order === "forward" ? undefined : order)} onChange={(sequence, stagger) => { const next = { ...value }; if (sequence) next.sequence = sequence; else delete next.sequence; if (stagger !== undefined) next.stagger = stagger; return onChange(Object.keys(next).length ? next : undefined); }} />
    {effective.effect === "custom" && <details><summary>本组位移、缩放与柔焦</summary><div className="reading-text-fields">{([["x", "本组横向位移 px", -80, 80], ["y", "本组纵向位移 px", -80, 80], ["scale", "本组缩放 %", 20, 200], ["rotate", "本组旋转 °", -90, 90], ["blur", "本组模糊 px", 0, 16]] as const).map(([key, label, min, max]) => <NumberField key={key} label={`${prefix}${label}`} value={effective[key]} min={min} max={max} onChange={field => patch(key, field)} />)}</div>
      <label className="reading-text-check reading-reveal-opacity-toggle"><input type="checkbox" aria-label={`${prefix}独立设置本组起始不透明度`} checked={value?.arrivalOpacity !== undefined}
        onChange={event => patch("arrivalOpacity", event.target.checked ? effective.arrivalOpacity : undefined)} />独立设置本组起始不透明度</label>
      {value?.arrivalOpacity !== undefined && <NumberField label={`${prefix}本组起始不透明度 %`} value={value.arrivalOpacity} min={0} max={100} onChange={field => patch("arrivalOpacity", field)}/>}
      {value?.arrivalOpacity === undefined && <small>继承正文 · {effective.arrivalOpacity}%</small>}
      <label>{prefix}本组旋转与缩放中心<select aria-label={`${prefix}本组旋转与缩放中心`} value={value?.arrivalOrigin ?? "inherit"}
        onChange={event => patch("arrivalOrigin", event.target.value === "inherit" ? undefined : event.target.value)}>
        <option value="inherit">继承正文 · {WEB_READING_REVEAL_ORIGINS[base.arrivalOrigin ?? DEFAULT_WEB_READING_REVEAL_TRANSFORM.arrivalOrigin]}</option>
        {Object.entries(WEB_READING_REVEAL_ORIGINS).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
      </select></label>
      <label>{prefix}本组缓动<select aria-label={`${prefix}本组缓动`} value={effective.easing} onChange={event => patch("easing", event.target.value)}>{Object.entries(WEB_READING_REVEAL_EASINGS).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label></details>}
    </>}
    {(!mode || mode === "appearance") && <><label className="reading-text-check"><input type="checkbox" aria-label={`${prefix}本组独立文字颜色`} checked={value?.color !== undefined} onChange={event => patch("color", event.target.checked ? "#ffd58a" : undefined)} />独立文字颜色</label>
    {value?.color !== undefined && <ColorField label={`${prefix}本组文字颜色`} value={value.color} onChange={color => patch("color", color)} />}
    <div className="reading-reveal-actions"><label className="reading-text-check"><input type="checkbox" aria-label={`${prefix}本组加粗`} checked={value?.bold ?? false} onChange={event => patch("bold", event.target.checked ? true : undefined)} />加粗</label><label className="reading-text-check"><input type="checkbox" aria-label={`${prefix}本组下划线`} checked={value?.underline ?? false} onChange={event => patch("underline", event.target.checked ? true : undefined)} />下划线</label></div>
    <ReadingRevealPartAppearance inline={!!mode} value={value} base={baseObject} fonts={fonts} prefix={prefix} onChange={onChange} /></>}
    {(!mode || mode === "continuous") && <details open={mode === "continuous" || undefined} className="reading-part-continuous" onToggle={event => setContinuousOpen(event.currentTarget.open)}><summary hidden={mode === "continuous"}>{prefix}本组连续动效 · {value?.textMotion ? WEB_READING_TEXT_MOTION_LABELS[value.textMotion.effect] : "继承正文"}</summary>{(continuousOpen || mode === "continuous") && <><ReadingTextMotionSettings label={`${prefix}本组`} value={value?.textMotion} inherit onChange={motion => patch("textMotion", motion)} /><small>本组的相邻字错开从组内第一个显示单元重新开始，入场与循环表现可组合；重点词的独立动效优先。</small></>}</details>}
    {mode === "lifecycle" && <ReadingRevealPartExit value={value} prefix={prefix} onChange={onChange} reference={reference} onSample={onSequenceSample ? time => onSequenceSample("退出", time) : undefined} />}
    {!mode && <details><summary>{prefix}本组停留与退出 · {value?.exit ? "已开启" : "保持文字"}</summary><ReadingRevealPartExit value={value} prefix={prefix} onChange={onChange} reference={reference} onSample={onSequenceSample ? time => onSequenceSample("退出", time) : undefined} /></details>}
    {!mode && <><button type="button" disabled={!value || !Object.keys(value).length} onClick={() => onChange(undefined)}>清除本组局部设置</button><small>未设置参数继承正文。重点词规则的颜色、加粗与下划线更具体，匹配时优先；减少动态效果与高对比阅读设置继续生效。</small></>}
  </fieldset>;
}
