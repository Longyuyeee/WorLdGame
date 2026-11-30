import { useMemo,type ComponentProps } from "react";
import type { WebChoiceEnsemblePhase } from "@world-studio/project-domain";
import type { ChoiceEffectBranch } from "./choice-option-effects";
import { NativeEnsembleTimeline } from "./NativeEnsembleTimeline";
import { alignEnsembleTiming,ensembleTimingRows,shiftEnsembleTiming } from "./choice-ensemble-timing";
export function ChoiceEnsembleTimeline({branch,phase,...props}:Omit<ComponentProps<typeof NativeEnsembleTimeline>,"adapter"> & {branch:ChoiceEffectBranch;phase:WebChoiceEnsemblePhase}) {
  const adapter=useMemo(()=>({rows:(skin:typeof props.skin)=>ensembleTimingRows(skin,branch,phase),shift:(skin:typeof props.skin,keys:readonly string[],milliseconds:number)=>shiftEnsembleTiming(skin,branch,phase,keys,milliseconds),align:(skin:typeof props.skin,keys:readonly string[],reference:string,mode:"start"|"end"|"after",gap:number)=>alignEnsembleTiming(skin,branch,phase,keys,reference,mode,gap)}),[branch,phase]);
  return <NativeEnsembleTimeline {...props} adapter={adapter}/>;
}
