import { useEffect, useMemo, useRef, useState } from "react";
import { readWebCredits, webLayoutIsAdditional, WEB_LAYOUT_VISUAL_STATES,
  type CanonicalProject, type WebLayoutViewportSize, type WebLayoutVisualState, type WebPlayerAppearance } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import type { AppearanceFlowCatalogState } from "@world-studio/player-shell";
import { AssetBlobError } from "@world-studio/project-persistence";
import { batchImportError } from "./asset-batch-import";
import { readAssetFile } from "./asset-file-import";
import { PlayerSkinPreview, type SkinPreviewSurface } from "./player-skin-preview";
import { defaultSkinChoices, downloadSkinBundle, exportSkinBundle, prepareSkinImport, readSkinBundle, skinAssetCandidates, skinBundleAssets, SKIN_BUNDLE_MAX_BYTES, type SkinAssetChoice, type SkinBundle, type SkinBundleAsset, type SkinImportPlan } from "./player-skin-bundle";
import "./styles/player-skin-bundle.css";
import { defaultSkinPortraitChoices } from "./player-skin-bundle";
import { SkinPageTransferSettings } from "./SkinPageTransferSettings";
import { SkinRecipeShelf, SkinTakeRecipeControls } from "./SkinTakeRecipeControls";
import { buildSkinPageCandidate, buildSkinStyleCandidate, currentSkinAppearance, defaultSkinPageSelection, prepareSkinPageImport, skinReviewPages, skinTransferPages, type SkinPageSelection } from "./skin-page-transfer";
import { buildSkinLayerCandidate, captureSkinLayerRevision, defaultSkinLayerSelection, skinLayerName,
  skinTransferLayers, type SkinLayerSelection, type SkinLayerTakeOptions } from "./skin-layer-transfer";
import { SkinLayerTransferSettings } from "./SkinLayerTransferSettings";
import { SkinReadingTransferSettings } from "./SkinReadingTransferSettings";
import { SkinNativeTransferSettings } from "./SkinNativeTransferSettings";
import { buildSkinReadingCandidate, captureSkinReadingRevision, skinReadingRows } from "./skin-reading-transfer";
import { buildSkinNativeCandidate, captureSkinNativeRevision, defaultSkinNativeSelection } from "./skin-native-object-transfer";
import { isSkinLayerRevision, isSkinNativeRevision, restoreSkinScopedRevision, type SkinScopedTarget, type SkinScopedRevision } from "./skin-scoped-transfer";
import { captureScopedSkinRecipe, KEEP_SCOPED_RECIPE_TARGET, readScopedSkinRecipes, restoreScopedSkinRecipe,
  scopedRecipeMatches, scopedRecipeSelection, writeScopedSkinRecipes, type ScopedSkinRecipe } from "./skin-scoped-recipes";
import { skinTakeBundleKey } from "./skin-take-recipes";
import { choiceEffectBranches } from "./choice-option-effects";
export type CommitSkinImport = (plan: SkinImportPlan, signal: AbortSignal) => Promise<CanonicalProject>;
const catalogPreview = { mediaIds: [] };

