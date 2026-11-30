import {webLayoutContainerOverflow,type WebLayoutContainerSettings,type WebLayoutOverflowAxes} from '@world-studio/project-domain';

export function LayoutContainerOverflowFields({settings,onChange}:{settings:WebLayoutContainerSettings;onChange:(settings:WebLayoutContainerSettings)=>void}){
 const axes=webLayoutContainerOverflow(settings),setAxes=(value:WebLayoutOverflowAxes|undefined)=>{const {overflowAxes:_axes,...rest}=settings;onChange(value?{...rest,overflowAxes:value}:rest);};
 return <fieldset className='layout-sizing-fields' aria-label='容器滚动与裁切'><legend>滚动与裁切</legend>
  <p>只控制当前容器边界。子容器保留自身规则；要形成滚动区，请同时设置固定高度或最大高度。</p>
  <label>整体规则<select aria-label='容器内容溢出' disabled={!!settings.overflowAxes} value={settings.overflow} onChange={e=>onChange({...settings,overflow:e.target.value as typeof settings.overflow})}><option value='scroll'>在容器内滚动</option><option value='clip'>裁切到容器边界</option><option value='visible'>显示溢出部分</option></select></label>
  <div className='container-inline-actions'><button type='button' onClick={()=>setAxes({x:'clip',y:'scroll'})}>纵向阅读区</button><button type='button' onClick={()=>setAxes({x:'scroll',y:'clip'})}>横向卡片条</button><button type='button' onClick={()=>setAxes({x:'clip',y:'clip'})}>双向裁切</button></div>
  <label><input type='checkbox' aria-label='容器分别设置横向与纵向' checked={!!settings.overflowAxes} onChange={e=>setAxes(e.target.checked?{x:axes.x==='scroll'?'scroll':'clip',y:axes.y==='scroll'?'scroll':'clip'}:undefined)}/>分别设置横向与纵向</label>
  {settings.overflowAxes&&<>{(['x','y'] as const).map(axis=><label key={axis}>{axis==='x'?'横向':'纵向'}超出时<select aria-label={'容器'+(axis==='x'?'横向':'纵向')+'溢出'} value={settings.overflowAxes![axis]} onChange={e=>setAxes({...settings.overflowAxes!,[axis]:e.target.value as 'scroll'|'clip'})}><option value='scroll'>允许滚动</option><option value='clip'>裁切，禁止手动滚动</option></select></label>)}<small>分轴规则优先，原整体规则保留；取消分轴设置即可恢复。滚动条出现时，成员按实际可用宽度重新排列。</small></>}
 </fieldset>;
}
