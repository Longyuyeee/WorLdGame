import { useMemo, useRef, useState } from "react";
import { applyWebReadingTextEffect, isWebReadingTextEffect, type WebReadingObject, type WebReadingTextEffect } from "@world-studio/project-domain";
import { ReadingTextParameterPicker } from "./ReadingTextParameterPicker";
import { ReadingTextPresetPreviewPane, type ReadingTextPresetPreview } from "./ReadingTextPresetPreview";
import { readingEffectChanges } from "./reading-effect-selection";
import { sameReadingPart } from "./reading-line-performance";
import {
  availableReadingTextParameterFields, READING_TEXT_PARAMETER_SETTINGS, readingTextParameterValue,
  takeReadingTextParameters, type ReadingTextParameterGroup,
} from "./reading-text-parameter-reuse";
import { readingTextPresetAudition, READING_TEXT_PRESET_STAGES, READING_TEXT_PRESET_STAGE_IDS, type ReadingTextPreset } from "./reading-text-preset";
import { WorkspaceDialog } from "./WorkspaceDialog";

type Stage = ReadingTextParameterGroup;
type Choice = { sourceId: string; fields?: readonly string[] };
const clearStage = "clear";
const compatibleFields = (draft: WebReadingTextEffect, stage: Stage, source: ReadingTextPreset) =>
  availableReadingTextParameterFields(draft, stage, availableReadingTextParameterFields(source.value, stage));

