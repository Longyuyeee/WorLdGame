import { readActivityBoard, type CanonicalProject } from "@world-studio/project-domain";
import { choiceAvailabilityProblem, parseTypedExpression, type ChoiceAvailability } from "@world-studio/story-language";
import { evaluateRuntimeExpressionV1 } from "@world-studio/runtime";
import type { StoryVariable } from "@world-studio/story-core";
import type { ChoiceDraft } from "./choice-edit";
import { expressionProblem } from "./expression-edit";
import { skinPreviewProject } from "./player-skin-preview";

export type ChoiceTrialValues = Readonly<Record<string, string>>;

export function choiceTrialDefaults(variables: readonly StoryVariable[]): ChoiceTrialValues {
  return Object.fromEntries(variables.map(variable => [variable.id, String(variable.defaultValue)]));
}

export function readChoiceTrial(variables: readonly StoryVariable[], input: ChoiceTrialValues) {
  const invalid = new Set<string>();
  const values = Object.fromEntries(variables.map(variable => {
    const raw = input[variable.id] ?? String(variable.defaultValue);
    if (variable.type === "number" && (!raw.trim() || !Number.isFinite(Number(raw)))) invalid.add(variable.id);
    const value = variable.type === "number" ? Number(raw) : variable.type === "boolean" ? raw === "true" : raw;
    return [variable.id, value] as const;
  }));
  return { values, invalid };
}

export function choiceAvailabilityError(value: ChoiceAvailability, variables: readonly StoryVariable[]): string | null {
  const problem = choiceAvailabilityProblem(value); if (problem) return problem;
  const types = Object.fromEntries(variables.map(variable=>[variable.id,variable.type]));
  for (const field of ["visibleWhen","enabledWhen"] as const) if (value[field] !== undefined) {
    const error = expressionProblem(value[field],types,"boolean"); if (error) return `${field === "visibleWhen"?"显示条件":"可选条件"}：${error}`;
  }
  return null;
}

export function choiceAvailabilityResult(option: ChoiceAvailability, values: Readonly<Record<string, boolean|number|string>>, variables: readonly StoryVariable[]) {
  const problem = choiceAvailabilityError(option,variables); if (problem) return { visible:false,enabled:false,problem };
  const check = (expression:string|undefined) => expression === undefined ? {ok:true as const,value:true} : evaluateRuntimeExpressionV1(parseTypedExpression(expression).root,values);
  const visible = check(option.visibleWhen), enabled = check(option.enabledWhen);
  if (!visible.ok || !enabled.ok) return {visible:false,enabled:false,problem:"当前试看值无法计算条件，请检查除数或变量值。"};
  return {visible:visible.value === true,enabled:enabled.value === true,problem:null};
}

export function choiceAvailabilityPreview(project:CanonicalProject,sceneId:string,choiceId:string,draft:ChoiceDraft,values:Readonly<Record<string,boolean|number|string>>):CanonicalProject|null {
  const preview=skinPreviewProject(project,"choice",project.manifest.projectId,"choice",undefined,{sceneId,choiceId});if(!preview)return null;
  const script=preview.scripts[sceneId];if(!script)return null;
  const sample=script.statements.find(statement=>statement.kind === "choice" && statement.id===choiceId), first=Array.isArray(sample?.options)?sample.options[0]:undefined;
  const exit=first && typeof first === "object" && !Array.isArray(first)?first.targetSceneId:undefined;if(typeof exit!=="string")return null;
  const choice={...sample,prompt:draft.prompt,options:draft.options.map(option=>({...option,targetSceneId:exit}))};
  let statements=script.statements.map(statement=>statement.id===choiceId ? choice : statement);
  if(readActivityBoard(project,{sceneId,choiceId})){
    // A board owns its cast and scenery. Do not borrow a portrait or background from another scene.
    const source=project.scripts[sceneId]!.statements;
    const before=source.slice(0,source.findIndex(row=>row.id===choiceId));
    const backdrop=before.reverse().find(row=>row.kind==="direction" && row.command==="background");
    statements=backdrop ? [backdrop,choice] : [choice];
  }
  return {
    ...preview,
    variables:{...preview.variables,variables:preview.variables.variables.map(variable=>
      Object.hasOwn(values,String(variable.id)) ? {...variable,defaultValue:values[String(variable.id)]!} : variable)},
    scripts:{...preview.scripts,[sceneId]:{...script,statements}},
  };
}
