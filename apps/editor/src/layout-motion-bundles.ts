import { defaultWebLayoutMotionCue, isWebLayoutComponentMotion, isWebLayoutMotionBundles, WEB_LAYOUT_MOTION_BUNDLE_LIMIT, WEB_LAYOUT_MOTION_PHASE_LABELS, WEB_LAYOUT_MOTION_EASINGS, WEB_LAYOUT_MOTION_TRACKS, webLayoutMotionEffects, webLayoutMotionCycleDuration, type WebLayoutComponent, type WebLayoutComponentMotion as Motion, type WebLayoutMotionCue as Cue, type WebLayoutMotionPhase as Phase, type WebLayoutMotionBundle as Bundle, type WebLayoutMotionTemplate, type WebLayoutMotionTrack, type WebLayoutMotionOrigin } from "@world-studio/project-domain";
import { applyMotionPreset, BUILTIN_MOTION_PRESETS, visualMotionCue } from "./layout-motion-presets";
import { singleMotion, withMotionEffects } from "./layout-motion-composition";
export const MOTION_BUNDLE_PHASES = Object.keys(WEB_LAYOUT_MOTION_PHASE_LABELS) as Phase[];
export interface MotionBundleStage { readonly action: "keep" | "replace" | "remove"; readonly source: string; readonly speed: number; readonly amplitude: number; readonly delay?: number | undefined; readonly easing: "source" | Cue["easing"]; }
export type MotionBundlePlan = Record<Phase, MotionBundleStage>;
export function defaultMotionBundlePlan(): MotionBundlePlan { return Object.fromEntries(MOTION_BUNDLE_PHASES.map(phase => [phase, { action: "keep", source: "bundle", speed: 100, amplitude: 100, easing: "source" }])) as MotionBundlePlan; }
export function captureMotionBundle(motion: Motion, phases: readonly Phase[]): Motion {
  if (!isWebLayoutComponentMotion(motion, true) || new Set(phases).size !== phases.length || phases.some(phase => !MOTION_BUNDLE_PHASES.includes(phase))) throw Error("请先修正动效与阶段选择。");
  const result = Object.fromEntries(phases.filter(phase => motion[phase]).map(phase => [phase, visualMotionCue(motion[phase]!)]));
  if (!Object.keys(result).length) throw Error("请至少选择一个已设置的阶段。"); return result;
}
function tune(cue: Cue, phase: Phase, options: MotionBundleStage) {
  if (![options.speed, options.amplitude].every(Number.isInteger) || options.speed < 50 || options.speed > 200 || options.amplitude < 0 || options.amplitude > 200 || options.delay !== undefined && (!Number.isInteger(options.delay) || options.delay < 0 || options.delay > 5000) || options.easing !== "source" && !Object.hasOwn(WEB_LAYOUT_MOTION_EASINGS, options.easing)) throw Error("速度为50～200%，空间幅度为0～200%，等待为0～5000 ms整数。");
  const ratio = options.amplitude / 100, position = (point: WebLayoutMotionOrigin) => ({ x: point.x * ratio, y: point.y * ratio });
  const rows = webLayoutMotionEffects(cue, phase).map((effect, index) => {
    const custom = effect.custom, tracks = custom ? Object.fromEntries(Object.entries(custom.tracks).map(([key, range]) => { if (!["x", "y", "scale", "rotate"].includes(key)) return [key, structuredClone(range)]; const neutral = WEB_LAYOUT_MOTION_TRACKS[key as WebLayoutMotionTrack].neutral, adjust = (value: number) => ratio === 1 ? value : neutral + (value - neutral) * ratio; return [key, { ...range, from: adjust(range!.from), to: adjust(range!.to), ...(range!.via ? { via: range!.via.map(point => ({ ...point, value: adjust(point.value) })) } : {}) }]; })) : undefined;
    return { ...structuredClone(effect), duration: Math.round(effect.duration * 100 / options.speed), ...(index === 0 && options.delay !== undefined ? { delay: options.delay } : {}), ...(options.easing === "source" ? {} : { easing: options.easing }), ...(!custom && !["fade", "fade-out", "glow"].includes(effect.preset) ? { strength: Math.round(effect.strength * ratio) } : {}), ...(custom ? { custom: { ...custom, tracks: tracks!, ...(custom.curve ? { curve: { ...custom.curve, outgoing: position(custom.curve.outgoing), incoming: position(custom.curve.incoming), ...(custom.curve.via ? { via: custom.curve.via.map(node => ({ ...node, ...position(node), incoming: position(node.incoming), outgoing: position(node.outgoing) })) } : {}) } } : {}) } } : {}) };
  });
  const next = cue.mode ? withMotionEffects(cue, rows)! : singleMotion(cue, rows[0]!);
  if (!isWebLayoutComponentMotion({ [phase]: next }, true)) throw Error("调整后时长、幅度或属性越界，请减小调整；本次不截断参数。"); return next;
}
export function planMotionBundle(component: WebLayoutComponent, source: Motion, plan: MotionBundlePlan, presets: readonly WebLayoutMotionTemplate[], allowed?: readonly Phase[], maximum?: number) {
  if (!isWebLayoutComponentMotion(component.motion ?? {}, component.kind === "button") || !isWebLayoutComponentMotion(source, true)) throw Error("当前组件或来源动效无效。");
  const phases = allowed ?? MOTION_BUNDLE_PHASES.filter(phase => component.kind === "button" || !["hover", "click"].includes(phase)), motion: Partial<Record<Phase, Cue>> = structuredClone(component.motion ?? {});
  for (const phase of MOTION_BUNDLE_PHASES) {
    const row = plan[phase]; if (!row || !["keep", "replace", "remove"].includes(row.action)) throw Error("请选择有效的阶段处理方式。");
    if (!phases.includes(phase)) { if (row.action !== "keep") throw Error(`${WEB_LAYOUT_MOTION_PHASE_LABELS[phase]}不适用于当前对象。`); continue; }
    if (row.action === "keep") continue;
    if (row.action === "remove") { delete motion[phase]; continue; }
    try {
      const cue = row.source === "bundle" ? source[phase] : presets.find(preset => preset.id === row.source && preset.phase === phase)?.cue;
      if (!cue) throw Error("来源未设置此阶段，请另选效果或改为保留。");
      const prepared = tune(visualMotionCue(cue), phase, row);
      motion[phase] = applyMotionPreset(motion[phase], phase, { id: "motion_bundle", name: "阶段搭配", phase, cue: prepared }, "replace");
      if (maximum !== undefined && webLayoutMotionCycleDuration(motion[phase]!, phase) > maximum) throw Error(`当前对象本阶段最多${maximum} ms；请提高速度或减少等待。`);
    } catch (e) { throw Error(`${WEB_LAYOUT_MOTION_PHASE_LABELS[phase]}：${(e as Error).message}`); }
  }
  if (!isWebLayoutComponentMotion(motion, component.kind === "button")) throw Error("搭配结果不适用于当前对象。");
  return { motion: Object.keys(motion).length ? motion : undefined, changed: JSON.stringify(component.motion ?? {}) !== JSON.stringify(motion), ignored: Object.keys(source).filter(phase => !phases.includes(phase as Phase)) as Phase[] };
}
export function saveMotionBundle(library: readonly Bundle[], motion: Motion, phases: readonly Phase[], name: string, mode: "copy" | "replace") {
  name = name.trim(); if (!name || name.length > 60) throw Error("套装名称须为1～60字。");
  const existing = library.find(row => row.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()), base = name;
  if (existing && mode === "copy") { for (let n = 1; n <= WEB_LAYOUT_MOTION_BUNDLE_LIMIT + 1; n++) { const suffix = ` · 副本${n === 1 ? "" : ` ${n}`}`; name = base.slice(0, 60 - suffix.length) + suffix; if (!library.some(row => row.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) break; } }
  const bundle: Bundle = { id: existing && mode === "replace" ? existing.id : `motionbundle_${crypto.randomUUID().replaceAll("-", "")}`, name, motion: captureMotionBundle(motion, phases) }, next = existing && mode === "replace" ? library.map(row => row.id === existing.id ? bundle : row) : [...library, bundle];
  if (!isWebLayoutMotionBundles(next)) throw Error(`套装库最多${WEB_LAYOUT_MOTION_BUNDLE_LIMIT}份，请检查内容或覆盖同名套装。`); return { bundle, library: next };
}
const starter = (id: string, name: string, entries: Partial<Record<Phase, string>>): Bundle => ({ id: `motionbundle_builtin_${id}`, name, motion: Object.fromEntries(Object.entries(entries).map(([phase, preset]) => { const found = BUILTIN_MOTION_PRESETS.find(row => row.id === `motion_builtin_${preset}` && row.phase === phase); return [phase, found ? structuredClone(found.cue) : defaultWebLayoutMotionCue(phase as Phase, "custom")]; })) });
export const BUILTIN_MOTION_BUNDLES: readonly Bundle[] = [
  starter("airy", "轻盈导航", { entrance: "entry", emphasis: "breath", hover: "hover", click: "click", exit: "exit" }),
  starter("letter", "信笺对白", { entrance: "diagonal", emphasis: "side-breath", exit: "drift" }),
  starter("choice", "轻快选项", { hover: "hover-light", click: "turn-press", exit: "drift" }),
  starter("hanging", "悬挂铭牌", { entrance: "diagonal", emphasis: "hanging", exit: "exit" }),
  starter("glimmer", "微光提示", { entrance: "entry", emphasis: "float", exit: "drift" }),
  starter("quiet", "安静浮窗", { entrance: "diagonal", exit: "drift" })
];
