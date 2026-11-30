import { defaultWebLayoutMeter, isWebLayoutMeter, resolveWebLayoutMeter, webLayoutVariableValues, WEB_LAYOUT_METER_PRESETS, type CanonicalProject, type WebLayoutComponent, type WebLayoutMeter } from "@world-studio/project-domain";
import { variableOptionLabels } from "./variable-option-labels";
import "./styles/layout-meter-settings.css";

export function LayoutMeterSettings({ component, project, onChange, showText = false }: {
  component: WebLayoutComponent; project: CanonicalProject; onChange: (component: WebLayoutComponent) => void; showText?: boolean;
}) {
  const meter = component.meter!;
  const variables = project.variables.variables.filter(row => row.type === "number"), labels = variableOptionLabels(variables), variable = variables.find(row => row.id === meter.variableId);
  const edit = (patch: Partial<Pick<WebLayoutMeter, "variableId" | "min" | "max" | "direction" | "fill" | "track" | "borderColor" | "borderWidth" | "radius" | "label" | "digits" | "prefix" | "suffix" | "transitionMs">>) => onChange({ ...component, meter: { ...meter, ...patch } });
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
    {!valid && <p role="alert">最大值必须大于最小值，范围须为 ±10亿内的有限数值；颜色使用六位HEX，其余参数请按字段范围填写。</p>}
    <details><summary>填充方向、配色与变化效果</summary><div className="layout-meter-options">
      <label>填充方向<select aria-label="进度填充方向" value={meter.direction} onChange={event => edit({ direction: event.target.value as WebLayoutMeter["direction"] })}><option value="right">从左向右</option><option value="left">从右向左</option><option value="up">从下向上</option><option value="down">从上向下</option></select></label>
      {([["fill", "填充"], ["track", "轨道"], ["borderColor", "边框"]] as const).map(([key, name]) => <label key={key}>进度{name}颜色<span className="layout-meter-color"><input type="color" aria-label={`进度${name}颜色`} value={/^#[\da-f]{6}$/iu.test(meter[key]) ? meter[key] : "#000000"} onChange={event => edit({ [key]: event.target.value })} /><input type="text" aria-label={`进度${name}HEX`} maxLength={7} value={meter[key]} onChange={event => edit({ [key]: event.target.value })} /></span></label>)}
      <div className="layout-meter-fields">{number("进度边框宽度", "borderWidth", 0, 8)}{number("进度轨道圆角", "radius", 0, 60)}</div>
      {number("进度变化时长毫秒", "transitionMs", 0, 3000)}<small>0为立即更新；玩家开启减少动效时立即更新。横竖方向只改变填充，请在“位置与尺寸”调整条的形状。</small>
    </div></details>
    <details><summary>数值文案与格式</summary><div className="layout-meter-options">
      <label>数值标签<select aria-label="进度数值标签" value={meter.label} onChange={event => edit({ label: event.target.value as WebLayoutMeter["label"] })}><option value="fraction">当前值 / 最大值</option><option value="value">只显示当前值</option><option value="percent">范围内的百分比</option><option value="none">隐藏标签</option></select></label>
      <div className="layout-meter-fields"><label>前缀<input aria-label="进度文字前缀" maxLength={80} value={meter.prefix} onChange={event => edit({ prefix: event.target.value })} /></label><label>后缀<input aria-label="进度文字后缀" maxLength={80} value={meter.suffix} onChange={event => edit({ suffix: event.target.value })} /></label></div>
      <label>小数位数<select aria-label="进度小数位数" value={meter.digits} onChange={event => edit({ digits: Number(event.target.value) })}>{[0, 1, 2, 3].map(n => <option key={n} value={n}>{n} 位</option>)}</select></label>
      <small>百分比按最小值到最大值计算，例如范围20–120、当前70显示50%。超范围的填充会限制在0–100%，当前值标签仍保留实际值。</small>
    </div></details>
    <p className="layout-meter-result" role="status">按作品初始值：{result ? `${result.text} · 填充 ${Math.round(result.ratio * 100)}%${result.valid ? "" : "（使用回退内容）"}` : "请先修正参数"}</p>
    <small>在“状态试验”切换数值或点击预览里的变量按钮，查看真实填充变化。字体、组件背景和动效可在各自任务中继续调整。</small>
  </section>;
}
