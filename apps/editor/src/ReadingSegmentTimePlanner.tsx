import { useMemo, useState } from "react";
import type { WebReadingSequence, WebReadingReveal, WebReadingSequenceSegment } from "@world-studio/project-domain";
import { planReadingSegmentTime } from "./reading-segment-planning";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";

export function ReadingSegmentTimePlanner({ value, stagger, order, count, range, basisSpeed, valid, prefix, phase, onSpeed }: { value: WebReadingSequence; stagger: number; order: NonNullable<WebReadingReveal["order"]>; count: number; range: WebReadingSequenceSegment; basisSpeed: number; valid: boolean; prefix: string; phase: "入场" | "退出"; onSpeed: (speed: number) => void }) {
  const [kind, setKind] = useState<"ratio" | "milliseconds">("ratio"), [ratio, setRatio] = useState(125), [milliseconds, setMilliseconds] = useState(200), title = `${prefix}${phase}`;
  const result = useMemo(() => { try { if (!valid) throw Error("请先修正速度段范围。"); return { plan: planReadingSegmentTime(value, stagger, order, count, { ...range, speed: basisSpeed }, { kind, value: kind === "ratio" ? ratio : milliseconds }), error: "" }; } catch (e) { return { plan: undefined, error: (e as Error).message }; } }, [JSON.stringify(value), stagger, order, count, range.from, range.to, JSON.stringify(range.profile), range.profileInterpolation, basisSpeed, valid, kind, ratio, milliseconds]);
  return <details className="reading-segment-time-plan"><summary>按{phase}本段用时调速度</summary><p>只换算选中范围的基础错开，不包含局部停顿、批间等待或单字动画时长。以本段已存速度{basisSpeed}%为参照；新段以100%原速为参照。</p><label>{title}本段用时目标<select aria-label={`${title}本段用时目标`} value={kind} onChange={event => setKind(event.target.value as typeof kind)}><option value="ratio">相对参照用时比例</option><option value="milliseconds">指定基础用时毫秒</option></select></label>
    {kind === "ratio" ? <NumberField label={`${title}本段基础用时比例 %`} value={ratio} min={50} max={200} onChange={setRatio} /> : <NumberField label={`${title}本段期望基础用时 ms`} value={milliseconds} min={0} max={60000} onChange={setMilliseconds} />}
    {result.plan ? <output aria-label={`${title}本段用时换算结果`}>参照{result.plan.before} ms → 目标{result.plan.requested} ms；建议速度{result.plan.speed}%，可达{result.plan.after} ms{result.plan.after !== result.plan.requested ? `（误差${result.plan.after - result.plan.requested} ms）` : ""}。{result.plan.coveredTo < range.to ? `只按当前文字至第${result.plan.coveredTo}步计算。` : ""}</output> : <p role="status">{result.error}</p>}
    <button type="button" disabled={!result.plan || result.plan.speed === range.speed} onClick={() => result.plan && onSpeed(result.plan.speed)}>将{phase}本段用时建议填入速度</button><small>保留当前段内权重曲线，换算基础速度。先填入表单并查看前后时间；点击添加／采用后更新正式静音舞台。整数速度与毫秒四舍五入可能存在小幅误差。</small>
  </details>;
}
