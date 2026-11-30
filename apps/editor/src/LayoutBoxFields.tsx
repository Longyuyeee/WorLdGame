import type {WebLayoutBox} from '@world-studio/project-domain';
import {ReadingEffectNumberField} from './ReadingTextFields';

/** One set of bounds and keyboard-friendly fields for every page and reading scope. */
export function LayoutBoxFields({box,locked=false,onChange,reading=false,contentHeight=false,contentWidth=false}:{box:WebLayoutBox;locked?:boolean;onChange:(patch:Partial<WebLayoutBox>)=>void;reading?:boolean;contentHeight?:boolean;contentWidth?:boolean}){
 const labels=reading?['设备阅读横向偏移（%）','设备阅读纵向偏移（%）','设备阅读区域宽度（%）','设备阅读区域高度（%）']:['水平偏移','垂直偏移','组件宽度','组件高度'];
 return <fieldset disabled={locked}><legend>位置与尺寸</legend><label>相对位置<select aria-label={reading?'设备阅读区域锚点':'组件锚点'} value={box.anchor} onChange={e=>onChange({anchor:e.target.value as WebLayoutBox['anchor']})}>{(['top','middle','bottom'] as const).flatMap((y,i)=>(['left','center','right'] as const).map((x,j)=><option key={y+x} value={`${y}-${x}`}>{['顶部','中部','底部'][i]}{['左侧','居中','右侧'][j]}</option>))}</select></label><div className='skin-layout-numbers'>{([['x',-50,50],['y',-50,50],['width',12,100],['height',8,90]] as const).map(([key,min,max],i)=><ReadingEffectNumberField key={key} label={labels[i]!} value={box[key]} min={min} max={max} disabled={locked||key==='height'&&contentHeight||key==='width'&&contentWidth} onChange={n=>onChange({[key]:n})}/>)}</div></fieldset>;
}
