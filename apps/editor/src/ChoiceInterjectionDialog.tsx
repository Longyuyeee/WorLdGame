import { useEffect, useState, type CSSProperties } from "react";
import { InterjectionGraphic } from "@world-studio/player-shell/item-feedback";
import type { ChoiceInterjection } from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function ChoiceInterjectionDialog({name,initial,onApply,onClose}: {
  name:string;initial:ChoiceInterjection | undefined;onApply:(cue?:ChoiceInterjection)=>void;onClose:()=>void;
}) {
  const [text,setText] = useState(initial?.text ?? "");
  const [duration,setDuration] = useState(String(initial?.durationMs ?? 900));
  const [accent,setAccent] = useState(initial?.accent ?? "#be343c");
  const [playing,setPlaying] = useState(0);
  const ms = Number(duration);
  const valid = !!text.trim() && [...text.trim()].length <= 16 && Number.isInteger(ms) && ms >= 400 && ms <= 3000;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(()=>setPlaying(0),ms);
    return () => window.clearTimeout(timer);
  },[playing,ms]);
  return <WorkspaceDialog title="选中后演出" location={name} initialFocusLabel="演出文字" className="choice-interjection-editor" onClose={onClose}
    footer={<footer>{initial && <button type="button" onClick={()=>onApply()}>移除演出</button>}
      <button type="button" onClick={onClose}>取消</button><button type="button" className="studio-primary" disabled={!valid}
        onClick={()=>onApply({text:text.trim(),accent,durationMs:ms})}>应用到此选项</button></footer>}>
    <p>玩家选择「{name}」时先显示大字，停留结束或点击画面后执行原选项。</p>
    <label>演出文字<input aria-label="演出文字" maxLength={16} placeholder="等一下！" value={text} onChange={e=>{setText(e.target.value);setPlaying(0);}}/></label>
    <label>文字颜色<input type="color" aria-label="演出文字颜色" value={accent} onChange={e=>setAccent(e.target.value)}/></label>
    <label>停留时间（毫秒）<input type="number" aria-label="演出停留时间" min={400} max={3000} step={1} value={duration} onChange={e=>{setDuration(e.target.value);setPlaying(0);}}/></label>
    <div className="choice-interjection-sample" style={{"--item-result-custom-accent":accent} as CSSProperties}>
      {playing > 0 && valid && <InterjectionGraphic key={playing} text={text.trim()}/>}
    </div>
    <button type="button" disabled={!valid} onClick={()=>setPlaying(n=>n+1)}>预览演出</button>
  </WorkspaceDialog>;
}
