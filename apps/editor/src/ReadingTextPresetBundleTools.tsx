import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  applyWebPlayerAppearance, WEB_READING_TEXT_EFFECT_PART_LABELS,
  type CanonicalProject, type WebPlayerSkin, type WebReadingObject,
  type WebReadingTextEffectPart,
} from "@world-studio/project-domain";
import { readAssetFile } from "./asset-file-import";
import type { AssetLibraryReader } from "./asset-library-card";
import {
  defaultSkinChoices, downloadSkinBundle, skinAssetCandidates, SKIN_BUNDLE_MAX_BYTES, type SkinAssetChoice,
} from "./player-skin-bundle";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import { ReadingTextPresetPreviewPane } from "./ReadingTextPresetPreview";
import { readingTextPresetAudition, READING_TEXT_EFFECT_PARTS, type ReadingTextPreset } from "./reading-text-preset";
import { ReadingBatchRecipeSummary } from "./ReadingBatchRecipeDialog";
import { readReadingBatchRecipes, readingBatchRecipeLayers, resolveReadingBatchRecipe, type ReadingBatchRecipe } from "./reading-batch-recipes";
import { readingEffectChanges } from "./reading-effect-selection";
import { isReadingTextParameterGroup, READING_TEXT_PARAMETER_SETTINGS, readingTextParameterValue } from "./reading-text-parameter-reuse";
import {
  exportReadingTextPresetBundle, prepareReadingTextPresetImport, readReadingTextPresetBundle,
  readingBatchBundlePresetCandidates, readingBatchRecipeImportIssue, readingBatchRecipeImportNames, readingBundleRequiredPresets,
  readingTextPresetBundleAssets, readingTextPresetImportIssue, readingTextPresetImportNames, selectedReadingTextPresetFonts,
  type ReadingTextPresetBundle, type ReadingTextPresetImportPlan,
} from "./reading-text-preset-bundle";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { StudioIcon } from "./studio-icon";
import "./styles/reading-text-preset-bundle.css";

const partSummary = (row: ReadingTextPreset) => READING_TEXT_EFFECT_PARTS
  .filter(part => Object.hasOwn(row.value, part)).map(part => WEB_READING_TEXT_EFFECT_PART_LABELS[part]).join(" · ");

function recipeLibrary(project: CanonicalProject) {
  try { return { rows: readReadingBatchRecipes(project), error: "" }; }
  catch (error) { return { rows: [], error: (error as Error).message }; }
}

function BundleRecipes({ recipes, presets, selected, onSelect, importing, disabledIds, names, onRename, blocked }: {
  recipes: readonly ReadingBatchRecipe[];
  presets: readonly ReadingTextPreset[];
  selected: readonly string[];
  onSelect: (id: string, checked: boolean) => void;
  importing?: boolean;
  disabledIds?: ReadonlySet<string>;
  names?: Readonly<Record<string, string>>;
  onRename?: (id: string, name: string) => void;
  blocked: boolean;
}) {
  return <fieldset disabled={blocked} className="reading-text-preset-bundle-list">
    <legend>正文批量方案</legend>
    <small>{importing ? "可为方案选择包内预设或本工程已有预设。" : "勾选方案后会同时选中它引用的预设。"}</small>
    {recipes.map(recipe => {
      const checked = selected.includes(recipe.id);
      const disabled = disabledIds?.has(recipe.id);
      return <div className="reading-text-preset-bundle-recipe" key={recipe.id}>
        <label className="reading-text-preset-bundle-row">
          <input type="checkbox" aria-label={`${importing ? "导入" : "携带"}方案：${recipe.name}`} checked={checked}
            disabled={disabled} onChange={event => onSelect(recipe.id, event.target.checked)} />
          <span>{recipe.name}{disabled && <small>来源缺失或参数已变化，请先在写作中更新方案。</small>}</span>
        </label>
        {checked && names && <label>入库名称<input aria-label={`方案「${recipe.name}」的入库名称`} maxLength={48}
          value={names[recipe.id] ?? ""} onChange={event => onRename?.(recipe.id, event.target.value)} /></label>}
        {checked && <details>
          <summary>查看取用范围</summary>
          <ReadingBatchRecipeSummary recipe={recipe} presets={presets} />
        </details>}
      </div>;
    })}
  </fieldset>;
}

