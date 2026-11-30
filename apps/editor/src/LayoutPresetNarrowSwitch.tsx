export type LayoutPresetPanel = 'parameters' | 'preview';

export function LayoutPresetNarrowSwitch({panel,onChange}:{panel:LayoutPresetPanel;onChange:(panel:LayoutPresetPanel)=>void}){
 return <div className="layout-preset-narrow-switch" role="group" aria-label="窄屏预设视图">
  <button type="button" aria-pressed={panel==='parameters'} onClick={()=>onChange('parameters')}>参数与改动</button>
  <button type="button" aria-pressed={panel==='preview'} onClick={()=>onChange('preview')}>静音画面</button>
 </div>;
}
