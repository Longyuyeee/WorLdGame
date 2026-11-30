import { useState } from "react";
import { WEB_READING_COMPOSITION_TIME_SCALE_PARTS, type WebReadingCompositionTimeScale } from "@world-studio/project-domain";
import { fitReadingCompositionCompletion, type ReadingCompositionCompletionMetric } from "./reading-composition-time-planning";
import type { ReadingCompositionTimeTarget } from "./ReadingCompositionTargetTiming";

const metricNames = { entrance: "整组入场用时", exit: "整组退出用时", duration: "整组完整演出用时", end: "本句中的结束时刻" } as const;
export function ReadingCompositionCompletionFit({ row, current, onUse }: { row: ReadingCompositionTimeTarget; current: WebReadingCompositionTimeScale; onUse: (dimension: "entrance" | "hold" | "exit", percent: number) => void }) {
  const [open, setOpen] = useState(false), [metric, setMetric] = useState<ReadingCompositionCompletionMetric>("entrance"), [dimension, setDimension] = useState<"entrance" | "hold" | "exit">("entrance"), [wanted, setWanted] = useState("1000");
  const allowed = metric === "entrance" ? ["entrance"] as const : metric === "exit" ? ["exit"] as const : ["hold", "entrance", "exit"] as const;
  const plan = (() => {
    if (!open) return { value: undefined, before: undefined, error: "" };
    try {
      if (row.kept || !row.measure) throw Error("请选择有有效来源的参与组，保留组不参与适配。");
      if (!wanted.trim()) throw Error("请输入期望完成时间。");
      let before; try { before = row.measure(current); } catch { /* A proposed stage may repair the current invalid timing. */ }
      return { value: fitReadingCompositionCompletion(row.measure, current, metric, dimension, Number(wanted)), before, error: "" };
    } catch (e) { return { value: undefined, before: undefined, error: (e as Error).message }; }
  })();
  return <details className="reading-composition-completion-fit" onToggle={event => setOpen(event.currentTarget.open)}><summary>按整组完成时间适配</summary><p>按当前参考文字的完整显示单元、逐字错开和退出顺序计算；只调整一个所选阶段，其余时间保持。</p><label>整组时间目标<select aria-label="整组时间目标" value={metric} onChange={event => { const next = event.target.value as ReadingCompositionCompletionMetric; setMetric(next); setDimension(next === "entrance" ? "entrance" : next === "exit" ? "exit" : "hold"); }}>{Object.entries(metricNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>只调整哪一阶段<select aria-label="只调整哪一阶段" value={dimension} onChange={event => setDimension(event.target.value as typeof dimension)}>{allowed.map(key => <option value={key} key={key}>{WEB_READING_COMPOSITION_TIME_SCALE_PARTS[key]}</option>)}</select></label><label>期望整组时间 ms<input type="number" aria-label="期望整组时间 ms" min={0} max={30000} step={1} value={wanted} onChange={event => setWanted(event.target.value)} /></label>
    <output aria-label="整组适配结果">{plan.error || (plan.value ? `${plan.value.time.glyphs}个显示单元 · ${metricNames[metric]}：${plan.before?.[metric] ?? "当前超限"} → ${plan.value.value} ms；建议${WEB_READING_COMPOSITION_TIME_SCALE_PARTS[dimension]}${plan.value.percent}%${plan.value.difference ? `（与期望相差${plan.value.difference > 0 ? "+" : ""}${plan.value.difference} ms）` : "（精确对应）"}` : "展开后计算当前参考组。")}</output>
    {plan.value && <table aria-label="整组适配阶段对照"><thead><tr><th>时间</th><th>当前</th><th>方案</th></tr></thead><tbody>{(["entrance", "hold", "exit", "duration", "end"] as const).map(key => <tr key={key}><th>{({ entrance: "入场用时", hold: "整组停留", exit: "退出用时", duration: "完整用时", end: "结束时刻" })[key]}</th><td>{plan.before?.[key] ?? "—"} ms</td><td>{plan.value!.time[key]} ms</td></tr>)}</tbody></table>}
    <button type="button" disabled={!plan.value} onClick={() => { if (plan.value) onUse(dimension, plan.value.percent); }}>使用整组适配到本组</button><small>方案只更新本组比例，不会立即改效果。采用后核对全部目标再预览，其他组和30秒上限仍会校验；换参考文字后需重新计算。</small>
  </details>;
}
