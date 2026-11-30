import { useMemo, useRef, useState } from "react";
import {
  applyWebReadingTextEffect, isWebReadingObject, isWebReadingTextEffect, WEB_READING_EFFECT_PRESET_LIMIT,
  type WebReadingEffectPreset, type WebReadingObject,
} from "@world-studio/project-domain";
import { readingEffectChanges } from "./reading-effect-selection";
import { ReadingParameterPicker, ReadingTextParameterPicker } from "./ReadingTextParameterPicker";
import type { ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import { ReadingTextPresetEditor } from "./ReadingTextPresetEditor";
import type { ReadingTextPreset } from "./reading-text-preset";
import { ReadingTextPresetPreviewPane, type ReadingTextPresetPreview } from "./ReadingTextPresetPreview";
import {
  availableReadingTextParameterFields, hasReadingTextParameters, isReadingRevealAppearanceField,
  READING_REVEAL_APPEARANCE_SETTINGS, READING_TEXT_PARAMETER_SETTINGS, readingTextParameterValue, takeReadingTextParameters,
  type ReadingTextParameterGroup,
} from "./reading-text-parameter-reuse";
import { WorkspaceDialog } from "./WorkspaceDialog";

const labels: Readonly<Record<ReadingTextParameterGroup, string>> = {
  reveal: "逐字呈现", textEntrance: "整段入场", textMotion: "文字动效",
};

function TakeTextPreset({ group, object, rows, library, onLibraryChange, preview, sample, fonts, onApply, onClose }: {
  group: ReadingTextParameterGroup;
  object: WebReadingObject;
  rows: readonly ReadingTextPreset[];
  library: readonly WebReadingEffectPreset[];
  onLibraryChange: (library: readonly WebReadingEffectPreset[]) => void;
  preview?: ReadingTextPresetPreview | undefined;
  sample: string;
  fonts?: readonly ReadingPartFontOption[] | undefined;
  onApply: (object: WebReadingObject, name: string) => void;
  onClose: () => void;
}) {
  const settings = READING_TEXT_PARAMETER_SETTINGS[group], label = labels[group];
  const [id, setId] = useState(rows[0]?.id ?? "");
  const [selection, setSelection] = useState<"group" | "fields" | "appearance">("group");
  const [fields, setFields] = useState(settings.defaultFields);
  const [lookFields, setLookFields] = useState<readonly string[]>(READING_REVEAL_APPEARANCE_SETTINGS.defaultFields);
  const [editorOpen, setEditorOpen] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const sourceInput = useRef<HTMLSelectElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const source = rows.find(row => row.id === id) ?? rows[0];
  const canTakeFields = !!source && hasReadingTextParameters(source.value, group) && hasReadingTextParameters(object, group);
  const canTakeAppearance = group === "reveal" && object.reveal?.effect === "custom" && source?.value.reveal?.effect === "custom";
  const perField = selection === "fields" && canTakeFields;
  const perAppearance = selection === "appearance" && canTakeAppearance;
  const cadenceFields = availableReadingTextParameterFields(source?.value, group)
    .filter(field => group !== "reveal" || !isReadingRevealAppearanceField(field));
  const empty = perField && !fields.length || perAppearance && !lookFields.length;
  const result = useMemo(() => {
    if (!source || empty) return undefined;
    return perField || perAppearance ? takeReadingTextParameters(object, source.value, group, perAppearance ? lookFields : fields)
      : applyWebReadingTextEffect(object, source.value, [group]);
  }, [source, empty, perField, perAppearance, object, group, fields, lookFields]);
  const valid = isWebReadingObject(result, "text");
  const changes = !valid ? [] : perAppearance ? lookFields.flatMap(field => {
    const before = readingTextParameterValue(object, group, field), after = readingTextParameterValue(result, group, field);
    return before === after ? [] : [{ label: settings.fields[field], before, after }];
  }) : readingEffectChanges({ [group]: object[group] }, { [group]: result[group] });
  const closeEditor = () => {
    setEditorOpen(false);
    requestAnimationFrame(() => {
      const target = editButton.current?.disabled ? sourceInput.current : editButton.current;
      target?.focus({ preventScroll: true });
    });
  };

  return <WorkspaceDialog title={`取用${label}预设`} className="reading-text-preset-dialog" closeLabel="取消"
    initialFocusLabel="来源预设" onClose={onClose}>
    <div className="reading-text-preset-content" data-preview={!!preview}>
      <div className="reading-text-preset-fields">
        <div className="reading-text-preset-source"><label>来源预设<select ref={sourceInput} aria-label="来源预设" value={source?.id ?? ""} onChange={event => {
          const next = rows.find(row => row.id === event.target.value);
          setId(event.target.value);
          if (!hasReadingTextParameters(next?.value, group) || selection === "appearance" && next?.value.reveal?.effect !== "custom") setSelection("group");
        }}>{rows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
          <button ref={editButton} type="button" aria-haspopup="dialog" disabled={!source} onClick={() => setEditorOpen(true)}>编辑来源预设</button>
        </div>
        <label>取用范围<select aria-label="取用范围" value={perAppearance ? "appearance" : perField ? "fields" : "group"}
          onChange={event => setSelection(event.target.value as typeof selection)}>
          <option value="group">整组{label}</option>
          <option value="fields" disabled={!canTakeFields}>只取选中的参数</option>
          {group === "reveal" && <option value="appearance" disabled={!canTakeAppearance}>只取单字入场外观</option>}
        </select></label>
        {perField && <ReadingTextParameterPicker group={group} fields={cadenceFields} picked={fields}
          formatValue={field => readingTextParameterValue(source?.value, group, field)} onChange={setFields}/>}
        {perAppearance && <ReadingParameterPicker settings={READING_REVEAL_APPEARANCE_SETTINGS} picked={lookFields}
          formatValue={field => readingTextParameterValue(source?.value, group, field)} onChange={setLookFields}/>}
        {!canTakeFields && <small>逐项取用需要当前设置和来源都已开启此效果。</small>}
        {preview && <button className="reading-text-preset-jump" type="button" onClick={() => {
          previewHeading.current?.scrollIntoView({ block: "start" });
          previewHeading.current?.focus({ preventScroll: true });
        }}>查看静音试读</button>}
        <section aria-label="参数前后对照" className="reading-text-preset-diff">
          <h3>参数前后对照</h3>
          {!valid ? <p role="status">{!source ? "目前没有包含此阶段的预设。" : empty ? "请至少选择一项参数。" : "所选设置无法组成有效的文字效果。"}</p>
            : !changes.length ? <p>所选设置与当前相同。</p>
            : <table><thead><tr><th scope="col">参数</th><th scope="col">当前</th><th scope="col">取用后</th></tr></thead>
              <tbody>{changes.map(({ label, before, after }, index) => <tr key={`${label}:${index}`}>
                <th scope="row">{label}</th><td>{before}</td><td>{after}</td>
              </tr>)}</tbody></table>}
        </section>
      </div>
      {preview && <ReadingTextPresetPreviewPane preview={preview} before={object} after={valid ? result : undefined}
        labels={["当前效果", "取用后"]} sample={sample} headingRef={previewHeading} backLabel="返回取用设置" onBack={() => {
          sourceInput.current?.scrollIntoView({ block: "start" });
          sourceInput.current?.focus({ preventScroll: true });
        }}/>}
    </div>
    <footer className="reading-text-preset-footer">
      <span role="status">{changes.length ? `${changes.length} 项变化` : "没有待采用的改动"}</span>
      <button className="studio-primary" type="button" disabled={!source || !valid || !changes.length}
        onClick={() => { if (source && valid) onApply(result, source.name); }}>取用到当前草稿</button>
    </footer>
    {editorOpen && source && <ReadingTextPresetEditor preset={source} initialStage={group} library={library} onLibraryChange={onLibraryChange}
      object={object} preview={preview} sample={sample} fonts={fonts} onClose={closeEditor} onSave={(next, row) => {
        onLibraryChange(next);
        setId(row.id);
        if (!hasReadingTextParameters(row.value, group) || selection === "appearance" && row.value.reveal?.effect !== "custom") setSelection("group");
        closeEditor();
      }}/>}
  </WorkspaceDialog>;
}

function SaveTextPreset({ group, object, library, onSave, onClose }: {
  group: ReadingTextParameterGroup;
  object: WebReadingObject;
  library: readonly WebReadingEffectPreset[];
  onSave: (row: ReadingTextPreset) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const label = labels[group], trimmed = name.trim();
  const value = { [group]: object[group] };
  const duplicate = library.some(row => row.kind === "text" && row.name === trimmed);
  const full = library.length >= WEB_READING_EFFECT_PRESET_LIMIT;
  const valid = object[group] !== undefined && isWebReadingTextEffect(value);
  return <WorkspaceDialog title={`保存为${label}预设`} className="reading-text-preset-dialog reading-text-preset-save"
    closeLabel="取消" initialFocusLabel={`${label}预设名称`} onClose={onClose}>
    <form onSubmit={event => {
      event.preventDefault();
      if (trimmed && valid && !duplicate && !full) {
        onSave({ id: `readingfx_${crypto.randomUUID().replaceAll("-", "")}`, kind: "text", name: trimmed, value: structuredClone(value) });
      }
    }}>
      <label>{label}预设名称<input aria-label={`${label}预设名称`} value={name} maxLength={48} onChange={event => setName(event.target.value)}/></label>
      <small>{duplicate ? "已有同名正文效果。" : full ? "效果库已满。" : `只保存${label} · 效果库 ${library.length}/${WEB_READING_EFFECT_PRESET_LIMIT}`}</small>
      <button className="studio-primary" type="submit" disabled={!trimmed || !valid || duplicate || full}>保存当前{label}</button>
    </form>
  </WorkspaceDialog>;
}

export function ReadingTextPresetTools({ group, object, library, onLibraryChange, onChange, onOpen, preview, sample, fonts }: {
  group: ReadingTextParameterGroup;
  object: WebReadingObject;
  library: readonly WebReadingEffectPreset[];
  onLibraryChange: (library: readonly WebReadingEffectPreset[]) => void;
  onChange: (object: WebReadingObject) => void;
  onOpen?: (() => void) | undefined;
  preview?: ReadingTextPresetPreview | undefined;
  sample: string;
  fonts?: readonly ReadingPartFontOption[] | undefined;
}) {
  const label = labels[group], rows = library.filter((row): row is ReadingTextPreset => row.kind === "text" && row.value[group] !== undefined);
  const [dialog, setDialog] = useState<"take" | "save">();
  const [message, setMessage] = useState("");
  const close = () => setDialog(undefined);
  return <div className="reading-text-preset-tools">
    <button type="button" aria-haspopup="dialog" disabled={!rows.length} onClick={() => { onOpen?.(); setDialog("take"); }}>取用{label}预设</button>
    <button type="button" aria-haspopup="dialog" disabled={object[group] === undefined || !isWebReadingTextEffect({ [group]: object[group] })}
      onClick={() => { onOpen?.(); setDialog("save"); }}>保存为{label}预设</button>
    <small role="status">{message || (rows.length ? `${rows.length} 个可用预设` : "此效果还没有预设")}</small>
    {dialog === "take" && <TakeTextPreset group={group} object={object} rows={rows} library={library} onLibraryChange={onLibraryChange}
      preview={preview} sample={sample} fonts={fonts}
      onApply={(next, name) => { onChange(next); setMessage(`已取用「${name}」`); close(); }} onClose={close}/>}
    {dialog === "save" && <SaveTextPreset group={group} object={object} library={library}
      onSave={row => { onLibraryChange([...library, row]); setMessage(`已另存「${row.name}」`); close(); }} onClose={close}/>}
  </div>;
}
