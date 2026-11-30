import {characterPoseFrameTemplate} from "./character-pose-frame-presets";
import { characterReactionEnvelopeTemplate } from "./character-reaction-envelope";
import { validateStoryMotionAxisTiming, validateStoryMotionTracks, validateStoryMotionEnvelope } from "@world-studio/story-language";
import {characterPoseTrackTemplate} from './character-pose-tracks';
import {CHARACTER_TRACK_INSPIRATIONS} from './character-track-recipe-catalog';
import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { STORY_MOTION_PARAMETERS, STORY_EXIT_MOTIONS, validateStoryMotionCurve, storyMotionParameters, resolveStoryMotionHandoff, storyMotionError, inspectDirectiveArguments, readStoryMotion, type StoryMotion, type P0BatchOperation } from "@world-studio/story-language";
import { directionStageContext } from "./direction-stage-context";
import { resolvePreviewCharacterGeometry } from "./preview-media-runtime";
import { validCharacterPlacement, type CharacterPlacement } from "./character-placement";
import { skinPreviewProject } from "./player-skin-preview";

export interface MotionPreset { readonly name: string; readonly target: "character" | "text"; readonly motion: StoryMotion }
const preset = (name: string, target: MotionPreset["target"], kind: StoryMotion["kind"], duration = 700, repeat = 1): MotionPreset => ({ name, target, motion: { kind, duration, strength: 1, easing: "ease-in-out", repeat } });
export const BUILTIN_MOTION_PRESETS: readonly MotionPreset[] = [
  preset("柔和入场", "character", "fade-in"), preset("轻步入场", "character", "rise-in"), preset("渐隐退场", "character", "fade-out"),
  preset("人物强调", "character", "pulse", 600), preset("轻柔呼吸", "character", "breathe", 2400, 3), preset("停止人物动效", "character", "none"),
  { ...preset("持续呼吸", "character", "breathe", 2400), motion: { ...preset("持续呼吸", "character", "breathe", 2400).motion, loop: true } },
  { ...preset("轻轻摇摆", "character", "sway", 2200), motion: { ...preset("轻轻摇摆", "character", "sway", 2200).motion, loop: true } },
  { ...preset("悬浮起伏", "character", "float", 2000), motion: { ...preset("悬浮起伏", "character", "float", 2000).motion, loop: true } },
  preset("紧张轻颤", "character", "shake", 300, 4), preset("轻轻点头", "character", "nod", 600, 2),
  {name:'错峰探身招呼',target:'character',motion:{...preset('','character','nod',1600).motion,shape:{x:0,y:0,rotation:0,scale:1,tracks:characterPoseTrackTemplate('greet')}}},
  {name:'轻摆后安心站稳',target:'character',motion:{...preset('','character','pulse',1800).motion,shape:{x:0,y:0,rotation:0,scale:1,tracks:characterPoseTrackTemplate('settle')}}},
  ...CHARACTER_TRACK_INSPIRATIONS.map(p=>({name:p.name,target:'character' as const,motion:p.clip})),
  {name:"逐帧侧身回应",target:"character",motion:{...preset("","character","nod",1200).motion,shape:{x:18,y:0,rotation:6,scale:1.03,envelope:characterPoseFrameTemplate("respond","px")}}},
  {name:"逐帧轻快跳起",target:"character",motion:{...preset("","character","pulse",1000).motion,shape:{x:0,y:-18,rotation:3,scale:1.03,envelope:characterPoseFrameTemplate("hop","px")}}},
  {name:"蓄力后认真点头",target:"character",motion:{...preset("","character","nod",1200).motion,shape:{x:0,y:3,rotation:6,scale:1.015,envelope:characterReactionEnvelopeTemplate(0)}}},
  {name:"轻快回弹强调",target:"character",motion:{...preset("","character","pulse",850).motion,shape:{x:0,y:-3,rotation:-2,scale:1.06,envelope:characterReactionEnvelopeTemplate(1)}}},
  { name: "轻步登场与呼吸", target: "character", motion: { ...preset("", "character", "breathe", 2400).motion, loop: true, composition: { entrance: preset("", "character", "rise-in", 600).motion, sequence: "after-entry", idleDelay: 0, reactionDelay: 0 } } },
  { name: "呼吸中的轻轻点头", target: "character", motion: { ...preset("", "character", "breathe", 2400).motion, loop: true, composition: { reaction: preset("", "character", "nod", 600, 2).motion, sequence: "together", idleDelay: 0, reactionDelay: 0 } } },
  { name: "悬浮登场与惊讶", target: "character", motion: { ...preset("", "character", "float", 2400).motion, loop: true, composition: { entrance: preset("", "character", "fade-in", 800).motion, reaction: preset("", "character", "shake", 250, 3).motion, sequence: "after-entry", idleDelay: 0, reactionDelay: 150 } } },
  { name:"只换表情，保持演出", target:"character", motion:{...preset("","character","none").motion,handoff:"keep",portraitFade:300} },
  { name:"延续动作并点头", target:"character", motion:{...preset("","character","none").motion,handoff:"reaction",portraitFade:250,composition:{reaction:preset("","character","nod",600,2).motion,sequence:"together",idleDelay:0,reactionDelay:0}} },
  { name:"延续动作并轻颤", target:"character", motion:{...preset("","character","none").motion,handoff:"reaction",portraitFade:250,composition:{reaction:preset("","character","shake",300,3).motion,sequence:"together",idleDelay:0,reactionDelay:0}} },
  {name:"点头告别后淡出",target:"character",motion:{...preset("","character","breathe",2400).motion,loop:true,composition:{reaction:preset("","character","nod",600,2).motion,sequence:"together",idleDelay:0,reactionDelay:0,exit:{kind:"fade-out",duration:700,strength:1,easing:"ease-in-out",repeat:1,direction:"right",distance:48,scale:.75},exitAfter:"after-reaction",exitDelay:200}}},
  {name:"轻步登场后向右离开",target:"character",motion:{...preset("","character","none").motion,composition:{entrance:preset("","character","rise-in",600).motion,sequence:"after-entry",idleDelay:0,reactionDelay:0,exit:{kind:"slide-out",duration:800,strength:1,easing:"ease-in",repeat:1,direction:"right",distance:80,scale:.75},exitAfter:"after-entry",exitDelay:1200}}},
  {name:"延续动作，回应后缩小离开",target:"character",motion:{...preset("","character","none").motion,handoff:"reaction",composition:{reaction:preset("","character","nod",600).motion,sequence:"together",idleDelay:0,reactionDelay:100,exit:{kind:"shrink-out",duration:700,strength:1,easing:"ease-in-out",repeat:1,direction:"right",distance:48,scale:.6},exitAfter:"after-reaction",exitDelay:100}}},
  { name:"从左侧轻步登场", target:"character", motion:{...preset("","character","rise-in",900).motion,shape:{x:-80,y:8,rotation:-3,scale:.96}} },
  { name:"斜向轻盈浮动", target:"character", motion:{...preset("","character","float",2600).motion,loop:true,shape:{x:10,y:-12,rotation:1,scale:1.008}} },
  { name:"侧身回应", target:"character", motion:{...preset("","character","nod",650,2).motion,shape:{x:6,y:2,rotation:-5,scale:1}} },
  { name:"绕脚底轻摆",target:"character",motion:{...preset("","character","sway",2800).motion,loop:true,shape:{x:0,y:0,rotation:-5,scale:1,pivotX:50,pivotY:100}} },
  { name:"随立绘轻盈起伏",target:"character",motion:{...preset("","character","float",3000).motion,loop:true,shape:{x:0,y:-2,rotation:0,scale:1.012,unit:"character",pivotX:50,pivotY:100}} },
  { name:"从舞台左侧轻入",target:"character",motion:{...preset("","character","rise-in",1100).motion,shape:{x:-12,y:0,rotation:-2,scale:.97,unit:"stage",pivotX:50,pivotY:100}} },
  { name:"两段转折后轻盈登场",target:"character",motion:{...preset("","character","rise-in",2400).motion,shape:{x:-18,y:0,rotation:-3,scale:.96,unit:"stage",pivotX:50,pivotY:100,path:{control1X:-10,control1Y:-10,control2X:-17,control2Y:-7,time:1,hold:0,via:[{x:-8,y:-6,control1X:-2,control1Y:-9,control2X:-5,control2Y:-9,time:1,hold:.5}]}}} },
  { name:"绕行停留再浮动",target:"character",motion:{...preset("","character","float",3600).motion,loop:true,shape:{x:5,y:-2,rotation:1,scale:1.01,unit:"stage",path:{control1X:3,control1Y:-6,control2X:5,control2Y:-4,time:2,hold:.5,via:[{x:2,y:-4,control1X:.5,control1Y:-2,control2X:1.5,control2Y:-5,time:1,hold:1}]}}} },
  { name:"分段告别并停留",target:"character",motion:{...preset("","character","none").motion,composition:{sequence:"together",idleDelay:0,reactionDelay:0,exit:{kind:"slide-out",duration:4000,strength:1,easing:"linear",repeat:1,direction:"right",distance:18,scale:.75,unit:"stage",path:{x:18,y:-2,control1X:12,control1Y:-10,control2X:17,control2Y:-6,time:1,hold:0,via:[{x:8,y:-6,control1X:2,control1Y:-10,control2X:6,control2Y:-10,time:1,hold:2}]}},exitAfter:"at-time",exitDelay:500}} },
  { name:"沿弧线轻盈登场",target:"character",motion:{...preset("","character","rise-in",1800).motion,shape:{x:-18,y:2,rotation:-3,scale:.96,unit:"stage",pivotX:50,pivotY:100,path:{control1X:-4,control1Y:-10,control2X:-15,control2Y:-8}}} },
  { name:"沿S形持续浮动",target:"character",motion:{...preset("","character","float",3200).motion,loop:true,shape:{x:4,y:-3,rotation:1,scale:1.01,unit:"stage",path:{control1X:0,control1Y:-4,control2X:4,control2Y:2}}} },
  { name:"弧线侧身回应",target:"character",motion:{...preset("","character","nod",1400,2).motion,shape:{x:6,y:-2,rotation:-5,scale:1,unit:"character",pivotX:50,pivotY:100,path:{control1X:1,control1Y:-5,control2X:5,control2Y:-4}}} },
  { name:"沿弧线向左退场",target:"character",motion:{...preset("","character","none").motion,composition:{sequence:"together",idleDelay:0,reactionDelay:0,exit:{kind:"slide-out",duration:1500,strength:1,easing:"ease-in-out",repeat:1,direction:"left",distance:16,scale:.75,unit:"stage",path:{x:-16,y:-8,control1X:-4,control1Y:-12,control2X:-12,control2Y:-12}},exitAfter:"at-time",exitDelay:700}} },
  { name:"以脚底为中心缩小离开",target:"character",motion:{...preset("","character","none").motion,composition:{sequence:"together",idleDelay:0,reactionDelay:0,exit:{kind:"shrink-out",duration:1200,strength:1,easing:"ease-in",repeat:1,direction:"down",distance:48,scale:.3,pivotX:50,pivotY:100},exitAfter:"at-time",exitDelay:700}} },
  { name:"沿S形缩小离开",target:"character",motion:{...preset("","character","none").motion,composition:{sequence:"together",idleDelay:0,reactionDelay:0,exit:{kind:"shrink-out",duration:1800,strength:1,easing:"ease-in-out",repeat:1,direction:"right",distance:18,scale:.4,unit:"stage",pivotX:50,pivotY:100,path:{x:18,y:-6,control1X:0,control1Y:-14,control2X:18,control2Y:8}},exitAfter:"at-time",exitDelay:700}} },
  { name:"点头后侧身回应",target:"character",motion:{...preset("","character","breathe",2400).motion,loop:true,composition:{reaction:preset("","character","nod",500).motion,reactionTail:[{clip:{...preset("","character","nod",650).motion,shape:{x:8,y:0,rotation:-5,scale:1}},delay:200}],sequence:"together",idleDelay:0,reactionDelay:100}} },
  { name:"惊讶后点头告别",target:"character",motion:{...preset("","character","none").motion,handoff:"reaction",composition:{reaction:preset("","character","shake",250,2).motion,reactionTail:[{clip:preset("","character","nod",500,2).motion,delay:250}],sequence:"together",idleDelay:0,reactionDelay:150,exit:{kind:"fade-out",duration:700,strength:1,easing:"ease-in-out",repeat:1,direction:"right",distance:48,scale:.75},exitAfter:"after-reaction",exitDelay:200}} },
  { name:"左右回应与强调",target:"character",motion:{...preset("","character","none").motion,composition:{reaction:{...preset("","character","nod",600).motion,shape:{x:-6,y:0,rotation:-4,scale:1}},reactionTail:[{clip:{...preset("","character","nod",600).motion,shape:{x:6,y:0,rotation:4,scale:1}},delay:120},{clip:preset("","character","pulse",500).motion,delay:200}],sequence:"together",idleDelay:0,reactionDelay:0}} },
  {name:"柔顺折返登场",target:"character",motion:{...preset("","character","rise-in",2400).motion,shape:{x:-18,y:0,rotation:-2,scale:.97,unit:"stage",path:{control1X:-12,control1Y:-5,control2X:-16,control2Y:-2,time:1,hold:0,via:[{x:-9,y:-5,control1X:-2,control1Y:-4,control2X:-6,control2Y:-5,time:1,hold:0,tangent:"smooth"}]}}}},
  {name:"对称弧线漂浮",target:"character",motion:{...preset("","character","float",3600).motion,loop:true,shape:{x:6,y:-2,rotation:1,scale:1.01,unit:"stage",path:{control1X:4,control1Y:-4,control2X:6,control2Y:-3,time:1,hold:0,via:[{x:3,y:-4,control1X:0,control1Y:-2,control2X:2,control2Y:-4,time:1,hold:0,tangent:"symmetric"}]}}}},
  {name:"平滑绕行告别",target:"character",motion:{...preset("","character","none").motion,composition:{sequence:"together",idleDelay:0,reactionDelay:0,exit:{kind:"shrink-out",duration:4500,strength:1,easing:"linear",repeat:1,direction:"right",distance:18,scale:.5,unit:"stage",pivotX:50,pivotY:100,path:{x:18,y:-2,control1X:11,control1Y:-4.5,control2X:16,control2Y:-6,time:1,hold:0,via:[{x:8,y:-6,control1X:2,control1Y:-8,control2X:6,control2Y:-7,time:1,hold:1,tangent:"smooth"}]}},exitAfter:"at-time",exitDelay:0}}},
  {name:"停稳后加速告别",target:"character",motion:{...preset("","character","none").motion,composition:{sequence:"together",idleDelay:0,reactionDelay:0,exit:{kind:"slide-out",duration:2400,strength:1,easing:"linear",repeat:1,direction:"right",distance:18,scale:.75,unit:"stage",path:{x:18,y:-2,control1X:11,control1Y:-4,control2X:16,control2Y:-3,time:12,hold:0,easing:"accelerate",via:[{x:8,y:-6,control1X:2,control1Y:-8,control2X:6,control2Y:-7,time:8,hold:4,tangent:"smooth",easing:"decelerate"}]}},exitAfter:"at-time",exitDelay:0}}},
  {name:"柔和启停浮动",target:"character",motion:{...preset("","character","float",4000).motion,easing:"linear",loop:true,shape:{x:6,y:-2,rotation:1,scale:1.01,unit:"stage",path:{control1X:2,control1Y:-5,control2X:5,control2Y:-4,easing:"smooth"}}}},
  {name:"先快后慢登场",target:"character",motion:{...preset("","character","rise-in",2200).motion,easing:"linear",shape:{x:-18,y:0,rotation:-2,scale:.97,unit:"stage",path:{control1X:-6,control1Y:-6,control2X:-14,control2Y:-4,easing:"accelerate"}}}},
  {name:"犹豫后轻声回应",target:"character",motion:{...preset("","character","breathe",3200).motion,loop:true,shape:{x:0,y:0,rotation:0,scale:1.008},composition:{entrance:{...preset("","character","fade-in",1000).motion},reaction:{...preset("","character","shake",380).motion,shape:{x:-2,y:0,rotation:-.6,scale:1}},reactionTail:[{clip:{...preset("","character","nod",900).motion,shape:{x:0,y:2,rotation:1.2,scale:1}},delay:450}],sequence:"after-entry",idleDelay:0,reactionDelay:200}}},
  {name:"俏皮探身打招呼",target:"character",motion:{...preset("","character","sway",2800).motion,loop:true,shape:{x:0,y:0,rotation:-.7,scale:1,pivotX:50,pivotY:100},composition:{entrance:{...preset("","character","rise-in",750).motion,shape:{x:-5,y:2,rotation:-6,scale:.96,unit:"character",pivotX:50,pivotY:100}},reaction:{...preset("","character","nod",550).motion,shape:{x:1,y:1,rotation:3,scale:1.01,unit:"character"}},reactionTail:[{clip:preset("","character","pulse",500).motion,delay:140}],sequence:"after-entry",idleDelay:0,reactionDelay:120}}},
  {name:"惊讶后安心微动",target:"character",motion:{...preset("","character","breathe",3000).motion,loop:true,composition:{reaction:{...preset("","character","pulse",420).motion,shape:{x:0,y:-2,rotation:-1,scale:1.055}},reactionTail:[{clip:{...preset("","character","nod",1100).motion,shape:{x:0,y:2,rotation:1.5,scale:1}},delay:350}],sequence:"together",idleDelay:0,reactionDelay:100}}},
  {name:"郑重点头后鞠躬离场",target:"character",motion:{...preset("","character","none").motion,composition:{reaction:{...preset("","character","nod",800).motion,shape:{x:0,y:3,rotation:3,scale:1,pivotX:50,pivotY:100}},reactionTail:[{clip:{...preset("","character","nod",1200).motion,shape:{x:0,y:7,rotation:8,scale:.97,pivotX:50,pivotY:100}},delay:300}],sequence:"together",idleDelay:0,reactionDelay:150,exit:{kind:"fade-out",duration:1000,strength:1,easing:"ease-in-out",repeat:1,direction:"right",distance:0,scale:1},exitAfter:"after-reaction",exitDelay:400}}},
  preset("文字墨色强调", "text", "text-ink", 1000), preset("文字轻提", "text", "text-rise", 900), preset("停止文字动效", "text", "none")
];
export const motionParameters = storyMotionParameters;
export function validateMotionPreset(value: unknown): value is MotionPreset {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as MotionPreset;
  if (Object.keys(p).some(key => !["name", "target", "motion"].includes(key)) || typeof p.name !== "string" || p.name.trim() !== p.name || !p.name || p.name.length > 60 || !["character", "text"].includes(p.target) || !p.motion || typeof p.motion !== "object") return false;
  if (Object.keys(p.motion).filter(key => !["loop", "composition", "handoff", "portraitFade", "shape", "phaseModes"].includes(key)).sort().join(",") !== "duration,easing,kind,repeat,strength" || Object.hasOwn(p.motion,"loop") && typeof p.motion.loop !== "boolean" || !Number.isInteger(p.motion.duration) || !Number.isInteger(p.motion.repeat) || typeof p.motion.strength !== "number") return false;
  if(p.motion.phaseModes !== undefined && (!p.motion.phaseModes || typeof p.motion.phaseModes !== "object" || Array.isArray(p.motion.phaseModes) || Object.keys(p.motion.phaseModes).sort().join(",") !== "entrance,exit,idle,reaction" || Object.values(p.motion.phaseModes).some(mode=>!["keep","replace","cancel"].includes(mode))))return false;
  if (p.motion.shape !== undefined) {
    const shape=p.motion.shape;
    if (!shape || typeof shape !== "object" || Array.isArray(shape) || Object.keys(shape).filter(key=>!["unit","pivotX","pivotY","path","envelope","tracks","timing"].includes(key)).sort().join(",") !== "rotation,scale,x,y" || Object.entries(shape).some(([key,value])=>key === "timing"?!validateStoryMotionAxisTiming(value):key === "tracks"?!validateStoryMotionTracks(value,(shape.unit ?? "px") === "px"?240:100):key === "envelope"?!validateStoryMotionEnvelope(value,(shape.unit ?? "px") === "px"?240:100):key === "path"?!validateStoryMotionCurve(value,(shape.unit ?? "px") === "px"?240:100):key === "unit"?!["px","stage","character"].includes(String(value)):typeof value !== "number" || !Number.isFinite(value))) return false;
  }
  if (p.motion.portraitFade !== undefined && (!Number.isInteger(p.motion.portraitFade) || p.motion.portraitFade < 0 || p.motion.portraitFade > 2000)) return false;
  if (p.motion.duration < 100 || p.motion.duration > 5000 || p.motion.repeat < 1 || p.motion.repeat > 8 || !["linear", "ease-in", "ease-out", "ease-in-out"].includes(p.motion.easing) || ![.25,.5,.75,1,1.25,1.5,1.75,2].includes(p.motion.strength)) return false;
  if (p.motion.kind === "none" && p.motion.loop) return false;
  if (p.motion.composition !== undefined) {
    const c = p.motion.composition;
    if (!c || typeof c !== "object" || Array.isArray(c) || Object.keys(c).some(key => !["entrance", "reaction", "reactionTail", "sequence", "entranceDelay", "idleDelay", "reactionDelay", "exit", "exitAfter", "exitDelay"].includes(key)) || !["together", "after-entry"].includes(c.sequence) || !Number.isInteger(c.idleDelay) || !Number.isInteger(c.reactionDelay) || c.idleDelay < 0 || c.reactionDelay < 0 || c.idleDelay > 5000 || c.reactionDelay > 5000) return false;
    if(c.entranceDelay !== undefined && (!Number.isInteger(c.entranceDelay) || c.entranceDelay<0 || c.entranceDelay>5000))return false;
    for (const clip of [c.entrance, c.reaction]) if (clip !== undefined && (!clip || typeof clip !== "object" || Object.keys(clip).filter(key=>key !== "shape").sort().join(",") !== "duration,easing,kind,repeat,strength" || !validateMotionPreset({ name: "组合单项", target: "character", motion: clip }))) return false;
    if(c.reactionTail !== undefined && (!c.reaction || !Array.isArray(c.reactionTail) || c.reactionTail.length<1 || c.reactionTail.length>5 || !c.reactionTail.every(step=>step && typeof step === "object" && Object.keys(step).sort().join(",") === "clip,delay" && Number.isInteger(step.delay) && step.delay>=0 && step.delay<=5000 && step.clip && typeof step.clip === "object" && !Array.isArray(step.clip) && Object.keys(step.clip).filter(key=>key !== "shape").sort().join(",") === "duration,easing,kind,repeat,strength" && validateMotionPreset({name:"连续单项",target:"character",motion:step.clip}))))return false;
    if(c.exit !== undefined){const e=c.exit;if(!e || typeof e !== "object" || Array.isArray(e) || Object.keys(e).filter(key=>!["unit","pivotX","pivotY","path","envelope","timing"].includes(key)).sort().join(",") !== "direction,distance,duration,easing,kind,repeat,scale,strength" || !(STORY_EXIT_MOTIONS as readonly unknown[]).includes(e.kind) || e.repeat !== 1 || !["left","right","up","down"].includes(e.direction) || typeof e.distance !== "number" || !Number.isFinite(e.distance) || ((e.unit ?? "px") === "px" && !Number.isInteger(e.distance)) || e.distance<0 || e.distance>((e.unit ?? "px") === "px"?240:100) || typeof e.scale !== "number" || !Number.isFinite(e.scale) || e.scale<.1 || e.scale>1 || Number(e.scale.toFixed(2)) !== e.scale || !validateMotionPreset({name:"退场单项",target:"character",motion:{kind:"fade-out",duration:e.duration,strength:e.strength,easing:e.easing,repeat:1}}))return false;}
    if(c.exit){const e=c.exit;if(e.timing!==undefined&&!validateStoryMotionAxisTiming(e.timing,["scale","opacity"]))return false;if(e.unit !== undefined && !["px","stage","character"].includes(e.unit) || [e.pivotX,e.pivotY].some(value=>value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) || (e.pivotX === undefined) !== (e.pivotY === undefined))return false;if(e.path && !validateStoryMotionCurve(e.path,(e.unit ?? "px") === "px"?240:100,true))return false;if(Object.hasOwn(e,"path") && !e.path)return false;}
    if(c.exitDelay !== undefined && (!Number.isInteger(c.exitDelay) || c.exitDelay<0 || c.exitDelay>10000))return false;
    if(c.exitAfter !== undefined && !["after-reaction","after-entry","after-idle","at-time"].includes(c.exitAfter))return false;
  }
  return !storyMotionError(p.target === "text" ? "textbox" : "show", p.target === "text" ? "set" : p.motion.kind === "fade-out" ? "hide" : "show", { ...motionParameters(p.motion), asset: "preview_actor" });
}
export function readMotionPresets(project: CanonicalProject): readonly MotionPreset[] {
  const values = project.ui.preservedFields?.motionPresets;
  if (values === undefined) return [];
  if (!Array.isArray(values) || values.length > 32 || !values.every(validateMotionPreset) || new Set(values.map(p => p.name)).size !== values.length) throw Error("工程中的动效预设库无效，请保留工程并修复；内置预设仍可使用。");
  return values;
}
export function writeMotionPresets(project: CanonicalProject, values: readonly MotionPreset[]): CanonicalProject {
  if (values.length > 32 || !values.every(validateMotionPreset) || new Set(values.map(p => p.name)).size !== values.length) throw Error("最多保存 32 个不同名称的有效动效预设。");
  return { ...project, ui: { ...project.ui, preservedFields: { ...project.ui.preservedFields, motionPresets: JSON.parse(JSON.stringify(values)) as JsonObject[] } } };
}
export function exportMotionPreset(p: MotionPreset): string {
  if (!validateMotionPreset(p)) throw Error("请先修正动效参数与名称。");
  return JSON.stringify({ format: "world-story-motion", schemaVersion: 1, preset: p }, null, 2);
}
export function importMotionPreset(text: string): MotionPreset {
  if (new TextEncoder().encode(text).length > 65536) throw Error("动效配置最大 64 KB。");
  let value;
  try { value = JSON.parse(text); } catch { throw Error("无法读取动效配置，请选择 .worldmotion.json 文件。"); }
  if (!value || Object.keys(value).sort().join(",") !== "format,preset,schemaVersion" || value.format !== "world-story-motion" || value.schemaVersion !== 1 || !validateMotionPreset(value.preset)) throw Error("配置格式或参数无效；当前草稿未更改。");
  return value.preset;
}
const argumentsRaw = (values: Readonly<Record<string, string>>) => Object.entries(values).map(([key, value]) => `${key}=${value}`).join(" ");
/** Cues generated for one reading line form a contiguous group, one per object. */
export function lineMotionCue(statements: readonly StoryStatement[], selectedId: string, target: MotionPreset["target"], slot: string) {
  const index = statements.findIndex(item => item.id === selectedId), selected = statements[index];
  const matches = (item: StoryStatement) => item.kind === "direction" && item.command === (target === "text" ? "textbox" : "show") &&
    (target === "text" ? inspectDirectiveArguments(item.summary).parameters.action === "motion" : (inspectDirectiveArguments(item.summary).parameters.slot ?? "primary") === slot);
  if (selected?.kind === "direction") return matches(selected) ? selected : undefined;
  if (selected?.kind !== "dialogue" && selected?.kind !== "narration") return;
  for (let cursor = index - 1; cursor >= 0; cursor--) {
    const item = statements[cursor]!;
    if (item.kind !== "direction" || !item.id.startsWith("motion_cue_")) break;
    if (matches(item)) return item;
  }
}

