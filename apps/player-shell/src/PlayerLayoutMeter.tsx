import type { CSSProperties } from "react";
import { resolveWebLayoutMeter, type WebLayoutComponent, type WebLayoutVariableValues } from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import "./layout-meter.css";

export function PlayerLayoutMeter({ component, values, media, reducedMotion }: {
  component: WebLayoutComponent; values: WebLayoutVariableValues; media: readonly PlayerMediaAssetSourceV1[]; reducedMotion: boolean;
}) {
  const meter = component.meter!;
  const state = resolveWebLayoutMeter(meter, component.text, values), vertical = meter.direction === "up" || meter.direction === "down";
  const segments = meter.segments;
  const artwork = meter.artwork;
  const texture = (id: string | undefined) => {
    const source = id && media.find(row => row.assetId === id && ["image/png", "image/jpeg", "image/webp"].includes(row.mimeType));
    return source ? `url(${JSON.stringify(source.url)})` : undefined;
  };
  const normalImage = texture(artwork?.fillAssetId), lowImage = texture(artwork?.lowAssetId), trackImage = texture(artwork?.trackAssetId);
  const texturedFill = !!(normalImage || lowImage);
  const extent = (ratio: number) => {
    if (!texturedFill) return vertical ? { height: `${ratio * 100}%` } : { width: `${ratio * 100}%` };
    const hidden = `${(1 - ratio) * 100}%`;
    const inset = { right: `0 ${hidden} 0 0`, left: `0 0 0 ${hidden}`, up: `${hidden} 0 0 0`, down: `0 0 ${hidden} 0` };
    return { clipPath: `inset(${inset[meter.direction]})` };
  };
  return <div className="player-layout-meter" data-meter-label={meter.label} data-meter-direction={meter.direction}
    data-meter-available={state.valid} data-meter-low={state.low ? true : undefined} data-meter-segmented={!!segments || undefined}
    data-meter-textured-fill={texturedFill || undefined}
    style={{ "--meter-fill": state.fill, "--meter-track": meter.track, "--meter-border": meter.borderColor,
      "--meter-border-width": `${meter.borderWidth}px`, "--meter-radius": `${meter.radius}px`,
      "--meter-duration": `${reducedMotion ? 0 : meter.transitionMs}ms`,
      "--meter-image-size": artwork?.fit === "stretch" ? "100% 100%" : artwork?.fit,
      "--meter-track-image": trackImage, "--meter-fill-image": state.low ? lowImage : normalImage,
      ...(segments ? { "--meter-segments": segments.count, "--meter-gap": `${segments.gap}px` } : {}) } as CSSProperties}>
    {(meter.label !== "none" || !state.valid) && <span className="player-layout-meter-label">{state.text}</span>}
    <div role={state.valid ? "meter" : undefined} aria-label={state.valid ? component.name ?? component.text : undefined} aria-valuemin={state.valid ? meter.min : undefined} aria-valuemax={state.valid ? meter.max : undefined} aria-valuenow={state.valid ? state.clamped : undefined} aria-valuetext={state.valid ? state.text : undefined} className="player-layout-meter-track">
      {segments ? Array.from({ length: segments.count }, (_, index) =>
        <span className="player-layout-meter-segment" key={index} aria-hidden="true">
          <span className="player-layout-meter-fill" style={extent(Math.max(0, Math.min(1, state.ratio * segments.count - index)))}/>
        </span>
      ) : <span className="player-layout-meter-fill" style={extent(state.ratio)}/>}
    </div>
  </div>;
}
