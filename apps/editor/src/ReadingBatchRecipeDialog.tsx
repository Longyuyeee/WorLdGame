import { useEffect, useId, useMemo, useRef, useState } from "react";
import { WEB_READING_TEXT_EFFECT_PART_LABELS } from "@world-studio/project-domain";
import {
  EMPTY_READING_BATCH_LAYER, READING_BATCH_RECIPE_LIMIT, READING_BATCH_RECIPE_NAME_LIMIT, READING_BATCH_RECIPE_SCOPE_LABELS,
  READING_BATCH_TEXT_PARTS, readingBatchRecipeLayers, resolveReadingBatchRecipe, type ReadingBatchRecipe,
} from "./reading-batch-recipes";
import {
  availableReadingTextParameterFields, isReadingTextParameterGroup, READING_TEXT_PARAMETER_SETTINGS, readingTextParameterValue,
} from "./reading-text-parameter-reuse";
import type { ReadingTextPreset } from "./reading-text-preset";
import { ReadingBatchRecipeEditor, type ReadingBatchRecipePreviewInput } from "./ReadingBatchRecipeEditor";
import { WorkspaceDialog } from "./WorkspaceDialog";

const operationLabels = { replace: "取用整组", clear: "明确清除", inherit: "恢复继承" } as const;

export function ReadingBatchRecipeSummary({ recipe, presets }: { recipe: Omit<ReadingBatchRecipe, "id" | "name">; presets: readonly ReadingTextPreset[] }) {
  return <div className="reading-batch-recipe-layers">{readingBatchRecipeLayers(recipe).map(({ scope, layer }) => {
    const parts = READING_BATCH_TEXT_PARTS.filter(part => layer.sources[part]);
    if (!parts.length) return null;
    return <section key={scope} aria-label={READING_BATCH_RECIPE_SCOPE_LABELS[scope]}>
      {recipe.devices && <h3>{READING_BATCH_RECIPE_SCOPE_LABELS[scope]}</h3>}
      <dl className="reading-batch-recipe-summary">{parts.map(part => {
        const preset = presets.find(row => row.id === layer.sources[part]);
        const group = isReadingTextParameterGroup(part) ? part : undefined;
        const fields = group ? layer.textParameters[group] : undefined;
        const available = fields && group ? availableReadingTextParameterFields(preset?.value, group, fields) : [];
        const operation = layer.operations[part];
        return <div key={part}>
          <dt>{WEB_READING_TEXT_EFFECT_PART_LABELS[part]}</dt>
          <dd><span>{preset?.name ?? "来源预设已删除"}</span>
            {fields && group ? <ul>
              {fields.map(field => <li key={field}><span>{READING_TEXT_PARAMETER_SETTINGS[group].fields[field]}</span>
                {available.includes(field) && <span>{readingTextParameterValue(preset?.value, group, field)}</span>}
              </li>)}
            </ul> : <small>{operation && operationLabels[operation]}</small>}
          </dd>
        </div>;
      })}</dl>
    </section>;
  })}</div>;
}

