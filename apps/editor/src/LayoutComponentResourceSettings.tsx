import { useEffect, useState } from "react";
import { webPlayerFontAssets, type CanonicalProject, type WebLayoutComponent, type WebLayoutComponentAppearance, type WebLayoutComponentFont, type WebLayoutVisualState, type WebPlayerNineSlice } from "@world-studio/project-domain";
import { ImageSelect } from "./PlayerSkinImageSettings";
import { patchLayoutComponentStyle } from "./layout-component-style";
import { LayoutStyleSource } from "./LayoutStyleSource";

const defaultFrame = (): WebPlayerNineSlice => ({ enabled: true, top: 8, right: 8, bottom: 8, left: 8 });
export function LayoutComponentResourceSettings({ allowImages=true, imageInheritsTheme=true, component, state, project, onChange, onOpenAssets, baseAppearance, labelPrefix = "组件" }: {
  allowImages?:boolean; imageInheritsTheme?:boolean; labelPrefix?: string | undefined; component: WebLayoutComponent; state: WebLayoutVisualState; project: CanonicalProject;
  baseAppearance?: WebLayoutComponentAppearance | undefined;
  onChange: (value: WebLayoutComponentAppearance | undefined) => void; onOpenAssets?: (() => void) | undefined;
}) {
  const active = component.kind === "button" ? state : "normal", style = component.appearance?.[active] ?? {}, normal = component.appearance?.normal ?? {};
  const inherited = active === "normal" ? baseAppearance?.normal ?? {} : { ...baseAppearance?.normal, ...normal, ...baseAppearance?.[active] }, font = style.font === "inherit" && active === "normal" && !baseAppearance ? "__inherit" : style.font ?? "__inherit";
  const fonts = webPlayerFontAssets(project), image = style.imageAssetId ?? inherited.imageAssetId ?? "";
  const frame = style.frame ?? inherited.frame ?? defaultFrame(), mode = style.frame === undefined ? "__inherit" : style.frame.enabled ? "slice" : "none";
  const edit = (patch: Parameters<typeof patchLayoutComponentStyle>[2]) => onChange(patchLayoutComponentStyle(component, active, patch));
  const [artOpen, setArtOpen] = useState(style.imageAssetId !== undefined || style.frame !== undefined);
  useEffect(() => { setArtOpen(style.imageAssetId !== undefined || style.frame !== undefined); }, [component.id, active]);
  const origin = (property: "font" | "imageAssetId" | "imageFit" | "frame", label: string) => baseAppearance ? <small className="layout-style-source">{style[property] !== undefined ? (labelPrefix === "本项" ? "本项覆盖" : labelPrefix === "部件" ? "当前部件覆盖" : "此条件覆盖") : "继承默认／普通外观"}</small> : <LayoutStyleSource component={component} state={active} property={property} label={label} project={project} onChange={onChange} />;
  return <section className="layout-component-resources" aria-label={`${labelPrefix}字体与状态素材`}>
    {component.kind !== "image" && <><label>{labelPrefix}字体<select aria-label={`${labelPrefix}字体`} value={font} onChange={event => edit({ font: event.target.value === "__inherit" ? undefined : event.target.value as WebLayoutComponentFont })}>
      <option value="__inherit">{baseAppearance ? "继承默认／普通外观字体" : active === "normal" ? "跟随游戏字体" : "继承普通状态字体"}</option>{(active !== "normal" || baseAppearance) && <option value="inherit">跟随游戏字体</option>}<option value="sans">系统黑体</option><option value="serif">系统宋体</option>
      {font.startsWith("asset:") && !fonts.some(row => `asset:${String(row.assetId ?? row.id)}` === font) && <option value={font}>字体缺失，请重新选择</option>}
      {fonts.map(row => <option key={String(row.assetId ?? row.id)} value={`asset:${String(row.assetId ?? row.id)}`}>{String(row.displayName ?? row.assetId)}</option>)}
    </select></label>{origin("font", `${labelPrefix}字体`)}<small>只影响当前对象；字体加载失败时使用可读回退。</small></>}
    {allowImages && component.kind === "button" && <details className="layout-state-art" open={artOpen} onToggle={event => setArtOpen(event.currentTarget.open)}><summary>本状态图片与九宫格</summary>
      <label className="skin-layout-check"><input aria-label={labelPrefix==='部件'?'自定义部件图片':'自定义按钮图片'} type="checkbox" checked={style.imageAssetId !== undefined} onChange={event => edit({ imageAssetId: event.target.checked ? inherited.imageAssetId ?? "" : undefined })} />{labelPrefix==='部件'?'自定义部件图片':'自定义按钮图片'}</label>
      <small>{!imageInheritsTheme ? "未覆盖时沿用共用图片或普通状态图片。" : active === "normal" ? "未覆盖时沿用全局按钮图片。" : "未覆盖时继承普通图片；普通也未覆盖时沿用全局状态图片。"}勾选后可明确不使用图片，仅保留底色与文字。</small>
      {origin("imageAssetId", "按钮图片")}
      {style.imageAssetId !== undefined && <ImageSelect project={project} label={`${labelPrefix}状态图片`} value={style.imageAssetId} emptyLabel="不使用图片（保留底色与文字）" onChange={imageAssetId => edit({ imageAssetId })} />}
      <label>按钮图片适配<select aria-label="按钮图片适配" value={style.imageFit ?? "__inherit"} onChange={event => edit({ imageFit: event.target.value === "__inherit" ? undefined : event.target.value as "stretch" | "cover" | "contain" })}><option value="__inherit">{baseAppearance ? "继承默认／普通外观" : active === "normal" ? "默认拉伸" : "继承普通状态"}</option><option value="stretch">拉伸填满</option><option value="cover">铺满并裁切</option><option value="contain">完整显示</option></select></label>
      {origin("imageFit", "图片适配")}
      <label>九宫格模式<select aria-label={`${labelPrefix}九宫格模式`} value={mode} onChange={event => edit({ frame: event.target.value === "__inherit" ? undefined : { ...frame, enabled: event.target.value === "slice" } })}><option value="__inherit">{active === "normal" ? "不单独设置" : "继承普通状态"}</option><option value="none">关闭九宫格</option><option value="slice">启用九宫格</option></select></label>
      {origin("frame", "九宫格")}
      {mode === "slice" && <div className="skin-layout-numbers">{([["top", "上"], ["right", "右"], ["bottom", "下"], ["left", "左"]] as const).map(([edge, label]) => <label key={edge}>{label}切边 px<input aria-label={`${labelPrefix}${label}切边`} type="number" min={0} max={64} step={1} value={Number.isFinite(frame[edge]) ? frame[edge] : ""} onChange={event => edit({ frame: { ...frame, [edge]: event.target.value === "" ? NaN : Number(event.target.value) } })} /></label>)}</div>}
      <small>{image ? "按原图像素切边，四边需保留图片中间区域；九宫格会接管图片拉伸与边角，状态图片和切边都会随模板保存。" : "没有有效图片时保留文字与配色，不绘制九宫格。"}高对比阅读会隐藏装饰底图。</small>
    </details>}
    {onOpenAssets && component.kind !== "image" && <button type="button" onClick={onOpenAssets}>{labelPrefix === "对象" ? "导入对象字体与图片" : labelPrefix === "部件" ? "导入部件字体与图片" : "导入组件字体与图片"}</button>}
  </section>;
}
