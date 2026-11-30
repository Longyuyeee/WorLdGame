import { isWebReadingSequenceSegments, type WebReadingSequenceSegment as Segment } from "@world-studio/project-domain";

export type ReadingSegmentBatchAction =
  | { kind: "speed"; mode: "set" | "scale"; value: number }
  | { kind: "shift"; offset: number; copy: boolean }
  | { kind: "map"; from: number; to: number; copy: boolean }
  | { kind: "space"; from: number; gap: number; copy: boolean };

/** Transform a snapshot once; validate the complete result before any authoring write. */
export function transformReadingSegments(current: readonly Segment[], selection: readonly number[], action: ReadingSegmentBatchAction) {
  if (!isWebReadingSequenceSegments(current) || !selection.length || new Set(selection).size !== selection.length || selection.some(key => !current.some(row => row.from === key))) throw Error("请重新选择仍存在的速度段。");
  const chosen = current.filter(row => selection.includes(row.from)), first = chosen[0]!.from, last = chosen.at(-1)!.to;
  const integer = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
  if (action.kind === "speed" && !integer(action.value, 50, 200)) throw Error("速度或速度比例须为50～200%的整数。");
  if (action.kind === "shift" && !integer(action.offset, -239, 239)) throw Error("移动步数须为-239～239的整数。");
  if (action.kind === "map" && (!integer(action.from, 1, 239) || !integer(action.to, 2, 240) || action.to <= action.from)) throw Error("目标范围须为第1～240步的有效整数范围。");
  if (action.kind === "space" && (!integer(action.from, 1, 239) || !integer(action.gap, 0, 239))) throw Error("排列起步须为1～239，段间空隙须为0～239的整数。");
  let cursor = action.kind === "space" ? action.from : 0;
  const after = chosen.map(row => {
    if (action.kind === "speed") return { ...row, speed: action.mode === "set" ? action.value : Math.round(row.speed * action.value / 100) };
    if (action.kind === "shift") return { ...row, from: row.from + action.offset, to: row.to + action.offset };
    if (action.kind === "map") {
      const map = (step: number) => action.from + Math.round((step - first) * (action.to - action.from) / (last - first));
      return { ...row, from: map(row.from), to: map(row.to) };
    }
    const next = { ...row, from: cursor, to: cursor + row.to - row.from }; cursor = next.to + action.gap; return next;
  });
  if (after.some(row => row.speed < 50 || row.speed > 200)) throw Error("调整后有速度超出50～200%；请降低比例。不会截断各段的速度差异。");
  if (after.some(row => row.from < 1 || row.to > 240)) throw Error("调整后有范围超出第1～240步；请缩小移动量或目标范围。");
  if (after.some(row => row.to <= row.from)) throw Error("目标范围过短，有速度段会缩成零步；请扩大范围。");
  const copy = action.kind !== "speed" && action.copy;
  const rows = [...current.filter(row => copy || !selection.includes(row.from)), ...after].sort((a, b) => a.from - b.from);
  if (rows.length > 8) throw Error("复制后超过8段；请减少选择或先移除不需要的段。");
  if (!isWebReadingSequenceSegments(rows)) throw Error("调整后的范围与其他速度段重叠；请更换位置或扩大范围。");
  return { rows, before: chosen, after, selection: after.map(row => row.from), changed: JSON.stringify(rows) !== JSON.stringify(current) };
}
