import { DEFAULT_WEB_READING_PART_EXIT, DEFAULT_WEB_READING_SEQUENCE, isWebReadingPauseMethods, type WebReadingPauseMethod, type WebReadingPartField, type WebReadingRevealPartStyle } from "@world-studio/project-domain";
import { prepareReadingPauseReuse } from "./reading-sequence-pauses";

export function captureReadingPauseMethod(source: WebReadingRevealPartStyle, fields: readonly WebReadingPartField[], selection: { entrance: readonly number[]; exit: readonly number[] }, mode: "merge" | "replace", id: string, name: string): WebReadingPauseMethod {
  const phases = (["entrance", "exit"] as const).flatMap(phase => {
    const partial = phase === "entrance" ? fields.includes("sequencePauses") && !fields.includes("sequence") : fields.includes("exitSequencePauses") && !fields.includes("exitSequence") && !fields.includes("exit");
    const points = (phase === "entrance" ? source.sequence?.pauses : source.exit?.sequence?.pauses)?.filter(row => selection[phase].includes(row.after));
    return partial && points?.length ? [[phase, structuredClone(points)]] : [];
  });
  const method = { id, name: name.trim(), version: 1 as const, mode, ...Object.fromEntries(phases) };
  if (!isWebReadingPauseMethods([method])) throw Error("先细选入场／退出局部停顿，再勾选至少一个位置；方法名称需1～48字。");
  return method;
}
export function prepareReadingPauseMethod(method: WebReadingPauseMethod, stages: readonly ("entrance" | "exit")[]) {
  if (!isWebReadingPauseMethods([method]) || !stages.length || stages.some(phase => !["entrance", "exit"].includes(phase))) throw Error("请选择有效的停顿方法及应用阶段。");
  const source: WebReadingRevealPartStyle = {}, fields: WebReadingPartField[] = [], selection = { entrance: [] as number[], exit: [] as number[] };
  for (const phase of ["entrance", "exit"] as const) {
    const points = method[phase]; if (!stages.includes(phase) || !points?.length) continue;
    const sequence = { ...DEFAULT_WEB_READING_SEQUENCE, pauses: structuredClone(points) };
    if (phase === "entrance") Object.assign(source, { sequence }); else Object.assign(source, { exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence } });
    fields.push(phase === "entrance" ? "sequencePauses" : "exitSequencePauses"); selection[phase] = points.map(row => row.after);
  }
  return prepareReadingPauseReuse(source, fields, selection, method.mode);
}
