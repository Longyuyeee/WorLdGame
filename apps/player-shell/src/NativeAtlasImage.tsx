import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ImgHTMLAttributes, type CanvasHTMLAttributes } from "react";
import { releaseAnimationsOnDetach } from "./owned-animations";
import { acquireNativeAtlasImage, acquireOrdinaryCanvasImage, paintPortraitPoster, nativeAtlasDiagnostics, waitForOrdinaryImageRelease, type NativeAtlasSource } from "./native-atlas";
import { IMAGE_LOAD_TIMEOUT_MS } from "./image-load-policy";
import { ImageRenderBudgetBusyError, ImageResourceBudgetError, OrdinaryImageRetiringError } from "./image-resource-policy";
import { useCharacterFace, type PlayerPortraitFace } from "./use-character-face";
import { useExternalPortrait, type ExternalPortraitView } from "./use-external-portrait";

const identities = new WeakMap<NativeAtlasSource["group"], number>();
let nextIdentity = 0;
function identity(atlas: NativeAtlasSource) {
  if (!identities.has(atlas.group)) identities.set(atlas.group, ++nextIdentity);
  return `${identities.get(atlas.group)}:${atlas.assetId}`;
}

type NativeAtlasImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  atlas?: NativeAtlasSource | undefined; canvasSampling?: boolean | undefined; face?: PlayerPortraitFace | undefined;
  hideResourceError?: boolean | undefined; motionOwner?: boolean | undefined; onMotionDetach?: ((element: HTMLElement) => void) | undefined;
  onResourceFailure?: (() => void) | undefined;
  onResourceState?: ((state: "loading" | "ready" | "error" | "timeout" | "budget" | "released") => void) | undefined;
};

const portraitFallbackRelease = new EventTarget();

