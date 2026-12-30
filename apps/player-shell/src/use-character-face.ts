import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { portraitBlinkAt, portraitLayerBox, portraitMouthAt, portraitPerformanceAssets, type LayeredPortrait, type PortraitMouthMark } from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { decodePortraitVoiceEnvelope, MAX_PORTRAIT_VOICE_BYTES, portraitVoiceMouthAt, type PortraitVoiceEnvelope } from "./portrait-voice-envelope";

export interface PlayerPortraitFace {
  readonly rigKey: string;
  readonly portrait: LayeredPortrait;
  readonly sources: ReadonlyMap<string, PlayerMediaAssetSourceV1>;
  readonly seed: number;
  readonly paused: boolean;
  readonly lineTime: (now: number) => number;
  readonly speaking: boolean;
  readonly readingReply?: boolean;
  readonly revealing?: boolean;
  readonly glyphs: number;
  readonly marks?: readonly PortraitMouthMark[] | undefined;
  readonly voice?: { assetId: string; url: string; read: () => HTMLAudioElement | undefined } | undefined;
}

const maxDecodedPixels = 12_000_000;
const maxLayerBytes = 16 * 1024 * 1024;
let decodedPixels = 0;

async function readLayer(source: PlayerMediaAssetSourceV1, signal: AbortSignal) {
  const lease = source.atlas?.acquireFallback && !source.url ? await source.atlas.acquireFallback(signal) : undefined;
  try {
    const url = source.url || lease?.url;
    if (!url) throw Error("图层不可读。");
    const response = await fetch(url, { signal });
    if (!response.ok) throw Error("图层不可读。");
    const blob = await response.blob();
    if (blob.size > maxLayerBytes) throw Error("动态图层过大。");
    const image = await createImageBitmap(blob);
    const pixels = image.width * image.height;
    if (signal.aborted || decodedPixels + pixels > maxDecodedPixels) {
      image.close();
      throw Error("动态图层加载已结束或超出预算。");
    }
    decodedPixels += pixels;
    return { image, release: () => { image.close(); decodedPixels -= pixels; } };
  } finally { lease?.release(); }
}

function useVoice(face: PlayerPortraitFace | undefined): PortraitVoiceEnvelope | "loading" | null {
  const source = face?.speaking && !face.marks && face.portrait.performance?.mouth?.source === "voice" ? face.voice?.url : undefined;
  const [state, setState] = useState<{ url: string; envelope?: PortraitVoiceEnvelope }>();
  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => { setState({ url: source }); controller.abort(); }, 6000);
    void (async () => {
      try {
        const response = await fetch(source, { signal: controller.signal });
        if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_PORTRAIT_VOICE_BYTES) throw Error("配音不可读取。");
        const bytes = await response.arrayBuffer();
        const envelope = await decodePortraitVoiceEnvelope(bytes, controller.signal);
        if (!controller.signal.aborted) setState({ url: source, envelope });
      } catch {
        if (!controller.signal.aborted) setState({ url: source });
      } finally { clearTimeout(timeout); }
    })();
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [source]);
  return source ? state?.url === source ? state.envelope ?? null : "loading" : null;
}

export function usePortraitLineClock(key: string, paused: boolean) {
  const clock = useRef({ key, started: 0, held: 0, pausedAt: null as number | null });
  useLayoutEffect(() => {
    const now = performance.now(), state = clock.current;
    if (state.key !== key || state.started === 0) {
      clock.current = { key, started: now, held: 0, pausedAt: paused ? now : null };
    } else if (paused) state.pausedAt ??= now;
    else if (state.pausedAt !== null) { state.held += now - state.pausedAt; state.pausedAt = null; }
  }, [key, paused]);
  return (now: number) => {
    const state = clock.current;
    return Math.max(0, (state.pausedAt ?? now) - state.started - state.held);
  };
}

type PreparedFace = {
  key: string;
  sources: PlayerPortraitFace["sources"];
  portrait: LayeredPortrait;
  images?: ReadonlyMap<string, ImageBitmap>;
  size?: { width: number; height: number };
};

