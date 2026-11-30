import { defaultWebPlayerLayout, defaultWebLayoutPair, type WebPlayerSkin, type WebLayoutBox } from "@world-studio/project-domain";
import { selectedLayoutBox, replaceLayoutBox, type LayoutDevice } from "./player-layout-edit";
export function ReadingGroupPositionSettings({skin,device,onDevice,onChange,onEditLayout}:{skin:WebPlayerSkin;device:LayoutDevice;onDevice:(device:LayoutDevice)=>void;onChange:(skin:WebPlayerSkin)=>void;onEditLayout:()=>void}) {
  const layout=skin.layout ?? defaultWebPlayerLayout(), page=layout.reading, box=selectedLayoutBox(page,"reading",device,"primary")!;
  const write=(next:typeof page)=>onChange({...skin,layout:{...layout,reading:next}});
  const change=(patch:Partial<Pick<WebLayoutBox,"anchor"|"x"|"y"|"width"|"height">>)=>write(replaceLayoutBox(page,"reading",device,"primary",{...box,...patch}));
  return <section className="reading-group-position" aria-label="对话整组位置">
    <h4>▤ 对话整组位置</h4><p>正文、姓名、选项和继续提示随窗体排版。按设备调整整组位置；右侧预览同步切换。</p>
    <label>调整的设备<select aria-label="对话位置设备" value={device} onChange={event=>onDevice(event.target.value as LayoutDevice)}><option value="desktop">桌面</option><option value="mobile">手机</option></select></label>
    <label className="reading-text-check"><input type="checkbox" aria-label="启用对话自由位置" checked={page.enabled} onChange={event=>write({...page,enabled:event.target.checked})}/>启用自由位置</label>
    <fieldset disabled={!page.enabled}><legend>窗体位置与尺寸</legend>
      {device === "mobile" && <label className="reading-text-check"><input type="checkbox" aria-label="手机单独调整对话位置" checked={page.mobile !== null} onChange={event=>write({...page,mobile:event.target.checked?defaultWebLayoutPair("reading",true):null})}/>为手机单独调整</label>}
      <label>窗体锚点<select aria-label="对话窗体锚点" value={box.anchor} onChange={event=>change({anchor:event.target.value as WebLayoutBox["anchor"]})}>{([['top','上'],['middle','中'],['bottom','下']] as const).flatMap(([y,vertical])=>([['left','左'],['center','中'],['right','右']] as const).map(([x,horizontal])=><option key={`${y}-${x}`} value={`${y}-${x}`}>{vertical}{horizontal}</option>))}</select></label>
      <div className="reading-position-numbers">{([['x','对话水平偏移',-50,50],['y','对话垂直偏移',-50,50],['width','对话窗体宽度',12,100],['height','对话窗体高度',8,90]] as const).map(([key,label,min,max])=><label key={key}>{label} %<input type="number" aria-label={label} min={min} max={max} step={1} value={Number.isFinite(box[key])?box[key]:""} onChange={event=>change({[key]:event.target.value === ""?NaN:Number(event.target.value)})}/></label>)}</div>
      <button type="button" onClick={()=>change(defaultWebLayoutPair("reading",device === "mobile").primary)}>恢复当前设备窗体位置</button>
    </fieldset>
    <small>{device === "mobile" && page.mobile === null?"手机当前使用安全位置，首次改参会建立手机覆盖。":"桌面与手机分别保存；共享同一组阅读内容。"}屏幕空间不足或主区重叠时，播放器优先使用安全布局。</small>
    <button type="button" onClick={onEditLayout}>查看附加组件与画布布局</button>
  </section>;
}
