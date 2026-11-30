import { defaultWebPlayerScreens, WEB_PLAYER_SCREEN_LABELS, WEB_ADDITIONAL_LAYOUT_LABELS, type WebAdditionalLayoutSurface, type WebPlayerScreenId, type WebPlayerScreenPanel, type WebPlayerScreens } from "@world-studio/project-domain";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/other-screen-workspace.css";

const ranges = [["本页宽度", "width", 320, 1200, 20, "px"], ["本页圆角", "radius", 0, 40, 1, "px"], ["本页内边距", "padding", 12, 40, 1, "px"], ["本页不透明度", "opacity", 55, 100, 1, "%"], ["本页文字大小", "fontSize", 12, 24, 1, "px"]] as const;

export type OtherScreenMode = "style" | "layout";
const screenModes = [["style", "窗体样式", "assets"], ["layout", "自由布局", "appearance"]] as const;

function CopyPanelStyleDialog({ source, onApply, onClose }: {
  source: WebPlayerScreenId;
  onApply: (destinations: readonly WebPlayerScreenId[]) => void;
  onClose: () => void;
}) {
  const targets = (Object.keys(WEB_PLAYER_SCREEN_LABELS) as WebPlayerScreenId[]).filter(id => id !== source);
  const [destinations, setDestinations] = useState(targets);
  return <WorkspaceDialog title="统一窗体风格" location={`来源 · ${WEB_PLAYER_SCREEN_LABELS[source]}`} className="screen-style-copy-dialog" onClose={onClose}>
    <div className="screen-style-copy">
      <p>将当前页的圆角、内边距、不透明度、字号和入场动效复制到所选页面。</p>
      <fieldset>
        <legend>应用到哪些页面</legend>
        {targets.map(id => <label key={id}>
          <input type="checkbox" checked={destinations.includes(id)} onChange={event => {
            const checked = event.target.checked;
            setDestinations(current => checked ? [...current, id] : current.filter(target => target !== id));
          }} />{WEB_PLAYER_SCREEN_LABELS[id]}
        </label>)}
      </fieldset>
      <footer>
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="studio-primary" disabled={!destinations.length} onClick={() => onApply(destinations)}>
          {destinations.length ? `应用到 ${destinations.length} 页` : "应用风格"}
        </button>
      </footer>
    </div>
  </WorkspaceDialog>;
}

