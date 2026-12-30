import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PlayerStageImageV1 } from "./player-presentation-adapter";
import { backgroundImageFit, validBackgroundAppearance, validBackgroundAppearanceMotion, type BackgroundAppearance, type BackgroundEffect } from "@world-studio/story-core";
import { PlayerBackgroundArtwork } from "./PlayerBackgroundArtwork";
import { NativeAtlasImage } from "./NativeAtlasImage";
import { backgroundTransitionFrames, type BackgroundTransitionPreview } from "./background-transition";
import { BackgroundMaskDefinition, backgroundMaskEasing, playBackgroundMask, updateBackgroundMask, useBackgroundMaskId } from "./background-mask";
import "./player-background.css";

export interface PlayerBackgroundCue { readonly key: string; readonly effect: BackgroundEffect; readonly mask?: Pick<PlayerStageImageV1, "assetId" | "displayName" | "url"> | undefined }
interface Frame { readonly key: string; readonly image: PlayerStageImageV1; readonly fromAppearance?: BackgroundAppearance | undefined }
export function PlayerBackground({ image, cue, reduced, preview, previewFrom, previewToken, projectId, onResourceState, onResourceFailure, onError, onPresented }: {
  image: PlayerStageImageV1 | null; cue: PlayerBackgroundCue | null; reduced: boolean;
  preview?: BackgroundTransitionPreview | undefined; previewFrom?: PlayerStageImageV1 | null | undefined; previewToken?: string | undefined; projectId: string;
  onResourceState: (image: PlayerStageImageV1, state: "loading" | "ready" | "error" | "timeout" | "budget" | "released") => void;
  onPresented?: (()=>void) | undefined;
  onResourceFailure: () => void; onError: (image: PlayerStageImageV1) => void;
}) {
  const cueKey = cue?.key ?? "empty", host = useRef<HTMLDivElement>(null), animations = useRef<Animation[]>([]), played = useRef(0);
  const liveAppearance=useRef(new Map<string,BackgroundAppearance>());
  const [frames, setFrames] = useState<{ key: string; current: Frame | null; previous: Frame | null }>(() => ({ key: cueKey, current: image ? { key: cueKey, image, fromAppearance: previewFrom?.appearance } : null, previous: previewFrom ? { key: "preview_before", image: previewFrom } : null }));
  if (frames.key !== cueKey) { const from=frames.current ? liveAppearance.current.get(frames.current.key)??frames.current.image.appearance : undefined; setFrames({ key: cueKey, current: image ? { key: cueKey, image, fromAppearance: from } : null, previous: frames.current ? { ...frames.current, image: { ...frames.current.image, ...(from ? { appearance: from } : {}) } } : null }); }
  const [ready, setReady] = useState<ReadonlySet<string>>(new Set()), [experiment, setExperiment] = useState(preview), [playing, setPlaying] = useState(false);
  const mode = experiment ?? preview, sample = mode?.sample ?? 100, replay = mode?.replay ?? 0;
  const [appearancePlaying,setAppearancePlaying]=useState(false);
  const current = frames.current, previous = frames.previous, effect = cue?.effect, effectKey = JSON.stringify(effect);
  const maskId = useBackgroundMaskId(), maskHost = useRef<SVGSVGElement>(null), mask = effect?.kind === "mask" && effect.duration > 0 && !reduced ? cue?.mask : undefined;
  const [maskState, setMaskState] = useState<{ url: string; failed: boolean } | null>(null);
  const maskSettled = !mask || maskState?.url === mask.url;
  const callback = useRef({ onResourceState, onResourceFailure, onError }); callback.current = { onResourceState, onResourceFailure, onError };
  const resourcesReady = maskSettled && (!current || ready.has(current.key)) && (!mode || !previous || ready.has(previous.key));
  useEffect(() => {
    if (!mask || maskSettled) return;
    const timer = setTimeout(() => { setMaskState({ url: mask.url, failed: true }); callback.current.onError({ ...mask, transition: "none", durationMilliseconds: 0, easing: "linear" }); }, 12_000);
    return () => clearTimeout(timer);
  }, [mask?.url, maskSettled]);
  useEffect(() => { setReady(old => { const next = new Set([...old].filter(key => key === current?.key || key === previous?.key)); return next.size === old.size ? old : next; }); }, [current?.key,previous?.key]);
  useEffect(()=>{for(const key of liveAppearance.current.keys())if(key!==current?.key&&key!==previous?.key)liveAppearance.current.delete(key);},[current?.key,previous?.key]);
  useEffect(() => { if (preview && previewToken) window.parent.postMessage({ kind: "world-background-preview-state", token: previewToken, projectId, playing, appearancePlaying }, "*"); }, [previewToken,projectId,playing,appearancePlaying]);
  useEffect(() => {
    if (!preview || !previewToken) return;
    const receive = (event: MessageEvent) => {
      const data = event.data;
      if (event.source !== window.parent || data?.kind !== "world-background-preview" || data.token !== previewToken || data.projectId !== projectId || typeof data.sample !== "number" || !Number.isFinite(data.sample) || data.sample < 0 || data.sample > 100 || !Number.isSafeInteger(data.replay) || data.replay < 0) return;
      if (data.appearance !== undefined && !validBackgroundAppearance(data.appearance)) return;
      if(data.appearanceMotion!==undefined&&data.appearanceMotion!==null&&!validBackgroundAppearanceMotion(data.appearanceMotion))return;
      if(data.appearanceMotionSample!==undefined&&(typeof data.appearanceMotionSample!=="number"||!Number.isFinite(data.appearanceMotionSample)||data.appearanceMotionSample<0||data.appearanceMotionSample>100))return;
      if(data.appearanceMotionReplay!==undefined&&(!Number.isSafeInteger(data.appearanceMotionReplay)||data.appearanceMotionReplay<0))return;
      setExperiment({ fromAssetId: preview.fromAssetId, sample: data.sample, replay: data.replay, ...(data.appearance ? { appearance: data.appearance } : {}), ...(data.appearanceMotion!==undefined?{appearanceMotion:data.appearanceMotion}:{}), ...(data.appearanceMotionSample!==undefined?{appearanceMotionSample:data.appearanceMotionSample}:{}), ...(data.appearanceMotionReplay!==undefined?{appearanceMotionReplay:data.appearanceMotionReplay}:{}) });
    };
    window.addEventListener("message", receive);
    window.parent.postMessage({ kind: "world-background-preview-ready", token: previewToken, projectId }, "*");
    return () => window.removeEventListener("message", receive);
  }, [previewToken, projectId, preview?.fromAssetId]);
  useLayoutEffect(() => {
    if (!resourcesReady || !maskSettled || !effect || frames.key !== cueKey) return;
    const stop = () => { animations.current.forEach(a => { a.onfinish = null; a.cancel(); }); animations.current = []; };
    stop(); setPlaying(false);
    const layers = Array.from(host.current?.querySelectorAll<HTMLElement>("[data-background-role]") ?? []);
    const finish = () => {
      setPlaying(false);
      if (!mode) setFrames(f => f.key === cueKey && f.previous ? { ...f, previous: null } : f);
    };
    const play = !mode || replay > played.current;
    if (play && mode) played.current = replay;
    if (effect.kind === "mask" && mask && !maskState?.failed && effect.duration > 0 && !reduced) {
      layers.forEach(el => { const incoming = el.dataset.backgroundRole === "current"; el.style.opacity = "1"; el.style.maskImage = incoming || !current ? `url(#${maskId})` : "none"; });
      if (!play) { updateBackgroundMask(maskHost.current, effect, backgroundMaskEasing(effect.easing, sample / 100), !current); return stop; }
      setPlaying(true);
      const cancel = playBackgroundMask(maskHost.current, effect, !current, finish);
      return () => { cancel(); stop(); };
    }
    layers.forEach(el => { el.style.maskImage = "none"; });
    if (effect.kind === "none" || effect.kind === "mask" || effect.duration === 0 || reduced || !layers.every(el => typeof el.animate === "function")) {
      layers.forEach(el => { const incoming = el.dataset.backgroundRole === "current"; el.style.opacity = incoming === !(mode && sample === 0) ? "1" : "0"; });
      if (!mode) finish(); return;
    }
    for (const el of layers) {
      const incoming = el.dataset.backgroundRole === "current";
      el.style.opacity = incoming ? "1" : "0";
      const animation = el.animate(backgroundTransitionFrames(effect, incoming, !!current), { duration: effect.duration, easing: effect.easing, fill: "both" });
      if (!play) { animation.pause(); animation.currentTime = sample / 100 * effect.duration; }
      animations.current.push(animation);
    }
    if (play && animations.current.length) { setPlaying(true); animations.current[0]!.onfinish = finish; }
    return stop;
  }, [cueKey, frames.key, resourcesReady, maskSettled, mask?.url, effectKey, sample, replay, reduced]);
  useLayoutEffect(()=>{
    if (current && resourcesReady && frames.key===cueKey) onPresented?.();
  },[current,resourcesReady,frames.key,cueKey,onPresented]);
  const loaded = (key: string) => setReady(old => old.has(key) ? old : new Set([...old, key]));
  return <div ref={host} className="player-background-stack"
    data-background-switch={!!current && !ready.has(current.key) && !!previous && previous.image.url!==current.image.url || undefined}
    data-background-cue={cueKey} data-background-kind={effect?.kind ?? "none"} data-background-playing={playing} data-background-sample={sample} data-background-motion-playing={appearancePlaying}>
    {mask && <BackgroundMaskDefinition key={mask.url} id={maskId} host={maskHost} url={mask.url} onLoad={() => setMaskState({ url: mask.url, failed: false })} onError={() => { setMaskState({ url: mask.url, failed: true }); callback.current.onError({ ...mask, transition: "none", durationMilliseconds: 0, easing: "linear" }); }}/>}
    {effect?.kind === "fade" && <div className="player-background-color" style={{ background: effect.color }} aria-hidden="true"/>}
    {[...(previous ? [{ ...previous, role: "previous" }] : []), ...(current ? [{ ...current, role: "current" }] : [])].map(frame => <div key={frame.key} className="player-background-layer" data-background-role={frame.role} style={{ opacity: frame.role === "current" && !resourcesReady ? 0 : 1 }} aria-hidden={frame.role === "previous" ? true : undefined}>
      <PlayerBackgroundArtwork id={frame.key} role={frame.role} appearance={frame.role === "current" ? mode?.appearance ?? frame.image.appearance : frame.image.appearance} motion={frame.role==="current"?(mode?.appearanceMotion!==undefined?mode.appearanceMotion:effect?.appearanceMotion):undefined} from={mode?.fromAppearance??preview?.fromAppearance??frame.fromAppearance} ready={frame.role==="previous"||resourcesReady} reduced={reduced} sample={mode?(mode.appearanceMotionSample??100):undefined} replay={mode?.appearanceMotionReplay??0} onValue={value=>liveAppearance.current.set(frame.key,value)} onPlaying={frame.role==="current"?setAppearancePlaying:()=>undefined}><NativeAtlasImage atlas={frame.image.atlas} canvasSampling={frame.image.canvasSampling} hideResourceError className="player-stage-background" style={{ objectFit: backgroundImageFit(frame.role === "current" ? mode?.appearance ?? frame.image.appearance : frame.image.appearance) }} src={frame.image.url} alt={frame.role === "current" ? frame.image.displayName : ""} data-asset-id={frame.image.assetId}
        onLoad={() => loaded(frame.key)} onResourceState={state => { if (state === "ready") loaded(frame.key); if (frame.role === "current") callback.current.onResourceState(frame.image, state); }}
        onResourceFailure={() => frame.role === "current" && callback.current.onResourceFailure()} onError={() => { if (frame.role === "current") callback.current.onError(frame.image); }}/></PlayerBackgroundArtwork>
    </div>)}
  </div>;
}
