import { inspectDirectiveArguments, resolveDirectiveAction, readStoryMotion, storyMotionTimings } from "@world-studio/story-language";
import { BACKGROUND_COLOR_FIELDS, BACKGROUND_COMPOSITION_FIELDS, DEFAULT_BACKGROUND_APPEARANCE, readBackgroundAppearance, readBackgroundAppearanceMotion, backgroundAppearanceMotionDuration } from "@world-studio/story-core";
import {readStageEffect,stageParticleEmits} from "@world-studio/story-core";
import {particleEmissionLabel} from "./stage-particle-emission";
import type { StoryStatement } from "@world-studio/story-core";
import type { AssetIndex } from "@world-studio/project-persistence";

const actions: Record<string, Record<string, string>> = {
  background: { set: "切换背景", clear: "清除背景" },
  show: { show: "角色入场", hide: "角色退场", move: "移动角色" },
  audio: { play: "播放声音", stop: "停止声音", pause: "暂停声音", resume: "继续声音" },
  camera: { move: "移动镜头", reset: "重置镜头", effect:"舞台效果" },
  textbox: { set: "切换对白框", reset: "恢复默认对白框", motion: "文字动效" }
};
const positions: Record<string, string> = { left: "左侧", center: "中央", right: "右侧" };
const transitions: Record<string, string> = { fade: "淡入淡出", dissolve: "溶解", slide: "滑入", wipe: "方向揭幕", iris: "圆形展开", mask: "自定义遮罩" };
const channels: Record<string, string> = { bgm: "背景音乐", voice: "配音", sfx: "音效", ambient: "环境声", ui: "提示音" };
export function directionActionLabel(command: string, action: string): string { return actions[command]?.[action] ?? action; }
export function directionParameterLabel(value: string): string { return ({ fade: "淡入淡出", dissolve: "溶解", slide: "滑动", wipe: "方向揭幕", iris: "圆形展开", mask: "自定义遮罩", linear: "匀速", "ease-in": "缓入", "ease-out": "缓出", "ease-in-out": "缓入缓出", adv: "标准对白", nvl: "全屏叙述", bubble: "气泡对白" } as Record<string, string>)[value] ?? value; }

