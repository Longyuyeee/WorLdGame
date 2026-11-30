import { WEB_CHOICE_OPTION_OVERRIDE_LIMIT, webChoiceOptionScopeKey, type WebChoiceOptionMotion, type WebChoiceOptionScope, type WebChoiceOptionMotionPhase, type WebLayoutComponentMotion } from "@world-studio/project-domain";

export function replaceChoiceOptionMotion(rows: readonly WebChoiceOptionMotion[] | undefined, scope: WebChoiceOptionScope, phases: WebChoiceOptionMotion["phases"],absoluteEntrance?:boolean,entranceOffset?:number): readonly WebChoiceOptionMotion[] {
  const previous=rows?.find(row=>webChoiceOptionScopeKey(row)===webChoiceOptionScopeKey(scope));
  const next=(rows ?? []).filter(row=>webChoiceOptionScopeKey(row)!==webChoiceOptionScopeKey(scope));
  const fixed=Object.hasOwn(phases,"entrance") && (absoluteEntrance ?? previous?.absoluteEntrance);
  const offset=absoluteEntrance===undefined ? previous?.entranceOffset : entranceOffset;
  if(Object.keys(phases).length)next.push(structuredClone({...scope,phases,...(fixed?{absoluteEntrance:true as const}:{}),...(fixed && phases.entrance && offset?{entranceOffset:offset}:{})}));
  if(next.length>WEB_CHOICE_OPTION_OVERRIDE_LIMIT)throw Error(`每个对象最多${WEB_CHOICE_OPTION_OVERRIDE_LIMIT}项局部动效，请先恢复不需要的覆盖。`);
  return next;
}
/** Copy the effective selected stages, including explicit off; never carries a source binding. */
export function borrowChoiceOptionMotion(current: WebChoiceOptionMotion["phases"], source: WebLayoutComponentMotion, selected: readonly WebChoiceOptionMotionPhase[]): WebChoiceOptionMotion["phases"] {
  return {...structuredClone(current),...Object.fromEntries(selected.map(phase=>[phase,structuredClone(source[phase] ?? null)]))};
}
