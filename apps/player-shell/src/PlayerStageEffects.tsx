import {particleBurstPreviewSettings,particleBurstPreviewGuide,particleBurstPreviewRange,validStageParticleBurstPreview,type StageParticleBurstPreview} from "./particle-burst-preview";
export {validStageParticleBurstPreview,type StageParticleBurstPreview} from "./particle-burst-preview";
import {ParticleTargetsContext,createParticleTargetReader} from "./particle-target-runtime";
import {sampleParticleTargetPreview,validStageParticleTargetPreview,type StageParticleTargetPreview} from "./particle-target-preview";
export {validStageParticleTargetPreview,type StageParticleTargetPreview} from "./particle-target-preview";
import { useContext,useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {createPortal} from "react-dom";
import { readStageParticleBursts,stageEffectTextureIds,stageEffectRenderedTextureIds,stageParticleBurstLife,createStageParticleBirthOrigins,stageParticleSpaceOffset,type StageParticleTarget,stageEffectLength, stageEffectRepeats, stageEffectOpacity, stageEffectParticle, stageEffectTiming, stageEffectUsesTexture, stageParticleCount, stageParticleEmits, stageParticleSettings, createStageParticleSampler, stageParticleRegion, validStageEffect, type StageEffectCue, type StageEffectSettings } from "@world-studio/story-core";
import "./stage-effects.css";
/** Transient editor inspection; never serialized into a work or export. Percentages are normalized particle ages. */
export interface StageParticleLifePreview { readonly phase:number; readonly start:number; readonly end:number; readonly playing:boolean; readonly duration:number; readonly applied:boolean }
export function validStageParticleLifePreview(value:unknown):value is StageParticleLifePreview {
  if(!value||typeof value!=="object")return false;
  const p=value as StageParticleLifePreview;
  return [p.phase,p.start,p.end].every(n=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=100)&&p.end>=p.start&&typeof p.playing==="boolean"&&(!p.playing||p.end>p.start)&&typeof p.applied==="boolean"&&typeof p.duration==="number"&&Number.isFinite(p.duration)&&p.duration>=300&&p.duration<=10000;
}
export interface StageEffectPreview { readonly settings: StageEffectSettings; readonly sample: number; readonly replay: number; readonly isolate: boolean; readonly from?: StageEffectSettings; readonly transition?: boolean; readonly showRegion?: boolean; readonly particleLife?:StageParticleLifePreview;readonly particleTargetPreview?:StageParticleTargetPreview;readonly sampleTime?:number;readonly particleBurstPreview?:StageParticleBurstPreview }
export function StageEffectLayer({ cue, reduced = false, paused = false, sample, replay = 0, onReady, particleLife,targetPreview,showRegion=false,sampleTime,burstPreview }: { cue: StageEffectCue; reduced?: boolean; paused?: boolean; sample?: number | undefined; replay?: number | undefined; onReady?: (() => void) | undefined; particleLife?:StageParticleLifePreview | undefined;targetPreview?:StageParticleTargetPreview|undefined;showRegion?:boolean|undefined;sampleTime?:number|undefined;burstPreview?:StageParticleBurstPreview|undefined }) {
  const targets=useContext(ParticleTargetsContext),targetsRef=useRef(targets);targetsRef.current=targets;
  const targetsKey=JSON.stringify(targets.map(t=>[t.slot,t.x,t.y]));
  const p = cue.settings, host = useRef<SVGSVGElement>(null), gradient = useId().replace(/[^a-z0-9]/giu, ""), elapsed = useRef(0), played = useRef(0), identity = JSON.stringify({ key: cue.key, p }), last = useRef(identity);
  const independent=stageParticleSettings(p).particleMotion==="custom",custom=stageEffectUsesTexture(p),mixed=independent&&p.particleEmission==="sequence"&&(readStageParticleBursts(p.particleBursts)??[]).some(r=>r.extras?.textureMode&&r.extras.textureMode!=="inherit");
  const textureKey=JSON.stringify([cue.texture,cue.textures]),textureMap=useMemo(()=>new Map([...(cue.texture?[cue.texture]:[]),...(cue.textures??[])].map(t=>[t.assetId,t.url])),[textureKey]),textureUrl=custom?textureMap.get(p.textureAssetId!):undefined,[loaded,setLoaded]=useState<ReadonlySet<string>>(()=>new Set());
  const colorFilters=independent&&(p.particleColorLifeEnabled||(p.particleEmission==="sequence"&&(readStageParticleBursts(p.particleBursts)??[]).some(r=>r.style?.colorEnabled||r.life?.color?.override&&r.life.color.enabled)))&&(custom||mixed||p.kind==="fog");
  const particle=stageParticleSettings(p),bound=independent&&["rain","snow","fog"].includes(p.kind)&&particle.particleSpace==="actor";
  const readTarget=useMemo(()=>createParticleTargetReader(()=>host.current,particle.particleTargetSlot,()=>targetsRef.current),[particle.particleTargetSlot]);
  const burstInspection=!particleLife&&validStageParticleBurstPreview(burstPreview,p)?burstPreview:undefined,burstSamplerKey=JSON.stringify(burstInspection&&[burstInspection.stage,burstInspection.isolate]),samplerSettings=useMemo(()=>particleBurstPreviewSettings(p,burstInspection),[identity,burstSamplerKey]);
  const renderedIds=particleLife?(p.textureAssetId?[p.textureAssetId]:[]):stageEffectRenderedTextureIds(samplerSettings),preloads=renderedIds.flatMap(assetId=>{const url=textureMap.get(assetId);return url?[{assetId,url}]:[];}),preloadKey=JSON.stringify(preloads),ready=renderedIds.every(id=>{const url=textureMap.get(id);return !!url&&loaded.has(url);});
  useEffect(()=>{setLoaded(previous=>new Set([...previous].filter(url=>preloads.some(t=>t.url===url))));},[preloadKey]);
  const sampleParticle=useMemo(()=>createStageParticleSampler(samplerSettings),[identity,burstSamplerKey]),guideSettings=particleBurstPreviewGuide(p,burstInspection),guideParticle=stageParticleSettings(guideSettings),burstRange=particleBurstPreviewRange(p,burstInspection);
  const burstKey=JSON.stringify(burstInspection&&[identity,burstInspection.stage,burstInspection.isolate,burstInspection.playing,replay]),burstClock=useRef({key:burstKey,elapsed:0}),burstReadout=useRef<HTMLOutputElement>(null);
  const targetPreviewKey=JSON.stringify(targetPreview),birthOrigins=useMemo(()=>createStageParticleBirthOrigins(),[identity,targetPreviewKey,burstSamplerKey]);
  const guideHost=useRef<SVGSVGElement>(null);
  const lifeKey=JSON.stringify(particleLife&&[particleLife.phase,particleLife.start,particleLife.end,particleLife.playing,replay]),lifeClock=useRef({key:lifeKey,elapsed:0});
  const lifeReadout=useRef<HTMLOutputElement>(null);
  const lastPaint=useRef<{time:number;phase:number|undefined}>({time:0,phase:undefined}),repaint=useRef<()=>void>(()=>undefined);
  const particles = Array.from({ length: stageParticleCount(p) }, (_, i) => stageEffectParticle(p.seed, i));
  useEffect(() => { if (ready) onReady?.(); }, [ready, identity]);
  useLayoutEffect(() => {
    const end=stageEffectLength(p);
    const nodes=Array.from(host.current?.querySelectorAll<SVGGraphicsElement>('[data-effect-particle]')??[]).map(node=>({node,shape:node.querySelector('[data-particle-builtin]')??node.querySelector('[data-particle-shape]'),image:node.querySelector<SVGImageElement>('[data-particle-image]'),matrix:node.querySelector('feColorMatrix')}));
    if (last.current !== identity) { elapsed.current = 0; last.current = identity; }
    const paint = (time: number, lifePhase?:number) => { lastPaint.current={time,phase:lifePhase};const el = host.current; if (!el) return; const source=bound?readTarget():undefined,at=(t:number)=>stageParticleSpaceOffset(particle,sampleParticleTargetPreview(source,lifePhase===undefined?targetPreview:undefined,t,p.delay??0)),offset=bound?at(time):{x:0,y:0,visible:true},world=bound&&particle.particleSimulationSpace==="world"&&lifePhase===undefined,originAtBirth=world?targetPreview?(_slot:number,birth:number,alive:boolean)=>alive?at(birth):{x:0,y:0,visible:false}:birthOrigins.frame(time,offset):undefined;paintParticleGuide(guideHost.current,guideParticle,sampleParticleTargetPreview(source,lifePhase===undefined?targetPreview:undefined,time,p.delay??0),offset);el.dataset.particleTargetMissing=String(!offset.visible);el.dataset.particleOrigin=`${offset.x},${offset.y}`; el.style.opacity = String(ready && (world||offset.visible) ? lifePhase===undefined?stageEffectOpacity(p,time,reduced):p.enabled?p.opacity/100:0 : 0); el.dataset.effectTime = String(time);if(burstReadout.current&&burstRange)burstReadout.current.textContent=`第${burstInspection!.stage+1}次 · ${Math.max(0,Math.round(time-burstRange.start))}ms · 循环试看`;
      if(lifePhase===undefined)delete el.dataset.effectLifePhase;else{el.dataset.effectLifePhase=String(lifePhase);if(lifeReadout.current)lifeReadout.current.textContent=`${particleLife?.applied?"已应用":"当前草稿"} · 生命 ${lifePhase.toFixed(1)}%`;}
      nodes.forEach(({node,shape,image,matrix},i)=>{
        if(independent){const a=sampleParticle(i,time,lifePhase===undefined?undefined:lifePhase/100),origin=originAtBirth?.(i,a.birth,a.alive)??offset;node.setAttribute("transform",`translate(${a.x+origin.x} ${a.y+origin.y}) rotate(${a.rotation}) scale(${a.size})`);node.style.opacity=String(origin.visible?a.opacity:0);node.dataset.particleTexture=a.textureAssetId??"builtin";if(mixed){const imageUrl=a.textureAssetId?textureMap.get(a.textureAssetId):undefined;if(image){image.style.display=a.textureAssetId?"":"none";if(imageUrl&&image.getAttribute("href")!==imageUrl)image.setAttribute("href",imageUrl);}if(shape instanceof SVGElement)shape.style.display=a.textureAssetId?"none":"";}if(a.burstStage===undefined)delete node.dataset.particleBurstStage;else node.dataset.particleBurstStage=String(a.burstStage);if(world){node.dataset.particleBirth=String(a.birth);node.dataset.particleBirthOrigin=`${origin.x},${origin.y}`;node.dataset.particleBirthVisible=String(origin.visible);}else{delete node.dataset.particleBirth;delete node.dataset.particleBirthOrigin;delete node.dataset.particleBirthVisible;}if(a.color){node.dataset.particleColor=a.color;}else delete node.dataset.particleColor;if(matrix)matrix.setAttribute("values",a.colorMatrix??"1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0");if((!custom||mixed)&&p.kind!=="fog")shape?.setAttribute(p.kind==="rain"?"stroke":"fill",a.color??p.color);return;}
        delete node.dataset.particleColor;if(!custom&&p.kind!=="fog")shape?.setAttribute(p.kind==="rain"?"stroke":"fill",p.color);
        node.style.opacity="";const a=particles[i]!,phase=(Math.max(0,time-(p.delay??0))/p.duration*a.speed+a.y)%1,y=phase*760-100,drift=(phase*760-380)*Math.tan(p.angle*Math.PI/180),x=((a.x*1000+drift+Math.sin(phase*Math.PI*2)*p.size*.5)%1200+1200)%1200-100;
        node.setAttribute("transform",p.kind==="fog"?`translate(${(phase-.5)*350} 0)`:`translate(${x} ${y}) rotate(${-p.angle})`);
      }); };
    repaint.current=()=>paint(lastPaint.current.time,lastPaint.current.phase);

    if(particleLife&&independent){
      if(lifeClock.current.key!==lifeKey)lifeClock.current={key:lifeKey,elapsed:0};
      const phase=()=>particleLife.playing&&!reduced?particleLife.start+(particleLife.end-particleLife.start)*(lifeClock.current.elapsed%particleLife.duration)/particleLife.duration:particleLife.phase;
      paint(0,phase());if(paused||!ready||reduced||!particleLife.playing)return;
      let frame=0,previous=performance.now(),cancelled=false;
      const tick=(now:number)=>{if(cancelled)return;lifeClock.current.elapsed+=Math.max(0,now-previous);previous=now;paint(0,phase());frame=requestAnimationFrame(tick);};
      frame=requestAnimationFrame(tick);return()=>{cancelled=true;cancelAnimationFrame(frame);};
    }
    if(burstInspection?.playing&&burstRange){
      if(burstClock.current.key!==burstKey)burstClock.current={key:burstKey,elapsed:0};
      const time=()=>burstRange.start+burstClock.current.elapsed%burstRange.duration;
      paint(reduced?burstRange.start+burstRange.shortest/2:time());if(paused||!ready||reduced||!burstRange.enabled)return;
      let frame=0,previous=performance.now(),cancelled=false;
      const tick=(now:number)=>{if(cancelled)return;burstClock.current.elapsed+=Math.max(0,now-previous)*burstInspection.speed;previous=now;paint(time());frame=requestAnimationFrame(tick);};
      frame=requestAnimationFrame(tick);return()=>{cancelled=true;cancelAnimationFrame(frame);};
    }
    const preview = sample !== undefined||sampleTime!==undefined, play = preview && replay > played.current;
    if (play) { played.current = replay; elapsed.current = 0;birthOrigins.reset(); }
    if (reduced) { const q=stageParticleSettings(p),first=q.particleEmission==="sequence"?(readStageParticleBursts(samplerSettings.particleBursts)??[]).find(r=>r.enabled):undefined;paint(stageParticleEmits(p)?(p.delay??0)+(first?.at??0)+Math.min(p.duration,stageParticleBurstLife(q,first?.style).shortest)/2:end/2); return; }
    if (preview && !play) { elapsed.current = sampleTime===undefined?end*(sample??0)/100:Math.max(0,Math.min(end,sampleTime)); paint(elapsed.current); return; }
    paint(elapsed.current); if (paused || !ready||independent&&particle.particleEmission==="sequence"&&nodes.length===0) return;
    let frame = 0, cancelled = false, previous = performance.now();
    const tick = (now: number) => { if (cancelled) return; elapsed.current += Math.max(0, now - previous); previous = now; const done = (preview || !stageEffectRepeats(p)) && elapsed.current >= end; paint(done ? end : elapsed.current); if (!done && !(p.loop && (p.kind === "tint" || p.kind === "vignette") && elapsed.current >= (p.delay ?? 0) + stageEffectTiming(p).fadeIn)) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick); return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [identity, reduced, paused, sample, replay, ready,JSON.stringify(particleLife),targetsKey,targetPreviewKey,showRegion,sampleTime,JSON.stringify(burstInspection),textureKey,preloadKey]);
  useLayoutEffect(()=>{
    if(!bound||!reduced&&!paused&&sample===undefined||typeof MutationObserver==="undefined")return;
    const plane=host.current?.closest('.player-stage-world,.stage-camera-plane')?.querySelector('.player-effect-character-plane,.stage-character-plane');if(!plane)return;
    const observer=new MutationObserver(()=>repaint.current());observer.observe(plane,{subtree:true,childList:true,attributes:true,attributeFilter:["style","aria-hidden","data-stage-slot","data-story-exit-finished"]});return()=>observer.disconnect();
  },[bound,particle.particleTargetSlot,reduced,paused,sample,targetsKey]);
  return <><svg ref={host} viewBox="0 0 1000 562.5" preserveAspectRatio="none" className="player-stage-effect" data-particle-space={particle.particleSpace} data-particle-simulation-space={particle.particleSimulationSpace} data-particle-emission={particle.particleEmission} data-effect-burst-stage={burstInspection?.stage} data-effect-burst-isolated={burstInspection?.isolate} data-particle-target={bound?particle.particleTargetSlot:undefined} data-stage-effect={p.kind} data-effect-layer={p.layer} data-effect-cue={cue.key} data-effect-placement={p.placement} data-effect-texture={custom ? p.textureAssetId : undefined} data-effect-textures={renderedIds.join(",")} data-effect-ready={ready} style={{ mixBlendMode: p.blend, zIndex: p.placement === "back" ? 1 : 1001 }} aria-hidden="true">
    <defs><radialGradient id={gradient}><stop offset={p.kind === "vignette" ? `${100 - p.size * .8}%` : "0%"} stopColor={p.color} stopOpacity={p.kind === "vignette" ? 0 : 1}/><stop offset="100%" stopColor={p.color} stopOpacity={p.kind === "vignette" ? 1 : 0}/></radialGradient></defs>
    {preloads.map(t=><image key={`${t.assetId}:${t.url}`} href={t.url} width="1" height="1" opacity="0" data-effect-preload="true" data-texture-asset={t.assetId} onLoad={()=>setLoaded(previous=>new Set([...previous,t.url]))}/>)}
    {(p.kind === "tint" || p.kind === "flash") && <rect width="1000" height="562.5" fill={p.color}/>}
    {p.kind === "vignette" && <rect width="1000" height="562.5" fill={`url(#${gradient})`}/>}
    {particles.map((a, i) => { const size = p.kind === "fog" ? 150 + p.size * 6 : (4 + p.size * .65) * (independent?1:a.size),filter=colorFilters?`url(#${gradient}color${i})`:undefined; return <g key={i} data-effect-particle={i}>
      {colorFilters&&<defs><filter id={`${gradient}color${i}`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"/></filter></defs>}
      {(custom&&textureUrl||mixed)&&<image data-particle-shape="true" data-particle-image="true" filter={filter} href={textureUrl} x={(p.kind === "fog" && !independent ? a.x * 1000 : 0) - size / 2} y={(p.kind === "fog" && !independent ? a.y * 562.5 : 0) - size / 2} width={size} height={size} preserveAspectRatio="xMidYMid meet"/>}
      {(!custom||mixed)&&(p.kind === "rain" ? <line data-particle-shape="true" data-particle-builtin="true" x1="0" y1="0" x2="0" y2={8 + p.size * .8 * (independent?1:a.size)} stroke={p.color} strokeWidth={.5 + p.size * .035 * (independent?1:a.size)} strokeLinecap="round"/> : p.kind === "snow" ? <circle data-particle-shape="true" data-particle-builtin="true" r={1 + p.size * .09 * (independent?1:a.size)} fill={p.color}/> : <ellipse data-particle-shape="true" data-particle-builtin="true" filter={filter} cx={independent?0:a.x * 1000} cy={independent?0:a.y * 562.5} rx={150 + p.size * 4} ry={20 + p.size * 1.5} fill={`url(#${gradient})`}/>)}
</g>; })}
  </svg>{showRegion&&independent&&["rain","snow","fog"].includes(p.kind)&&<StageParticleGuide settings={guideSettings} host={guideHost}/>} {burstInspection?.playing&&createPortal(<output ref={burstReadout} data-particle-burst-readout="true" aria-label="本次爆发循环试看进度" aria-live="off" style={{position:"fixed",top:12,left:12,zIndex:2147483647,pointerEvents:"none",padding:"8px 14px",borderRadius:12,background:"#241e35ed",color:"#fff3cf",font:"clamp(14px,3.5vw,38px)/1.5 sans-serif"}}/>,document.body)} {particleLife&&independent&&createPortal(<output ref={lifeReadout} data-particle-life-readout="true" aria-label="生命阶段试看进度" aria-live="off" style={{position:"fixed",top:12,left:12,zIndex:2147483647,pointerEvents:"none",padding:"8px 14px",borderRadius:12,background:"#241e35ed",color:"#fff3cf",font:"clamp(14px,3.5vw,38px)/1.5 sans-serif"}}/>,document.body)}</>;
}
interface Frame { cue: StageEffectCue; alpha: number }
/** At most one incoming and three outgoing frames. Interrupted blends resume from their visible opacities. */
function StageEffectSlot({ cue, reduced, paused }: { cue?: StageEffectCue | undefined; reduced: boolean; paused: boolean }) {
  const [frames, setFrames] = useState<Frame[]>(() => cue?.settings.enabled ? [{ cue, alpha: 1 }] : []), refs = useRef(new Map<string, HTMLDivElement>()), alphas = useRef(new Map<string, number>()), elapsed = useRef(0), transition = useRef<{ incoming?: string; duration: number; delay: number } | undefined>(undefined);
  const readyKeys = useRef(new Set<string>()), [readyRevision,setReadyRevision]=useState(0);
  const identity = cue ? JSON.stringify({ key: cue.key, settings: cue.settings }) : "empty", lastIdentity = useRef(identity);
  useLayoutEffect(() => {
    if (lastIdentity.current === identity) return;
    lastIdentity.current = identity; elapsed.current = 0;
    const timing = cue && stageEffectTiming(cue.settings), blend = !!timing && timing.handoff === "crossfade" && timing.handoffDuration > 0 && !reduced;
    transition.current = blend ? { ...(cue?.settings.enabled ? { incoming: cue.key } : {}), duration: timing!.handoffDuration, delay: timing!.delay } : undefined;
    setFrames(previous => [ ...(blend ? previous.filter(f => f.cue.key !== cue?.key).slice(-3).map(f => ({ cue: f.cue, alpha: alphas.current.get(f.cue.key) ?? f.alpha })) : []), ...(cue?.settings.enabled ? [{ cue, alpha: blend ? 0 : 1 }] : []) ]);
  }, [identity, reduced]);
  useLayoutEffect(()=>{setFrames(previous=>previous.map(f=>f.cue.key===cue?.key?{...f,cue}:f));},[cue?.texture?.url,JSON.stringify(cue?.textures)]);
  useLayoutEffect(() => {
    const live=new Set(frames.map(f=>f.cue.key));for(const key of alphas.current.keys())if(!live.has(key)){alphas.current.delete(key);readyKeys.current.delete(key);}
    const t = transition.current;
    if (!t) { for (const f of frames) { const el = refs.current.get(f.cue.key); if (el) el.style.opacity = String(f.alpha); alphas.current.set(f.cue.key, f.alpha); } return; }
    const paint = () => { const phase = reduced ? 1 : Math.max(0, Math.min(1, (elapsed.current - t.delay) / t.duration)); for (const f of frames) { const alpha = f.cue.key === t.incoming ? phase : f.alpha * (1 - phase); const el = refs.current.get(f.cue.key); if (el) el.style.opacity = String(alpha); alphas.current.set(f.cue.key, alpha); } return phase >= 1; };
    if (paint()) { transition.current = undefined; setFrames(current => current.filter(f => f.cue.key === t.incoming).map(f => ({ ...f, alpha: 1 }))); return; }
    if (paused || t.incoming && !readyKeys.current.has(t.incoming)) return;
    let id = 0, previous = performance.now(), cancelled = false;
    const tick = (now: number) => { if (cancelled) return; elapsed.current += Math.max(0, now - previous); previous = now; if (paint()) { transition.current = undefined; setFrames(current => current.filter(f => f.cue.key === t.incoming).map(f => ({ ...f, alpha: 1 }))); } else id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick); return () => { cancelled = true; cancelAnimationFrame(id); };
  }, [frames, paused, reduced,readyRevision]);
  return <>{frames.map(f => <div key={f.cue.key} className="player-stage-effect-frame" data-effect-frame={f.cue.key} ref={el => { if (el) refs.current.set(f.cue.key, el); else { refs.current.delete(f.cue.key); } }} style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: f.alpha, zIndex: f.cue.settings.placement === "back" ? 1 : 1001, mixBlendMode: f.cue.settings.blend }}><StageEffectLayer cue={f.cue} reduced={reduced} paused={paused} onReady={()=>{if(!readyKeys.current.has(f.cue.key)){readyKeys.current.add(f.cue.key);setReadyRevision(n=>n+1);}}}/></div>)}</>;
}
interface StageEffectsProps { cues: readonly StageEffectCue[]; placement: "back" | "front"; reduced?: boolean; paused?: boolean; preview?: StageEffectPreview | undefined; previewToken?: string | undefined; projectId?: string | undefined; textures?: readonly { assetId: string; url: string; mimeType: string }[] | undefined; targets?:readonly StageParticleTarget[]|undefined }
export function PlayerStageEffects(props:StageEffectsProps){return <ParticleTargetsContext.Provider value={props.targets??[]}><StageEffectsContent {...props}/></ParticleTargetsContext.Provider>;}
function StageEffectsContent({ cues, placement, reduced = false, paused = false, preview, previewToken, projectId, textures = [] }:StageEffectsProps) {
  const [experiment, setExperiment] = useState<StageEffectPreview>(); const mode = experiment ?? preview;
  useEffect(() => { if (!preview || !previewToken) return; const receive = (event: MessageEvent) => { const d = event.data; if (event.source !== window.parent || d?.kind !== "world-stage-effect-preview" || d.token !== previewToken || d.projectId !== projectId || !validStageEffect(d.settings) || typeof d.sample !== "number" || !Number.isFinite(d.sample) || d.sample < 0 || d.sample > 100 || !Number.isSafeInteger(d.replay) || d.replay < 0 || typeof d.isolate !== "boolean" || d.from !== undefined && !validStageEffect(d.from) || d.transition !== undefined && typeof d.transition !== "boolean" || d.showRegion !== undefined && typeof d.showRegion !== "boolean" || d.particleLife !== undefined && !validStageParticleLifePreview(d.particleLife) || d.particleTargetPreview !== undefined && !validStageParticleTargetPreview(d.particleTargetPreview) || d.sampleTime!==undefined&&(typeof d.sampleTime!=="number"||!Number.isFinite(d.sampleTime)||d.sampleTime<0||d.sampleTime>1000000) || d.particleBurstPreview!==undefined&&!validStageParticleBurstPreview(d.particleBurstPreview,d.settings)) return; setExperiment({ settings: d.settings, sample: d.sample, replay: d.replay, isolate: d.isolate, ...(d.from ? { from: d.from } : {}), ...(d.transition !== undefined ? { transition: d.transition } : {}),...(d.showRegion!==undefined?{showRegion:d.showRegion}:{}),...(d.particleLife?{particleLife:d.particleLife}:{}),...(d.particleTargetPreview?{particleTargetPreview:d.particleTargetPreview}:{}),...(d.sampleTime!==undefined?{sampleTime:d.sampleTime}:{}),...(d.particleBurstPreview?{particleBurstPreview:d.particleBurstPreview}:{}) }); }; window.addEventListener("message", receive); window.parent.postMessage({ kind: "world-stage-effect-preview-ready", token: previewToken, projectId }, "*"); return () => window.removeEventListener("message", receive); }, [!!preview, previewToken, projectId]);
  const withTexture=(cue:StageEffectCue):StageEffectCue=>{const rows=stageEffectTextureIds(cue.settings).flatMap(id=>{const t=textures.find(t=>t.assetId===id&&t.mimeType.startsWith("image/"));return t?[{assetId:id,url:t.url}]:[];}),texture=rows.find(t=>t.assetId===cue.settings.textureAssetId);return {...cue,...(rows.length?{textures:rows}:{}),...(texture?{texture}:{})};};
  if (mode) {
    const timing=stageEffectTiming(mode.settings), duration = Math.max(1, timing.handoffDuration), phase = reduced || timing.handoffDuration===0 ? 1 : mode.sample / 100;
    const reference = !mode.particleLife && mode.transition && mode.from?.enabled && mode.from.placement === placement && timing.handoff === "crossfade";
    const inspection=mode.particleLife, active=inspection?.applied&&mode.from?mode.from:mode.settings;
    const draft = withTexture({ key: "stage_effect_draft", settings: active });
    return <>{([1,2,3,4] as const).map(layer=>{
      if(layer!==mode.settings.layer){const c=mode.isolate?undefined:cues.find(c=>c.settings.layer===layer&&c.settings.enabled&&c.settings.placement===placement);return c?<StageEffectLayer key={layer} cue={c} reduced={reduced} sample={50}/>:null;}
      return <span key={layer} style={{display:"contents"}}>{reference && <PreviewBlend key={`blend:${mode.replay}`} cue={withTexture({ key: "stage_effect_from", settings: mode.from! })} alpha={1 - phase} endAlpha={0} duration={duration} delay={timing.delay} replay={mode.replay} reduced={reduced}/>} {active.enabled && active.placement === placement && (mode.transition && !inspection ? <PreviewBlend key={`draft-blend:${mode.replay}`} cue={draft} alpha={stageEffectTiming(mode.settings).handoff === "crossfade" ? phase : 1} endAlpha={1} duration={duration} delay={timing.delay} replay={stageEffectTiming(mode.settings).handoff==="crossfade"?mode.replay:0} reduced={reduced} targetPreview={mode.particleTargetPreview} showRegion={mode.showRegion&&!inspection}/> : <StageEffectLayer cue={draft} reduced={reduced} paused={paused} sample={mode.sample} replay={mode.replay} particleLife={inspection} burstPreview={inspection?undefined:mode.particleBurstPreview} sampleTime={mode.sampleTime} targetPreview={mode.particleTargetPreview} showRegion={mode.showRegion&&!inspection}/>)}</span>;
    })}</>;

  }
  return <>{([1, 2, 3, 4] as const).map(layer => { const cue = cues.find(c => c.settings.layer === layer); return <StageEffectSlot key={layer} cue={cue?.settings.placement === placement ? cue : cue ? { ...cue, settings: { ...cue.settings, enabled: false } } : undefined} reduced={reduced} paused={paused}/>; })}</>;
}
function PreviewBlend({ cue, alpha, endAlpha, duration, delay, replay, reduced,targetPreview,showRegion }: { cue: StageEffectCue; alpha: number; endAlpha: number; duration: number; delay:number; replay: number; reduced: boolean;targetPreview?:StageParticleTargetPreview|undefined;showRegion?:boolean|undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (!el || !replay || reduced) return; let id = 0; const start = performance.now(), from = endAlpha === 1 ? 0 : 1; const tick = (now: number) => { const phase = Math.max(0,Math.min(1, (now - start - delay) / duration)); el.style.opacity = String(from + (endAlpha - from) * phase); if (phase < 1) id = requestAnimationFrame(tick); }; el.style.opacity = String(from); id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id); }, [replay, duration, delay, reduced]);
  return <div ref={ref} className="player-stage-effect-frame" data-effect-blend={cue.key} style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: reduced ? endAlpha : alpha, mixBlendMode: cue.settings.blend, zIndex: cue.settings.placement === "back" ? 1 : 1001 }}><StageEffectLayer cue={cue} reduced={reduced} sample={((cue.settings.delay??0)+cue.settings.duration/2)/stageEffectLength(cue.settings)*100} targetPreview={targetPreview} showRegion={showRegion}/></div>;
}