export function PlayerOtherScreenSettings({ screens, selected, onSelect, onChange, mode, onModeChange, layoutControls, screenTools, onEditBackground, freeLayout = false, additionalLayoutSurface = "additional", onSelectAdditionalLayout, savePreview }: {
  screens: WebPlayerScreens; selected: WebPlayerScreenId; onSelect: (id: WebPlayerScreenId) => void; onChange: (screens: WebPlayerScreens) => void;
  mode: OtherScreenMode; onModeChange: (mode: OtherScreenMode) => void;
  layoutControls?: ReactNode; screenTools?: ReactNode; onEditBackground: () => void; freeLayout?: boolean;
  additionalLayoutSurface?: WebAdditionalLayoutSurface; onSelectAdditionalLayout?: (id: WebAdditionalLayoutSurface) => void;
  savePreview?: {value:"save"|"load";onChange:(mode:"save"|"load")=>void};
}) {
  const panel = screens.panels[selected];
  const edit = (patch: Partial<WebPlayerScreenPanel>) => onChange({ ...screens, panels: { ...screens.panels, [selected]: { ...panel, ...patch } } });
  const [copyOpen, setCopyOpen] = useState(false);
  const styleBody = useRef<HTMLDivElement>(null);
  const layoutBody = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const body = mode === "layout" ? layoutBody.current : styleBody.current;
    if (body) body.scrollTop = 0;
  }, [selected, mode, additionalLayoutSurface]);
  const copyStyle = (destinations: readonly WebPlayerScreenId[]) => {
    const { radius, padding, opacity, fontSize, motion } = panel;
    const panels = { ...screens.panels };
    for (const id of destinations) panels[id] = { ...panels[id], radius, padding, opacity, fontSize, motion };
    onChange({ ...screens, panels });
    setCopyOpen(false);
  };
  return <section className="skin-screen-workbench" aria-label="其他页面编辑">
    <header className="skin-screen-header">
      <div className="skin-screen-selectors">
        <label>正在编辑的界面<select aria-label="正在编辑的界面" value={selected} onChange={event => onSelect(event.target.value as WebPlayerScreenId)}>{Object.entries(WEB_PLAYER_SCREEN_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {selected === "save" && savePreview && <label>存读档预览模式<select aria-label="存读档预览模式" value={savePreview.value}
          onChange={event => savePreview.onChange(event.target.value === "load" ? "load" : "save")}>
          <option value="save">保存进度</option><option value="load">读取进度</option>
        </select></label>}
        {selected === "additional" && onSelectAdditionalLayout && <label>附加内容布局页面<select aria-label="附加内容布局页面" value={additionalLayoutSurface}
          onChange={event => onSelectAdditionalLayout(event.target.value as WebAdditionalLayoutSurface)}>
          {Object.entries(WEB_ADDITIONAL_LAYOUT_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>}
      </div>
      <nav className="skin-screen-tabs" aria-label="页面编辑方式">
        {screenModes.map(([id, label, icon]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => onModeChange(id)}><StudioIcon name={icon} />{label}</button>)}
      </nav>
    </header>
    <div ref={layoutBody} className="skin-screen-body" hidden={mode !== "layout"} role="region" aria-label="页面自由布局">
      {layoutControls}
    </div>
    <div ref={styleBody} className="skin-screen-body" hidden={mode !== "style"} role="region" aria-label="页面窗体样式">
    <div className="skin-screen-actions">
      <button type="button" aria-haspopup="dialog" onClick={onEditBackground}>编辑页面背景</button>
      <button type="button" aria-haspopup="dialog" onClick={() => setCopyOpen(true)}>统一窗体风格</button>
    </div>
    {selected === "additional" && <small>总览、画廊、音乐、回想和结局共用窗体样式，各自的自由布局在对应页面编辑。</small>}
    {freeLayout && <small>本页宽度、位置与整页入场由自由布局控制。</small>}
    <div className="skin-screen-presets" aria-label="本页布局预设">
      <button type="button" disabled={freeLayout} onClick={() => edit({ width: 560, radius: 14, padding: 20, placement: "center" })}>紧凑卡片</button>
      <button type="button" disabled={freeLayout} onClick={() => edit({ width: 1040, radius: 28, padding: 32, placement: "center" })}>宽阔面板</button>
      <button type="button" disabled={freeLayout} onClick={() => edit({ width: 460, radius: 20, padding: 24, placement: "right" })}>侧边抽屉</button>
    </div>
    {ranges.map(([label, key, min, max, step, unit]) => <label className="skin-range" key={key}><span>{label}<span aria-hidden="true" className="skin-range-value">{panel[key]}{unit}</span></span><input aria-label={label} disabled={freeLayout && key === "width"} type="range" min={min} max={max} step={step} value={panel[key]} onChange={event => edit({ [key]: Number(event.target.value) })} /></label>)}
    <label>本页位置<select aria-label="本页位置" disabled={freeLayout} value={panel.placement} onChange={event => edit({ placement: event.target.value as WebPlayerScreenPanel["placement"] })}><option value="center">居中</option><option value="right">靠右</option></select></label>
    <label>本页入场动效<select aria-label="本页入场动效" disabled={freeLayout} value={panel.motion} onChange={event => edit({ motion: event.target.value as WebPlayerScreenPanel["motion"] })}><option value="none">无</option><option value="fade">渐显</option><option value="rise">轻盈上浮</option></select></label>
    {selected === "save" && <label>宽屏存档列数<select aria-label="宽屏存档列数" value={screens.saveColumns} onChange={event => onChange({ ...screens, saveColumns: Number(event.target.value) as 1 | 2 | 3 })}><option value="1">一列</option><option value="2">两列</option><option value="3">三列</option></select></label>}
    {selected === "ending" && <>
      <label>结局引导文字<input aria-label="结局引导文字" maxLength={50} value={screens.ending.caption} onChange={event => onChange({ ...screens, ending: { ...screens.ending, caption: event.target.value } })} /></label>
      <label>结局说明<textarea aria-label="结局说明" rows={3} maxLength={300} value={screens.ending.note} onChange={event => onChange({ ...screens, ending: { ...screens.ending, note: event.target.value } })} /></label>
      <label>返回按钮文字<input aria-label="返回按钮文字" maxLength={24} value={screens.ending.returnLabel} onChange={event => onChange({ ...screens, ending: { ...screens.ending, returnLabel: event.target.value } })} /></label>
    </>}
    {screenTools}
    <button type="button" onClick={() => { const defaults = defaultWebPlayerScreens(); onChange({ ...screens, panels: { ...screens.panels, [selected]: defaults.panels[selected] }, ...(selected === "save" ? { saveColumns: defaults.saveColumns } : {}) }); }}>恢复本页窗体默认</button>
    {selected === "ending" && <button type="button" onClick={() => onChange({ ...screens, ending: defaultWebPlayerScreens().ending })}>恢复结局文字默认</button>}
    </div>
    {copyOpen && <CopyPanelStyleDialog key={selected} source={selected} onApply={copyStyle} onClose={() => setCopyOpen(false)} />}
  </section>;
}