export function ReadingBatchRecipeDialog({ library, libraryError, presets, initialId, draft, preview, onWrite, onLoad, onExport, onClose }: {
  library: readonly ReadingBatchRecipe[];
  libraryError: string;
  presets: readonly ReadingTextPreset[];
  initialId: string;
  draft: Omit<ReadingBatchRecipe, "id" | "name">;
  preview?: ReadingBatchRecipePreviewInput | undefined;
  onWrite: (recipes: readonly ReadingBatchRecipe[], selectedId: string, message: string, keepOpen?: boolean) => void;
  onLoad: (recipe: ReadingBatchRecipe) => void;
  onExport?: (recipe: ReadingBatchRecipe, signal: AbortSignal) => Promise<void>;
  onClose: () => void;
}) {
  const initial = library.find(row => row.id === initialId) ?? library[0];
  const [mode, setMode] = useState<"load" | "save">(library.length ? "load" : "save");
  const [id, setId] = useState(initial?.id ?? "");
  const [name, setName] = useState(initial?.id === initialId ? initial?.name ?? "" : "");
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<ReadingBatchRecipe>();
  const editTrigger = useRef<HTMLButtonElement>(null);
  const exportTask = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => exportTask.current?.abort(), []);
  const nameId = useId();
  const selected = library.find(row => row.id === id);
  const candidate = useMemo(() => selected && resolveReadingBatchRecipe(presets, selected), [presets, selected]);
  const draftReady = readingBatchRecipeLayers(draft).some(({ layer }) => Object.keys(layer.sources).length > 0);
  const trimmed = name.trim();
  const duplicate = library.find(row => row.name === trimmed);
  const canSave = draftReady && !!trimmed && !libraryError;
  const save = (update: boolean) => {
    if (!canSave || update && !selected) return;
    const next = { ...draft, id: update ? selected!.id : `rbr_${crypto.randomUUID()}`, name: trimmed };
    try {
      onWrite(update ? library.map(row => row.id === next.id ? next : row) : [...library, next],
        next.id, `已${update ? "更新" : "保存"}方案「${next.name}」。`);
    } catch (reason) { setError((reason as Error).message); }
  };
  const remove = () => {
    if (!selected) return;
    try { onWrite(library.filter(row => row.id !== selected.id), "", `已移除方案「${selected.name}」。`); }
    catch (reason) { setError((reason as Error).message); }
  };
  const show = (next: "load" | "save") => {
    setMode(next);
    if (next === "save" && selected) setName(current => current || selected.name);
    setRemoving(false);
    setError("");
    setNotice("");
  };
  const download = async () => {
    if (!selected || !onExport || sharing) return;
    const task = new AbortController();
    exportTask.current = task;
    setSharing(true);
    setNotice("");
    setError("");
    try {
      await onExport(selected, task.signal);
      task.signal.throwIfAborted();
      setNotice(`已下载「${selected.name}」的方案与预设。`);
    } catch (reason) {
      if (!task.signal.aborted) setError((reason as Error).message);
    } finally {
      if (!task.signal.aborted) setSharing(false);
    }
  };
  const closeEditor = () => {
    setEditing(undefined);
    requestAnimationFrame(() => editTrigger.current?.focus({ preventScroll: true }));
  };
  return <><WorkspaceDialog title="正文批量方案" className="reading-batch-rule-dialog reading-batch-sources-dialog"
    initialFocusLabel={library.length ? "选择正文批量方案" : "方案名称"} blocked={sharing} blockedReason="正在导出方案" onClose={onClose}>
    <div className="reading-batch-sources-content">
      <div className="reading-batch-actions" role="group" aria-label="正文批量方案操作">
        <button type="button" disabled={sharing} aria-pressed={mode === "load"} onClick={() => show("load")}>载入方案</button>
        <button type="button" disabled={sharing} aria-pressed={mode === "save"} onClick={() => show("save")}>保存本批设置</button>
        {preview && !!presets.length && <button type="button" aria-haspopup="dialog"
          disabled={sharing || !!libraryError || library.length >= READING_BATCH_RECIPE_LIMIT} onClick={event => {
            editTrigger.current = event.currentTarget;
            setNotice("");
            setEditing({ ...EMPTY_READING_BATCH_LAYER, id: "", name: "" });
          }}>新建方案</button>}
      </div>
      {(libraryError || error) && <p role="alert">{libraryError || error}</p>}
      {mode === "load" && (selected ? <>
        <label>已存方案<select aria-label="选择正文批量方案" disabled={sharing} value={id} onChange={event => {
          setId(event.target.value);
          setRemoving(false);
          setError("");
          setNotice("");
        }}>{library.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        <ReadingBatchRecipeSummary recipe={selected} presets={presets} />
        {preview && <div className="reading-batch-actions">
          <button type="button" aria-haspopup="dialog" disabled={sharing || removing || !!libraryError}
            onClick={event => { editTrigger.current = event.currentTarget; setNotice(""); setEditing(selected); }}>编辑所选方案</button>
        </div>}
        {notice && <p role="status">{notice}</p>}
        {!!candidate?.issues.length && <p role="status">待调整：{candidate.issues.map(({ scope, part }) =>
          `${READING_BATCH_RECIPE_SCOPE_LABELS[scope]} · ${WEB_READING_TEXT_EFFECT_PART_LABELS[part]}`).join("、")}。可先载入其他类别。</p>}
        {removing && <p role="status">移除方案「{selected.name}」？</p>}
      </> : <p>保存一份本批设置后，可以在工程里的其他台词上使用。</p>)}
      {mode === "save" && <>
        {draftReady ? <>
          <label htmlFor={nameId}>方案名称<input id={nameId} aria-label="方案名称" value={name} maxLength={READING_BATCH_RECIPE_NAME_LIMIT}
            placeholder="例如：夜景旁白节奏" onChange={event => { setName(event.target.value); setError(""); }} /></label>
          <ReadingBatchRecipeSummary recipe={draft} presets={presets} />
          <small>方案引用现有预设，并记录整组或逐项的取用范围。每一批单独选择目标台词和例外。</small>
          {library.length > 0 && <label>更新已有方案<select aria-label="要更新的正文批量方案" value={id} onChange={event => {
            const next = library.find(row => row.id === event.target.value);
            setId(next?.id ?? "");
            if (next) setName(next.name);
            setError("");
          }}><option value="">选择需要更新的方案</option>
            {library.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>}
          {duplicate && <p role="status">名称已使用。请选择已有方案进行更新，或为新方案改名。</p>}
        </> : <p>先从正文预设选择至少一个要取用的类别或参数。</p>}
      </>}
    </div>
    <footer className="reading-batch-sources-footer reading-batch-recipe-footer">
      {mode === "load" && selected && (removing ? <>
        <button type="button" onClick={() => setRemoving(false)}>取消移除</button>
        <button type="button" onClick={remove}>确认移除方案</button>
      </> : <>
        <button type="button" disabled={sharing} onClick={() => setRemoving(true)}>移除所选方案</button>
        {onExport && <button type="button" disabled={sharing || !candidate?.hasEffects || !!candidate.issues.length}
          onClick={() => void download()}>{sharing ? "正在导出…" : "导出方案和预设"}</button>}
        <button className="studio-primary" type="button" disabled={sharing || !candidate?.hasEffects} onClick={() => onLoad(selected)}>
          {candidate?.issues.length ? "载入可用类别" : "载入到本批"}
        </button>
      </>)}
      {mode === "save" && <>
        {!!selected && <button type="button" disabled={!canSave || !!duplicate && selected.id !== duplicate.id}
          onClick={() => save(true)}>更新所选方案</button>}
        <button className="studio-primary" type="button" disabled={!canSave || !!duplicate || library.length >= READING_BATCH_RECIPE_LIMIT}
          onClick={() => save(false)}>保存为新方案</button>
      </>}
    </footer>
  </WorkspaceDialog>
  {editing && preview && <ReadingBatchRecipeEditor recipe={editing} library={library} presets={presets}
    preview={preview} onClose={closeEditor} onSave={(row, copy) => {
      const message = `已${copy ? editing.id ? "另存" : "保存" : "更新"}方案「${row.name}」。`;
      const next = copy ? [...library, row] : library.map(item => item.id === row.id ? row : item);
      onWrite(next, row.id, message, true);
      setId(row.id);
      setName(row.name);
      setMode("load");
      setNotice(message);
      closeEditor();
    }} />}
  </>;
}
