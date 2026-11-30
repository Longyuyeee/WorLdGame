import { useLayoutEffect, useRef, type ReactNode } from "react";
import { DEFAULT_BACKGROUND_APPEARANCE, backgroundAppearanceAt, backgroundAppearanceMotionDuration, backgroundArtworkStyle, type BackgroundAppearance, type BackgroundAppearanceMotion } from "@world-studio/story-core";
import { applyBackgroundAppearance, playBackgroundAppearance } from "./background-appearance-playback";
import "./player-background.css";
export function PlayerBackgroundArtwork({ id, role, appearance, motion, from, ready, reduced, sample, replay=0, onValue, onPlaying, children }: { id: string; role: string; appearance: BackgroundAppearance | undefined; motion?: BackgroundAppearanceMotion | null | undefined; from: BackgroundAppearance | undefined; ready: boolean; reduced: boolean; sample?: number | undefined; replay?: number | undefined; onValue: (value: BackgroundAppearance)=>void; onPlaying: (playing:boolean)=>void; children: ReactNode }) {
  const host=useRef<HTMLDivElement>(null),played=useRef(0),target=appearance??DEFAULT_BACKGROUND_APPEARANCE,start=from??motion?.from??DEFAULT_BACKGROUND_APPEARANCE;
  const callbacks=useRef({onValue,onPlaying});callbacks.current={onValue,onPlaying};
  const key=JSON.stringify({target,start,motion});
  useLayoutEffect(()=>{
    if(!ready)return;
    callbacks.current.onPlaying(false);
    const paint=(value:BackgroundAppearance)=>{applyBackgroundAppearance(host.current,value);callbacks.current.onValue(value);};
    const duration=backgroundAppearanceMotionDuration(motion),preview=sample!==undefined,play=!preview||replay>played.current;
    if(preview&&play)played.current=replay;
    if(!motion?.enabled||duration===0||reduced){paint(target);host.current?.setAttribute("data-appearance-time",String(duration));return;}
    if(!play){const elapsed=duration*sample!/100;paint(backgroundAppearanceAt(motion,start,target,elapsed));host.current?.setAttribute("data-appearance-time",String(elapsed));return;}
    const notify=callbacks.current.onPlaying;notify(true);
    const cancel=playBackgroundAppearance(host.current,motion,start,target,value=>callbacks.current.onValue(value),()=>callbacks.current.onPlaying(false));
    return()=>{cancel();notify(false);};
  },[id,key,ready,reduced,sample,replay]);
  return <div ref={host} className="player-background-artwork" data-background-artwork={role} style={backgroundArtworkStyle(target)}>{children}</div>;
}
