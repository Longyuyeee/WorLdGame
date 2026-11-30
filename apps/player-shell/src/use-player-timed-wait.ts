import {useEffect,useRef} from 'react';
/** A script wait is a timed boundary, independent of automatic reading. Menus and
 * host suspension pause its remaining time; a different runtime boundary owns a new clock. */
export function usePlayerTimedWait(identity:string|null,milliseconds:number,active:boolean,onComplete:()=>void){
 const latest=useRef({active,onComplete});latest.current={active,onComplete};
 const clock=useRef<{identity:string|null;remaining:number;done:boolean}>({identity:null,remaining:0,done:false});
 useEffect(()=>{if(clock.current.identity!==identity)clock.current={identity,remaining:Math.max(0,milliseconds),done:false};const owner=clock.current;if(identity===null||!active||owner.done)return;const started=performance.now(),timer=setTimeout(()=>{if(clock.current!==owner||!latest.current.active)return;owner.remaining=0;owner.done=true;latest.current.onComplete();},owner.remaining);return()=>{clearTimeout(timer);if(!owner.done)owner.remaining=Math.max(0,owner.remaining-(performance.now()-started));};},[identity,milliseconds,active]);
}
