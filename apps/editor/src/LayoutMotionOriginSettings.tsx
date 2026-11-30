import type { WebLayoutMotionCustom } from "@world-studio/project-domain";
import { layoutMotionOrigin } from "./layout-motion-origin";
const names=[["左上","上中","右上"],["左中","中心","右中"],["左下","下中","右下"]];
export function LayoutMotionOriginSettings({custom,onChange}:{custom:WebLayoutMotionCustom;onChange:(x:number,y:number,reset?:boolean)=>void}){
 const origin=layoutMotionOrigin(custom);
 return <section className="layout-motion-origin-settings" aria-label="自定义动作中心"><h3>旋转／缩放的动作中心</h3><div className="layout-motion-origin-grid" role="group" aria-label="动作中心九宫格">{[0,50,100].flatMap((y,j)=>[0,50,100].map((x,i)=><button type="button" key={`${x}:${y}`} aria-label={`动作中心：${names[j]![i]}`} aria-pressed={origin.x === x && origin.y === y} onClick={()=>onChange(x,y)}>{names[j]![i]}</button>))}</div><div className="layout-motion-origin-values">{(["x","y"] as const).map(axis=><label key={axis}>中心{axis === "x"?"横向":"纵向"} %<input type="number" min={0} max={100} step={.1} aria-label={`动作中心${axis === "x"?"横向":"纵向"}`} value={origin[axis]} onChange={e=>{if(e.target.value !== "")onChange(axis === "x"?Number(e.target.value):origin.x,axis === "y"?Number(e.target.value):origin.y);}}/></label>)}</div><button type="button" disabled={!custom.origin} onClick={()=>onChange(50,50,true)}>恢复默认中心</button><small>左上为0%／0%，右下为100%／100%。本效果所有端点与取样共用中心；位移本身仍沿组件横纵方向。</small></section>;
}
