import type { CanonicalProject } from '@world-studio/project-domain';
import { useRef, useState, type PointerEvent } from 'react';
import { performanceLabel } from './PerformanceCueFields';
import type { PerformanceCue } from './performance-arrangement';

export interface SelectedSceneCue {
  readonly clip: PerformanceCue;
  readonly line: number;
}

type SelectionBox = { left: number; top: number; width: number; height: number };

export function useSceneMarquee(enabled: boolean, onSelect: (ids: readonly string[], append: boolean, toggle: boolean) => void) {
  const gesture = useRef<{ x: number; y: number; pointer: number; clip?: string; append: boolean } | null>(null);
  const [box, setBox] = useState<SelectionBox>();
  const rectangle = (event: PointerEvent<HTMLDivElement>, start: NonNullable<typeof gesture.current>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    return { left: Math.min(start.x, x), top: Math.min(start.y, y), width: Math.abs(start.x - x), height: Math.abs(start.y - y) };
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled || event.button !== 0 || !event.isPrimary || !(event.target instanceof Element)) return;
    const slot = event.target.closest('.scene-timeline-slot');
    if (!slot) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const clip = event.target.closest<HTMLElement>('[data-timeline-cue]')?.dataset.timelineCue;
    gesture.current = { x: event.clientX - bounds.left, y: event.clientY - bounds.top, pointer: event.pointerId,
      ...(clip ? { clip } : {}), append: event.shiftKey || event.ctrlKey || event.metaKey };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = gesture.current;
    if (start?.pointer === event.pointerId) setBox(rectangle(event, start));
  };
  const onLostPointerCapture = () => { gesture.current = null; setBox(undefined); };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = gesture.current;
    if (start?.pointer !== event.pointerId) return;
    onLostPointerCapture();
    const area = rectangle(event, start);
    if (Math.max(area.width, area.height) < 5) {
      if (start.clip) onSelect([start.clip], true, true);
      else if (!start.append) onSelect([], false, false);
      return;
    }
    const matrix = event.currentTarget, bounds = matrix.getBoundingClientRect();
    const visible = matrix.parentElement!.getBoundingClientRect();
    const left = Math.max(visible.left + 96, bounds.left + area.left), right = Math.min(visible.right, bounds.left + area.left + area.width);
    const top = Math.max(visible.top, bounds.top + area.top), bottom = Math.min(visible.bottom, bounds.top + area.top + area.height);
    const ids = [...matrix.querySelectorAll<HTMLElement>('[data-timeline-cue]')].flatMap(clip => {
      const hit = clip.getBoundingClientRect();
      return right >= left && bottom >= top && hit.right >= left && hit.left <= right && hit.bottom >= top && hit.top <= bottom
        ? [clip.dataset.timelineCue!] : [];
    });
    onSelect(ids, start.append, false);
  };
  return { box, handlers: { onPointerDown, onPointerMove, onPointerUp, onLostPointerCapture } };
}

export function SceneTimelineAlignment({ selection, project, onAdjust }: {
  readonly selection: readonly SelectedSceneCue[];
  readonly project: CanonicalProject;
  readonly onAdjust: (trigger: HTMLButtonElement) => void;
}) {
  return <div className="scene-alignment">
    <h3>已选 {selection.length} 个动作</h3>
    {selection.length >= 2 ? <button type="button" className="scene-batch-trigger scene-batch-inspector-entry" aria-haspopup="dialog"
      onClick={event => onAdjust(event.currentTarget)}>批量调整起点</button>
      : <small>再选一个动作，即可批量对齐或平移。</small>}
    {selection.length > 0 && <ol aria-label="已选动作">
      {selection.map(({ clip, line }) => <li key={clip.id}><span>第 {line} 句 · {performanceLabel(clip, project)}</span><small>{clip.at} ms</small></li>)}
    </ol>}
  </div>;
}
