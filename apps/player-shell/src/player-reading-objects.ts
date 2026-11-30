import { webChoiceBranchMotion,resolveWebChoiceOptionButtonStateMotion, webChoiceOptionMotion, resolveWebChoiceOptionLook, webChoiceStaggerDelay, webReadingObjectComponent, type WebChoiceOptionScope, type WebPlayerSkin, type WebReadingObjectTarget, type WebLayoutVisualState } from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { hasLayoutComponentImages, layoutComponentAppearance, layoutComponentImageStyle } from "./layout-component-appearance";
import type { CSSProperties } from "react";
import type { LayoutMotionPreview } from "./layout-component-appearance";

export interface ReadingObjectPreview { readonly readingEnsemblePhase?:"entrance"|"emphasis"|"exit"; readonly choiceEnsemblePhase?:"entrance"|"exit"; readonly choiceButtonState?:import("@world-studio/project-domain").WebChoiceButtonEffectState; readonly target: WebReadingObjectTarget; readonly state: WebLayoutVisualState; readonly motionPreview?: LayoutMotionPreview; readonly motionInstance?: number | undefined; readonly appearanceOnly?: boolean; readonly choiceScope?: { readonly sceneId: string; readonly choiceId: string } | undefined; readonly revealSample?: number; readonly motionTest?: import("./use-reading-motion-test").ReadingMotionTest; readonly choiceMotionTest?: import("./use-choice-motion-test").ChoiceMotionTest; }
export function readingObjectProps(target: WebReadingObjectTarget, skin: WebPlayerSkin | undefined, media: readonly PlayerMediaAssetSourceV1[], preview?: ReadingObjectPreview, selected = false, index = 0, count = 1, optionScope?: WebChoiceOptionScope,choiceScope?:{sceneId:string;choiceId:string}, nativeChoiceState?: WebLayoutVisualState) {
  const state = preview?.target === target && (preview.motionInstance === undefined || preview.motionInstance === index) ? preview.state : undefined;
  const source = resolveWebChoiceOptionLook(skin?.readingObjects?.[target],optionScope);
  const standaloneState = target === "choice" && skin?.libraryOnly ? state ?? nativeChoiceState : undefined;
  const stateStyle = standaloneState && standaloneState !== "normal" ? source?.appearance?.[standaloneState] : undefined;
  // The native player applies only explicit style fields from the effective state.
  const object = stateStyle ? { ...source, appearance: { ...source?.appearance, normal: { ...source?.appearance?.normal, ...stateStyle } } } : source;
  const component = webReadingObjectComponent(target, object);
  const isSelected = !standaloneState && (state ? state === "selected" : selected);
  const values = layoutComponentAppearance(component, isSelected);
  const style: Record<string, string | number> = Object.fromEntries(Object.entries(values).map(([key, value]) => [key.replace("--layout-", "--reading-"), value]));
  if (target === "choice" && object?.appearance?.disabled?.opacity === undefined) style["--reading-disabled-opacity"] = (object?.appearance?.normal?.opacity ?? 100) / 200;
  // Explicit "inherit" for a name object follows the name role, independently of body text.
  if (target === "name") for (const [key, value] of Object.entries(style)) if (typeof value === "string") style[key] = value.replaceAll("var(--player-font-family)", "var(--skin-font-name)");
  if (target === "choicePrompt" || target === "choiceNumber" || target === "indicator") for (const [key, value] of Object.entries(style)) if (typeof value === "string") style[key] = value.replaceAll("var(--player-font-family)", "var(--skin-font-ui)");
  if (target === "dialogue" && skin && typeof style["--reading-background"] === "string" && /^#[a-f\d]{6}$/iu.test(style["--reading-background"])) {
    const hex = style["--reading-background"];
    style["--reading-background"] = `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${skin.reading.opacity / 100})`;
  }
  const resources = hasLayoutComponentImages(component);
  if (resources) for (const [key, value] of Object.entries(layoutComponentImageStyle(component, media, skin?.images?.buttons, skin?.template?.frames.buttons, isSelected))) style[key.replace("--layout-", "--reading-")] = String(value).replaceAll("--layout-", "--reading-");
  if (object?.duration !== undefined) style["--reading-duration"] = `${object.duration}ms`;
  if (object?.distance !== undefined) style["--reading-distance"] = `${object.distance}px`;
  if (target === "dialogue") for (const [key, value] of Object.entries(style)) style[key.replace("--reading-", "--reading-dialogue-")] = value;
  if (object?.typography?.stroke) {
    style["--reading-stroke-width"] = `${object.typography.stroke.width}px`; style["--reading-stroke-color"] = object.typography.stroke.color;
  }
  if (object?.typography?.shadow) {
    const shadow = object.typography.shadow, hex = shadow.color;
    style["--reading-text-shadow"] = `${shadow.x}px ${shadow.y}px ${shadow.blur}px rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${shadow.opacity / 100})`;
  }
  if ((target === "choice" || target === "choiceNumber") && object?.stagger?.enabled) style["--reading-entrance-delay"] = `${webChoiceStaggerDelay(object, index, count)}ms`;
  const localMotion=webChoiceOptionMotion(object,optionScope),nativeEntrance=!!preview?.readingEnsemblePhase || preview?.choiceEnsemblePhase === "exit" || target === "choicePrompt" && !!webChoiceBranchMotion(object,choiceScope) || !!object?.motion || !!localMotion && (target === "choiceNumber" || Object.hasOwn(localMotion.phases,"entrance")) || target === "choice" && !!resolveWebChoiceOptionButtonStateMotion(object?.choiceButtonStateMotion,object?.choiceOptionButtonStates,optionScope)?.enabled;
  return { "data-reading-object": target, "data-reading-look":object?.appearance?.normal?Object.keys(object.appearance.normal).join(" ")||undefined:undefined, "data-reading-preview-state": state, "data-reading-entrance": nativeEntrance ? "none" : object?.entrance,
    "data-reading-native-motion": object?.motion ? "true" : undefined,
    "data-reading-resources": resources || undefined, "data-layout-resources": resources || undefined, "data-reading-edit-selected": preview?.target === target && (preview.motionInstance === undefined || preview.motionInstance === index) || undefined,
    style: style as CSSProperties };
}
