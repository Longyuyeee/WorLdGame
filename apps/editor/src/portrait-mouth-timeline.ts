import { isPortraitMouthMarks, PORTRAIT_MARK_LIMIT, type PortraitMouthMark } from '@world-studio/project-domain';

export type PortraitMouthEdge = 'move' | 'start' | 'end';
export const PORTRAIT_MOUTH_TIMELINE_END = 125000;
const lastStart = 120000;
const minLength = 40;
const maxLength = 5000;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function dragMouthMark(marks: readonly PortraitMouthMark[], index: number, edge: PortraitMouthEdge, delta: number, viewEnd: number): PortraitMouthMark {
  const mark = marks[index]!;
  const end = mark.at + mark.duration;
  const earlier = marks[index - 1];
  const low = earlier ? earlier.at + earlier.duration : 0;
  const high = Math.min(marks[index + 1]?.at ?? PORTRAIT_MOUTH_TIMELINE_END, viewEnd);
  if (edge === 'move') return { at: clamp(mark.at + delta, low, Math.min(lastStart, high - mark.duration)), duration: mark.duration };
  if (edge === 'start') {
    const at = clamp(mark.at + delta, Math.max(low, end - maxLength), Math.min(lastStart, end - minLength));
    return { at, duration: end - at };
  }
  return { at: mark.at, duration: clamp(mark.duration + delta, minLength, Math.min(maxLength, high - mark.at)) };
}

export function insertMouthMark(marks: readonly PortraitMouthMark[], at: number, viewEnd: number) {
  if (marks.length >= PORTRAIT_MARK_LIMIT || at < 0 || at > lastStart) return null;
  const next = marks.findIndex(mark => mark.at >= at);
  const index = next < 0 ? marks.length : next;
  const earlier = marks[index - 1];
  if (earlier && earlier.at + earlier.duration > at) return null;
  const end = Math.min(viewEnd, marks[index]?.at ?? PORTRAIT_MOUTH_TIMELINE_END);
  const duration = Math.min(180, end - at);
  if (duration < minLength) return null;
  return { index, marks: [...marks.slice(0, index), { at, duration }, ...marks.slice(index)] };
}

export function replaceMouthMark(marks: readonly PortraitMouthMark[], index: number, at: number, end: number) {
  const next = marks.map((mark, i) => i === index ? { at, duration: end - at } : mark);
  return isPortraitMouthMarks(next) ? next : null;
}
