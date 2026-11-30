import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PlayerStageCharacterV1 } from "./player-presentation-adapter";
import { ExternalPortraitImage, NativeAtlasImage } from "./NativeAtlasImage";
import { storyMotionStyle } from "./story-motion-style";
import { characterReactionKeyframes } from "./character-reaction-sequence";
import {characterPhaseTimingKeyframes} from './character-phase-axis-timing';
import { releaseAnimationsOnDetach } from "./owned-animations";
import { characterMotionHasPivot, characterMotionNeedsSpace, characterMotionRender, characterMotionTransform } from "./character-motion-space";
import type { PlayerPortraitFace } from "./use-character-face";
import type { ExternalPortraitView } from "./use-external-portrait";
import "./player-character-image.css";

type ResourceState="loading"|"ready"|"error"|"timeout"|"budget"|"released";
type Portrait={character:PlayerStageCharacterV1;key:string};
type Playhead={origin:string;time:number;observed:number;running:boolean};
const sourceKey=(character:PlayerStageCharacterV1)=>`${character.visualAssetId ?? character.assetId}:${character.url}`;
const role=(name:string)=>name.startsWith("story-combo-exit-")?"exit":name.startsWith("story-combo-enter-") || /story-(?:fade-in|rise-in|fade-out)$/u.test(name)?"enter":name.startsWith("story-combo-idle-") || /story-(?:breathe|sway|float)$/u.test(name)?"idle":"react";
const origin=(character:PlayerStageCharacterV1,part:string)=>part === "idle"?character.motionIdleKey ?? character.motionKey:part === "react"?character.motionReactionKey ?? character.motionKey:part === "exit"?character.motionExitKey ?? character.motionKey:character.motionKey;

