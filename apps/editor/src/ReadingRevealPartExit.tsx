import { DEFAULT_WEB_READING_PART_EXIT, WEB_READING_REVEAL_EASINGS, WEB_READING_EXIT_ORDERS, type WebReadingPartExit, type WebReadingRevealPartStyle } from "@world-studio/project-domain";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";
import type { ReadingGlyph } from "@world-studio/player-shell/reading";
import { ReadingSequenceFields } from "./ReadingSequenceFields";

const effects = { fade: "柔和淡出", custom: "自定退出", instant: "到时立即隐藏" } as const;
export function ReadingRevealPartExit({ value, prefix, onChange, reference, onSample }: { value: WebReadingRevealPartStyle | undefined; prefix: string; reference?: readonly ReadingGlyph[] | undefined; onSample?: ((time: number) => void) | undefined; onChange: (value: WebReadingRevealPartStyle | undefined) => void | boolean }) {
  const exit = value?.exit;
  const replace = (next: WebReadingPartExit | undefined) => { const style = { ...value }; if (next) style.exit = next; else delete style.exit; return onChange(Object.keys(style).length ? style : undefined); };
  const patch = (field: keyof WebReadingPartExit, next: unknown) => replace(Object.assign({ ...exit! }, { [field]: next }));
  return <section className="reading-part-exit" aria-label={`${prefix}停留与退出设置`}>
    <label className="reading-text-check"><input type="checkbox" aria-label={`${prefix}本组停留后退出`} checked={!!exit} onChange={event => replace(event.target.checked ? { ...DEFAULT_WEB_READING_PART_EXIT } : undefined)} />本组出现后停留，再退出</label>
    <small>默认文字保持到下一句。开启后，从本组最后一个字入场完毕计时；退出保留原排版位置。阅读时点击显示全文、减少动态效果或立即显示设置会保留文字。</small>
    {exit && <><div className="reading-object-looks" role="group" aria-label={`${prefix}退出表现起点`}>{[
      { name: "柔光退场", style: { effect: "fade", hold: 1500, duration: 600, stagger: 0 } },
      { name: "逐字飘散", style: { effect: "custom", hold: 1200, duration: 650, stagger: 60, x: 12, y: -20, scale: 110, rotate: 8, blur: 6, easing: "ease-out", order: "forward" } },
      { name: "反向飘散", style: { effect: "custom", hold: 1200, duration: 650, stagger: 70, x: -12, y: -20, scale: 110, rotate: -8, blur: 6, easing: "ease-out", order: "reverse" } },
      { name: "中心解散", style: { effect: "custom", hold: 1000, duration: 600, stagger: 80, x: 0, y: -12, scale: 120, rotate: 0, blur: 6, easing: "ease-in-out", order: "center" } },
      { name: "两端消融", style: { effect: "fade", hold: 1400, duration: 700, stagger: 80, order: "edges" } },
      { name: "收拢消隐", style: { effect: "custom", hold: 1000, duration: 500, stagger: 0, x: 0, y: 0, scale: 65, rotate: 0, blur: 4, easing: "ease-in-out" } },
      { name: "停留切走", style: { effect: "instant", hold: 2000, stagger: 0 } }
    ].map(row => <button type="button" key={row.name} aria-label={`选择退出起点：${row.name}`} onClick={() => replace({ ...exit, ...row.style } as WebReadingPartExit)}>{row.name}</button>)}</div>
    <label>{prefix}本组退出方式<select aria-label={`${prefix}本组退出方式`} value={exit.effect} onChange={event => patch("effect", event.target.value)}>{Object.entries(effects).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    <label>{prefix}本组退出顺序<select aria-label={`${prefix}本组退出顺序`} value={exit.order ?? "forward"} onChange={event => patch("order", event.target.value)}>{Object.entries(WEB_READING_EXIT_ORDERS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    <div className="reading-text-fields"><NumberField label={`${prefix}本组整组停留 ms`} value={exit.hold} min={0} max={8000} step={50} onChange={n => patch("hold", n)} /><NumberField label={`${prefix}本组退出时长 ms`} value={exit.duration} min={100} max={1600} step={20} disabled={exit.effect === "instant"} onChange={n => patch("duration", n)} /><NumberField label={`${prefix}本组退出逐字错开 ms`} value={exit.stagger} min={0} max={240} step={5} onChange={n => patch("stagger", n)} /></div>
    {exit.effect === "custom" && <><div className="reading-text-fields">{([["x", "退出横向位移 px", -80, 80], ["y", "退出纵向位移 px", -80, 80], ["scale", "退出缩放 %", 20, 200], ["rotate", "退出旋转 °", -90, 90], ["blur", "退出模糊 px", 0, 16]] as const).map(([key, label, min, max]) => <NumberField key={key} label={`${prefix}本组${label}`} value={exit[key]} min={min} max={max} onChange={n => patch(key, n)} />)}</div><label>{prefix}本组退出缓动<select aria-label={`${prefix}本组退出缓动`} value={exit.easing} onChange={event => patch("easing", event.target.value)}>{Object.entries(WEB_READING_REVEAL_EASINGS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></>}
    <ReadingSequenceFields phase="退出" prefix={prefix} reference={reference} onSample={onSample} value={exit.sequence} stagger={exit.stagger} order={exit.order ?? "forward"} onChange={(sequence, stagger) => { const next = { ...exit }; if (sequence) next.sequence = sequence; else delete next.sequence; if (stagger !== undefined) next.stagger = stagger; return replace(next); }} />
    <small>顺序只改变退出时间，原文位置保持；中间与两端的对称单元同时退出。“同时退出”不增加批次等待，原错开值保留。播放速度同比调整停留和退出。</small></>}
  </section>;
}