export function selectedObjectMotion(statements: readonly StoryStatement[], selectedId: string, target: MotionPreset["target"], slot: string): StoryMotion | undefined {
  const cue = lineMotionCue(statements, selectedId, target, slot);
  if (cue?.kind !== "direction") return;
  const parameters = inspectDirectiveArguments(cue.summary).parameters;
  return readStoryMotion(cue.command, parameters.action ?? (cue.command === "show" ? "show" : "set"), parameters);
}

function baseMotionApplication(statements: readonly StoryStatement[], selectedId: string, p: MotionPreset, slot: string, createId: (prefix: string) => string, sceneId: string): readonly P0BatchOperation[] {
  if (!validateMotionPreset(p)) throw Error("请先修正动效参数。");
  const index = statements.findIndex(item => item.id === selectedId), selected = statements[index];
  if (!selected) throw Error("当前步骤已变化，请重新选择。");
  const fields = motionParameters(p.motion), command = p.target === "character" ? "show" : "textbox";
  if (selected.kind === "direction" && selected.command === command) {
    const inspected = inspectDirectiveArguments(selected.summary);
    if (inspected.duplicateKeys.length || inspected.positional.length) throw Error("请先在演出参数中修正重复或旧式参数。");
    const values = { ...inspected.parameters };
    STORY_MOTION_PARAMETERS.forEach(key => delete values[key]);
    Object.assign(values, fields);
    if (command === "show" && (p.motion.kind !== "none" || p.motion.composition || p.motion.handoff || p.motion.portraitFade !== undefined)) {
      if (!values.asset) {
        const slot = values.slot ?? "primary";
        const layer = directionStageContext(statements, index + 1).characters.find(item => (item.slot ?? "primary") === slot)
          ?? directionStageContext(statements, index).characters.find(item => (item.slot ?? "primary") === slot);
        if (!layer) throw Error("当前步骤没有可确认的人物素材，请先选择一个角色出场步骤。");
        Object.assign(values, { ...Object.fromEntries(Object.entries(resolvePreviewCharacterGeometry(layer)).map(([key, value]) => [key, String(value)])), ...values, asset: layer.assetId, z: String(layer.z ?? 0) });
        delete values.position;
        if (layer.expression) values.expression = layer.expression;
      }
      values.action = p.motion.kind === "fade-out" ? "hide" : "show";
      ["transition", "transitionAsset", "duration", "easing", "curve", "control1X", "control1Y", "control2X", "control2Y"].forEach(key => delete values[key]);
      if (values.action === "hide") delete values.expression;
    }
    if (command === "textbox" && values.action === "motion") delete values.template;
    else if (command === "textbox") throw Error("请选中要强调的文字或已有的文字动效步骤，不要替换对白框设置。");
    if (command === "show" && values.action === "hide" && p.motion.kind === "none") {
      if (values.asset) values.action = "show";
      else ["z", "position", "x", "y", "scale", "rotation", "anchorX", "anchorY"].forEach(key => delete values[key]);
    }
    return [{ kind: "update", statementId: selected.id, patch: { argumentsRaw: argumentsRaw(values) } }];
  }
  if (selected.kind !== "dialogue" && selected.kind !== "narration") throw Error("请先选中一句对白、旁白或对应的演出步骤。");
  const existing = lineMotionCue(statements, selectedId, p.target, slot);
  // Character and text cues may be interleaved; keep the existing text restoration.
  if (existing && (p.target !== "text" || statements.slice(index + 1).some((item, offset, rest) =>
      item.kind === "direction" && item.command === "textbox" && item.id.startsWith("motion_reset_") && rest.slice(0, offset).every(before => before.kind === "direction" && before.id.startsWith("motion_reset_"))))) {
    return baseMotionApplication(statements, existing.id, p, slot, createId, sceneId);
  }
  let values: Record<string, string>;
  if (p.target === "text") values = { action: "motion", ...fields };
  else {
    const layer = directionStageContext(statements, index).characters.find(item => item.slot === slot);
    if (!layer) throw Error("请选择当前场景已出场的人物；也可先添加角色出场步骤。");
    values = { action: p.motion.kind === "fade-out" ? "hide" : "show", asset: layer.assetId, slot, z: String(layer.z ?? 0), ...Object.fromEntries(Object.entries(resolvePreviewCharacterGeometry(layer)).map(([key, value]) => [key, String(value)])), ...fields };
    if (layer.expression && values.action !== "hide") values.expression = layer.expression;
  }
  const operations: P0BatchOperation[] = [{ kind: "insert", afterId: statements[index - 1]?.id ?? sceneId, node: { kind: "directive", id: createId("motion_cue"), command, argumentsRaw: argumentsRaw(values) } }];
  const priorMotion = statements.slice(0, index).filter(item => item.kind === "direction" && item.command === "textbox" && inspectDirectiveArguments(item.summary).parameters.action === "motion").at(-1);
  if (p.target === "text") operations.push({ kind: "insert", afterId: selected.id, node: { kind: "directive", id: createId("motion_reset"), command: "textbox", argumentsRaw: priorMotion?.kind === "direction" ? priorMotion.summary : "action=motion motion=none" } });
  return operations;
}
export type CharacterMotionScope="hold"|"line";
export interface CharacterMotionOptions {readonly scope?:CharacterMotionScope;readonly assetId?:string;readonly geometry?:CharacterPlacement;}
export function lineCharacterMotionReset(statements:readonly StoryStatement[],selectedId:string,slot:string){
 const index=statements.findIndex(row=>row.id === selectedId);if(index<0)return;
 for(let cursor=index+1;cursor<statements.length;cursor++){const row=statements[cursor]!;if(row.kind !== "direction" || !row.id.startsWith("motion_reset_"))break;if(row.command === "show" && (inspectDirectiveArguments(row.summary).parameters.slot ?? "primary") === slot)return row;}
}
export function effectiveCharacterMotion(statements:readonly StoryStatement[],selectedId:string,slot:string):StoryMotion|undefined {
 const index=statements.findIndex(row=>row.id === selectedId),end=index+(statements[index]?.kind === "direction"?1:0);
 return characterMotionBefore(statements,end,slot);
}
export function precedingCharacterMotion(statements:readonly StoryStatement[],selectedId:string,slot:string):StoryMotion|undefined {
 const cue=lineMotionCue(statements,selectedId,"character",slot),boundary=statements.findIndex(row=>row.id === (cue?.id ?? selectedId));
 return characterMotionBefore(statements,boundary,slot);
}
function characterMotionBefore(statements:readonly StoryStatement[],end:number,slot:string):StoryMotion|undefined {
 let current:StoryMotion|undefined;
 for(const row of statements.slice(0,end)){if(row.kind !== "direction" || row.command !== "show")continue;const p=inspectDirectiveArguments(row.summary).parameters;if((p.slot ?? "primary") !== slot)continue;
  if(p.action === "hide"){current=undefined;continue;}const next=readStoryMotion("show",p.action ?? "show",p);current=next?resolveStoryMotionHandoff(current,next):undefined;}
 return current;
}
export function motionApplication(statements:readonly StoryStatement[],selectedId:string,p:MotionPreset,slot:string,createId:(prefix:string)=>string,sceneId:string,options:CharacterMotionOptions={}):readonly P0BatchOperation[] {
 const operations=[...baseMotionApplication(statements,selectedId,p,slot,createId,sceneId)];if(p.target !== "character")return operations;
 const index=statements.findIndex(row=>row.id === selectedId),selected=statements[index]!,reset=lineCharacterMotionReset(statements,selectedId,slot),scope=options.scope ?? (reset?"line":"hold");
 if(options.assetId){if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(options.assetId))throw Error("请选择有效的人物立绘素材。");const first=operations[0]!;let raw=first.kind === "update"?String(first.patch.argumentsRaw):first.kind === "insert" && first.node.kind === "directive"?first.node.argumentsRaw:undefined;
  if(raw !== undefined){const values:Record<string,string>={...inspectDirectiveArguments(raw).parameters,asset:options.assetId};delete values.expression;
   if(values.action === "move"){const layer=directionStageContext(statements,index+1).characters.find(row=>row.slot === slot);if(!layer)throw Error("当前人物已不在舞台。");Object.assign(values,{...Object.fromEntries(Object.entries(resolvePreviewCharacterGeometry(layer)).map(([key,value])=>[key,String(value)])),action:"show",z:String(layer.z ?? 0)});["duration","transition","easing","curve","control1X","control1Y","control2X","control2Y"].forEach(key=>delete values[key]);}
   raw=argumentsRaw(values);operations[0]=first.kind === "update"?{...first,patch:{...first.patch,argumentsRaw:raw}}:first.kind === "insert" && first.node.kind === "directive"?{...first,node:{...first.node,argumentsRaw:raw}}:first;}}
 if(options.geometry){
  if(!validCharacterPlacement(options.geometry))throw Error("请检查人物站位：位置0–100、缩放0.1–4、旋转−360–360、锚点0–1。");
  const first=operations[0]!,raw=first.kind === "update"?String(first.patch.argumentsRaw):first.kind === "insert" && first.node.kind === "directive"?first.node.argumentsRaw:undefined;
  if(raw !== undefined){const values:Record<string,string>={...inspectDirectiveArguments(raw).parameters,...Object.fromEntries(Object.entries(options.geometry).map(([key,value])=>[key,String(value)]))};delete values.position;
   if(values.action === "move"){const layer=directionStageContext(statements,index+1).characters.find(row=>row.slot === slot) ?? directionStageContext(statements,index).characters.find(row=>row.slot === slot);if(!layer)throw Error("当前人物已不在舞台。");Object.assign(values,{action:"show",asset:layer.assetId,z:String(layer.z ?? 0),...(layer.expression?{expression:layer.expression}:{})});["duration","transition","transitionAsset","easing","curve","control1X","control1Y","control2X","control2Y"].forEach(key=>delete values[key]);}
   const next=argumentsRaw(values);operations[0]=first.kind === "update"?{...first,patch:{...first.patch,argumentsRaw:next}}:first.kind === "insert" && first.node.kind === "directive"?{...first,node:{...first.node,argumentsRaw:next}}:first;
  }
 }
 if(selected.kind !== "dialogue" && selected.kind !== "narration")return operations;
 if(scope === "hold"){if(reset)operations.push({kind:"delete",statementId:reset.id});return operations;}
 if(reset)return operations;
 const cue=lineMotionCue(statements,selectedId,"character",slot),boundary=cue?statements.findIndex(row=>row.id === cue.id):index,layer=directionStageContext(statements,boundary).characters.find(row=>row.slot === slot);
 if(!layer)throw Error("没有可恢复的人物配置，请改为保持到后续人物演出。");
 const motion=characterMotionBefore(statements,boundary,slot);
 const values={action:"show",asset:layer.assetId,slot,z:String(layer.z ?? 0),...Object.fromEntries(Object.entries(resolvePreviewCharacterGeometry(layer)).map(([key,value])=>[key,String(value)])),...(layer.expression?{expression:layer.expression}:{}),...(motion?motionParameters(motion):{motion:"none"})};
 operations.push({kind:"insert",afterId:selectedId,node:{kind:"directive",id:createId("motion_reset"),command:"show",argumentsRaw:argumentsRaw(values)}});return operations;
}
/** Preview the same source cue in the formal, always-muted, isolated Player. */
export function motionPreviewProject(project: CanonicalProject, statements: readonly StoryStatement[], selectedId: string, operations: readonly P0BatchOperation[], target: MotionPreset["target"], slot = "primary",startAtResult=false,isolatedSlot=false): CanonicalProject | null {
  // A newly staged portrait is previewable even before the author writes the first line.
  const sourceScene = project.scenes.find(scene => project.scripts[scene.id]?.statements.some(row => row.id === selectedId));
  const previewSource = sourceScene ? { ...project, manifest: { ...project.manifest, entrySceneId: sourceScene.id } } : project;
  const base = skinPreviewProject(previewSource, "title", "motion_preview");
  if (!base) return null;
  const index = statements.findIndex(item => item.id === selectedId), selected = statements[index];
  const cues = statements.slice(0, index + 1).filter(item => item.kind === "direction" && ["background", "show", "textbox", "camera"].includes(item.command));
  let exported = cues.map(item => ({ ...item }) as JsonObject);
  const cue = operations[0];
  if (cue?.kind === "update") {
    exported = exported.map(item => item.id === cue.statementId ? { ...item, summary: String(cue.patch.argumentsRaw) } : item);
  } else if (cue?.kind === "insert" && cue.node.kind === "directive") exported.push({ id: cue.node.id!, kind: "direction", command: cue.node.command, summary: cue.node.argumentsRaw });
  // Single-reaction authoring needs the selected clip's clock. Keep the other portraits
  // in context, with the same fixed geometry, without running their earlier performances.
  if(isolatedSlot && target === "character")directionStageContext(statements,index).characters.filter(layer=>(layer.slot ?? "primary") !== slot).forEach((layer,i)=>{
    exported.push({id:`motion_preview_still_${i}`,kind:"direction",command:"show",summary:argumentsRaw({action:"show",asset:layer.assetId,slot:layer.slot ?? "primary",z:String(layer.z ?? 0),...Object.fromEntries(Object.entries(resolvePreviewCharacterGeometry(layer)).map(([key,value])=>[key,String(value)])),...(layer.expression?{expression:layer.expression}:{}),motion:"none",motionHandoff:"replace"})});
  });
  const sample = selected && ["dialogue", "narration"].includes(selected.kind) ? { ...selected } : { id: "motion_preview_line", kind: "narration", textId: "motion_preview_words", text: target === "text" ? "写给明天的一句话，在这里看见轻微的强调。" : "人物动效不会阻止继续阅读。" };
  const handoffCue=cue?.kind === "update"?cue.statementId:cue?.kind === "insert" && cue.node.kind === "directive"?cue.node.id:undefined;
  const handoffIndex=exported.findIndex(row=>row.id === handoffCue),handoffParameters=handoffIndex>=0?inspectDirectiveArguments(String(exported[handoffIndex]!.summary)).parameters:{};
  if(!startAtResult && target === "character" && handoffIndex>0 && (handoffParameters.motionHandoff === "keep" || handoffParameters.motionHandoff === "reaction" || handoffParameters.motionHandoff === "phases" || Number(String(handoffParameters.portraitFade ?? "0ms").slice(0,-2))>0)) exported.splice(handoffIndex,0,{id:"motion_preview_before",kind:"narration",textId:"motion_preview_before_words",text:"切换前的人物表现。继续下一句，查看表情与动效如何交接。"});
  const resetInsert=operations.find(row=>row.kind === "insert" && row.afterId === selectedId && row.node.kind === "directive" && row.node.command === "show");
  const resetExisting=target === "character"?lineCharacterMotionReset(statements,selectedId,slot):undefined;
  const reset=resetInsert?.kind === "insert" && resetInsert.node.kind === "directive"?{id:resetInsert.node.id!,kind:"direction",command:"show",summary:resetInsert.node.argumentsRaw}:resetExisting && !operations.some(row=>row.kind === "delete" && row.statementId === resetExisting.id)?{...resetExisting}:undefined;
  const after=target === "character" && reset?[reset as JsonObject,{id:"motion_preview_after",kind:"narration",textId:"motion_preview_after_words",text:"下一句：已恢复之前的人物配置。"}]:target === "character" && (handoffParameters.motionExit || handoffParameters.motionHandoff === "keep" || handoffParameters.motionHandoff === "reaction" || handoffParameters.motionHandoff === "phases")?[{id:"motion_preview_after",kind:"narration",textId:"motion_preview_after_words",text:"下一句：退场与人物表现按时间继续，替换演出前保留当前状态。"}]:[];
  const sceneId = base.manifest.entrySceneId;
  return { ...base, scripts: { [sceneId]: { schemaVersion: 1, sceneId, statements: [...exported, sample as JsonObject, ...after, { id: "motion_preview_end", kind: "end", endingName: "动效预览结束" }] } } };
}
