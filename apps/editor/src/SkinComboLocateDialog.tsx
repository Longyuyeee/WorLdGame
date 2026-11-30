import { useEffect, useMemo, useRef, useState } from "react";
import { webLayoutIsAdditional, type CanonicalProject, type WebLayoutViewportSize, type WebNativeObjectDescriptor } from "@world-studio/project-domain";
import type { AppearanceFlowCatalogState, AppearanceFlowSample } from "@world-studio/player-shell";
import type { AssetLibraryReader } from "./asset-library-card";
import { readAppearanceFlowSample } from "./appearance-flow-pick";
import { readNativeObjectDescriptor } from "./native-object-descriptor";
import { PlayerSkinPreview } from "./player-skin-preview";
import type { SkinBundle } from "./player-skin-bundle";
import { pickSkinComboLocationObjects, skinComboLocationKey, skinComboLocationObjects, skinComboLocations, skinComboLocationTarget,
  skinComboSearchText, suggestedSkinComboLocation, type SkinComboLocation } from "./skin-combo-locate";
import { currentSkinAppearance } from "./skin-page-transfer";
import { scopedRecipeTargetMatches, type ScopedSkinRecipe } from "./skin-scoped-recipes";
import type { SkinScopedTarget } from "./skin-scoped-transfer";
import "./styles/player-skin-bundle.css";

const catalogSample: AppearanceFlowSample = { mediaIds: [] };
const stayOnPage = () => {};

export function SkinComboLocateDialog({ bundle, project, recipe, reviewed, reader, viewport, onConfirm, onClose }: {
  bundle: SkinBundle;
  project: CanonicalProject;
  recipe: ScopedSkinRecipe;
  reviewed?: SkinScopedTarget | undefined;
  reader: AssetLibraryReader | null;
  viewport?: WebLayoutViewportSize | undefined;
  onConfirm: (target: SkinScopedTarget, viewport: WebLayoutViewportSize | undefined) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const locations = useMemo(() => skinComboLocations(bundle, project, recipe), [bundle, project, recipe]);
  const suggested = suggestedSkinComboLocation(locations, recipe, project.manifest.projectId);
  const [key, setKey] = useState(() => suggested ? skinComboLocationKey(suggested) : "");
  const [scene, setScene] = useState(() => suggested?.sceneId ?? ""), [query, setQuery] = useState("");
  const scoped = recipe.kind === "choice" || recipe.kind === "line";
  const scenes = new Map(locations.flatMap(row => row.sceneId && row.sceneName ? [[row.sceneId, row.sceneName]] : []));
  const search = skinComboSearchText(query);
  const choices = locations.filter(row => (!scene || row.sceneId === scene) && (!search || skinComboSearchText(`${row.label} ${row.sceneName ?? ""}`).includes(search)));
  const picked = choices.find(row => skinComboLocationKey(row) === key);
  const label = recipe.kind === "line" ? "目标对白" : recipe.kind === "choice" ? "目标分支" : "目标页面";
  useEffect(() => { dialog.current?.showModal(); }, []);
  const controls = <>
    {scoped && <div className="skin-combo-locate-filters">
      <label>目标场景<select aria-label="目标场景" value={scene} onChange={event => { setScene(event.target.value); setKey(""); }}>
        <option value="">所有场景</option>{[...scenes].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>搜索台词或提示<input value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>}
    {locations.length > 0 && <label>{label}<select aria-label={label} value={picked ? key : ""} onChange={event => setKey(event.target.value)}>
      <option value="">选择{label}</option>{choices.map(row => <option key={skinComboLocationKey(row)} value={skinComboLocationKey(row)}>
        {row.sceneName ? `${row.sceneName} · ` : ""}{row.label.slice(0, 92)}
      </option>)}
    </select></label>}
  </>;
  return <dialog ref={dialog} className="entity-edit-dialog skin-bundle-dialog skin-combo-dialog skin-combo-locate" aria-label="定位组合目标"
    onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onClose();
    }}>
    <header><div><h2>定位组合目标</h2><p>{recipe.name}</p></div></header>
    <div className="skin-combo-locate-layout" data-preview={recipe.kind === "native"}>
      <div className="skin-combo-location-controls">{controls}</div>
      {picked ? <TargetObjects key={key} project={project} recipe={recipe} location={picked} reviewed={reviewed}
        reader={reader} viewport={viewport} onConfirm={onConfirm} onClose={onClose} />
        : <>
          <div className="skin-combo-location-fields">
            <p role="status">{!locations.length ? "这个作品暂时没有可对应的位置。" : !choices.length ? "当前范围内没有匹配结果。" : `请选择${label}。`}</p>
          </div>
          {recipe.kind === "native" && <p className="skin-combo-preview-empty">选择目标页面后，可预览对应对象。</p>}
          <footer><button type="button" onClick={onClose}>返回组合清单</button><button type="button" disabled>使用所选对象</button></footer>
        </>}
    </div>
  </dialog>;
}