export function useCharacterFace(face: PlayerPortraitFace | undefined, target: RefObject<HTMLCanvasElement | null>) {
  const envelope = useVoice(face);
  const rigKey = face?.rigKey;
  const sources = face?.sources;
  const portrait = face?.portrait;
  const [ready, setReady] = useState<PreparedFace>();
  const currentReady = ready?.key === rigKey && ready?.sources === sources && ready?.portrait === portrait ? ready : undefined;
  const live = useRef(face); live.current = face;
  const voiceEnvelope = useRef(envelope); voiceEnvelope.current = envelope;
  const blinkClock = useRef(0);
  useEffect(() => {
    if (!rigKey || !portrait || !sources) return;
    const controller = new AbortController();
    const fail = () => setReady({ key: rigKey, sources, portrait });
    const timeout = setTimeout(() => { fail(); controller.abort(); }, 7000);
    const retained: (() => void)[] = [];
    const images = new Map<string, ImageBitmap>();
    void (async () => {
      try {
        for (const id of portraitPerformanceAssets(portrait)) {
          const source = sources.get(id);
          if (!source) throw Error("动态图层缺失。");
          const lease = await readLayer(source, controller.signal);
          if (controller.signal.aborted) { lease.release(); return; }
          retained.push(lease.release);
          images.set(id, lease.image);
        }
        const body = images.get(portrait.bodyAssetId);
        if (!body || !target.current?.getContext("2d")) throw Error("无法生成动态图层。");
        const scale = Math.min(1, 2048 / Math.max(body.width, body.height));
        const size = { width: Math.max(1, Math.round(body.width * scale)), height: Math.max(1, Math.round(body.height * scale)) };
        const pixels = size.width * size.height;
        if (decodedPixels + pixels > maxDecodedPixels) throw Error("动态合成超出像素预算。");
        decodedPixels += pixels;
        retained.push(() => { decodedPixels -= pixels; });
        setReady({ key: rigKey, sources, portrait, images, size });
      } catch {
        retained.splice(0).forEach(release => release());
        if (!controller.signal.aborted) fail();
      } finally { clearTimeout(timeout); }
    })();
    return () => { clearTimeout(timeout); controller.abort(); retained.splice(0).forEach(release => release()); };
  }, [rigKey, sources, portrait, target]);

  const paused = face?.paused;
  useLayoutEffect(() => {
    const canvas = target.current;
    if (!rigKey || !canvas || !currentReady?.images || !currentReady.size) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (canvas.width !== currentReady.size.width || canvas.height !== currentReady.size.height) {
      canvas.width = currentReady.size.width;
      canvas.height = currentReady.size.height;
    }
    ctx.imageSmoothingEnabled = true;
    const { images } = currentReady;
    let frame = 0, previous = performance.now(), last = "";
    const tick = (now: number) => {
      const current = live.current, faceSettings = current?.portrait.performance;
      if (!current || !faceSettings || current.portrait !== portrait) return;
      const step = Math.max(0, Math.min(100, now - previous)); previous = now;
      if (!paused) blinkClock.current += step;
      const closed = !paused && !!faceSettings.blink && portraitBlinkAt(faceSettings.blink, blinkClock.current, current.seed);
      let opened = false, rhythm = "";
      if (!paused && current.speaking && faceSettings.mouth) {
        const track = current.voice?.read(), wave = voiceEnvelope.current;
        if (!current.marks && faceSettings.mouth.source === "voice" && current.voice && wave) {
          rhythm = "voice";
          opened = wave !== "loading" && !!track && !track.paused && !track.ended && !track.seeking && track.dataset.sceneVoicePendingSeek !== "true"
            && portraitVoiceMouthAt(wave, track.currentTime * 1000, faceSettings.mouth.sensitivity);
        } else if (faceSettings.mouth.source === "reveal" && current.marks && !current.readingReply) {
          rhythm = current.revealing ? "marks" : "still";
          opened = !!current.revealing && portraitMouthAt(faceSettings.mouth,current.lineTime(now),current.glyphs,current.marks);
        } else if (!current.marks && faceSettings.mouth.source === "reveal") {
          const moving=current.readingReply || current.revealing;
          rhythm=moving ? "reveal" : "still";
          opened=!!moving && portraitMouthAt(faceSettings.mouth,current.lineTime(now)%faceSettings.mouth.cadenceMs,1);
        } else {
          rhythm = current.marks ? "marks" : "text";
          const elapsed = current.lineTime(now);
          opened = current.readingReply
            ? portraitMouthAt(faceSettings.mouth, elapsed % faceSettings.mouth.cadenceMs, 1)
            : portraitMouthAt(faceSettings.mouth, elapsed, current.glyphs, current.marks);
        }
      }
      const key = `${closed}/${opened}/${rhythm}`;
      if (last !== key) {
        last = key;
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const layer of current.portrait.layers) {
          const source = images.get(layer.assetId);
          if (!source || !layer.visible || layer.opacity === 0) continue;
          const box = portraitLayerBox(layer, canvas, source);
          const alternate = closed && faceSettings.blink?.layerId === layer.layerId ? faceSettings.blink.imageAssetId
            : opened && faceSettings.mouth?.layerId === layer.layerId ? faceSettings.mouth.imageAssetId : "";
          ctx.globalAlpha = layer.opacity / 100;
          ctx.drawImage(images.get(alternate) ?? source, box.x, box.y, box.width, box.height);
        }
        canvas.dataset.portraitBlink = String(closed);
        canvas.dataset.portraitMouth = String(opened);
        canvas.dataset.portraitMouthSource = rhythm || "still";
      }
      if (!paused) frame = requestAnimationFrame(tick);
    };
    tick(previous);
    return () => cancelAnimationFrame(frame);
  }, [rigKey, currentReady, paused, portrait, target]);
  return !face ? "unused" : !currentReady ? "loading" : currentReady.images ? "ready" : "failed";
}
