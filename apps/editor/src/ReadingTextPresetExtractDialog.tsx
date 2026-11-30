import { useState } from "react";
import {
  applyWebReadingTextEffect, isWebReadingEffectPresets, isWebReadingTextEffect,
  WEB_READING_EFFECT_PRESET_LIMIT, WEB_READING_TEXT_EFFECT_PART_LABELS,
  type WebReadingEffectPreset, type WebReadingTextEffect, type WebReadingTextEffectPart,
} from "@world-studio/project-domain";
import { READING_TEXT_EFFECT_PARTS, type ReadingTextPreset } from "./reading-text-preset";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function ReadingTextPresetExtractDialog({ draft, stage, library, onSave, onClose }: {
  draft: WebReadingTextEffect;
  stage: WebReadingTextEffectPart;
  library: readonly WebReadingEffectPreset[];
  onSave: (library: readonly WebReadingEffectPreset[], row: ReadingTextPreset) => void;
  onClose: () => void;
}) {
  const parts = READING_TEXT_EFFECT_PARTS.filter(part => draft[part] !== undefined);
  const [selected, setSelected] = useState<readonly WebReadingTextEffectPart[]>(() => parts.includes(stage) ? [stage] : parts.slice(0, 1));
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const trimmed = name.trim();
  const value = applyWebReadingTextEffect({}, draft, selected);
  const full = library.length >= WEB_READING_EFFECT_PRESET_LIMIT;
  const duplicate = library.some(row => row.kind === "text" && row.name.trim() === trimmed);
  const valid = isWebReadingTextEffect(value);
  return <WorkspaceDialog title="另存部分正文效果" className="reading-text-preset-dialog reading-text-preset-save reading-text-preset-extract"
    closeLabel="取消另存" initialFocusLabel="新预设名称" onClose={onClose}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!(trimmed && valid && !duplicate && !full)) return;
      const row: ReadingTextPreset = { id: `readingfx_${crypto.randomUUID().replaceAll("-", "")}`, name: trimmed, kind: "text", value };
      const next = [...library, row];
      if (isWebReadingEffectPresets(next)) onSave(next, row);
      else setError("效果库校验未通过，请检查名称和参数。");
    }}>
      <label>新预设名称<input aria-label="新预设名称" value={name} maxLength={48} onChange={event => { setName(event.target.value); setError(""); }}/></label>
      <fieldset className="reading-text-parameter-picker-fields"><legend>要另存的效果组</legend>
        {parts.map(part => <label className="reading-text-check" key={part}>
          <input type="checkbox" checked={selected.includes(part)} onChange={event => {
            setError(""); setSelected(event.target.checked ? [...selected, part] : selected.filter(item => item !== part));
          }}/>{WEB_READING_TEXT_EFFECT_PART_LABELS[part]}
        </label>)}
      </fieldset>
      <p role="status">{error || (full ? "效果库已满。" : duplicate ? "已有同名正文预设。" : !selected.length ? "请选择至少一组效果。"
        : !valid ? "请修正所选效果的参数。" : `将另存 ${selected.length} 组效果。保存后可继续编辑当前组合。`)}</p>
      <button className="studio-primary" type="submit" disabled={!trimmed || !valid || duplicate || full}>另存至预设库</button>
    </form>
  </WorkspaceDialog>;
}
