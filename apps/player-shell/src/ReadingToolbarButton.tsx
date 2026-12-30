import { useImperativeHandle, useMemo, useRef, type ComponentPropsWithRef } from "react";
import { resolveWebReadingToolbarButton, webReadingToolbarPreviewId, webReadingToolbarState, type WebReadingToolbarButtons, type WebReadingToolbarTarget } from "@world-studio/project-domain";
import { hasLayoutComponentImages, layoutComponentAppearance, layoutComponentImageStyle, type LayoutStatePreview } from "./layout-component-appearance";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { useLayoutComponentMotion } from "./use-layout-component-motion";
import "./reading-toolbar-button.css";

interface ReadingToolbarButtonProps extends ComponentPropsWithRef<"button"> {
  buttons: WebReadingToolbarButtons | undefined;
  preview: LayoutStatePreview | undefined;
  reducedMotion: boolean;
  target?: WebReadingToolbarTarget;
  media: readonly PlayerMediaAssetSourceV1[];
  fallbackLabel?: string;
  commandLabel?: string | undefined;
}

const glyphs = { menu: "☰", picture: "▧", book: "▤", spark: "✦", back: "‹", none: "" } as const;

export function ReadingToolbarButton({buttons, preview, reducedMotion, target = "shared", media, fallbackLabel, commandLabel, ref, disabled, style, children, ...props}: ReadingToolbarButtonProps) {
  const element = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => element.current!, []);
  const { appearance, feedback, content } = useMemo(() => resolveWebReadingToolbarButton(buttons, target), [buttons, target]);
  const component = { kind: "button" as const, ...(appearance ? {appearance} : {}) };
  const hasImages = hasLayoutComponentImages(component);
  const icon = content?.icon && content.icon !== "default" ? glyphs[content.icon] : target === "menu" ? glyphs.menu : glyphs.picture;
  const source = content?.iconAssetId ? media.find(row => row.assetId === content.iconAssetId && /^image\/(png|jpeg|webp)$/u.test(row.mimeType)) : undefined;
  const iconOnly = content?.display === "icon" && !!(icon || source);
  const label = commandLabel || content?.label?.trim() || fallbackLabel;
  const intent = props["aria-label"];
  const matches = preview?.componentId === webReadingToolbarPreviewId(target) || preview?.componentId === webReadingToolbarPreviewId("shared");
  const state = matches ? webReadingToolbarState(preview!.state) : undefined;
  useLayoutComponentMotion(element, feedback, !disabled && !reducedMotion && state !== "disabled", state ?? "normal",
    false, false, matches ? preview?.motionPreview : undefined);
  return <button {...props} ref={element} disabled={disabled} data-reading-toolbar-button={target}
    aria-label={commandLabel || (content?.label && intent ? `${label} · ${intent}` : intent)} title={props.title ?? (iconOnly ? label : undefined)}
    data-toolbar-content={content ? "" : undefined} data-toolbar-images={hasImages ? "" : undefined}
    data-toolbar-icon-only={iconOnly || undefined}
    data-toolbar-appearance={appearance || state === "disabled" ? "" : undefined} data-toolbar-preview-state={state}
    style={appearance ? { ...layoutComponentAppearance(component), ...(hasImages ? layoutComponentImageStyle(component, media) : {}), ...style } : style}>
    {content ? <>
      {content.display !== "text" && (source
        ? <><img className="reading-toolbar-icon" src={source.url} alt="" aria-hidden="true" draggable={false} /><span className="reading-toolbar-icon-contrast" aria-hidden="true">{icon || (target === "menu" ? glyphs.menu : glyphs.picture)}</span></>
        : icon && <span className="reading-toolbar-icon" aria-hidden="true">{icon}</span>)}
      <span className={iconOnly ? "reading-toolbar-label visually-hidden" : "reading-toolbar-label"}>{label}</span>
    </> : commandLabel || children}
  </button>;
}
