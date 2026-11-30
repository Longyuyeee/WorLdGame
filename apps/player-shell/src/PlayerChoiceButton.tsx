import { useRef, type ButtonHTMLAttributes } from "react";
import { offsetWebLayoutEntrance, resolveWebChoiceOptionButtonStateMotion, resolveWebChoiceButtonStateMotion, resolveWebChoiceOptionMotion, webChoiceOptionEntranceOffset, webChoiceOptionMotion, type WebChoiceOptionScope, type WebPlayerSkin } from "@world-studio/project-domain";
import { useLayoutComponentMotion } from "./use-layout-component-motion";
import type { ReadingObjectPreview } from "./player-reading-objects";
import { useChoiceStateMotion } from "./use-choice-state-motion";
import { EMPTY_CHOICE_INTERACTION,type ChoiceInteractionState } from "./use-choice-interaction-state";

export function PlayerChoiceButton({skin,scope,index,count,preview,motionEnabled,bindElement,interaction=EMPTY_CHOICE_INTERACTION,...props}:ButtonHTMLAttributes<HTMLButtonElement>&{skin:WebPlayerSkin|undefined;scope:WebChoiceOptionScope|undefined;index:number;count:number;preview:ReadingObjectPreview|undefined;motionEnabled:boolean;interaction?:ChoiceInteractionState;bindElement:(node:HTMLButtonElement|null)=>void}) {
  motionEnabled=motionEnabled && preview?.choiceEnsemblePhase !== "exit";
  const root=useRef<HTMLButtonElement|null>(null),object=skin?.readingObjects?.choice;
  const local=webChoiceOptionMotion(object,scope),request=preview?.target === "choice" && (preview.motionInstance === undefined || preview.motionInstance === index)?preview.motionPreview:undefined;
  const motion=resolveWebChoiceOptionMotion(object,"choice",scope,skin?.motion.duration);
  const profile=resolveWebChoiceOptionButtonStateMotion(object?.choiceButtonStateMotion,object?.choiceOptionButtonStates,scope),independent=!!profile?.enabled;
  const dynamic=useChoiceStateMotion(profile,interaction,index,motionEnabled && !request && !(preview?.target === "choice" && !!preview.motionPreview && preview.motionInstance !== undefined && preview.motionInstance !== index),!!props.disabled);
  const cue=motion.entrance;
  const previewCue=request?.phase === "emphasis"?profile?.states[preview?.choiceButtonState ?? "idle"]?.cue:undefined;
  const offset = !request || request.includeEntranceOffset ? webChoiceOptionEntranceOffset(object,local,index,count) : 0;
  const entrance={...(cue && (independent || local && Object.hasOwn(local.phases,"entrance") || request?.phase === "entrance")?{entrance:offsetWebLayoutEntrance(cue,offset)}:{}),...(previewCue?{emphasis:previewCue}:{})};
  const otherInstance=preview?.target === "choice" && !!preview.motionPreview && preview.motionInstance !== undefined && preview.motionInstance !== index;
  useLayoutComponentMotion(root,entrance,motionEnabled && !otherInstance && (independent || !!local && Object.hasOwn(local.phases,"entrance") || request?.phase === "entrance" || request?.phase === "emphasis"),"normal",false,false,request && ["entrance","emphasis"].includes(request.phase)?request:undefined,undefined,dynamic);
  return <button {...props} data-choice-button-effect-state={independent?resolveWebChoiceButtonStateMotion(profile,interaction,index,!!props.disabled)?.state ?? "none":undefined} ref={node=>{root.current=node;bindElement(node);}}/>;
}
