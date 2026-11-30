import { useEffect, useRef, useState, type RefObject } from "react";
import { EXTERNAL_PORTRAIT_MAX_BYTES, type ExternalPortraitEngine, type ExternalPortraitPerformance } from "@world-studio/project-domain";
import { readExternalModelPackage, type ExternalModelPackage } from "./external-model-package";
import { openLive2dStage, type Live2dParameter } from "./live2d-stage";
import { openSpinePortraitStage } from "./spine-portrait-stage";
import type { SpineInventory } from "./spine-package";

export interface ExternalPortraitView {
  readonly source: string | ExternalModelPackage;
  readonly engine: ExternalPortraitEngine;
  readonly width: number;
  readonly height: number;
  readonly performance: ExternalPortraitPerformance;
  readonly paused?: boolean | undefined;
  readonly replay?: number | undefined;
}

type ExternalPortraitState = {
  readonly status: "unused" | "loading" | "ready" | "failed";
  readonly parameters?: readonly Live2dParameter[];
  readonly spine?: SpineInventory;
  readonly message?: string;
};
const unused: ExternalPortraitState = { status: "unused" }, loading: ExternalPortraitState = { status: "loading" };
let activePortraits = 0;

async function fetchModel(url: string, engine: ExternalPortraitEngine, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error("找不到动态立绘模型包。");
  const reader = response.body?.getReader();
  if (!reader) throw Error("读不到动态立绘模型包。");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > EXTERNAL_PORTRAIT_MAX_BYTES) throw Error("动态立绘模型包超过 32 MiB。");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return readExternalModelPackage(bytes, engine);
}

export function useExternalPortrait(view: ExternalPortraitView | undefined, target: RefObject<HTMLCanvasElement | null>): ExternalPortraitState {
  const config = JSON.stringify(view?.performance), source = view?.source, width = view?.width, height = view?.height, replay = view?.replay, engine = view?.engine;
  const paused = useRef(view?.paused); paused.current = view?.paused;
  const syncPlayback = useRef<(() => void) | undefined>(undefined);
  useEffect(() => { syncPlayback.current?.(); }, [view?.paused]);
  const [state, setState] = useState<{ source: typeof source; config: string | undefined; width: typeof width; height: typeof height;
    replay: typeof replay; engine: typeof engine; result: ExternalPortraitState }>();
  useEffect(() => {
    const canvas = target.current;
    if (!source || !canvas || !width || !height || !config || !engine) return;
    const controller = new AbortController();
    let frame = 0, reserved = false, spine: SpineInventory | undefined;
    const report = (result: ExternalPortraitState) => setState({ source, config, width, height, replay, engine, result: { ...result, ...(spine ? { spine } : {}) } });
    const close = () => {
      clearTimeout(timer); cancelAnimationFrame(frame); controller.abort();
      if (syncPlayback.current) document.removeEventListener("visibilitychange", syncPlayback.current);
      syncPlayback.current = undefined;
      if (reserved) { activePortraits--; reserved = false; }
    };
    const fail = (message: string) => { if (!controller.signal.aborted) { close(); report({ status: "failed", message }); } };
    const timer = setTimeout(() => fail("动态立绘准备超时，正在使用静态替代图。"), 18000);
    void (async () => {
      if (activePortraits >= 4) throw Error("动态立绘已达到同屏预览上限，暂用静态替代图。");
      activePortraits++; reserved = true;
      const model = typeof source === "string" ? await fetchModel(source, engine, controller.signal) : source;
      const options = JSON.parse(config) as ExternalPortraitPerformance, size = { width, height };
      const stage: { paint(delta: number): void; parameters?: readonly Live2dParameter[] } = model.engine === "spine"
        ? await openSpinePortraitStage(canvas, model, options, size, controller.signal, fail, inventory => { spine = inventory; })
        : await openLive2dStage(canvas, model, options, size, controller.signal, fail);
      controller.signal.throwIfAborted();
      stage.paint(0);
      clearTimeout(timer);
      report({ status: "ready", ...(stage.parameters ? { parameters: stage.parameters } : {}) });
      let last = performance.now();
      const canPaint = () => !paused.current && !document.hidden && !controller.signal.aborted;
      const update = (now: number) => {
        frame = 0;
        try {
          if (!canPaint()) return;
          if (now - last >= 32) {
            stage.paint(Math.min(80, now - last));
            last = now;
          }
          if (canPaint()) frame = requestAnimationFrame(update);
        } catch { fail("动态立绘渲染中断，正在使用静态替代图。"); }
      };
      const sync = () => {
        if (!canPaint()) { cancelAnimationFrame(frame); frame = 0; return; }
        if (!frame) { last = performance.now(); frame = requestAnimationFrame(update); }
      };
      syncPlayback.current = sync;
      document.addEventListener("visibilitychange", sync);
      sync();
    })().catch(error => {
      if (!controller.signal.aborted) fail(error instanceof Error ? error.message : "动态立绘暂不可用。");
    });
    return close;
  }, [source, config, width, height, replay, target, engine]);
  if (!view) return unused;
  if (!state || state.source !== source || state.engine !== engine) return loading;
  if (state.config === config && state.width === width && state.height === height && state.replay === replay) return state.result;
  const { parameters, spine } = state.result;
  return { status: "loading", ...(parameters ? { parameters } : {}), ...(spine ? { spine } : {}) };
}
