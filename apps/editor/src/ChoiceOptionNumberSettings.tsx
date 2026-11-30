import { DEFAULT_WEB_READING_NUMBER, type WebChoiceOptionLook, type WebReadingObject } from "@world-studio/project-domain";

const labels:Record<string,string>={inherit:"跟随玩家设置",show:"显示",hide:"隐藏",decimal:"数字",padded:"补零数字",letters:"字母",start:"文字前",end:"文字后"};
export function ChoiceOptionNumberSettings({patch,effective,onChange}:{patch:WebChoiceOptionLook;effective:WebReadingObject;onChange:(value:WebChoiceOptionLook)=>void}) {
  const number=effective.number ?? DEFAULT_WEB_READING_NUMBER;
  const edit=(key:"display"|"format"|"side"|"size"|"gap",value:string|number|undefined)=>{const next={...patch.number};if(value === undefined)delete next[key];else Object.assign(next,{[key]:value});onChange({...patch,number:next});};
  return <fieldset className="choice-option-number-fields"><legend>本项编号布局</legend>
    {([ ["display","显示"],["format","格式"],["side","位置"],["size","尺寸"],["gap","间距"] ] as const).map(([key,label])=><div key={key}><label className="reading-text-check"><input type="checkbox" aria-label={`本项自定义编号${label}`} checked={patch.number?.[key] !== undefined} onChange={event=>edit(key,event.target.checked?number[key]:undefined)}/>自定义编号{label}</label>
      {key === "size" || key === "gap" ? <input aria-label={`本项编号${label}`} type="number" disabled={patch.number?.[key] === undefined} min={key === "size"?24:0} max={key === "size"?64:32} value={Number.isFinite(number[key])?number[key]:""} onChange={event=>edit(key,event.target.value === ""?NaN:Number(event.target.value))}/>:<select aria-label={`本项编号${label}`} disabled={patch.number?.[key] === undefined} value={number[key]} onChange={event=>edit(key,event.target.value)}>{Object.entries(key === "display"?{inherit:"跟随玩家设置",show:"显示",hide:"隐藏"}:key === "format"?{decimal:"1、2、3",padded:"01、02、03",letters:"A、B、C"}:{start:"文字前",end:"文字后"}).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select>}
      <small>{patch.number?.[key] === undefined?`继承统一 · ${labels[String(number[key])] ?? number[key]}`:"本项覆盖"}{key === "size" || key === "gap"?" px":""}</small></div>)}
    <small>只覆盖勾选的字段；编号仍按真实顺序生成。隐藏编号不会关闭数字选路快捷键。</small>
  </fieldset>;
}
