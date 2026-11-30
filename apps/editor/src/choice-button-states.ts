import { defaultWebChoiceButtonStateMotion, defaultWebLayoutMotionCue as cue, WEB_CHOICE_OPTION_OVERRIDE_LIMIT, webChoiceOptionScopeKey, type WebChoiceButtonEffectState, type WebChoiceButtonStateMotion, type WebChoiceOptionButtonState, type WebChoiceOptionScope } from "@world-studio/project-domain";
export function replaceChoiceButtonStates(rows:readonly WebChoiceOptionButtonState[]|undefined,scope:WebChoiceOptionScope,value:WebChoiceOptionButtonState|undefined):readonly WebChoiceOptionButtonState[] {
  const next=(rows ?? []).filter(row=>webChoiceOptionScopeKey(row)!==webChoiceOptionScopeKey(scope));
  if(value && (Object.keys(value.states).length || Object.hasOwn(value,"enabled") || Object.hasOwn(value,"priority")))next.push(structuredClone({...value,...scope}));
  if(next.length>WEB_CHOICE_OPTION_OVERRIDE_LIMIT)throw Error(`每个对象最多${WEB_CHOICE_OPTION_OVERRIDE_LIMIT}项按钮状态覆盖。`);return next;
}
export function borrowChoiceButtonStates(current:WebChoiceOptionButtonState,source:WebChoiceButtonStateMotion,states:readonly WebChoiceButtonEffectState[],mode:boolean,priority:boolean):WebChoiceOptionButtonState {
  return {...structuredClone(current),...(mode?{enabled:source.enabled}:{}),...(priority?{priority:structuredClone(source.priority)}:{}),states:{...structuredClone(current.states),...Object.fromEntries(states.map(key=>[key,structuredClone(source.states[key] ?? {enabled:false,replay:"each",retrigger:"restart"})]))}};
}
export function choiceButtonStateStart(kind:"soft"|"lively"):WebChoiceButtonStateMotion {
  const row=(value:ReturnType<typeof cue>)=>({enabled:true,replay:"each" as const,retrigger:"restart" as const,cue:{...value,delay:0,repeats:1}});
  return {...defaultWebChoiceButtonStateMotion(),states:{hover:row({...cue("emphasis",kind === "soft"?"pulse":"float"),duration:650,loop:true}),focus:row({...cue("emphasis","glow"),duration:800,loop:true}),current:row({...cue("emphasis",kind === "soft"?"glow":"sway"),duration:1000,loop:true}),pressed:row({...cue("emphasis","custom"),duration:160,finish:"hold",custom:{path:"once",tracks:{scale:{from:100,to:96}}}}),disabled:row({...cue("emphasis","custom"),duration:200,finish:"hold",custom:{path:"once",tracks:{opacity:{from:100,to:50}}}}),idle:{enabled:true,replay:"each",retrigger:"restart"}}};
}
