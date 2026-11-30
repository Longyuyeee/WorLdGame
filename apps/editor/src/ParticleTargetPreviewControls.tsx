import {useEffect,useRef,useState} from "react";
import {validStageParticleTargetPreview,type StageParticleTargetPreview} from "@world-studio/player-shell/stage-effects";
export function ParticleTargetPreviewControls({onPreview}:{onPreview:(value:StageParticleTargetPreview|null)=>void}){
 const [enabled,setEnabled]=useState(false),[fields,setFields]=useState({x:"30",y:"0",duration:"4000"}),callback=useRef(onPreview);callback.current=onPreview;
 const value={x:Number(fields.x),y:Number(fields.y),duration:Number(fields.duration)},valid=Object.values(fields).every(s=>s.trim()!=="")&&validStageParticleTargetPreview(value);
 useEffect(()=>{callback.current(enabled&&valid?value:null);},[enabled,fields.x,fields.y,fields.duration,valid]);
 useEffect(()=>()=>callback.current(null),[]);
 const field=(key:keyof typeof fields,label:string,min:number,max:number,step:number)=><label>{label}<input type="number" aria-label={label} min={min} max={max} step={step} value={fields[key]} onChange={e=>setFields(f=>({...f,[key]:e.target.value}))}/></label>;
 return <details className="particle-starter-picker"><summary>移动发射参照试看（不改剧情）</summary><label className="effect-toggle"><input type="checkbox" aria-label="静音移动发射参照" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>临时移动发射参照点</label><small>只移动发射参照点，角色立绘保持原位。使用时间条或“静音试播一轮”，可直接比较整组跟随和出生后留在舞台。试看参数不保存到作品和方案。</small>{enabled&&<><div className="effect-values">{field("x","试看横向位移百分比",-100,100,.1)}{field("y","试看纵向位移百分比",-100,100,.1)}{field("duration","试看移动用时毫秒",100,30000,100)}</div><small>从效果开始发射时匀速移动，到指定用时后停在终点。横纵位移均以舞台尺寸为100%。</small>{!valid&&<p role="alert">试看位移需为−100%到100%，用时100–30000ms；修正后继续试看。</p>}</>}</details>;
}
