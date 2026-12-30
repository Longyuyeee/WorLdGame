import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import type { ChoiceInterjection as Interjection } from "@world-studio/project-domain";
import { fitStageDialog } from "./fit-stage-dialog";
import "./item-result-feedback.css";

export function InterjectionGraphic({text, id}: {text:string; id?:string}) {
  return <span className="player-result-burst">
    <strong id={id} style={{"--burst-size":Math.min(32, 80 / Math.min(8, [...text].length)) + "cqw"} as CSSProperties}>{text}</strong>
  </span>;
}

export function ChoiceInterjectionPlayer({cue, paused, onFinish}: {cue:Interjection; paused:boolean; onFinish:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const remaining = useRef(cue.durationMs);
  useLayoutEffect(() => {
    const node = dialog.current;
    const stage = node?.closest(".player-shell")?.querySelector<HTMLElement>(".player-stage");
    if (!node || paused) return;
    node.showModal();
    const release = stage && fitStageDialog(node, stage);
    node.querySelector("button")?.focus({preventScroll:true});
    return () => {release?.();node.close();};
  }, [paused]);
  useEffect(() => {
    if (paused) return;
    const started = performance.now();
    const timer = window.setTimeout(() => finish.current(), remaining.current);
    return () => {clearTimeout(timer);remaining.current = Math.max(0,remaining.current - (performance.now() - started));};
  }, [paused]);
  return <dialog ref={dialog} className="player-choice-interjection" aria-label={cue.text}
    onCancel={e=>{e.preventDefault();finish.current();}} onKeyDown={e=>{
      e.stopPropagation();if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
    }} style={{"--item-result-custom-accent":cue.accent} as CSSProperties}>
    <button type="button" aria-label="跳过演出" onClick={()=>finish.current()}><InterjectionGraphic text={cue.text}/></button>
  </dialog>;
}