export function ReadingTextPresetBundleTools({ project, skin, reader, blocked, onCommit, onImported, onBlockingChange }: {
  project: CanonicalProject;
  skin: WebPlayerSkin;
  reader: AssetLibraryReader | null;
  blocked: boolean;
  onCommit?: CommitSkinImport | undefined;
  onImported: (project: CanonicalProject, count: number, recipes: number) => void;
  onBlockingChange: (value: boolean) => void;
}) {
  const library = skin.readingEffectPresets ?? [];
  const textPresets = library.filter(row => row.kind === "text");
  const [mode, setMode] = useState<"export" | ReadingTextPresetBundle>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => { onBlockingChange(!!mode || busy); }, [mode, busy, onBlockingChange]);
  useEffect(() => () => { controller.current?.abort(); onBlockingChange(false); }, [onBlockingChange]);
  const close = () => {
    setMode(undefined);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const load = async (selected: File) => {
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setMessage("正在读取正文效果预设包…");
    try {
      const bytes = await readAssetFile(selected, { maxBytes: SKIN_BUNDLE_MAX_BYTES, signal: task.signal });
      const bundle = await readReadingTextPresetBundle(bytes, task.signal);
      task.signal.throwIfAborted();
      setMode(bundle);
      setMessage("");
    } catch (error) {
      if (!task.signal.aborted) setMessage((error as Error).message);
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  };
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => { setMessage(""); setMode("export"); }}>
      <StudioIcon name="import" />正文效果预设包
    </button>
    {mode === "export" && <ExportTextPresets project={project} presets={textPresets} reader={reader} readingFile={busy} onClose={close}
      importControl={<section className="reading-text-preset-bundle-review" aria-label="从另一部作品导入">
        <div className="reading-bundle-actions">
          <button type="button" disabled={blocked || !onCommit || busy} onClick={() => file.current?.click()}>导入正文预设包</button>
        </div>
        <input hidden ref={file} type="file" aria-label="选择正文预设包文件" accept=".worldtextpreset.zip,.zip,application/zip"
          onChange={event => {
            const selected = event.target.files?.[0];
            event.target.value = "";
            if (selected && !blocked && !busy && onCommit) void load(selected);
          }} />
        {blocked && <small>先应用或放弃当前外观草稿，再导入预设。</small>}
        {message && <p role="status">{message}</p>}
      </section>} />}
    {mode && mode !== "export" && onCommit && <ImportTextPresets project={project} bundle={mode} library={library} reader={reader}
      blocked={blocked} onCommit={onCommit} onClose={close} onImported={(next, count, recipes) => {
        onImported(next, count, recipes);
        close();
      }} />}
  </>;
}

