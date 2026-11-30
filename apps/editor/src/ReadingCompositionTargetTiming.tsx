import { useState } from "react";
import { WEB_READING_COMPOSITION_TIME_SCALE_PARTS, type WebReadingCompositionGroup, type WebReadingCompositionTimeOverride, type WebReadingCompositionTimeScale, type WebReadingPartField } from "@world-studio/project-domain";
import { fitReadingCompositionTime } from "./reading-composition-transfer-adaptation";
import { ReadingCompositionCompletionFit } from "./ReadingCompositionCompletionFit";
import { ReadingCompositionTimeReuse } from "./ReadingCompositionTimeReuse";
import type { ReadingCompositionGroupTime } from "./reading-composition-time-planning";

export interface ReadingCompositionTimeTarget { readonly key: string; readonly label: string; readonly source: WebReadingCompositionGroup | undefined; readonly offset: number | undefined; readonly kept: boolean; readonly measure?: ((timing: WebReadingCompositionTimeScale) => ReadingCompositionGroupTime) | undefined; }
type Dimension = keyof typeof WEB_READING_COMPOSITION_TIME_SCALE_PARTS;
const basisNames = { offsets: "距锚点开始", entrance: "入场单字时长", hold: "整组停留", exit: "退出单字时长" } as const;
export function ReadingCompositionTargetTiming({ rows, common, overrides, fields, relative, onChange }: { rows: readonly ReadingCompositionTimeTarget[]; common: WebReadingCompositionTimeScale; overrides: readonly (WebReadingCompositionTimeOverride | null)[]; fields: readonly WebReadingPartField[]; relative: boolean; onChange: (values: readonly (WebReadingCompositionTimeOverride | null)[]) => void }) {
  const [id, setId] = useState(""), [dimension, setDimension] = useState<Dimension>("entrance"), [wanted, setWanted] = useState("600");
  const index = Math.max(0, rows.findIndex(row => row.key === id)), row = rows[index], local = overrides[index] ?? null, effective = { ...common, ...local };
  const enabled = { offsets: relative, entrance: fields.some(field => ["duration", "delay", "stagger", "sequence", "sequenceBatchPause", "sequencePauses"].includes(field)), hold: fields.includes("exit") || fields.includes("exitHold"), exit: fields.some(field => ["exit", "exitDuration", "exitStagger", "exitSequence", "exitSequenceBatchPause", "exitSequencePauses"].includes(field)) };
  const update = (key: Dimension, value: number | undefined) => {
    const next = { ...local }; if (value === undefined) delete next[key]; else Object.assign(next, { [key]: value });
    onChange(rows.map((_, i) => i === index ? Object.keys(next).length ? next : null : overrides[i] ?? null));
  };
  const basis = dimension === "offsets" ? row?.offset : dimension === "entrance" ? row?.source?.style.duration : dimension === "hold" ? row?.source?.style.exit?.hold : row?.source?.style.exit?.duration;
  const calculation = (() => {
    try {
      if (!row || row.kept) throw Error("当前组保留原样，不参与时间换算。");
      const selected = dimension === "offsets" ? relative : dimension === "entrance" ? fields.includes("duration") : fields.includes("exit") || fields.includes(dimension === "hold" ? "exitHold" : "exitDuration");
      if (!selected) throw Error(`请先勾选${basisNames[dimension]}对应的取用字段${dimension === "offsets" ? "（相对时间）" : ""}。`);
      if (basis === undefined) throw Error(`来源未设置${basisNames[dimension]}，无法按继承值换算。`);
      if (!wanted.trim()) throw Error("请输入期望时间。");
      return { value: fitReadingCompositionTime(basis, Number(wanted)), error: "" };
    } catch (e) { return { value: undefined, error: (e as Error).message }; }
  })();
  return <details className="reading-composition-target-timing"><summary>逐组时间覆盖与毫秒换算 · {overrides.filter(Boolean).length}组覆盖</summary><p>选一个目标，仅覆盖需要独立调整的时间项；其余项继续跟随共用比例。保留原样的组不参与适配。</p>
    {overrides.length !== rows.length && <p role="status">时间覆盖有{overrides.length}组，当前{rows.length}组；请逐组重新设置或恢复全部共用。</p>}
    {row ? <><label>选择时间适配目标<select aria-label="选择时间适配目标" value={row.key} onChange={event => setId(event.target.value)}>{rows.map((item, i) => <option key={item.key} value={item.key}>{item.label}{item.kept ? " · 保留原样" : overrides[i] ? ` · 独立${Object.keys(overrides[i]!).length}项` : " · 共用比例"}</option>)}</select></label>
      <fieldset><legend>本组独立时间比例</legend>{(Object.entries(WEB_READING_COMPOSITION_TIME_SCALE_PARTS) as [Dimension, string][]).map(([key, label]) => {
        const active = enabled[key] && !row.kept, custom = local?.[key] !== undefined;
        return <div key={key}><label className="reading-text-check"><input type="checkbox" aria-label={`本组覆盖：${label}`} checked={custom} disabled={!active && !custom} onChange={event => update(key, event.target.checked ? common[key] : undefined)} />{label}</label><input type="number" aria-label={`本组${label}比例 %`} min={50} max={200} step={1} value={effective[key]} disabled={!active || !custom} onChange={event => update(key, Number(event.target.value))} /><small>{custom ? `本组${effective[key]}%` : `跟随共用${common[key]}%`}{!active ? " · 当前不参与" : ""}</small></div>;
      })}</fieldset><div className="reading-composition-actions"><button type="button" disabled={!local} onClick={() => onChange(rows.map((_, i) => i === index ? null : overrides[i] ?? null))}>本组恢复共用比例</button><button type="button" disabled={!overrides.some(Boolean)} onClick={() => onChange(rows.map(() => null))}>全部组恢复共用比例</button></div>
      <details className="reading-composition-time-fit"><summary>用期望毫秒换算本组比例</summary><label>按哪项时间换算<select aria-label="按哪项时间换算" value={dimension} onChange={event => setDimension(event.target.value as Dimension)}>{Object.entries(basisNames).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label><label>期望时间 ms<input type="number" aria-label="本组期望时间 ms" min={0} max={24000} step={1} value={wanted} onChange={event => setWanted(event.target.value)} /></label>
        <output aria-label="时长换算结果">{calculation.error || `来源${basis} ms → 期望${wanted} ms；建议${calculation.value!.percent}%，实际${calculation.value!.value} ms${calculation.value!.difference ? `（相差${calculation.value!.difference > 0 ? "+" : ""}${calculation.value!.difference} ms）` : "（精确对应）"}`}</output><button type="button" disabled={!calculation.value} onClick={() => { if (calculation.value) update(dimension, calculation.value.percent); }}>使用换算比例到本组</button><small>这里只换算一项明确的来源时间，不是整组总演出。采用后会按该比例一起缩放本阶段已勾选的时间字段；核对逐组对照后再预览应用。</small>
      </details>
      <ReadingCompositionCompletionFit row={row} current={effective} onUse={update} />
      <ReadingCompositionTimeReuse rows={rows} source={index} common={common} overrides={overrides} onChange={onChange} />
    </> : <p>选择目标组；插入时先选择来源组。</p>}
  </details>;
}