function paintParticleGuide(host:SVGSVGElement|null,p:ReturnType<typeof stageParticleSettings>,target:StageParticleTarget|undefined,offset:{x:number;y:number;visible:boolean}){
 if(!host)return;host.style.visibility=offset.visible?"visible":"hidden";
 host.querySelector('[data-particle-emitter-guide]')?.setAttribute('transform',`translate(${offset.x} ${offset.y})`);
 const mark=host.querySelector<SVGGElement>('[data-particle-target-guide]');if(!mark||!target)return;
 const x=target.x*10,y=target.y*5.625;mark.dataset.targetX=String(target.x);mark.dataset.targetY=String(target.y);
 mark.querySelector('path')?.setAttribute('d',`M${x} ${y}l${p.particleTargetOffsetX*10} ${p.particleTargetOffsetY*5.625}`);
 mark.querySelector('circle')?.setAttribute('cx',String(x));mark.querySelector('circle')?.setAttribute('cy',String(y));mark.querySelector('text')?.setAttribute('x',String(x+15));mark.querySelector('text')?.setAttribute('y',String(y-14));
}
function StageParticleGuide({settings,host}:{settings:StageEffectSettings;host?:{current:SVGSVGElement|null}}){
  const targets=useContext(ParticleTargetsContext);
  const r=stageParticleRegion(settings),p=stageParticleSettings(settings),target=targets.find(t=>t.slot===p.particleTargetSlot)??{slot:p.particleTargetSlot,x:0,y:0},offset=stageParticleSpaceOffset(p,target),x=p.emitterX*10,y=p.emitterY*5.625,angle=p.particleDirection*Math.PI/180,dx=Math.sin(angle),dy=Math.cos(angle),end={x:x+dx*100,y:y+dy*100};
  return <svg ref={host} viewBox="0 0 1000 562.5" preserveAspectRatio="none" className="player-particle-guide" data-particle-region={`${p.emitterX},${p.emitterY},${p.emitterWidth},${p.emitterHeight}`} aria-label="粒子发射范围参考" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none",zIndex:settings.placement==="back"?1:1001,overflow:"hidden",visibility:offset.visible?"visible":"hidden"}}><g data-particle-emitter-guide="true" transform={`translate(${offset.x} ${offset.y})`}><rect {...r} fill="#c785fb" fillOpacity=".08" stroke="#ead2ff" strokeWidth="2" strokeDasharray="8 5"/><circle cx={x} cy={y} r="6" fill="#f7d9ff"/><path d={`M${x} ${y}L${end.x} ${end.y}m${-dx*18+dy*10} ${-dy*18-dx*10}L${end.x} ${end.y}l${-dx*18-dy*10} ${-dy*18+dx*10}`} stroke="#ffd788" strokeWidth="3" fill="none"/></g>{p.particleSpace==="actor"&&target&&<g data-particle-target-guide={target.slot}><path d={`M${target.x*10} ${target.y*5.625}l${p.particleTargetOffsetX*10} ${p.particleTargetOffsetY*5.625}`} stroke="#8fcaed" strokeWidth="3" strokeDasharray="6 5"/><circle cx={target.x*10} cy={target.y*5.625} r="11" fill="#6dafe0" stroke="#eff9ff" strokeWidth="3"/><text x={target.x*10+15} y={target.y*5.625-14} fill="#dff4ff" fontSize="30" stroke="#213b55" strokeWidth=".6">参照：{target.slot}</text></g>}</svg>;
}
