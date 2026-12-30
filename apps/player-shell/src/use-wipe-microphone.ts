import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { SharedItemWipeMicrophone } from "@world-studio/project-domain";

type MicrophoneStatus = "off" | "requesting" | "listening" | "unsupported" | "denied" | "unavailable";
type MicrophoneSession = { context?: AudioContext; stream?: MediaStream; frame?: number };

const hints: Record<MicrophoneStatus, string> = {
  off: "可以用按钮，也可以启用麦克风。",
  requesting: "正在请求麦克风权限…",
  listening: "正在监听。发出声音后停顿，可继续清除。",
  unsupported: "当前页面无法使用麦克风，请按按钮清除。",
  denied: "麦克风未获授权，请按按钮清除。",
  unavailable: "麦克风不可用，请按按钮清除。",
};

export function useWipeMicrophone(config: SharedItemWipeMicrophone | undefined, onTrigger: () => void) {
  const [status, setStatus] = useState<MicrophoneStatus>("off");
  const session = useRef<MicrophoneSession | undefined>(undefined);
  const trigger = useRef(onTrigger);
  trigger.current = onTrigger;

  const stop = useCallback(() => {
    const active = session.current;
    session.current = undefined;
    if (!active) return;
    if (active.frame !== undefined) cancelAnimationFrame(active.frame);
    active.stream?.getTracks().forEach(track => track.stop());
    if (active.context) void active.context.close().catch(() => {});
  }, []);
  useLayoutEffect(() => {
    if (!config) setStatus("off");
    return stop;
  }, [config, stop]);

  async function toggle() {
    if (session.current) {
      stop();
      setStatus("off");
      return;
    }
    if (!config) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext !== "function") {
      setStatus("unsupported");
      return;
    }

    const active: MicrophoneSession = {};
    session.current = active;
    setStatus("requesting");
    const abort = (reason: MicrophoneStatus) => {
      if (session.current !== active) return;
      stop();
      setStatus(reason);
    };

    try {
      const context = new AudioContext();
      active.context = context;
      const resumed = context.resume().then(() => true, () => false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: false, noiseSuppression: false, autoGainControl: false,
      } });
      if (session.current !== active) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      active.stream = stream;
      if (!await resumed) {
        abort("unavailable");
        return;
      }
      if (session.current !== active) return;
      const tracks = stream.getAudioTracks().filter(track => track.readyState === "live");
      if (!tracks.length) {
        abort("unavailable");
        return;
      }
      tracks.forEach(track => track.addEventListener("ended", () => abort("unavailable"), { once: true }));
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const level = config.threshold / 100;
      const holdMs = config.holdMs;
      let loudSince: number | undefined;
      let lastFrame: number | undefined;
      let waitingForQuiet = false;

      function measure(now: number) {
        if (session.current !== active) return;
        if (lastFrame !== undefined && now - lastFrame > 200) loudSince = undefined;
        lastFrame = now;
        analyser.getFloatTimeDomainData(samples);
        let squares = 0;
        for (const sample of samples) squares += sample * sample;
        const sound = Math.sqrt(squares / samples.length);
        if (sound < level * (waitingForQuiet ? 0.65 : 1)) {
          waitingForQuiet = false;
          loudSince = undefined;
        } else if (!waitingForQuiet) {
          loudSince ??= now;
          if (now - loudSince >= holdMs) {
            waitingForQuiet = true;
            trigger.current();
          }
        }
        if (session.current === active) active.frame = requestAnimationFrame(measure);
      }

      setStatus("listening");
      active.frame = requestAnimationFrame(measure);
    } catch (error) {
      abort(error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "unavailable");
    }
  }

  return { status, hint: hints[status], toggle };
}
