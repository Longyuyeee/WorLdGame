import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { PORTRAIT_MARK_LIMIT, type LayeredPortrait, type PortraitMouthMark } from '@world-studio/project-domain';
import { drawLayeredPortrait } from './layered-portrait-renderer';
import { usePortraitFacePreview, type PortraitLine } from './portrait-face-preview';
import { dragMouthMark, insertMouthMark, PORTRAIT_MOUTH_TIMELINE_END, replaceMouthMark, type PortraitMouthEdge } from './portrait-mouth-timeline';
import type { PortraitVoiceReference } from './portrait-voice-reference';
import { PortraitVoiceReferencePanel } from './PortraitVoiceReferencePanel';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/portrait-mouth-timeline.css';

type MouthMode = 'automatic' | 'manual' | 'closed';
interface TimelineEdit { readonly mode: MouthMode; readonly marks: readonly PortraitMouthMark[] }
interface Gesture { readonly pointer: number; readonly x: number; readonly millisecondsPerPixel: number; readonly index: number; readonly edge: PortraitMouthEdge }
const seconds = (time: number) => `${(time / 1000).toFixed(2)} 秒`;
const timelines = [4000, 10000, 30000, 60000, PORTRAIT_MOUTH_TIMELINE_END];

function TimeField({ label, value, onChange }: { label: string; value: number; onChange: (time: number) => boolean }) {
  return <label>{label}<input key={value} type="number" aria-label={label} min={0} max={PORTRAIT_MOUTH_TIMELINE_END} defaultValue={value}
    onBlur={event => { if (!onChange(event.currentTarget.valueAsNumber)) event.currentTarget.value = String(value); }}
    onKeyDown={event => {
      if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); event.currentTarget.value = String(value); event.currentTarget.blur(); }
    }}/></label>;
}

