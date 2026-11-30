import {useState} from 'react';
import type {BurstFragmentEntry} from './particle-burst-fragments';
export function BurstPatternInspect({entries,onInspect,label='片段试看轮次'}:{entries:readonly BurstFragmentEntry[];onInspect:(index:number,at:number)=>void;label?:string}){
 const rounds=[...new Set(entries.flatMap(e=>e.round===undefined?[]:[e.round]))].sort((a,b)=>a-b),[selection,setSelection]=useState(0),round=rounds.includes(selection)?selection:rounds[0],indices=entries.flatMap((e,i)=>e.round===round?[i]:[]),first=indices[0],last=indices.at(-1);
 if(rounds.length<2)return null;
 return <section className='burst-pattern-inspect' aria-label='按轮试看'><label>选择一轮<select aria-label={label} value={round} onChange={e=>setSelection(Number(e.target.value))}>{rounds.map(r=><option value={r} key={r}>第{r+1}轮 · {entries.filter(e=>e.round===r).length}次</option>)}</select></label><div className='particle-life-point-actions'><button type='button' disabled={first===undefined} onClick={()=>{if(first!==undefined)onInspect(first,entries[first]!.row.at);}}>定位本轮首批</button><button type='button' disabled={last===undefined} onClick={()=>{if(last!==undefined)onInspect(last,entries[last]!.row.at);}}>定位本轮末批</button></div><small>定位只改变试看位置，不改变轮次或片段参数。</small></section>;
}