export async function readSkinBundleFile(file: File, signal: AbortSignal) {
  if (file.size > SKIN_BUNDLE_MAX_BYTES) throw Error("皮肤包最大 64 MB 素材加 512 KB 说明，请缩小素材后重新导出。");
  const bytes = await readAssetFile(file, { maxBytes: SKIN_BUNDLE_MAX_BYTES, signal });
  return readSkinBundle(bytes, signal);
}
export function PlayerSkinBundleTools({ project, appearance, name, reader, importBlocked, exportBlocked = false, initialViewport, initialPageId, onCommit, onBlockingChange, compact = false }: {
  readonly project: CanonicalProject; readonly appearance: WebPlayerAppearance; readonly name: string; readonly reader: AssetLibraryReader | null;
  readonly importBlocked: boolean; readonly onCommit?: CommitSkinImport | undefined; readonly onBlockingChange: (blocked: boolean) => void;
  readonly exportBlocked?: boolean;
  readonly initialViewport?: WebLayoutViewportSize | undefined;
  readonly initialPageId?: string | undefined;
  readonly compact?: boolean;
}) {
  const [mode, setMode] = useState<"export" | SkinBundle | null>(null), [message, setMessage] = useState(""), [loading, setLoading] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const importEntry = useRef<HTMLButtonElement>(null);
  const exportEntry = useRef<HTMLButtonElement>(null);
  const closeImport = () => {
    setMode(null);
    requestAnimationFrame(() => (importEntry.current ?? input.current)?.focus({ preventScroll: true }));
  };
  useEffect(() => { onBlockingChange(!!mode || loading); }, [mode, loading, onBlockingChange]);
  useEffect(() => () => { controller.current?.abort(); onBlockingChange(false); }, [onBlockingChange]);
  const importLabel = initialPageId ? "从风格包取用本页" : "导入皮肤与素材";
  const importDisabled = loading || importBlocked || !onCommit;
  const fileInput = <input ref={input} aria-label={importLabel} hidden={compact} type="file" accept=".zip,application/zip" disabled={importDisabled} onChange={event => {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
    const c = new AbortController(); controller.current = c; setLoading(true); setMessage("正在读取皮肤包，工程尚未改变…");
    void readSkinBundleFile(file, c.signal).then(bundle => { setMode(bundle); setMessage(""); }).catch(error => setMessage((error as Error).message)).finally(() => { if (controller.current === c) controller.current = null; setLoading(false); });
  }} />;
  const exportButton = <button ref={exportEntry} type="button" aria-haspopup="dialog" disabled={loading || exportBlocked} onClick={() => setMode("export")}>导出皮肤与素材</button>;
  return <section className={initialPageId ? "skin-bundle-tools skin-bundle-page-entry" : "skin-bundle-tools"} aria-label={initialPageId?"本页外观跨作品取用":"携带素材的皮肤复用"}>
    {compact ? <div className="skin-bundle-commands">
      {exportButton}<button ref={importEntry} type="button" disabled={importDisabled} onClick={() => input.current?.click()}>{importLabel}</button>{fileInput}
    </div> : <>
      {!initialPageId && <><h4>跨作品复用界面风格</h4><p>把布局、样式、字体、动效和引用的素材打包。导入时可选全局风格、整套界面或指定页面。</p>{exportButton}</>}
      <label>{importLabel}{fileInput}</label>
    </>}
    {loading && <button type="button" onClick={() => controller.current?.abort()}>停止读取皮肤包</button>}
    {importBlocked && <small>请先应用或放弃当前外观草稿，再导入另一套皮肤。</small>}
    {!initialPageId && !compact && <small>工程标题、简介、剧情与现有素材保留。同标识不同文件不会覆盖；导入的来源记录仍需复核发行条件。</small>}
    {message && <p role="status">{message}</p>}
    {mode === "export" && <ExportSkinDialog project={project} appearance={appearance} name={name} reader={reader} onClose={() => {
      setMode(null);
      if (compact) requestAnimationFrame(() => exportEntry.current?.focus({ preventScroll: true }));
    }} />}
    {mode && mode !== "export" && onCommit && <ImportSkinDialog key={mode.name} bundle={mode} project={project} reader={reader} initialViewport={initialViewport}
      initialPageId={initialPageId} onCommit={onCommit} onClose={closeImport} onDone={pageCount => {
        closeImport(); setMessage(pageCount ? `已应用 ${pageCount} 个页面及所需素材，请保存到本机。` : "皮肤与素材已一起导入工程，请保存到本机。原剧情和作品信息保持不变。");
      }} />}
  </section>;
}
function ExportSkinDialog({ project, appearance, name, reader, onClose }: { readonly project: CanonicalProject; readonly appearance: WebPlayerAppearance; readonly name: string; readonly reader: AssetLibraryReader | null; readonly onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), controller = useRef<AbortController | null>(null);
  const [credits, setCredits] = useState(() => readWebCredits(project).acknowledgements), [privateSources, setPrivateSources] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  let assets: ReturnType<typeof skinBundleAssets> = [], error = ""; try { assets = skinBundleAssets(project, appearance); } catch (e) { error = (e as Error).message; }
  useEffect(() => { dialog.current?.showModal(); return () => controller.current?.abort(); }, []);
  return <dialog ref={dialog} className="entity-edit-dialog skin-bundle-dialog skin-bundle-export" aria-label="导出带素材皮肤" onCancel={event => { if (busy) { event.preventDefault(); controller.current?.abort(); } else onClose(); }}><form onSubmit={event => {
    event.preventDefault(); if (busy || error) return; const c = new AbortController(); controller.current = c; setBusy(true); setMessage("正在校验文件并打包…");
    void exportSkinBundle(project, appearance, name, reader, credits, privateSources, c.signal).then(bytes => {
      downloadSkinBundle(bytes, name); setMessage("皮肤包已导出，包含配置与以下素材文件；这不是素材发行许可。");
    }).catch(e => setMessage(c.signal.aborted ? "已停止，工程未改变。" : (e as Error).message)).finally(() => setBusy(false));
  }}><h2>导出皮肤与素材</h2><p>只携带皮肤实际引用的图片与字体，不打包剧情、音乐或整个素材库。</p>
    {appearance.skin && <details><summary>包内页面与画幅</summary>
      <p>{skinTransferPages(appearance.skin).map(page=>page.name).join("、")}</p>
      <p>各页配置中的桌面／手机布局、状态和画幅规则会一并保存。</p>
    </details>}
    <ul>{assets.map(asset => <li key={asset.assetId}>{asset.displayName} · {asset.kind === "font" ? "字体" : "图片"} · {(asset.source.byteLength / 1024).toFixed(0)} KB</li>)}</ul>
    {appearance.skin?.fonts.body === "inherit" && <p>正文保持自动字体选择，将跟随目标工程；如需固定字体，请先到字体页选择具体字体。</p>}
    <label>随包公开署名与许可<textarea aria-label="随包公开署名与许可" rows={6} maxLength={12000} value={credits} disabled={busy} onChange={e => setCredits(e.target.value)} /></label><small>默认显示本工程公开鸣谢，可删去无关部分；请保留所用素材要求的署名与许可。</small>
    <label className="skin-bundle-checkbox"><input aria-label="附带内部来源台账" type="checkbox" checked={privateSources} disabled={busy} onChange={e => setPrivateSources(e.target.checked)} />附带内部来源台账（可能含依据、审核人等信息，仅向可信协作者分享）</label>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <footer><button type="button" onClick={() => busy ? controller.current?.abort() : onClose()}>{busy ? "停止打包" : "关闭"}</button><button type="submit" disabled={busy || !!error}>生成皮肤包</button></footer>
  </form></dialog>;
}
export function ImportSkinDialog({ bundle, project, reader, initialViewport, initialPageId, scopedTarget, previousLayerTake, combination, onLayerApplied, onCommit, onClose, onDone }: {
  readonly bundle: SkinBundle; readonly project: CanonicalProject; readonly reader: AssetLibraryReader | null;
  readonly initialViewport?: WebLayoutViewportSize | undefined;
  readonly initialPageId?: string | undefined;
  readonly scopedTarget?: SkinScopedTarget | undefined;
  readonly previousLayerTake?: { readonly options: SkinLayerTakeOptions; readonly revision: SkinScopedRevision } | undefined;
  readonly combination?: {
    readonly recipe?: ScopedSkinRecipe | undefined;
    readonly options?: SkinLayerTakeOptions | undefined;
    readonly sharedChoices: Readonly<Record<string, SkinAssetChoice>>;
    readonly onStage: (options: SkinLayerTakeOptions, assets: readonly SkinBundleAsset[]) => void;
  } | undefined;
  readonly onLayerApplied?: ((options: SkinLayerTakeOptions, revision: SkinScopedRevision) => void) | undefined;
  readonly onCommit: CommitSkinImport; readonly onClose: () => void; readonly onDone: (pageCount?: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), controller = useRef<AbortController | null>(null);
  const initialTake = combination?.options ?? previousLayerTake?.options;
  const [choices, setChoices] = useState(() => initialTake?.choices ?? { ...defaultSkinChoices(bundle, project), ...combination?.sharedChoices }), [plan, setPlan] = useState<SkinImportPlan | null>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState("先确认每份素材如何对应，再检查并预览；此时不会写入工程。"), [surface, setSurface] = useState<SkinPreviewSurface>("title");
  const [portraitChoices, setPortraitChoices] = useState(defaultSkinPortraitChoices(bundle, project));
  const target = useMemo(() => currentSkinAppearance(project), [project]);
  const layerTarget = scopedTarget && "pageId" in scopedTarget ? scopedTarget : undefined;
  const nativeTarget = scopedTarget && "type" in scopedTarget && scopedTarget.type === "native" ? scopedTarget : undefined;
  const readingTarget = scopedTarget && "type" in scopedTarget && scopedTarget.type !== "native" ? scopedTarget : undefined;
  const readingRows = readingTarget ? skinReadingRows(readingTarget) : [];
  const scopeLabel = nativeTarget ? "页面对象" : readingTarget ? "阅读对象" : "图层";
  const pageTargets = skinTransferPages(target.skin);
  const entryPage = pageTargets.find(row=>row.id===(layerTarget?.pageId ?? initialPageId));
  const previousBaseline = useMemo(() => {
    if (!previousLayerTake) return null;
    try { return restoreSkinScopedRevision(target, previousLayerTake.revision); }
    catch { return null; }
  }, [previousLayerTake, target]);
  const originalPage = previousBaseline && entryPage ? skinTransferPages(previousBaseline.skin).find(page => page.id === entryPage.id) : undefined;
  const hasAuthoredPages = pageTargets.some(page => page.custom || page.layout.enabled);
  const [mode, setMode] = useState<"whole" | "pages" | "style">(initialPageId ? "pages" : hasAuthoredPages ? "style" : "whole");
  const partial = mode === "pages" || !!scopedTarget, styleOnly = !scopedTarget && mode === "style";
  const scopedAssets = partial || styleOnly;
  const [reviewPane, setReviewPane] = useState<"mapping" | "preview">("mapping");
  const reviewPaneEntry = useRef<HTMLButtonElement>(null);
  const wholeReplacesLayout = !scopedAssets && hasAuthoredPages;
  const layerSourcePages = layerTarget && entryPage ? skinTransferPages(bundle.appearance.skin).filter(page => page.layout.enabled &&
    (entryPage.custom ? !!page.custom : page.id === entryPage.id && !page.custom)) : [];
  const [sourceLayerPage, setSourceLayerPage] = useState(() => initialTake?.sourceId ?? (layerSourcePages.length === 1 ? layerSourcePages[0]!.id :
    layerSourcePages.find(page => page.name === entryPage?.name && layerSourcePages.filter(item => item.name === page.name).length === 1)?.id ?? ""));
  const layerDefaults = (sourceId: string) => {
    const sources = skinTransferLayers(layerSourcePages.find(page => page.id === sourceId));
    return Object.fromEntries(skinTransferLayers(entryPage).filter(layer => layerTarget?.layers.some(row => row.kind === layer.kind && row.id === layer.row.id))
      .map(layer => [layer.row.id, defaultSkinLayerSelection(layer, sources)]));
  };
  const [layers, setLayers] = useState<Readonly<Record<string, SkinLayerSelection>>>(() => initialTake?.selections ?? (nativeTarget
    ? Object.fromEntries(nativeTarget.objects.map(object => [object.id, defaultSkinNativeSelection(bundle.appearance.skin, nativeTarget.surface, object)]))
    : layerDefaults(sourceLayerPage)));
  const [activeLayer, setActiveLayer] = useState(initialTake?.activeLayer || layerTarget?.layers[0]?.id || nativeTarget?.objects[0]?.id || readingRows[0]?.id || "");
  const [frameDocument, setFrameDocument] = useState<Document | null>(null);
  const [selections, setSelections] = useState<readonly SkinPageSelection[]>(() => {
    if (!entryPage) return [];
    const sources = skinTransferPages(bundle.appearance.skin);
    const compatible = sources.filter(row=>entryPage.custom ? row.custom : row.id===entryPage.id);
    const named = compatible.filter(row=>row.name===entryPage.name);
    const origin = compatible.length===1 ? compatible[0] : named.length===1 ? named[0] : undefined;
    return origin ? [defaultSkinPageSelection(origin,entryPage.id)] : [];
  });
  const [includeCredits, setIncludeCredits] = useState(initialTake?.includeCredits ?? true);
  const [recipeScope,setRecipeScope] = useState<{ revision: number; first?: string | undefined }>({ revision: 0 });
  const [packedRecipeId, setPackedRecipeId] = useState("");
  const packedRecipes = scopedTarget && !combination ? (bundle.combinations ?? []).flatMap(combo => combo.groups
    .filter(recipe => scopedRecipeMatches(recipe, scopedTarget, layerSourcePages))
    .map(recipe => ({ id: JSON.stringify([combo.id, recipe.id]), label: `${combo.name} · ${recipe.name}`, recipe }))) : [];
  const packedRecipe = packedRecipes.length === 1 ? packedRecipes[0] : packedRecipes.find(row => row.id === packedRecipeId);
  const [recipeMappings, setRecipeMappings] = useState<{
    rows: ReturnType<typeof restoreScopedSkinRecipe>["matches"];
    assignments: Readonly<Record<string, string>>;
  }>();
  const waitingForMappings = recipeMappings?.rows.some(row => !recipeMappings.assignments[row.hint.id]) ?? false;
  const bundleKey = useMemo(() => scopedTarget ? skinTakeBundleKey(bundle) : "", [bundle, scopedTarget]);
  const [compare, setCompare] = useState("after"), [previewPageId, setPreviewPageId] = useState(initialPageId ?? "");
  const [choiceState, setChoiceState] = useState<WebLayoutVisualState>("normal");
  const [catalogState, setCatalogState] = useState<"current" | AppearanceFlowCatalogState>("current");
  const catalogVariants = nativeTarget?.sample?.catalogVariants;
  const nativePreviewSample = useMemo(() => {
    if (!nativeTarget?.sample) return undefined;
    const { catalogVariants, ...current } = nativeTarget.sample;
    return catalogState !== "current" && catalogVariants ? catalogVariants[catalogState] : current;
  }, [nativeTarget?.sample, catalogState]);
  const scope = useMemo(() => {
    if (!scopedAssets || waitingForMappings) return null;
    try {
      const revision = previousLayerTake?.revision;
      if (nativeTarget) {
        const { count, ...candidate } = buildSkinNativeCandidate(bundle, project, nativeTarget, layers, revision && isSkinNativeRevision(revision) ? revision : undefined);
        return { candidate, count, error: "" };
      }
      if (readingTarget) {
        const { count, ...candidate } = buildSkinReadingCandidate(bundle, project, readingTarget, layers, revision && !isSkinLayerRevision(revision) && !isSkinNativeRevision(revision) ? revision : undefined);
        return { candidate, count, error: "" };
      }
      if (layerTarget) {
        const { count, ...candidate } = buildSkinLayerCandidate(bundle, project, layerTarget, sourceLayerPage, layers, revision && isSkinLayerRevision(revision) ? revision : undefined);
        return { candidate, count, error: "" };
      }
      if (styleOnly) return { candidate: buildSkinStyleCandidate(bundle, project), error: "" };
      return { candidate: buildSkinPageCandidate(bundle, project, selections), error: "" };
    }
    catch (error) { return { candidate: null, error: (error as Error).message }; }
  }, [scopedAssets, styleOnly, waitingForMappings, bundle, project, selections, readingTarget, nativeTarget, layerTarget, sourceLayerPage, layers, previousLayerTake]);
  const layer = layerTarget?.layers.find(row => row.id === activeLayer);
  const readingRow = readingRows.find(row => row.id === activeLayer);
  const nativeObject = nativeTarget?.objects.find(row => row.id === activeLayer);
  const nativeSelector = nativeObject && `[data-native-surface="${nativeTarget?.surface}"] [data-native-object="${CSS.escape(nativeObject.id)}"]`;
  const nativeButton = nativeObject?.part === "button" || nativeObject?.part === "return";
  const [missingNative, setMissingNative] = useState<{ document: Document; selector: string }>();
  const optionScope = readingRow && "scope" in readingRow ? readingRow.scope : undefined;
  const branch = readingTarget?.type === "choice" ? readingTarget.objects[0]?.scope : undefined;
  const branchOptions = useMemo(() => branch ? choiceEffectBranches(project).find(row => row.sceneId === branch.sceneId &&
    row.choiceId === branch.choiceId)?.options : undefined, [project, branch]);
  const choiceIndex = optionScope && branchOptions?.findIndex(option => option.id === optionScope.optionId);
  const line = readingTarget?.type === "line" ? readingTarget.scope : undefined;
  const readingSelector = readingRow && (optionScope
    ? `[data-choice-option-id="${CSS.escape(optionScope.optionId)}"]${readingRow.target === "choiceNumber" ? " [data-choice-number]" : ""}`
    : `[data-reading-object="${readingRow.target}"]`);
  useEffect(() => {
    if ((!layer && !readingSelector && !nativeSelector) || !frameDocument?.head) return;
    const style = frameDocument.createElement("style");
    const attribute = layer?.kind === "component" ? "data-layout-component" : "data-layout-container";
    const page = entryPage?.custom ? `[data-custom-page-canvas="${CSS.escape(entryPage.custom.id)}"] ` : "";
    const selector = layer ? `${page}[${attribute}="${CSS.escape(layer.id)}"]:not([data-layout-measuring])` : nativeSelector ?? readingSelector;
    style.textContent = `${selector} { outline: 3px solid #70d9ff !important; outline-offset: -3px !important; }`;
    frameDocument.head.append(style);
    if (!nativeSelector) return () => style.remove();
    let located = false;
    const locate = () => {
      const object = frameDocument.querySelector<HTMLElement>(nativeSelector);
      if (!object?.getClientRects().length || object.closest('[hidden], [aria-hidden="true"]')) {
        located = false;
        setMissingNative(current => current?.document === frameDocument && current.selector === nativeSelector ? current : { document: frameDocument, selector: nativeSelector });
        return;
      }
      setMissingNative(undefined);
      if (located) return;
      located = true;
      const panel = object?.closest<HTMLElement>("[data-native-surface]");
      if (object && panel && panel.scrollHeight > panel.clientHeight) {
        const bounds = object.getBoundingClientRect(), viewport = panel.getBoundingClientRect();
        if (bounds.top < viewport.top) panel.scrollTop += bounds.top - viewport.top;
        else if (bounds.bottom > viewport.bottom) panel.scrollTop += bounds.bottom - viewport.bottom;
      }
    };
    locate();
    const observer = new MutationObserver(locate);
    observer.observe(frameDocument.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "aria-hidden", "data-native-object"] });
    return () => { observer.disconnect(); style.remove(); };
  }, [layer, nativeSelector, readingSelector, frameDocument, entryPage?.custom?.id]);
  const visibleAssets = scopedAssets ? scope?.candidate?.assets ?? [] : bundle.assets;
  const waitingForAssets = !!scopedTarget && visibleAssets.some(asset => !choices[asset.assetId]);
  const pagePreview = (page: NonNullable<typeof entryPage>) => ({ id: page.id, name: page.name,
    surface: page.surface as SkinPreviewSurface, customPageId: page.custom?.id });
  const previewPages = layerTarget && entryPage ? [pagePreview(entryPage)] : selections.flatMap(selection => {
    const page = pageTargets.find(row => row.id === selection.targetId);
    if (!page || !selection.scopes.length) return [];
    const row = pagePreview(page);
    return page.id === "reading" ? [row, { ...row, id: "reading:choice", name: "分支选项", surface: "choice" as const }] : [row];
  });
  const previewPage = previewPages.find(row => row.id === previewPageId) ?? previewPages[0];
  const allPagePairs = !partial ? skinReviewPages(target.skin, styleOnly ? target.skin : bundle.appearance.skin) : [];
  const reviewPair = allPagePairs.find(row => row.id === previewPageId) ?? allPagePairs[0];
  const reviewPage = compare === "before" ? reviewPair?.before : reviewPair?.after;
  const previewSurface = nativeTarget?.surface ?? (readingTarget ? (line ? "reading" : "choice")
    : partial ? previewPage?.surface ?? "title" : reviewPair?.id === "reading:choice" ? "choice" : reviewPage?.surface ?? surface);
  const activePreviewProject = !plan || !partial && !reviewPage ? null : compare === "before" ? project : plan.previewProject;
  const scopeError = styleOnly || scopedTarget || selections.length > 0 ? scope?.error : undefined;
  useEffect(() => { dialog.current?.showModal(); return () => controller.current?.abort(); }, []);
  const invalidate = () => { setPlan(null); setCompare("after"); setReviewPane("mapping"); setMessage("范围或对应已变化，请重新检查并预览。"); };
  const locateScoped = (id: string) => {
    setActiveLayer(id);
    if (plan && matchMedia("(max-width: 760px)").matches) {
      const compare = dialog.current?.querySelector<HTMLSelectElement>("[data-skin-layer-compare]");
      compare?.focus({ preventScroll: true });
      compare?.closest(".skin-page-transfer-compare")?.scrollIntoView({ block: "start" });
    }
  };
  const changeScoped = (id: string, selection: SkinLayerSelection) => { setLayers({ ...layers, [id]: selection }); setActiveLayer(id); invalidate(); };
  const loadScopedRecipe = (recipe: ScopedSkinRecipe) => {
    if (!scopedTarget) return 0;
    const { matches, choices: restored, pending } = restoreScopedSkinRecipe(recipe, bundle, project, target.skin, scopedTarget);
    const assignments = Object.fromEntries(matches.map(row =>
      [row.hint.id, row.suggested?.id ?? (row.compatible.length === 0 ? KEEP_SCOPED_RECIPE_TARGET : "")]));
    setRecipeMappings({ rows: matches.filter(row => !row.suggested && row.compatible.length > 0), assignments });
    setLayers(Object.fromEntries(matches.map(row => [row.hint.id, scopedRecipeSelection(row, assignments[row.hint.id]!)])));
    setSourceLayerPage(recipe.sourceId);
    setChoices(restored);
    setIncludeCredits(recipe.includeCredits);
    invalidate();
    const unresolved = Object.values(assignments).filter(value => !value).length;
    if (unresolved || pending) requestAnimationFrame(() => {
      dialog.current?.querySelector<HTMLSelectElement>('.skin-bundle-mapping select[aria-invalid="true"]')?.focus();
    });
    return unresolved + pending;
  };
  useEffect(() => { if (combination?.recipe && !combination.options) loadScopedRecipe(combination.recipe); }, []);
  const choose = (id: string, value: SkinAssetChoice | undefined) => { setChoices(current => { const next = { ...current }; if (value) next[id] = value; else delete next[id]; return next; }); invalidate(); };
  const run = async (commit: boolean) => {
    if (busy || scopedAssets && !scope?.candidate || waitingForAssets) return; const c = new AbortController(); controller.current = c; setBusy(true);
    try { if (commit) {
        if (!plan) return;
        const options = { sourceId: sourceLayerPage, selections: layers, activeLayer, choices, includeCredits };
        if (combination) { combination.onStage(options, visibleAssets); return; }
        setMessage("正在一次性保存所选设置与素材…");
        const applied = await onCommit(plan, c.signal);
        if (scopedTarget && onLayerApplied) {
          const before = previousBaseline ?? target, after = currentSkinAppearance(applied);
          const revision = "pageId" in scopedTarget ? captureSkinLayerRevision(before, after, scopedTarget)
            : scopedTarget.type === "native" ? captureSkinNativeRevision(before.skin, after.skin, scopedTarget) : captureSkinReadingRevision(before.skin, after.skin, scopedTarget);
          onLayerApplied(options, revision);
        }
        onDone(scopedTarget ? scope?.count : partial ? scope?.candidate?.pageNames.length : undefined);
      }
      else {
        setMessage("正在核对摘要、文件类型和媒体预算…");
        const prepared = scope?.candidate
          ? await prepareSkinPageImport(bundle, project, scope.candidate, choices, reader, includeCredits, c.signal)
          : await prepareSkinImport(bundle, project, choices, reader, c.signal, portraitChoices);
        const sceneIds = readingTarget?.type === "line" ? [readingTarget.scope.sceneId]
          : (readingTarget?.objects ?? []).map(object => object.scope.sceneId);
        setPlan(sceneIds.length ? { ...prepared, baseReadingScenes: Object.fromEntries(
          [...new Set(sceneIds)].map(id => [id, JSON.stringify(project.scripts[id]) ?? ""])
        ) } : prepared);
        setMessage(`检查通过${scope?.candidate?.pageNames.length ? " · " + scope.candidate.pageNames.join("、") : ""} · 新增 ${prepared.inputs.length} 项素材。确认前只在内存预览。`);
        if (!scopedTarget && globalThis.matchMedia?.("(max-width: 760px)").matches) {
          setReviewPane("preview");
          requestAnimationFrame(() => reviewPaneEntry.current?.focus({ preventScroll: true }));
        }
      }
    } catch (e) { setPlan(null); setMessage(c.signal.aborted ? "已停止，未完成的提交不算成功；可重新检查后再试。" : batchImportError(e instanceof AssetBlobError ? e.code : undefined, (e as Error).message)); }
    finally { if (controller.current === c) controller.current = null; setBusy(false); }
  };
  return <dialog ref={dialog} className="entity-edit-dialog skin-bundle-dialog skin-bundle-import" data-review-pane={!scopedTarget ? reviewPane : undefined} aria-label={scopedTarget ? `从风格包取用${scopeLabel}` : "对应皮肤素材并预览"} onCancel={event => { event.preventDefault(); event.stopPropagation(); if (busy) controller.current?.abort(); else onClose(); }}>
    <header><h2>{scopedTarget ? `从“${bundle.name}”取用 ${layerTarget?.layers.length ?? nativeTarget?.objects.length ?? readingRows.length} 个${scopeLabel}` : `取用「${bundle.name}」`}</h2>
      <p>{combination ? `检查实际画面后，将设置加入${combination.recipe ? `「${combination.recipe.name}」` : "本次跨页面组合"}。`
        : previousLayerTake ? "已恢复上次的来源和参数。取消勾选的参数会回到首次取用前的值。"
        : readingTarget ? (line ? "从包内阅读样式取用参数，应用到这一句。" : "从包内选项样式取用参数，应用到所选的按钮或编号。")
        : nativeTarget ? "逐个选来源和外观参数。对比画面后，将设置应用到所选对象。"
        : layerTarget ? `「${entryPage?.name ?? "当前页面"}」中的选区。逐个选来源和参数，再比较实际画面。` : entryPage ? `从「${entryPage.name}」开始，选择要取用的页面和字段。` : `用于当前作品 · ${project.manifest.title}`}</p></header>
    {!scopedTarget && <div className="skin-review-navigation" role="group" aria-label="皮肤取用工作区">
      <button type="button" aria-pressed={reviewPane === "mapping"} onClick={() => setReviewPane("mapping")}>范围与素材</button>
      <button ref={reviewPaneEntry} type="button" aria-pressed={reviewPane === "preview"} onClick={() => setReviewPane("preview")}>逐页比较</button>
    </div>}
    <div className="skin-bundle-import-layout"><div className="skin-bundle-mapping">
      {!scopedTarget && <label>取用方式<select aria-label="皮肤包取用方式" disabled={busy} value={mode} onChange={event => { setMode(event.target.value as typeof mode); invalidate(); }}>
        <option value="style">只换全局风格</option><option value="whole">应用整套皮肤</option><option value="pages">按页取用</option>
      </select></label>}
      {styleOnly && <div className="skin-review-scope"><strong>主题、配色、全局字体和动效</strong><p>保留当前页面、组件、封面和按钮去向。</p></div>}
      {wholeReplacesLayout && <div className="skin-review-scope" data-replacement><strong>将替换当前界面与自定义页面</strong>
        <p>先在逐页比较中检查原页面和按钮。要保留已有界面，可选择只换全局风格或按页取用。</p></div>}
      {!scopedTarget && !!bundle.combinations?.length && <small>此包带有 {bundle.combinations.length} 套跨页面组合。可从「外观连贯试玩 → 跨页面取用」载入。</small>}
      {!!packedRecipes.length && <details className="skin-take-recipes">
        <summary>随包选区方案</summary>
        {packedRecipes.length === 1 ? <small>{packedRecipe?.label}</small> : <label>选择方案中的一组<select aria-label="选择方案中的一组" value={packedRecipeId} disabled={busy}
          onChange={event => setPackedRecipeId(event.target.value)}>
          <option value="">选择随包方案</option>
          {packedRecipes.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select></label>}
        <button type="button" disabled={busy || !packedRecipe} onClick={event => {
          if (!packedRecipe) return;
          loadScopedRecipe(packedRecipe.recipe);
          const details = event.currentTarget.closest("details");
          if (details) {
            details.open = false;
            details.querySelector("summary")?.focus({ preventScroll: true });
          }
        }}>载入这一组</button>
      </details>}
      {scopedTarget && <SkinRecipeShelf bundleKey={bundleKey} checked={!!plan} busy={busy}
        description="同一个风格包打开后，可在其他作品的同类选区载入。"
        read={readScopedSkinRecipes} write={writeScopedSkinRecipes} filter={recipe => scopedRecipeMatches(recipe, scopedTarget, layerSourcePages)}
        capture={(id,name)=>captureScopedSkinRecipe(id,name,bundleKey,project,target.skin,scopedTarget,
          { sourceId: sourceLayerPage, selections: layers, activeLayer, choices, includeCredits }, visibleAssets)}
        onLoad={loadScopedRecipe} />}
      {!!recipeMappings?.rows.length && <fieldset className="skin-scoped-recipe-mapping">
        <legend>确认方案对象</legend>
        {recipeMappings.rows.map(({hint, compatible}, index) => <label key={hint.id}>{hint.label}
          <select aria-label={`方案对应 ${hint.label} ${index + 1}`} value={recipeMappings.assignments[hint.id] ?? ""}
            aria-invalid={!recipeMappings.assignments[hint.id] || undefined} disabled={busy} onChange={event=>{
              const value = event.target.value;
              setRecipeMappings({ ...recipeMappings, assignments: { ...recipeMappings.assignments, [hint.id]: value } });
              changeScoped(hint.id, scopedRecipeSelection({ hint, compatible, suggested: undefined }, value));
            }}>
            <option value="">选择方案中的对象</option>
            {compatible.map((saved, order)=><option key={saved.id} value={saved.id}>{saved.label} · 方案第 {order + 1} 项</option>)}
            <option value={KEEP_SCOPED_RECIPE_TARGET}>保留当前对象</option>
          </select>
        </label>)}
      </fieldset>}
      {waitingForMappings && <p role="status">确认方案里的对象对应后即可检查并预览。</p>}
      {layerTarget && <SkinLayerTransferSettings pages={layerSourcePages} sourceId={sourceLayerPage} onSource={id => {
        setSourceLayerPage(id);
        setRecipeMappings(undefined);
        setLayers(Object.fromEntries(Object.entries(layerDefaults(id)).map(([id, next]) => [id, { ...next, keep: layers[id]?.keep ?? false, device: layers[id]?.device ?? "both" }])));
        invalidate();
      }} targetPage={entryPage} originalPage={originalPage} target={layerTarget} selections={layers} active={activeLayer} onActive={locateScoped} disabled={busy} onChange={changeScoped}/>}
      {readingTarget && <SkinReadingTransferSettings project={project} target={readingTarget} source={bundle.appearance.skin} current={target.skin}
        candidate={scope?.candidate?.appearance.skin} selections={layers} active={activeLayer} onActive={locateScoped}
        disabled={busy} hasPrevious={!!previousLayerTake} onChange={changeScoped} />}
      {nativeTarget && <SkinNativeTransferSettings target={nativeTarget} source={bundle.appearance.skin} current={target.skin}
        candidate={scope?.candidate?.appearance.skin} selections={layers} active={activeLayer} onActive={locateScoped}
        disabled={busy} hasPrevious={!!previousLayerTake} onChange={changeScoped} />}
      {partial && !scopedTarget && <>
        <SkinTakeRecipeControls bundle={bundle} project={project} target={target.skin} initialPageId={initialPageId}
          selections={selections} assets={visibleAssets} choices={choices} includeCredits={includeCredits} checked={!!plan} busy={busy}
          onLoad={(result,credits)=>{
            setSelections(result.selections); setChoices(result.choices); setIncludeCredits(credits); invalidate();
            setRecipeScope(current=>({revision:current.revision+1,first:result.firstPendingPage}));
            if(result.pending)requestAnimationFrame(()=>{
              const page=result.firstPendingPage;
              const target=page
                ? [...(dialog.current?.querySelectorAll<HTMLElement>("[data-skin-source-page]")??[])].find(row=>row.dataset.skinSourcePage===page)
                : dialog.current?.querySelector<HTMLElement>(".skin-bundle-mapping");
              const field=target?.querySelector<HTMLSelectElement>('select[aria-invalid="true"]');
              const details=field?.closest("details");
              if(details)details.open=true;
              field?.focus();
            });
          }} />
        <SkinPageTransferSettings key={recipeScope.revision} source={bundle.appearance.skin} target={target.skin} selections={selections}
          defaultCustomTarget={entryPage?.custom ? entryPage.id : undefined} initialOpen={recipeScope.first}
          disabled={busy} onChange={next => { setSelections(next); invalidate(); }}/>
      </>}
      {scopedTarget && scopeError && <p role="status">{scopeError}</p>}
      {!scopedAssets && !!bundle.appearance.skin.template?.portrait.bindings.length && <fieldset><legend>对应说话角色的头像</legend><p>请明确选择目标角色。不使用的头像专用素材不会写入工程。</p>{bundle.appearance.skin.template.portrait.bindings.map(row => <label key={row.characterId}>{row.characterName}<select aria-label={`对应头像角色：${row.characterName}`} disabled={busy} value={portraitChoices[row.characterId] ?? "__unselected"} onChange={event => { setPortraitChoices({ ...portraitChoices, [row.characterId]: event.target.value }); invalidate(); }}><option value="__unselected" disabled>请明确选择目标角色或不使用</option><option value="">不使用这个头像</option>{project.characters.characters.filter(character => typeof character.id === "string" && typeof character.displayName === "string").map(character => <option key={String(character.id)} value={String(character.id)}>{String(character.displayName)}</option>)}</select></label>)}</fieldset>}
      {scopedAssets && scope?.candidate && <p>素材对应 · {visibleAssets.filter(asset=>asset.kind==="font").length} 项字体、{visibleAssets.filter(asset=>asset.kind==="cg").length} 张图片</p>}
      {visibleAssets.map(asset => {
        const selected = choices[asset.assetId], available = bundle.blobs.has(asset.source.digest), candidates = skinAssetCandidates(project, asset), conflict = project.assets.assets.some(row => (row.assetId ?? row.id) === asset.assetId && (row.source as JsonObjectLike | undefined)?.digest !== asset.source.digest);
        const value = !selected ? "" : selected.mode === "existing" ? `existing:${selected.assetId}` : selected.mode;
        return <fieldset key={asset.assetId}><legend>{asset.displayName} · {asset.kind === "font" ? "字体" : "图片"}</legend><p>{available ? "包内文件已核对摘要" : "包内缺少文件，请选已有素材、补齐文件或选择回退"}{conflict ? "；原标识已有不同内容，将保留原文件" : ""}</p>
          <label>对应方式<select aria-label={`对应素材：${asset.displayName}`} aria-invalid={!selected||undefined} value={value} disabled={busy} onChange={e => choose(asset.assetId, !e.target.value ? undefined : e.target.value.startsWith("existing:") ? { mode: "existing", assetId: e.target.value.slice(9) } : { mode: e.target.value as "package" | "fallback" })}><option value="">请先选择…</option>{available && <option value="package">使用包内文件（不覆盖已有素材）</option>}{candidates.map(row => <option key={String(row.assetId ?? row.id)} value={`existing:${String(row.assetId ?? row.id)}`}>已有：{String(row.displayName ?? row.assetId)} · {String((row.source as JsonObjectLike)?.digest).slice(7, 15)}</option>)}{selected?.mode === "file" && <option value="file">替代文件：{selected.name}</option>}<option value="fallback">{asset.kind === "font" ? "使用系统黑体" : "不使用这张图片"}</option></select></label>
          <label>补齐或替代文件<input aria-label={`替代文件：${asset.displayName}`} type="file" accept={asset.kind === "font" ? ".woff,.woff2,.ttf,.otf" : ".png,.jpg,.jpeg,.webp"} disabled={busy} onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
            const selectedBytes = Object.entries(choices).reduce((sum, [id, item]) => sum + (id !== asset.assetId && item.mode === "file" ? item.bytes.byteLength : 0), 0);
            if (file.size + selectedBytes > 64 * 1024 * 1024) { setMessage("替代文件合计最多 64 MB，请缩小文件或使用已有素材。"); return; }
            const c = new AbortController(); controller.current = c; setBusy(true);
            void readAssetFile(file, { maxBytes: (asset.kind === "font" ? 32 : 8) * 1024 * 1024, signal: c.signal }).then(bytes => choose(asset.assetId, { mode: "file", name: file.name, mimeType: file.type || "application/octet-stream", bytes })).catch(e => setMessage((e as Error).message)).finally(() => { if (controller.current === c) controller.current = null; setBusy(false); });
          }} /></label>
        </fieldset>;
      })}
      {(!scopedAssets || visibleAssets.length > 0) && <details><summary>公开署名与来源记录</summary>
        {scopedAssets && bundle.publicCredits && <label className="skin-bundle-checkbox"><input type="checkbox" checked={includeCredits} disabled={busy}
          onChange={event => { setIncludeCredits(event.target.checked); invalidate(); }}/>合并包内公开鸣谢</label>}
        <p>公开文字可合并到本作品鸣谢。所用素材的来源记录随工程保存。</p><pre>{bundle.publicCredits || "未附公开署名。"}</pre>
        {bundle.records.filter(row => (row.evidence || row.source) && visibleAssets.some(asset => asset.assetId === row.assetId)).map(row =>
          <p key={row.assetId}>{bundle.assets.find(asset => asset.assetId === row.assetId)?.displayName}：{row.source} · {row.evidence} · {row.reviewedBy}</p>)}
      </details>}
    </div><div className="skin-page-transfer-preview" data-scoped="true">
      <div className="skin-page-transfer-compare" data-choice-state={readingRow?.target === "choice" || nativeButton || undefined} data-catalog-state={catalogVariants ? true : undefined}>
        {readingTarget || nativeTarget ? <label>比较对象<select data-skin-layer-compare aria-label="比较对象" value={activeLayer} onChange={event => setActiveLayer(event.target.value)}>
          {(nativeTarget?.objects ?? readingRows).map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select></label> : layerTarget ? <label>比较图层<select data-skin-layer-compare aria-label="比较图层" value={activeLayer} onChange={event => setActiveLayer(event.target.value)}>
          {skinTransferLayers(entryPage).filter(layer => layerTarget.layers.some(row => row.id === layer.row.id)).map((item, index) =>
            <option key={item.row.id} value={item.row.id}>{index + 1} · {skinLayerName(item)}</option>)}
        </select></label> : <label>比较页面<select aria-label="皮肤取用比较页面" value={(partial ? previewPage?.id : reviewPair?.id) ?? ""} onChange={event => setPreviewPageId(event.target.value)} disabled={!plan}>
          {partial ? previewPages.length ? previewPages.map((page, index) => <option key={page.id + index} value={page.id}>{page.name}</option>)
            : <option value="">先选择目标页</option>
            : allPagePairs.map(page => <option key={page.id} value={page.id}>{page.name}{!page.after ? " · 取用后移除" : !page.before ? " · 新增" : ""}</option>)}
        </select></label>}
        <label>比较画面<select aria-label="皮肤取用比较画面" value={compare} onChange={event => setCompare(event.target.value)} disabled={!plan}>
          <option value="after">本次取用结果</option><option value="before">{previousLayerTake ? "当前已应用画面" : "目标原画面"}</option>
        </select></label>
        {(readingRow?.target === "choice" || nativeButton) && <label>按钮状态<select aria-label="比较按钮状态" value={choiceState} disabled={!plan}
          onChange={event => setChoiceState(event.target.value as WebLayoutVisualState)}>
          {WEB_LAYOUT_VISUAL_STATES.map(state => <option key={state} value={state}>{{normal:"普通",hover:"悬停",pressed:"按下",selected:"选中",disabled:"禁用"}[state]}</option>)}
        </select></label>}
        {catalogVariants && <label>收藏状态<select aria-label="比较收藏状态" value={catalogState} disabled={!plan}
          onChange={event => setCatalogState(event.target.value as typeof catalogState)}>
          <option value="current">当前试玩进度</option><option value="locked">全部未解锁</option><option value="unlocked">全部已解锁</option>
        </select></label>}
      </div>
      {plan && missingNative?.document === frameDocument && missingNative?.selector === nativeSelector && nativeObject &&
        <p className="skin-native-compare-note" role="status">当前画面未显示「{nativeObject.label}」。可切换状态或选择另一对象。</p>}
      {plan && !partial && !reviewPage ? <p className="skin-review-empty">{compare === "before" ? "取用前没有对应的同名页。" : "取用结果中没有这一页。切换到原画面可查看现有设计。"}</p>
      : !plan && !scopedTarget ? <p className="skin-review-empty">检查范围和素材后，可在这里逐页比较。</p>
      : <PlayerSkinPreview key={mode} project={activePreviewProject}
        previewLabel={scopedTarget ? undefined : compare === "before" ? "目标原画面" : "本次取用结果"}
        reader={compare === "before" ? reader : plan?.reader ?? reader}
        surface={previewSurface} setSurface={setSurface}
        customPageId={partial ? previewPage?.customPageId : reviewPage?.custom?.id}
        onFlowDocument={scopedTarget ? setFrameDocument : undefined} hideObjectPicker={!!scopedTarget} hideStateExperiment={!!readingTarget || !!nativeTarget}
        savePreviewIntent={nativeTarget?.saveIntent} savePreviewPosition={nativeTarget?.savePosition}
        componentState={nativeButton ? { componentId: `native_object:${nativeObject.id}`, state: choiceState } : undefined}
        readingScope={line} readingStageContext={!!line} respectReadingLineOverrides={!!line}
        readingObject={readingTarget && readingRow ? { target: readingRow.target, state: readingRow.target === "choice" ? choiceState : "normal", choiceScope: branch,
          ...(choiceIndex !== undefined && choiceIndex >= 0 ? { motionInstance: choiceIndex } : {}) } : undefined}
        appearanceSample={nativeTarget ? nativePreviewSample : webLayoutIsAdditional(previewSurface) ? catalogPreview : undefined}
        fixedSurface viewportComparison onlyViewportControls viewportInHeader={!scopedTarget} initialViewport={initialViewport} fitHeight />}
    </div></div>
    <p role="status" className="skin-review-status" data-checked={!!plan && !busy || undefined}>{!scopedTarget && scopeError || message}</p><footer><button type="button" onClick={() => busy ? controller.current?.abort() : onClose()}>{busy ? "停止当前操作" : "取消导入"}</button>
      <button type="button" disabled={busy || scopedAssets && !scope?.candidate || waitingForAssets} onClick={() => void run(false)}>{scopedTarget ? `检查并预览所选${scopeLabel}` : partial ? "检查并预览所选页面" : "检查并预览皮肤"}</button>
      <button type="button" className="skin-review-apply" disabled={!plan || busy} onClick={() => void run(true)}>{combination ? "加入本次组合" : scopedTarget ? `应用这次${scopeLabel}设置` : partial ? "应用所选页面与素材" : styleOnly ? "应用全局风格" : wholeReplacesLayout ? "应用整套并替换界面" : "导入皮肤与素材到工程"}</button>
    </footer>
  </dialog>;
}
type JsonObjectLike = { readonly digest?: unknown };
