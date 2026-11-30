import type { CanonicalProject } from "@world-studio/project-domain";
import { useMemo } from "react";
import type { StoryStatement } from "@world-studio/story-core";
import { motionObjects } from "./motion-authoring";
import { selectedObjectMotion,effectiveCharacterMotion } from "./motion-presets";
import { StudioIcon } from "./studio-icon";
import {inspectDirectiveArguments} from "@world-studio/story-language";

export function MotionEffectEntry({ project, statements, selectedId, disabled, onOpen, onOpenCamera, onOpenBackground,onOpenStageEffect }: {
  readonly project: CanonicalProject; readonly statements: readonly StoryStatement[]; readonly selectedId: string;
  readonly disabled: boolean; readonly onOpen: (objectId: string) => void;
  readonly onOpenCamera?: (() => void) | undefined;
  readonly onOpenBackground?: (() => void) | undefined;
  readonly onOpenStageEffect?: (()=>void)|undefined;
}) {
  const objects = useMemo(() => motionObjects(project, statements, selectedId), [project.assets, statements, selectedId]);
  const camera = onOpenCamera && statements.some(s => s.id === selectedId && (s.kind === "dialogue" || s.kind === "narration" || s.kind === "direction" && s.command === "camera" && inspectDirectiveArguments(s.summary).parameters.action!=="effect"));
  const stage=onOpenStageEffect&&statements.some(s=>s.id===selectedId&&(s.kind==="dialogue"||s.kind==="narration"||s.kind==="direction"&&s.command==="camera"&&inspectDirectiveArguments(s.summary).parameters.action==="effect"));
  const background = onOpenBackground && statements.some(s => s.id === selectedId && (s.kind === "dialogue" || s.kind === "narration" || s.kind === "direction" && s.command === "background"));
  if (!objects.length && !camera && !background && !stage) return null;
  return <section className="motion-object-entry" aria-label="当前对象的效果">
    <div><StudioIcon name="sparkles" /><strong>给当前步骤加效果</strong><small>选对象，调好后直接应用</small></div>
    <div className="motion-object-entry-actions">{objects.map(object => <button key={object.id} type="button" disabled={disabled} aria-label={`编辑${object.label}的效果`} onClick={() => onOpen(object.id)}>
      <StudioIcon name={object.target === "text" ? "write" : "characters"} /><span>{object.label}</span><small>{selectedObjectMotion(statements, selectedId, object.target, object.slot) ? "调整已有" : object.target === "character" && effectiveCharacterMotion(statements,selectedId,object.slot)?.loop ? "沿用持续效果" : "添加效果"}</small>
    </button>)}{background && <button type="button" disabled={disabled} aria-label="编辑场景背景" onClick={onOpenBackground}><StudioIcon name="assets"/><span>场景背景</span><small>构图、色调与转场</small></button>}{camera && <button type="button" disabled={disabled} aria-label="编辑舞台镜头" onClick={onOpenCamera}><StudioIcon name="director"/><span>舞台镜头</span><small>构图与运镜</small></button>}
    {stage&&<button type="button" className="stage-effect-entry" disabled={disabled} aria-label="编辑舞台效果" onClick={onOpenStageEffect}><StudioIcon name="sparkles"/><span>舞台效果</span><small>雨雪、光色与氛围图层</small></button>}</div>
  </section>;
}
