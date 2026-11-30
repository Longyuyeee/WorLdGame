import { useEffect, useState } from "react";
import { portraitBlinkAt, portraitMouthAt, type PortraitMouthMark, type PortraitPerformance } from "@world-studio/project-domain";
import { PORTRAIT_VOICE_FRAME_MS, portraitVoiceMouthAt } from "@world-studio/player-shell";
import type { PortraitVoiceReference } from "./portrait-voice-reference";

export interface PortraitLine {
  readonly textId: string;
  readonly speakerId: string;
  readonly text: string;
}

const timelineModes = [
  ["still", "静止表情"], ["blink", "闭眼"], ["mouth", "张嘴"], ["line", "本句时序"],
] as const;
type PreviewMode = (typeof timelineModes)[number][0];

export function usePortraitFacePreview(active: boolean, appearance: PortraitPerformance | undefined, marks: readonly PortraitMouthMark[] | undefined,
  line: PortraitLine | undefined, voice: PortraitVoiceReference, options?: { duration: number; voiceOffset: number }) {
  const [mode, setMode] = useState<PreviewMode>("still"), [time, setTime] = useState(0), [playing, setPlaying] = useState(false);
  const configuredMouth = appearance?.mouth, canRead = !line || line.speakerId === configuredMouth?.speakerId;
  const usesVoice = canRead && configuredMouth?.source === "voice" && marks === undefined;
  const envelope = usesVoice ? voice.envelope : undefined;
  const voiceOffset = options?.voiceOffset ?? voice.plan?.offset ?? 0;
  const duration = options?.duration ?? Math.min(125000, Math.max(4000,
    (envelope?.frames.length ?? 0) * PORTRAIT_VOICE_FRAME_MS - voiceOffset, ...((marks ?? []).map(mark => mark.at + mark.duration))));
  useEffect(() => {
    if (!playing || !active) return;
    const start = performance.now() - time;
    const timer = setInterval(() => {
      const next = Math.min(duration, Math.round(performance.now() - start));
      setTime(next);
      if (next >= duration) setPlaying(false);
    }, 25);
    return () => clearInterval(timer);
  }, [playing, duration, active]);
  const glyphs = [...(line?.text ?? "昨晚的雨没有停下").replace(/[\s\p{P}]/gu, "")].length;
  const blink = active && (mode === "blink" || mode === "line" && !!appearance?.blink && appearance.blink.intervalMs >= 600 && portraitBlinkAt(appearance.blink, time, 119));
  const mouth = active && !!configuredMouth && (mode === "mouth" || mode === "line" && canRead
    && (envelope ? portraitVoiceMouthAt(envelope, voiceOffset + time, configuredMouth.sensitivity)
      : !(usesVoice && voice.state === 'loading') && portraitMouthAt(configuredMouth, time, glyphs, marks)));
  const rhythm = marks ? marks.length ? "手动标记" : "保持闭嘴"
    : envelope ? voice.plan?.kind === 'scene' ? "跨句配音波形" : "配音波形"
    : usesVoice && voice.state === 'loading' ? "读取配音中" : line ? "文字节奏" : "示例文字节奏";
  const recordingAt = envelope ? voiceOffset + time : undefined;
  return { mode, setMode, time, setTime, playing, setPlaying, duration, blink, mouth, rhythm, recordingAt };
}

export function PortraitFacePreviewControls({ preview, available, marks, placement }: {
  preview: ReturnType<typeof usePortraitFacePreview>;
  available: boolean;
  marks?: readonly PortraitMouthMark[] | undefined;
  placement: "tools" | "track";
}) {
  if (placement === "tools") return <div className="portrait-rig-row portrait-face-preview-tools">
    <label>试看状态<select aria-label="动态表演试看状态" value={preview.mode} disabled={!available}
      onChange={event => { preview.setPlaying(false); preview.setMode(event.target.value as PreviewMode); }}>
      {timelineModes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <button type="button" disabled={!available} onClick={() => {
      if (preview.playing) { preview.setPlaying(false); return; }
      if (preview.mode !== "line" || preview.time >= preview.duration) preview.setTime(0);
      preview.setMode("line"); preview.setPlaying(true);
    }}>{preview.playing ? "暂停试看" : "播放静音试看"}</button>
  </div>;
  return <div className="portrait-face-timeline">
    <div><span>{preview.rhythm} · {preview.blink ? "闭眼" : "睁眼"} · {preview.mouth ? "张嘴" : "闭嘴"}</span><output aria-live="off">{(preview.time / 1000).toFixed(2)} s{preview.recordingAt !== undefined && ` · 录音 ${(preview.recordingAt / 1000).toFixed(2)} s`}</output></div>
    {!!marks?.length && <div className="portrait-face-mark-track" aria-hidden="true">{marks.map((mark, i) =>
      <i key={i} style={{ left: `${100 * mark.at / preview.duration}%`, width: `${100 * mark.duration / preview.duration}%` }}/>)}</div>}
    <input type="range" min={0} max={preview.duration} step={10} value={preview.time} aria-label="拖动动态表演时间" disabled={!available}
      onChange={event => { preview.setPlaying(false); preview.setMode("line"); preview.setTime(event.currentTarget.valueAsNumber); }}/>
  </div>;
}