export function ReadingTextPresetMixDialog({ draft, sources, object, preview, sample, onApply, onClose }: {
  draft: WebReadingTextEffect;
  sources: readonly ReadingTextPreset[];
  object: WebReadingObject;
  preview?: ReadingTextPresetPreview | undefined;
  sample: string;
  onApply: (candidate: WebReadingTextEffect) => void;
  onClose: () => void;
}) {
  const [choices, setChoices] = useState<Partial<Record<Stage, Choice>>>({});
  const firstSourceSelect = useRef<HTMLSelectElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const stageRows = READING_TEXT_PRESET_STAGE_IDS.map(stage => ({ stage, sources: sources.filter(row => row.value[stage] !== undefined) }));
  const firstStage = stageRows.find(row => row.sources.length || draft[row.stage] !== undefined)?.stage;
  const choose = (stage: Stage, choice: Choice) => setChoices(current => ({ ...current, [stage]: choice }));
  const { candidate, empty, changed } = useMemo(() => {
    let candidate = draft;
    const empty: string[] = [];
    for (const stage of READING_TEXT_PRESET_STAGE_IDS) {
      const choice = choices[stage];
      if (!choice?.sourceId) continue;
      if (choice.sourceId === clearStage) {
        candidate = applyWebReadingTextEffect(candidate, {}, [stage]);
        continue;
      }
      const source = sources.find(row => row.id === choice.sourceId);
      if (!source?.value[stage]) continue;
      if (!choice.fields) candidate = applyWebReadingTextEffect(candidate, source.value, [stage]);
      else {
        const available = compatibleFields(draft, stage, source);
        const fields = choice.fields.filter(field => available.includes(field));
        if (fields.length) candidate = takeReadingTextParameters(candidate, source.value, stage, fields);
        else empty.push(READING_TEXT_PRESET_STAGES[stage]);
      }
    }
    const changed = READING_TEXT_PRESET_STAGE_IDS.filter(stage => !sameReadingPart(candidate[stage], draft[stage]));
    return { candidate, empty, changed };
  }, [choices, draft, sources]);
  const audition = useMemo(() => readingTextPresetAudition(object, draft, candidate), [object, draft, candidate]);
  const valid = isWebReadingTextEffect(candidate) && !empty.length;
  const changes = valid ? readingEffectChanges(draft, candidate) : [];

  return <WorkspaceDialog title="组合正文预设" className="reading-text-preset-dialog reading-text-preset-editor reading-text-preset-mix"
    closeLabel="取消组合" initialFocusLabel={firstStage && `${READING_TEXT_PRESET_STAGES[firstStage]}来源`} onClose={onClose}>
    <div className="reading-text-preset-content" data-preview={!!preview}>
      <div className="reading-text-preset-fields">
        {stageRows.map(({ stage, sources: rows }) => {
          const label = READING_TEXT_PRESET_STAGES[stage], choice = choices[stage];
          const source = rows.find(row => row.id === choice?.sourceId);
          const possibleFields = source ? compatibleFields(draft, stage, source) : [];
          return <section className="reading-text-preset-mix-stage" aria-label={label} key={stage}>
            <h3>{label}{changed.includes(stage) && <small>有变化</small>}</h3>
            <label>来源<select ref={stage === firstStage ? firstSourceSelect : undefined} aria-label={`${label}来源`}
              value={choice?.sourceId ?? ""} disabled={!rows.length && draft[stage] === undefined}
              onChange={event => {
                const sourceId = event.target.value;
                const next = rows.find(row => row.id === sourceId);
                const fields = next && choice?.fields ? compatibleFields(draft, stage, next) : [];
                choose(stage, { sourceId, ...(fields.length && choice?.fields ? { fields: choice.fields.filter(field => fields.includes(field)) } : {}) });
              }}>
              <option value="">保留当前草稿</option>
              {rows.map(row => <option value={row.id} key={row.id}>{row.name}</option>)}
              {draft[stage] !== undefined && <option value={clearStage}>从组合中移除</option>}
            </select></label>
            {source && <label>范围<select aria-label={`${label}取用范围`} value={choice?.fields ? "fields" : "whole"}
              onChange={event => choose(stage, event.target.value === "fields"
                ? { sourceId: source.id, fields: READING_TEXT_PARAMETER_SETTINGS[stage].defaultFields.filter(field => possibleFields.includes(field)) }
                : { sourceId: source.id })}>
              <option value="whole">取用整组效果</option>
              <option value="fields" disabled={!possibleFields.length}>只取勾选参数</option>
            </select></label>}
            {source && choice?.fields && <details className="reading-text-preset-mix-fields">
              <summary>调整取用参数 · 已选 {choice.fields.length} 项</summary>
              <ReadingTextParameterPicker group={stage} fields={possibleFields} picked={choice.fields}
                formatValue={field => readingTextParameterValue(source.value, stage, field)}
                formatOriginalValue={field => readingTextParameterValue(draft, stage, field)}
                onChange={fields => choose(stage, { sourceId: source.id, fields })}/>
            </details>}
          </section>;
        })}
        {preview && <button type="button" className="reading-text-preset-jump" onClick={() => {
          previewHeading.current?.scrollIntoView({ block: "start" });
          previewHeading.current?.focus({ preventScroll: true });
        }}>查看静音试读</button>}
        {!!changes.length && <details className="reading-text-preset-diff">
          <summary>查看 {changes.length} 项参数变化</summary>
          <table><thead><tr><th scope="col">参数</th><th scope="col">当前草稿</th><th scope="col">组合候选</th></tr></thead>
            <tbody>{changes.map(({ label, before, after }, index) => <tr key={`${label}:${index}`}><th scope="row">{label}</th><td>{before}</td><td>{after}</td></tr>)}</tbody>
          </table>
        </details>}
      </div>
      {preview && <ReadingTextPresetPreviewPane preview={preview} before={audition.before} after={valid ? audition.after : undefined}
        auditionParts={audition.parts} labels={["当前预设草稿", "组合候选"]} sample={sample} headingRef={previewHeading}
        backLabel="返回组合设置" onBack={() => {
          firstSourceSelect.current?.scrollIntoView({ block: "start" });
          firstSourceSelect.current?.focus({ preventScroll: true });
        }}/>}
    </div>
    <footer className="reading-text-preset-footer">
      <span role="status">{empty.length ? `${empty.join("、")}请至少勾选一项参数。`
        : !valid ? "组合需要至少一组有效的正文效果。" : changed.length ? `${changed.length} 组有改动` : "请选择要组合的效果。"}</span>
      <button className="studio-primary" type="button" disabled={!valid || !changed.length}
        onClick={() => onApply(candidate)}>合入当前预设草稿</button>
    </footer>
  </WorkspaceDialog>;
}
