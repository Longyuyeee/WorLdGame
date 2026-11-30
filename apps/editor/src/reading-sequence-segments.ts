import { webReadingSegmentSignature } from "@world-studio/project-domain";
import { isWebReadingSequenceSegments, type WebReadingSequenceSegment, type WebReadingPartField, type WebReadingRevealPartStyle } from "@world-studio/project-domain";

export interface ReadingSegmentPatch { readonly before: readonly WebReadingSequenceSegment[]; readonly after: readonly WebReadingSequenceSegment[]; }
export interface ReadingSegmentPatches { readonly entrance?: ReadingSegmentPatch; readonly exit?: ReadingSegmentPatch; }
/** Use the starting step as identity; unrelated target ranges remain independent. */
export function patchReadingSequenceSegments(current: readonly WebReadingSequenceSegment[], patch: ReadingSegmentPatch): readonly WebReadingSequenceSegment[] {
  if (![current, patch.before, patch.after].every(isWebReadingSequenceSegments)) throw Error("速度段需按起点排序、互不重叠，最多8段；步数1～240，速度50～200%整数。");
  const values = new Map(current.map(row => [row.from, { ...row }]));
  for (const row of patch.before) if (!patch.after.some(next => next.from === row.from)) values.delete(row.from);
  for (const row of patch.after) if (!patch.before.some(old => webReadingSegmentSignature([old]) === webReadingSegmentSignature([row]))) values.set(row.from, { ...row });
  const result = [...values.values()].sort((a, b) => a.from - b.from);
  if (!isWebReadingSequenceSegments(result)) throw Error("所选组的速度段合并后重叠或超过8段；请调整范围，本次候选保持。");
  return result;
}
export function relocateReadingSequenceSegment(current: readonly WebReadingSequenceSegment[], from: number, destination: number, copy: boolean): readonly WebReadingSequenceSegment[] {
  const source = current.find(row => row.from === from);
  if (!source || !isWebReadingSequenceSegments(current) || !Number.isInteger(destination)) throw Error("请选择已有速度段与有效的目标起步。");
  const next = [...current.filter(row => copy || row.from !== from), { ...source, from: destination, to: destination + source.to - source.from }].sort((a, b) => a.from - b.from);
  if (!isWebReadingSequenceSegments(next)) throw Error("目标范围与已有速度段重叠、超出第240步或超过8段；请换一个位置。");
  return next;
}
/** Selected ranges travel as an independent list or a starting-step patch. Whole sequence fields keep their existing semantics. */
export function prepareReadingSegmentReuse(source: WebReadingRevealPartStyle, fields: readonly WebReadingPartField[], selection: { entrance: readonly number[]; exit: readonly number[] }, mode: "merge" | "replace") {
  const value = structuredClone(source), patches: { entrance?: ReadingSegmentPatch; exit?: ReadingSegmentPatch } = {}, active = [...fields];
  for (const phase of ["entrance", "exit"] as const) {
    const key = phase === "entrance" ? "sequenceSegments" : "exitSequenceSegments", full = phase === "entrance" ? fields.includes("sequence") : fields.includes("exit") || fields.includes("exitSequence"), input = phase === "entrance" ? source.sequence : source.exit?.sequence;
    if (full || !fields.includes(key) || !input?.segments?.length) continue;
    const ranges = input.segments.filter(row => selection[phase].includes(row.from));
    if (!ranges.length || mode === "merge") active.splice(active.indexOf(key), 1);
    if (!ranges.length) continue;
    if (mode === "merge") patches[phase] = { before: [], after: structuredClone(ranges) };
    else if (phase === "entrance") Object.assign(value, { sequence: { ...input, segments: structuredClone(ranges) } }); else Object.assign(value, { exit: { ...value.exit!, sequence: { ...input, segments: structuredClone(ranges) } } });
  }
  return { value, fields: active, patches, active: active.length > 0 || Object.keys(patches).length > 0 };
}
