import {
  ALL_WEB_READING_TIMING_FIELDS, DEFAULT_WEB_READING_MOTION_TIMING, WEB_READING_ENSEMBLE_TARGETS,
  WEB_READING_MOTION_CONTEXT, WEB_READING_MOTION_REPLAY, WEB_READING_MOTION_UNTIL, WEB_READING_MOTION_WHEN,
  isWebReadingEnsemblePresets, isWebReadingMotionTiming, resolveWebReadingEnsembleMotion, webReadingMotionUntilAllowed, webReadingTimingFields,
  type WebLayoutMotionCue, type WebPlayerSkin, type WebReadingEnsemblePhase, type WebReadingEnsemblePreset,
  type WebReadingEnsembleTarget, type WebReadingEnsembleTrack, type WebReadingMotionTiming, type WebReadingTimingField,
} from "@world-studio/project-domain";
import { moveEnsembleCue } from "./choice-ensemble";
import { applyReadingEnsemblePreset } from "./reading-ensemble";

export const READING_FEEDBACK_PHASES = ["entrance", "emphasis", "exit"] as const satisfies readonly WebReadingEnsemblePhase[];
export const READING_FEEDBACK_PHASE_LABELS = { entrance: "入场", emphasis: "反馈", exit: "退出" } as const;
export const CLEAR_FEEDBACK_STAGE = "clear";
export const CURRENT_FEEDBACK_STAGE = "current";
export const DEFAULT_FEEDBACK_RULE = "default";
export const CUSTOM_FEEDBACK_RULE = "value:";
export const READING_FEEDBACK_RULE_VALUES = {
  when: WEB_READING_MOTION_WHEN, context: WEB_READING_MOTION_CONTEXT, until: WEB_READING_MOTION_UNTIL, replay: WEB_READING_MOTION_REPLAY,
  stop: { unmatch: "停止并释放效果", keep: "继续播放，直到离开" },
  retrigger: { restart: "从头重播", ignore: "忽略本次，保持当前播放" },
} as const satisfies Record<WebReadingTimingField, Readonly<Record<string, string>>>;
export const READING_FEEDBACK_FILE_LIMIT = 256 * 1024;
const feedbackFormat = "world-reading-feedback";
const previewId = "readingensemble_feedback_candidate";

export interface ReadingFeedbackObjectPicks {
  readonly stages?: Readonly<Partial<Record<WebReadingEnsemblePhase, { readonly source: string; readonly start?: string }>>>;
  readonly rules?: Readonly<Partial<Record<WebReadingTimingField, string>>>;
}
export type ReadingFeedbackPicks = Readonly<Partial<Record<WebReadingEnsembleTarget, ReadingFeedbackObjectPicks>>>;
export interface ReadingFeedbackAssembly {
  readonly preset?: WebReadingEnsemblePreset;
  readonly skin?: WebPlayerSkin;
  readonly issues: Readonly<Partial<Record<WebReadingEnsembleTarget, string>>>;
}

export function feedbackTrack(preset: WebReadingEnsemblePreset | undefined, target: WebReadingEnsembleTarget) {
  return preset?.tracks.find(track => track.target === target);
}

export function readingFeedbackPicksFromPreset(preset: WebReadingEnsemblePreset): ReadingFeedbackPicks {
  return Object.fromEntries(preset.tracks.map(track => [track.target, {
    stages: Object.fromEntries(READING_FEEDBACK_PHASES.filter(phase => Object.hasOwn(track.phases, phase))
      .map(phase => [phase, { source: preset.id }])),
    rules: Object.fromEntries(webReadingTimingFields(track).map(field => [field, preset.id])),
  }]));
}

