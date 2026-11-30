import { useEffect, useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { MAX_AUDIO_CLIP_MS, readAudioClipRange, validAudioClipRange } from '@world-studio/story-core';
import { attachPlayerAudioClip, disposePlayerAudioClip, preparePlayerAudioClip, replayPlayerAudioClip } from '@world-studio/player-shell';
import type { AssetLibraryReader } from './asset-library-card';
import type { PerformanceCue } from './performance-arrangement';
import { readSceneAudioBytes, sceneAudioSource, sceneAudioWaveform } from './scene-audio-waveform';

const milliseconds = (seconds: number) => Math.min(MAX_AUDIO_CLIP_MS, Math.max(0, Math.floor(seconds * 1000)));
const secondsLabel = (ms: number) => `${(ms / 1000).toFixed(2)} 秒`;

export function SceneAudioTrimWorkspace({ cue, line, project, reader, onApply }: {
  readonly cue: PerformanceCue;
  readonly line: number;
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader | null;
  readonly onApply: (next: PerformanceCue) => void;
}) {
  const { title, digest, mimeType, size, seconds } = sceneAudioSource(project, cue.parameters.asset);
  const hint = milliseconds(seconds);
  const saved = readAudioClipRange(cue.parameters);
  const [duration, setDuration] = useState(hint);
  const [from, setFrom] = useState(String(saved?.from ?? 0));
  const [to, setTo] = useState(saved ? String(saved.to) : undefined);
  const [sourceUrl, setSourceUrl] = useState('');
  const [peaks, setPeaks] = useState<readonly number[]>([]);
  const [status, setStatus] = useState('正在读取声音素材…');
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState<number>();
  const audio = useRef<HTMLAudioElement>(null);
  const waveformBytes = useRef<Uint8Array | null>(null);
  const focus = useRef<HTMLHeadingElement>(null);
  const transport = useRef<HTMLAudioElement | null>(null);
  const start = from.trim() ? Number(from) : NaN;
  const end = to === undefined ? duration : to.trim() ? Number(to) : NaN;
  const valid = validAudioClipRange(start, end) && duration > 0 && end <= duration;
  const full = start === 0 && end === duration;

  useEffect(() => { focus.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    let active = true, url = '';
    if (!reader || !digest || !mimeType) {
      setStatus('暂时无法读取原素材，可在素材库检查音频。');
      return;
    }
    const deadline = setTimeout(() => {
      if (!active || url) return;
      active = false;
      setStatus('读取素材超时，请返回时间轴后再试。');
    }, 10000);
    void readSceneAudioBytes(reader, digest, size).then(bytes => {
      if (!active) return;
      url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
      clearTimeout(deadline);
      if (typeof OfflineAudioContext !== 'undefined' && bytes.byteLength <= 16 * 1024 * 1024) waveformBytes.current = bytes;
      setSourceUrl(url);
      setStatus('');
    }).catch(() => { if (active) { clearTimeout(deadline); setStatus('声音素材读取失败，请在素材库检查文件。'); } });
    return () => {
      active = false;
      clearTimeout(deadline);
      waveformBytes.current = null;
      const element = transport.current;
      transport.current = null;
      if (element) { disposePlayerAudioClip(element); element.pause(); }
      if (url) URL.revokeObjectURL(url);
    };
  }, [reader, digest, mimeType, size]);

  function stop(message = '') {
    const element = transport.current;
    transport.current = null;
    if (element) { disposePlayerAudioClip(element); element.pause(); }
    setPlaying(false);
    setPosition(undefined);
    setStatus(message);
  }

  function preview() {
    const element = audio.current;
    if (!element || !valid || element.readyState < 1) return;
    stop();
    transport.current = element;
    setPlaying(true);
    setPosition(start);
    setStatus('正在静音试看。');
    attachPlayerAudioClip(element, { from: start, to: end }, false, () => {
      if (transport.current !== element || !preparePlayerAudioClip(element)) return;
      void element.play().catch(() => { if (transport.current === element) stop('无法试看此声音，可以继续修改裁剪范围。'); });
    }, () => {
      if (transport.current === element) stop('已到保留终点。');
    });
    replayPlayerAudioClip(element);
  }

  function apply() {
    if (!valid) return;
    const parameters = { ...cue.parameters };
    delete parameters.clipFrom;
    delete parameters.clipTo;
    if (!full) { parameters.clipFrom = `${start}ms`; parameters.clipTo = `${end}ms`; }
    onApply({ ...cue, parameters });
  }

  const percent = (ms: number) => duration ? Math.max(0, Math.min(100, ms / duration * 100)) : 0;
  const left = percent(Number.isFinite(start) ? start : 0), right = percent(Number.isFinite(end) ? end : duration);
  return <div className="scene-audio-trim" role="region" aria-label="声音裁剪">
    <div className="scene-audio-trim-body">
      <section className="scene-audio-trim-card">
        <div className="scene-audio-trim-heading"><div>
          <h3 ref={focus} tabIndex={-1}>{title}</h3>
          <small>第 {line} 句 · 声音</small>
        </div><small>{duration ? `原素材 ${secondsLabel(duration)}` : '等待素材时长'}</small></div>
        <div className="scene-audio-wave" data-waveform={peaks.length > 0 || undefined}>
          <div className="scene-audio-wave-bars" aria-hidden="true">{peaks.map((peak, index) => <i key={index} style={{height:`${Math.max(3, peak * 100)}%`}}/>)}</div>
          {valid && <div className="scene-audio-retained" style={{left:`${left}%`,right:`${100 - right}%`}} aria-hidden="true"/>}
          {position !== undefined && <div className="scene-audio-playhead" style={{left:`${percent(position)}%`}} aria-hidden="true"/>}
          <input type="range" aria-label="拖动裁剪起点" min={0} max={duration || 1} value={Math.round(left / 100 * duration)} disabled={!duration}
            onChange={event => { stop(); setFrom(String(Math.max(0, Math.min(event.target.valueAsNumber, (Number.isFinite(end) ? end : duration) - 1)))); }}/>
          <input type="range" aria-label="拖动裁剪终点" min={0} max={duration || 1} value={Math.round(right / 100 * duration)} disabled={!duration}
            onChange={event => { stop(); setTo(String(Math.min(duration, Math.max(event.target.valueAsNumber, Number.isFinite(start) ? start + 1 : 1)))); }}/>
        </div>
        <div className="scene-audio-trim-ruler" aria-hidden="true"><small>0 秒</small><small>{secondsLabel(duration / 2)}</small><small>{secondsLabel(duration)}</small></div>
        <div className="scene-audio-trim-pair">
          <label>保留起点（毫秒）<input aria-label="保留起点（毫秒）" value={from} type="number" min={0} max={duration} onChange={event => { stop(); setFrom(event.target.value); }}/></label>
          <label>保留终点（毫秒）<input aria-label="保留终点（毫秒）" value={to ?? (duration || '')} type="number" min={1} max={duration} onChange={event => { stop(); setTo(event.target.value); }}/></label>
        </div>
        {valid ? <p>保留 {secondsLabel(end - start)}。声音仍在句前 {cue.at} 毫秒触发。</p>
          : duration > 0 && <p role="alert">保留起点需早于终点，且区间须在素材时长以内。</p>}
        <div className="scene-timeline-tools">
          <button type="button" disabled={!valid || !sourceUrl} onClick={playing ? () => stop('试看已停止。') : preview}>{playing?'停止试看':'静音试看片段'}</button>
          <button type="button" disabled={!duration || full} onClick={() => { stop(); setFrom('0'); setTo(undefined); }}>恢复整段</button>
        </div>
        {status && <small role="status">{status}</small>}
        {sourceUrl && <audio ref={audio} muted preload="metadata" src={sourceUrl}
          onLoadedMetadata={event => {
            const element = event.currentTarget, value = element.duration, bytes = waveformBytes.current;
            waveformBytes.current = null;
            if (Number.isFinite(value)) setDuration(milliseconds(value));
            if (bytes && value > 0 && value <= 600) void sceneAudioWaveform(bytes).then(values => { if (audio.current === element) setPeaks(values); }).catch(() => {});
          }}
          onTimeUpdate={event => { if (transport.current === event.currentTarget) setPosition(event.currentTarget.currentTime * 1000); }}
          onError={() => stop('浏览器无法读取此声音的时长或播放内容。')}/>}
      </section>
    </div>
    <footer><small>裁剪设置应用于这个声音动作，原素材可继续使用。</small>
      <button type="button" className="scene-timeline-primary" disabled={!valid} onClick={apply}>使用裁剪范围</button></footer>
  </div>;
}