function ExportTextPresets({ project, presets, reader, readingFile, importControl, onClose }: {
  project: CanonicalProject;
  presets: readonly ReadingTextPreset[];
  reader: AssetLibraryReader | null;
  readingFile: boolean;
  importControl: ReactNode;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedRecipes, setSelectedRecipes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  const library = useMemo(() => recipeLibrary(project), [project]);
  const unavailable = new Set(library.rows.filter(recipe => resolveReadingBatchRecipe(presets, recipe).issues.length).map(row => row.id));
  const recipes = library.rows.filter(row => selectedRecipes.includes(row.id) && !unavailable.has(row.id));
  const required = readingBundleRequiredPresets(recipes);
  const rows = presets.filter(row => selected.includes(row.id) || required.has(row.id));
  let fonts: readonly string[] = [], fontError = "";
  if (rows.length) {
    try { fonts = readingTextPresetBundleAssets(project, rows).map(asset => asset.displayName); }
    catch (reason) { fontError = (reason as Error).message; }
  }
  const save = async () => {
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setError("");
    try {
      const bytes = await exportReadingTextPresetBundle(project, rows, reader, { recipes, signal: task.signal });
      task.signal.throwIfAborted();
      downloadSkinBundle(bytes, rows.length === 1 ? rows[0]!.name : "正文效果预设", "worldtextpreset.zip");
      onClose();
    } catch (reason) {
      if (!task.signal.aborted) setError((reason as Error).message);
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  };
  return <WorkspaceDialog title="正文效果预设包" location="跨作品复用" className="reading-text-preset-bundle-dialog" blocked={busy || readingFile} onClose={onClose}>
    <div className="reading-text-preset-bundle-content">
      {importControl}
      {library.error && <p role="status">{library.error}</p>}
      {library.rows.length > 0 && <BundleRecipes recipes={library.rows} presets={presets} selected={selectedRecipes}
        disabledIds={unavailable} blocked={busy || readingFile} onSelect={(id, checked) => {
          setSelectedRecipes(current => checked ? [...current, id] : current.filter(value => value !== id));
          setError("");
        }} />}
      {presets.length ? <fieldset disabled={busy || readingFile} className="reading-text-preset-bundle-list">
          <legend>选择要装入同一个包的预设</legend>
          <div className="reading-bundle-actions">
            <button type="button" onClick={() => setSelected(presets.map(row => row.id))}>全选</button>
            <button type="button" onClick={() => setSelected([])}>取消全选</button>
          </div>
          {presets.map(row => <label key={row.id} className="reading-text-preset-bundle-row">
            <input type="checkbox" aria-label={row.name} checked={selected.includes(row.id) || required.has(row.id)} disabled={required.has(row.id)}
              onChange={event => {
                const checked = event.target.checked;
                setSelected(current => checked ? [...current, row.id] : current.filter(id => id !== row.id));
                setError("");
              }} />
            <span>{row.name}<small>{partSummary(row)}{required.has(row.id) && " · 随所选方案携带"}</small></span>
          </label>)}
        </fieldset> : <small>在「正文 → 文字效果 → 效果库」保存预设后即可导出。</small>}
    </div>
    {presets.length > 0 && <footer className="reading-text-preset-footer">
      {rows.length > 0 && <small>随包字体：{fonts.length ? fonts.join("、") : "无"}</small>}
      {(error || fontError) && <p role="alert">{error || fontError}</p>}
      <button className="studio-primary" type="button" disabled={!rows.length || !!fontError || busy || readingFile} onClick={() => void save()}>
        {busy ? "正在导出…" : `下载预设包（${rows.length}${recipes.length ? ` 个预设、${recipes.length} 份方案` : ""}）`}
      </button>
    </footer>}
  </WorkspaceDialog>;
}

function ImportTextPresets({ project, bundle, library, reader, blocked, onCommit, onClose, onImported }: {
  project: CanonicalProject;
  bundle: ReadingTextPresetBundle;
  library: NonNullable<WebPlayerSkin["readingEffectPresets"]>;
  reader: AssetLibraryReader | null;
  blocked: boolean;
  onCommit: CommitSkinImport;
  onClose: () => void;
  onImported: (project: CanonicalProject, count: number, recipes: number) => void;
}) {
  const recipeTarget = useMemo(() => recipeLibrary(project), [project]);
  const [selected, setSelected] = useState(() => bundle.presets.map(row => row.id));
  const [selectedRecipes, setSelectedRecipes] = useState(() => recipeTarget.error ? [] : bundle.recipes.map(row => row.id));
  const [names, setNames] = useState(() => readingTextPresetImportNames(bundle.presets, library));
  const [recipeNames, setRecipeNames] = useState(() => readingBatchRecipeImportNames(bundle.recipes, recipeTarget.rows));
  const [reuse, setReuse] = useState<Record<string, string>>({});
  const [choices, setChoices] = useState(() => defaultSkinChoices(bundle, project));
  const [prepared, setPrepared] = useState<ReadingTextPresetImportPlan>();
  const [previewId, setPreviewId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | undefined>(undefined);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const review = useRef<HTMLButtonElement>(null);
  const presetSelect = useRef<HTMLSelectElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const selectionScroll = useRef(0);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!content.current) return;
    content.current.scrollTop = prepared ? 0 : selectionScroll.current;
    if (prepared) presetSelect.current?.focus({ preventScroll: true });
  }, [prepared]);

  const recipes = useMemo(() => bundle.recipes.filter(row => selectedRecipes.includes(row.id)), [bundle, selectedRecipes]);
  const required = useMemo(() => readingBundleRequiredPresets(recipes), [recipes]);
  const candidates = useMemo(() => new Map(bundle.presets.filter(row => required.has(row.id)).map(row =>
    [row.id, readingBatchBundlePresetCandidates(library, row.id, recipes)])), [bundle, library, recipes, required]);
  const activeReuse = Object.fromEntries(Object.entries(reuse).filter(([id]) => required.has(id)));
  const invalidReuse = bundle.presets.find(row => activeReuse[row.id] && !candidates.get(row.id)?.some(preset => preset.id === activeReuse[row.id]));
  const shouldImport = (id: string) => !activeReuse[id] && (selected.includes(id) || required.has(id));
  const rows = bundle.presets.filter(row => shouldImport(row.id));
  const fonts = selectedReadingTextPresetFonts(bundle, rows);
  const chosenNames = Object.fromEntries(rows.map(row => [row.id, names[row.id]!]));
  const chosenRecipeNames = Object.fromEntries(recipes.map(row => [row.id, recipeNames[row.id]!]));
  const issue = (invalidReuse ? `请重新选择「${invalidReuse.name}」的方案来源。` : "")
    || readingTextPresetImportIssue(library, Object.values(chosenNames), recipes.length)
    || (recipes.length ? recipeTarget.error || readingBatchRecipeImportIssue(recipeTarget.rows, Object.values(chosenRecipeNames)) : "")
    || (fonts.some(asset => !choices[asset.assetId]) ? "请选择每个引用字体的来源。" : "");
  const previewPresets = prepared ? [...prepared.presets, ...prepared.reusedPresets] : [];
  const previewPreset = previewPresets.find(row => row.id === previewId);
  const start = async (plan?: ReadingTextPresetImportPlan) => {
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setError("");
    try {
      if (plan) {
        const next = await onCommit(plan, task.signal);
        onImported(next, plan.presets.length, plan.recipes.length);
      } else {
        selectionScroll.current = content.current?.scrollTop ?? 0;
        const candidate = await prepareReadingTextPresetImport(bundle, project, chosenNames, choices, reader, {
          signal: task.signal, recipeNames: chosenRecipeNames, reuse: activeReuse,
        });
        task.signal.throwIfAborted();
        setPreviewId((candidate.presets[0] ?? candidate.reusedPresets[0])?.id ?? "");
        setPrepared(candidate);
      }
    } catch (reason) {
      if (!task.signal.aborted) setError((reason as Error).message);
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  };
  const back = () => {
    setError("");
    setPrepared(undefined);
    requestAnimationFrame(() => review.current?.focus({ preventScroll: true }));
  };
  return <WorkspaceDialog title="导入正文预设包"
    className={`reading-text-preset-bundle-dialog${prepared ? " reading-text-preset-bundle-dialog--review" : ""}`} blocked={busy} onClose={onClose}>
    {prepared && previewPreset ? <>
      <div ref={content} className="reading-text-preset-bundle-content reading-text-preset-bundle-review-content">
        <div className="reading-text-preset-bundle-review-settings">
          <section className="reading-text-preset-bundle-review">
            <label>试读预设<select ref={presetSelect} value={previewId} onChange={event => setPreviewId(event.target.value)}>
              {previewPresets.map(row => <option key={row.id} value={row.id}>
                {row.name}{prepared.reusedPresets.includes(row) ? " · 已有预设" : ""}
              </option>)}
            </select></label>
            <small>{partSummary(previewPreset)}</small>
          </section>
          {prepared.recipes.length > 0 && <section className="reading-text-preset-bundle-review" aria-label="将入库的正文批量方案">
            <strong>将入库的正文批量方案</strong>
            {prepared.recipes.map(recipe => <details key={recipe.id}>
              <summary>{recipe.name}</summary>
              <ReadingBatchRecipeSummary recipe={recipe} presets={previewPresets} />
            </details>)}
          </section>}
          {!!prepared.reusedPresets.length && <section className="reading-text-preset-bundle-review" aria-label="已有预设参数对照">
            <strong>已有预设参数对照</strong>
            {bundle.presets.flatMap(row => {
              const existing = prepared.reusedPresets.find(preset => preset.id === activeReuse[row.id]);
              return existing ? [<ReusedPresetComparison key={row.id} source={row} existing={existing} recipes={recipes} />] : [];
            })}
          </section>}
          <button type="button" className="reading-text-preset-bundle-preview-jump" onClick={() => {
            previewHeading.current?.scrollIntoView({ block: "start" });
            previewHeading.current?.focus({ preventScroll: true });
          }}>查看静音试读</button>
        </div>
        <ImportedPresetPreview plan={prepared} preset={previewPreset} headingRef={previewHeading} onBack={() => presetSelect.current?.focus()} />
      </div>
      <footer className="reading-text-preset-footer">
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={busy} onClick={back}>返回选择</button>
        <button className="studio-primary" type="button" disabled={blocked || busy} onClick={() => void start(prepared)}>
          {busy ? "正在写入效果库…" : !prepared.presets.length ? `入库方案（${prepared.recipes.length}）`
            : `放入效果库（${prepared.presets.length}${prepared.recipes.length ? ` 个预设、${prepared.recipes.length} 份方案` : ""}）`}
        </button>
      </footer>
    </> : <>
      <div ref={content} className="reading-text-preset-bundle-content">
        {!!bundle.recipes.length && (recipeTarget.error ? <p role="status">{recipeTarget.error}</p> :
          <BundleRecipes recipes={bundle.recipes} presets={bundle.presets} selected={selectedRecipes} names={recipeNames}
            importing blocked={busy} onRename={(id, name) => { setRecipeNames(current => ({ ...current, [id]: name })); setError(""); }}
            onSelect={(id, checked) => {
              setSelectedRecipes(current => checked ? [...current, id] : current.filter(value => value !== id));
              setError("");
            }} />)}
        <fieldset disabled={busy} className="reading-text-preset-bundle-list">
          <legend>预设来源和入库名称</legend>
          {bundle.presets.map(row => {
            const options = candidates.get(row.id) ?? [];
            return <div key={row.id} className="reading-text-preset-bundle-choice">
              <label className="reading-text-preset-bundle-row">
                <input type="checkbox" aria-label={row.name} checked={shouldImport(row.id)}
                  disabled={required.has(row.id)} onChange={event => {
                  const checked = event.target.checked;
                  setSelected(current => checked ? [...current, row.id] : current.filter(id => id !== row.id));
                  setError("");
                }} />
                <span>{row.name}<small>{partSummary(row)}{activeReuse[row.id] ? " · 使用已有预设" : required.has(row.id) && " · 随所选方案导入"}</small></span>
              </label>
              <div className="reading-text-preset-bundle-options">
                {(options.length > 0 || activeReuse[row.id]) && <label>方案来源<select aria-label={`「${row.name}」的方案来源`}
                  value={activeReuse[row.id] ?? ""} onChange={event => {
                    const id = event.target.value;
                    setReuse(current => {
                      const next = { ...current };
                      if (id) next[row.id] = id;
                      else delete next[row.id];
                      return next;
                    });
                    if (id) setSelected(current => current.filter(value => value !== row.id));
                    setError("");
                  }}>
                  <option value="">导入为新预设</option>
                  {activeReuse[row.id] && !options.some(preset => preset.id === activeReuse[row.id]) &&
                    <option value={activeReuse[row.id]} disabled>已选预设需重新对应</option>}
                  {options.map(preset => <option key={preset.id} value={preset.id}>使用已有 · {preset.name}</option>)}
                </select></label>}
                {shouldImport(row.id) && <label>入库名称<input aria-label={`${row.name}的入库名称`} value={names[row.id] ?? ""}
                  maxLength={48} onChange={event => { setNames({ ...names, [row.id]: event.target.value }); setError(""); }} /></label>}
              </div>
            </div>;
          })}
        </fieldset>
        {fonts.length > 0 && <fieldset disabled={busy} className="reading-text-preset-bundle-list">
          <legend>字体对应</legend>
          {fonts.map(asset => {
            const choice = choices[asset.assetId];
            const value = choice?.mode === "existing" ? `existing:${choice.assetId}` : choice?.mode ?? "";
            return <label key={asset.assetId}>{asset.displayName}<select value={value} onChange={event => {
              const value = event.target.value;
              const next: SkinAssetChoice = value.startsWith("existing:")
                ? { mode: "existing", assetId: value.slice("existing:".length) }
                : value === "package" ? { mode: "package" } : { mode: "fallback" };
              setChoices({ ...choices, [asset.assetId]: next });
              setError("");
            }}>
              <option value="" disabled>选择字体来源</option>
              {bundle.blobs.has(asset.source.digest) && <option value="package">使用包内字体</option>}
              {skinAssetCandidates(project, asset).map(row => {
                const id = String(row.assetId ?? row.id);
                return <option value={`existing:${id}`} key={id}>使用已有字体 · {String(row.displayName ?? id)}</option>;
              })}
              <option value="fallback">使用系统字体</option>
            </select></label>;
          })}
        </fieldset>}
      </div>
      <footer className="reading-text-preset-footer">
        {(error || issue) && <p role={error ? "alert" : "status"}>{error || issue}</p>}
        <button ref={review} className="studio-primary" type="button" disabled={blocked || busy || !!issue} onClick={() => void start()}>
          {busy ? "正在准备试读…" : "生成入库预览"}
        </button>
      </footer>
    </>}
  </WorkspaceDialog>;
}

function ReusedPresetComparison({ source, existing, recipes }: {
  source: ReadingTextPreset;
  existing: ReadingTextPreset;
  recipes: readonly ReadingBatchRecipe[];
}) {
  const rows = READING_TEXT_EFFECT_PARTS.flatMap((part: WebReadingTextEffectPart) => {
    const uses = recipes.flatMap(readingBatchRecipeLayers).map(({ layer }) => layer).filter(layer => layer.sources[part] === source.id);
    if (uses.some(layer => layer.operations[part] === "replace")) {
      return readingEffectChanges({ [part]: source.value[part] }, { [part]: existing.value[part] });
    }
    if (!isReadingTextParameterGroup(part)) return [];
    const fields = new Set(uses.flatMap(layer => layer.textParameters[part] ?? []));
    return [...fields].flatMap(field => {
      const before = readingTextParameterValue(source.value, part, field);
      const after = readingTextParameterValue(existing.value, part, field);
      return before === after ? [] : [{ label: READING_TEXT_PARAMETER_SETTINGS[part].fields[field], before, after }];
    });
  });
  return <details>
    <summary>{source.name} → {existing.name} · {rows.length ? `${rows.length} 项参数有差异` : "取用参数一致"}</summary>
    {rows.length ? <table className="reading-text-preset-reuse-comparison">
      <thead><tr><th scope="col">参数</th><th scope="col">包内预设</th><th scope="col">已有预设</th></tr></thead>
      <tbody>{rows.map(({ label, before, after }, index) => <tr key={`${label}:${index}`}>
        <th scope="row">{label}</th><td>{before}</td><td>{after}</td>
      </tr>)}</tbody>
    </table> : <small>方案将引用「{existing.name}」。</small>}
  </details>;
}

function ImportedPresetPreview({ plan, preset, headingRef, onBack }: {
  plan: ReadingTextPresetImportPlan;
  preset: ReadingTextPreset;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onBack: () => void;
}) {
  const skin = plan.appearance.skin!;
  const audition = readingTextPresetAudition(skin.readingObjects?.text ?? {}, {}, preset.value);
  const projectFor = (object: WebReadingObject) => {
    const { libraryOnly: _libraryOnly, ...activeSkin } = skin;
    return applyWebPlayerAppearance(plan.previewProject, {
      ...plan.appearance, skin: { ...activeSkin, readingObjects: { ...skin.readingObjects, text: object } },
    });
  };
  return <ReadingTextPresetPreviewPane preview={{ projectFor, reader: plan.reader, device: "desktop" }}
    before={audition.before} after={audition.after} auditionParts={audition.parts} labels={["当前正文", "试用预设"]}
    sample="海雾漫过石阶，远处的灯亮了一下。你听见了风，也听见有人叫你的名字。"
    headingRef={headingRef} onBack={onBack} backLabel="切换预设" />;
}
