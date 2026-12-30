import { useImperativeHandle, useRef, useState, type ComponentPropsWithRef, type CSSProperties } from "react";
import { gameplayButtonFeedbackPhase, gameplayButtonIcons, gameplayButtonRegion, type GameplayActionId, type GameplayButtonId, type GameplayButtonLook, type GameplayRegion, type WebLayoutMotionCue, type WebLayoutVisualState } from "@world-studio/project-domain";
import { layoutComponentImageStyle } from "./layout-component-appearance";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { useLayoutComponentMotion } from "./use-layout-component-motion";
import "./gameplay-action-button.css";

export function detachedGameplayButton(regions: readonly GameplayRegion[] | undefined, action: GameplayButtonId) {
  return regions?.some(region => region.id === gameplayButtonRegion(action)) ?? false;
}

export function GameplayActionButton({ action, look, media = [], previewState, feedbackPreview, entryFeedback, keyHint, iconOnly,
  reduceMotion = false, ref, className, style, children, ...props }: ComponentPropsWithRef<"button"> & {
  readonly action: GameplayActionId;
  readonly iconOnly?: boolean | undefined;
  readonly look?: GameplayButtonLook | undefined;
  readonly keyHint?: string | undefined;
  readonly media?: readonly PlayerMediaAssetSourceV1[];
  readonly previewState?: WebLayoutVisualState | undefined;
  readonly feedbackPreview?: number | undefined;
  readonly entryFeedback?: WebLayoutMotionCue | undefined;
  readonly reduceMotion?: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => button.current!, []);
  const phase = gameplayButtonFeedbackPhase(action);
  const cue = phase === "entrance" && feedbackPreview === undefined ? entryFeedback : look?.feedbackMotion;
  const motion = phase && cue ? { [phase]: cue } : undefined;
  const demonstration = phase && feedbackPreview !== undefined ? { phase, serial: feedbackPreview } : undefined;
  const playMotion = !!motion && !reduceMotion && (!!demonstration || previewState === undefined);
  useLayoutComponentMotion(button, motion, playMotion, "normal", false, false, demonstration);
  const icon = look?.icon && gameplayButtonIcons[look.icon];
  const iconImage = look?.iconAssetId && media.find(asset =>
    asset.assetId === look.iconAssetId && ["image/png", "image/jpeg", "image/webp"].includes(asset.mimeType));
  const [failedIcon, setFailedIcon] = useState<string>();
  const image = iconImage && iconImage.url !== failedIcon ? iconImage : undefined;
  const textureStyle = look?.textures && layoutComponentImageStyle({ kind: "button", appearance: {
    ...Object.fromEntries(Object.entries(look.textures).map(([state, imageAssetId]) => [state, { imageAssetId }])),
    normal: {
      ...(look.textures.normal !== undefined ? { imageAssetId: look.textures.normal } : {}),
      imageFit: look.imageFit ?? "stretch",
    },
  } }, media);
  const colors = look ? {
    "--gameplay-button-fill": look.fill,
    "--gameplay-button-ink": look.ink,
    "--gameplay-button-edge": look.edge,
    "--gameplay-button-active-fill": look.activeFill,
    "--gameplay-button-radius": look.radius === undefined ? undefined : `${look.radius}px`,
  } as CSSProperties : undefined;
  return <button type="button" {...props} ref={button} className={className} data-gameplay-action={action}
    data-gameplay-textures={textureStyle ? "" : undefined} data-gameplay-preview={previewState}
    data-gameplay-hover-texture={look?.textures?.hover === undefined ? undefined : ""}
    data-gameplay-press-texture={look?.textures?.pressed === undefined ? undefined : ""}
    data-gameplay-fill={look?.fill ? "" : undefined} data-gameplay-active-fill={look?.activeFill ? "" : undefined}
    data-gameplay-ink={look?.ink ? "" : undefined} data-gameplay-edge={look?.edge ? "" : undefined}
    data-gameplay-radius={look?.radius === undefined ? undefined : ""} style={colors ? { ...colors, ...textureStyle, ...style } : style}>
    {image && <img src={image.url} alt="" draggable={false} className="gameplay-action-icon-image" onError={() => setFailedIcon(image.url)}/>}
    {icon && <span className="gameplay-action-icon" data-icon-fallback={image ? "" : undefined} aria-hidden="true">{icon}</span>}
    {iconOnly ? (!image && !icon ? children : null) : look?.label ?? children}
    {keyHint && <kbd className="gameplay-action-key" aria-hidden="true">{keyHint}</kbd>}
  </button>;
}
