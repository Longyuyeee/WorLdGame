import {useLayoutEffect,useRef,type RefObject} from 'react';
export interface LayoutScrollbarSize {width:number;height:number;}
export type LayoutScrollbarReport=(id:string,size:LayoutScrollbarSize)=>void;
/** Native scrollbars occupy space on some platforms. Feed the actual viewport back into layout. */
export function useLayoutScrollbarSize(root:RefObject<HTMLDivElement|null>,id:string,onReport:LayoutScrollbarReport|undefined){
 const scheduleRef=useRef<(()=>void)|null>(null);
 useLayoutEffect(()=>{
  const element=root.current;if(!element||!onReport)return;let frame=0;
  const measure=()=>{frame=0;if(element.offsetWidth>0&&element.offsetHeight>0)onReport(id,{width:Math.max(0,element.offsetWidth-element.clientWidth),height:Math.max(0,element.offsetHeight-element.clientHeight)});};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};scheduleRef.current=schedule;
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule);observer?.observe(element);schedule();
  return()=>{scheduleRef.current=null;cancelAnimationFrame(frame);observer?.disconnect();};
 },[root,id,onReport]);
 useLayoutEffect(()=>{scheduleRef.current?.();});
}
