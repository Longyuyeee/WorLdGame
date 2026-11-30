import { useEffect, useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { SCENE_VOICE_MAX_MARKERS, SCENE_VOICE_MAX_MARKER_TIME, type SceneVoiceMarker } from '@world-studio/story-core';
import type { AssetLibraryReader } from './asset-library-card';
import { readSceneAudioBytes, sceneAudioSource, sceneAudioWaveform } from './scene-audio-waveform';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/scene-voice-markers.css';

interface MarkerLine { readonly id: string; readonly text: string; readonly number: number }
const formatSeconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(2)} 秒`;

export function SceneVoiceMarkerDialog({ project, reader, assetId, assets, lines, initial, onApply, onClose }: {
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader | null;
  readonly assetId: string;
  readonly assets: readonly { id: string; name: string }[];
  readonly lines: readonly MarkerLine[];
  readonly initial: readonly SceneVoiceMarker[];
  readonly onApply: (markers: readonly SceneVoiceMarker[]) => void;
  readonly onClose: () => void;
}) {
  const source = sceneAudioSource(project, assetId);
  const { digest, mimeType, size } = source;
  const [markers, setMarkers] = useState(initial);
  const [selected, setSelected] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [url, setUrl] = useState('');
  const [peaks, setPeaks] = useState<readonly number[]>([]);
  const [mediaStatus, setMediaStatus] = useState('正在读取录音…');
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(initial[0]?.at ?? 0);
  const [followsMarker, setFollowsMarker] = useState(initial.length > 0);
  const audio = useRef<HTMLAudioElement>(null);
  const mediaBytes = useRef<Uint8Array | null>(null);
  const marker = markers[selected];
  const line = lines.find(item => item.id === marker?.line);
  const duration = Math.round((seconds || source.seconds) * 1000);
  const lastTime = duration > 0 ? Math.min(SCENE_VOICE_MAX_MARKER_TIME, Math.max(0, Math.ceil((seconds || source.seconds) * 1000) - 1)) : SCENE_VOICE_MAX_MARKER_TIME;
  const cursor = Math.min(position, duration || 0);
  const playable = !!url && seconds > 0 && !!duration;

  useEffect(() => {
    if (!reader || !digest || !mimeType) {
      setMediaStatus('无法读取录音，仍可输入标记时间。');
      return;
    }
    let active = true;
    let objectUrl = '';
    const timeout = setTimeout(() => {
      active = false;
      setMediaStatus('读取录音超时，仍可输入标记时间。');
    }, 10000);
    void readSceneAudioBytes(reader, digest, size).then(bytes => {
      if (!active) return;
      clearTimeout(timeout);
      if (typeof OfflineAudioContext !== 'undefined' && bytes.byteLength <= 16 * 1024 * 1024) mediaBytes.current = bytes;
      objectUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
      setUrl(objectUrl);
    }).catch(() => {
      if (!active) return;
      clearTimeout(timeout);
      setMediaStatus('读取录音失败，仍可输入标记时间。');
    });
    return () => {
      active = false;
      clearTimeout(timeout);
      mediaBytes.current = null;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [reader, digest, mimeType, size]);

  function seek(at: number, follow = false) {
    const element = audio.current;
    if (element && playable) {
      element.pause();
      element.currentTime = Math.min(at / 1000, seconds);
    }
    setPlaying(false);
    setPosition(at);
    setFollowsMarker(follow);
  }

  function preview() {
    const element = audio.current;
    if (!element || !playable) return;
    if (playing) {
      seek(Math.round(element.currentTime * 1000));
      return;
    }
    element.currentTime = cursor >= duration ? 0 : Math.min(cursor / 1000, seconds);
    element.muted = true;
    setMediaStatus('');
    setFollowsMarker(false);
    setPlaying(true);
    void element.play().catch(error => {
      if (audio.current !== element || (error instanceof DOMException && error.name === 'AbortError')) return;
      setPlaying(false);
      setMediaStatus('无法播放此录音，仍可输入标记时间。');
    });
  }

  function change(patch: Partial<SceneVoiceMarker>) {
    setMarkers(current => current.map((row, index) => index === selected ? { ...row, ...patch } : row));
  }
  function select(index: number) {
    setSelected(index);
    const at = markers[index]?.at;
    if (at !== undefined && Number.isFinite(at)) seek(at, true);
    else setFollowsMarker(true);
  }
  function cursorTime() {
    const at = playing && audio.current ? Math.round(audio.current.currentTime * 1000) : cursor;
    return Math.min(at, lastTime);
  }

  const issues = markers.map(row => {
    if (!Number.isSafeInteger(row.at) || row.at < 0 || row.at > lastTime) return `请输入 0 至 ${lastTime} 的时间（毫秒）。`;
    if (!row.phrase.trim() || Array.from(row.phrase).length > 32 || !lines.some(item => item.id === row.line && item.text.includes(row.phrase))) return '请输入所在台词里出现的词句，最多 32 个字。';
    if (row.sound && !assets.some(asset => asset.id === row.sound)) return '请重新选择音效。';
    return '';
  });
  const invalid = issues.findIndex(Boolean);
  const changed = JSON.stringify(markers) !== JSON.stringify(initial);
  const percent = (at: number) => duration ? `${(at / duration) * 100}%` : '0%';
  const close = () => { audio.current?.pause(); onClose(); };
  const location = lines.length ? `${source.title} · 第 ${lines[0]?.number}–${lines.at(-1)?.number} 句` : source.title;
  return <WorkspaceDialog title="配音词标记" location={location} className="scene-voice-markers-dialog" onClose={close} closeLabel="取消">
    <div className="scene-voice-marks-body">
      <section className="scene-voice-marks-card" aria-label="录音定位">
        <div className="scene-voice-marks-row"><h3>录音波形</h3><small>{duration ? `总长 ${formatSeconds(duration)}` : '等待录音时长'}</small></div>
        <div className="scene-voice-marks-wave" data-waveform={peaks.length > 0 || undefined}>
          <div className="scene-audio-wave-bars" aria-hidden="true">{peaks.map((peak, index) => <i key={index} style={{ height: `${Math.max(3, peak * 100)}%` }}/>)}</div>
          <div className="scene-voice-marks-cursor" aria-hidden="true" style={{ left: percent(cursor) }}/>
          <input type="range" aria-label="录音播放头" aria-valuetext={formatSeconds(cursor)} min={0} max={duration || 1} value={cursor} disabled={!duration}
            onChange={event => seek(event.currentTarget.valueAsNumber)}/>
          {duration > 0 && markers.map((row, index) => row.at >= 0 && row.at <= lastTime && <button type="button" key={index} className="scene-voice-marks-pin"
            style={{ left: `clamp(12px, ${percent(row.at)}, calc(100% - 12px))` }} aria-pressed={selected === index}
            aria-label={`定位标记 ${index + 1} · ${row.phrase || '未命名'}`} onClick={() => select(index)}>{index + 1}</button>)}
        </div>
        <div className="scene-voice-marks-ruler"><small>0.00 秒</small><output aria-label="播放头位置" aria-live="off">播放头 {formatSeconds(cursor)}</output><small>{formatSeconds(duration)}</small></div>
        <div className="scene-voice-marks-row">
          <button type="button" disabled={!playable} onClick={preview}>{playing ? '暂停试看' : '从播放头静音试看'}</button>
          <button type="button" disabled={!marker || !duration} onClick={() => { const at = cursorTime(); seek(at, true); change({ at }); }}>标记放在播放头</button>
        </div>
        <small>{mediaStatus || (followsMarker ? '播放头跟随所选标记。点击波形或用方向键可独立定位。'
          : peaks.length > 0 ? '点击波形或用方向键定位。点击编号返回已有标记。' : '波形不可用时也可用时间尺定位。')}</small>
        {url && <audio ref={audio} src={url} muted preload="metadata" onLoadedMetadata={event => {
          const element = event.currentTarget;
          const length = element.duration, bytes = mediaBytes.current;
          mediaBytes.current = null;
          if (!Number.isFinite(length) || length <= 0) { setMediaStatus('无法读取录音时长，仍可输入标记时间。'); return; }
          setSeconds(length); setMediaStatus('');
          if (bytes && length <= 600) void sceneAudioWaveform(bytes).then(values => { if (audio.current === element) setPeaks(values); }).catch(() => {});
        }} onTimeUpdate={event => {
          if (!event.currentTarget.paused) setPosition(Math.round(event.currentTarget.currentTime * 1000));
        }} onEnded={() => { setPlaying(false); setPosition(duration); }} onError={() => {
          setPlaying(false); setSeconds(0); setMediaStatus('浏览器无法播放此录音，仍可输入标记时间。');
        }}/>}
      </section>
      <section className="scene-voice-marks-card" aria-label="词标记设置">
        <div className="scene-voice-marks-row"><h3>词标记</h3><button type="button" disabled={!lines.length || markers.length >= SCENE_VOICE_MAX_MARKERS}
          onClick={() => {
            const at = cursorTime(); seek(at, true); setSelected(markers.length);
            setMarkers([...markers, { line: line?.id ?? lines.at(-1)!.id, phrase: '', at, sound: '' }]);
          }}>＋ 添加标记</button></div>
        {markers.length > 0 && <div className="scene-voice-marks-list" aria-label="已有词标记">{markers.map((row, index) => <button type="button" key={index} aria-pressed={index === selected}
          onClick={() => select(index)}><span>{index + 1} · {row.phrase || '未填写词句'}</span><small>{issues[index] ? '待补全' : formatSeconds(row.at)}</small></button>)}</div>}
        {marker ? <>
          <label>所在台词<select aria-label="所在台词" value={marker.line} onChange={event => change({ line: event.currentTarget.value })}>
            {!line && <option value={marker.line}>请重新选择</option>}{lines.map(item => <option value={item.id} key={item.id}>第 {item.number} 句 · {item.text.slice(0, 42)}</option>)}
          </select></label>
          {line && <p className="scene-voice-marks-line">{line.text}</p>}
          <div className="scene-voice-marks-inputs">
            <label>词句<input type="text" value={marker.phrase} onChange={event => change({ phrase: event.currentTarget.value })}/></label>
            <label>时间（毫秒）<input type="number" min={0} max={lastTime} value={Number.isFinite(marker.at) ? marker.at : ''}
              onChange={event => {
                const at = event.currentTarget.valueAsNumber;
                change({ at });
                if (followsMarker && Number.isSafeInteger(at) && at >= 0 && at <= lastTime) seek(at, true);
              }}/></label>
          </div>
          <label>同时播放音效<select aria-label="同时播放音效" value={marker.sound} onChange={event => change({ sound: event.currentTarget.value })}>
            <option value="">仅记录时点</option>
            {marker.sound && !assets.some(asset => asset.id === marker.sound) && <option value={marker.sound}>音效已缺失</option>}
            {assets.map(asset => <option value={asset.id} key={asset.id}>{asset.name}</option>)}
          </select></label>
          {issues[selected] && <small className="scene-voice-marks-error">{issues[selected]}</small>}
          <div><button type="button" onClick={() => {
            const remaining = markers.filter((_, index) => index !== selected);
            const next = Math.max(0, Math.min(selected, remaining.length - 1));
            setMarkers(remaining); setSelected(next);
            if (Number.isFinite(remaining[next]?.at)) seek(remaining[next]!.at, true);
            else setFollowsMarker(remaining.length > 0);
          }}>移除标记</button></div>
        </> : <p>先在录音上定位，再添加第一个标记。</p>}
      </section>
    </div>
    <footer className="scene-voice-marks-footer">
      {invalid >= 0 && invalid !== selected ? <button type="button" onClick={() => select(invalid)}>检查标记 {invalid + 1}</button> : <small>词标记写入时间轴草稿，可一起撤销。</small>}
      <button type="button" className="studio-primary" disabled={!changed || invalid >= 0}
        onClick={() => { audio.current?.pause(); onApply(markers); }}>采用词标记</button>
    </footer>
  </WorkspaceDialog>;
}
