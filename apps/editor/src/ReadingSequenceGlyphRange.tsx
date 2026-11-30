import { useContext, useEffect, useRef, useState } from "react";
import { readingRevealRanks, type ReadingGlyph } from "@world-studio/player-shell/reading";
import type { WebReadingReveal } from "@world-studio/project-domain";
import { readingGlyphSegmentRange } from "./reading-segment-planning";
import { ReadingSequenceRangeContext, type ReadingSequencePhase } from "./reading-sequence-range-context";

export function ReadingSequenceGlyphRange({ units, order, phase, from, to, selectionKey, onRange }: {
  units: readonly ReadingGlyph[]; order: NonNullable<WebReadingReveal["order"]>; phase: ReadingSequencePhase; from: number; to: number; selectionKey: string;
  onRange: (range: { from: number; to: number }) => void;
}) {
  const bridge = useContext(ReadingSequenceRangeContext), [anchor, setAnchor] = useState<number | null>(null), [waiting, setWaiting] = useState(false), [error, setError] = useState("");
  const ranks = readingRevealRanks(units.length, order), signature = JSON.stringify(units.map(unit => [unit.text, unit.annotation])), handled = useRef(0);
  useEffect(() => { setAnchor(null); setWaiting(false); setError(""); }, [signature, order, selectionKey]);
  const pick = (index: number, extend: boolean) => {
    if (anchor === null || !waiting && !extend) { setAnchor(index); setWaiting(true); setError(""); return; }
    try { const range = readingGlyphSegmentRange(units.length, order, anchor, index); onRange(range); setWaiting(false); setError(""); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { const request = bridge?.request; if (!request || request.phase !== phase || (request.purpose ?? "range") !== "range" || request.serial === handled.current) return; handled.current = request.serial; pick(request.index, request.extend); }, [bridge?.request?.serial]);
  useEffect(() => { if (Number.isInteger(from) && Number.isInteger(to) && from < to) bridge?.updateRange(phase, { from, to }); }, [from, to, phase, bridge?.updateRange]);
  useEffect(() => () => bridge?.stopPicking(), [bridge?.stopPicking]);
  const picking = bridge?.pickingPhase === phase && (bridge.pickingPurpose ?? "range") === "range";
  return <details onToggle={event => { if (event.target === event.currentTarget && !event.currentTarget.open && picking) bridge?.stopPicking(); }} className="reading-glyph-range" aria-label={`${phase}按实际文字选范围`}>
    <summary>按文字选{phase}范围</summary><p>先点起点，再点终点；Shift点选可延伸。下方按原文排布，小数字表示实际节奏步，倒序和对称顺序自动换算。</p>
    <div className="reading-glyph-range-units" role="group" aria-label={`${phase}范围参考文字`}>{units.slice(0, 240).map((unit, index) => { const step = ranks[index]! + 1, chosen = step >= from && step <= to, label = unit.text.trim() || "空白"; return <button type="button" key={index} disabled={step > 240} aria-label={`选择${phase}范围文字：第${index + 1}单元「${label}」`} aria-pressed={chosen} data-anchor={anchor === index && waiting || undefined} title={`第${index + 1}显示单元 · 第${step}节奏步${unit.annotation ? ` · 注音${unit.annotation}` : ""}`} onClick={event => pick(index, event.shiftKey)}>{unit.annotation ? <ruby>{unit.text}<rt>{unit.annotation}</rt></ruby> : label}<small>{step}</small></button>; })}</div>
    {units.length > 240 && <small>文字条显示前240个完整单元；单次选择最多到第240节奏步。</small>}
    <p role="status">{waiting && anchor !== null ? `已选起点「${units[anchor]?.text.trim() || "空白"}」，请点终点。` : `当前范围：第${from}→${to}步，表单与范围图同步；采用后写入候选。`}</p>
    {error && <p role="alert">{error}</p>}<div className="reading-reveal-actions"><button type="button" disabled={anchor === null} onClick={() => { setAnchor(null); setWaiting(false); setError(""); }}>清除{phase}文字端点选择</button>{bridge && <button type="button" aria-pressed={picking} onClick={() => { if (picking) bridge.stopPicking(); else { setAnchor(null); setWaiting(false); setError(""); bridge.startPicking(phase, { from, to }); } }}>{picking ? `结束舞台${phase}范围选择` : `从舞台选择${phase}范围`}</button>}</div>
    {picking && <small>正在右侧舞台选择参照组的完整显示单元，Esc结束。选字只更新范围预览，仍需明确采用。</small>}
  </details>;
}
