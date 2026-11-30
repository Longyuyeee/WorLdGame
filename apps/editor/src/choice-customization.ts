import { webChoiceOptionScopeKey, type CanonicalProject, type WebChoiceOptionScope } from "@world-studio/project-domain";
import { choiceEffectBranches } from "./choice-option-effects";

export interface ChoiceObjectSelection { readonly target: "choice" | "choiceNumber"; readonly scope: WebChoiceOptionScope; }
export function hasChoiceOption(project: CanonicalProject, scope: WebChoiceOptionScope): boolean {
  return choiceEffectBranches(project).some(branch=>branch.sceneId===scope.sceneId && branch.choiceId===scope.choiceId && branch.options.some(option=>option.id===scope.optionId));
}
/** Read stable source metadata from the actual Player, never infer identity from label or visible order. */
export function choiceObjectSelection(element: HTMLElement, target: string): ChoiceObjectSelection | undefined {
  if(target!=="choice" && target!=="choiceNumber")return undefined;
  const button=element.closest<HTMLElement>("[data-choice-option-id]"),sceneId=button?.dataset.choiceSceneId,choiceId=button?.dataset.choiceId,optionId=button?.dataset.choiceOptionId;
  return sceneId && choiceId && optionId ? {target,scope:{sceneId,choiceId,optionId}} : undefined;
}
export const choiceSelectionKey=(selection:ChoiceObjectSelection)=>`${selection.target}:${webChoiceOptionScopeKey(selection.scope)}`;
