import { useMemo, useRef, useState } from "react";
import {
  WEB_READING_TEXT_EFFECT_PART_LABELS,
  type CanonicalProject, type WebPlayerSkin, type WebReadingDevice, type WebReadingLineScope, type WebReadingTextEffectPart,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";
import { applyReadingLineBatch, readingBatchPreview } from "./reading-line-batch";
import { sameReadingPart } from "./reading-line-performance";
import {
  READING_BATCH_RECIPE_LIMIT, READING_BATCH_RECIPE_NAME_LIMIT, READING_BATCH_RECIPE_SCOPE_LABELS,
  READING_BATCH_TEXT_PARTS, readingBatchRecipeLayer, readingBatchRecipeLayers, replaceReadingBatchRecipeLayer,
  resolveReadingBatchRecipe, type ReadingBatchRecipe, type ReadingBatchRecipeLayer, type ReadingBatchRecipeScope,
} from "./reading-batch-recipes";
import { ReadingTextParameterPicker } from "./ReadingTextParameterPicker";
import {
  availableReadingTextParameterFields, isReadingTextParameterGroup, READING_TEXT_PARAMETER_SETTINGS, readingTextParameterValue,
} from "./reading-text-parameter-reuse";
import type { ReadingTextPreset } from "./reading-text-preset";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/reading-batch-recipe-editor.css";

export interface ReadingBatchRecipePreviewInput {
  project: CanonicalProject;
  skin: WebPlayerSkin;
  scope: WebReadingLineScope;
  sample: string;
  reader: AssetLibraryReader | null;
  device: WebReadingDevice;
}

const partLabels = {
  reveal: "逐字呈现", textEntrance: "整段入场", textMotion: "连续动效", typography: "描边与阴影", emphasis: "重点词规则",
} as const satisfies Record<WebReadingTextEffectPart, string>;
type RecipeMode = "replace" | "fields" | "clear" | "inherit";

function changeRecipePart(recipe: ReadingBatchRecipeLayer, part: WebReadingTextEffectPart, source: string, mode: RecipeMode,
  fields: readonly string[] = []) {
  const sources = { ...recipe.sources }, operations = { ...recipe.operations }, textParameters = { ...recipe.textParameters };
  delete sources[part];
  delete operations[part];
  if (isReadingTextParameterGroup(part)) delete textParameters[part];
  if (source) {
    sources[part] = source;
    if (mode !== "fields") operations[part] = mode;
    else if (isReadingTextParameterGroup(part)) textParameters[part] = fields;
  }
  return { sources, operations, textParameters };
}

export function ReadingBatchRecipeEditor({ recipe, library, presets, preview, onSave, onClose }: {
  recipe: ReadingBatchRecipe;
  library: readonly ReadingBatchRecipe[];
  presets: readonly ReadingTextPreset[];
  preview: ReadingBatchRecipePreviewInput;
  onSave: (row: ReadingBatchRecipe, copy: boolean) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(recipe);
  const [name, setName] = useState(recipe.name);
  const resolved = useMemo(() => resolveReadingBatchRecipe(presets, draft), [presets, draft]);
  const [scope, setScope] = useState<ReadingBatchRecipeScope>(() => resolved.issues[0]?.scope
    ?? readingBatchRecipeLayers(recipe).find(({ layer }) => Object.keys(layer.sources).length)?.scope ?? "common");
  const [part, setPart] = useState(() => resolved.issues[0]?.part
    ?? READING_BATCH_TEXT_PARTS.find(group => readingBatchRecipeLayer(recipe, scope).sources[group]) ?? "reveal");
  const [device, setDevice] = useState(scope === "common" ? preview.device : scope);
  const [version, setVersion] = useState<"before" | "after">("before");
  const [audition, setAudition] = useState<{ project: CanonicalProject; skipped: string[]; changed: boolean }>();
  const [trialError, setTrialError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [pane, setPane] = useState<"settings" | "preview">("settings");
  const sourceSelect = useRef<HTMLSelectElement>(null), previewHeading = useRef<HTMLHeadingElement>(null);
  const group = isReadingTextParameterGroup(part) ? part : undefined;
  const layer = readingBatchRecipeLayer(draft, scope);
  const sourceId = layer.sources[part] ?? "";
  const candidates = presets.filter(row => Object.hasOwn(row.value, part));
  const source = candidates.find(row => row.id === sourceId);
  const picked = group ? layer.textParameters[group] : undefined;
  const mode: RecipeMode = picked !== undefined ? "fields" : layer.operations[part] ?? "replace";
  const available = group ? availableReadingTextParameterFields(source?.value, group) : [];
  const missing = picked?.filter(field => !available.includes(field)) ?? [];
  const settingsError = resolved.issues.length ? "请处理标有「待调整」的类别。"
    : !resolved.hasEffects ? "请至少纳入一类正文效果。" : "";
  const trimmed = name.trim();
  const duplicate = library.find(row => row.name === trimmed);
  const canSave = !settingsError && !!trimmed && trimmed.length <= READING_BATCH_RECIPE_NAME_LIMIT;
  const changed = trimmed !== recipe.name || !sameReadingPart(draft, recipe);
  const base = useMemo(() => {
    try { return { project: readingBatchPreview(preview.project, preview.skin, preview.scope), error: "" }; }
    catch (error) { return { project: null, error: (error as Error).message }; }
  }, [preview.project, preview.skin, preview.scope]);

  const moveTo = (next: "settings" | "preview") => {
    setPane(next);
    requestAnimationFrame(() => {
      const target = next === "settings" ? sourceSelect.current : previewHeading.current;
      target?.scrollIntoView({ block: "nearest" });
      target?.focus({ preventScroll: true });
    });
  };
  const change = (sourceId: string, kind: RecipeMode, fields?: readonly string[]) => {
    setDraft(replaceReadingBatchRecipeLayer(draft, scope, changeRecipePart(layer, part, sourceId, kind, fields)));
    setAudition(undefined);
    setVersion("before");
    setTrialError("");
    setSaveError("");
  };
  const tryDraft = () => {
    if (settingsError) return;
    try {
      const result = applyReadingLineBatch(preview.project, preview.skin, resolved.text ? { text: resolved.text } : {}, [preview.scope],
        resolved.operations, {}, new Map(), {
          textParameters: resolved.textParameters, deviceEdits: resolved.deviceEdits, deviceTextParameters: resolved.deviceTextParameters,
        });
      const skipped: string[] = READING_BATCH_TEXT_PARTS.filter(part => isReadingTextParameterGroup(part) && result.skippedTextParameterScopes[part].length)
        .map(part => partLabels[part]);
      if (result.skippedAppearanceScopes.common.length) skipped.push("单字入场外观");
      for (const device of ["desktop", "mobile"] as const) {
        const label = READING_BATCH_RECIPE_SCOPE_LABELS[device];
        if (result.skippedDeviceTextParameterScopes[device].length) skipped.push(`${label}逐项取用`);
        if (result.skippedAppearanceScopes[device].length) skipped.push(`${label} · 单字入场外观`);
      }
      setAudition({ project: readingBatchPreview(preview.project, result.skin, preview.scope), skipped, changed: !!result.changedScopes.length });
      setVersion("after");
      setTrialError("");
      moveTo("preview");
    } catch (error) { setTrialError((error as Error).message); }
  };
  const save = (copy: boolean) => {
    if (!canSave) return;
    try { onSave({ ...draft, name: trimmed, id: copy ? `rbr_${crypto.randomUUID()}` : recipe.id }, copy); }
    catch (error) { setSaveError((error as Error).message); }
  };

  return <WorkspaceDialog title={recipe.id ? "编辑正文批量方案" : "新建正文批量方案"} location={recipe.name} className="reading-batch-recipe-editor"
    initialFocusLabel="方案名称" onClose={onClose} closeLabel="取消修改">
    <nav className="reading-batch-recipe-editor-mobile" aria-label="方案编辑视图">
      <button type="button" aria-pressed={pane === "settings"} onClick={() => moveTo("settings")}>方案设置</button>
      <button type="button" aria-pressed={pane === "preview"} onClick={() => moveTo("preview")}>静音试读</button>
    </nav>
    <div className="reading-batch-recipe-editor-body" data-pane={pane}>
      <section className="reading-batch-recipe-editor-settings" aria-label="方案设置">
        <label>方案名称<input aria-label="方案名称" value={name} maxLength={READING_BATCH_RECIPE_NAME_LIMIT}
          onChange={event => { setName(event.target.value); setSaveError(""); }} /></label>
        <nav aria-label="方案设备范围" className="reading-batch-recipe-editor-devices">
          {readingBatchRecipeLayers(draft).map(({ scope: entry, layer }) => {
            const count = Object.keys(layer.sources).length;
            const repair = resolved.issues.some(issue => issue.scope === entry);
            return <button type="button" key={entry} aria-pressed={scope === entry} onClick={() => {
              setScope(entry);
              if (entry !== "common") setDevice(entry);
            }}>{READING_BATCH_RECIPE_SCOPE_LABELS[entry]}<small>{repair ? "待调整" : count ? `${count} 类` : "未设置"}</small></button>;
          })}
        </nav>
        <nav aria-label="方案效果类别">
          {READING_BATCH_TEXT_PARTS.map(kind => {
            const repair = resolved.issues.some(issue => issue.scope === scope && issue.part === kind);
            return <button type="button" key={kind} aria-pressed={kind === part} onClick={() => setPart(kind)}>
              {partLabels[kind]}<small>{repair ? "待调整" : layer.sources[kind] ? "已纳入" : "未纳入"}</small>
            </button>;
          })}
        </nav>
        <fieldset className="reading-batch-recipe-editor-controls">
          <legend>{WEB_READING_TEXT_EFFECT_PART_LABELS[part]}</legend>
          <label>来源预设<select ref={sourceSelect} aria-label={`${partLabels[part]}的来源预设`} value={sourceId}
            onChange={event => change(event.target.value, mode, picked)}>
            <option value="">不纳入方案</option>
            {sourceId && !source && <option value={sourceId} disabled>原来源不可用</option>}
            {candidates.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
          </select></label>
          {sourceId && !source && <small>请选择包含此类别的预设。原有取用设置会保留，方便逐项调整。</small>}
          {sourceId && <label>取用方式<select aria-label={`${partLabels[part]}的取用方式`} value={mode}
            onChange={event => {
              const next = event.target.value as RecipeMode;
              const fields = group ? READING_TEXT_PARAMETER_SETTINGS[group].defaultFields.filter(field => available.includes(field)) : [];
              change(sourceId, next, next === "fields" ? picked ?? fields : undefined);
            }}>
            <option value="replace">取用整组</option>
            {group && (available.length > 0 || mode === "fields") && <option value="fields">逐项取用</option>}
            {scope === "common" && <option value="clear">明确清除</option>}
            {scope === "common" && <option value="inherit">恢复继承</option>}
          </select></label>}
          {mode === "fields" && group && source && <>
            {!!missing.length && <p role="status">当前来源不支持 {missing.map(field => READING_TEXT_PARAMETER_SETTINGS[group].fields[field]).join("、")}。
              可更换来源，或调整参数选择。</p>}
            {!!missing.length && <button type="button" onClick={() => change(sourceId, "fields", picked?.filter(field => available.includes(field)))}>
              移除不适用参数
            </button>}
            <ReadingTextParameterPicker group={group} fields={available} picked={picked?.filter(field => available.includes(field)) ?? []}
              formatValue={field => readingTextParameterValue(source.value, group, field)}
              onChange={fields => change(sourceId, "fields", fields)} />
          </>}
        </fieldset>
        <button type="button" disabled={!!settingsError || !base.project} onClick={tryDraft}>
          {audition ? "重生成静音试读" : "生成静音试读"}
        </button>
        {trialError && <p role="alert">{trialError}</p>}
      </section>
      <section className="reading-batch-recipe-editor-preview" aria-label="当前台词静音试读">
        <header><h3 ref={previewHeading} tabIndex={-1}>当前台词静音试读</h3>
          <div className="reading-batch-actions">
            <button type="button" aria-pressed={version === "before"} onClick={() => setVersion("before")}>台词原设置</button>
            <button type="button" aria-pressed={version === "after"} disabled={!audition} onClick={() => setVersion("after")}>方案草稿</button>
          </div>
        </header>
        <p className="reading-batch-recipe-editor-sample">{preview.sample}</p>
        {audition && <small role="status">{audition.skipped.length ? `本句跳过：${audition.skipped.join("、")}。`
          : audition.changed ? "已按当前方案生成试读。" : "本句已有相同设置。"}</small>}
        {base.error && <p role="alert">{base.error}</p>}
        <PlayerSkinPreview project={version === "after" ? audition?.project ?? base.project : base.project}
          reader={preview.reader} surface="reading" setSurface={() => {}} fixedSurface fitHeight hideObjectPicker hideStateExperiment
          previewDevice={device} onPreviewDevice={setDevice} readingScope={preview.scope} readingLineBase={preview.skin.libraryOnly}
          readingObject={{ target: "text", state: "normal" }} previewLabel={version === "after" ? "方案草稿" : "台词原设置"} />
      </section>
    </div>
    <footer className="reading-batch-sources-footer reading-batch-recipe-editor-footer">
      <small role={saveError ? "alert" : "status"}>{saveError || settingsError || (!trimmed ? "请填写方案名称。"
        : duplicate && duplicate.id !== recipe.id ? "这个名称已被另一份方案使用。" : "")}</small>
      <div className="reading-batch-actions">
        <button type="button" className={recipe.id ? undefined : "studio-primary"} disabled={!canSave || !!duplicate || library.length >= READING_BATCH_RECIPE_LIMIT}
          onClick={() => save(true)}>{recipe.id ? "另存为新方案" : "保存新方案"}</button>
        {recipe.id && <button className="studio-primary" type="button" disabled={!canSave || !changed || !!duplicate && duplicate.id !== recipe.id}
          onClick={() => save(false)}>更新原方案</button>}
      </div>
    </footer>
  </WorkspaceDialog>;
}