export function PortraitMouthTimelineDialog({ voice, portrait, images, ratio, line, location, initial, onApply, onClose }: {
  readonly voice: PortraitVoiceReference;
  readonly portrait: LayeredPortrait;
  readonly images: ReadonlyMap<string, ImageBitmap>;
  readonly ratio: number;
  readonly line: PortraitLine;
  readonly location: string;
  readonly initial: readonly PortraitMouthMark[] | undefined;
  readonly onApply: (marks: readonly PortraitMouthMark[] | undefined) => void;
  readonly onClose: () => void;
}) {
  const [edit, setEdit] = useState<TimelineEdit>(() => ({ mode: initial === undefined ? 'manual' : initial.length ? 'manual' : 'closed', marks: initial ?? [] }));
  const [past, setPast] = useState<readonly TimelineEdit[]>([]), [future, setFuture] = useState<readonly TimelineEdit[]>([]);
  const [picked, setPicked] = useState(0);
  const [range, setRange] = useState(4000);
  const [referenceOffset, setReferenceOffset] = useState<number>();
  const [comparison, setComparison] = useState<'original' | 'candidate'>('candidate');
  const [pane, setPane] = useState<'edit' | 'preview'>('edit');
  const [notice, setNotice] = useState('');
  const drag = useRef<Gesture | null>(null);
  const track = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [transient, setTransient] = useState<{ index: number; mark: PortraitMouthMark }>();
  const markers = transient ? edit.marks.map((mark, i) => i === transient.index ? transient.mark : mark) : edit.marks;
  const result = edit.mode === 'automatic' ? undefined : edit.mode === 'closed' ? [] : edit.marks;
  const visibleMarks = comparison === 'original' ? initial : edit.mode === 'manual' ? markers : result;
  const last = Math.max(0, ...(initial ?? []).map(mark => mark.at + mark.duration), ...edit.marks.map(mark => mark.at + mark.duration));
  const duration = Math.min(PORTRAIT_MOUTH_TIMELINE_END, Math.max(range, Math.ceil(last / 1000) * 1000));
  const voiceOffset = referenceOffset ?? voice.plan?.offset ?? 0;
  const preview = usePortraitFacePreview(true, portrait.performance, visibleMarks, line, voice, { duration, voiceOffset });
  const limit = preview.duration;
  const position = Math.min(limit, preview.time);
  const mark = edit.marks[picked];
  const valid = edit.mode !== 'manual' || edit.marks.length > 0;
  const changed = JSON.stringify(initial) !== JSON.stringify(result);
  const percent = (time: number) => `${time / limit * 100}%`;

  useEffect(() => {
    if (canvas.current) drawLayeredPortrait(canvas.current, portrait, images, false, { blink: preview.blink, mouth: preview.mouth });
  }, [portrait, images, preview.blink, preview.mouth]);

  function seek(time: number) {
    preview.setPlaying(false);
    preview.setMode('line');
    preview.setTime(time);
  }

  function togglePlayback() {
    if (preview.playing) { preview.setPlaying(false); return; }
    if (position >= limit) preview.setTime(0);
    preview.setMode('line');
    preview.setPlaying(true);
  }

  function revise(next: TimelineEdit) {
    if (JSON.stringify(next) !== JSON.stringify(edit)) {
      setPast([...past.slice(-39), edit]);
      setFuture([]);
      setEdit(next);
    }
    setComparison('candidate');
    setNotice('');
  }

  function place(index: number, at: number, end: number) {
    const marks = replaceMouthMark(edit.marks, index, at, end);
    if (!marks) {
      setNotice('区间不能重叠。开始须在 0 至 120000 毫秒，张嘴时长须在 40 至 5000 毫秒。');
      return false;
    }
    revise({ ...edit, marks });
    seek(at);
    return true;
  }

  function commitTime(edge: 'start' | 'end', time: number) {
    if (!mark) return false;
    const end = mark.at + mark.duration;
    if (time !== (edge === 'start' ? mark.at : end)) return place(picked, edge === 'start' ? time : mark.at, edge === 'end' ? time : end);
    setNotice('');
    return true;
  }

  function begin(event: PointerEvent<HTMLButtonElement>, index: number, edge: PortraitMouthEdge) {
    const width = track.current?.getBoundingClientRect().width ?? 0;
    if (event.button !== 0 || !width || drag.current) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, x: event.clientX, millisecondsPerPixel: limit / width, index, edge };
    setPicked(index);
    setComparison('candidate');
    seek(edit.marks[index]!.at);
  }

  function pointerMark(event: PointerEvent<HTMLButtonElement>, gesture: Gesture) {
    return dragMouthMark(edit.marks, gesture.index, gesture.edge, Math.round((event.clientX - gesture.x) * gesture.millisecondsPerPixel / 10) * 10, limit);
  }

  function rangeHandle(index: number, edge: PortraitMouthEdge, label: string, content: string) {
    return <button type="button" className={`mouth-timeline-handle mouth-timeline-handle--${edge}`} aria-label={label} data-mouth-edge={edge}
      aria-pressed={edge === 'move' ? picked === index : undefined}
      onPointerDown={event => begin(event, index, edge)}
      onPointerMove={event => {
        const gesture = drag.current;
        if (!gesture || event.pointerId !== gesture.pointer) return;
        const next = pointerMark(event, gesture);
        setTransient({ index, mark: next });
        seek(edge === 'end' ? next.at + next.duration - 1 : next.at);
      }} onPointerUp={event => {
        const gesture = drag.current;
        if (!gesture || event.pointerId !== gesture.pointer) return;
        const next = pointerMark(event, gesture);
        drag.current = null;
        setTransient(undefined);
        revise({ ...edit, marks: edit.marks.map((row, i) => i === index ? next : row) });
      }} onLostPointerCapture={() => { drag.current = null; setTransient(undefined); }}
      onClick={() => { setPicked(index); if (edge === 'move') seek(edit.marks[index]!.at); }}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        setPicked(index);
        const next = dragMouthMark(edit.marks, index, edge, (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 100 : 10), limit);
        place(index, next.at, next.at + next.duration);
      }}><span>{content}</span></button>;
  }

  function changeComparison(next: typeof comparison) {
    setComparison(next);
    seek(position);
  }

  return <WorkspaceDialog title="本句口型时间轴" location={location} className="mouth-timeline-dialog" onClose={onClose} closeLabel="取消">
    <nav className="mouth-timeline-mobile" aria-label="口型时间轴视图">
      <button type="button" aria-pressed={pane === 'edit'} onClick={() => setPane('edit')}>编辑区间</button>
      <button type="button" aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>立绘试看</button>
    </nav>
    <div className="mouth-timeline-body" data-pane={pane}>
      <section className="mouth-timeline-card mouth-timeline-edit" aria-label="本句口型区间">
        <div className="mouth-timeline-row"><h3>本句口型</h3><select aria-label="本句口型方式" value={edit.mode}
          onChange={event => revise({ ...edit, mode: event.currentTarget.value as MouthMode })}>
          <option value="manual">手动区间</option><option value="automatic">沿用自动</option><option value="closed">保持闭嘴</option>
        </select></div>
        <div className="mouth-timeline-row"><div className="mouth-timeline-buttons">
          <button type="button" onClick={togglePlayback}>{preview.playing ? '暂停试看' : '从播放头静音试看'}</button>
          <button type="button" onClick={() => seek(0)}>回到起点</button>
        </div><label className="mouth-timeline-range">时间范围<select aria-label="口型时间显示范围" value={range}
          onChange={event => { setRange(Number(event.currentTarget.value)); seek(0); }}>
          {timelines.map((value, i) => <option value={value} key={value}>{i === timelines.length - 1 ? '完整时间轴' : `${value / 1000} 秒`}</option>)}
        </select></label></div>
        <div className="mouth-timeline-scale" aria-hidden="true">{[0, .25, .5, .75, 1].map(ratio => <small key={ratio}>{seconds(limit * ratio)}</small>)}</div>
        <div className="mouth-timeline-track" ref={track}>
          <input type="range" min={0} max={limit} step={1} value={position} aria-label="口型播放头" aria-valuetext={seconds(position)}
            onChange={event => seek(event.currentTarget.valueAsNumber)}/>
          {edit.mode === 'manual' && markers.map((row, index) => <div key={index} className="mouth-timeline-clip" data-picked={picked === index || undefined}
            style={{ left: percent(row.at), width: percent(row.duration) }}>
            {picked === index && rangeHandle(index, 'start', `调整第 ${index + 1} 段开始`, '⋮')}
            {rangeHandle(index, 'move', `移动第 ${index + 1} 段张嘴区间`, String(index + 1))}
            {picked === index && rangeHandle(index, 'end', `调整第 ${index + 1} 段结束`, '⋮')}
          </div>)}
          <span className="mouth-timeline-playhead" style={{ left: percent(position) }} aria-hidden="true"/>
        </div>
        <small>从本句显示开始计时。拖动区间或两端，方向键每次调整 10 毫秒。</small>
        {voice.plan && portrait.performance?.mouth && <PortraitVoiceReferencePanel voice={voice} offset={voiceOffset}
          sensitivity={portrait.performance.mouth.sensitivity} duration={limit} position={position} replacing={edit.marks.length > 0}
          onOffset={offset => { setReferenceOffset(offset); seek(position); }} onSeek={seek} onGenerate={(marks, truncated) => {
            revise({ mode: 'manual', marks }); setPicked(0); seek(marks[0]!.at);
            if (truncated) setNotice('部分波形超出手动区间的段数或时长，已保留可用部分。');
          }}/>}
        <div className="mouth-timeline-buttons">
          <button type="button" disabled={edit.mode !== 'manual' || edit.marks.length >= PORTRAIT_MARK_LIMIT} onClick={() => {
            const inserted = insertMouthMark(edit.marks, position, limit);
            if (!inserted) { setNotice('播放头旁没有足够空间。请把播放头移到至少 40 毫秒的空白处。'); return; }
            setPicked(inserted.index); revise({ ...edit, marks: inserted.marks }); seek(position);
          }}>＋ 在播放头添加</button>
          <button type="button" aria-label="撤销口型调整" disabled={!past.length} onClick={() => {
            const previous = past.at(-1)!;
            setPast(past.slice(0, -1)); setFuture([edit, ...future]); setEdit(previous);
            setPicked(Math.min(picked, Math.max(0, previous.marks.length - 1))); setNotice(''); setComparison('candidate');
          }}>撤销</button>
          <button type="button" aria-label="重做口型调整" disabled={!future.length} onClick={() => {
            const next = future[0]!;
            setPast([...past, edit]); setFuture(future.slice(1)); setEdit(next);
            setPicked(Math.min(picked, Math.max(0, next.marks.length - 1))); setNotice(''); setComparison('candidate');
          }}>重做</button>
        </div>
        {edit.mode === 'manual' && (mark ? <>
          <div className="mouth-timeline-row"><label className="mouth-timeline-range">张嘴区间<select aria-label="选择张嘴区间" value={picked}
            onChange={event => { const index = Number(event.currentTarget.value); setPicked(index); seek(edit.marks[index]!.at); }}>
            {edit.marks.map((row, index) => <option key={index} value={index}>第 {index + 1} 段 · {seconds(row.at)} – {seconds(row.at + row.duration)}</option>)}
          </select></label><button type="button" onClick={() => {
            const marks = edit.marks.filter((_, i) => i !== picked);
            setPicked(Math.max(0, Math.min(picked, marks.length - 1)));
            revise({ ...edit, marks });
          }}>移除本段</button></div>
          <div className="mouth-timeline-fields" key={picked}>
            <TimeField label="开始（毫秒）" value={mark.at} onChange={time => commitTime('start', time)}/>
            <TimeField label="结束（毫秒）" value={mark.at + mark.duration} onChange={time => commitTime('end', time)}/>
          </div>
        </> : <p>先定位播放头，再添加第一个张嘴区间。</p>)}
        {notice && <p role="alert">{notice}</p>}
      </section>
      <section className="mouth-timeline-card mouth-timeline-preview" aria-label="本句立绘试看">
        <div className="mouth-timeline-row"><h3>立绘试看</h3><div className="mouth-timeline-buttons" aria-label="对比口型">
          <button type="button" aria-pressed={comparison === 'original'} onClick={() => changeComparison('original')}>原设置</button>
          <button type="button" aria-pressed={comparison === 'candidate'} onClick={() => changeComparison('candidate')}>候选</button>
        </div></div>
        <p className="mouth-timeline-line">{line.text}</p>
        <div className="mouth-timeline-stage"><canvas ref={canvas} style={{ '--mouth-portrait-ratio': ratio } as CSSProperties}
          role="img" aria-label="口型立绘试看" data-portrait-mouth={preview.mouth}/></div>
        <output aria-live="off">{comparison === 'candidate' ? '候选' : '原设置'} · {preview.rhythm} · {preview.mouth ? '张嘴' : '闭嘴'} · {seconds(position)}</output>
        <div className="mouth-timeline-preview-transport">
          <button type="button" onClick={togglePlayback}>{preview.playing ? '暂停试看' : '静音试看'}</button>
          <input type="range" min={0} max={limit} step={1} value={position} aria-label="立绘试看播放头" aria-valuetext={seconds(position)}
            onChange={event => seek(event.currentTarget.valueAsNumber)}/>
        </div>
      </section>
    </div>
    <footer className="mouth-timeline-footer"><small>只为当前对白与表情写入口型。</small>
      <button type="button" className="studio-primary" disabled={!valid || !changed || !!transient} onClick={() => onApply(result)}>采用本句口型</button></footer>
  </WorkspaceDialog>;
}
