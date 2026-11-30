import { useMemo } from 'react';
import { PORTRAIT_VOICE_FRAME_MS } from '@world-studio/player-shell';
import type { PortraitMouthMark } from '@world-studio/project-domain';
import { portraitVoiceBars, portraitVoiceMarks, type PortraitVoiceReference } from './portrait-voice-reference';

const seconds = (time: number) => `${(time / 1000).toFixed(2)} 秒`;

export function PortraitVoiceReferencePanel({ voice, offset, sensitivity, duration, position, replacing, onOffset, onSeek, onGenerate }: {
  readonly voice: PortraitVoiceReference;
  readonly offset: number;
  readonly sensitivity: number;
  readonly duration: number;
  readonly position: number;
  readonly replacing: boolean;
  readonly onOffset: (offset: number | undefined) => void;
  readonly onSeek: (time: number) => void;
  readonly onGenerate: (marks: readonly PortraitMouthMark[], truncated: boolean) => void;
}) {
  const { plan, envelope } = voice;
  const recordingEnd = (envelope?.frames.length ?? 0) * PORTRAIT_VOICE_FRAME_MS;
  const bars = useMemo(() => envelope ? portraitVoiceBars(envelope, offset, duration) : [], [envelope, offset, duration]);
  const draft = useMemo(() => envelope ? portraitVoiceMarks(envelope, offset, duration, sensitivity) : undefined, [envelope, offset, duration, sensitivity]);
  if (!plan) return null;
  return <details className="mouth-voice-reference">
    <summary><strong>配音参考</strong><small>{plan.kind === 'scene' ? '跨句配音' : '本句配音'}</small></summary>
    <section aria-label="配音参考" className="mouth-voice-reference-body">
      <strong>{plan.title}</strong>
      {plan.kind === 'scene' && <small>录音起点来自场景时间轴的预计入句时点。这里的调整仅用于试看和生成区间。</small>}
      {plan.kind === 'scene' && envelope && <div className="mouth-timeline-row mouth-voice-offset">
        <label>录音起点（毫秒）<input key={offset} type="number" min={0} max={recordingEnd} defaultValue={offset} aria-label="录音起点（毫秒）"
          onBlur={event => {
            const field = event.currentTarget, value = field.valueAsNumber;
            if (Number.isSafeInteger(value) && value >= 0 && value <= recordingEnd) {
              if (value !== offset) onOffset(value);
            } else field.value = String(offset);
          }} onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); event.currentTarget.value = String(offset); event.currentTarget.blur(); }
          }}/></label>
        <button type="button" disabled={offset === plan.offset} onClick={() => onOffset(undefined)}>恢复预计</button>
      </div>}
      {envelope ? <>
        <div className="mouth-voice-wave" data-waveform="true">
          <div aria-hidden="true">{bars.map((level, index) => <i key={index} style={{ height: `${Math.max(4, level * 100)}%` }}/>)}</div>
          <input type="range" aria-label="配音波形定位" aria-valuetext={`录音 ${seconds(offset + position)}，本句 ${seconds(position)}`}
            min={0} max={duration} step={1} value={position} onChange={event => onSeek(event.currentTarget.valueAsNumber)}/>
          <span aria-hidden="true" style={{ left: `${position / duration * 100}%` }}/>
        </div>
        <div className="mouth-timeline-row"><output aria-live="off">录音 {seconds(offset + position)} · 本句 {seconds(position)}</output>
          <button type="button" disabled={!draft?.marks.length} onClick={() => { if (draft) onGenerate(draft.marks, draft.truncated); }}>
            {replacing ? '用波形替换手动区间' : '用波形生成手动区间'}
          </button></div>
        <small>{!draft?.marks.length ? '当前时间范围内没有达到口型灵敏度的可用片段。' : '按当前时间范围与口型灵敏度生成，可继续调整或撤销。'}</small>
      </> : <p role="status">{voice.state === 'loading' ? '正在读取配音波形…' : '无法解码此配音。自动试看使用文字节奏，可继续手动编辑区间。'}</p>}
    </section>
  </details>;
}