/** One bounded outgoing portrait; animation playheads follow performance origins, not image IDs. */
export function PlayerCharacterImage({character,generation,face,external,hasExternal,paused=false,previewControlled=false,finishExitImmediately=false,onResourceState,onResourceFailure}:{character:PlayerStageCharacterV1;generation:number|string;face?:PlayerPortraitFace|undefined;external?:ExternalPortraitView|undefined;hasExternal?:boolean;paused?:boolean;previewControlled?:boolean;finishExitImmediately?:boolean;onResourceState:(state:ResourceState)=>void;onResourceFailure:()=>void}) {
  const main=useRef<HTMLDivElement>(null),outgoing=useRef<HTMLDivElement>(null),heads=useRef(new Map<string,Playhead>()),lastReady=useRef<Portrait|undefined>(undefined),applied=useRef(new WeakMap<Animation,string>());
  const ownMain=useCallback((element:HTMLDivElement|null)=>{main.current=element;return releaseAnimationsOnDetach(element);},[]);
  const ownOutgoing=useCallback((element:HTMLDivElement|null)=>{outgoing.current=element;return releaseAnimationsOnDetach(element);},[]);
  const key=sourceKey(character),[images,setImages]=useState<{key:string;previous?:Portrait;ready:boolean}>({key,ready:false});
  const renderMotion=characterMotionRender(character.motion),customPivot=characterMotionHasPivot(character.motion),needsSpace=characterMotionNeedsSpace(character.motion);
  const reactionDefinition=JSON.stringify([renderMotion?.composition?.reaction,renderMotion?.composition?.reactionTail]);
  const reactionFrames=useMemo(()=>renderMotion?characterReactionKeyframes(renderMotion):undefined,[reactionDefinition]);
  const phaseDefinition=JSON.stringify([renderMotion?.kind,renderMotion?.shape?.timing,renderMotion?.composition?.entrance?.kind,renderMotion?.composition?.entrance?.shape?.timing,renderMotion?.composition?.exit?.kind,renderMotion?.composition?.exit?.timing]);
  const phaseFrames=useMemo(()=>renderMotion?characterPhaseTimingKeyframes(renderMotion):'',[phaseDefinition]);
  const exitKey=character.motionExitKey ?? character.motionKey ?? JSON.stringify(character.motion?.composition?.exit),[finishedExit,setFinishedExit]=useState<string|undefined>();
  const hasExit=!!character.motion?.composition?.exit || character.motion?.kind === "fade-out";
  const exitFinished=hasExit && (!previewControlled && finishedExit === exitKey || finishExitImmediately);
  useEffect(()=>{if(finishExitImmediately && hasExit)setFinishedExit(exitKey);},[finishExitImmediately,exitKey,hasExit]);
  if(images.key !== key) setImages({key,ready:false,...(character.portraitFade && lastReady.current && lastReady.current.key !== key?{previous:lastReady.current}:{})});
  const previous=images.key === key?images.previous:undefined,fade=character.portraitFade ?? 0;
  useLayoutEffect(()=>{
    if(!needsSpace)return;
    const layers=[main.current,outgoing.current].filter((el):el is HTMLDivElement=>!!el);
    const update=()=>{for(const layer of layers){const art=layer.querySelector<HTMLElement>(".player-stage-character");if(!art)continue;const computed=getComputedStyle(art);for(const [name,value] of Object.entries({"--story-stage-width":layer.clientWidth,"--story-stage-height":layer.clientHeight,"--story-art-width":Number.parseFloat(computed.width) || art.offsetWidth,"--story-art-height":Number.parseFloat(computed.height) || art.offsetHeight})){const text=`${value}px`;if(art.style.getPropertyValue(name) !== text)art.style.setProperty(name,text);}}};
    let scheduled=0;
    const schedule=()=>{if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;update();});};
    update();const observer=typeof ResizeObserver === "undefined"?undefined:new ResizeObserver(schedule);
    for(const layer of layers){observer?.observe(layer);const art=layer.querySelector(".player-stage-character");if(art)observer?.observe(art);}
    window.addEventListener("resize",schedule);return ()=>{observer?.disconnect();cancelAnimationFrame(scheduled);window.removeEventListener("resize",schedule);};
  },[needsSpace,key,images.ready,previous?.key,character.motionKey,character.motionIdleKey,character.motionReactionKey,character.motionExitKey]);
  const latest=useRef(character);latest.current=character;
  const resource=useRef(onResourceState);resource.current=onResourceState;
  const loaded=(state:ResourceState)=>{
    resource.current(state);
    if(state === "ready") {lastReady.current={character:latest.current,key:sourceKey(latest.current)};setImages(value=>value.key === key?{...value,ready:true}:value);}
    else if(["error","timeout","budget"].includes(state))setImages(value=>value.key === key?{key,ready:true}:value);
  };
  const syncOutgoing=()=>{
    const current=main.current?.querySelector<HTMLElement>("[data-stage-slot]")?.getAnimations?.() ?? [];
    for(const animation of outgoing.current?.querySelector<HTMLElement>("[data-portrait-outgoing]")?.getAnimations?.() ?? []){const match=current.find(item=>(item as CSSAnimation).animationName === (animation as CSSAnimation).animationName);if(match && typeof match.currentTime === "number")animation.currentTime=match.currentTime;}
  };
  const capture=useCallback((element:HTMLElement)=>{
    const next=new Map<string,Playhead>(),observed=performance.now();
    for(const animation of element.getAnimations?.() ?? []){const name=(animation as CSSAnimation).animationName;if(!name?.startsWith("story-") || typeof animation.currentTime !== "number")continue;const part=role(name);next.set(part,{origin:origin(character,part) ?? "",time:animation.currentTime,observed,running:animation.playState === "running"});}
    heads.current=next;
  },[character.motionKey,character.motionIdleKey,character.motionReactionKey,character.motionExitKey,JSON.stringify(character.motion)]);
  // CSS animation objects can be recreated by a new image/atlas. Transfer only matching phases.
  useLayoutEffect(()=>{
    const element=main.current?.querySelector<HTMLElement>("[data-stage-slot]"),animations=element?.getAnimations?.() ?? [], now=performance.now();
    for(const animation of animations){
      const name=(animation as CSSAnimation).animationName;if(!name?.startsWith("story-"))continue;
      const part=role(name),id=origin(character,part) ?? "",head=heads.current.get(part);
      if(applied.current.get(animation) === id)continue;
      const syncPart=character.exitSyncPhase === "entrance"?"enter":character.exitSyncPhase === "reaction"?"react":character.exitSyncPhase;
      const anchor=part === "exit" && syncPart?heads.current.get(syncPart):undefined;
      const retained=head?.origin === id?head:undefined;
      const anchorTime=anchor && anchor.origin === character.exitSyncOrigin?anchor.time+(anchor.running?now-anchor.observed:0):undefined;
      // A newly requested exit waits for the retained phase's remaining time. If its
      // start already passed, play the exit now instead of seeking past the whole exit.
      animation.currentTime=retained?retained.time+(retained.running?now-retained.observed:0):anchorTime === undefined?0:Math.min(anchorTime,character.exitStartDelay ?? 0);
      applied.current.set(animation,id);
    }
    // The outgoing art follows this same performance while its opacity fades independently.
    syncOutgoing();
  },[key,character.motionKey,character.motionIdleKey,character.motionReactionKey,character.motionExitKey,JSON.stringify(character.motion),character.entranceStartDelay,character.reactionStartDelay,character.idleStartDelay,character.exitStartDelay,character.exitSyncPhase,character.exitSyncOrigin,images.ready]);
  useEffect(()=>{
    if(!previous || !images.ready || paused)return;
    const timer=setTimeout(()=>setImages(value=>value.key === key?{key,ready:true}:value),fade+200);
    return ()=>clearTimeout(timer);
  },[key,!!previous,images.ready,fade,paused]);
  const art=(image:PlayerStageCharacterV1,old=false)=>{
    const Portrait = !old && hasExternal ? ExternalPortraitImage : NativeAtlasImage;
    return <Portrait external={old || exitFinished ? undefined : external} atlas={image.atlas} canvasSampling={image.canvasSampling} face={old || exitFinished ? undefined : face} motionOwner={character.motion !== undefined} hideResourceError
    onMotionDetach={old?undefined:capture}
    key={old?`outgoing:${image.assetId}`:`${generation}:${character.slot}:${character.assetId}:${character.motionKey ?? ""}:${character.motionIdleKey ?? ""}:${character.motionReactionKey ?? ""}:${character.motionExitKey ?? ""}`}
    onResourceState={old?state=>{if(state === "ready")syncOutgoing();}:loaded} onResourceFailure={old?undefined:onResourceFailure}
    className={`player-stage-character player-transition--${character.motion?"none":character.transition}`} src={image.url} alt={old?"":image.displayName}
    data-stage-rest={previewControlled && !old?JSON.stringify({scale:character.scale,rotation:character.rotation,anchorX:character.anchorX,anchorY:character.anchorY}):undefined} data-asset-id={image.assetId} data-stage-slot={old?undefined:character.slot} data-portrait-outgoing={old?"true":undefined}
    data-story-motion={character.motion?.kind} data-story-space={customPivot?"true":undefined} data-story-composite={renderMotion?.composition?"true":undefined} data-story-exit={character.motion?.composition?.exit?.kind} data-story-exit-finished={exitFinished?"true":undefined} aria-hidden={old || character.motion?.kind === "fade-out" || exitFinished?true:undefined}
    style={{left:`${character.x}%`,top:`${character.y}%`,zIndex:character.z,transform:customPivot?characterMotionTransform(`translate(${-character.anchorX*100}%, ${-character.anchorY*100}%) scale(${character.scale}) rotate(${character.rotation}deg)`):`translate(${-character.anchorX*100}%, ${-character.anchorY*100}%) scale(${character.scale}) rotate(${character.rotation}deg)`,...(customPivot?{rotate:"none",scale:"none"}:{}),...(needsSpace?{"--story-actor-scale":character.scale,"--story-anchor-x":character.anchorX,"--story-anchor-y":character.anchorY,"--story-actor-cos":Math.cos(character.rotation*Math.PI/180),"--story-actor-sin":Math.sin(character.rotation*Math.PI/180)}:{}),animationDuration:`${character.durationMilliseconds}ms`,animationTimingFunction:character.easing,...storyMotionStyle(renderMotion,character.reactionStartDelay,character.exitStartDelay,character.idleStartDelay,character.entranceStartDelay)} as CSSProperties}
    onAnimationEnd={old?undefined:event=>{if(!previewControlled && (event.animationName?.startsWith("story-combo-exit-") || event.animationName === "story-fade-out"))setFinishedExit(exitKey);}}
    onLoad={old?syncOutgoing:()=>loaded("ready")} onError={old?undefined:()=>{loaded("error");onResourceFailure();}}/>;
  };
  return <>
    {reactionFrames && <style data-character-reaction-sequence="true">{reactionFrames}</style>}
    {phaseFrames && <style data-character-phase-timing='true'>{phaseFrames}</style>}
    {previous && <div ref={ownOutgoing} className="player-character-portrait-layer" data-portrait-layer="outgoing" data-portrait-fading={images.ready?"true":undefined} aria-hidden="true" style={{zIndex:character.z,"--portrait-fade-duration":`${fade}ms`} as CSSProperties}>{art(previous.character,true)}</div>}
    <div ref={ownMain} className="player-character-portrait-layer" data-portrait-layer="main" data-portrait-preparing={previous && !images.ready?"true":undefined} data-portrait-fading={previous && images.ready?"true":undefined} style={{zIndex:character.z,"--portrait-fade-duration":`${fade}ms`} as CSSProperties}>{art(character)}</div>
  </>;
}
