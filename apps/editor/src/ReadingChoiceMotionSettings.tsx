import { useState } from "react";
import { defaultWebLayoutMotionCue, webReadingObjectComponent, webLayoutMotionCycleDuration, WEB_LAYOUT_MOTION_PHASE_LABELS, type WebLayoutMotionPhase, type WebLayoutMotionCue, type WebPlayerSkin, type CanonicalProject, type WebReadingObject, type WebLayoutVisualState } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";

const starts = [
  { name: "轻提与回弹", icon: "↑", hover: "lift", click: "press", exit: "sink" },
  { name: "柔光与淡出", icon: "✧", hover: "glow", click: "glow", exit: "fade-out" },
  { name: "轻弹与收起", icon: "◎", hover: "pulse", click: "press", exit: "shrink" }
] as const;
export function ReadingChoiceMotionSettings({ object, skin, onChange, onSkinChange, onState, onPreview, onReplay,project }: { object: WebReadingObject; skin: WebPlayerSkin; onChange: (object: WebReadingObject) => void; onSkinChange: (skin: WebPlayerSkin) => void; onState: (state: WebLayoutVisualState) => void; onPreview?: ((preview: LayoutMotionPreview | undefined) => void) | undefined; onReplay: () => void; project: CanonicalProject }) {
  const [phase, setPhase] = useState<WebLayoutMotionPhase>("hover");
  const invalid = Object.entries(object.feedback ?? {}).filter(([stage, cue]) => !Number.isFinite(webLayoutMotionCycleDuration(cue as WebLayoutMotionCue, stage as WebLayoutMotionPhase)) || webLayoutMotionCycleDuration(cue as WebLayoutMotionCue, stage as WebLayoutMotionPhase) > 5000);
  const component = { ...webReadingObjectComponent("choice", object), ...(object.feedback ? { motion: object.feedback } : {}) };
  return <section className="reading-choice-motion" aria-label="选项交互与退场">
    <div className="reading-object-looks" role="group" aria-label="选项交互动效起点">{starts.map(row => <button type="button" key={row.name} onClick={() => { onChange({ ...object, feedback: { hover: defaultWebLayoutMotionCue("hover", row.hover), click: { ...defaultWebLayoutMotionCue("click", row.click), duration: 180 }, exit: { ...defaultWebLayoutMotionCue("exit", row.exit), duration: 300 } } }); onState("normal"); onPreview?.({ phase, serial: Date.now() }); }}><span aria-hidden="true">{row.icon}</span>{row.name}</button>)}</div>
    <p>分别调整悬停、确认和选定后的退场。起点只替换这三个阶段，字体、状态图片和入场继续独立。</p>
    {invalid.length > 0 && <p role="alert">{invalid.map(([stage]) => WEB_LAYOUT_MOTION_PHASE_LABELS[stage as WebLayoutMotionPhase]).join("、")}的参数未完成或组合总时长超过5000ms，请缩短时长／延迟，或停用不需要的效果，再应用。</p>}
    <LayoutComponentMotionSettings previewContext={{project,reader:null,surface:"reading"}} onPhaseChange={setPhase} component={component} allowedPhases={["hover", "click", "exit"]} phaseHelp={{ hover: "鼠标进入或键盘聚焦时反馈；移出且失去焦点时停止。触屏使用确认反馈。状态试播期间不选择分支。", click: "选择后立即进入真实分支，确认反馈在短暂视觉层继续播放，不等待动效结束。试播只演示效果。", exit: "选择后在确认反馈结束时播放整组选项的退场。视觉层不接收操作；新剧情立即可用。此处试播保留当前片段，可恢复操作。" }} onChange={feedback => { const { feedback: _old, ...rest } = object; onChange({ ...rest, ...(feedback ? { feedback } : {}) }); }} onPreviewState={onState} onPreviewExit={value => { if (value) onState("normal"); onPreview?.(value ? { phase: "exit", serial: Date.now() } : undefined); }} onPreviewMotion={onPreview} motionPresets={skin.motionPresets ?? []} onMotionPresetsChange={motionPresets => onSkinChange({ ...skin, motionPresets })} />
    <div className="layout-motion-actions"><button type="button" disabled={!object.feedback?.[phase]} onClick={() => { onState("normal"); if (onPreview) onPreview({ phase, serial: Date.now() }); else onReplay(); }}>重播选项交互动效</button><button type="button" onClick={() => { onPreview?.(undefined); onState("normal"); }}>恢复选项操作</button></div>
    <small>沿用曲线、自定属性、最多8项组合、时间编排和命名预设。单阶段总时长最多5000ms；减少动效／闪烁时直接显示。整套交互也可在“保存与复用”保存为阅读样式。</small>
  </section>;
}
