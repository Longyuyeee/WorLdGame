import type { JsonObject } from "./types";
import { isWebChoiceBranchMotions,type WebChoiceBranchMotion } from "./web-choice-ensembles";
import type { WebLayoutComponent } from "./web-player-layout";
import { isWebLayoutComponentAppearance, type WebLayoutComponentAppearance, type WebLayoutComponentFont } from "./web-layout-component-appearance";
import { defaultWebLayoutMotionCue, isWebLayoutComponentMotion, webLayoutMotionCycleDuration, type WebLayoutComponentMotion, type WebLayoutMotionPhase, type WebLayoutMotionCue } from "./web-layout-component-motion";
import { isWebReadingRhythm, isWebReadingTextMotion, isWebReadingEmphasis, type WebReadingRhythm, type WebReadingTextMotion, type WebReadingEmphasisRule } from "./web-reading-text-effects";

export type WebReadingObjectTarget = "dialogue" | "text" | "name" | "indicator" | "choicePrompt" | "choice" | "choiceNumber";
export const WEB_READING_OBJECT_LABELS = { dialogue: "对白窗体", text: "正文", name: "姓名框", indicator: "继续提示", choicePrompt: "选项提示", choice: "选项按钮", choiceNumber: "选项编号" } as const;
export const webReadingObjectIsChoice = (target: WebReadingObjectTarget) => target === "choice" || target === "choicePrompt" || target === "choiceNumber";
export const WEB_READING_NATIVE_MOTION_PHASES = ["entrance", "emphasis", "exit"] as const;
export type WebReadingNativeMotionTarget = "dialogue" | "name" | "indicator" | "choicePrompt" | "choiceNumber";
export const webReadingObjectHasNativeMotion = (target: WebReadingObjectTarget): target is WebReadingNativeMotionTarget => ["dialogue", "name", "indicator", "choicePrompt", "choiceNumber"].includes(target);
export const webReadingObjectHasReadingTiming = (target: WebReadingObjectTarget) => ["dialogue", "name", "indicator"].includes(target);
export const webReadingObjectHasChoiceTiming = (target: WebReadingObjectTarget) => target === "choicePrompt" || target === "choiceNumber";
export const WEB_CHOICE_MOTION_WHEN = { appear: "分支出现后", engaged: "悬停或键盘焦点", hover: "鼠标悬停时", focus: "键盘焦点时", current: "当前高亮项" } as const;
export interface WebChoiceMotionTiming extends JsonObject {
  readonly when: keyof typeof WEB_CHOICE_MOTION_WHEN;
  readonly replay: "once" | "each";
  readonly stop: "unmatch" | "keep";
  readonly retrigger: "restart" | "ignore";
}
export const DEFAULT_WEB_CHOICE_MOTION_TIMING: WebChoiceMotionTiming = { when: "engaged", replay: "each", stop: "unmatch", retrigger: "restart" };
export function isWebChoiceMotionTiming(value: unknown): value is WebChoiceMotionTiming {
  return exact(value, ["when", "replay", "stop", "retrigger"]) && typeof value.when === "string" && Object.hasOwn(WEB_CHOICE_MOTION_WHEN, value.when) && ["once", "each"].includes(String(value.replay)) && ["unmatch", "keep"].includes(String(value.stop)) && ["restart", "ignore"].includes(String(value.retrigger));
}
export const WEB_READING_MOTION_WHEN = { appear: "对象出现后", "text-ready": "全文显示后", "page-read": "本段已读到底后", auto: "自动阅读开启时" } as const;
export const WEB_READING_MOTION_CONTEXT = { any:"全部台词", first:"本轮首次阅读", continuation:"同角色／旁白续句", "speaker-change":"换到角色对白", narration:"从对白转入旁白" } as const;
export type WebReadingMotionContext=Exclude<keyof typeof WEB_READING_MOTION_CONTEXT,"any">;
export const WEB_READING_MOTION_UNTIL = { condition:"沿用条件与停止规则", "next-line":"进入下一句", "speaker-change":"说话人改变或离开阅读", "text-ready":"全文显示完成", "page-read":"本段读到底" } as const;
export function webReadingMotionContextMatches(context:keyof typeof WEB_READING_MOTION_CONTEXT|undefined,actual:WebReadingMotionContext){return !context || context==="any" || context===actual;}
export function webReadingMotionUntilAllowed(when:WebReadingMotionTiming["when"],until:WebReadingMotionTiming["until"]){return !(until==="text-ready" && (when==="text-ready" || when==="page-read") || until==="page-read" && when==="page-read");}
export const WEB_READING_MOTION_REPLAY = { speaker:"每个连续说话区间触发一次", once: "本次对象出现只触发一次", line: "每句满足时触发一次", each: "每次重新满足都触发" } as const;
export interface WebReadingMotionTiming extends JsonObject {
  readonly when: keyof typeof WEB_READING_MOTION_WHEN;
  readonly replay: keyof typeof WEB_READING_MOTION_REPLAY;
  readonly context?:keyof typeof WEB_READING_MOTION_CONTEXT;
  readonly until?:keyof typeof WEB_READING_MOTION_UNTIL;
  readonly stop: "unmatch" | "keep";
  readonly retrigger: "restart" | "ignore";
}
export const DEFAULT_WEB_READING_MOTION_TIMING: WebReadingMotionTiming = { when: "appear", replay: "once", stop: "unmatch", retrigger: "restart" };
export function isWebReadingMotionTiming(value: unknown): value is WebReadingMotionTiming {
  return exact(value, ["when", "replay", "stop", "retrigger",...(record(value) && Object.hasOwn(value,"context")?["context"]:[]),...(record(value) && Object.hasOwn(value,"until")?["until"]:[])]) && (!Object.hasOwn(value,"context") || typeof value.context==="string" && Object.hasOwn(WEB_READING_MOTION_CONTEXT,value.context)) && (!Object.hasOwn(value,"until") || typeof value.until==="string" && Object.hasOwn(WEB_READING_MOTION_UNTIL,value.until)) && webReadingMotionUntilAllowed(value.when as WebReadingMotionTiming["when"],value.until as WebReadingMotionTiming["until"]) && typeof value.when === "string" && Object.hasOwn(WEB_READING_MOTION_WHEN, value.when) && typeof value.replay === "string" && Object.hasOwn(WEB_READING_MOTION_REPLAY, value.replay) && ["unmatch", "keep"].includes(String(value.stop)) && ["restart", "ignore"].includes(String(value.retrigger));
}
/** Native containers follow their own visibility lifecycle, without variable/button triggers. */
export function isWebReadingNativeMotion(value: unknown): value is WebLayoutComponentMotion {
  return isWebLayoutComponentMotion(value, false) && Object.entries(value).every(([phase, raw]) => {
    const cue = raw as WebLayoutMotionCue;
    return WEB_READING_NATIVE_MOTION_PHASES.includes(phase as typeof WEB_READING_NATIVE_MOTION_PHASES[number]) &&
    !["condition", "stopOn", "retrigger"].some(key => Object.hasOwn(cue, key)) &&
    (!Object.hasOwn(cue, "trigger") || cue.trigger === "appear") &&
    webLayoutMotionCycleDuration(cue, phase as WebLayoutMotionPhase) <= 5000;
  });
}
export const WEB_CHOICE_EFFECT_STATES = { hover: "悬停", focus: "焦点", current: "当前高亮", idle: "空闲" } as const;
export type WebChoiceEffectState = keyof typeof WEB_CHOICE_EFFECT_STATES;
export type WebChoiceActiveState = Exclude<WebChoiceEffectState, "idle">;
export interface WebChoiceStateEffect extends JsonObject {
  readonly enabled: boolean;
  readonly cue?: WebLayoutMotionCue;
  readonly replay: "once" | "each";
  readonly retrigger: "restart" | "ignore";
}
export interface WebChoiceStateMotion extends JsonObject {
  readonly enabled: boolean;
  readonly priority: readonly WebChoiceActiveState[];
  readonly states: { readonly hover?: WebChoiceStateEffect; readonly focus?: WebChoiceStateEffect; readonly current?: WebChoiceStateEffect; readonly idle?: WebChoiceStateEffect };
}
export interface WebChoiceOptionScope extends JsonObject { readonly sceneId: string; readonly choiceId: string; readonly optionId: string; }
export interface WebChoiceOptionStateOverride extends WebChoiceOptionScope {
  readonly enabled?: boolean;
  readonly priority?: readonly WebChoiceActiveState[];
  readonly states: WebChoiceStateMotion["states"];
}
export const WEB_CHOICE_OPTION_OVERRIDE_LIMIT = 256;
export const WEB_CHOICE_OPTION_MOTION_PHASES = ["entrance", "click", "exit"] as const;
export type WebChoiceOptionMotionPhase = typeof WEB_CHOICE_OPTION_MOTION_PHASES[number];
/** Missing stages inherit live uniform settings; null deliberately disables just this stage. */
export interface WebChoiceOptionMotion extends WebChoiceOptionScope {
  readonly absoluteEntrance?:true;
  readonly entranceOffset?: number;
  readonly phases: { readonly entrance?: WebLayoutMotionCue | null; readonly click?: WebLayoutMotionCue | null; readonly exit?: WebLayoutMotionCue | null };
}
function isWebChoiceOptionPhases(value: unknown, target: WebReadingObjectTarget): boolean {
  return (target === "choice" || target === "choiceNumber") && record(value) && Object.entries(value).every(([phase,cue])=>
    WEB_CHOICE_OPTION_MOTION_PHASES.includes(phase as WebChoiceOptionMotionPhase) && (target === "choice" || phase !== "click") &&
    (cue === null || isWebLayoutComponentMotion({[phase]:cue},target === "choice") &&
      !["condition","stopOn","retrigger","trigger"].some(key=>Object.hasOwn(cue as object,key)) &&
      webLayoutMotionCycleDuration(cue as WebLayoutMotionCue,phase as WebLayoutMotionPhase)<=5000));
}
export function isWebChoiceOptionMotions(value: unknown, target: WebReadingObjectTarget): value is readonly WebChoiceOptionMotion[] {
  return ["choice", "choiceNumber"].includes(target) && Array.isArray(value) && value.length <= WEB_CHOICE_OPTION_OVERRIDE_LIMIT && new Set(value.map(row => record(row) ? JSON.stringify([row.sceneId,row.choiceId,row.optionId]) : "")).size === value.length && value.every(row =>
    exact(row,["sceneId","choiceId","optionId","phases",...(record(row) && Object.hasOwn(row,"absoluteEntrance")?["absoluteEntrance"]:[]),...(record(row) && Object.hasOwn(row,"entranceOffset")?["entranceOffset"]:[])]) && [row.sceneId,row.choiceId,row.optionId].every(id=>typeof id === "string" && id.trim().length>0 && id.length<=256 && !/[\u0000-\u001f]/u.test(id)) && record(row.phases) && (!Object.hasOwn(row,"absoluteEntrance") || row.absoluteEntrance === true && Object.hasOwn(row.phases,"entrance")) &&
    (!Object.hasOwn(row,"entranceOffset") || row.absoluteEntrance === true && record(row.phases.entrance) && integer(row.entranceOffset,0,1200)) &&
    Object.keys(row.phases).length>0 && isWebChoiceOptionPhases(row.phases,target));
}
export function webChoiceOptionMotion(object: WebReadingObject | undefined, scope: WebChoiceOptionScope | undefined): WebChoiceOptionMotion | undefined {
  return scope ? object?.choiceOptionMotions?.find(row=>webChoiceOptionScopeKey(row) === webChoiceOptionScopeKey(scope)) : undefined;
}
export function resolveWebChoiceOptionMotion(object: WebReadingObject | undefined, target: "choice" | "choiceNumber", scope: WebChoiceOptionScope | undefined, duration=320): WebLayoutComponentMotion {
  const legacy: WebLayoutComponentMotion = object?.entrance === "none" ? {} : {entrance:{...defaultWebLayoutMotionCue("entrance","custom"),duration:object?.duration ?? duration,custom:{path:"once",tracks:{opacity:{from:0,to:100},...(object?.entrance === "rise"?{y:{from:object.distance ?? 24,to:0}}:{}),...(object?.entrance === "scale"?{scale:{from:94,to:100}}:{})}}}};
  const motion: { -readonly [K in keyof WebLayoutComponentMotion]: WebLayoutComponentMotion[K] } = target === "choice" ? {...legacy,...object?.feedback} : {...(object?.motion ?? legacy)};
  const local=webChoiceOptionMotion(object,scope);
  if(local)for(const phase of WEB_CHOICE_OPTION_MOTION_PHASES)if(Object.hasOwn(local.phases,phase)){const cue=local.phases[phase];if(cue)motion[phase]=cue;else delete motion[phase];}
  return motion;
}
export function webChoiceBranchMotion(object:WebReadingObject|undefined,scope:{readonly sceneId:string;readonly choiceId:string}|undefined):WebChoiceBranchMotion|undefined {return scope?object?.choiceBranchMotions?.find(row=>row.sceneId===scope.sceneId && row.choiceId===scope.choiceId):undefined;}
export function resolveWebChoicePromptMotion(object:WebReadingObject|undefined,scope:{readonly sceneId:string;readonly choiceId:string}|undefined,duration=320):WebLayoutComponentMotion {
  const motion={...(object?.motion ?? (object?.entrance?resolveWebChoiceOptionMotion(object,"choiceNumber",undefined,duration):{}))},local=webChoiceBranchMotion(object,scope);
  if(local)for(const phase of ["entrance","exit"] as const)if(Object.hasOwn(local.phases,phase)){const cue=local.phases[phase];if(cue)motion[phase]=cue;else delete motion[phase];}return motion;
}
export const webChoiceOptionScopeKey = (scope: WebChoiceOptionScope) => JSON.stringify([scope.sceneId, scope.choiceId, scope.optionId]);
export function isWebChoiceOptionStateOverrides(value: unknown): value is readonly WebChoiceOptionStateOverride[] {
  return Array.isArray(value) && value.length <= WEB_CHOICE_OPTION_OVERRIDE_LIMIT && new Set(value.map(row => record(row) ? JSON.stringify([row.sceneId, row.choiceId, row.optionId]) : "")).size === value.length && value.every(row => {
    if (!record(row) || !exact(row, ["sceneId", "choiceId", "optionId", "states", ...["enabled", "priority"].filter(key => Object.hasOwn(row, key))]) || ![row.sceneId, row.choiceId, row.optionId].every(id => typeof id === "string" && id.trim().length > 0 && id.length <= 256 && !/[\u0000-\u001f]/u.test(id)) || !record(row.states)) return false;
    return (Object.keys(row.states).length > 0 || Object.hasOwn(row, "enabled") || Object.hasOwn(row, "priority")) && isWebChoiceStateMotion({ enabled: Object.hasOwn(row, "enabled") ? row.enabled : false, priority: Object.hasOwn(row, "priority") ? row.priority : ["hover", "focus", "current"], states: row.states });
  });
}
/** Stable source identity, independent of displayed label, translation or option order. */
export function resolveWebChoiceOptionStateMotion(base: WebChoiceStateMotion | undefined, overrides: readonly WebChoiceOptionStateOverride[] | undefined, scope: WebChoiceOptionScope | undefined): WebChoiceStateMotion | undefined {
  const row = scope && overrides?.find(value => webChoiceOptionScopeKey(value) === webChoiceOptionScopeKey(scope));
  return row ? { enabled: row.enabled ?? base?.enabled ?? false, priority: row.priority ?? base?.priority ?? ["hover", "focus", "current"], states: { ...base?.states, ...row.states } } : base;
}
export const defaultWebChoiceStateMotion = (): WebChoiceStateMotion => ({ enabled: true, priority: ["hover", "focus", "current"], states: {} });
export function isWebChoiceStateEffect(value: unknown): value is WebChoiceStateEffect {
  return record(value) && exact(value, ["enabled", "replay", "retrigger", ...(Object.hasOwn(value, "cue") ? ["cue"] : [])]) && typeof value.enabled === "boolean" && ["once", "each"].includes(String(value.replay)) && ["restart", "ignore"].includes(String(value.retrigger)) && (!Object.hasOwn(value, "cue") || isWebReadingNativeMotion({ emphasis: value.cue }));
}
export function isWebChoiceStateMotion(value: unknown): value is WebChoiceStateMotion {
  return exact(value, ["enabled", "priority", "states"]) && typeof value.enabled === "boolean" && Array.isArray(value.priority) && value.priority.length === 3 && new Set(value.priority).size === 3 && value.priority.every(key => ["hover", "focus", "current"].includes(key)) && record(value.states) && Object.entries(value.states).every(([key, row]) => Object.hasOwn(WEB_CHOICE_EFFECT_STATES, key) && isWebChoiceStateEffect(row));
}
/** A single winning state per real object; enabled empty effects deliberately mean static. */
export function resolveWebChoiceStateMotion(profile: WebChoiceStateMotion | undefined, interaction: { hovered: number | null; focused: number | null; current: number | null }, index?: number): { state: WebChoiceEffectState; owner: number; row: WebChoiceStateEffect } | null {
  if (!profile?.enabled) return null;
  const owners = { hover: interaction.hovered, focus: interaction.focused, current: interaction.current };
  for (const state of profile.priority) {
    const owner = owners[state], row = profile.states[state];
    if (row?.enabled && owner !== null && (index === undefined || index === owner)) return { state, owner, row };
  }
  const row = profile.states.idle;
  return row?.enabled ? { state: "idle", owner: index ?? -1, row } : null;
}
export const WEB_CHOICE_BUTTON_EFFECT_STATES = { hover:"悬停",focus:"焦点",pressed:"按下",current:"当前高亮",disabled:"禁用",idle:"空闲" } as const;
export type WebChoiceButtonEffectState = keyof typeof WEB_CHOICE_BUTTON_EFFECT_STATES;
export type WebChoiceButtonActiveState = Exclude<WebChoiceButtonEffectState,"idle">;
export interface WebChoiceButtonStateMotion extends JsonObject {
  readonly enabled:boolean;
  readonly priority:readonly WebChoiceButtonActiveState[];
  readonly states:Partial<Record<WebChoiceButtonEffectState,WebChoiceStateEffect>>;
}
export interface WebChoiceOptionButtonState extends WebChoiceOptionScope {
  readonly enabled?:boolean;
  readonly priority?:readonly WebChoiceButtonActiveState[];
  readonly states:WebChoiceButtonStateMotion["states"];
}
export const defaultWebChoiceButtonStateMotion=():WebChoiceButtonStateMotion=>({enabled:true,priority:["disabled","pressed","hover","focus","current"],states:{}});
export function isWebChoiceButtonStateMotion(value:unknown):value is WebChoiceButtonStateMotion {
  return exact(value,["enabled","priority","states"]) && typeof value.enabled === "boolean" && Array.isArray(value.priority) && value.priority.length === 5 && new Set(value.priority).size === 5 && value.priority.every(key=>["disabled","pressed","hover","focus","current"].includes(key)) && record(value.states) && Object.entries(value.states).every(([key,row])=>Object.hasOwn(WEB_CHOICE_BUTTON_EFFECT_STATES,key) && isWebChoiceStateEffect(row));
}
export function isWebChoiceOptionButtonStates(value:unknown):value is readonly WebChoiceOptionButtonState[] {
  return Array.isArray(value) && value.length<=WEB_CHOICE_OPTION_OVERRIDE_LIMIT && new Set(value.map(row=>record(row)?JSON.stringify([row.sceneId,row.choiceId,row.optionId]):"")).size === value.length && value.every(row=>record(row) && exact(row,["sceneId","choiceId","optionId","states",...["enabled","priority"].filter(key=>Object.hasOwn(row,key))]) && [row.sceneId,row.choiceId,row.optionId].every(id=>typeof id === "string" && id.trim().length>0 && id.length<=256 && !/[\u0000-\u001f]/u.test(id)) && record(row.states) && (Object.keys(row.states).length>0 || Object.hasOwn(row,"enabled") || Object.hasOwn(row,"priority")) && isWebChoiceButtonStateMotion({enabled:Object.hasOwn(row,"enabled")?row.enabled:false,priority:Object.hasOwn(row,"priority")?row.priority:defaultWebChoiceButtonStateMotion().priority,states:row.states}));
}
export function resolveWebChoiceOptionButtonStateMotion(base:WebChoiceButtonStateMotion|undefined,overrides:readonly WebChoiceOptionButtonState[]|undefined,scope:WebChoiceOptionScope|undefined):WebChoiceButtonStateMotion|undefined {
  const row=scope && overrides?.find(value=>webChoiceOptionScopeKey(value)===webChoiceOptionScopeKey(scope));
  return row?{enabled:row.enabled ?? base?.enabled ?? false,priority:row.priority ?? base?.priority ?? defaultWebChoiceButtonStateMotion().priority,states:{...base?.states,...row.states}}:base;
}
/** Disabled buttons only compete with their disabled/idle effects, never hover or current. */
export function resolveWebChoiceButtonStateMotion(profile:WebChoiceButtonStateMotion|undefined,interaction:{hovered:number|null;focused:number|null;current:number|null;pressed?:number|null},index:number,disabled=false):{state:WebChoiceButtonEffectState;owner:number;row:WebChoiceStateEffect}|null {
  if(!profile?.enabled)return null;
  const owners={hover:interaction.hovered,focus:interaction.focused,current:interaction.current,pressed:interaction.pressed ?? null,disabled:disabled?index:null};
  for(const state of profile.priority){const row=profile.states[state];if(row?.enabled && owners[state]===index && (!disabled || state === "disabled"))return {state,owner:index,row};}
  const row=profile.states.idle;return row?.enabled?{state:"idle",owner:index,row}:null;
}
export interface WebReadingNumber extends JsonObject { readonly display: "inherit" | "show" | "hide"; readonly format: "decimal" | "padded" | "letters"; readonly size: number; readonly gap: number; readonly side: "start" | "end"; }
export interface WebReadingIndicator extends JsonObject { readonly visible: boolean; readonly symbol: string; readonly label: string; readonly revealingLabel: string; readonly unreadLabel: string; readonly autoLabel: string; readonly motion: "none" | "blink" | "bounce"; readonly period: number; readonly align: "start" | "center" | "end"; }
export const DEFAULT_WEB_READING_NUMBER: WebReadingNumber = { display: "inherit", format: "decimal", size: 34, gap: 16, side: "start" };
/** Sparse property overrides, separate from state-motion bindings. Null decorations explicitly disable them. */
export interface WebChoiceOptionLook extends WebChoiceOptionScope {
  readonly appearance?: WebLayoutComponentAppearance;
  readonly typography?: { readonly stroke?: NonNullable<WebReadingTypography["stroke"]> | null; readonly shadow?: NonNullable<WebReadingTypography["shadow"]> | null };
  readonly number?: Partial<Pick<WebReadingNumber,"display"|"format"|"size"|"gap"|"side">>;
}
export function isWebChoiceOptionLooks(value: unknown, target: WebReadingObjectTarget): value is readonly WebChoiceOptionLook[] {
  return ["choice", "choiceNumber"].includes(target) && Array.isArray(value) && value.length <= WEB_CHOICE_OPTION_OVERRIDE_LIMIT && new Set(value.map(row => record(row) ? JSON.stringify([row.sceneId,row.choiceId,row.optionId]) : "")).size === value.length && value.every(row => {
    if (!record(row) || !exact(row,["sceneId","choiceId","optionId",...["appearance","typography","number"].filter(key=>Object.hasOwn(row,key))]) || ![row.sceneId,row.choiceId,row.optionId].every(id=>typeof id === "string" && id.trim().length>0 && id.length<=256 && !/[\u0000-\u001f]/u.test(id))) return false;
    let count = 0;
    if (Object.hasOwn(row,"appearance")) {
      if (!isWebLayoutComponentAppearance(row.appearance,target === "choice") || !Object.keys(row.appearance).length || Object.values(row.appearance).some(style=>!Object.keys(style as object).length)) return false;
      count += Object.values(row.appearance).length;
    }
    if (Object.hasOwn(row,"typography")) {
      if (!record(row.typography) || !Object.keys(row.typography).length || !Object.entries(row.typography).every(([key,field])=>["stroke","shadow"].includes(key) && (field === null || isWebReadingTypography({[key]:field})))) return false;
      count += Object.keys(row.typography).length;
    }
    if (Object.hasOwn(row,"number")) {
      if (target !== "choiceNumber" || !record(row.number) || !Object.keys(row.number).length || !isWebReadingObject({number:{...DEFAULT_WEB_READING_NUMBER,...row.number}},"choiceNumber")) return false;
      count += Object.keys(row.number).length;
    }
    return count>0;
  });
}
export function resolveWebChoiceOptionLook(object: WebReadingObject | undefined, scope: WebChoiceOptionScope | undefined): WebReadingObject | undefined {
  const patch = scope && object?.choiceOptionLooks?.find(row=>webChoiceOptionScopeKey(row) === webChoiceOptionScopeKey(scope));
  if (!patch) return object;
  const next = {...object};
  if (patch.appearance) next.appearance = Object.fromEntries([...new Set([...Object.keys(object?.appearance ?? {}),...Object.keys(patch.appearance)])].map(state=>{const key=state as "normal"|"hover"|"selected"|"pressed"|"disabled";return [state,{...object?.appearance?.[key],...patch.appearance?.[key]}];}));
  if (patch.typography) { const typography={...object?.typography}; for(const key of ["stroke","shadow"] as const) if(Object.hasOwn(patch.typography,key)){if(patch.typography[key] === null) delete typography[key];else Object.assign(typography,{[key]:patch.typography[key]});} next.typography=typography; }
  if (patch.number) next.number={...DEFAULT_WEB_READING_NUMBER,...object?.number,...patch.number};
  return next;
}
export const DEFAULT_WEB_READING_INDICATOR: WebReadingIndicator = { visible: true, symbol: "▸", label: "点击继续", revealingLabel: "点击显示全文", unreadLabel: "向下阅读本段", autoLabel: "自动阅读中 · 点按切回手动", motion: "none", period: 1200, align: "end" };
export interface WebReadingTypography extends JsonObject {
  readonly stroke?: { readonly width: number; readonly color: string };
  readonly shadow?: { readonly x: number; readonly y: number; readonly blur: number; readonly color: string; readonly opacity: number };
}
export interface WebReadingReveal extends JsonObject {
  readonly effect: "instant" | "typewriter" | "fade" | "rise" | "custom";
  readonly interval: number;
  readonly duration: number;
  readonly rhythm?: WebReadingRhythm;
  readonly group?: keyof typeof WEB_READING_REVEAL_GROUPS;
  readonly order?: keyof typeof WEB_READING_REVEAL_ORDERS;
  readonly groupInterval?: number;
  readonly phrases?: readonly WebReadingRevealPhrase[];
  readonly x?: number;
  readonly y?: number;
  readonly scale?: number;
  readonly rotate?: number;
  readonly blur?: number;
  readonly arrivalOpacity?: number;
  readonly arrivalOrigin?: keyof typeof WEB_READING_REVEAL_ORIGINS;
  readonly easing?: keyof typeof WEB_READING_REVEAL_EASINGS;
}
export const WEB_READING_REVEAL_EASINGS = { linear: "匀速", "ease-out": "柔和减速", "ease-in-out": "先慢后快再慢", "cubic-bezier(0.22,1,0.36,1)": "轻快落定", "cubic-bezier(0.34,1.56,0.64,1)": "轻弹落定" } as const;
export const WEB_READING_REVEAL_ORIGINS = {
  baseline: "字形重心", center: "正中", left: "左侧", right: "右侧", top: "顶部", bottom: "底部",
} as const;
export interface WebReadingTextEntrance extends JsonObject {
  readonly delay: number;
  readonly duration: number;
  readonly opacity: number;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotate: number;
  readonly blur: number;
  readonly easing: keyof typeof WEB_READING_REVEAL_EASINGS;
}
export const WEB_READING_TEXT_ENTRANCE_RANGES = {
  delay: [0, 2400], duration: [100, 2000], opacity: [0, 100], x: [-80, 80], y: [-80, 80],
  scale: [50, 150], rotate: [-30, 30], blur: [0, 16],
} as const;
export const DEFAULT_WEB_READING_REVEAL_TRANSFORM = {
  x: 0, y: 12, scale: 100, rotate: 0, blur: 0, arrivalOpacity: 0, arrivalOrigin: "baseline", easing: "ease-out",
} as const;
export const WEB_READING_REVEAL_GROUPS = { character: "逐字", word: "按词", sentence: "按句" } as const;
export const WEB_READING_REVEAL_ORDERS = { forward: "从前往后", reverse: "从后往前", center: "从中间展开", edges: "从两端汇入", together: "同时出现" } as const;
export const WEB_READING_EXIT_ORDERS = { forward: "正序退出", reverse: "倒序退出", center: "从中间退出", edges: "从两端退出", together: "同时退出" } as const;
export const WEB_READING_SEQUENCE_CURVES = { linear: "均匀节奏", accelerate: "逐渐加快", decelerate: "逐渐放慢" } as const;
export interface WebReadingSequencePause extends JsonObject { readonly after: number; readonly duration: number; }
export interface WebReadingSegmentWeightPoint extends JsonObject { readonly at: number; readonly weight: number; }
export const WEB_READING_PROFILE_INTERPOLATIONS = { linear: "线性过渡", smooth: "平滑过渡", "ease-in": "先慢后快过渡", "ease-out": "先快后慢过渡", "step-end": "到下一点再切换", "step-start": "离开节点即切换" } as const;
export type WebReadingProfileInterpolation = keyof typeof WEB_READING_PROFILE_INTERPOLATIONS;
export interface WebReadingSequenceSegment extends JsonObject { readonly from: number; readonly to: number; readonly speed: number; readonly profile?: readonly WebReadingSegmentWeightPoint[]; readonly profileInterpolation?: WebReadingProfileInterpolation; }
export interface WebReadingSequence extends JsonObject { readonly curve: keyof typeof WEB_READING_SEQUENCE_CURVES; readonly batchSize: number; readonly batchPause: number; readonly pauses?: readonly WebReadingSequencePause[]; readonly segments?: readonly WebReadingSequenceSegment[]; }
export const DEFAULT_WEB_READING_SEQUENCE: WebReadingSequence = { curve: "linear", batchSize: 1, batchPause: 0 };
export interface WebReadingPartExit extends JsonObject {
  readonly effect: "instant" | "fade" | "custom";
  readonly hold: number; readonly duration: number; readonly stagger: number;
  readonly x: number; readonly y: number; readonly scale: number; readonly rotate: number; readonly blur: number;
  readonly easing: NonNullable<WebReadingReveal["easing"]>;
  readonly order?: keyof typeof WEB_READING_EXIT_ORDERS;
  readonly sequence?: WebReadingSequence;
}
export const DEFAULT_WEB_READING_PART_EXIT: WebReadingPartExit = { effect: "fade", hold: 1200, duration: 450, stagger: 0, x: 0, y: -12, scale: 100, rotate: 0, blur: 0, easing: "ease-out" };
export interface WebReadingRevealPartStyle extends JsonObject {
  readonly effect?: WebReadingReveal["effect"];
  readonly duration?: number; readonly stagger?: number; readonly delay?: number;
  readonly glyphOrder?: keyof typeof WEB_READING_REVEAL_ORDERS;
  readonly sequence?: WebReadingSequence;
  readonly at?: number;
  readonly x?: number; readonly y?: number; readonly scale?: number; readonly rotate?: number; readonly blur?: number;
  readonly arrivalOpacity?: number; readonly arrivalOrigin?: NonNullable<WebReadingReveal["arrivalOrigin"]>;
  readonly easing?: NonNullable<WebReadingReveal["easing"]>;
  readonly color?: string; readonly bold?: boolean; readonly underline?: boolean;
  readonly font?: Exclude<WebLayoutComponentFont, "inherit">;
  readonly fontScale?: number;
  readonly letterSpacing?: number;
  readonly background?: string;
  readonly stroke?: NonNullable<WebReadingTypography["stroke"]> | null;
  readonly shadow?: NonNullable<WebReadingTypography["shadow"]> | null;
  readonly textMotion?: WebReadingTextMotion;
  readonly exit?: WebReadingPartExit;
}
export interface WebReadingRevealPart extends JsonObject { readonly text: string; readonly value?: WebReadingRevealPartStyle; }
export interface WebReadingRevealPhrase extends JsonObject {
  readonly id: string; readonly enabled: boolean; readonly match: "first" | "all"; readonly parts: readonly WebReadingRevealPart[];
}
export interface WebReadingStagger extends JsonObject { readonly enabled: boolean; readonly delay: number; readonly order: "forward" | "reverse"; }
export interface WebReadingObject extends JsonObject {
  readonly appearance?: WebLayoutComponentAppearance;
  readonly entrance?: "none" | "fade" | "rise" | "scale";
  readonly duration?: number;
  readonly distance?: number;
  readonly typography?: WebReadingTypography;
  readonly reveal?: WebReadingReveal;
  readonly textEntrance?: WebReadingTextEntrance;
  readonly stagger?: WebReadingStagger;
  readonly prompt?: { readonly visible: boolean };
  readonly number?: WebReadingNumber;
  readonly indicator?: WebReadingIndicator;
  readonly feedback?: WebLayoutComponentMotion;
  /** Present (including {}) overrides legacy entrance and indicator animations. */
  readonly motion?: WebLayoutComponentMotion;
  readonly motionTiming?: WebReadingMotionTiming;
  readonly choiceMotionTiming?: WebChoiceMotionTiming;
  readonly choiceStateMotion?: WebChoiceStateMotion;
  readonly choiceOptionStates?: readonly WebChoiceOptionStateOverride[];
  readonly choiceOptionLooks?: readonly WebChoiceOptionLook[];
  readonly choiceOptionMotions?: readonly WebChoiceOptionMotion[];
  readonly choiceBranchMotions?:readonly WebChoiceBranchMotion[];
  readonly choiceButtonStateMotion?: WebChoiceButtonStateMotion;
  readonly choiceOptionButtonStates?: readonly WebChoiceOptionButtonState[];
  readonly emphasis?: readonly WebReadingEmphasisRule[];
  readonly textMotion?: WebReadingTextMotion;
}
export interface WebReadingObjects extends JsonObject {
  readonly dialogue?: WebReadingObject;
  readonly text?: WebReadingObject;
  readonly name?: WebReadingObject;
  readonly choice?: WebReadingObject;
  readonly choicePrompt?: WebReadingObject;
  readonly choiceNumber?: WebReadingObject;
  readonly indicator?: WebReadingObject;
}
export interface WebReadingBaseStyle extends JsonObject {
  readonly position: "bottom" | "middle" | "top"; readonly width: number; readonly opacity: number; readonly radius: number; readonly padding: number; readonly fontSize: number; readonly nameSize: number; readonly lineHeight: number; readonly letterSpacing: number; readonly windowAssetId: string; readonly choiceRadius: number; readonly choiceLayout: "inherit" | "vertical" | "columns";
}
export function isWebReadingBaseStyle(value: unknown): value is WebReadingBaseStyle {
  const number = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  return exact(value, ["position", "width", "opacity", "radius", "padding", "fontSize", "nameSize", "lineHeight", "letterSpacing", "windowAssetId", "choiceRadius", "choiceLayout"]) && typeof value.position === "string" && ["bottom", "middle", "top"].includes(value.position) && number(value.width,60,96) && number(value.opacity,0,100) && number(value.radius,0,40) && number(value.padding,12,40) && number(value.fontSize,16,32) && number(value.nameSize,12,28) && number(value.lineHeight,1.2,2.5) && number(value.letterSpacing,0,.2) && typeof value.windowAssetId === "string" && (value.windowAssetId === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(value.windowAssetId)) && number(value.choiceRadius,0,40) && typeof value.choiceLayout === "string" && ["inherit", "vertical", "columns"].includes(value.choiceLayout);
}
export interface WebReadingObjectPreset extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly target: WebReadingObjectTarget;
  readonly object: WebReadingObject;
  /** Unbound option lifecycle stages. Missing stages leave the destination unchanged. */
  readonly choiceStages?: WebChoiceOptionMotion["phases"];
  readonly choiceEntranceOffset?: number;
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const color = (value: unknown) => typeof value === "string" && /^#[a-f\d]{6}$/iu.test(value);
export function isWebReadingSequence(value: unknown): value is WebReadingSequence {
  return exact(value, ["curve", "batchSize", "batchPause", ...["pauses", "segments"].filter(key => record(value) && Object.hasOwn(value, key))]) && typeof value.curve === "string" && Object.hasOwn(WEB_READING_SEQUENCE_CURVES, value.curve) && integer(value.batchSize, 1, 24) && integer(value.batchPause, 0, 4000) && (!Object.hasOwn(value, "pauses") || isWebReadingSequencePauses(value.pauses)) && (!Object.hasOwn(value, "segments") || isWebReadingSequenceSegments(value.segments));
}
export function isWebReadingSequenceSegments(value: unknown): value is readonly WebReadingSequenceSegment[] {
  return Array.isArray(value) && value.length <= 8 && [...value].every((row, i) => exact(row, ["from", "to", "speed", ...["profile", "profileInterpolation"].filter(key => record(row) && Object.hasOwn(row, key))]) && integer(row.from, 1, 239) && integer(row.to, 2, 240) && Number(row.to) > Number(row.from) && integer(row.speed, 50, 200) && (!Object.hasOwn(row, "profile") || isWebReadingSegmentWeightProfile(row.profile)) && (!Object.hasOwn(row, "profileInterpolation") || Object.hasOwn(row, "profile") && typeof row.profileInterpolation === "string" && Object.hasOwn(WEB_READING_PROFILE_INTERPOLATIONS, row.profileInterpolation)) && (i === 0 || value[i - 1]!.to <= Number(row.from)));
}
export function isWebReadingSegmentWeightProfile(value: unknown): value is readonly WebReadingSegmentWeightPoint[] {
  return Array.isArray(value) && value.length >= 2 && value.length <= 8 && [...value].every((point, i) => exact(point, ["at", "weight"]) && integer(point.at, 0, 1000) && integer(point.weight, 50, 200) && (i === 0 ? point.at === 0 : value[i - 1]!.at < Number(point.at))) && value.at(-1)!.at === 1000;
}
/** Shape positions use tenths of a percent; a one-gap segment samples its midpoint. */
export function webReadingSegmentWeight(segment: WebReadingSequenceSegment, step: number): number {
  const points = segment.profile; if (!points?.length) return 100;
  const at = segment.to - segment.from === 1 ? 500 : Math.max(0, Math.min(1000, (step - segment.from) * 1000 / (segment.to - segment.from - 1)));
  return webReadingProfileWeight(points, at, segment.profileInterpolation);
}
/** Each span uses bounded interpolation; exact node positions always keep their stored weights. */
export function webReadingProfileWeight(points: readonly WebReadingSegmentWeightPoint[], position: number, interpolation: WebReadingProfileInterpolation = "linear"): number {
  if (!points.length) return 100;
  const at = Math.max(0, Math.min(1000, position)), right = points.findIndex(point => point.at >= at); if (right <= 0) return points[0]!.weight;
  const a = points[right - 1]!, b = points[right]!, t = (at - a.at) / (b.at - a.at);
  const progress = interpolation === "smooth" ? t * t * (3 - 2 * t) : interpolation === "ease-in" ? t * t : interpolation === "ease-out" ? 1 - (1 - t) * (1 - t) : interpolation === "step-end" ? t < 1 ? 0 : 1 : interpolation === "step-start" ? t > 0 ? 1 : 0 : t;
  return a.weight + (b.weight - a.weight) * progress;
}
/** Stable comparisons include the shape, independent of JSON property order. */
export function webReadingSegmentSignature(rows: readonly WebReadingSequenceSegment[] | undefined): string {
  return JSON.stringify((rows ?? []).map(row => [row.from, row.to, row.speed, row.profile?.map(point => [point.at, point.weight]) ?? null, row.profile ? row.profileInterpolation ?? "linear" : null]));
}
export function isWebReadingSequencePauses(value: unknown): value is readonly WebReadingSequencePause[] {
  return Array.isArray(value) && value.length <= 12 && [...value].every((row, i) => exact(row, ["after", "duration"]) && integer(row.after, 1, 239) && integer(row.duration, 0, 8000) && (i === 0 || value[i - 1]!.after < Number(row.after)));
}
export function isWebReadingPartExit(value: unknown): value is WebReadingPartExit {
  return exact(value, ["effect", "hold", "duration", "stagger", "x", "y", "scale", "rotate", "blur", "easing", ...["order", "sequence"].filter(key => record(value) && Object.hasOwn(value, key))])
    && ["instant", "fade", "custom"].includes(String(value.effect)) && integer(value.hold, 0, 8000) && integer(value.duration, 100, 1600) && integer(value.stagger, 0, 240)
    && integer(value.x, -80, 80) && integer(value.y, -80, 80) && integer(value.scale, 20, 200) && integer(value.rotate, -90, 90) && integer(value.blur, 0, 16)
    && typeof value.easing === "string" && Object.hasOwn(WEB_READING_REVEAL_EASINGS, value.easing)
    && (!Object.hasOwn(value, "order") || typeof value.order === "string" && Object.hasOwn(WEB_READING_EXIT_ORDERS, value.order)) && (!Object.hasOwn(value, "sequence") || isWebReadingSequence(value.sequence));
}
export function isWebReadingRevealPartStyle(value: unknown): value is WebReadingRevealPartStyle {
  return record(value) && Object.entries(value).every(([key, field]) => {
    if (key === "effect") return typeof field === "string" && ["instant", "typewriter", "fade", "rise", "custom"].includes(field);
    if (key === "duration") return integer(field, 100, 1600);
    if (key === "stagger") return integer(field, 0, 240);
    if (key === "glyphOrder") return typeof field === "string" && Object.hasOwn(WEB_READING_REVEAL_ORDERS, field);
    if (key === "sequence") return isWebReadingSequence(field);
    if (key === "delay") return integer(field, 0, 4000);
    if (key === "at") return integer(field, 0, 24000);
    if (key === "x" || key === "y") return integer(field, -80, 80);
    if (key === "scale") return integer(field, 20, 200);
    if (key === "rotate") return integer(field, -90, 90);
    if (key === "blur") return integer(field, 0, 16);
    if (key === "arrivalOpacity") return integer(field, 0, 100);
    if (key === "arrivalOrigin") return typeof field === "string" && Object.hasOwn(WEB_READING_REVEAL_ORIGINS, field);
    if (key === "easing") return typeof field === "string" && Object.hasOwn(WEB_READING_REVEAL_EASINGS, field);
    if (key === "color") return color(field);
    if (key === "bold" || key === "underline") return typeof field === "boolean";
    if (key === "font") return typeof field === "string" && (["sans", "serif"].includes(field) || /^asset:[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(field));
    if (key === "fontScale") return integer(field, 50, 200);
    if (key === "letterSpacing") return typeof field === "number" && Number.isFinite(field) && field >= -.1 && field <= .5 && Math.abs(field * 100 - Math.round(field * 100)) < 1e-7;
    if (key === "background") return field === "transparent" || color(field);
    if (key === "stroke" || key === "shadow") return field === null || isWebReadingTypography({ [key]: field });
    if (key === "textMotion") return isWebReadingTextMotion(field);
    if (key === "exit") return isWebReadingPartExit(field);
    return false;
  });
}
export function isWebReadingRevealPhrases(value: unknown): value is readonly WebReadingRevealPhrase[] {
  return Array.isArray(value) && value.length <= 12 && new Set(value.map(row => row?.id)).size === value.length && value.every(row => exact(row, ["id", "enabled", "match", "parts"]) && typeof row.id === "string" && /^revealphrase_[A-Za-z0-9_-]{1,80}$/u.test(row.id) && typeof row.enabled === "boolean" && ["first", "all"].includes(String(row.match)) && Array.isArray(row.parts) && row.parts.length >= 1 && row.parts.length <= 24 && row.parts.every(part => record(part) && exact(part, ["text", ...(Object.hasOwn(part, "value") ? ["value"] : [])]) && typeof part.text === "string" && part.text.trim().length > 0 && part.text.length <= 240 && (!Object.hasOwn(part, "value") || isWebReadingRevealPartStyle(part.value))) && row.parts.map(part => part.text).join("").length <= 240);
}
export function isWebReadingTypography(value: unknown): value is WebReadingTypography {
  return record(value) && Object.entries(value).every(([key, field]) => {
    if (key === "stroke") return exact(field, ["width", "color"]) && typeof field.width === "number" && Number.isFinite(field.width) && field.width >= 0 && field.width <= 4 && Math.abs(field.width * 10 - Math.round(field.width * 10)) < 1e-7 && color(field.color);
    if (key === "shadow") return exact(field, ["x", "y", "blur", "color", "opacity"]) && integer(field.x, -12, 12) && integer(field.y, -12, 12) && integer(field.blur, 0, 24) && color(field.color) && integer(field.opacity, 0, 100);
    return false;
  });
}
export function isWebReadingTextEntrance(value: unknown): value is WebReadingTextEntrance {
  return exact(value, [...Object.keys(WEB_READING_TEXT_ENTRANCE_RANGES), "easing"]) &&
    Object.entries(WEB_READING_TEXT_ENTRANCE_RANGES).every(([key, [min, max]]) => integer(value[key], min, max)) &&
    typeof value.easing === "string" && Object.hasOwn(WEB_READING_REVEAL_EASINGS, value.easing);
}
export function isWebReadingObject(value: unknown, target: WebReadingObjectTarget): value is WebReadingObject {
  return record(value) && Object.entries(value).every(([key, field]) => {
    if(key === "choiceBranchMotions")return target === "choicePrompt" && isWebChoiceBranchMotions(field);
    if (key === "appearance") return isWebLayoutComponentAppearance(field, target === "choice");
    if (key === "entrance") return target !== "text" && typeof field === "string" && ["none", "fade", "rise", "scale"].includes(field);
    if (key === "duration") return target !== "text" && integer(field, 100, 1600);
    if (key === "distance") return target !== "text" && integer(field, 0, 80);
    if (key === "typography") return target !== "dialogue" && isWebReadingTypography(field);
    if (key === "reveal") return target === "text" && record(field) && exact(field, ["effect", "interval", "duration", ...["rhythm", "group", "order", "groupInterval", "phrases", "x", "y", "scale", "rotate", "blur", "arrivalOpacity", "arrivalOrigin", "easing"].filter(name => Object.hasOwn(field, name))]) && typeof field.effect === "string" && ["instant", "typewriter", "fade", "rise", "custom"].includes(field.effect) && integer(field.interval, 15, 160) && integer(field.duration, 100, 800) && (!Object.hasOwn(field, "rhythm") || isWebReadingRhythm(field.rhythm)) && (!Object.hasOwn(field, "group") || typeof field.group === "string" && Object.hasOwn(WEB_READING_REVEAL_GROUPS, field.group)) && (!Object.hasOwn(field, "order") || typeof field.order === "string" && Object.hasOwn(WEB_READING_REVEAL_ORDERS, field.order)) && (!Object.hasOwn(field, "groupInterval") || integer(field.groupInterval, 15, 2400)) && (!Object.hasOwn(field, "phrases") || isWebReadingRevealPhrases(field.phrases)) && ["x", "y"].every(name => !Object.hasOwn(field, name) || integer(field[name], -80, 80)) && (!Object.hasOwn(field, "scale") || integer(field.scale, 20, 200)) && (!Object.hasOwn(field, "rotate") || integer(field.rotate, -90, 90)) && (!Object.hasOwn(field, "blur") || integer(field.blur, 0, 16)) && (!Object.hasOwn(field, "arrivalOpacity") || integer(field.arrivalOpacity, 0, 100)) && (!Object.hasOwn(field, "arrivalOrigin") || typeof field.arrivalOrigin === "string" && Object.hasOwn(WEB_READING_REVEAL_ORIGINS, field.arrivalOrigin)) && (!Object.hasOwn(field, "easing") || typeof field.easing === "string" && Object.hasOwn(WEB_READING_REVEAL_EASINGS, field.easing));
    if (key === "emphasis") return target === "text" && isWebReadingEmphasis(field);
    if (key === "textMotion") return target === "text" && isWebReadingTextMotion(field);
    if (key === "textEntrance") return target === "text" && isWebReadingTextEntrance(field);
    if (key === "stagger") return (target === "choice" || target === "choiceNumber") && exact(field, ["enabled", "delay", "order"]) && typeof field.enabled === "boolean" && integer(field.delay, 0, 240) && ["forward", "reverse"].includes(String(field.order));
    if (key === "feedback") return target === "choice" && isWebLayoutComponentMotion(field, true) && Object.entries(field).every(([phase, cue]) => ["hover", "click", "exit"].includes(phase) && webLayoutMotionCycleDuration(cue as WebLayoutMotionCue, phase as WebLayoutMotionPhase) <= 5000);
    if (key === "motion") return webReadingObjectHasNativeMotion(target) && isWebReadingNativeMotion(field);
    if (key === "motionTiming") return webReadingObjectHasReadingTiming(target) && isWebReadingMotionTiming(field);
    if (key === "choiceMotionTiming") return webReadingObjectHasChoiceTiming(target) && isWebChoiceMotionTiming(field);
    if (key === "choiceStateMotion") return webReadingObjectHasChoiceTiming(target) && isWebChoiceStateMotion(field);
    if (key === "choiceOptionStates") return target === "choiceNumber" && isWebChoiceOptionStateOverrides(field);
    if (key === "choiceOptionLooks") return isWebChoiceOptionLooks(field, target);
    if (key === "choiceOptionMotions") return isWebChoiceOptionMotions(field, target);
    if (key === "choiceButtonStateMotion") return target === "choice" && isWebChoiceButtonStateMotion(field);
    if (key === "choiceOptionButtonStates") return target === "choice" && isWebChoiceOptionButtonStates(field);
    if (key === "prompt") return target === "choicePrompt" && exact(field, ["visible"]) && typeof field.visible === "boolean";
    if (key === "number") return target === "choiceNumber" && exact(field, ["display", "format", "size", "gap", "side"]) && ["inherit", "show", "hide"].includes(String(field.display)) && ["decimal", "padded", "letters"].includes(String(field.format)) && integer(field.size, 24, 64) && integer(field.gap, 0, 32) && ["start", "end"].includes(String(field.side));
    if (key === "indicator") return target === "indicator" && exact(field, ["visible", "symbol", "label", "revealingLabel", "unreadLabel", "autoLabel", "motion", "period", "align"]) && typeof field.visible === "boolean" && typeof field.symbol === "string" && Array.from(field.symbol).length <= 8 && ["label", "revealingLabel", "unreadLabel", "autoLabel"].every(name => typeof field[name] === "string" && (field[name] as string).trim().length > 0 && (field[name] as string).length <= 48) && ["none", "blink", "bounce"].includes(String(field.motion)) && integer(field.period, 400, 2400) && ["start", "center", "end"].includes(String(field.align));
    return false;
  });
}
export function isWebReadingObjects(value: unknown): value is WebReadingObjects {
  return record(value) && Object.entries(value).every(([key, field]) => Object.hasOwn(WEB_READING_OBJECT_LABELS, key) && isWebReadingObject(field, key as WebReadingObjectTarget));
}
export function isWebReadingObjectPresets(value: unknown): value is readonly WebReadingObjectPreset[] {
  return Array.isArray(value) && value.length <= 16 && new Set(value.map(row => row?.id)).size === value.length && value.every(row =>
    exact(row,["id","name","target","object",...(record(row)&&Object.hasOwn(row,"choiceStages")?["choiceStages"]:[]),...(record(row)&&Object.hasOwn(row,"choiceEntranceOffset")?["choiceEntranceOffset"]:[])]) &&
    typeof row.id === "string" && /^reading_[a-zA-Z0-9_-]{1,80}$/u.test(row.id) && typeof row.name === "string" && row.name.trim().length > 0 && row.name.length <= 48 &&
    typeof row.target === "string" && Object.hasOwn(WEB_READING_OBJECT_LABELS, row.target) && isWebReadingObject(row.object, row.target as WebReadingObjectTarget) &&
    (!Object.hasOwn(row,"choiceStages") || isWebChoiceOptionPhases(row.choiceStages,row.target as WebReadingObjectTarget)) &&
    (!Object.hasOwn(row,"choiceEntranceOffset") || record(row.choiceStages) && record(row.choiceStages.entrance) && integer(row.choiceEntranceOffset,0,1200)));
}

export function webChoiceStaggerDelay(object: WebReadingObject | undefined, index: number, count: number) {
  return object?.stagger?.enabled ? Math.min(1200, Math.max(0, object.stagger.order === "reverse" ? count - 1 - index : index) * object.stagger.delay) : 0;
}

export function webChoiceOptionEntranceOffset(object: WebReadingObject | undefined, local: WebChoiceOptionMotion | undefined, index: number, count: number) {
  return local?.absoluteEntrance ? local.entranceOffset ?? 0 : webChoiceStaggerDelay(object,index,count);
}
/** Adapt native objects to the shared resource, validation and style pipeline. No layout is persisted. */
export function webReadingObjectComponent(target: WebReadingObjectTarget, object: WebReadingObject = {}, name: string = WEB_READING_OBJECT_LABELS[target]): WebLayoutComponent {
  return { id: `reading_${target}`, name, kind: target === "choice" ? "button" : "text", text: name, assetId: "", fit: "contain", mobile: null, action: "preferences", desktop: { anchor: "top-left", x: 0, y: 0, width: 40, height: 12 }, ...(object.appearance ? { appearance: object.appearance } : {}) };
}

