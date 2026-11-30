import type { CanonicalProject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { inspectDirectiveArguments } from "@world-studio/story-language";
import { directionStageContext } from "./direction-stage-context";
import { BUILTIN_MOTION_PRESETS, selectedObjectMotion, effectiveCharacterMotion, validateMotionPreset, type MotionPreset } from "./motion-presets";

export interface MotionObject {
  readonly id: string;
  readonly label: string;
  readonly target: MotionPreset["target"];
  readonly slot: string;
}
export type MotionCategory = "all" | "enter" | "continuous" | "emphasis" | "exit" | "stop";
export const MOTION_CATEGORIES: readonly { id: MotionCategory; label: string }[] = [
  { id: "all", label: "全部" }, { id: "enter", label: "入场" }, { id: "continuous", label: "持续" },
  { id: "emphasis", label: "强调" }, { id: "exit", label: "退场" }, { id: "stop", label: "停止" }
];
export const MOTION_DETAILS: Record<MotionPreset["motion"]["kind"], { category: MotionCategory; description: string }> = {
  "none": { category: "stop", description: "停止这个对象的动效，保留当前内容。" },
  "fade-in": { category: "enter", description: "人物从透明逐渐显现，适合柔和的登场。" },
  "rise-in": { category: "enter", description: "人物轻轻上浮并显现，幅度随强度变化。" },
  "fade-out": { category: "exit", description: "人物逐渐淡出，结束后离开舞台。" },
  "pulse": { category: "emphasis", description: "轻微放大再回到原样，突出人物的反应。" },
  "breathe": { category: "continuous", description: "缓慢起伏，在对话时营造呼吸感。" },
  "sway": {category:"continuous",description:"身体轻轻左右摇摆，可持续到后续人物演出或只作用于这句。"},
  "float": {category:"continuous",description:"人物缓慢上下浮动，适合轻盈或漂浮的表现。"},
  "shake": {category:"emphasis",description:"短暂左右轻颤，表现紧张、惊讶或犹豫。"},
  "nod": {category:"emphasis",description:"轻微低头再回到站姿，表现肯定或回应。"},
  "text-ink": { category: "emphasis", description: "文字从淡墨渐渐清晰，强调这句内容。" },
  "text-rise": { category: "emphasis", description: "文字轻轻提起后落定，带出一句心声。" }
};

export function motionObjects(project: CanonicalProject, statements: readonly StoryStatement[], selectedId: string): readonly MotionObject[] {
  const index = statements.findIndex(item => item.id === selectedId), selected = statements[index];
  const actor = (slot: string, assetId: string): MotionObject => ({ id: `character:${slot}`, target: "character", slot,
    label: String(project.assets.assets.find(asset => (asset.assetId ?? asset.id) === assetId)?.displayName ?? assetId ?? "人物") });
  if (selected?.kind === "direction") {
    const p = inspectDirectiveArguments(selected.summary).parameters;
    if (selected.command === "show") {
      const slot = p.slot ?? "primary", active = directionStageContext(statements, index + 1).characters.find(item => item.slot === slot);
      return [actor(slot, p.asset ?? active?.assetId ?? "人物")];
    }
    return selected.command === "textbox" && p.action === "motion" ? [{ id: "text", target: "text", slot: "", label: "这一步的文字" }] : [];
  }
  if (selected?.kind !== "dialogue" && selected?.kind !== "narration") return [];
  const actors = new Map(directionStageContext(statements, index).characters.map(item => {
    const object = actor(item.slot ?? "primary", item.assetId); return [object.id, object];
  }));
  // An authored fade-out must remain selectable at its line for further adjustment.
  for (let cursor = index - 1; cursor >= 0; cursor--) {
    const cue = statements[cursor]!;
    if (cue.kind !== "direction" || !cue.id.startsWith("motion_cue_")) break;
    const p = inspectDirectiveArguments(cue.summary).parameters;
    if (cue.command === "show" && p.asset) {
      const object = actor(p.slot ?? "primary", p.asset); if (!actors.has(object.id)) actors.set(object.id, object);
    }
  }
  return [{ id: "text", target: "text", slot: "", label: "当前这句文字" }, ...actors.values()];
}

export function motionObjectPreset(statements: readonly StoryStatement[], selectedId: string, object: MotionObject): MotionPreset {
  const motion = selectedObjectMotion(statements, selectedId, object.target, object.slot) ?? (object.target === "character"?effectiveCharacterMotion(statements,selectedId,object.slot):undefined);
  const base = BUILTIN_MOTION_PRESETS.find(item => item.target === object.target && (!motion || item.motion.kind === motion.kind && !!item.motion.loop === !!motion.loop)) ?? BUILTIN_MOTION_PRESETS.find(item=>item.target === object.target && item.motion.kind === motion?.kind) ?? BUILTIN_MOTION_PRESETS.find(item=>item.target === object.target)!;
  return motion ? { ...base, ...(motion.handoff === "phases"?{name:"按阶段局部修改"}:motion.handoff === "keep"?{name:"保留人物表现"}:motion.handoff === "reaction"?{name:"仅更新人物反应"}:motion.composition ? { name: "人物组合演出" } : {}), motion: { ...motion } } : { ...base, motion: { ...base.motion } };
}

export function motionPresetMatches(preset: MotionPreset, target: MotionPreset["target"], category: MotionCategory, query: string) {
  const m=preset.motion,c=m.composition,hasPath=!!(m.shape?.path || c?.entrance?.shape?.path || c?.reaction?.shape?.path || c?.reactionTail?.some(step=>step.clip.shape?.path) || c?.exit?.path);
  const details = MOTION_DETAILS[preset.motion.composition?.reactionTail?.length && preset.motion.kind === "none" ? preset.motion.composition.reaction!.kind : preset.motion.handoff === "reaction" ? preset.motion.composition?.reaction?.kind ?? preset.motion.kind : preset.motion.kind];
  return preset.target === target && (category === "all" || (preset.motion.handoff === "keep"?"continuous":details.category) === category || category === "exit" && !!preset.motion.composition?.exit) &&
    `${preset.name} ${details.description} ${hasPath?"路径 曲线 轨迹 控制点":""} ${preset.motion.composition?.reactionTail?.length ? "连续 反应 顺序 间隔 编排" : ""} ${preset.motion.composition ? "组合 入场 持续 反应 时序" : ""} ${preset.motion.shape || preset.motion.composition?.entrance?.shape || preset.motion.composition?.reaction?.shape?"自定 方向 幅度 位移 旋转 缩放":""} ${preset.motion.composition?.exit?"退场 离开 方向 定时":""} ${preset.motion.handoff?"接续 换表情 保留 反应 局部 阶段 取消 替换":""} ${preset.motion.portraitFade?"表情 淡变":""}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}

export function copyMotionPresetName(name: string, library: readonly MotionPreset[]) {
  const names = new Set(library.map(item => item.name));
  for (let index = 1; ; index++) {
    const suffix = ` · 副本${index === 1 ? "" : index}`, candidate = name.slice(0, 60 - suffix.length) + suffix;
    if (!names.has(candidate)) return candidate;
  }
}

const recentKey = (projectId: string) => `world-studio:motion-recents:${projectId}`;
export function readRecentMotionPresets(projectId: string): readonly MotionPreset[] {
  try {
    const raw = localStorage.getItem(recentKey(projectId));
    if (!raw || raw.length > 16000) return [];
    const values: unknown = JSON.parse(raw);
    return Array.isArray(values) ? values.filter(validateMotionPreset).slice(0, 8) : [];
  } catch { return []; }
}
export function rememberMotionPreset(projectId: string, preset: MotionPreset): readonly MotionPreset[] {
  const values = [preset, ...readRecentMotionPresets(projectId).filter(item => item.name !== preset.name || item.target !== preset.target)].slice(0, 8);
  try { localStorage.setItem(recentKey(projectId), JSON.stringify(values)); } catch { /* Recents are optional. */ }
  return values;
}
