import type { WebChoiceOptionLook, WebReadingObject } from "@world-studio/project-domain";
import { ReadingEffectNumberField as NumberField, ReadingEffectColorField as ColorField } from "./ReadingTextFields";

const defaultStroke={width:1,color:"#111425"}, defaultShadow={x:0,y:2,blur:6,color:"#090b18",opacity:70};
export function ChoiceOptionDecorationSettings({patch,effective,onChange}:{patch:WebChoiceOptionLook;effective:WebReadingObject;onChange:(value:WebChoiceOptionLook)=>void}) {
  const edit=(key:"stroke"|"shadow",value:NonNullable<WebChoiceOptionLook["typography"]>[typeof key]|undefined)=>{
    const typography={...patch.typography}; if(value === undefined)delete typography[key];else Object.assign(typography,{[key]:value}); onChange({...patch,typography});
  };
  const stroke=effective.typography?.stroke,shadow=effective.typography?.shadow;
  return <section className="reading-text-fields" aria-label="本项文字装饰"><h4>描边与阴影</h4>
    {([ ["stroke","描边"],["shadow","阴影"] ] as const).map(([key,label])=><label key={key}>{label}<select aria-label={`本项${label}模式`} value={patch.typography && Object.hasOwn(patch.typography,key)?patch.typography[key] === null?"off":"on":"inherit"} onChange={event=>edit(key,event.target.value === "inherit"?undefined:event.target.value === "off"?null:structuredClone(effective.typography?.[key] ?? (key === "stroke"?defaultStroke:defaultShadow)))}><option value="inherit">继承统一{label}</option><option value="on">本项自定义{label}</option><option value="off">本项关闭{label}</option></select></label>)}
    {patch.typography?.stroke && stroke && <><NumberField label="本项描边宽度 px" min={0} max={4} step={.1} value={stroke.width} onChange={width=>edit("stroke",{...stroke,width})}/><ColorField label="本项描边颜色" value={stroke.color} onChange={color=>edit("stroke",{...stroke,color})}/></>}
    {patch.typography?.shadow && shadow && <><ColorField label="本项阴影颜色" value={shadow.color} onChange={color=>edit("shadow",{...shadow,color})}/>{([ ["x","水平偏移",-12,12],["y","垂直偏移",-12,12],["blur","模糊",0,24],["opacity","不透明度",0,100] ] as const).map(([key,label,min,max])=><NumberField key={key} label={`本项阴影${label}`} value={shadow[key]} min={min} max={max} onChange={value=>edit("shadow",{...shadow,[key]:value})}/>)}</>}
    <small>继承会跟随统一设置；“本项关闭”会明确去掉装饰。高对比阅读继续优先。</small>
  </section>;
}
