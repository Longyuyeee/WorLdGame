import { readStoryMotionEnvelope,serializeStoryMotionEnvelope,type StoryMotionEnvelopePoint } from "./story-motion-envelope";
import {readStoryMotionTracks,serializeStoryMotionTracks,type StoryMotionTracks} from './story-motion-tracks';
import {readStoryMotionAxisTiming,serializeStoryMotionAxisTiming,type StoryMotionAxisTiming} from './story-motion-axis-timing';
export * from './story-motion-axis-timing';
export * from './story-motion-tracks';
export { STORY_ENVELOPE_LIMIT,validateStoryMotionEnvelope,readStoryMotionEnvelope,serializeStoryMotionEnvelope,storyMotionEnvelope,storyMotionEnvelopePose,validateStoryMotionPose,type StoryMotionPose,type StoryMotionEnvelopePoint } from "./story-motion-envelope";
import { readStoryMotionRoute,storyMotionRouteError,storyMotionRouteParameters,storyMotionPathPoint,serializeStoryMotionNodes,type StoryMotionCurve } from "./story-motion-route";
export { STORY_PATH_SEGMENT_LIMIT,STORY_PATH_EASINGS,storyMotionPathEase,validateStoryMotionCurve,storyMotionPathSegments,type StoryMotionCurve,type StoryMotionPathNode,type StoryMotionPathEasing } from "./story-motion-route";
/** Portable, non-blocking visual cues. No script, CSS or timers are serialized. */
const MOTION_CURVE_FIELDS=["Path","Control1X","Control1Y","Control2X","Control2Y","PathTime","PathHold","PathNodes","PathEasing","Envelope","Tracks","Timing"] as const;
export const STORY_MOTION_SHAPE_PARAMETERS = ["motionOffsetX", "motionOffsetY", "motionRotation", "motionScale", "motionUnit", "motionPivotX", "motionPivotY",...MOTION_CURVE_FIELDS.map(key=>`motion${key}`)] as const;
export const STORY_REACTION_LIMIT = 6;
export const STORY_MOTION_PHASES = ["entrance", "idle", "reaction", "exit"] as const;
export type StoryMotionPhase = typeof STORY_MOTION_PHASES[number];
export type StoryMotionPhaseMode = "keep" | "replace" | "cancel";
export type StoryMotionPhaseModes = Readonly<Record<StoryMotionPhase, StoryMotionPhaseMode>>;
export const STORY_PHASE_MODE_PARAMETERS = ["motionEnterMode", "motionIdleMode", "motionReactionMode", "motionExitMode"] as const;
const EXIT_PATH_FIELDS=["EndX","EndY","Control1X","Control1Y","Control2X","Control2Y"] as const;
export const STORY_EXIT_SPACE_PARAMETERS=["motionExitUnit","motionExitPivotX","motionExitPivotY","motionExitPath",...EXIT_PATH_FIELDS.map(key=>`motionExit${key}`),"motionExitPathTime","motionExitPathHold","motionExitPathNodes","motionExitPathEasing","motionExitTiming"] as const;
export const STORY_REACTION_SEQUENCE_PARAMETERS = Array.from({length:STORY_REACTION_LIMIT-1},(_,index)=>["", "Duration", "Strength", "Easing", "Repeat", "OffsetX", "OffsetY", "Rotation", "Scale", "Unit", "PivotX", "PivotY", ...MOTION_CURVE_FIELDS, "Delay"].map(suffix=>`motionReaction${index+2}${suffix}`)).flat();
export const STORY_COMPOSITION_PARAMETERS = ["motionEnter", "motionEnterDuration", "motionEnterDelay", "motionEnterStrength", "motionEnterEasing", "motionEnterOffsetX", "motionEnterOffsetY", "motionEnterRotation", "motionEnterScale", "motionEnterUnit", "motionEnterPivotX", "motionEnterPivotY", "motionReaction", "motionReactionDuration", "motionReactionStrength", "motionReactionEasing", "motionReactionRepeat", "motionReactionOffsetX", "motionReactionOffsetY", "motionReactionRotation", "motionReactionScale", "motionReactionUnit", "motionReactionPivotX", "motionReactionPivotY", "motionSequence", "motionIdleDelay", "motionReactionDelay", "motionExit", "motionExitDuration", "motionExitStrength", "motionExitEasing", "motionExitDirection", "motionExitDistance", "motionExitScale", "motionExitAfter", "motionExitDelay", ...STORY_EXIT_SPACE_PARAMETERS,...["motionEnter","motionReaction"].flatMap(prefix=>MOTION_CURVE_FIELDS.map(key=>`${prefix}${key}`))] as const;
export const STORY_MOTION_PARAMETERS = ["motion", "motionDuration", "motionStrength", "motionEasing", "motionRepeat", "motionLoop", "motionHandoff", "portraitFade", ...STORY_PHASE_MODE_PARAMETERS, ...STORY_MOTION_SHAPE_PARAMETERS, ...STORY_COMPOSITION_PARAMETERS, ...STORY_REACTION_SEQUENCE_PARAMETERS] as const;
export const STORY_MOTIONS = ["none", "fade-in", "rise-in", "fade-out", "pulse", "breathe", "text-ink", "text-rise", "sway", "float", "shake", "nod"] as const;
export type StoryMotionKind = typeof STORY_MOTIONS[number];
export interface StoryMotionShape {
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly scale: number;
  readonly unit?: "px" | "stage" | "character";
  readonly pivotX?: number;
  readonly pivotY?: number;
  readonly path?: StoryMotionCurve;
  readonly envelope?: readonly StoryMotionEnvelopePoint[];
  readonly tracks?: StoryMotionTracks;
  readonly timing?: StoryMotionAxisTiming;
}
export interface StoryMotionClip {
  readonly kind: StoryMotionKind;
  readonly duration: number;
  readonly strength: number;
  readonly easing: "linear" | "ease-in" | "ease-out" | "ease-in-out";
  readonly repeat: number;
  readonly shape?: StoryMotionShape;
}
export const STORY_EXIT_MOTIONS = ["fade-out", "slide-out", "shrink-out"] as const;
export type StoryMotionExitAfter = "after-reaction" | "after-entry" | "after-idle" | "at-time";
export interface StoryMotionExitPath extends StoryMotionCurve { readonly x:number;readonly y:number; }
export interface StoryMotionExit extends Omit<StoryMotionClip,"kind"|"shape"> {
  readonly kind: typeof STORY_EXIT_MOTIONS[number];
  readonly direction: "left" | "right" | "up" | "down";
  readonly distance: number;
  readonly scale: number;
  readonly unit?:StoryMotionShape["unit"];
  readonly pivotX?:number;
  readonly pivotY?:number;
  readonly path?:StoryMotionExitPath;
  readonly timing?:StoryMotionAxisTiming;
}
export function storyMotionExitPathPoint(path:StoryMotionExitPath,progress:number):{x:number;y:number} {
  return storyMotionPathPoint(path,progress);
}
export interface StoryMotionComposition {
  readonly entrance?: StoryMotionClip;
  readonly entranceDelay?: number;
  readonly reaction?: StoryMotionClip;
  readonly reactionTail?: readonly StoryMotionReactionStep[];
  readonly sequence: "together" | "after-entry";
  readonly idleDelay: number;
  readonly reactionDelay: number;
  readonly exit?: StoryMotionExit;
  readonly exitAfter?: StoryMotionExitAfter;
  readonly exitDelay?: number;
}
export interface StoryMotion extends StoryMotionClip {
  readonly loop?: boolean;
  readonly composition?: StoryMotionComposition;
  readonly handoff?: "replace" | "keep" | "reaction" | "phases";
  readonly phaseModes?: StoryMotionPhaseModes;
  readonly portraitFade?: number;
}
export interface StoryMotionReactionStep {
  readonly clip: StoryMotionClip;
  readonly delay: number;
}
export const STORY_LOOP_MOTIONS: readonly StoryMotionKind[] = ["breathe", "sway", "float"];
export const STORY_ENTRANCE_MOTIONS: readonly StoryMotionKind[] = ["fade-in", "rise-in"];
export const STORY_REACTION_MOTIONS: readonly StoryMotionKind[] = ["pulse", "shake", "nod"];
export const STORY_SHAPE_MOTIONS: readonly StoryMotionKind[] = [...STORY_ENTRANCE_MOTIONS, ...STORY_LOOP_MOTIONS, ...STORY_REACTION_MOTIONS];
/** Custom values are absolute peak offsets; legacy strength only scales the preset defaults. */
export function storyMotionShape(clip: StoryMotionClip): StoryMotionShape {
  if (clip.shape) return clip.shape;
  const strength = clip.strength;
  return { x: clip.kind === "shake" ? -3 * strength : 0,
    y: (clip.kind === "rise-in" ? 20 : clip.kind === "float" ? -8 : clip.kind === "nod" ? 3 : 0) * strength,
    rotation: (clip.kind === "sway" ? -1.5 : clip.kind === "nod" ? 2 : 0) * strength,
    scale: Number((1 + (clip.kind === "breathe" ? .012 : clip.kind === "pulse" ? .035 : 0) * strength).toFixed(5)) };
}
const shapeFields = (prefix: string) => [`${prefix}OffsetX`, `${prefix}OffsetY`, `${prefix}Rotation`, `${prefix}Scale`, `${prefix}Unit`, `${prefix}PivotX`, `${prefix}PivotY`,...MOTION_CURVE_FIELDS.map(key=>`${prefix}${key}`)] as const;
function shapeError(command: string, action: string, values: Readonly<Record<string, unknown>>): string | undefined {
  const fields = shapeFields("motion");
  if (!fields.some(key => values[key] !== undefined)) return;
  if (command !== "show" || action !== "show" || !STORY_SHAPE_MOTIONS.includes(values.motion as StoryMotionKind)) return "自定方向与幅度只用于人物入场、持续表现或反应";
  if (fields.slice(0,4).some(key => values[key] === undefined)) return "自定幅度需包含横移、纵移、转角和缩放";
  const unit=values.motionUnit ?? "px",limit=unit === "px"?240:100;
  if(!["px","stage","character"].includes(String(unit)))return "位移单位应为像素、舞台百分比或立绘百分比";
  if((values.motionPivotX === undefined) !== (values.motionPivotY === undefined))return "动作中心需同时填写横向与纵向位置";
  if(values.motionEnvelope !== undefined && (!STORY_REACTION_MOTIONS.includes(values.motion as StoryMotionKind) || !readStoryMotionEnvelope(values.motionEnvelope,limit)))return "动作节奏关键帧只用于人物反应；需要2–12个按时间递增的节点，起止为0，幅度为-1–1；逐帧姿态的位置、角度和缩放需在范围内";
  if(values.motionTracks !== undefined && (!STORY_REACTION_MOTIONS.includes(values.motion as StoryMotionKind) || !readStoryMotionTracks(values.motionTracks,limit)))return '独立姿态轨道只用于人物反应；四个维度各需2–12个递增节点，起止为原姿态，数值与单位需在范围内';
  if(values.motionTiming !== undefined && (![...STORY_ENTRANCE_MOTIONS,...STORY_LOOP_MOTIONS].includes(values.motion as StoryMotionKind)||!readStoryMotionAxisTiming(values.motionTiming,STORY_LOOP_MOTIONS.includes(values.motion as StoryMotionKind)?['rotation','scale']:undefined)))return '独立时点只用于人物入场或持续表现；开始和完成为0–100%，完成晚于开始，持续表现不含淡变。';
  const routeError=storyMotionRouteError(values,"motion",limit);if(routeError)return routeError;
  const curve=fields.slice(8,12);
  if(values[fields[7]!] !== undefined || curve.some(key=>values[key] !== undefined)) {
    if(values[fields[7]!] !== "bezier" || curve.some(key=>values[key] === undefined))return "人物路径需完整填写两个控制点";
  }
  for (const [key, min, max, precision] of [[fields[0], -limit, limit, 2], [fields[1], -limit, limit, 2], [fields[2], -45, 45, 3], [fields[3], .5, 1.5, 5], [fields[5],0,100,2],[fields[6],0,100,2],...curve.map(key=>[key,-limit,limit,2] as const)] as const) {
    if(values[key] === undefined)continue;
    const raw = values[key], number = typeof raw === "string" ? Number(raw) : NaN;
    if (typeof raw !== "string" || !/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(raw) || !Number.isFinite(number) || number < min || number > max || Number(number.toFixed(precision)) !== number) return key === fields[5] || key === fields[6]?"动作中心应为0–100%，最多两位小数":key === fields[3] ? "动效缩放应为0.5–1.5，最多五位小数" : key === fields[2] ? "动效转角应为-45–45度，最多三位小数" : unit === "px"?"动效位移应为-240–240像素，最多两位小数":"相对位移应为-100–100%，最多两位小数";
  }
}
function readShape(values: Readonly<Record<string, unknown>>, prefix = "motion"): { shape?: StoryMotionShape } {
  const fields = shapeFields(prefix);
  return fields.some(key => values[key] !== undefined) ? { shape: { x: Number(values[fields[0]]), y: Number(values[fields[1]]), rotation: Number(values[fields[2]]), scale: Number(values[fields[3]]),...(values[fields[4]] === undefined?{}:{unit:values[fields[4]] as NonNullable<StoryMotionShape["unit"]>}),...(values[fields[5]] === undefined?{}:{pivotX:Number(values[fields[5]]),pivotY:Number(values[fields[6]])}),...(values[fields[7]!] === undefined?{}:{path:{control1X:Number(values[fields[8]!]),control1Y:Number(values[fields[9]!]),control2X:Number(values[fields[10]!]),control2Y:Number(values[fields[11]!]),...readStoryMotionRoute(values,prefix)}}),...(values[`${prefix}Envelope`] === undefined?{}:{envelope:readStoryMotionEnvelope(values[`${prefix}Envelope`],values[`${prefix}Unit`] && values[`${prefix}Unit`] !== "px"?100:240)!}),...(values[`${prefix}Tracks`] === undefined?{}:{tracks:readStoryMotionTracks(values[`${prefix}Tracks`],values[`${prefix}Unit`] && values[`${prefix}Unit`] !== "px"?100:240)!}),...(values[`${prefix}Timing`] === undefined?{}:{timing:readStoryMotionAxisTiming(values[`${prefix}Timing`])!}) } } : {};
}
function shapeParameters(clip: StoryMotionClip, prefix = "motion"): Record<string, string> {
  return clip.shape ? Object.fromEntries(shapeFields(prefix).map((key, index) => [key, [clip.shape!.x, clip.shape!.y, clip.shape!.rotation, clip.shape!.scale,clip.shape!.unit,clip.shape!.pivotX,clip.shape!.pivotY,clip.shape!.path?"bezier":undefined,clip.shape!.path?.control1X,clip.shape!.path?.control1Y,clip.shape!.path?.control2X,clip.shape!.path?.control2Y,clip.shape!.path?.time,clip.shape!.path?.hold,clip.shape!.path?.via?serializeStoryMotionNodes(clip.shape!.path.via):undefined,clip.shape!.path?.easing,clip.shape!.envelope?serializeStoryMotionEnvelope(clip.shape!.envelope):undefined,clip.shape!.tracks?serializeStoryMotionTracks(clip.shape!.tracks):undefined,clip.shape!.timing?serializeStoryMotionAxisTiming(clip.shape!.timing):undefined][index]]).filter(([,value])=>value !== undefined).map(([key,value])=>[key,String(value)])) : {};
}
function compositionError(command: string, action: string, values: Readonly<Record<string, unknown>>): string | undefined {
  if (![...STORY_COMPOSITION_PARAMETERS,...STORY_REACTION_SEQUENCE_PARAMETERS].some(key => values[key] !== undefined)) return;
  if (command !== "show" || action !== "show") return "人物组合演出只用于角色出场或表情步骤";
  if (values.motion !== "none" && !STORY_LOOP_MOTIONS.includes(values.motion as StoryMotionKind)) return "组合的持续效果应为静止、呼吸、摇摆或浮动";
  if (values.motionEnter === undefined && values.motionReaction === undefined && values.motionExit === undefined && values.motionHandoff !== "phases") return "组合至少需要一个入场、反应或退场效果";
  for (const [prefix, kinds] of [["motionEnter", STORY_ENTRANCE_MOTIONS], ["motionReaction", STORY_REACTION_MOTIONS]] as const) {
    const fields = STORY_COMPOSITION_PARAMETERS.filter(key => key.startsWith(prefix) && !key.endsWith("Delay"));
    if (values[prefix] === undefined) {
      if (fields.some(key => values[key] !== undefined)) return "请先选择对应的入场或人物反应效果";
      continue;
    }
    if (!kinds.includes(values[prefix] as StoryMotionKind)) return "人物组合的入场或反应类型无效";
    const error = storyMotionError("show", "show", { motion: values[prefix], motionDuration: values[`${prefix}Duration`], motionStrength: values[`${prefix}Strength`], motionEasing: values[`${prefix}Easing`], motionRepeat: prefix === "motionReaction" ? values.motionReactionRepeat : undefined, ...Object.fromEntries(shapeFields(prefix).map((key,index)=>[shapeFields("motion")[index],values[key]])) });
    if (error) return error;
  }
  let reactionDuration=Number(String(values.motionReactionDuration ?? "700ms").slice(0,-2))*Number(values.motionReactionRepeat ?? 1);
  let previous=values.motionReaction !== undefined;
  for(let index=2;index<=STORY_REACTION_LIMIT;index++){
    const prefix=`motionReaction${index}`,present=STORY_REACTION_SEQUENCE_PARAMETERS.filter(key=>key.startsWith(prefix)).some(key=>values[key] !== undefined);
    if(!present){previous=false;continue;}
    if(!previous || !STORY_REACTION_MOTIONS.includes(values[prefix] as StoryMotionKind))return "连续反应应从第一段依次编排，选择点头、轻颤或强调";
    const error=storyMotionError("show","show",{motion:values[prefix],motionDuration:values[`${prefix}Duration`],motionStrength:values[`${prefix}Strength`],motionEasing:values[`${prefix}Easing`],motionRepeat:values[`${prefix}Repeat`],...Object.fromEntries(shapeFields(prefix).map((key,i)=>[shapeFields("motion")[i],values[key]]))});
    if(error)return error;
    const delay=values[`${prefix}Delay`];
    if(delay !== undefined && (typeof delay !== "string" || !/^\d+ms$/u.test(delay) || Number(delay.slice(0,-2))>5000))return "连续反应间隔应为0–5000ms";
    reactionDuration+=Number(String(delay ?? "0ms").slice(0,-2))+Number(String(values[`${prefix}Duration`] ?? "700ms").slice(0,-2))*Number(values[`${prefix}Repeat`] ?? 1);
  }
  if(reactionDuration>120000)return "整组人物反应最长120秒，请缩短时长、间隔或重复次数";
  if (values.motionSequence !== undefined && !["together", "after-entry"].includes(String(values.motionSequence))) return "人物组合时序应为同时开始或入场后接续";
  if(values.motionEnterDelay !== undefined && values.motionEnter === undefined)return "入场延迟需要先添加入场效果";
  for (const key of ["motionEnterDelay", "motionIdleDelay", "motionReactionDelay"] as const) {
    const value = values[key];
    if (value !== undefined && (typeof value !== "string" || !/^\d+ms$/u.test(value) || Number(value.slice(0, -2)) > 5000)) return "人物组合开始延迟应为0–5000ms";
  }
  const exitFields=STORY_COMPOSITION_PARAMETERS.filter(key=>key.startsWith("motionExit"));
  if(values.motionExit === undefined){if(exitFields.some(key=>values[key] !== undefined))return "请先选择退场效果";}
  else {
    if(!(STORY_EXIT_MOTIONS as readonly unknown[]).includes(values.motionExit))return "退场效果应为淡出、移出或缩小离开";
    const clipError=storyMotionError("show","hide",{asset:"exit_actor",motion:"fade-out",motionDuration:values.motionExitDuration,motionStrength:values.motionExitStrength,motionEasing:values.motionExitEasing,motionRepeat:"1"});if(clipError)return clipError;
    if(values.motionExitDirection !== undefined && !["left","right","up","down"].includes(String(values.motionExitDirection)))return "退场方向应为左、右、上或下";
    const unit=values.motionExitUnit ?? "px",limit=unit === "px"?240:100;
    if(!["px","stage","character"].includes(String(unit)))return "退场位移单位应为像素、舞台百分比或立绘百分比";
    const validNumber=(value:unknown,min:number,max:number,precision:number)=>typeof value === "string" && /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(value) && Number.isFinite(Number(value)) && Number(value)>=min && Number(value)<=max && Number(Number(value).toFixed(precision)) === Number(value);
    if(values.motionExitDistance !== undefined && !validNumber(values.motionExitDistance,0,limit,unit === "px"?0:2))return unit === "px"?"退场位移应为0–240像素":"退场相对位移应为0–100%，最多两位小数";
    if((values.motionExitPivotX === undefined) !== (values.motionExitPivotY === undefined))return "退场中心需同时填写横向与纵向位置";
    if(["motionExitPivotX","motionExitPivotY"].some(key=>values[key] !== undefined && !validNumber(values[key],0,100,2)))return "退场中心应为0–100%，最多两位小数";
    const routeError=storyMotionRouteError(values,"motionExit",limit);if(routeError)return routeError;
    if(values.motionExitTiming !== undefined&&!readStoryMotionAxisTiming(values.motionExitTiming,['scale','opacity']))return '退场独立时点支持缩放与淡变，完成需晚于开始，范围0–100%。';
    const pathFields=EXIT_PATH_FIELDS.map(key=>`motionExit${key}`);
    if(values.motionExitPath !== undefined || pathFields.some(key=>values[key] !== undefined)){
      if(values.motionExitPath !== "bezier" || pathFields.some(key=>!validNumber(values[key],-limit,limit,2)))return "退场路径需选择曲线并完整填写终点和两个控制点；像素范围±240，相对范围±100%，最多两位小数";
    }
    if(values.motionExitScale !== undefined && (typeof values.motionExitScale !== "string" || !/^(?:0\.\d{1,2}|1(?:\.0{1,2})?)$/u.test(values.motionExitScale) || Number(values.motionExitScale)<.1))return "退场缩放应为0.1–1，最多两位小数";
    const after=values.motionExitAfter ?? (values.motionReaction?"after-reaction":"at-time");
    if(!["after-reaction","after-entry","after-idle","at-time"].includes(String(after)))return "请选择有效的退场开始方式";
    const phaseMode=(key:string)=>values.motionHandoff === "phases"?values[key]:undefined;
    const checkAnchor=values.motionHandoff !== "phases" || values.motionExitMode === "replace";
    if(checkAnchor && after === "after-reaction" && (phaseMode("motionReactionMode") === "cancel" || values.motionReaction === undefined && phaseMode("motionReactionMode") !== "keep"))return "反应结束后退场需要先添加人物反应，或保留前序反应";
    if(checkAnchor && after === "after-entry" && (phaseMode("motionEnterMode") === "cancel" || values.motionEnter === undefined && phaseMode("motionEnterMode") !== "keep"))return "入场结束后退场需要先添加入场效果，或保留前序入场";
    if(checkAnchor && after === "after-idle" && (phaseMode("motionIdleMode") === "cancel" || phaseMode("motionIdleMode") !== "keep" && (values.motion === "none" || values.motionLoop === "true")))return "持续循环没有结束点；请选择反应结束后或指定时刻退场";
    if(values.motionExitDelay !== undefined && (typeof values.motionExitDelay !== "string" || !/^\d+ms$/u.test(values.motionExitDelay) || Number(values.motionExitDelay.slice(0,-2))>10000))return "退场开始延迟应为0–10000ms";
    if(values.motionHandoff === "keep")return "新增退场请选择替换整套效果或只更新人物反应";
    if(values.motionHandoff === "reaction" && (after === "after-entry" || after === "after-idle"))return "接续人物反应时，退场请选择反应结束后或指定时刻";
  }
}
export function storyMotionError(command: string, action: string, values: Readonly<Record<string, unknown>>): string | undefined {
  if (values.facing !== undefined && (command !== "show" || action === "hide" || (values.facing !== "original" && values.facing !== "mirror")))
    return "立绘朝向仅可在显示或移动人物时选用原图或水平翻转";
  if (command === "textbox" && action === "motion" && values.motion === undefined) return "文字动效步骤需要 motion 参数";
  if (command === "show" && action === "hide" && values.motion !== "fade-out" && ["asset", "z", "position", "x", "y", "scale", "rotation", "anchorX", "anchorY"].some(key => values[key] !== undefined)) return "退场素材与位置仅用于渐隐退场动效";
  if (!STORY_MOTION_PARAMETERS.some(key => values[key] !== undefined)) return;
  const kind = values.motion;
  if (!(STORY_MOTIONS as readonly unknown[]).includes(kind)) return "动效类型无效；参数必须同时包含 motion";
  if (command !== "show" && command !== "textbox") return "只有人物和文字支持动效";
  if (values.motionHandoff !== undefined && (command !== "show" || action !== "show" || !["replace", "keep", "reaction", "phases"].includes(String(values.motionHandoff)))) return "人物表现接续只用于出场或表情步骤，请选择有效的接续方式";
  if (values.motionHandoff === "phases") {
    if (STORY_PHASE_MODE_PARAMETERS.some(key=>!["keep","replace","cancel"].includes(String(values[key])))) return "请分别选择四个阶段的保留、替换或取消";
    if (kind !== "none" && !STORY_LOOP_MOTIONS.includes(kind as StoryMotionKind)) return "局部阶段编辑的持续效果应为静止、呼吸、摇摆或浮动";
    for (const [mode,content] of [["motionEnterMode",values.motionEnter],["motionIdleMode",kind === "none"?undefined:kind],["motionReactionMode",values.motionReaction],["motionExitMode",values.motionExit]] as const) if(values[mode] === "replace" && content === undefined) return "替换阶段需要先选择该阶段的动作；无动作时请选择取消";
  } else if (STORY_PHASE_MODE_PARAMETERS.some(key=>values[key] !== undefined)) return "阶段处理方式需要选择按阶段局部修改";
  if (values.portraitFade !== undefined && (command !== "show" || action !== "show" || typeof values.portraitFade !== "string" || !/^\d+ms$/u.test(values.portraitFade) || Number(values.portraitFade.slice(0,-2)) > 2000)) return "表情淡变应为0–2000ms，只用于出场或表情步骤";
  if (values.motionHandoff === "reaction" && !STORY_REACTION_MOTIONS.includes((values.motionReaction ?? kind) as StoryMotionKind)) return "只更新反应时，请选择强调、轻颤或点头";
  if (command === "textbox" && (!["set", "motion"].includes(action) || !["none", "text-ink", "text-rise"].includes(String(kind)))) return "文字只能使用文字动效或停止动效";
  if (command === "show" && ["text-ink", "text-rise"].includes(String(kind))) return "人物不能使用文字动效";
  if (command === "show" && ((kind === "fade-out") !== (action === "hide")) && kind !== "none") return "退场动效必须使用 hide；其他人物动效不能用于 hide";
  if (kind === "fade-out" && typeof values.asset !== "string") return "渐隐退场需要保留人物素材与位置";
  const customShapeError = shapeError(command, action, values); if (customShapeError) return customShapeError;
  const composed = [...STORY_COMPOSITION_PARAMETERS,...STORY_REACTION_SEQUENCE_PARAMETERS].some(key => values[key] !== undefined);
  if (composed) { const error = compositionError(command, action, values); if (error) return error; }
  if (kind === "none") return ["motionDuration", "motionStrength", "motionEasing", "motionRepeat", "motionLoop"].some(key => values[key] !== undefined) ? "停止动效不能保留动效参数" : undefined;
  if (values.motionDuration !== undefined && (typeof values.motionDuration !== "string" || !/^\d+ms$/.test(values.motionDuration) || Number(values.motionDuration.slice(0, -2)) < 100 || Number(values.motionDuration.slice(0, -2)) > 5000)) return "动效时长应为 100–5000ms";
  if (values.motionStrength !== undefined && (typeof values.motionStrength !== "string" || !/^(?:0\.25|0\.5|0\.75|1|1\.25|1\.5|1\.75|2)$/.test(values.motionStrength))) return "动效强度应为 0.25–2（步长 0.25）";
  if (values.motionEasing !== undefined && (typeof values.motionEasing !== "string" || !["linear", "ease-in", "ease-out", "ease-in-out"].includes(values.motionEasing))) return "动效缓动无效";
  if (values.motionLoop !== undefined && (typeof values.motionLoop !== "string" || !["true", "false"].includes(values.motionLoop))) return "持续循环应为 true 或 false";
  if (values.motionLoop === "true" && (command !== "show" || !STORY_LOOP_MOTIONS.includes(kind as StoryMotionKind))) return "只有人物呼吸、摇摆和浮动可以持续循环";
  if (values.motionRepeat !== undefined && (typeof values.motionRepeat !== "string" || !/^[1-8]$/.test(values.motionRepeat))) return "动效重复次数应为 1–8";
  if (["fade-in", "rise-in", "fade-out"].includes(String(kind)) && values.motionRepeat !== undefined && values.motionRepeat !== "1") return "入场和退场只播放一次";
}
export function readStoryMotion(command: string, action: string, values: Readonly<Record<string, unknown>>): StoryMotion | undefined {
  if (values.motion === undefined || storyMotionError(command, action, values)) return;
  const composed = [...STORY_COMPOSITION_PARAMETERS,...STORY_REACTION_SEQUENCE_PARAMETERS].some(key => values[key] !== undefined);
  const clip = (prefix: "motionEnter" | "motionReaction"): StoryMotionClip | undefined => values[prefix] === undefined ? undefined : {
    kind: values[prefix] as StoryMotionKind, duration: values[`${prefix}Duration`] === undefined ? 700 : Number(String(values[`${prefix}Duration`]).slice(0, -2)),
    strength: Number(values[`${prefix}Strength`] ?? 1), easing: (values[`${prefix}Easing`] ?? "ease-in-out") as StoryMotion["easing"], repeat: prefix === "motionReaction" ? Number(values.motionReactionRepeat ?? 1) : 1, ...readShape(values,prefix)
  };
  const entrance = clip("motionEnter"), reaction = clip("motionReaction");
  const reactionTail:StoryMotionReactionStep[]=[];
  for(let index=2;index<=STORY_REACTION_LIMIT;index++){
    const prefix=`motionReaction${index}`;if(values[prefix] === undefined)break;
    reactionTail.push({clip:{kind:values[prefix] as StoryMotionKind,duration:Number(String(values[`${prefix}Duration`] ?? "700ms").slice(0,-2)),strength:Number(values[`${prefix}Strength`] ?? 1),easing:(values[`${prefix}Easing`] ?? "ease-in-out") as StoryMotionClip["easing"],repeat:Number(values[`${prefix}Repeat`] ?? 1),...readShape(values,prefix)},delay:Number(String(values[`${prefix}Delay`] ?? "0ms").slice(0,-2))});
  }
  const exit:StoryMotionExit|undefined=values.motionExit === undefined?undefined:{kind:values.motionExit as StoryMotionExit["kind"],duration:values.motionExitDuration === undefined?700:Number(String(values.motionExitDuration).slice(0,-2)),strength:Number(values.motionExitStrength ?? 1),easing:(values.motionExitEasing ?? "ease-in-out") as StoryMotionExit["easing"],repeat:1,direction:(values.motionExitDirection ?? "down") as StoryMotionExit["direction"],distance:Number(values.motionExitDistance ?? 48),scale:Number(values.motionExitScale ?? .75),...(values.motionExitTiming===undefined?{}:{timing:readStoryMotionAxisTiming(values.motionExitTiming,["scale","opacity"])!}),...(values.motionExitUnit === undefined?{}:{unit:values.motionExitUnit as NonNullable<StoryMotionShape["unit"]>}),...(values.motionExitPivotX === undefined?{}:{pivotX:Number(values.motionExitPivotX),pivotY:Number(values.motionExitPivotY)}),...(values.motionExitPath === undefined?{}:{path:{x:Number(values.motionExitEndX),y:Number(values.motionExitEndY),control1X:Number(values.motionExitControl1X),control1Y:Number(values.motionExitControl1Y),control2X:Number(values.motionExitControl2X),control2Y:Number(values.motionExitControl2Y),...readStoryMotionRoute(values,"motionExit")}})};
  return { kind: values.motion as StoryMotionKind, duration: values.motionDuration === undefined ? 700 : Number(String(values.motionDuration).slice(0, -2)), strength: Number(values.motionStrength ?? 1), easing: (values.motionEasing ?? "ease-in-out") as StoryMotion["easing"], repeat: Number(values.motionRepeat ?? 1), ...(values.motionLoop === undefined ? {} : { loop: values.motionLoop === "true" }),
    ...readShape(values), ...(values.motionHandoff === undefined ? {} : { handoff: values.motionHandoff as NonNullable<StoryMotion["handoff"]> }), ...(values.motionHandoff === "phases"?{phaseModes:Object.fromEntries(STORY_MOTION_PHASES.map((phase,index)=>[phase,values[STORY_PHASE_MODE_PARAMETERS[index]!]])) as unknown as StoryMotionPhaseModes}:{}), ...(values.portraitFade === undefined ? {} : { portraitFade: Number(String(values.portraitFade).slice(0,-2)) }),
    ...(composed ? { composition: { ...(entrance ? { entrance } : {}), ...(values.motionEnterDelay === undefined?{}:{entranceDelay:Number(String(values.motionEnterDelay).slice(0,-2))}), ...(reaction ? { reaction } : {}), ...(reactionTail.length?{reactionTail}:{}), sequence: (values.motionSequence ?? "after-entry") as StoryMotionComposition["sequence"], idleDelay: Number(String(values.motionIdleDelay ?? "0ms").slice(0, -2)), reactionDelay: Number(String(values.motionReactionDelay ?? "0ms").slice(0, -2)),...(exit?{exit,exitAfter:(values.motionExitAfter ?? (reaction?"after-reaction":"at-time")) as StoryMotionExitAfter,exitDelay:Number(String(values.motionExitDelay ?? "0ms").slice(0,-2))}:{}) } } : {}) };
}
export function storyMotionReactionSteps(motion:StoryMotion):readonly StoryMotionReactionStep[] {
  const c=motion.composition;
  return c?.reaction?[{clip:c.reaction,delay:0},...(c.reactionTail ?? [])]:[];
}
export function storyMotionReactionDuration(motion:StoryMotion):number {
  return storyMotionReactionSteps(motion).reduce((time,step)=>time+step.delay+step.clip.duration*step.clip.repeat,0);
}
export function storyMotionTimings(motion: StoryMotion, reactionStartDelay?:number) {
  const composition = motion.composition, entrance = composition?.entranceDelay ?? 0, entranceEnd = motion.handoff === "phases" && motion.phaseModes?.entrance !== "replace"?0:composition?.entrance?entrance+composition.entrance.duration:0;
  const offset = composition?.sequence === "after-entry" ? entranceEnd : 0;
  const idle=offset+(composition?.idleDelay ?? 0),reaction=reactionStartDelay ?? offset+(composition?.reactionDelay ?? 0);
  const after=composition?.exitAfter ?? (composition?.reaction?"after-reaction":"at-time");
  const start=after === "after-reaction"?reaction+storyMotionReactionDuration(motion):after === "after-entry"?entranceEnd:after === "after-idle"?idle+motion.duration*motion.repeat:0;
  return { entrance,idle,reaction,...(composition?.exit?{exit:start+(composition.exitDelay ?? 0)}:{}) };
}
export function storyMotionReactionSchedule(motion:StoryMotion,reactionStartDelay?:number) {
  let cursor=storyMotionTimings(motion,reactionStartDelay).reaction;
  return storyMotionReactionSteps(motion).map((step,index)=>{const start=cursor+step.delay,end=start+step.clip.duration*step.clip.repeat;cursor=end;return {...step,index,start,end};});
}

