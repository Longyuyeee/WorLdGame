import { useRef, type HTMLAttributes, type RefObject } from "react";
import { resolveWebChoicePromptMotion,webChoiceBranchMotion,resolveWebChoiceOptionMotion, webChoiceOptionEntranceOffset, webChoiceOptionMotion, resolveWebChoiceOptionStateMotion, resolveWebChoiceStateMotion, type WebChoiceOptionScope, type WebPlayerSkin } from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { readingObjectProps, type ReadingObjectPreview } from "./player-reading-objects";
import { useReadingObjectMotion } from "./PlayerReadingWindow";
import { useChoiceMotionSignal } from "./use-choice-motion-signal";
import { EMPTY_CHOICE_INTERACTION, type ChoiceInteractionState } from "./use-choice-interaction-state";
import { useChoiceStateMotion } from "./use-choice-state-motion";

/** Keeps each real prompt/number in the original choice DOM and branch lifecycle. */
export function PlayerChoiceDecoration({ target, skin, media, preview, motionEnabled, identity, index = 0, count = 1, interaction = EMPTY_CHOICE_INTERACTION, optionScope, choiceScope,style, ...props }: HTMLAttributes<HTMLElement> & {
  target: "choicePrompt" | "choiceNumber"; skin: WebPlayerSkin | undefined; media: readonly PlayerMediaAssetSourceV1[];
  preview?: ReadingObjectPreview | undefined; motionEnabled: boolean; identity: string; index?: number; count?: number;
  interaction?: ChoiceInteractionState;
  optionScope?: WebChoiceOptionScope | undefined;choiceScope?:{sceneId:string;choiceId:string}|undefined;
}) {
  const root = useRef<HTMLElement | null>(null);
  // Whole-choice click/exit snapshots already contain the prompt and all numbers.
  const promptExit=webChoiceBranchMotion(skin?.readingObjects?.choicePrompt,choiceScope)?.phases.exit ?? skin?.readingObjects?.choicePrompt?.motion?.exit;
  const wholeExit = !!promptExit || !!skin?.readingObjects?.choice?.feedback?.click || !!skin?.readingObjects?.choice?.feedback?.exit || !!optionScope && (["choice","choiceNumber"] as const).some(key=>skin?.readingObjects?.[key]?.choiceOptionMotions?.some(row=>row.sceneId === optionScope.sceneId && row.choiceId === optionScope.choiceId && (Object.hasOwn(row.phases,"exit") || key === "choice" && Object.hasOwn(row.phases,"click"))));
  const original=skin?.readingObjects?.[target],local=target === "choiceNumber"?webChoiceOptionMotion(original,optionScope):undefined;
  const branchMotion=target === "choicePrompt"?webChoiceBranchMotion(original,choiceScope):undefined;
  const object=branchMotion?{...original,motion:resolveWebChoicePromptMotion(original,choiceScope,skin?.motion.duration)}:local?{...original,motion:resolveWebChoiceOptionMotion(original,"choiceNumber",optionScope,skin?.motion.duration)}:original, timing = object?.choiceMotionTiming;
  const profile = original?.motion !== undefined ? resolveWebChoiceOptionStateMotion(original.choiceStateMotion, target === "choiceNumber" ? original.choiceOptionStates : undefined, optionScope) : undefined;
  motionEnabled = motionEnabled && preview?.choiceEnsemblePhase !== "exit" && !(preview?.target === target && preview.motionPreview && preview.motionInstance !== undefined && preview.motionInstance !== index);
  const dynamic = useChoiceStateMotion(profile, interaction, target === "choiceNumber" ? index : undefined, motionEnabled && !props.hidden && !(preview?.target === target && preview.motionPreview));
  const signal = useChoiceMotionSignal(timing, interaction, target === "choiceNumber" ? index : undefined, motionEnabled && !props.hidden && !(preview?.target === target && preview.motionPreview), !!object?.motion?.emphasis?.loop, JSON.stringify(object?.motion?.emphasis ?? {}));
  useReadingObjectMotion(root, target, skin, preview, motionEnabled && !props.hidden, identity, undefined,
    target === "choiceNumber" ? webChoiceOptionEntranceOffset(object,local,index,count) : 0, !wholeExit, timing && !dynamic ? { policy: timing, signal } : undefined, dynamic,object);
  const appearance = readingObjectProps(target, skin, media, preview, false, index, count, optionScope,choiceScope);
  const attributes = { ...appearance, ...props, "data-choice-effect-state": profile?.enabled ? resolveWebChoiceStateMotion(profile, interaction, target === "choiceNumber" ? index : undefined)?.state ?? "none" : undefined, style: { ...appearance.style, ...style } };
  return target === "choicePrompt" ? <p {...attributes} ref={root as RefObject<HTMLParagraphElement | null>} /> : <span {...attributes} ref={root as RefObject<HTMLSpanElement | null>} />;
}
