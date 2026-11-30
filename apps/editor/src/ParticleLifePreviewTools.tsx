import {useEffect,useRef,useState} from "react";
import type {StageParticleLifePoint} from "@world-studio/story-core";
import type {StageParticleLifePreview} from "@world-studio/player-shell/stage-effects";

export function ParticleLifePreviewTools({points,selected,preview,canCompare,onPreview}:{points:readonly StageParticleLifePoint[]|null;selected:number;preview:StageParticleLifePreview|null;canCompare:boolean;onPreview:(v:StageParticleLifePreview|null)=>void}){
 const point=points?.[selected],end=points?.[selected+1]?.at??point?.at??0,[duration,setDuration]=useState(1500),callbacks=useRef(onPreview);callbacks.current=onPreview;
 // Moving or deleting the selected boundary retargets an active inspection.
 // Value/easing edits keep the local playback clock running.
 useEffect(()=>{if(preview&&point)callbacks.current({...preview,phase:point.at,start:point.at,end,playing:preview.playing&&end>point.at});else if(preview&&!point)callbacks.current(null);},[selected,point?.at,end]);
 const target=(playing=false):StageParticleLifePreview=>({phase:point!.at,start:point!.at,end,playing,duration,applied:preview?.applied??false});
 return <section className="particle-life-preview-tools" aria-label="生命阶段试看">
 <header><strong>生命阶段试看</strong><span>{preview?.applied?"对照已应用效果":preview?"正在看当前草稿":"选择节点后定位"}</span></header>
 <div className="particle-life-point-actions"><button type="button" disabled={!point} onClick={()=>onPreview(target())}>定位当前节点</button><button type="button" disabled={!point||end<=point.at} aria-pressed={!!preview?.playing} onClick={()=>onPreview(target(!preview?.playing))}>{preview?.playing?"停止并回到节点":"循环当前区段"}</button></div>
 {preview&&<label>区段试播用时<select aria-label="生命区段试播用时" value={duration} onChange={e=>{const n=Number(e.target.value);setDuration(n);if(preview)onPreview({...preview,duration:n});}}><option value={3000}>慢看 · 每段3秒</option><option value={1500}>标准 · 每段1.5秒</option><option value={750}>快速 · 每段0.75秒</option></select></label>}
 {preview&&<><label>静止生命进度 · {preview.phase}%<input aria-label="粒子生命阶段取样" type="range" min={0} max={100} step={.1} value={preview.phase} onChange={e=>onPreview({...preview,phase:Number(e.target.value),playing:false})}/></label><label className="effect-toggle"><input aria-label="生命阶段对照已应用效果" type="checkbox" disabled={!canCompare} checked={preview.applied} onChange={e=>onPreview({...preview,applied:e.target.checked})}/>对照已应用效果</label><button type="button" onClick={()=>onPreview(null)}>回到整层演出</button></>}
 <details><summary>试看方式与限制</summary><small>{point?`选中寿命${point.at}%${end>point.at?` → ${end}%区段`:"，已是末点"}。`:"先修正曲线再试看。"}所有粒子同步到同一生命进度；暂不计发射、整层延迟和淡入出，保留大小差异、运动与各项变化。循环进度见舞台角标，停止后回到所选节点。{!canCompare?"本步尚无已应用的独立粒子效果可对照。":"对照使用同一生命进度，不改动草稿。"}</small></details>
 </section>;
}
