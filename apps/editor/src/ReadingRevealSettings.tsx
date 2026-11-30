import type { ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import { useState } from "react";
import { WEB_READING_EFFECT_PRESET_LIMIT, DEFAULT_WEB_READING_REVEAL_TRANSFORM, WEB_READING_REVEAL_EASINGS, WEB_READING_REVEAL_ORIGINS, isWebReadingObject, isWebReadingEffectPresets, type WebReadingEffectPreset, type WebReadingObject, type WebReadingReveal } from "@world-studio/project-domain";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";
import { ReadingRevealSequenceSettings } from "./ReadingRevealSequenceSettings";
import { ReadingRhythmSettings } from "./ReadingRhythmSettings";
import { useReadingReuseView } from "./reading-reuse-view";
import type { ReadingObjectPreview } from "./reading-effect-selection";

const labels = { instant: "立即显示", typewriter: "打字机", fade: "柔和逐字", rise: "轻盈浮现", custom: "自定单字入场" } as const;
const starters = [
  { id: "breeze", name: "清风拂入", icon: "↗", hint: "斜向滑入 · 轻快落定", x: -18, y: 10, scale: 100, rotate: 0, blur: 0, easing: "cubic-bezier(0.22,1,0.36,1)" },
  { id: "bloom", name: "轻弹绽放", icon: "✦", hint: "小字放大 · 轻弹落定", x: 0, y: 6, scale: 65, rotate: -8, blur: 0, easing: "cubic-bezier(0.34,1.56,0.64,1)" },
  { id: "focus", name: "雾中清晰", icon: "◉", hint: "柔焦散去 · 文字归位", x: 0, y: 0, scale: 112, rotate: 0, blur: 8, easing: "ease-out" },
  { id: "fall", name: "落字成句", icon: "↓", hint: "上方落入 · 轻弹归位", x: 0, y: -24, scale: 100, rotate: 5, blur: 0, easing: "cubic-bezier(0.34,1.56,0.64,1)" },
  { id: "turn", name: "旋字展开", icon: "↻", hint: "旋转缩放 · 柔和展开", x: 0, y: 0, scale: 80, rotate: -24, blur: 0, easing: "ease-out" },
  { id: "drift", name: "微光浮现", icon: "☁", hint: "向上轻移 · 柔焦渐显", x: 0, y: 16, scale: 96, rotate: 0, blur: 4, easing: "ease-in-out" }
] as const;
const geometry = (starter: typeof starters[number]) => ({ x: starter.x, y: starter.y, scale: starter.scale, rotate: starter.rotate, blur: starter.blur, easing: starter.easing });
function TransformFields({ value, onChange, prefix = "" }: { value: WebReadingReveal; onChange: (value: WebReadingReveal) => void; prefix?: string }) {
  const actual = { ...DEFAULT_WEB_READING_REVEAL_TRANSFORM, ...value };
  return <><div className="reading-text-fields">{([
    ["x", "入场横向位移 px", -80, 80], ["y", "入场纵向位移 px", -80, 80], ["scale", "入场缩放 %", 20, 200], ["rotate", "入场旋转 °", -90, 90], ["blur", "入场模糊 px", 0, 16], ["arrivalOpacity", "单字入场起始不透明度 %", 0, 100]
  ] as const).map(([key, label, min, max]) => <NumberField key={key} label={`${prefix}${label}`} value={actual[key]} min={min} max={max} onChange={field => onChange({ ...value, [key]: field })} />)}</div>
    <label>{prefix}旋转与缩放中心<select aria-label={`${prefix}旋转与缩放中心`} value={actual.arrivalOrigin} onChange={event => onChange({ ...value, arrivalOrigin: event.target.value as keyof typeof WEB_READING_REVEAL_ORIGINS })}>
      {Object.entries(WEB_READING_REVEAL_ORIGINS).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
    </select></label>
    <label>{prefix}单字入场缓动<select aria-label={`${prefix}单字入场缓动`} value={actual.easing} onChange={event => onChange({ ...value, easing: event.target.value as NonNullable<WebReadingReveal["easing"]> })}>{Object.entries(WEB_READING_REVEAL_EASINGS).map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select></label>
    <small>每字到出场时刻才显示，从设定的不透明度开始，最后回到原位、原大小和完全可见。位移正数向右或向下。</small></>;
}
function RevealStarterPanel({ object, onChange, onPreview, effectPresets, onEffectPresetsChange, sampleText, fonts }: { fonts?: readonly ReadingPartFontOption[] | undefined; sampleText: string; object: WebReadingObject; onChange: (object: WebReadingObject) => void; onPreview?: ReadingObjectPreview | undefined; effectPresets: readonly WebReadingEffectPreset[]; onEffectPresetsChange?: ((value: readonly WebReadingEffectPreset[]) => void) | undefined }) {
  const [selected, setSelected] = useReadingReuseView("reveal:starter", "breeze");
  const starter = starters.find(row => row.id === selected) ?? starters[0], starterName = selected === "current" ? "当前正文" : starter.name;
  const [draft, setDraft] = useReadingReuseView<WebReadingReveal>("reveal:parameters", { ...object.reveal, effect: "custom", interval: object.reveal?.interval ?? 40, duration: object.reveal?.duration ?? 320, ...(object.reveal?.rhythm ? { rhythm: object.reveal.rhythm } : {}), ...geometry(starter) });
  const [name, setName] = useReadingReuseView("reveal:name", "我的单字入场"), [message, setMessage] = useState("");
  const candidate = { ...object, reveal: draft }, valid = isWebReadingObject(candidate, "text"), duplicate = effectPresets.some(row => row.kind === "text" && row.name === name.trim());
  const update = (value: WebReadingReveal) => { onPreview?.(undefined); setDraft(value); setMessage(""); };
  return <details className="reading-reveal-starters" onToggle={event => { if (!event.currentTarget.open) onPreview?.(undefined); }}>
    <summary>从可调起点开始 · 六种单字入场</summary><p>选择起点，在这里调参并静音试看；确认后再应用到正文。其他文字外观、重点词和循环动效沿用当前草稿。</p>
    <button type="button" disabled={object.reveal?.effect !== "custom"} onClick={() => { if (object.reveal?.effect !== "custom") return; setSelected("current"); update(structuredClone(object.reveal)); }}>载入当前自定入场</button>
    <div className="reading-reveal-cards" role="group" aria-label="可调正文出现起点">{starters.map(row => <button type="button" key={row.id} aria-label={`选择出现起点：${row.name}`} aria-pressed={selected === row.id} onClick={() => { setSelected(row.id); update({ ...draft, ...geometry(row) }); }}><span aria-hidden="true">{row.icon}</span><strong>{row.name}</strong><small>{row.hint}</small></button>)}</div>
    <fieldset className="reading-reveal-candidate"><legend>出现起点参数 · {starterName}</legend><div className="reading-text-fields">{(!draft.group || draft.group === "character") && <NumberField label="起点逐字间隔 ms" value={draft.interval} min={15} max={160} onChange={interval => update({ ...draft, interval })} />}<NumberField label="起点单字动效时长 ms" value={draft.duration} min={100} max={800} step={20} onChange={duration => update({ ...draft, duration })} /></div><TransformFields value={draft} onChange={update} prefix="起点" />
      <ReadingRevealSequenceSettings onWorkspaceApply={onEffectPresetsChange ? (next, library) => { update(next); onEffectPresetsChange(library); } : undefined} baseObject={object} fonts={fonts} value={draft} onChange={update} sampleText={sampleText} prefix="起点" library={effectPresets} onLibraryChange={onEffectPresetsChange} onPreview={onPreview ? (reveal, label) => onPreview(reveal ? { ...object, reveal } : undefined, label) : undefined} /><ReadingRhythmSettings value={draft} onChange={update} />
    </fieldset>
    {!valid && <p role="alert">起点参数超出范围，请修正后试看或应用。</p>}
    <div className="reading-reveal-actions"><button type="button" disabled={!valid || !onPreview} onClick={() => onPreview?.(candidate, `出现起点 · ${starterName}`)}>静音试看出现起点</button><button type="button" onClick={() => onPreview?.(undefined)}>结束起点试看</button><button type="button" disabled={!valid || JSON.stringify(object.reveal) === JSON.stringify(draft)} onClick={() => { onPreview?.(undefined); onChange(structuredClone(candidate)); setMessage("已将出现起点应用到正文，可继续调整或撤销。"); }}>应用出现起点到正文</button></div>
    {onEffectPresetsChange && <details className="reading-effect-save"><summary>将这个起点保存复用</summary><label>出现预设名称<input aria-label="出现预设名称" maxLength={48} value={name} onChange={event => setName(event.target.value)} /></label><button type="button" disabled={!valid || !name.trim() || duplicate || effectPresets.length >= WEB_READING_EFFECT_PRESET_LIMIT} onClick={() => { const row: WebReadingEffectPreset = { id: `readingfx_${crypto.randomUUID().replaceAll("-", "")}`, name: name.trim(), kind: "text", value: { reveal: structuredClone(draft) } }; if (!isWebReadingEffectPresets([...effectPresets, row])) return; onPreview?.(undefined); onEffectPresetsChange([...effectPresets, row]); setMessage("已保存出现预设，在效果库勾选“逐字出现与标点”取用；应用外观后随工程保存。"); }}>保存为正文出现预设</button><small>只保存出现参数与停顿。{duplicate ? "名称已存在，请改名。" : `效果库 ${effectPresets.length}/${WEB_READING_EFFECT_PRESET_LIMIT}份。`}</small></details>}
    {message && <p role="status">{message}</p>}
  </details>;
}
export function ReadingRevealSettings({ previewHelp,onObjectLibraryChange, object, onChange, onReplay, onPreview, effectPresets, onEffectPresetsChange, sampleText, fonts, showStarters = true }: { showStarters?: boolean; previewHelp?:string|undefined;onObjectLibraryChange?: ((object: WebReadingObject, library: readonly WebReadingEffectPreset[]) => void) | undefined; fonts?: readonly ReadingPartFontOption[] | undefined; sampleText: string; object: WebReadingObject; onChange: (object: WebReadingObject) => void; onReplay: () => void; onPreview?: ReadingObjectPreview | undefined; effectPresets: readonly WebReadingEffectPreset[]; onEffectPresetsChange?: ((value: readonly WebReadingEffectPreset[]) => void) | undefined }) {
  const reveal = object.reveal ?? { effect: "typewriter", interval: 40, duration: 220 };
  const update = (value: WebReadingReveal) => { onPreview?.(undefined); onChange({ ...object, reveal: value }); };
  return <section className="reading-text-reveal" aria-label="正文出现效果"><h4>让正文怎样出现</h4>
    <div className="reading-object-looks" role="group" aria-label="正文出现预设">{Object.entries(labels).map(([id, label]) => <button type="button" key={id} aria-pressed={object.reveal?.effect === id} onClick={() => update({ ...reveal, effect: id as WebReadingReveal["effect"] })}>{label}</button>)}</div>
    <label>正文出现方式<select aria-label="正文出现方式" value={object.reveal?.effect ?? "inherit"} onChange={event => { if (event.target.value !== "inherit") update({ ...reveal, effect: event.target.value as WebReadingReveal["effect"] }); else { onPreview?.(undefined); const { reveal: _old, ...rest } = object; onChange(rest); } }}><option value="inherit">跟随游戏文字设置</option>{Object.entries(labels).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label>
    {object.reveal && reveal.effect !== "instant" && <><div className="reading-text-fields">{(!reveal.group || reveal.group === "character") && <NumberField label="逐字间隔 ms" value={reveal.interval} min={15} max={160} onChange={interval => update({ ...reveal, interval })} />}{reveal.effect !== "typewriter" && <NumberField label="单字动效时长 ms" value={reveal.duration} min={100} max={800} step={20} onChange={duration => update({ ...reveal, duration })} />}</div>{reveal.effect === "custom" && <TransformFields value={reveal} onChange={update} />}<ReadingRevealSequenceSettings onWorkspaceApply={onObjectLibraryChange ? (next, library) => { onPreview?.(undefined); onObjectLibraryChange({ ...object, reveal: next }, library); } : undefined} baseObject={object} fonts={fonts} value={reveal} onChange={update} sampleText={sampleText} library={effectPresets} onLibraryChange={onEffectPresetsChange} onPreview={onPreview ? (next, label) => onPreview(next ? { ...object, reveal: next } : undefined, label) : undefined} /><ReadingRhythmSettings value={reveal} onChange={update} /></>}
    <button type="button" onClick={() => { onPreview?.(undefined); onReplay(); }}>重播正文效果</button><small>{previewHelp ?? "点击正文可立即显示全文，再次点击继续剧情。"}玩家的立即显示、速度与减少动效设置优先；组合字符与注音保持完整。自定单字入场超过240个显示单元时改用轻量逐字淡入，超过600时使用整段呈现。</small>
    {showStarters && <RevealStarterPanel fonts={fonts} sampleText={sampleText} object={object} onChange={onChange} onPreview={onPreview} effectPresets={effectPresets} onEffectPresetsChange={onEffectPresetsChange} />}
  </section>;
}