export function storyMotionParameters(motion: StoryMotion): Record<string, string> {
  const fields: Record<string,string> = motion.kind === "none" ? { motion:"none" } : { motion:motion.kind, motionDuration:`${motion.duration}ms`, motionStrength:String(motion.strength), motionEasing:motion.easing, motionRepeat:String(motion.repeat), ...(motion.loop === undefined ? {} : { motionLoop:String(motion.loop) }) };
  if (motion.handoff !== undefined) fields.motionHandoff = motion.handoff;
  if (motion.phaseModes) STORY_MOTION_PHASES.forEach((phase,index)=>{fields[STORY_PHASE_MODE_PARAMETERS[index]!]=motion.phaseModes![phase];});
  if (motion.portraitFade !== undefined) fields.portraitFade = `${motion.portraitFade}ms`;
  Object.assign(fields,shapeParameters(motion));
  if (motion.composition) {
    const c=motion.composition;
    if(c.entranceDelay !== undefined)fields.motionEnterDelay=`${c.entranceDelay}ms`;
    for(const [prefix,clip] of [["motionEnter",c.entrance],["motionReaction",c.reaction]] as const) if(clip) Object.assign(fields,{[prefix]:clip.kind,[`${prefix}Duration`]:`${clip.duration}ms`,[`${prefix}Strength`]:String(clip.strength),[`${prefix}Easing`]:clip.easing,...(prefix === "motionReaction"?{motionReactionRepeat:String(clip.repeat)}:{}),...shapeParameters(clip,prefix)});
    Object.assign(fields,{motionSequence:c.sequence,motionIdleDelay:`${c.idleDelay}ms`,motionReactionDelay:`${c.reactionDelay}ms`});
    c.reactionTail?.forEach(({clip,delay},index)=>{const prefix=`motionReaction${index+2}`;Object.assign(fields,{[prefix]:clip.kind,[`${prefix}Duration`]:`${clip.duration}ms`,[`${prefix}Strength`]:String(clip.strength),[`${prefix}Easing`]:clip.easing,[`${prefix}Repeat`]:String(clip.repeat),[`${prefix}Delay`]:`${delay}ms`,...shapeParameters(clip,prefix)});});
    if(c.exit)Object.assign(fields,{motionExit:c.exit.kind,motionExitDuration:`${c.exit.duration}ms`,motionExitStrength:String(c.exit.strength),motionExitEasing:c.exit.easing,motionExitDirection:c.exit.direction,motionExitDistance:String(c.exit.distance),motionExitScale:String(c.exit.scale),...(c.exit.timing?{motionExitTiming:serializeStoryMotionAxisTiming(c.exit.timing)}:{}),motionExitAfter:c.exitAfter ?? (c.reaction?"after-reaction":"at-time"),motionExitDelay:`${c.exitDelay ?? 0}ms`,...(c.exit.unit === undefined?{}:{motionExitUnit:c.exit.unit}),...(c.exit.pivotX === undefined?{}:{motionExitPivotX:String(c.exit.pivotX),motionExitPivotY:String(c.exit.pivotY)}),...(c.exit.path?{motionExitPath:"bezier",...storyMotionRouteParameters(c.exit.path,"motionExit"),...Object.fromEntries(EXIT_PATH_FIELDS.map((key,index)=>[`motionExit${key}`,String([c.exit!.path!.x,c.exit!.path!.y,c.exit!.path!.control1X,c.exit!.path!.control1Y,c.exit!.path!.control2X,c.exit!.path!.control2Y][index])]))}:{})});
    else {if(c.exitAfter !== undefined)fields.motionExitAfter=c.exitAfter;if(c.exitDelay !== undefined)fields.motionExitDelay=`${c.exitDelay}ms`;}
  }
  return fields;
}

