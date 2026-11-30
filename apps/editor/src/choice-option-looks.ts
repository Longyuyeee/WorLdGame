import { applyWebReadingStyleSelection, webChoiceOptionScopeKey, WEB_CHOICE_OPTION_OVERRIDE_LIMIT, type WebChoiceOptionLook, type WebChoiceOptionScope, type WebReadingStyleSelection } from "@world-studio/project-domain";

/** Normalize restored properties away, without changing any other option or effect. */
export function replaceChoiceOptionLook(rows: readonly WebChoiceOptionLook[] | undefined, scope: WebChoiceOptionScope, patch: WebChoiceOptionLook | undefined): readonly WebChoiceOptionLook[] {
  const appearance = patch?.appearance && Object.fromEntries(Object.entries(patch.appearance).filter(([,style])=>Object.keys(style ?? {}).length)) as WebChoiceOptionLook["appearance"];
  const next: WebChoiceOptionLook = {...scope,...(appearance && Object.keys(appearance).length ? {appearance}:{}),...(patch?.typography && Object.keys(patch.typography).length ? {typography:patch.typography}:{}),...(patch?.number && Object.keys(patch.number).length ? {number:patch.number}:{})};
  const key=webChoiceOptionScopeKey(scope), before=rows ?? [], exists=before.some(row=>webChoiceOptionScopeKey(row) === key);
  if(Object.keys(next).length === 3) return before.filter(row=>webChoiceOptionScopeKey(row)!==key);
  if(!exists && before.length>=WEB_CHOICE_OPTION_OVERRIDE_LIMIT) throw Error(`最多保留${WEB_CHOICE_OPTION_OVERRIDE_LIMIT}项局部外观，请先恢复不再需要的选项。`);
  return exists ? before.map(row=>webChoiceOptionScopeKey(row)===key?structuredClone(next):row) : [...before,structuredClone(next)];
}
/** Sparse copy: only configured, selected properties replace the destination. Explicit null is meaningful. */
export function borrowChoiceOptionLook(current: WebChoiceOptionLook, source: Partial<WebChoiceOptionLook>, selection: WebReadingStyleSelection, number: boolean): WebChoiceOptionLook {
  const {appearance} = applyWebReadingStyleSelection({appearance:current.appearance ?? {}},{appearance:source.appearance ?? {}},selection,true);
  const typography={...current.typography};
  for(const key of ["stroke","shadow"] as const) if(selection.parts.includes(key) && source.typography && Object.hasOwn(source.typography,key)) Object.assign(typography,{[key]:structuredClone(source.typography[key])});
  return {...current,...(appearance?{appearance}:{}),...(Object.keys(typography).length?{typography}:{}),...(number && source.number?{number:{...current.number,...structuredClone(source.number)}}:{})};
}
