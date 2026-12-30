import { defaultWebLayoutMeter, defaultWebLayoutMeterArtwork, isWebLayoutMeter, resolveWebLayoutMeter, webLayoutVariableValues, webPlayerCoverAssets, WEB_LAYOUT_METER_ARTWORK_LABELS, WEB_LAYOUT_METER_PRESETS, type CanonicalProject, type WebLayoutComponent, type WebLayoutMeter } from "@world-studio/project-domain";
import { variableOptionLabels } from "./variable-option-labels";
import "./styles/layout-meter-settings.css";

type MeterDraftPatch = Partial<Pick<WebLayoutMeter, "variableId" | "min" | "max" | "direction" |
  "fill" | "track" | "borderColor" | "borderWidth" | "radius" | "label" | "digits" |
  "prefix" | "suffix" | "transitionMs" | "segments" | "lowFill" | "showDuringChoices" | "artwork">>;

export function LayoutMeterSettings({ component, project, onChange, showText = false }: {
  component: WebLayoutComponent; project: CanonicalProject; onChange: (component: WebLayoutComponent) => void; showText?: boolean;
}) {
  const meter = component.meter!;
  const artwork = meter.artwork ?? defaultWebLayoutMeterArtwork;
  const images = webPlayerCoverAssets(project).map(asset => {
    const id = String(asset.assetId ?? asset.id);
    return { id, name: String(asset.displayName ?? id) };
  });
  const variables = project.variables.variables.filter(row => row.type === "number"), labels = variableOptionLabels(variables), variable = variables.find(row => row.id === meter.variableId);
  const edit = (patch: MeterDraftPatch) => onChange({ ...component, meter: { ...meter, ...patch } });
  const remove = (setting: "segments" | "lowFill") => {
    const { [setting]: _removed, ...rest } = meter;
    onChange({ ...component, meter: rest });
  };
  const valid = isWebLayoutMeter(meter), result = valid ? resolveWebLayoutMeter(meter, component.text, webLayoutVariableValues(project.variables.variables)) : null;
  const number = (label: string, key: "min" | "max" | "borderWidth" | "radius" | "transitionMs", min: number, max: number, step: string | number = 1) => <label>{label}<input aria-label={label} type="number" min={min} max={max} step={step} value={Number.isFinite(meter[key]) ? meter[key] : ""} onChange={event => edit({ [key]: event.target.value === "" ? NaN : Number(event.target.value) })} /></label>;
  return <section className="layout-meter-settings" aria-label="进度条设置">
    {showText && <label>变量不可用时的回退文字<textarea aria-label="模板组件文字" maxLength={200} value={component.text} onChange={event => onChange({ ...component, text: event.target.value })} /></label>}
    <label>显示哪个数值<select aria-label="进度绑定变量" value={meter.variableId} onChange={event => edit({ variableId: event.target.value })}><option value="">暂不绑定，显示回退内容</option>{meter.variableId && !variable && <option value={meter.variableId}>缺失或类型改变的变量</option>}{variables.map(row => <option key={String(row.id)} value={String(row.id)}>{labels[String(row.id)]}</option>)}</select></label>
    {!variables.length && <p>先到“章节与角色→变量”添加数值变量；现在仍可调整外观和布局、保存模板。</p>}
    {meter.variableId && !variable && <p role="alert">变量缺失或已改变类型。现在显示回退文字和空轨道，请重新选择数值变量。</p>}
    <div className="layout-meter-presets" aria-label="进度条可编辑起点">{Object.entries(WEB_LAYOUT_METER_PRESETS).map(([id, name]) => <button type="button" key={id} style={{ borderLeftColor: defaultWebLayoutMeter("", id as keyof typeof WEB_LAYOUT_METER_PRESETS).fill }} onClick={() => onChange({ ...component, meter: defaultWebLayoutMeter(meter.variableId, id as keyof typeof WEB_LAYOUT_METER_PRESETS) })}>套用{name}</button>)}</div>
    <small>起点会重设范围、方向、配色、文案和变化时长，保留绑定、位置、组件外观与动效。</small>
    <div className="layout-meter-fields">{number("进度最小值", "min", -1e9, 1e9, "any")}{number("进度最大值", "max", -1e9, 1e9, "any")}</div>
    {!valid && <p role="alert">最大值必须大于最小值，数值须在字段范围内，颜色使用六位 HEX。</p>}
    <label className="layout-meter-check"><input type="checkbox" checked={meter.showDuringChoices === true}
      onChange={event => edit({ showDuringChoices: event.target.checked })}/>在分支选择时继续显示</label>
    <details><summary>分格与低值提醒</summary><div className="layout-meter-options">
      <label>填充方式<select aria-label="进度填充方式" value={meter.segments ? "segments" : "continuous"}
        onChange={event => event.target.value === "segments" ? edit({ segments: { count: 3, gap: 6 } }) : remove("segments")}>
        <option value="continuous">连续填充</option><option value="segments">分格填充</option>
      </select></label>
      {meter.segments && <div className="layout-meter-fields">
        <label>格数<input aria-label="进度格数" type="number" min={2} max={24} step={1} value={Number.isFinite(meter.segments.count) ? meter.segments.count : ""}
          onChange={event => edit({ segments: { ...meter.segments!, count: event.target.valueAsNumber } })}/></label>
        <label>格间距（像素）<input aria-label="进度格间距" type="number" min={0} max={12} step={1} value={Number.isFinite(meter.segments.gap) ? meter.segments.gap : ""}
          onChange={event => edit({ segments: { ...meter.segments!, gap: event.target.valueAsNumber } })}/></label>
      </div>}
      <label className="layout-meter-check"><input type="checkbox" checked={!!meter.lowFill}
        onChange={event => event.target.checked ? edit({ lowFill: {
          atOrBelow: Number.isFinite(meter.min) && Number.isFinite(meter.max) ? meter.min + (meter.max - meter.min) / 4 : 0,
          color: "#e78c83",
        } }) : remove("lowFill")}/>低值时改变填充色</label>
      {meter.lowFill && <>
        <div className="layout-meter-fields">
          <label>低值上限<input aria-label="进度低值上限" type="number" min={-1e9} max={1e9} step="any"
            value={Number.isFinite(meter.lowFill.atOrBelow) ? meter.lowFill.atOrBelow : ""}
            onChange={event => edit({ lowFill: { ...meter.lowFill!, atOrBelow: event.target.valueAsNumber } })}/></label>
          <label>低值填充色<input aria-label="进度低值填充色" type="color" value={meter.lowFill.color}
            onChange={event => edit({ lowFill: { ...meter.lowFill!, color: event.target.value } })}/></label>
        </div>
        <small>数值小于或等于上限时使用提醒色。设置为剩余 1 次时，低值上限填写 1。</small>
      </>}
    </div></details>
    <details><summary>填充方向、配色与变化效果</summary><div className="layout-meter-options">
      <label>填充方向<select aria-label="进度填充方向" value={meter.direction} onChange={event => edit({ direction: event.target.value as WebLayoutMeter["direction"] })}><option value="right">从左向右</option><option value="left">从右向左</option><option value="up">从下向上</option><option value="down">从上向下</option></select></label>
      {([["fill", "填充"], ["track", "轨道"], ["borderColor", "边框"]] as const).map(([key, name]) => <label key={key}>进度{name}颜色<span className="layout-meter-color"><input type="color" aria-label={`进度${name}颜色`} value={/^#[\da-f]{6}$/iu.test(meter[key]) ? meter[key] : "#000000"} onChange={event => edit({ [key]: event.target.value })} /><input type="text" aria-label={`进度${name}HEX`} maxLength={7} value={meter[key]} onChange={event => edit({ [key]: event.target.value })} /></span></label>)}
      <div className="layout-meter-fields">{number("进度边框宽度", "borderWidth", 0, 8)}{number("进度轨道圆角", "radius", 0, 60)}</div>
      {number("进度变化时长毫秒", "transitionMs", 0, 3000)}<small>0为立即更新；玩家开启减少动效时立即更新。横竖方向只改变填充，请在“位置与尺寸”调整条的形状。</small>
    </div></details>
    <details><summary>进度条贴图</summary><div className="layout-meter-options">
      {(Object.entries(WEB_LAYOUT_METER_ARTWORK_LABELS) as [keyof typeof WEB_LAYOUT_METER_ARTWORK_LABELS, string][]).map(([key, label]) => <label key={key}>{label}
        <select aria-label={label} value={artwork[key]} onChange={event => edit({ artwork: { ...artwork, [key]: event.target.value } })}>
          <option value="">使用对应颜色</option>
          {artwork[key] && !images.some(image => image.id === artwork[key]) && <option value={artwork[key]}>原素材不可用</option>}
          {images.map(image => <option key={image.id} value={image.id}>{image.name}</option>)}
        </select>
      </label>)}
      <label>贴合方式<select aria-label="进度贴合方式" value={artwork.fit}
        onChange={event => edit({ artwork: { ...artwork, fit: event.target.value as typeof artwork.fit } })}>
        <option value="stretch">贴合容器</option><option value="cover">等比铺满</option><option value="contain">完整显示</option>
      </select></label>
      <small>先在素材库导入 PNG、JPEG 或 WebP。分格时每一格用同一套贴图，数值变化时裁切填充。低值贴图随低值提醒生效。</small>
    </div></details>
    <details><summary>数值文案与格式</summary><div className="layout-meter-options">
      <label>数值标签<select aria-label="进度数值标签" value={meter.label} onChange={event => edit({ label: event.target.value as WebLayoutMeter["label"] })}><option value="fraction">当前值 / 最大值</option><option value="value">只显示当前值</option><option value="percent">范围内的百分比</option><option value="none">隐藏标签</option></select></label>
      <div className="layout-meter-fields"><label>前缀<input aria-label="进度文字前缀" maxLength={80} value={meter.prefix} onChange={event => edit({ prefix: event.target.value })} /></label><label>后缀<input aria-label="进度文字后缀" maxLength={80} value={meter.suffix} onChange={event => edit({ suffix: event.target.value })} /></label></div>
      <label>小数位数<select aria-label="进度小数位数" value={meter.digits} onChange={event => edit({ digits: Number(event.target.value) })}>{[0, 1, 2, 3].map(n => <option key={n} value={n}>{n} 位</option>)}</select></label>
      <small>百分比按最小值到最大值计算，例如范围20–120、当前70显示50%。超范围的填充会限制在0–100%，当前值标签仍保留实际值。</small>
    </div></details>
    <p className="layout-meter-result" role="status">按作品初始值：{result ? `${result.text} · 填充 ${Math.round(result.ratio * 100)}%${result.low ? " · 低值提醒" : ""}${result.valid ? "" : "（使用回退内容）"}` : "请先修正参数"}</p>
    <small>在“状态试验”切换数值或点击预览里的变量按钮，查看真实填充变化。字体、组件背景和动效可在各自任务中继续调整。</small>
  </section>;
}
