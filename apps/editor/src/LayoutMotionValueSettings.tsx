import { LayoutMotionCurveSettings } from "./LayoutMotionCurveSettings";
import { LayoutMotionOriginSettings } from "./LayoutMotionOriginSettings";
import { layoutMotionOrigin,setLayoutMotionOrigin } from "./layout-motion-origin";
import { useRef, useState } from "react";
import type { LayoutMotionPreviewContext } from "./LayoutMotionReusePreview";
import { LayoutMotionStageDialog } from "./LayoutMotionStageDialog";
import { reverseWebLayoutMotionRange,defaultWebLayoutMotionCue, isWebLayoutMotionCustom, WEB_LAYOUT_MOTION_TRACKS, type WebLayoutMotionCue, type WebLayoutMotionCustom, type WebLayoutMotionEffect, type WebLayoutMotionPhase, type WebLayoutMotionTrack } from "@world-studio/project-domain";

export function LayoutMotionValueSettings<T extends WebLayoutMotionCue | WebLayoutMotionEffect>({ value, phase, loop = false, onChange,previewContext }: { previewContext?:LayoutMotionPreviewContext|undefined; value: T; phase: WebLayoutMotionPhase; loop?: boolean; onChange: (value: T) => void }) {
  const [stageOpen,setStageOpen]=useState(false),stageEntry=useRef<HTMLButtonElement>(null);
  const symbols = { x: "↔", y: "↕", scale: "↗", rotate: "↻", opacity: "◒", brightness: "☀" };
  const [selection, setSelection] = useState<WebLayoutMotionTrack>("x");
  const custom = value.custom ?? defaultWebLayoutMotionCue(phase, "custom").custom!, tracks = custom.tracks;
  const enabled = Object.keys(tracks) as WebLayoutMotionTrack[], selected = tracks[selection] ? selection : enabled[0]!, definition = WEB_LAYOUT_MOTION_TRACKS[selected], range = tracks[selected]!;
  const changeCustom = (next: WebLayoutMotionCustom) => onChange({ ...value, custom: next });
  const endpoint = (key: "from" | "to", next: number) => changeCustom({ ...custom, tracks: { ...tracks, [selected]: { ...range, [key]: next } } });
  const finish = value.finish ?? (phase === "exit" ? "hold" : "restore");
  return <section className="layout-motion-values" aria-label="动效属性与结束方式">
    {value.preset === "custom" && previewContext && <><button ref={stageEntry} type="button" disabled={!previewContext.project || !isWebLayoutMotionCustom(value.custom)} title={!isWebLayoutMotionCustom(value.custom)?"请先修正自定属性，再打开舞台编辑。":undefined} onClick={()=>{setSelection(selected);setStageOpen(true);}}>在舞台编辑起点与终点</button><small>舞台工具支持路线节点、逐段控制柄，以及旋转／缩放／透明度／亮度关键帧。</small>{stageOpen && <LayoutMotionStageDialog value={value} phase={phase} context={previewContext} onApply={onChange} onClose={()=>{setStageOpen(false);requestAnimationFrame(()=>stageEntry.current?.focus({preventScroll:true}));}}/>}</>}
    {value.preset === "custom" && <fieldset><legend>自定属性</legend>
      <label>运动方式<select aria-label="自定运动方式" value={custom.path} onChange={event => changeCustom({ ...custom, path: event.target.value as WebLayoutMotionCustom["path"] })}><option value="once">从起点到终点</option><option value="roundtrip">到终点后返回起点</option></select></label>
      <div className="layout-motion-track-picker" aria-label="可编辑动效属性">{Object.entries(WEB_LAYOUT_MOTION_TRACKS).map(([key, item]) => <button type="button" key={key} data-track={key} aria-label={`${tracks[key as WebLayoutMotionTrack] ? "编辑" : "添加"}${item.label}`} aria-pressed={selected === key} onClick={() => { setSelection(key as WebLayoutMotionTrack); if (!tracks[key as WebLayoutMotionTrack]) changeCustom({ ...custom, tracks: { ...tracks, [key]: { from: item.neutral, to: item.neutral } } }); }}><span><i className="layout-motion-track-icon" aria-hidden="true">{symbols[key as WebLayoutMotionTrack]}</i>{item.label}</span><small>{tracks[key as WebLayoutMotionTrack] ? "已启用" : "添加"}</small></button>)}</div>
      <label>当前属性<select aria-label="当前动效属性" value={selected} onChange={event => setSelection(event.target.value as WebLayoutMotionTrack)}>{enabled.map(key => <option key={key} value={key}>{WEB_LAYOUT_MOTION_TRACKS[key].label}</option>)}</select></label>
      <div className="layout-motion-numbers">{(["from", "to"] as const).map(key => <label key={key}>{key === "from" ? "起点" : "终点"} {definition.unit}<input aria-label={`${definition.label}${key === "from" ? "起点" : "终点"}`} type="number" min={definition.min} max={definition.max} step={.1} value={Number.isFinite(range[key]) ? range[key] : ""} onChange={event => endpoint(key, event.target.value === "" ? NaN : Number(event.target.value))} /></label>)}</div>
      <details className="layout-motion-origin-fold"><summary>运动路径 · {custom.curve?"自定义曲线":"直线"}</summary><LayoutMotionCurveSettings custom={custom} onChange={changeCustom}/></details>
      <details className="layout-motion-origin-fold"><summary>动作中心 · {custom.origin?`${custom.origin.x}% / ${custom.origin.y}%`:"默认居中"}</summary><LayoutMotionOriginSettings custom={custom} onChange={(x,y,reset)=>{const next=setLayoutMotionOrigin(custom,x,y);if(reset){const {origin:_origin,...rest}=next;changeCustom(rest);}else changeCustom(next);}}/></details>
      <small>{selected === "x" || selected === "y" ? "位移相对组件自身宽高，正值向右／向下；不改变组件的基础布局。" : selected === "scale" ? "100% 是原尺寸，围绕所设动作中心统一缩放宽高。" : selected === "rotate" ? `围绕动作中心 ${layoutMotionOrigin(custom).x}% / ${layoutMotionOrigin(custom).y}% 旋转，正值为顺时针。` : selected === "opacity" ? "0% 完全透明，100% 使用组件原有透明度。" : "100% 保持原亮度。"}</small>
      <div className="layout-motion-actions"><button type="button" onClick={() => changeCustom({ ...custom, tracks: { ...tracks, [selected]: reverseWebLayoutMotionRange(range) } })}>交换起止值</button><button type="button" onClick={() => endpoint("from", definition.neutral)}>使用中性起点</button><button type="button" disabled={enabled.length <= 1 || !!custom.curve && (selected === "x" || selected === "y")} title={custom.curve && (selected === "x" || selected === "y")?"先将运动路径恢复直线，再移除位移属性。":undefined} onClick={() => { const next = { ...tracks }; delete next[selected]; changeCustom({ ...custom, tracks: next }); }}>移除所选属性</button></div>
    </fieldset>}
    <label>结束后<select aria-label="效果结束方式" value={finish} onChange={event => onChange({ ...value, finish: event.target.value as "restore" | "hold" })}><option value="restore">恢复原样</option><option value="hold">保留本项结束结果</option></select></label>
    <small>{phase === "exit" ? "退出画面在整组结束后移除；保留结果只作用于整组尚未结束的期间。" : finish === "hold" ? "保留到同阶段重播、明确停止、禁用、减少动效或离开页面；后续阶段仍可能覆盖相同属性。" : "本项完成后释放属性，显示基础外观或其他仍保留的效果。"}{loop ? "循环每轮从起点重播，保留只延续到下一轮。" : ""}{finish === "hold" && value.preset === "custom" && custom.path === "roundtrip" ? "往返以起点结束；需要停在终点时选择从起点到终点。" : ""}</small>
    {value.finish && <button type="button" onClick={() => { const { finish: _finish, ...rest } = value; onChange(rest as T); }}>使用阶段默认结束方式</button>}
  </section>;
}
