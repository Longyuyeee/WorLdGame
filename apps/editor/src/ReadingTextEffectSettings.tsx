import type { ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import type { ReadingObjectPreview } from "./reading-effect-selection";
import { ReadingEffectLibrary } from "./ReadingEffectLibrary";
import type { WebReadingEffectPreset } from "@world-studio/project-domain";
import { ReadingTextPresetTools } from "./ReadingTextPresetTools";
import type { ReadingTextPresetPreview } from "./ReadingTextPresetPreview";
import { ReadingRevealSettings } from "./ReadingRevealSettings";
import { ReadingEmphasisSettings } from "./ReadingEmphasisSettings";
import { ReadingTextMotionSettings } from "./ReadingTextMotionSettings";
import { ReadingTextEntranceSettings } from "./ReadingTextEntranceSettings";
import { ReadingEffectNumberField as NumberField, ReadingEffectColorField as ColorField } from "./ReadingTextFields";
import { useState } from "react";
import type { WebReadingObject, WebReadingObjectTarget, WebReadingTypography } from "@world-studio/project-domain";

const stroke = { width: 1, color: "#111425" }, shadow = { x: 0, y: 2, blur: 6, color: "#090b18", opacity: 70 };
const treatments: readonly { name: string; value: WebReadingTypography }[] = [
  { name: "清晰描边", value: { stroke } }, { name: "柔和阴影", value: { shadow } },
  { name: "月光辉光", value: { stroke: { width: .5, color: "#364872" }, shadow: { x: 0, y: 0, blur: 10, color: "#a7deff", opacity: 80 } } }
];
export type ReadingTextMode="decoration"|"reveal"|"entrance"|"emphasis"|"motion"|"library";
const presetGroups = { reveal: "reveal", entrance: "textEntrance", motion: "textMotion" } as const;
export function ReadingTextEffectSettings({ previewHelp,object, target, onChange, onReplay, effectPresets=[],onEffectPresetsChange,onObjectLibraryChange,selectedMode,onModeChange,onPreview,presetPreview,fonts,sampleText = "雨停了，窗外亮起一束温柔的光。这是一段阅读样式示例。" }: { previewHelp?:string|undefined;fonts?:readonly ReadingPartFontOption[]|undefined; onObjectLibraryChange?: ((object: WebReadingObject, library: readonly WebReadingEffectPreset[]) => void) | undefined; onPreview?:ReadingObjectPreview|undefined;presetPreview?:ReadingTextPresetPreview|undefined;effectPresets?:readonly WebReadingEffectPreset[];onEffectPresetsChange?:((value:readonly WebReadingEffectPreset[])=>void)|undefined;selectedMode?:ReadingTextMode;onModeChange?:((mode:ReadingTextMode)=>void)|undefined;sampleText?: string; object: WebReadingObject; target: WebReadingObjectTarget; onChange: (object: WebReadingObject) => void; onReplay: () => void }) {
  const [localMode,setLocalMode]=useState<ReadingTextMode>("decoration"),mode=selectedMode ?? localMode,setMode=(next:ReadingTextMode)=>{onPreview?.(undefined);setLocalMode(next);onModeChange?.(next);};
  const presetGroup = mode === "reveal" || mode === "entrance" || mode === "motion" ? presetGroups[mode] : undefined;
  const typography = object.typography ?? {};
  const update = (value: WebReadingTypography) => { const { typography: _old, ...rest } = object; onChange({ ...rest, ...(Object.keys(value).length ? { typography: value } : {}) }); };
  return <section className="reading-text-effects" aria-label="文字效果参数">
    {target === "text" && <nav className="reading-object-tasks" aria-label="文字效果编辑任务">{Object.entries({ decoration: "描边与阴影", reveal: "逐字呈现", entrance: "整段入场", emphasis: "重点词", motion: "连续动效",library:"效果库" } as const).filter(([id])=>id !== "library" || !!onEffectPresetsChange).map(([id, name]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id as typeof mode)}>{name}</button>)}</nav>}
    {target === "text" && presetGroup && onEffectPresetsChange && <ReadingTextPresetTools key={presetGroup} group={presetGroup}
      object={object} library={effectPresets} onLibraryChange={onEffectPresetsChange} onChange={onChange}
      onOpen={onPreview ? () => onPreview(undefined) : undefined} preview={presetPreview} sample={sampleText} fonts={fonts}/>}
    {(target !== "text" || mode === "decoration") && <><div className="reading-object-looks" role="group" aria-label="文字装饰起点">{treatments.map(preset => <button type="button" key={preset.name} onClick={() => update(structuredClone(preset.value))}>{preset.name}</button>)}</div>
    <small>装饰起点只替换当前对象的描边和阴影，保留字体、颜色与出现效果。高对比阅读会隐藏装饰。</small>
    <label className="reading-text-check"><input type="checkbox" aria-label="启用文字描边" checked={!!typography.stroke} onChange={event => { const next = { ...typography }; if (event.target.checked) next.stroke = { ...stroke }; else delete next.stroke; update(next); }} />文字描边</label>
    {typography.stroke && <div className="reading-text-fields"><NumberField label="描边宽度 px" value={typography.stroke.width} min={0} max={4} step={.1} onChange={width => update({ ...typography, stroke: { ...typography.stroke!, width } })} /><ColorField label="描边颜色" value={typography.stroke.color} onChange={color => update({ ...typography, stroke: { ...typography.stroke!, color } })} /></div>}
    <label className="reading-text-check"><input type="checkbox" aria-label="启用文字阴影" checked={!!typography.shadow} onChange={event => { const next = { ...typography }; if (event.target.checked) next.shadow = { ...shadow }; else delete next.shadow; update(next); }} />文字阴影／辉光</label>
    {typography.shadow && <div className="reading-text-fields"><ColorField label="阴影颜色" value={typography.shadow.color} onChange={color => update({ ...typography, shadow: { ...typography.shadow!, color } })} />{([["x", "阴影水平偏移 px", -12, 12], ["y", "阴影垂直偏移 px", -12, 12], ["blur", "阴影模糊 px", 0, 24], ["opacity", "阴影不透明度 %", 0, 100]] as const).map(([key, label, min, max]) => <NumberField key={key} label={label} value={typography.shadow![key]} min={min} max={max} onChange={value => update({ ...typography, shadow: { ...typography.shadow!, [key]: value } })} />)}</div>}
    <button type="button" disabled={!object.typography} onClick={() => { const { typography: _old, ...rest } = object; onChange(rest); }}>清除当前文字装饰</button></>}
    {target === "text" && mode === "reveal" && <>
      <ReadingRevealSettings previewHelp={previewHelp} onObjectLibraryChange={onObjectLibraryChange} fonts={fonts} sampleText={sampleText} object={object} onChange={onChange} onReplay={onReplay} onPreview={onPreview} effectPresets={effectPresets} onEffectPresetsChange={onEffectPresetsChange}/>
    </>}
    {target === "text" && mode === "entrance" && <>
      <ReadingTextEntranceSettings value={object.textEntrance} onReplay={onReplay} onChange={textEntrance => {
        const { textEntrance: _old, ...rest } = object;
        onChange({ ...rest, ...(textEntrance ? { textEntrance } : {}) });
      }}/>
    </>}
    {target === "text" && mode === "emphasis" && <ReadingEmphasisSettings onPreview={onPreview} effectPresets={effectPresets} onEffectPresetsChange={onEffectPresetsChange} object={object} sampleText={sampleText} onChange={onChange} onReplay={onReplay} />}
    {target === "text" && mode === "motion" && <>
      <ReadingTextMotionSettings label="正文" value={object.textMotion} onChange={textMotion => {
        const { textMotion: _old, ...rest } = object;
        onChange({ ...rest, ...(textMotion ? { textMotion } : {}) });
      }} />
      <button type="button" onClick={onReplay}>重播连续文字效果</button>
    </>}
    {target === "text" && mode === "library" && onEffectPresetsChange && <ReadingEffectLibrary onPreview={onPreview} library={effectPresets}
      onLibraryChange={onEffectPresetsChange} object={object} onObjectChange={onChange} presetPreview={presetPreview} sample={sampleText} fonts={fonts}/>}
  </section>;
}
