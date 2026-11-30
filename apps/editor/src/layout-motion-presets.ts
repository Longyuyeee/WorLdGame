import { defaultWebLayoutMotionCue, isWebLayoutMotionTemplates, WEB_LAYOUT_MOTION_EFFECT_LIMIT, WEB_LAYOUT_MOTION_PRESETS, WEB_LAYOUT_MOTION_TEMPLATE_LIMIT, webLayoutMotionEffects, type WebLayoutMotionCue, type WebLayoutMotionPhase, type WebLayoutMotionPreset, type WebLayoutMotionTemplate } from "@world-studio/project-domain";
import { composeMotion, newMotionEffect, withMotionEffects } from "./layout-motion-composition";

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export function visualMotionCue(cue: WebLayoutMotionCue): WebLayoutMotionCue {
  const { loop, trigger: _trigger, stopOn: _stop, retrigger: _retrigger, condition: _condition, ...visual } = cue;
  return clone({ ...visual, ...(!cue.mode && loop ? { repeats: 1 } : {}) });
}
export function saveMotionPreset(library: readonly WebLayoutMotionTemplate[], phase: WebLayoutMotionPhase, cue: WebLayoutMotionCue, name: string, mode: "copy" | "replace") {
  name = name.trim(); if (!name || name.length > 60) throw Error("预设名称请输入 1–60 个字。");
  const sameName = (value: string) => value.trim().toLocaleLowerCase() === name.toLocaleLowerCase();
  const existing = library.find(row => sameName(row.name));
  if ((!existing || mode !== "replace") && library.length >= WEB_LAYOUT_MOTION_TEMPLATE_LIMIT) throw Error(`工程最多保存 ${WEB_LAYOUT_MOTION_TEMPLATE_LIMIT} 个动效预设，请覆盖同名或移除不用的预设。`);
  if (existing && mode === "copy") {
    const base = name;
    for (let n = 1; n <= WEB_LAYOUT_MOTION_TEMPLATE_LIMIT + 1; n++) {
      const suffix = n === 1 ? " · 副本" : ` · 副本 ${n}`;
      name = base.slice(0, 60 - suffix.length) + suffix;
      if (!library.some(row => sameName(row.name))) break;
    }
  }
  const id = existing && mode === "replace" ? existing.id : Array.from({ length: WEB_LAYOUT_MOTION_TEMPLATE_LIMIT + 1 }, (_, n) => `motion_${n + 1}`).find(id => !library.some(row => row.id === id))!;
  const preset: WebLayoutMotionTemplate = { id, name, phase, cue: visualMotionCue(cue) };
  const next = existing && mode === "replace" ? library.map(row => row.id === existing.id ? preset : row) : [...library, preset];
  if (!isWebLayoutMotionTemplates(next)) throw Error("请先修正动效参数，再保存预设。");
  return { preset, library: next };
}
export function motionPresetUnavailable(preset: WebLayoutMotionTemplate, phase: WebLayoutMotionPhase): string {
  const rows = webLayoutMotionEffects(preset.cue, preset.phase);
  if (rows.some(row => !Object.hasOwn(WEB_LAYOUT_MOTION_PRESETS[phase], row.preset))) return "包含当前阶段不支持的效果预设。";
  if (phase !== "emphasis" && rows.some(row => row.repeats !== 1)) return "当前阶段每项只能播放一次，请先在源预设中调整次数。";
  return "";
}
export type MotionPresetApplyMode = "replace" | "append" | "selected";
export function applyMotionPreset(target: WebLayoutMotionCue | undefined, phase: WebLayoutMotionPhase, preset: WebLayoutMotionTemplate, mode: MotionPresetApplyMode, selectedId?: string): WebLayoutMotionCue {
  if (!isWebLayoutMotionTemplates([{ ...preset, id: "motion_valid" }])) throw Error("动效预设格式无效。");
  const reason = motionPresetUnavailable(preset, phase); if (reason) throw Error(reason);
  const source = clone(preset.cue), sourceRows = webLayoutMotionEffects(source, phase);
  if (mode === "selected") {
    const rows = target ? webLayoutMotionEffects(target, phase) : [];
    if (!target || sourceRows.length !== 1 || !rows.some(row => row.id === selectedId)) throw Error("请选择一个效果；只有单项预设能替换所选项。");
    return withMotionEffects(target, rows.map(row => row.id === selectedId ? { ...sourceRows[0]!, id: row.id } : row))!;
  }
  if (mode === "append" && target) {
    let next = target.mode ? clone(target) : composeMotion(target, phase);
    if (webLayoutMotionEffects(next, phase).length + sourceRows.length > WEB_LAYOUT_MOTION_EFFECT_LIMIT) throw Error(`本阶段最多 ${WEB_LAYOUT_MOTION_EFFECT_LIMIT} 项，当前无法追加这组效果。`);
    for (const row of sourceRows) {
      const added = newMotionEffect(next, phase, row.preset, row);
      next = withMotionEffects(next, [...webLayoutMotionEffects(next, phase), { ...added, name: row.name }])!;
    }
    return next;
  }
  // Keep the destination's playback policy, including intentional absence of optional fields.
  return { ...source, ...Object.fromEntries(["loop", "trigger", "stopOn", "retrigger", "condition"].filter(key => target && Object.hasOwn(target, key)).map(key => [key, target![key]])) } as WebLayoutMotionCue;
}
const starter = (id: string, name: string, phase: WebLayoutMotionPhase, presets: WebLayoutMotionPreset[], mode: "parallel" | "sequence" = "parallel"): WebLayoutMotionTemplate => {
  const base = defaultWebLayoutMotionCue(phase, presets[0]!);
  return { id: `motion_builtin_${id}`, name, phase, cue: withMotionEffects({ ...base, mode }, presets.map((preset, n) => ({ ...webLayoutMotionEffects(defaultWebLayoutMotionCue(phase, preset), phase)[0]!, id: `effect_${n + 1}`, repeats: 1, delay: 0 })))! };
};
const customStarter = (id: string, name: string, phase: WebLayoutMotionPhase, custom: NonNullable<WebLayoutMotionCue["custom"]>, finish: "restore" | "hold" = "restore"): WebLayoutMotionTemplate => {
  const base = starter(id, name, phase, ["custom"]);
  return { ...base, cue: { ...base.cue, effectName: name, custom, finish } };
};
export const BUILTIN_MOTION_PRESETS: readonly WebLayoutMotionTemplate[] = [
  starter("entry", "轻浮弹入", "entrance", ["rise", "pop"]), starter("breath", "呼吸与柔光", "emphasis", ["pulse", "glow"]),
  starter("float", "浮动光点", "emphasis", ["float", "glow"]), starter("hover", "轻提亮起", "hover", ["lift", "glow"]),
  starter("click", "按压后闪光", "click", ["press", "glow"], "sequence"), starter("exit", "缩小收起", "exit", ["shrink"]),
  customStarter("diagonal", "斜向轻入", "entrance", { path: "once", tracks: { x: { from: -12, to: 0 }, y: { from: 8, to: 0 }, opacity: { from: 0, to: 100 } } }),
  customStarter("turn", "轻旋呼吸", "emphasis", { path: "roundtrip", tracks: { scale: { from: 100, to: 106 }, rotate: { from: -2, to: 2 } } }),
  customStarter("dock", "轻推停靠", "click", { path: "once", tracks: { x: { from: 0, to: 8 } } }, "hold"),
  customStarter("drift", "柔和淡退", "exit", { path: "once", tracks: { x: { from: 0, to: 10 }, opacity: { from: 100, to: 0 } } }),
  customStarter("gentle-sway", "缓缓摇曳", "emphasis", {path:"roundtrip",tracks:{rotate:{from:-4,to:4}}}),
  customStarter("side-breath", "侧向呼吸", "emphasis", {path:"roundtrip",tracks:{x:{from:0,to:8},opacity:{from:100,to:75}}}),
  customStarter("diagonal-float", "斜向轻悬", "emphasis", {path:"roundtrip",tracks:{x:{from:0,to:3},y:{from:0,to:-8},brightness:{from:100,to:115}}}),
  customStarter("turn-press", "轻旋回弹", "click", {path:"roundtrip",tracks:{scale:{from:100,to:94},rotate:{from:0,to:-4}}}),
  customStarter("hover-light", "微光悬停", "hover", {path:"roundtrip",tracks:{brightness:{from:100,to:125},y:{from:0,to:-4}}}),
  customStarter("hanging", "悬挂轻摆", "emphasis", {path:"roundtrip",origin:{x:50,y:0},tracks:{rotate:{from:-5,to:5}}}),
  customStarter("corner-open", "角落展开", "entrance", {path:"once",origin:{x:0,y:100},tracks:{scale:{from:75,to:100},rotate:{from:-8,to:0},opacity:{from:0,to:100}}}),
  customStarter("side-press", "侧边轻按", "click", {path:"roundtrip",origin:{x:0,y:50},tracks:{scale:{from:100,to:94},rotate:{from:0,to:-2}}}),
  customStarter("arc-entry", "弧线飘入", "entrance", {path:"once",curve:{outgoing:{x:0,y:-40},incoming:{x:-6,y:-15}},tracks:{x:{from:-15,to:0},y:{from:15,to:0},opacity:{from:0,to:100}}}),
  customStarter("s-drift", "S形轻游", "emphasis", {path:"roundtrip",curve:{outgoing:{x:0,y:-45},incoming:{x:0,y:45}},tracks:{x:{from:-5,to:5},y:{from:0,to:0}}}),
  customStarter("curve-exit", "绕行收起", "exit", {path:"once",curve:{outgoing:{x:0,y:-35},incoming:{x:5,y:-20}},tracks:{x:{from:0,to:15},y:{from:0,to:10},scale:{from:100,to:85},opacity:{from:100,to:0}}},"hold"),
  customStarter("route-orbit", "回环巡游", "emphasis", {path:"roundtrip",curve:{outgoing:{x:6,y:-12},incoming:{x:-5,y:-8},easings:["ease-out","ease-in-out","ease-in"],via:[{x:15,y:-30,at:35,hold:6,incoming:{x:-6,y:0},outgoing:{x:0,y:-12}},{x:-10,y:-45,at:70,hold:4,incoming:{x:8,y:-4},outgoing:{x:0,y:16}}]},tracks:{x:{from:0,to:0},y:{from:0,to:0}}}),
  customStarter("route-entry", "折返轻入", "entrance", {path:"once",curve:{outgoing:{x:0,y:-15},incoming:{x:-6,y:-6},via:[{x:-8,y:-30,at:60,incoming:{x:-6,y:0},outgoing:{x:10,y:0}}]},tracks:{x:{from:-20,to:0},y:{from:10,to:0},opacity:{from:0,to:100}}}),
  customStarter("route-exit", "绕场退去", "exit", {path:"once",curve:{outgoing:{x:-8,y:-10},incoming:{x:-8,y:5},via:[{x:-15,y:-20,at:40,incoming:{x:0,y:10},outgoing:{x:12,y:-10}}]},tracks:{x:{from:0,to:20},y:{from:0,to:-15},opacity:{from:100,to:0}}},"hold"),
  customStarter("keyframe-bounce", "弹跳轻旋", "emphasis", {path:"once",tracks:{rotate:{from:0,to:0,via:[{at:30,value:-8},{at:65,value:5}],easings:["ease-out","ease-in-out","ease-out"]},scale:{from:100,to:100,via:[{at:35,value:115},{at:70,value:96}],easings:["ease-out","ease-in-out","ease-out"]}}}),
  customStarter("keyframe-flash", "双闪柔光", "emphasis", {path:"once",tracks:{opacity:{from:100,to:100,via:[{at:20,value:30},{at:40,value:100},{at:60,value:45},{at:80,value:100}],easings:["ease-out","ease-in-out","ease-in-out","ease-in-out","ease-out"]},brightness:{from:100,to:100,via:[{at:50,value:145}],easings:["ease-in-out","ease-out"]}}}),
  customStarter("keyframe-reveal", "先隐后现", "entrance", {path:"once",tracks:{opacity:{from:0,to:100,via:[{at:25,value:0},{at:70,value:80}],easings:["linear","ease-in","ease-out"]},scale:{from:90,to:100,via:[{at:65,value:105}],easings:["ease-out","ease-in-out"]}}}),
  customStarter("rise-exit", "上浮淡退", "exit", {path:"once",tracks:{y:{from:0,to:-12},opacity:{from:100,to:0}}},"hold")
];
