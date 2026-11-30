import { useState } from "react";
import { WEB_READING_TEXT_EFFECT_PART_LABELS, type WebReadingTextEffect } from "@world-studio/project-domain";
import { READING_BATCH_TEXT_PARTS, readingBatchCombinedText, type ReadingBatchTextSources } from "./reading-batch-recipes";
import type { ReadingTextPreset } from "./reading-text-preset";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function ReadingBatchTextSourcesDialog({ presets, initial, onApply, onClose }: {
  presets: readonly ReadingTextPreset[];
  initial: ReadingBatchTextSources;
  onApply: (sources: ReadingBatchTextSources, text: WebReadingTextEffect) => void;
  onClose: () => void;
}) {
  const [sources, setSources] = useState(initial);
  const { choices, text } = readingBatchCombinedText(presets, sources);
  const groups = READING_BATCH_TEXT_PARTS.flatMap(part => {
    const rows = presets.filter(row => Object.hasOwn(row.value, part));
    return rows.length ? [{ part, rows }] : [];
  });
  return <WorkspaceDialog title="组合本批正文效果" className="reading-batch-rule-dialog reading-batch-sources-dialog"
    initialFocusLabel={groups[0] && `${WEB_READING_TEXT_EFFECT_PART_LABELS[groups[0].part]}的来源`} onClose={onClose} closeLabel="取消">
    <div className="reading-batch-sources-content">
      <p>为每类正文效果选择一份预设。确认后可再调整整组或逐项取用，以及每句台词的例外。</p>
      {groups.map(({ part, rows }) => {
        const label = WEB_READING_TEXT_EFFECT_PART_LABELS[part];
        return <label key={part}>{label}
          <select aria-label={`${label}的来源`} value={sources[part] ?? ""} onChange={event => {
            const id = event.target.value;
            setSources(current => {
              const next = { ...current };
              if (id) next[part] = id;
              else delete next[part];
              return next;
            });
          }}>
            <option value="">保留目标设置</option>
            {rows.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
          </select>
        </label>;
      })}
    </div>
    <footer className="reading-batch-sources-footer">
      <span role="status">{choices.length ? `已选 ${choices.length} 类正文效果` : "请至少选择一类效果。"}</span>
      <button className="studio-primary" type="button" disabled={!text} onClick={() => { if (text) onApply(sources, text); }}>
        用作本批来源
      </button>
    </footer>
  </WorkspaceDialog>;
}
