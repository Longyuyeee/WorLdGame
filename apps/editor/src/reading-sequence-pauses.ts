import { isWebReadingSequencePauses, type WebReadingSequencePause, type WebReadingPartField, type WebReadingRevealPartStyle } from "@world-studio/project-domain";

export interface ReadingPausePatch { readonly before: readonly WebReadingSequencePause[]; readonly after: readonly WebReadingSequencePause[]; }
export interface ReadingPausePatches { readonly entrance?: ReadingPausePatch; readonly exit?: ReadingPausePatch; }
/** Only positions changed in the reference group travel; other target positions stay independent. */
export function patchReadingSequencePauses(current: readonly WebReadingSequencePause[], patch: ReadingPausePatch): readonly WebReadingSequencePause[] {
  if (![current, patch.before, patch.after].every(isWebReadingSequencePauses)) throw Error("停顿需按位置排序且不重复，每组最多12处，第1～239步后、等待0～8000 ms整数。");
  const values = new Map(current.map(row => [row.after, { ...row }]));
  for (const row of patch.before) if (!patch.after.some(next => next.after === row.after)) values.delete(row.after);
  for (const row of patch.after) if (!patch.before.some(old => old.after === row.after && old.duration === row.duration)) values.set(row.after, { ...row });
  const result = [...values.values()].sort((a, b) => a.after - b.after);
  if (!isWebReadingSequencePauses(result)) throw Error("合并后超过12处停顿；请减少来源停顿或改用替换模式，本次候选保持。");
  return result;
}
export function prepareReadingPauseReuse(source: WebReadingRevealPartStyle, fields: readonly WebReadingPartField[], selection: { readonly entrance: readonly number[]; readonly exit: readonly number[] }, mode: "merge" | "replace") {
  const value = structuredClone(source), patches: { entrance?: ReadingPausePatch; exit?: ReadingPausePatch } = {}, active = [...fields];
  for (const phase of ["entrance", "exit"] as const) {
    const key = phase === "entrance" ? "sequencePauses" : "exitSequencePauses", full = phase === "entrance" ? fields.includes("sequence") : fields.includes("exit") || fields.includes("exitSequence"), input = phase === "entrance" ? source.sequence : source.exit?.sequence;
    if (full || !fields.includes(key) || !input?.pauses?.length) continue;
    const points = input.pauses.filter(row => selection[phase].includes(row.after));
    if (!points.length || mode === "merge") active.splice(active.indexOf(key), 1);
    if (!points.length) continue;
    if (mode === "merge") patches[phase] = { before: [], after: structuredClone(points) };
    else if (phase === "entrance") Object.assign(value, { sequence: { ...input, pauses: structuredClone(points) } }); else Object.assign(value, { exit: { ...value.exit!, sequence: { ...input, pauses: structuredClone(points) } } });
  }
  return { value, fields: active, patches, active: active.length > 0 || Object.keys(patches).length > 0 };
}
