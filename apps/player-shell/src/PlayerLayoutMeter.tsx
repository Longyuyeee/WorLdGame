import type { CSSProperties } from "react";
import { resolveWebLayoutMeter, type WebLayoutComponent, type WebLayoutVariableValues } from "@world-studio/project-domain";
import "./layout-meter.css";

export function PlayerLayoutMeter({ component, values, reducedMotion }: { component: WebLayoutComponent; values: WebLayoutVariableValues; reducedMotion: boolean }) {
  const meter = component.meter!;
  const state = resolveWebLayoutMeter(meter, component.text, values), vertical = meter.direction === "up" || meter.direction === "down";
  return <div className="player-layout-meter" data-meter-label={meter.label} data-meter-direction={meter.direction} data-meter-available={state.valid} style={{ "--meter-fill": meter.fill, "--meter-track": meter.track, "--meter-border": meter.borderColor, "--meter-border-width": `${meter.borderWidth}px`, "--meter-radius": `${meter.radius}px`, "--meter-duration": `${reducedMotion ? 0 : meter.transitionMs}ms` } as CSSProperties}>
    {(meter.label !== "none" || !state.valid) && <span className="player-layout-meter-label">{state.text}</span>}
    <div role={state.valid ? "meter" : undefined} aria-label={state.valid ? component.name ?? component.text : undefined} aria-valuemin={state.valid ? meter.min : undefined} aria-valuemax={state.valid ? meter.max : undefined} aria-valuenow={state.valid ? state.clamped : undefined} aria-valuetext={state.valid ? state.text : undefined} className="player-layout-meter-track">
      <span className="player-layout-meter-fill" style={vertical ? { height: `${state.ratio * 100}%` } : { width: `${state.ratio * 100}%` }} />
    </div>
  </div>;
}