/** Resolve against the actual preceding character, including the route taken by the player. */
export function resolveStoryMotionHandoff(previous: StoryMotion | undefined, next: StoryMotion): StoryMotion {
  const { handoff: _handoff, portraitFade: _fade, phaseModes:_modes, ...replacement } = next;
  const cleanPrevious = previous && previous.kind !== "fade-out" ? (({handoff:_h,portraitFade:_f,phaseModes:_p,...rest})=>rest)(previous) : undefined;
  const still:StoryMotion={kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1};
  if(next.handoff === "keep") return cleanPrevious ?? still;
  if(next.handoff === "phases" && next.phaseModes) {
    const old=characterMotionComposition(cleanPrevious ?? still),current=characterMotionComposition(next),m=next.phaseModes;
    const source=(phase:StoryMotionPhase)=>m[phase] === "keep"?old:m[phase] === "replace"?current:undefined;
    const idle=source("idle"),entrance=source("entrance")?.composition?.entrance,reaction=source("reaction")?.composition?.reaction,tail=source("reaction")?.composition?.reactionTail,exit=source("exit")?.composition?.exit;
    // Runtime carries independent phase clocks in scalar presentation metadata.
    const base:StoryMotion=idle?{kind:idle.kind,duration:idle.duration,strength:idle.strength,easing:idle.easing,repeat:idle.repeat,...(idle.loop?{loop:true}:{}),...(idle.shape?{shape:idle.shape}:{})}:still;
    return {...base,...(entrance || reaction || exit?{composition:{...(entrance?{entrance}:{}),...(reaction?{reaction,...(tail?.length?{reactionTail:tail}:{})}:{}),...(exit?{exit,exitAfter:"at-time" as const,exitDelay:0}:{}),sequence:"together" as const,idleDelay:0,reactionDelay:0}}:{})};
  }
  if(next.handoff !== "reaction") return replacement;
  const reaction=next.composition?.reaction ?? {kind:next.kind,duration:next.duration,strength:next.strength,easing:next.easing,repeat:next.repeat,...(next.shape?{shape:next.shape}:{})};
  const base=cleanPrevious && (STORY_LOOP_MOTIONS.includes(cleanPrevious.kind) || cleanPrevious.kind === "none") ? cleanPrevious : still;
  const entrance=base.composition?.entrance ?? (cleanPrevious && STORY_ENTRANCE_MOTIONS.includes(cleanPrevious.kind)?{kind:cleanPrevious.kind,duration:cleanPrevious.duration,strength:cleanPrevious.strength,easing:cleanPrevious.easing,repeat:1,...(cleanPrevious.shape?{shape:cleanPrevious.shape}:{})}:undefined);
  const {reactionTail:_oldTail,...composition}=base.composition ?? {sequence:"together" as const,idleDelay:0,reactionDelay:0};
  return {...base,composition:{...composition,...(entrance?{entrance}:{}),reaction,...(next.composition?.reactionTail?.length?{reactionTail:next.composition.reactionTail}:{}),reactionDelay:next.composition?.reactionDelay ?? 0,...(next.composition?.exit?{exit:next.composition.exit,exitAfter:next.composition.exitAfter ?? "after-reaction",exitDelay:next.composition.exitDelay ?? 0}:{})}};
}

/** Give standalone character effects the same phase structure as combinations. */
export function characterMotionComposition(motion:StoryMotion):StoryMotion {
  if(motion.composition || motion.kind === "none" || STORY_LOOP_MOTIONS.includes(motion.kind))return motion;
  const clip:StoryMotionClip={kind:motion.kind,duration:motion.duration,strength:motion.strength,easing:motion.easing,repeat:motion.repeat,...(motion.shape?{shape:motion.shape}:{})};
  const {shape:_shape,loop:_loop,...base}=motion;
  return {...base,kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1,composition:{...(STORY_ENTRANCE_MOTIONS.includes(clip.kind)?{entrance:clip}:STORY_REACTION_MOTIONS.includes(clip.kind)?{reaction:clip}:clip.kind === "fade-out"?{exit:{kind:"fade-out" as const,duration:clip.duration,strength:clip.strength,easing:clip.easing,repeat:1,direction:"right" as const,distance:48,scale:.75},exitAfter:"at-time" as const,exitDelay:0}:{}),sequence:"together",idleDelay:0,reactionDelay:0}};
}
