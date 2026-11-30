import type { BackgroundAppearance, BackgroundAppearanceMotion, BackgroundEffect } from "@world-studio/story-core";
export interface BackgroundTransitionPreview { readonly fromAssetId: string | null; readonly sample: number; readonly replay: number; readonly appearance?: BackgroundAppearance | undefined; readonly fromAppearance?: BackgroundAppearance | undefined; readonly appearanceMotion?: BackgroundAppearanceMotion | null | undefined; readonly appearanceMotionSample?: number | undefined; readonly appearanceMotionReplay?: number | undefined }
/** Native keyframes shared by formal playback and the author's paused time samples. */
export function backgroundTransitionFrames(effect: BackgroundEffect, incoming: boolean, hasTarget: boolean): Keyframe[] {
  const visible = { opacity: 1, transform: "translate(0%, 0%)", clipPath: "inset(0% 0% 0% 0%)" }, hidden = { ...visible, opacity: 0 };
  if (effect.kind === "none") return [incoming ? visible : hidden];
  if (effect.kind === "fade") return hasTarget ? incoming ? [{ ...hidden, offset: 0 }, { ...hidden, offset: .5 }, { ...visible, offset: 1 }] : [{ ...visible, offset: 0 }, { ...hidden, offset: .5 }, { ...hidden, offset: 1 }] : [visible, hidden];
  if (effect.kind === "dissolve") return incoming ? [hidden, visible] : hasTarget ? [visible, visible] : [visible, hidden];
  if (!incoming && hasTarget) return [visible, visible];
  if (effect.kind === "slide") {
    const x = effect.direction === "left" ? -effect.distance : effect.direction === "right" ? effect.distance : 0;
    const y = effect.direction === "up" ? -effect.distance : effect.direction === "down" ? effect.distance : 0;
    const shifted = { ...visible, transform: `translate(${x}%, ${y}%)` };
    return incoming ? [shifted, visible] : [visible, shifted];
  }
  const clipped = { ...visible, clipPath: effect.kind === "iris" ? "circle(0% at 50% 50%)" : ({ right: "inset(0% 0% 0% 100%)", left: "inset(0% 100% 0% 0%)", up: "inset(0% 0% 100% 0%)", down: "inset(100% 0% 0% 0%)" })[effect.direction] };
  const open = effect.kind === "iris" ? { ...visible, clipPath: "circle(150% at 50% 50%)" } : visible;
  return incoming ? [clipped, open] : [open, clipped];
}
