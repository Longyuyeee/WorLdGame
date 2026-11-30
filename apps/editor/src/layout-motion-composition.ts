import { defaultWebLayoutMotionCue, webLayoutMotionEffects, webLayoutMotionWithEffects, type WebLayoutMotionCue, type WebLayoutMotionEffect, type WebLayoutMotionPhase, type WebLayoutMotionPreset } from "@world-studio/project-domain";

/** The first row remains the cue itself, so legacy projects keep a single source of truth. */
export function withMotionEffects(cue: WebLayoutMotionCue, rows: readonly WebLayoutMotionEffect[]): WebLayoutMotionCue | undefined {
  return webLayoutMotionWithEffects(cue, rows);
}
export function composeMotion(cue: WebLayoutMotionCue, phase: WebLayoutMotionPhase): WebLayoutMotionCue {
  const rows = webLayoutMotionEffects(cue, phase).map(row => ({ ...row, repeats: cue.loop ? 1 : row.repeats }));
  return withMotionEffects(cue, rows)!;
}
export function newMotionEffect(cue: WebLayoutMotionCue, phase: WebLayoutMotionPhase, preset: WebLayoutMotionPreset, copy?: WebLayoutMotionEffect): WebLayoutMotionEffect {
  const rows = webLayoutMotionEffects(cue, phase), ids = new Set(rows.map(row => row.id));
  let index = 1; while (ids.has(`effect_${index}`)) index++;
  const parameters = copy ?? webLayoutMotionEffects(defaultWebLayoutMotionCue(phase, preset), phase)[0]!;
  return { ...structuredClone(parameters), id: `effect_${index}`, name: copy ? `${copy.name.slice(0, 55)} · 副本` : parameters.name };
}
export function singleMotion(cue: WebLayoutMotionCue, effect: WebLayoutMotionEffect): WebLayoutMotionCue {
  const { mode: _mode, effectId: _id, effectName: _name, effectEnabled: _enabled, effects: _effects, custom: _custom, finish: _finish, ...policy } = cue;
  const { id: _rowId, name: _rowName, enabled: _rowEnabled, ...parameters } = effect;
  return { ...policy, ...parameters };
}
