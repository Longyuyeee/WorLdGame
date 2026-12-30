import {useLayoutEffect,useReducer,useRef} from 'react';
import type {ReadingEventState,WebReadingEvent} from '@world-studio/project-domain';
export interface ConditionalStageClock {readonly elapsed:number;readonly started:boolean;}
/** Wake only at authored action/reading boundaries, never poll every frame. */
export function useConditionalStageClock(rules:readonly WebReadingEvent[],state:ReadingEventState,running:boolean):Readonly<Record<string,ConditionalStageClock>>{
 const active=rules.filter(r=>r.stage&&state.rows[r.id]?.active).map(r=>({id:r.id,key:`${state.key}:${r.id}:${state.rows[r.id]?.activation??0}`,times:[0,r.stage!.readingAt,...r.stage!.cues.map(c=>c.at)]}));
 return useStageClocks(active,running);
}
export function useStageClocks(entries: readonly {id:string;key:string;times:readonly number[]}[], running:boolean):Readonly<Record<string,ConditionalStageClock>>{
 const owners=useRef(new Map<string,{key:string;elapsed:number;started:boolean;since:number|null}>()),[revision,wake]=useReducer((n:number)=>n+1,0);
 const active=entries.map(row=>({...row,times:[...new Set(row.times)].sort((a,b)=>a-b)})),signature=JSON.stringify(active);
 useLayoutEffect(()=>{
  const now=performance.now(),ids=new Set(active.map(r=>r.id));let changed=false,remaining=Infinity;
  for(const id of owners.current.keys())if(!ids.has(id))owners.current.delete(id);
  for(const row of active){let clock=owners.current.get(row.id);if(!clock||clock.key!==row.key){clock={key:row.key,elapsed:0,started:false,since:null};owners.current.set(row.id,clock);}if(running){if(!clock.started){clock.started=true;changed=true;}clock.since=now;const next=row.times.find(t=>t>clock!.elapsed);if(next!==undefined)remaining=Math.min(remaining,next-clock.elapsed);}}
  if(changed)wake();
  const timer=running&&Number.isFinite(remaining)?setTimeout(()=>wake(),Math.max(1,Math.ceil(remaining))):undefined;
  return()=>{if(timer!==undefined)clearTimeout(timer);const stopped=performance.now();for(const clock of owners.current.values())if(clock.since!==null){clock.elapsed+=Math.max(0,stopped-clock.since);clock.since=null;}};
 },[signature,running,revision]);
 const now=performance.now();return Object.fromEntries(active.map(row=>{const clock=owners.current.get(row.id),valid=clock?.key===row.key;return [row.id,{started:valid&&clock.started,elapsed:valid?clock.elapsed+(clock.since===null?0:Math.max(0,now-clock.since)):0}];}));
}
