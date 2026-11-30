import type { CanonicalProject, WebLayoutComponent, WebLayoutComponentAppearance, WebLayoutVisualState } from "@world-studio/project-domain";
import { LayoutComponentResourceSettings } from "./LayoutComponentResourceSettings";
import { patchLayoutComponentStyle } from "./layout-component-style";
import { LayoutStyleSource } from "./LayoutStyleSource";

export const LAYOUT_STATE_LABELS = { normal: "普通", selected: "选中", hover: "悬停", pressed: "按下", disabled: "禁用" } as const;
const numeric = [["fontSize", "字号", 10, 96, 16], ["radius", "圆角", 0, 48, 12], ["padding", "内边距", 0, 40, 8], ["borderWidth", "边框宽度", 0, 8, 1], ["opacity", "不透明度", 0, 100, 100]] as const;
const colors = [["color", "文字颜色", "#ffffff"], ["background", "背景颜色", "#362b51"], ["borderColor", "边框颜色", "#a38bc2"]] as const;
type StyleKey = "color" | "background" | "borderColor" | "fontSize" | "fontWeight" | "align" | "radius" | "padding" | "borderWidth" | "opacity";

export function LayoutComponentStyleSettings({ allowImages=true, imageInheritsTheme=true, component, state, onState, onChange, project, onOpenAssets, showStateNav = true, baseAppearance, labelPrefix = "组件" }: {
  component: WebLayoutComponent; state: WebLayoutVisualState; onState: (state: WebLayoutVisualState) => void;
  onChange: (appearance: WebLayoutComponentAppearance | undefined) => void;
  project: CanonicalProject; onOpenAssets?: (() => void) | undefined;
  allowImages?:boolean; imageInheritsTheme?:boolean; labelPrefix?: string | undefined; showStateNav?: boolean | undefined; baseAppearance?: WebLayoutComponentAppearance | undefined;
}) {
  const active = component.kind === "button" ? state : "normal", appearance = component.appearance ?? {};
  const style = appearance[active] ?? {}, inherited = active === "normal" ? baseAppearance?.normal ?? {} : { ...baseAppearance?.normal, ...appearance.normal, ...baseAppearance?.[active] };
  const edit = (key: StyleKey, value: string | number | undefined) => {
    onChange(patchLayoutComponentStyle(component, active, { [key]: value }));
  };
  const override = (key: StyleKey, label: string, fallback: string | number) => <label className="layout-style-override"><input type="checkbox" aria-label={`自定义${label}`} checked={style[key] !== undefined} onChange={event => edit(key, event.target.checked ? inherited[key] ?? fallback : undefined)} />自定义{label}</label>;
  const origin = (key: StyleKey, label: string) => baseAppearance ? <small className="layout-style-source">{style[key] !== undefined ? (labelPrefix === "本项" ? "本项覆盖" : ["区域","部件"].includes(labelPrefix) ? `当前${labelPrefix}覆盖` : "此条件覆盖") : inherited[key] !== undefined ? `继承默认／普通外观 · ${String(inherited[key])}` : "跟随作品样式"}</small> : <LayoutStyleSource component={component} state={active} property={key} label={label} project={project} onChange={onChange} />;
  return <section className="layout-component-style" aria-label={`所选${labelPrefix}外观`}>
    {component.kind === "button" && showStateNav && <><div className="layout-state-nav" role="group" aria-label="按钮状态">{Object.entries(LAYOUT_STATE_LABELS).map(([id, label]) => <button type="button" key={id} aria-pressed={active === id} onClick={() => onState(id as WebLayoutVisualState)}>{label}</button>)}</div><small>状态在真实预览中呈现。选中／悬停／按下／禁用预览不执行按钮动作；普通状态按游戏实际条件显示。</small></>}
    <p>{baseAppearance ? (labelPrefix === "本项" ? "只覆盖本项勾选的属性；其余继承统一外观。悬停、按下和选中可以分别设置。" : ["区域","部件"].includes(labelPrefix) ? `只覆盖当前${labelPrefix}设置的属性；未设置的内容继续跟随页面或共用外观。` : "只覆盖本条件设置的属性；其余继承默认外观。按钮交互状态继续生效。") : active === "normal" ? "未覆盖的属性跟随游戏主题。" : "未覆盖的属性继承普通状态；禁用状态默认降低透明度。"}</p>
    <LayoutComponentResourceSettings allowImages={allowImages} imageInheritsTheme={imageInheritsTheme} labelPrefix={labelPrefix} baseAppearance={baseAppearance} component={component} state={active} project={project} onChange={onChange} onOpenAssets={onOpenAssets} />
    <div className="layout-style-fields">
      {colors.filter(([key]) => component.kind !== "image" || key !== "color").map(([key, label, fallback]) => {
        const value = String(style[key] ?? inherited[key] ?? fallback), disabled = style[key] === undefined || value === "transparent";
        return <div className="layout-style-field" key={key}>{override(key, label, fallback)}<div className="layout-style-color"><input aria-label={`${labelPrefix}${label}`} type="color" disabled={disabled} value={/^#[a-f\d]{6}$/iu.test(value) ? value : fallback} onChange={event => edit(key, event.target.value)} /><input aria-label={`${labelPrefix}${label}HEX`} type="text" maxLength={7} spellCheck={false} placeholder={style[key] === undefined ? "继承中" : "#RRGGBB"} disabled={disabled} value={style[key] === undefined ? "" : value === "transparent" ? fallback : value} onChange={event => edit(key, event.target.value)} />{key !== "color" && style[key] !== undefined && <label className="layout-style-transparent"><input type="checkbox" aria-label={`${label}透明`} checked={value === "transparent"} onChange={event => edit(key, event.target.checked ? "transparent" : fallback)} />透明</label>}</div>{origin(key, label)}</div>;
      })}
      {numeric.filter(([key]) => component.kind !== "image" || key !== "fontSize").map(([key, label, min, max, fallback]) => <div className="layout-style-field" key={key}>{override(key, label, fallback)}<input aria-label={`${labelPrefix}${label}`} type="number" min={min} max={max} step={1} disabled={style[key] === undefined} placeholder="继承中" value={Number.isFinite(style[key]) ? Number(style[key]) : ""} onChange={event => edit(key, event.target.value === "" ? NaN : Number(event.target.value))} />{origin(key, label)}</div>)}
      {component.kind !== "image" && <><div className="layout-style-field">{override("fontWeight", "字重", "normal")}<select aria-label={`${labelPrefix}字重`} disabled={style.fontWeight === undefined} value={style.fontWeight ?? ""} onChange={event => edit("fontWeight", event.target.value)}><option value="" disabled>继承中</option><option value="normal">常规</option><option value="bold">加粗</option></select>{origin("fontWeight", "字重")}</div><div className="layout-style-field">{override("align", "文字对齐", component.kind === "button" ? "center" : "left")}<select aria-label={`${labelPrefix}文字对齐`} disabled={style.align === undefined} value={style.align ?? ""} onChange={event => edit("align", event.target.value)}><option value="" disabled>继承中</option><option value="left">左对齐</option><option value="center">居中</option><option value="right">右对齐</option></select>{origin("align", "文字对齐")}</div></>}
    </div>
    <button type="button" disabled={!appearance[active]} onClick={() => { const next = { ...appearance }; delete next[active]; onChange(Object.keys(next).length ? next : undefined); }}>恢复{LAYOUT_STATE_LABELS[active]}状态继承</button>
  </section>;
}
