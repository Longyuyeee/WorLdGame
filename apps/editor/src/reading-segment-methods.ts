import { DEFAULT_WEB_READING_PART_EXIT, DEFAULT_WEB_READING_SEQUENCE, isWebReadingSegmentMethods, type WebReadingSegmentMethod, type WebReadingPartField, type WebReadingRevealPartStyle } from "@world-studio/project-domain";
import { prepareReadingSegmentReuse } from "./reading-sequence-segments";

export function captureReadingSegmentMethod(source: WebReadingRevealPartStyle, fields: readonly WebReadingPartField[], selection: { entrance: readonly number[]; exit: readonly number[] }, mode: "merge" | "replace", id: string, name: string): WebReadingSegmentMethod {
  const phases = (["entrance", "exit"] as const).flatMap(phase => {
    const partial = phase === "entrance" ? fields.includes("sequenceSegments") && !fields.includes("sequence") : fields.includes("exitSequenceSegments") && !fields.includes("exitSequence") && !fields.includes("exit");
    const ranges = (phase === "entrance" ? source.sequence?.segments : source.exit?.sequence?.segments)?.filter(row => selection[phase].includes(row.from));
    return partial && ranges?.length ? [[phase, structuredClone(ranges)]] : [];
  });
  const method = { id, name: name.trim(), version: 1 as const, mode, ...Object.fromEntries(phases) };
  if (!isWebReadingSegmentMethods([method])) throw Error("先细选入场／退出局部速度段，再勾选至少一段；方法名称需1～48字。");
  return method;
}
export function prepareReadingSegmentMethod(method: WebReadingSegmentMethod, stages: readonly ("entrance" | "exit")[]) {
  if (!isWebReadingSegmentMethods([method]) || !stages.length || stages.some(phase => !["entrance", "exit"].includes(phase))) throw Error("请选择有效的速度段方法及应用阶段。");
  const source: WebReadingRevealPartStyle = {}, fields: WebReadingPartField[] = [], selection = { entrance: [] as number[], exit: [] as number[] };
  for (const phase of ["entrance", "exit"] as const) {
    const ranges = method[phase]; if (!stages.includes(phase) || !ranges?.length) continue;
    const sequence = { ...DEFAULT_WEB_READING_SEQUENCE, segments: structuredClone(ranges) };
    if (phase === "entrance") Object.assign(source, { sequence }); else Object.assign(source, { exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence } });
    fields.push(phase === "entrance" ? "sequenceSegments" : "exitSequenceSegments"); selection[phase] = ranges.map(row => row.from);
  }
  return prepareReadingSegmentReuse(source, fields, selection, method.mode);
}