/** Presentation only; never rewrites author arguments or hides invalid syntax. */
export function describeDirection(statement: Extract<StoryStatement, { kind: "direction" }>, index: AssetIndex): string {
  const inspected = inspectDirectiveArguments(statement.summary);
  const p = inspected.parameters;
  const action = resolveDirectiveAction(statement.command, p.action);
  if (inspected.duplicateKeys.length || inspected.positional.length || !action || !actions[statement.command]?.[action]) {
    return "自定义或待检查的演出 · 展开查看详情";
  }
  const title = statement.command === "audio" && channels[p.bus ?? ""]
    ? `${({ play: "播放", stop: "停止", pause: "暂停", resume: "继续" } as Record<string, string>)[action]}${channels[p.bus!]}`
    : statement.command === "show" && p.motionExit?"人物组合演出":actions[statement.command]![action]!;
  if(statement.command==="camera"&&action==="effect")return `舞台效果 · 图层${p.effectLayer??1} · ${p.effectEnabled==="false"?"停止":({tint:"颜色覆盖",flash:"柔和闪光",vignette:"画面暗角",rain:"雨幕",snow:"飘雪",fog:"薄雾"} as Record<string,string>)[p.effectKind??""]??"待检查效果"}${p.effectEnabled!=="false"?` · ${stageParticleEmits(readStageEffect(p))?particleEmissionLabel(readStageEffect(p)):`${p.effectDuration??"4000ms"}${p.effectLoop==="true"?" · 循环":""}`}`:""}`;
  const parts = [title];
  if (p.asset) parts.push(index.assets.find(asset => asset.assetId === p.asset)?.displayName ?? "素材未找到");
  if (positions[p.position ?? ""]) parts.push(positions[p.position!]!);
  if (p.template) parts.push(({ adv: "标准对白", nvl: "全屏叙述", bubble: "气泡对白" } as Record<string, string>)[p.template] ?? "自定义样式");
  const motionNames: Record<string, string> = { "fade-in": "柔和入场", "rise-in": "轻步入场", "fade-out": "渐隐退场", pulse: "人物强调", breathe: "轻柔呼吸", sway: "轻轻摇摆", float: "悬浮起伏", shake: "紧张轻颤", nod: "轻轻点头", "text-ink": "文字墨色强调", "text-rise": "文字轻提", none: "停止动效" };
  if(p.motionHandoff === "phases")parts.push("局部接续 · "+([["入场","motionEnterMode"],["持续","motionIdleMode"],["反应","motionReactionMode"],["退场","motionExitMode"]] as const).map(([label,key])=>label+(({keep:"保留",replace:"替换",cancel:"取消"} as Record<string,string>)[p[key] ?? ""] ?? "待设置")).join("／"));
  else if(p.motionHandoff === "keep")parts.push("换表情 · 保留正在播放的表现");
  else if(p.motionHandoff === "reaction")parts.push("保留持续表现 · 更新"+(motionNames[p.motionReaction ?? p.motion ?? ""] ?? "人物反应"));
  else if (p.motionEnter || p.motionReaction) parts.push("组合演出 · " + [p.motionEnter, p.motion === "none" ? undefined : p.motion, p.motionReaction].filter((kind): kind is string => !!kind).map(kind => motionNames[kind] ?? "待检查动效").join("＋") + (p.motionLoop === "true" ? " · 持续循环" : ""));
  else if (p.motion) parts.push((motionNames[p.motion] ?? "待检查动效") + (p.motionLoop === "true" ? " · 持续循环" : ""));
  if(p.portraitFade && p.portraitFade !== "0ms")parts.push(`表情淡变 ${p.portraitFade}`);
  const shaped=readStoryMotion(statement.command,action,p);
  if(shaped?.composition?.reactionTail?.length && (p.motionHandoff !== "phases" || p.motionReactionMode === "replace"))parts.push("连续反应 · "+[shaped.composition.reaction!,...shaped.composition.reactionTail.map(step=>step.clip)].map(clip=>motionNames[clip.kind]).join("→"));
  if(shaped?.shape || shaped?.composition?.entrance?.shape || shaped?.composition?.reaction?.shape || shaped?.composition?.reactionTail?.some(step=>step.clip.shape))parts.push("自定方向与幅度");
  if(shaped){const shapes=[shaped.shape,shaped.composition?.entrance?.shape,shaped.composition?.reaction?.shape,...(shaped.composition?.reactionTail?.map(step=>step.clip.shape) ?? [])];if(shapes.some(s=>s?.unit === "stage" || s?.unit === "character") || shaped.composition?.exit?.unit === "stage" || shaped.composition?.exit?.unit === "character")parts.push("相对尺寸位移");if(shapes.some(s=>s?.tracks))parts.push("独立参数轨道");if(shapes.some(s=>s?.envelope?.some(p=>p.pose)))parts.push("逐帧姿态");if(shapes.some(s=>s?.envelope))parts.push("自定动作节奏");if(shapes.some(s=>s?.path))parts.push("自定运动路径");if(shapes.some(s=>s?.pivotX !== undefined) || shaped.composition?.exit?.pivotX !== undefined)parts.push("自定动作中心");}
  if(p.motionExit && (p.motionHandoff !== "phases" || p.motionExitMode === "replace")){const motion=readStoryMotion(statement.command,action,p),exit=motion?.composition?.exit;if(motion && exit){const timing=storyMotionTimings(motion,motion.handoff === "reaction"?motion.composition?.reactionDelay:undefined),kind=exit.path?exit.kind === "shrink-out"?"沿路径缩小离开":"沿曲线路径离开":exit.kind === "slide-out"?`${({left:"向左",right:"向右",up:"向上",down:"向下"})[exit.direction]}移出`:exit.kind === "shrink-out"?"缩小离开":"柔和淡出";parts.push(`${kind} · ${p.motionHandoff === "phases"?"按本次阶段安排":`从${timing.exit}ms退场`} ${exit.duration}ms`);}else parts.push("退场参数待检查");}
  if (transitions[p.transition ?? ""]) parts.push(transitions[p.transition!]! + (p.duration ? ` ${p.duration}` : ""));
  else if (p.duration) parts.push(`用时 ${p.duration}`);
  if (statement.command === "background") {
    const look = readBackgroundAppearance(p);
    if (BACKGROUND_COMPOSITION_FIELDS.some(key => look[key] !== DEFAULT_BACKGROUND_APPEARANCE[key])) parts.push("自定背景构图");
    if (BACKGROUND_COLOR_FIELDS.some(key => look[key] !== DEFAULT_BACKGROUND_APPEARANCE[key])) parts.push("背景调色");
    const backgroundMotion=readBackgroundAppearanceMotion(p);
    if(backgroundMotion?.enabled)parts.push(`背景外观变化 ${backgroundAppearanceMotionDuration(backgroundMotion)}ms`);
  }
  if (statement.command === "audio" && p.volume !== undefined && Number.isFinite(Number(p.volume))) parts.push(`音量 ${Math.round(Number(p.volume) * 100)}%`);
  return parts.join(" · ");
}
