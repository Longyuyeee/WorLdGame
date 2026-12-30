import { BACKGROUND_APPEARANCE_RANGES } from "@world-studio/story-core";
import { BACKGROUND_COMPOSITION_STARTERS, BACKGROUND_LOOK_STARTERS, backgroundAppearanceForm, type BackgroundAppearanceForm } from "./background-appearance-authoring";
const labels = { x: "背景横向偏移", y: "背景纵向偏移", scale: "背景缩放倍率", rotation: "背景旋转角度", brightness: "背景亮度", contrast: "背景对比度", saturation: "背景饱和度", hue: "背景色相", sepia: "背景旧照色调", blur: "背景模糊" };
const units = { x: "%", y: "%", scale: "倍", rotation: "°", brightness: "%", contrast: "%", saturation: "%", hue: "°", sepia: "%", blur: "px" };
export function BackgroundAppearanceControls({ value, tab, disabled, onChange, onTab, navigation=true, showFit=true }: { value: BackgroundAppearanceForm; tab: "composition" | "color"; disabled: boolean; onChange: (value: BackgroundAppearanceForm) => void; onTab: (tab: "composition" | "color") => void; navigation?:boolean;showFit?:boolean }) {
  const presets = tab === "composition" ? BACKGROUND_COMPOSITION_STARTERS : BACKGROUND_LOOK_STARTERS;
  const fields = tab === "composition" ? ["x", "y", "scale", "rotation"] as const : ["brightness", "contrast", "saturation", "hue", "sepia", "blur"] as const;
  return <section className="background-look-controls" aria-label="背景外观设置">{navigation && <nav className="background-look-tabs" aria-label="背景外观任务"><button type="button" aria-pressed={tab === "composition"} onClick={() => onTab("composition")}>构图</button><button type="button" aria-pressed={tab === "color"} onClick={() => onTab("color")}>色调</button></nav>}
    <h3>{tab === "composition" ? "让背景对准想呈现的画面" : "为这一幕调出合适的氛围"}</h3>{disabled && <p>先选择背景图片；清除背景会保留原图外观，播放离开效果。</p>}
    <div className="background-look-starters">{presets.map(p => <button type="button" disabled={disabled} key={p.name} onClick={() => onChange({ ...value, ...Object.fromEntries(Object.entries(p.value).map(([k,v]) => [k,String(v)])) })}>{p.name}</button>)}</div>
    <fieldset disabled={disabled} className="background-look-fields">{tab === "composition" && showFit && <label>图片填充<select aria-label="背景图片填充" value={value.fit} onChange={e => onChange({ ...value, fit: e.target.value })}><option value="auto">跟随游戏布局</option><option value="cover">铺满画面，允许裁切</option><option value="contain">完整显示，允许留边</option></select></label>}{fields.map(key => <label key={key}>{labels[key]}（{units[key]}）<input type="number" aria-label={labels[key]} min={BACKGROUND_APPEARANCE_RANGES[key][0]} max={BACKGROUND_APPEARANCE_RANGES[key][1]} step={key === "scale" ? .01 : key === "x" || key === "y" || key === "blur" ? .1 : 1} value={value[key]} onChange={e => onChange({ ...value, [key]: e.target.value })}/></label>)}</fieldset>
    {tab === "composition" && <fieldset className="background-framing" disabled={disabled || value.fit === "contain"}>
      <label>横向取景 <output>{value.focusX}%</output>
        <input aria-label="横向取景" type="range" min="0" max="100" value={value.focusX} onChange={event => onChange({ ...value, focusX: event.target.value })}/>
      </label>
      <small>宽图铺满画面时，从最左取到最右。50% 为居中。</small>
    </fieldset>}
    <small>{tab === "composition" ? "可直接在右侧画面拖动背景；只移动背景，人物与镜头保留。Alt关闭0.5%吸附，Shift锁定单轴，Esc取消本次拖动；方向键微调，Shift加大步长。偏移或旋转可能露边，可增加倍率。" : "这里只改变背景；人物、对白和按钮保留原样。色调起点只替换本页参数，构图与转场保留。模糊使用游戏画面的CSS像素。"}</small>
    <button type="button" disabled={disabled} onClick={() => { const defaults = backgroundAppearanceForm(); onChange({ ...value, ...Object.fromEntries((tab === "composition" ? ["fit", "focusX", ...fields] : fields).map(key => [key, defaults[key as keyof BackgroundAppearanceForm]])) }); }}>{tab === "composition" ? "重置背景构图" : "重置背景色调"}</button>
  </section>;
}
