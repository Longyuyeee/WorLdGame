import { useMemo, useRef, useState } from "react";
import {
  applyWebReadingTextEffect, isWebReadingEffectPresets, isWebReadingTextEffect,
  WEB_READING_EFFECT_PRESET_LIMIT,
  type WebReadingEffectPreset, type WebReadingObject, type WebReadingTextEffect,
} from "@world-studio/project-domain";
import { sameReadingPart } from "./reading-line-performance";
import { readingEffectChanges } from "./reading-effect-selection";
import { ReadingRevealSettings } from "./ReadingRevealSettings";
import type { ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import { ReadingTextEntranceSettings } from "./ReadingTextEntranceSettings";
import { ReadingTextMotionSettings } from "./ReadingTextMotionSettings";
import { ReadingTextPresetPreviewPane, type ReadingTextPresetPreview } from "./ReadingTextPresetPreview";
import { ReadingTextPresetMixDialog } from "./ReadingTextPresetMixDialog";
import { ReadingTextPresetExtractDialog } from "./ReadingTextPresetExtractDialog";
import { readingTextPresetAudition, READING_TEXT_PRESET_STAGES, READING_TEXT_PRESET_STAGE_IDS, type ReadingTextPreset } from "./reading-text-preset";
import type { ReadingTextParameterGroup } from "./reading-text-parameter-reuse";
import { WorkspaceDialog } from "./WorkspaceDialog";

type Stage = ReadingTextParameterGroup;

export function ReadingTextPresetEditor({ preset, initialStage, library, object, preview, sample, fonts, onLibraryChange, onSave, onClose }: {
  preset: ReadingTextPreset;
  initialStage?: Stage;
  library: readonly WebReadingEffectPreset[];
  object: WebReadingObject;
  preview?: ReadingTextPresetPreview | undefined;
  sample: string;
  fonts?: readonly ReadingPartFontOption[] | undefined;
  onLibraryChange: (library: readonly WebReadingEffectPreset[]) => void;
  onSave: (library: readonly WebReadingEffectPreset[], row: ReadingTextPreset) => void;
  onClose: () => void;
}) {
  const [original] = useState(() => structuredClone(preset));
  const [draft, setDraft] = useState<WebReadingTextEffect>(original.value);
  const [name, setName] = useState(original.name);
  const [stage, setStage] = useState<Stage>(() => initialStage ?? READING_TEXT_PRESET_STAGE_IDS.find(key => original.value[key] !== undefined) ?? "reveal");
  const [replay, setReplay] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [activity, setActivity] = useState<"mix" | "extract">();
  const activityTrigger = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const replayEffect = () => setReplay(value => value + 1);
  const valid = isWebReadingTextEffect(draft);
  const trimmed = name.trim();
  const trimmedChanged = trimmed !== original.name;
  const changes = readingEffectChanges(original.value, draft);
  const hasChanges = trimmedChanged || !sameReadingPart(original.value, draft);
  const matching = library.filter(row => row.kind === "text" && row.name.trim() === trimmed);
  const duplicate = matching.some(row => row.id !== original.id);
  const full = library.length >= WEB_READING_EFFECT_PRESET_LIMIT;
  const stale = !sameReadingPart(library.find(row => row.id === original.id), original);
  const canSave = !!trimmed && valid && !duplicate && !stale;
  const canSaveCopy = canSave && !matching.length && !full;
  const audition = useMemo(() => readingTextPresetAudition(object, original.value, draft), [object, original, draft]);
  const sources = useMemo(() => library.filter((row): row is ReadingTextPreset => row.kind === "text" && row.id !== original.id &&
    READING_TEXT_PRESET_STAGE_IDS.some(key => row.value[key] !== undefined)), [library, original.id]);
  const closeActivity = () => {
    setActivity(undefined);
    requestAnimationFrame(() => activityTrigger.current?.focus({ preventScroll: true }));
  };

  function editStage<K extends Stage>(key: K, value: WebReadingTextEffect[K]) {
    setSaveError("");
    setFeedback("");
    setDraft(current => applyWebReadingTextEffect(current, value === undefined ? {} : { [key]: value }, [key]));
  }

  function save(asCopy: boolean) {
    if (asCopy ? !canSaveCopy : !canSave || !hasChanges) return;
    const id = asCopy ? `readingfx_${crypto.randomUUID().replaceAll("-", "")}` : original.id;
    const row: ReadingTextPreset = { ...original, id, name: trimmed, value: structuredClone(draft) };
    const next = asCopy ? [...library, row] : library.map(item => item.id === id ? row : item);
    if (isWebReadingEffectPresets(next)) onSave(next, row);
    else setSaveError("效果库校验未通过，请检查名称和参数。");
  }

  const notice = saveError || (stale ? "原预设已更新，请重新打开。" : duplicate ? "这个名称已在效果库中使用。"
    : !valid ? "请填写有效参数，并保留至少一组正文效果。" : !trimmed ? "请输入预设名称。" : "");
  return <WorkspaceDialog title="编辑正文预设" location={original.name} className="reading-text-preset-dialog reading-text-preset-editor"
    closeLabel="取消修改" initialFocusLabel="正文预设名称" onClose={onClose}>
    <div className="reading-text-preset-content" data-preview={!!preview}>
      <div className="reading-text-preset-fields">
        <label>预设名称<input ref={nameInput} aria-label="正文预设名称" value={name} maxLength={48}
          onChange={event => { setName(event.target.value); setSaveError(""); }}/></label>
        <nav className="reading-text-preset-stage-tabs" aria-label="预设编辑阶段">
          {READING_TEXT_PRESET_STAGE_IDS.map(key => <button type="button" key={key} aria-pressed={key === stage} onClick={() => setStage(key)}>
            {READING_TEXT_PRESET_STAGES[key]}{!draft[key] && <small>未配置</small>}
          </button>)}
        </nav>
        <div className="reading-text-preset-editor-actions">
          <button type="button" disabled={sameReadingPart(draft[stage], original.value[stage])}
            onClick={() => editStage(stage, original.value[stage])}>恢复本组已保存设置</button>
          <button type="button" aria-haspopup="dialog" disabled={!sources.length} onClick={event => {
            activityTrigger.current = event.currentTarget; setActivity("mix");
          }}>组合其他预设</button>
          <button type="button" aria-haspopup="dialog" disabled={!Object.keys(draft).length || full} onClick={event => {
            activityTrigger.current = event.currentTarget; setActivity("extract");
          }}>另存部分效果</button>
          {preview && <button className="reading-text-preset-jump" type="button" onClick={() => {
            previewHeading.current?.scrollIntoView({ block: "start" });
            previewHeading.current?.focus({ preventScroll: true });
          }}>查看静音试读</button>}
        </div>
        {stage === "reveal" && <ReadingRevealSettings sampleText={sample} object={draft} fonts={fonts} effectPresets={[]}
          showStarters={false} previewHelp="在静音试读中切换已保存版本和本轮草稿。" onReplay={replayEffect}
          onChange={value => editStage("reveal", value.reveal)}/>}
        {stage === "textEntrance" && <ReadingTextEntranceSettings value={draft.textEntrance}
          onChange={value => editStage("textEntrance", value)} onReplay={replayEffect}/>}
        {stage === "textMotion" && <ReadingTextMotionSettings label="正文" value={draft.textMotion} onChange={value => editStage("textMotion", value)}/>}
        {!!changes.length && <details className="reading-text-preset-diff">
          <summary>查看 {changes.length} 项参数变化</summary>
          <table><thead><tr><th scope="col">参数</th><th scope="col">已保存</th><th scope="col">本轮草稿</th></tr></thead>
            <tbody>{changes.map(({ label, before, after }, index) => <tr key={`${label}:${index}`}><th scope="row">{label}</th><td>{before}</td><td>{after}</td></tr>)}</tbody>
          </table>
        </details>}
      </div>
      {preview && <ReadingTextPresetPreviewPane preview={preview} before={audition.before} after={audition.after} labels={["已保存版本", "本轮草稿"]}
        sample={sample} replay={replay} auditionParts={audition.parts} headingRef={previewHeading} backLabel="返回编辑预设" onBack={() => {
          nameInput.current?.scrollIntoView({ block: "start" });
          nameInput.current?.focus({ preventScroll: true });
        }}/>}
    </div>
    <footer className="reading-text-preset-footer">
      <span role="status">{notice || feedback || (full ? "效果库已满，可保存到原预设。" : !hasChanges ? "可输入新名称另存变体。" : "修改只应用到预设库。")}</span>
      <div className="reading-text-preset-editor-actions">
        <button type="button" disabled={!canSaveCopy} onClick={() => save(true)}>另存为新预设</button>
        <button className="studio-primary" type="button" disabled={!canSave || !hasChanges} onClick={() => save(false)}>保存到原预设</button>
      </div>
    </footer>
    {activity === "mix" && <ReadingTextPresetMixDialog draft={draft} sources={sources} object={object} preview={preview}
      sample={sample} onClose={closeActivity} onApply={candidate => {
        setDraft(candidate); setSaveError(""); setFeedback("已合入预设草稿。"); closeActivity();
      }}/>}
    {activity === "extract" && <ReadingTextPresetExtractDialog draft={draft} stage={stage} library={library}
      onClose={closeActivity} onSave={(next, row) => {
        onLibraryChange(next); setFeedback(`已另存「${row.name}」。`); closeActivity();
      }}/>}
  </WorkspaceDialog>;
}