export function ExternalPortraitImage({ external, ...props }: NativeAtlasImageProps & { external: ExternalPortraitView | undefined; "data-stage-slot"?: string | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useExternalPortrait(external, canvas);
  const ready = state.status === "ready";
  const { src: _src, alt, atlas: _atlas, canvasSampling: _sampling, face: _face, motionOwner, hideResourceError: _hide,
    onMotionDetach, onResourceState: _state, onResourceFailure: _failure, onLoad: _load, onError: _error,
    onAnimationEnd, style, "data-stage-slot": slot, ...canvasProps } = props;
  const fallbackFailure = useRef<"error" | "timeout" | "budget" | undefined>(undefined);
  const [fallbackAttempt, setFallbackAttempt] = useState(0);
  const callbacks = useRef({ status: state.status, report: _state, fail: _failure });
  callbacks.current = { status: state.status, report: _state, fail: _failure };
  useEffect(() => {
    const retry = () => {
      if (callbacks.current.status === "ready" || fallbackFailure.current !== "budget") return;
      fallbackFailure.current = undefined;
      setFallbackAttempt(attempt => attempt + 1);
    };
    portraitFallbackRelease.addEventListener("release", retry);
    return () => portraitFallbackRelease.removeEventListener("release", retry);
  }, []);
  useEffect(() => {
    if (state.status === "ready") {
      fallbackFailure.current = undefined;
      callbacks.current.report?.("ready");
      // The unmounted substitute has returned its image budget to the stage.
      portraitFallbackRelease.dispatchEvent(new Event("release"));
    } else if (state.status === "failed" && fallbackFailure.current) {
      callbacks.current.report?.(fallbackFailure.current);
      callbacks.current.fail?.();
      if (fallbackFailure.current !== "budget") fallbackFailure.current = undefined;
    }
  }, [state.status]);
  const ownCanvas = useCallback((element: HTMLCanvasElement | null) => {
    canvas.current = element;
    if (!element) return;
    const release = motionOwner ? releaseAnimationsOnDetach(element) : undefined;
    return () => { onMotionDetach?.(element); release?.(); };
  }, [motionOwner, onMotionDetach]);
  return <>
    {!ready && <NativeAtlasImage key={fallbackAttempt} {...props}
      onResourceState={value => {
        if (callbacks.current.status === "ready") return;
        if (value === "error" || value === "timeout" || value === "budget") fallbackFailure.current = value;
        else if (value === "ready") fallbackFailure.current = undefined;
        if (callbacks.current.status === "loading" && value === fallbackFailure.current) return;
        callbacks.current.report?.(value);
      }}
      onResourceFailure={() => { if (callbacks.current.status !== "loading") callbacks.current.fail?.(); }}
      onError={event => {
        if (callbacks.current.status === "loading") fallbackFailure.current ??= "error";
        else _error?.(event);
      }}
      data-external-portrait={state.status === "loading" ? "preparing" : "fallback"} />}
    {external && <canvas {...canvasProps as unknown as CanvasHTMLAttributes<HTMLCanvasElement>}
      ref={ownCanvas} width={external.width} height={external.height} data-stage-slot={ready ? slot : undefined}
      aria-hidden={!ready || props["aria-hidden"]} aria-label={alt} role="img"
      data-external-portrait={ready ? external.engine : undefined}
      onAnimationEnd={ready ? onAnimationEnd as CanvasHTMLAttributes<HTMLCanvasElement>["onAnimationEnd"] : undefined}
      style={ready ? style : { ...style, visibility: "hidden" }} />}
  </>;
}

export function NativeAtlasImage({ atlas, canvasSampling, face, external: _external, onResourceFailure, onResourceState, hideResourceError, motionOwner, onMotionDetach, ...props }: NativeAtlasImageProps & { external?: ExternalPortraitView | undefined }) {
  const ownImage=useCallback((element:HTMLImageElement|null)=>{if(!element)return;const release=motionOwner?releaseAnimationsOnDetach(element):undefined;return ()=>{onMotionDetach?.(element);release?.();};},[motionOwner,onMotionDetach]);
  // A standalone export can embed several MB in src. Keep the same React key
  // across resizes without rebuilding and comparing the entire data URL.
  const source = atlas ? identity(atlas) : canvasSampling || face ? "ordinary" : null;
  const key = useMemo(() => source && `${source}:${props.src}:${face?.rigKey ?? ""}`, [source, props.src, face?.rigKey]);
  return atlas || canvasSampling || face ? <AtlasCanvas key={key} atlas={atlas} face={face} motionOwner={motionOwner} onMotionDetach={onMotionDetach} hideResourceError={hideResourceError} onResourceFailure={onResourceFailure} onResourceState={onResourceState} imageProps={props} /> : <img {...props} ref={ownImage} />;
}
function AtlasCanvas({ atlas, imageProps, face, onResourceFailure, onResourceState, hideResourceError, motionOwner, onMotionDetach }: { atlas: NativeAtlasSource | undefined; imageProps: ImgHTMLAttributes<HTMLImageElement>; face: PlayerPortraitFace | undefined; motionOwner: boolean | undefined; onMotionDetach:((element:HTMLElement)=>void)|undefined; hideResourceError: boolean | undefined; onResourceFailure: (() => void) | undefined; onResourceState: ((state: "loading" | "ready" | "error" | "timeout" | "budget" | "released") => void) | undefined }) {
  const report=useRef(onResourceState);report.current=onResourceState;
  const ref = useRef<HTMLCanvasElement>(null), [failed, setFailed] = useState(false);
  const ownCanvas = useCallback((element: HTMLCanvasElement | null) => { ref.current = element; if(!element)return;const release=motionOwner?releaseAnimationsOnDetach(element):undefined;return ()=>{onMotionDetach?.(element);release?.();}; }, [motionOwner,onMotionDetach]);
  const ownFallback=useCallback((element:HTMLImageElement|null)=>{if(!element)return;const release=motionOwner?releaseAnimationsOnDetach(element):undefined;return ()=>{onMotionDetach?.(element);release?.();};},[motionOwner,onMotionDetach]);
  const [resourceError, setResourceError] = useState<"failed" | "timeout" | "budget" | null>(null), [attempt, setAttempt] = useState(0);
  const [fallbackUrl, setFallbackUrl] = useState(imageProps.src ?? "");
  const [preparing, setPreparing] = useState(true);
  const faceState = useCharacterFace(face, ref);
  useLayoutEffect(() => {
    if (faceState !== "loading" || !imageProps.src || !ref.current || atlas) return;
    return paintPortraitPoster(imageProps.src, ref.current);
  }, [faceState, imageProps.src, atlas]);
  const loadStatic = faceState === "unused" || faceState === "failed";
  const failureCallback = useRef(onResourceFailure); failureCallback.current = onResourceFailure;
  const events = useRef({ ready: () => {}, fail: () => {} });
  useEffect(() => {
    if (loadStatic) return;
    setPreparing(faceState === "loading");
    if (faceState === "ready" && ref.current) {
      ref.current.dataset.nativeAtlas = "layered-portrait";
      ref.current.dataset.canvasSampling = "ready";
    }
    report.current?.(faceState === "ready" ? "ready" : "loading");
  }, [faceState, loadStatic]);
  useLayoutEffect(() => {
    if (!loadStatic) return;
    let active = true, release: (() => void) | undefined, releaseFallback: (() => void) | undefined;
    const controller = new AbortController();
    const canvas = ref.current;
    if (!canvas) return;
    const free = () => { release?.(); release = undefined; releaseFallback?.(); releaseFallback = undefined; };
    const fail = (reason: "failed" | "timeout" | "budget") => {
      if (!active) return;
      active = false; clearTimeout(timer); controller.abort(); free();
      setPreparing(false); setResourceError(reason); report.current?.(reason === "failed" ? "error" : reason); failureCallback.current?.();
    };
    const timer = setTimeout(() => fail("timeout"), IMAGE_LOAD_TIMEOUT_MS);
    let reported = false;
    const ready = () => {
      if (!active || reported) return;
      reported = true;
      clearTimeout(timer);
      setPreparing(false);
      report.current?.("ready");
    };
    events.current = { ready, fail: () => fail("failed") };
    report.current?.("loading");
    const load=async()=>{
      let url=imageProps.src ?? "";
      if(atlas?.acquireFallback){
        try {
          const lease=await atlas.acquireFallback(controller.signal);
          if(!active){lease.release();controller.signal.throwIfAborted();}
          releaseFallback=lease.release;url=lease.url;setFallbackUrl(url);
        } catch(error){fail(error instanceof DOMException && error.name === "TimeoutError" ? "timeout" : "failed");throw error;}
      }
      if(atlas){try{return {image:await acquireNativeAtlasImage(atlas,canvas,controller.signal),mode:"ready"};}catch{controller.signal.throwIfAborted();}}
      let image;
      try {
        // A live copy paints synchronously. Report it during layout so the
        // background and its portraits become visible in the same paint.
        delete canvas.dataset.imageDecode;
        const pending = acquireOrdinaryCanvasImage(url,canvas,controller.signal,!atlas && !face);
        if (canvas.dataset.imageDecode === "live-copy") ready();
        image = await pending;
      }
      catch (error) {
        const budgetBusy = error instanceof ImageRenderBudgetBusyError;
        if (!budgetBusy && !(error instanceof OrdinaryImageRetiringError)) throw error;
        await waitForOrdinaryImageRelease(controller.signal, budgetBusy);
        controller.signal.throwIfAborted();
        image = await acquireOrdinaryCanvasImage(url,canvas,controller.signal,!atlas && !face);
      }
      return {image,mode:atlas?"fallback":"ordinary"};
    };
    void load().then(({image,mode}) => {
      if (!active) { image.release(); return; }
      release = image.release; canvas.dataset.nativeAtlas = mode; canvas.dataset.canvasSampling = "ready";
      ready();
      canvas.dataset.nativeAtlasAccountedBytes = String(nativeAtlasDiagnostics().accountedBytes);
    }).catch(error => { if (!active)return;if(error instanceof ImageResourceBudgetError)fail("budget");else if(error instanceof DOMException&&error.name==="TimeoutError")fail("timeout");else setFailed(true); });
    return () => { active = false; clearTimeout(timer); controller.abort(); free(); report.current?.("released"); };
  }, [atlas?.group, atlas?.assetId, imageProps.src, attempt, loadStatic]);
  if (resourceError && hideResourceError) return null;
  if(resourceError)return <div role="alert" style={{position:"absolute",zIndex:20,inset:"30% 10% auto",padding:16,background:"#181827",color:"white"}}>{resourceError === "timeout" ? "画面加载超时，已停止自动推进。可以重试或手动继续。" : resourceError === "budget" ? "画面资源超过安全预算或仍在释放，已停止自动推进。可稍后重试或手动继续。" : "画面资源未能加载，请重试；若仍失败，请重新下载完整游戏。"}<button type="button" style={{minHeight:44,pointerEvents:"auto"}} onClick={event=>{event.stopPropagation();setResourceError(null);setFailed(false);setPreparing(true);setAttempt(value=>value+1);}}>重试画面资源</button></div>;
  if (failed) return <img {...imageProps} ref={ownFallback} src={fallbackUrl} aria-busy={preparing} onLoad={event=>{events.current.ready();imageProps.onLoad?.(event);}} onError={event=>{events.current.fail();imageProps.onError?.(event);}} data-native-atlas={atlas?"fallback":"ordinary"} data-canvas-sampling="emergency-img" title="Canvas 暂不可用，已降级普通图片；缩放采样可能不同" />;
  const { src: _src, alt, onError: _onError, onLoad: _onLoad, ...rest } = imageProps;
  return <><canvas {...rest as unknown as CanvasHTMLAttributes<HTMLCanvasElement>} ref={ownCanvas} role="img" aria-label={alt} aria-busy={preparing} data-native-atlas="loading" />{preparing && faceState !== "ready" && <span role="status" className="player-art-pending" style={{position:"absolute",zIndex:20,top:"var(--art-pending-y,12px)",left:"var(--art-pending-x,12px)",background:"#181827",color:"white",padding:8,pointerEvents:"none"}}>正在准备画面资源…</span>}</>;
}
