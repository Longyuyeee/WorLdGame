import { DEFAULT_WEB_READING_STYLE_SELECTION, isWebReadingObjectPresets, resolveWebChoiceOptionButtonStateMotion, resolveWebChoiceOptionLook, resolveWebChoiceOptionMotion, WEB_CHOICE_BUTTON_EFFECT_STATES, webChoiceOptionEntranceOffset, webChoiceOptionMotion, webChoiceOptionScopeKey, type WebChoiceButtonEffectState, type WebChoiceOptionMotionPhase, type WebChoiceOptionScope, type WebPlayerSkin, type WebReadingObject, type WebReadingObjectPreset } from "@world-studio/project-domain";
import { borrowChoiceButtonStates, replaceChoiceButtonStates } from "./choice-button-states";
import { borrowChoiceOptionLook, replaceChoiceOptionLook } from "./choice-option-looks";
import { replaceChoiceOptionMotion } from "./choice-option-motion";
import { visualMotionCue } from "./layout-motion-presets";

export type ChoiceCombinationTarget = "choice" | "choiceNumber";
export interface ChoiceCombinationParts {
  look: boolean;
  number: boolean;
  phases: readonly WebChoiceOptionMotionPhase[];
  states: boolean;
  stateKeys: readonly WebChoiceButtonEffectState[];
  stateMode: boolean;
  statePriority: boolean;
  entranceTiming: "target" | "source";
}

export type ChoiceCombinationTakeMemory = Partial<Record<ChoiceCombinationTarget, {
  sourceId: string;
  parts: ChoiceCombinationParts;
}>>;

export function defaultChoiceCombinationParts(target:ChoiceCombinationTarget):ChoiceCombinationParts {
  return {look:true,number:target==="choiceNumber",phases:target==="choice"?["entrance","click","exit"]:["entrance","exit"],states:target==="choice",
    stateKeys:Object.keys(WEB_CHOICE_BUTTON_EFFECT_STATES) as WebChoiceButtonEffectState[],stateMode:false,statePriority:false,entranceTiming:"target"};
}

export function captureChoiceCombination(skin: WebPlayerSkin, target: ChoiceCombinationTarget, scope: WebChoiceOptionScope, name: string, parts: ChoiceCombinationParts, index: number, count: number): WebReadingObjectPreset {
  const object = skin.readingObjects?.[target] ?? {};
  const look = resolveWebChoiceOptionLook(object,scope) ?? {};
  const local = object.choiceOptionLooks?.find(row=>webChoiceOptionScopeKey(row)===webChoiceOptionScopeKey(scope));
  const typography = { ...look.typography,
    ...(local?.typography?.stroke===null?{stroke:{width:0,color:"#000000"}}:{}),
    ...(local?.typography?.shadow===null?{shadow:{x:0,y:0,blur:0,color:"#000000",opacity:0}}:{}),
  };
  const motion = resolveWebChoiceOptionMotion(object,target,scope,skin.motion.duration);
  const choiceStages = Object.fromEntries(parts.phases.map(phase=>[phase,motion[phase]?visualMotionCue(motion[phase]!):null]));
  const entranceOffset = choiceStages.entrance ? webChoiceOptionEntranceOffset(object,webChoiceOptionMotion(object,scope),index,count) : undefined;
  const profile = parts.states && parts.stateKeys.length && target==="choice" ? resolveWebChoiceOptionButtonStateMotion(object.choiceButtonStateMotion,object.choiceOptionButtonStates,scope) : undefined;
  const stateRows = Object.fromEntries(parts.stateKeys.flatMap(key=>{
    const row=profile?.states[key];
    return row?[[key,row] as const]:[];
  }));
  const value: WebReadingObject = {
    ...(parts.look && look.appearance?{appearance:look.appearance}:{}),
    ...(parts.look && Object.keys(typography).length?{typography}:{}),
    ...(parts.number && target==="choiceNumber" && look.number?{number:look.number}:{}),
    ...(profile && Object.keys(stateRows).length?{choiceButtonStateMotion:{...profile,states:stateRows}}:{}),
  };
  if (!Object.keys(value).length && !Object.keys(choiceStages).length) throw Error("当前选项没有所选类别的设置可保存。");
  const preset: WebReadingObjectPreset = structuredClone({id:`reading_${crypto.randomUUID().replaceAll("-", "")}`,name:name.trim(),target,object:value,choiceStages,...(entranceOffset!==undefined?{choiceEntranceOffset:entranceOffset}:{})});
  if (!isWebReadingObjectPresets([preset])) throw Error("组合参数无效，请检查名称、阶段和时长。");
  return preset;
}

export function applyChoiceCombination(skin: WebPlayerSkin, target: ChoiceCombinationTarget, scope: WebChoiceOptionScope, preset: WebReadingObjectPreset, parts: ChoiceCombinationParts): WebPlayerSkin {
  if (preset.target!==target || !preset.choiceStages) throw Error("请选择与当前对象匹配的组合。");
  const object = skin.readingObjects?.[target] ?? {}, key = webChoiceOptionScopeKey(scope);
  let next = object;
  const {appearance,typography,number,choiceButtonStateMotion:states} = preset.object;
  if (parts.look && (appearance || typography) || parts.number && number) {
    const prior=object.choiceOptionLooks?.find(row=>webChoiceOptionScopeKey(row)===key) ?? scope;
    const patch=borrowChoiceOptionLook(prior,preset.object,parts.look?DEFAULT_WEB_READING_STYLE_SELECTION:{parts:[],states:[]},parts.number);
    if (JSON.stringify(patch)!==JSON.stringify(prior)) next={...next,choiceOptionLooks:replaceChoiceOptionLook(object.choiceOptionLooks,scope,patch)};
  }
  const priorMotion=webChoiceOptionMotion(object,scope),priorPhases=priorMotion?.phases ?? {};
  const stages=parts.phases.filter(phase=>Object.hasOwn(preset.choiceStages!,phase));
  if (stages.length) {
    const phases={...priorPhases,...Object.fromEntries(stages.map(phase=>[phase,preset.choiceStages![phase]]))};
    const timingSelected=stages.includes("entrance") && preset.choiceEntranceOffset!==undefined;
    const fixed=timingSelected ? parts.entranceTiming==="source" : undefined;
    const offset=fixed ? preset.choiceEntranceOffset : undefined;
    const timingChanged=timingSelected && (fixed!==!!priorMotion?.absoluteEntrance || (offset ?? 0)!==(priorMotion?.entranceOffset ?? 0));
    if (timingChanged || JSON.stringify(phases)!==JSON.stringify(priorPhases)) next={...next,choiceOptionMotions:replaceChoiceOptionMotion(object.choiceOptionMotions,scope,phases,fixed,offset)};
  }
  if (target==="choice" && parts.states && states) {
    const prior=object.choiceOptionButtonStates?.find(row=>webChoiceOptionScopeKey(row)===key) ?? {...scope,states:{}};
    const selected=parts.stateKeys.filter(key=>Object.hasOwn(states.states,key));
    const patch=borrowChoiceButtonStates(prior,states,selected,parts.stateMode,parts.statePriority);
    if (JSON.stringify(patch)!==JSON.stringify(prior)) next={...next,choiceOptionButtonStates:replaceChoiceButtonStates(object.choiceOptionButtonStates,scope,patch)};
  }
  if (next===object) return skin;
  const {libraryOnly:_library,...active}=skin;
  return {...active,readingObjects:{...skin.readingObjects,[target]:next}};
}
