type Pivot={readonly pivotX:number;readonly pivotY:number};
const finite=(value:number)=>Number.isFinite(value)?value:"";
const numeric=(value:string)=>value === ""?NaN:Number(value);
export function CharacterMotionCenterSettings({prefix,pivotX,pivotY,onChange}:{prefix:string;pivotX?:number|undefined;pivotY?:number|undefined;onChange:(value:Pivot|undefined)=>void}) {
  const context=useContext(MotionEditingViewContext),owner=useId(),latest=useRef(onChange);latest.current=onChange;
  const bind=context?.bindPivot;
  useLayoutEffect(()=>{bind?.(pivotX !== undefined && pivotY !== undefined && Number.isFinite(pivotX) && Number.isFinite(pivotY)?{owner,pivotX,pivotY,label:`${context?.label ?? "剧情实例"} · ${prefix}动作中心`,onChange:value=>latest.current(value)}:null,owner);},[owner,pivotX,pivotY,prefix,context?.label,bind]);
  useLayoutEffect(()=>()=>bind?.(null,owner),[owner,bind]);
  const center=pivotX === undefined?"legacy":pivotX === 50 && pivotY === 100?"feet":pivotX === 50 && pivotY === 50?"middle":pivotX === 50 && pivotY === 0?"top":"custom";
  return <>
    <label>围绕哪里旋转和缩放<select aria-label={`${prefix}动作中心`} value={center} onChange={event=>{const value=event.target.value;onChange(value === "legacy"?undefined:{pivotX:value === "custom"?pivotX ?? 50:50,pivotY:value === "feet"?100:value === "top"?0:value === "custom"?pivotY ?? 50:50});}}><option value="legacy">默认表现中心 · 沿用原效果</option><option value="feet">立绘底部中心 · 脚底定住</option><option value="middle">立绘正中心 · 整体转动</option><option value="top">立绘顶部中心 · 上端定住</option><option value="custom">自定中心</option></select></label>
    {center !== "legacy" && <div className="motion-pivot-editor"><div className="motion-pivot-map" aria-hidden="true"><span style={{left:`${Number.isFinite(pivotX)?pivotX:50}%`,top:`${Number.isFinite(pivotY)?pivotY:50}%`}}>✚</span></div><div className="motion-shape-values"><label>中心横向（%）<input aria-label={`${prefix}中心横向`} type="number" min={0} max={100} step={.01} value={finite(pivotX!)} onChange={event=>onChange({pivotX:numeric(event.target.value),pivotY:pivotY!})}/></label><label>中心纵向（%）<input aria-label={`${prefix}中心纵向`} type="number" min={0} max={100} step={.01} value={finite(pivotY!)} onChange={event=>onChange({pivotX:pivotX!,pivotY:numeric(event.target.value)})}/></label></div></div>}
    <div className="motion-center-presets" role="group" aria-label={`${prefix}九宫格动作中心`}>{[0,50,100].flatMap((y,row)=>[0,50,100].map((x,column)=><button type="button" key={`${x}:${y}`} aria-label={`${prefix}中心设为${["上","中","下"][row]}${["左","中","右"][column]}`} aria-pressed={pivotX === x && pivotY === y} onClick={()=>onChange({pivotX:x,pivotY:y})}><span aria-hidden="true">{["↖","↑","↗","←","⊙","→","↙","↓","↘"][row*3+column]}</span></button>))}</div>
    <small>中心在立绘显示框内定位，左上为0%、右下为100%。只影响这一阶段，不改变人物站位锚点；位移仍会移动这个中心。选择明确中心后，可在右侧真实舞台拖动定位。</small>
  </>;
}
import { useContext, useId, useLayoutEffect, useRef } from "react";
import { MotionEditingViewContext } from "./motion-editing-view";