function assembleFeedbackTrack(skin: WebPlayerSkin, library: readonly WebReadingEnsemblePreset[], target: WebReadingEnsembleTarget,
  picks: ReadingFeedbackObjectPicks): WebReadingEnsembleTrack | undefined {
  const phases: Partial<Record<WebReadingEnsemblePhase, WebLayoutMotionCue | null>> = {};
  for (const phase of READING_FEEDBACK_PHASES) {
    const choice = picks.stages?.[phase];
    if (!choice?.source) continue;
    if (choice.source === CLEAR_FEEDBACK_STAGE) {
      phases[phase] = null;
      continue;
    }
    const cue = choice.source === CURRENT_FEEDBACK_STAGE ? resolveWebReadingEnsembleMotion(skin, target)[phase]
      : feedbackTrack(library.find(row => row.id === choice.source), target)?.phases[phase];
    if (cue === undefined) throw Error(`「${READING_FEEDBACK_PHASE_LABELS[phase]}」的来源已不可用。`);
    const start = choice.start?.trim();
    if (cue && start) {
      const milliseconds = Number(start);
      if (!Number.isInteger(milliseconds) || milliseconds < 0 || milliseconds > 5000) {
        throw Error(`「${READING_FEEDBACK_PHASE_LABELS[phase]}」起点须为 0 到 5000 ms 的整数。`);
      }
      try { phases[phase] = moveEnsembleCue(cue, phase, milliseconds); }
      catch (error) { throw Error(`「${READING_FEEDBACK_PHASE_LABELS[phase]}」${(error as Error).message}`); }
    } else phases[phase] = cue;
  }

  const rules = picks.rules ?? {};
  const fields = ALL_WEB_READING_TIMING_FIELDS.filter(field => rules[field]);
  if (!fields.length) return Object.keys(phases).length ? { target, phases } : undefined;
  const combined = { ...(skin.readingObjects?.[target]?.motionTiming ?? DEFAULT_WEB_READING_MOTION_TIMING) };
  // Check the fully assembled rule. A temporary conflict can disappear when another dimension is sourced.
  for (const field of fields) {
    const id = rules[field]!;
    if (id.startsWith(CUSTOM_FEEDBACK_RULE)) {
      const value = id.slice(CUSTOM_FEEDBACK_RULE.length);
      if (!Object.hasOwn(READING_FEEDBACK_RULE_VALUES[field], value)) throw Error("所选的触发规则参数无效。");
      Object.assign(combined, { [field]: value });
      continue;
    }
    const track = id === DEFAULT_FEEDBACK_RULE ? undefined : feedbackTrack(library.find(row => row.id === id), target);
    if (id !== DEFAULT_FEEDBACK_RULE && (!track || !webReadingTimingFields(track).includes(field))) {
      throw Error("所选的触发规则来源已不可用，请重新选择。");
    }
    const timing = track?.timing ?? DEFAULT_WEB_READING_MOTION_TIMING;
    if (Object.hasOwn(timing, field)) Object.assign(combined, { [field]: timing[field] });
    else Reflect.deleteProperty(combined, field);
  }
  if (!webReadingMotionUntilAllowed(combined.when, combined.until)) throw Error("开始与结束时机冲突，请调整其中一项。");
  if (!isWebReadingMotionTiming(combined)) throw Error("触发规则参数无效。");
  return { target, phases, timing: combined as WebReadingMotionTiming,
    ...(fields.length < ALL_WEB_READING_TIMING_FIELDS.length ? { timingFields: fields } : {}) };
}

export function assembleReadingFeedback(skin: WebPlayerSkin, library: readonly WebReadingEnsemblePreset[],
  picks: ReadingFeedbackPicks): ReadingFeedbackAssembly {
  const issues: Partial<Record<WebReadingEnsembleTarget, string>> = {};
  const tracks = WEB_READING_ENSEMBLE_TARGETS.flatMap(target => {
    const selection = picks[target];
    if (!selection) return [];
    try {
      const track = assembleFeedbackTrack(skin, library, target, selection);
      if (track && !isWebReadingEnsemblePresets([{ id: previewId, name: "阅读反馈组合", tracks: [track] }])) {
        throw Error("动作参数无效，或首轮时间超过 5000 ms。");
      }
      return track ? [track] : [];
    } catch (error) {
      issues[target] = (error as Error).message;
      return [];
    }
  });
  if (!tracks.length || Object.keys(issues).length) return { issues };
  const preset = { id: previewId, name: "阅读反馈组合", tracks };
  return { preset, skin: applyReadingEnsemblePreset(skin, preset, tracks.map(row => row.target), READING_FEEDBACK_PHASES), issues };
}

export function saveReadingFeedbackPreset(candidate: WebReadingEnsemblePreset, library: readonly WebReadingEnsemblePreset[], name: string) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 48) throw Error("请填写 1 到 48 字的搭配名称。");
  if (library.some(row => row.name === trimmed)) throw Error("已有同名搭配，请换一个名称。");
  const row: WebReadingEnsemblePreset = { id: `readingensemble_${crypto.randomUUID().replaceAll("-", "")}`, name: trimmed, tracks: candidate.tracks };
  if (!isWebReadingEnsemblePresets([...library, row])) throw Error("搭配库最多保存 32 份，请检查名称和动作。");
  return row;
}

export function writeReadingFeedbackFile(preset: WebReadingEnsemblePreset, name: string): string {
  const text = JSON.stringify({ format: feedbackFormat, version: 1, name: name.trim(), tracks: preset.tracks }, null, 2);
  readReadingFeedbackFile(text);
  return text;
}

export function readReadingFeedbackFile(text: string): WebReadingEnsemblePreset {
  if (new TextEncoder().encode(text).byteLength > READING_FEEDBACK_FILE_LIMIT) throw Error("阅读反馈搭配文件最多 256 KB。");
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw Error("阅读反馈搭配文件无法读取。"); }
  if (!value || typeof value !== "object" || Array.isArray(value)
    || Object.keys(value).sort().join(",") !== "format,name,tracks,version") throw Error("阅读反馈搭配文件格式无效。");
  const { format, version, name, tracks } = value as Record<string, unknown>;
  const row = { id: "readingensemble_feedback_file", name, tracks };
  if (format !== feedbackFormat || version !== 1 || !isWebReadingEnsemblePresets([row])) throw Error("阅读反馈搭配文件版本或参数无效。");
  return row as WebReadingEnsemblePreset;
}