function TargetObjects({ project, recipe, location, reviewed, reader, viewport, onConfirm, onClose }: {
  project: CanonicalProject;
  recipe: ScopedSkinRecipe;
  location: SkinComboLocation;
  reviewed?: SkinScopedTarget | undefined;
  reader: AssetLibraryReader | null;
  viewport?: WebLayoutViewportSize | undefined;
  onConfirm: (target: SkinScopedTarget, viewport: WebLayoutViewportSize | undefined) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>();
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);
  const [objects, setObjects] = useState<readonly WebNativeObjectDescriptor[]>([]);
  const [variants, setVariants] = useState<AppearanceFlowSample["catalogVariants"]>();
  const [catalogState, setCatalogState] = useState<"current" | AppearanceFlowCatalogState>("current");
  const view = useRef(viewport);
  const surface = location.surface;
  const previous = reviewed && "type" in reviewed && reviewed.type === "native" && reviewed.surface === surface ? reviewed : undefined;
  const [saveIntent, setSaveIntent] = useState(previous?.saveIntent ?? "load");
  const sample = catalogState === "current" ? previous?.sample ?? (surface && webLayoutIsAdditional(surface) ? catalogSample : undefined) : variants?.[catalogState];
  useEffect(() => {
    if (!previewDocument || !surface) return;
    let last = "";
    const scan = () => {
      const panel = previewDocument.querySelector(`[data-native-surface="${surface}"]`);
      const entries = new Map<string, WebNativeObjectDescriptor>();
      for (const node of panel?.querySelectorAll<HTMLElement>("[data-native-object]") ?? []) {
        if (!node.getClientRects().length || node.closest('[hidden], [aria-hidden="true"], [inert]') || node.closest("[data-native-surface]") !== panel) continue;
        const descriptor = readNativeObjectDescriptor(node);
        if (descriptor && !(surface === "history" && descriptor.id.startsWith("entry_"))) entries.set(descriptor.id, descriptor);
      }
      const next = [...entries.values()], signature = JSON.stringify(next);
      if (last !== signature) { last = signature; setObjects(next); }
      const previewSample = readAppearanceFlowSample(previewDocument);
      if (catalogState === "current" && previewSample?.catalogVariants) setVariants(prior => prior ?? previewSample.catalogVariants);
    };
    scan();
    const observer = new MutationObserver(scan);
    observer.observe(previewDocument, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-appearance-flow-sample", "data-native-object", "aria-hidden", "inert", "hidden"] });
    return () => observer.disconnect();
  }, [previewDocument, surface, catalogState]);
  const allTarget: SkinScopedTarget | undefined = surface ? { type: "native", surface, objects,
    ...(surface === "save" ? { saveIntent } : {}), ...(previous?.savePosition ? { savePosition: previous.savePosition } : {}), ...(sample ? { sample } : {}) }
    : skinComboLocationTarget(project, recipe, location);
  const rows = allTarget ? skinComboLocationObjects(project, allTarget) : [];
  const matches = allTarget ? scopedRecipeTargetMatches(recipe, project, currentSkinAppearance(project).skin, allTarget) : [];
  const active = selected ?? new Set(matches.flatMap(row => row.suggested ? [row.hint.id] : []));
  const target = allTarget && pickSkinComboLocationObjects(allTarget, active);
  return <>
    <div className="skin-combo-location-fields">
      {surface === "save" && <label>存读档画面<select aria-label="存读档画面" value={saveIntent} onChange={event => {
        setObjects([]); setSaveIntent(event.target.value as typeof saveIntent);
      }}><option value="load">读取</option><option value="save">保存</option></select></label>}
      {variants && <label>收藏示例<select aria-label="收藏示例" value={catalogState} onChange={event => {
        setObjects([]); setCatalogState(event.target.value as typeof catalogState);
      }}><option value="current">当前示例</option><option value="unlocked">全部已解锁</option><option value="locked">全部未解锁</option></select></label>}
      <fieldset className="skin-combo-object-choices"><legend>选择要对应的对象</legend>
        {rows.map(row => <label className="skin-bundle-checkbox" key={row.id}>
          <input type="checkbox" checked={active.has(row.id)} onChange={event => {
            const next = new Set(active);
            if (event.target.checked) next.add(row.id); else next.delete(row.id);
            setSelected(next);
          }} />{row.label}
        </label>)}
        {!rows.length && <small>{surface ? "等待当前示例中的对象。也可回到连贯试玩选取实际对象。" : "该位置没有可对应的对象。"}</small>}
      </fieldset>
    </div>
    {surface && <PlayerSkinPreview project={project} reader={reader} surface={surface} setSurface={stayOnPage} fixedSurface
      initialViewport={viewport} viewportComparison onlyViewportControls hideObjectPicker hideStateExperiment appearanceSample={sample} fitHeight
      savePreviewIntent={surface === "save" ? saveIntent : undefined} savePreviewPosition={previous?.savePosition}
      onFlowLocation={stayOnPage} onFlowDocument={setPreviewDocument} onViewportChange={size => { view.current = size; }} />}
    <footer><button type="button" onClick={onClose}>返回组合清单</button>
      <button type="button" disabled={!target} onClick={() => { if (target) onConfirm(target, view.current); }}>使用所选对象</button></footer>
  </>;
}
