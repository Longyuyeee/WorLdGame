import { webLayoutMotionEffects, webLayoutMotionWithEffects, type WebLayoutMotionCue } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "./layout-component-appearance";

export function layoutMotionPreviewCue(cue: WebLayoutMotionCue, preview: LayoutMotionPreview): WebLayoutMotionCue | undefined {
  if (!preview.effectId && !preview.effectIds) return cue;
  const rows = webLayoutMotionEffects(cue, preview.phase);
  if (preview.effectIds) {
    const ids = preview.effectIds;
    if (preview.effectId || !ids.length || new Set(ids).size !== ids.length || ids.some(id => !rows.some(row => row.id === id))) return undefined;
    const { loop: _loop, ...finite } = cue;
    return webLayoutMotionWithEffects(finite, rows.filter(row => ids.includes(row.id)));
  }
  const effect = rows.find(row => row.id === preview.effectId);
  if (!effect?.enabled) return undefined;
  const { id: _id, name: _name, enabled: _enabled, ...parameters } = effect;
  return parameters;
}
