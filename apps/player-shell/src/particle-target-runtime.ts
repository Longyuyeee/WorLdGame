import {createContext} from "react";
import type {StageParticleTarget} from "@world-studio/story-core";
export const ParticleTargetsContext=createContext<readonly StageParticleTarget[]>([]);
/** Read layout placement, never an axis-aligned screen box distorted by the camera. */
export function createParticleTargetReader(host:()=>SVGSVGElement|null,slot:string,targets:()=>readonly StageParticleTarget[]){
 let cached:HTMLElement|undefined;
 return ():StageParticleTarget|undefined=>{
  const target=targets().find(t=>t.slot===slot);if(!target)return undefined;
  const svg=host(),plane=svg?.closest('.player-stage-world,.stage-camera-plane');
  if(!cached?.isConnected||cached.dataset.stageSlot!==slot)cached=Array.from(plane?.querySelectorAll<HTMLElement>('[data-stage-slot]')??[]).find(el=>el.dataset.stageSlot===slot);
  if(!cached)return target;
  if(cached.getAttribute('aria-hidden')==='true'||cached.dataset.storyExitFinished==='true')return undefined;
  const style=getComputedStyle(cached);
  if(style.display==='none'||style.visibility==='hidden')return undefined;
  // A path-based portrait animation is independent of its stored placement.
  if(style.offsetPath&&style.offsetPath!=='none')return target;
  const container=cached.offsetParent??cached.parentElement,box=container?getComputedStyle(container):undefined;
  // clientWidth/clientHeight round fractional CSS pixels; that drifts at scaled preview sizes.
  const width=Number.parseFloat(box?.width??"")||svg?.clientWidth||0,height=Number.parseFloat(box?.height??"")||svg?.clientHeight||0;
  const percent=(raw:string,size:number,fallback:number)=>{const value=Number.parseFloat(raw);return !Number.isFinite(value)?fallback:raw.endsWith('%')?value:size>0?value/size*100:fallback;};
  return {...target,x:percent(style.left,width,target.x),y:percent(style.top,height,target.y)};
 };
}
