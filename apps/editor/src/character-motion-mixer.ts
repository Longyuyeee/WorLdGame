import { STORY_MOTION_PHASES, characterMotionComposition, storyMotionShape, type StoryMotion, type StoryMotionClip, type StoryMotionCurve, type StoryMotionPhase } from "@world-studio/story-language";
import { applyCharacterMotionFragment, validateCharacterMotionFragment, type CharacterFragmentContent, type CharacterMotionFragment } from "./character-motion-fragments";
import { beginCharacterPhaseEditing, copyCharacterPhase } from "./character-motion-phases";
import { applyGroupPerformanceTiming } from "./character-group-timing";
import { validateMotionPreset } from "./motion-presets";

export interface CharacterMixPhase {
  readonly mode: "draft" | "keep" | "cancel" | "source";
  readonly fragment?: CharacterMotionFragment;
  readonly content: Exclude<CharacterFragmentContent, "path-timing">;
  readonly speed: number;
  readonly amount: number;
  readonly mirrorX: boolean;
}
export interface CharacterMixSettings {
  readonly phases: Readonly<Record<StoryMotionPhase, CharacterMixPhase>>;
  readonly sequence?: "together" | "after-entry";
}
export const newCharacterMix = (): CharacterMixSettings => ({ phases: Object.fromEntries(STORY_MOTION_PHASES.map(p => [p, { mode: "draft", content: "all", speed: 100, amount: 100, mirrorX: false }])) as unknown as CharacterMixSettings["phases"] });
const round = (n: number, precision = 2) => Number(n.toFixed(precision));
function curve<T extends StoryMotionCurve>(path: T, factor: number, horizontal: number): T {
  return { ...path, control1X: round(path.control1X * factor * horizontal), control1Y: round(path.control1Y * factor), control2X: round(path.control2X * factor * horizontal), control2Y: round(path.control2Y * factor), ...(path.via ? { via: path.via.map(n => ({ ...n, x: round(n.x * factor * horizontal), y: round(n.y * factor), control1X: round(n.control1X * factor * horizontal), control1Y: round(n.control1Y * factor), control2X: round(n.control2X * factor * horizontal), control2Y: round(n.control2Y * factor) })) } : {}) };
}
function amplitude<T extends StoryMotionClip>(clip: T, settings: CharacterMixPhase): T {
  if (settings.amount === 100 && !settings.mirrorX) return clip;
  const s = storyMotionShape(clip), factor = settings.amount / 100, horizontal = settings.mirrorX ? -1 : 1;
  return { ...clip, strength: 1, shape: { ...s, x: round(s.x * factor * horizontal), y: round(s.y * factor), rotation: round(s.rotation * factor * horizontal, 3), scale: round(1 + (s.scale - 1) * factor, 5), ...(s.path ? { path: curve(s.path, factor, horizontal) } : {}),...(s.tracks?{tracks:Object.fromEntries(Object.entries(s.tracks).map(([axis,points])=>[axis,points.map(p=>({...p,value:axis === "scale"?round(1+(p.value-1)*factor,5):round(p.value*factor*(axis === "x" || axis === "rotation"?horizontal:1),axis === "rotation"?3:2)}))])) as unknown as typeof s.tracks}:{}),...(s.envelope?{envelope:s.envelope.map(p=>p.pose?{...p,pose:{x:round(p.pose.x*factor*horizontal),y:round(p.pose.y*factor),rotation:round(p.pose.rotation*factor*horizontal,3),scale:round(1+(p.pose.scale-1)*factor,5)}}:p)}:{}) } };
}
/** Rebuild from an immutable source every time; speed and amplitude never compound. */
export function composeCharacterMix(base: StoryMotion, previous: StoryMotion | undefined, settings: CharacterMixSettings): StoryMotion {
  let m = beginCharacterPhaseEditing(JSON.parse(JSON.stringify(base)) as StoryMotion);
  for (const p of STORY_MOTION_PHASES) {
    const row = settings.phases[p];
    if (!row) throw Error("请保留完整的四阶段设置。");
    const tuning = row.mode === "source" || row.mode === "draft" && m.phaseModes?.[p] === "replace";
    if (tuning && (!Number.isInteger(row.speed) || row.speed < 25 || row.speed > 400 || !Number.isInteger(row.amount) || row.amount < 0 || row.amount > 200)) throw Error("速度应为25–400%的整数，幅度应为0–200%的整数。");
    if (row.mode === "keep" || row.mode === "cancel") m = { ...m, phaseModes: { ...m.phaseModes!, [p]: row.mode } };
    if (row.mode === "source" && row.content === "all") {
      const f = row.fragment;
      if (!f || f.phase !== p || !validateCharacterMotionFragment(f)) throw Error("请为所选阶段选择一个有效动作来源。");
      m = copyCharacterPhase(m, f.motion, p);
      m = { ...m, phaseModes: { ...m.phaseModes!, [p]: "replace" }, composition: { sequence: "together", idleDelay: 0, reactionDelay: 0, ...m.composition, ...(p === "entrance" ? { entranceDelay: f.delay } : p === "idle" ? { idleDelay: f.delay } : p === "reaction" ? { reactionDelay: f.delay } : { exitAfter: f.exitAfter!, exitDelay: f.delay }) } };
    }
  }
  // Partial borrowing sees the complete stage selection, including newly chosen donors.
  for (const p of STORY_MOTION_PHASES) {
    const row = settings.phases[p];
    if (row.mode === "source" && row.content !== "all") {
      if (!row.fragment || row.fragment.phase !== p) throw Error("请为所选阶段选择一个动作来源。");
      m = applyCharacterMotionFragment(m, row.fragment, row.content, "replace", previous);
    }
  }
  if (settings.sequence) m = { ...m, composition: { idleDelay: 0, reactionDelay: 0, ...m.composition, sequence: settings.sequence } };
  // Work on normalized clips (a simple nod, fade-in, etc. is a phase too).
  m = characterMotionComposition(m);
  let c = { sequence: "together" as const, idleDelay: 0, reactionDelay: 0, ...m.composition };
  const active = (p: StoryMotionPhase) => m.phaseModes?.[p] === "replace";
  if (active("entrance") && c.entrance) c = { ...c, entrance: amplitude(c.entrance, settings.phases.entrance) };
  if (active("idle") && m.kind !== "none") m = amplitude(m, settings.phases.idle);
  if (active("reaction") && c.reaction) c = { ...c, reaction: amplitude(c.reaction, settings.phases.reaction), ...(c.reactionTail ? { reactionTail: c.reactionTail.map(s => ({ ...s, clip: amplitude(s.clip, settings.phases.reaction) })) } : {}) };
  if (active("exit") && c.exit) {
    const row = settings.phases.exit, e = c.exit;
    if (row.amount !== 100 || row.mirrorX) {
      const f = row.amount / 100, h = row.mirrorX ? -1 : 1, distance = e.distance * f;
      c = { ...c, exit: { ...e, direction: row.mirrorX ? e.direction === "left" ? "right" : e.direction === "right" ? "left" : e.direction : e.direction, distance: (e.unit ?? "px") === "px" ? Math.round(distance) : round(distance), scale: Number((1 + (e.scale - 1) * f).toFixed(2)), ...(e.path ? { path: { ...curve(e.path, f, h), x: round(e.path.x * f * h), y: round(e.path.y * f) } } : {}) } };
    }
  }
  m = { ...m, composition: c };
  if (STORY_MOTION_PHASES.some(p => active(p) && settings.phases[p].speed !== 100)) m = applyGroupPerformanceTiming(m, m.phaseModes!, { speed: 100, stagger: 0, phases: STORY_MOTION_PHASES }, 0, { offset: 0, phases: Object.fromEntries(STORY_MOTION_PHASES.map(p => [p, { speed: active(p) ? settings.phases[p].speed : 100 }])) });
  if (!validateMotionPreset({ name: "组合变体", target: "character", motion: m })) throw Error("组合后的参数超出范围，或退场依赖了已取消的阶段。请减小幅度、调整速度或更换退场来源。");
  return m;
}
