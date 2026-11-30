import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, EXTERNAL_PORTRAIT_ENGINE_LABELS, EXTERNAL_PORTRAIT_MAX_BYTES, externalPortraitOf, layeredPortraitBindings,
  layeredPortraitOf, portraitLayerSource, type CanonicalProject, type ExternalPortraitEngine, type ExternalPortraitPerformance, type JsonObject,
} from "@world-studio/project-domain";
import { live2dMappingError, packModelFiles, readExternalModelPackage, spineMappingError, useExternalPortrait, type ExternalModelPackage } from "@world-studio/player-shell";
import type { BlobDigest } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import { readAssetFile } from "./asset-file-import";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { ModelActionPicker } from "./ModelActionPicker";
import type { ModelActionOption } from "./model-action-selection";
import "./styles/external-portrait.css";

type Scope = "line" | "scene" | "default" | "library";
export interface ExternalPortraitSave {
  readonly engine: ExternalPortraitEngine;
  readonly assetId: string;
  readonly bodyAssetId: string;
  readonly fallbackAssetId: string;
  readonly modelAssetId: string;
  readonly archive?: Uint8Array | undefined;
  readonly poster: File;
  readonly width: number;
  readonly height: number;
  readonly performance: ExternalPortraitPerformance;
  readonly sceneId: string;
  readonly name: string;
  readonly modelName: string;
  readonly scope: Scope;
}

const idOf = (asset: JsonObject) => String(asset.assetId ?? asset.id);
const nameOf = (asset: JsonObject) => String(asset.displayName ?? idOf(asset));
const sourceOf = (asset: JsonObject) => asset.source as { digest: BlobDigest; mimeType: string };
type Poster = { file: File; url: string; assetId: string; width: number; height: number };

function usePoster(reader: AssetLibraryReader, asset: JsonObject | undefined) {
  const assetId = asset && idOf(asset), source = asset && sourceOf(asset);
  const digest = source?.digest, mime = source?.mimeType;
  const [output, setOutput] = useState<{ digest: typeof digest; poster?: Poster; error?: string }>();
  useEffect(() => {
    if (!assetId || !digest || !mime) return;
    let active = true, url = "";
    void (async () => {
      const bytes = await reader.read(digest);
      if (!active) return;
      if (!bytes) throw Error("替代图文件缺失，请选择另一张立绘。");
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: mime }));
      if (!active) { image.close(); return; }
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      try { canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height); }
      finally { image.close(); }
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
      if (!active) return;
      if (!blob) throw Error("无法生成静态替代图。");
      const file = new File([blob], "dynamic-portrait-fallback.png", { type: "image/png" });
      url = URL.createObjectURL(file);
      setOutput({ digest, poster: { file, url, assetId, width: canvas.width, height: canvas.height } });
    })().catch(error => { if (active) setOutput({ digest, error: (error as Error).message }); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [reader, assetId, digest, mime]);
  return output?.digest === digest && output?.poster?.assetId === assetId ? output
    : output?.digest === digest && output?.error ? output : undefined;
}

export function ExternalPortraitDialog({ project, reader, activeAssetId, sceneId, location, line, onSave, onClose }: {
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader;
  readonly activeAssetId: string;
  readonly sceneId: string;
  readonly location: string;
  readonly line?: string | undefined;
  readonly onSave: (value: ExternalPortraitSave) => Promise<void>;
  readonly onClose: () => void;
}) {
  const assets = project.assets.assets;
  const active = assets.find(asset => idOf(asset) === activeAssetId);
  const bodyId = active ? (externalPortraitOf(active) ?? layeredPortraitOf(active))?.bodyAssetId ?? activeAssetId : "";
  const bodies = assets.filter(portraitLayerSource);
  const validBodyId = bodies.some(asset => idOf(asset) === bodyId) ? bodyId : "";
  const entries = assets.filter(asset => externalPortraitOf(asset)?.bodyAssetId === validBodyId);
  const bindings = layeredPortraitBindings(project);
  const readBinding = (scope?: string) => bindings.find(row => row.bodyAssetId === validBodyId && row.sceneId === scope)?.assetId;
  const initial = [activeAssetId, readBinding(sceneId), readBinding(), ...entries.map(idOf)]
    .map(id => entries.find(asset => idOf(asset) === id)).find(Boolean);
  const indexed = initial && externalPortraitOf(initial);
  const [selected, setSelected] = useState(initial ? idOf(initial) : "");
  const [name, setName] = useState(initial ? nameOf(initial) : "");
  const [fallbackId, setFallbackId] = useState(indexed?.fallbackAssetId ?? validBodyId);
  const [scope, setScope] = useState<Scope>(initial && idOf(initial) === readBinding(sceneId) ? "scene"
    : initial && idOf(initial) === readBinding() ? "default" : line ? "line" : validBodyId ? "scene" : "library");
  const [performance, setPerformance] = useState(indexed?.performance ?? DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE);
  const [trial, setTrial] = useState({ performance, replay: 0 });
  const [imported, setImported] = useState<ExternalModelPackage>();
  const [stored, setStored] = useState<{ id: string; digest: BlobDigest; pack?: ExternalModelPackage; error?: string }>();
  const [busy, setBusy] = useState<"read" | "save" | "">("");
  const [issue, setIssue] = useState("");
  const [pane, setPane] = useState<"settings" | "preview">("settings");
  const [staticView, setStaticView] = useState(false);
  const [picker, setPicker] = useState<{ motions: readonly ModelActionOption[]; looks: readonly ModelActionOption[] }>();
  const input = useRef<HTMLInputElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const pickerEntry = useRef<HTMLButtonElement>(null);
  const selection = entries.find(asset => idOf(asset) === selected), saved = selection && externalPortraitOf(selection);
  const storedAsset = saved && assets.find(asset => idOf(asset) === saved.modelAssetId);
  const digest = storedAsset && sourceOf(storedAsset).digest;
  const storedEngine = saved ? saved.engine : undefined;
  useEffect(() => {
    if (!selected || !digest) return;
    let active = true;
    void reader.read(digest).then(bytes => {
      if (!active) return;
      if (!bytes) throw Error("工程中的模型包文件缺失，请重新导入 ZIP。静态替代图仍可使用。");
      setStored({ id: selected, digest, pack: readExternalModelPackage(bytes, storedEngine) });
    }).catch(error => { if (active) setStored({ id: selected, digest, error: (error as Error).message }); });
    return () => { active = false; };
  }, [reader, selected, digest, storedEngine]);
  const available = stored?.id === selected && stored.digest === digest ? stored : undefined;
  const model = imported ?? available?.pack;
  const engine = model?.engine ?? storedEngine;
  const spine = engine === "spine";
  const engineLabel = engine ? EXTERNAL_PORTRAIT_ENGINE_LABELS[engine] : "";
  const format = model?.engine === "spine"
    ? `Spine ${model.version} · 已找到骨架、图集和 ${model.textures.size} 张贴图`
    : model ? `已找到全部 ${model.files.size} 个模型文件` : "";
  const fallbackAsset = bodies.find(asset => idOf(asset) === fallbackId) ?? selection;
  const loadedPoster = usePoster(reader, fallbackAsset), poster = loadedPoster?.poster;
  const preview = useExternalPortrait(model && poster && !picker ? {
    source: model, engine: model.engine, width: poster.width, height: poster.height, performance: trial.performance, replay: trial.replay, paused: staticView,
  } : undefined, canvas);
  const matching = JSON.stringify(performance) === JSON.stringify(trial.performance);
  const parameter = preview.parameters?.find(row => row.id === performance.parameter);
  const mappingError = model?.engine === "live2d" ? live2dMappingError(model, performance)
    : spine && preview.spine ? spineMappingError(preview.spine, performance) : "";
  const motions = model?.engine === "live2d" ? model.motions : (preview.spine?.motions ?? []).map(name => ({ id: name, label: name }));
  const looks = model?.engine === "live2d" ? model.expressions.map(expression => ({ id: expression.Name, label: expression.Name }))
    : (preview.spine?.skins ?? []).map(name => ({ id: name, label: name }));
  const mix = performance.mixMilliseconds ?? 150;
  const parametersValid = spine ? Number.isInteger(mix) && mix >= 0 && mix <= 1000
    : !performance.parameter || !!parameter && Number.isFinite(performance.parameterValue)
      && performance.parameterValue >= parameter.min && performance.parameterValue <= parameter.max;
  const ready = !!validBodyId && !!name.trim() && !!poster && !!model && !busy && matching && preview.status === "ready" && !mappingError && parametersValid;
  const status = issue || mappingError || loadedPoster?.error || (spine && !parametersValid ? "动作过渡请输入 0 至 1000 毫秒的整数。" : "") || (model ? preview.message
    || (preview.status === "ready" ? matching ? "模型已通过静音试看。" : "参数已修改。试看更新后即可保存。" : "正在准备静音试看…")
    : available?.error || (selected ? digest ? "正在读取已保存模型…" : "模型素材已移除。请重新导入 ZIP。" : "请先选择模型 ZIP。"));
  function choose(next: string) {
    const asset = entries.find(row => idOf(row) === next), value = asset && externalPortraitOf(asset);
    if (!asset || !value) return;
    setSelected(next); setImported(undefined); setIssue(""); setStaticView(false);
    setName(nameOf(asset)); setFallbackId(value.fallbackAssetId); setPerformance(value.performance);
    setTrial(current => ({ performance: value.performance, replay: current.replay + 1 }));
    setScope(next === readBinding(sceneId) ? "scene" : next === readBinding() ? "default" : line ? "line" : "library");
  }
  async function importZip(file: File) {
    setBusy("read"); setIssue("");
    try {
      const pack = readExternalModelPackage(await readAssetFile(file, { maxBytes: EXTERNAL_PORTRAIT_MAX_BYTES }));
      const defaults = pack.engine === "live2d"
        ? { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, idle: pack.motions.find(row => /^idle\s/iu.test(row.label))?.id ?? "" }
        : { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, skin: "", mixMilliseconds: 150 };
      setSelected(""); setImported(pack); setName(pack.name.slice(0, 80)); setPerformance(defaults); setStaticView(false);
      setScope(line ? "line" : "library");
      setTrial(current => ({ performance: defaults, replay: current.replay + 1 }));
    } catch (error) { setIssue((error as Error).message); }
    finally { setBusy(""); }
  }
  const patch = (change: Partial<Pick<ExternalPortraitPerformance, "idle" | "entry" | "expression" | "parameter" | "parameterValue" | "skin" | "mixMilliseconds">>) => {
    setPerformance(current => ({ ...current, ...change })); setIssue("");
  };
  const tryMotion = () => { setStaticView(false); setTrial(current => ({ performance, replay: current.replay + 1 })); };
  const closePicker = () => {
    setPicker(undefined);
    requestAnimationFrame(() => pickerEntry.current?.focus({ preventScroll: true }));
  };
  async function save() {
    if (!ready || !poster || !model) return;
    setBusy("save"); setIssue("");
    try {
      await onSave({ engine: model.engine, assetId: selected, bodyAssetId: validBodyId, fallbackAssetId: poster.assetId, modelAssetId: saved?.modelAssetId ?? "",
        archive: imported ? packModelFiles(imported) : undefined,
        poster: poster.file, width: poster.width, height: poster.height, performance, scope, sceneId, name: name.trim(), modelName: model.name });
    } catch (error) { setIssue((error as Error).message); setBusy(""); }
  }
  return <WorkspaceDialog title="外部动态立绘" location={location} className="external-portrait-dialog" blocked={!!busy}
    initialFocusLabel="选择模型 ZIP" onClose={onClose}>
    <nav aria-label="外部动态立绘工作区" className="external-portrait-tabs">
      <button type="button" aria-pressed={pane === "settings"} onClick={() => setPane("settings")}>模型设置</button>
      <button type="button" aria-pressed={pane === "preview"} onClick={() => setPane("preview")}>舞台试看</button>
    </nav>
    <div className="external-portrait-body" data-pane={pane}>
      <div className="external-portrait-settings">
        <section aria-label={engineLabel ? `${engineLabel} 模型` : "模型文件"} className="external-portrait-card">
          <div className="external-portrait-card-heading"><h3><StudioIcon name="characters" />{engineLabel ? `${engineLabel} 模型` : "模型文件"}</h3>
            <button type="button" aria-label="选择模型 ZIP" disabled={!!busy || !validBodyId} onClick={() => input.current?.click()}>
              {model ? "导入另一份 ZIP" : "选择模型 ZIP"}
            </button>
            <input ref={input} type="file" hidden accept=".zip,application/zip" aria-label="模型 ZIP 文件" onChange={event => {
              const file = event.target.files?.[0]; event.target.value = ""; if (file) void importZip(file);
            }} />
          </div>
          {entries.length > 0 && <label>已保存的立绘<select aria-label="已保存的立绘" value={selected} disabled={!!busy} onChange={event => choose(event.target.value)}>
            <option value="" disabled>新模型</option>{entries.map(asset => <option key={idOf(asset)} value={idOf(asset)}>{nameOf(asset)}</option>)}
          </select></label>}
          {model ? <><label>立绘名称<input value={name} maxLength={80} onChange={event => setName(event.target.value)} disabled={!!busy} /></label>
            <small className="external-portrait-complete">{format}</small>
            {spine && <small><a className="external-portrait-license" href="https://en.esotericsoftware.com/licenses/Spine-Runtimes-License-Agreement.pdf" target="_blank" rel="noreferrer">Spine 运行时许可</a></small>}</>
            : <small>{validBodyId ? "选择 Live2D 或 Spine 4.2 的运行时文件 ZIP，保留骨架或模型入口、图集和贴图的原有层级。" : "请先为舞台角色选择一张 PNG、JPEG 或 WebP 静态底图。"}</small>}
          <div role={issue ? "alert" : "status"} className="external-portrait-note">{busy === "read" ? "正在检查模型文件…" : status}</div>
        </section>
        <section aria-label={spine ? "动作与换装" : "动作与表情"} className="external-portrait-card external-portrait-actions">
          <div className="external-portrait-card-heading external-portrait-action-heading">
            <h3><StudioIcon name="director" />{spine ? "动作与换装" : "动作与表情"}</h3>
            <button type="button" ref={pickerEntry} aria-haspopup="dialog" disabled={!!busy || !model || !poster || !motions.length && !looks.length}
              onClick={() => setPicker({ motions, looks })}>打开模型试选</button>
          </div>
          {([["idle", "待机动作", spine ? "保持初始姿势" : "模型自然待机"], ["entry", "登场或本句动作", "不播放"]] as const).map(([key, label, empty]) =>
            <label key={key}>{label}<select aria-label={label} disabled={!motions.length || !!busy} value={performance[key]} onChange={event => patch({ [key]: event.target.value })}>
              <option value="">{empty}</option>{motions.map(motion => <option key={motion.id} value={motion.id}>{motion.label}</option>)}
            </select></label>)}
          {spine ? <>
            <label>皮肤<select aria-label="皮肤" disabled={!preview.spine?.skins.length || !!busy} value={performance.skin ?? ""} onChange={event => patch({ skin: event.target.value })}>
              <option value="">模型默认</option>{preview.spine?.skins.map(skin => <option key={skin} value={skin}>{skin}</option>)}
            </select></label>
            <label>动作过渡（ms）<input aria-label="动作过渡（ms）" title="从登场或本句动作接回待机时使用" type="number" step="1" min="0" max="1000"
              disabled={!!busy} value={Number.isNaN(mix) ? "" : mix}
              onChange={event => patch({ mixMilliseconds: event.target.valueAsNumber })} /></label>
          </> : <>
          <label>表情<select aria-label="表情" disabled={model?.engine !== "live2d" || !model.expressions.length || !!busy} value={performance.expression} onChange={event => patch({ expression: event.target.value })}>
            <option value="">模型默认</option>{model?.engine === "live2d" && model.expressions.map(expression => <option key={expression.Name} value={expression.Name}>{expression.Name}</option>)}
          </select></label>
          <details><summary>固定一个模型参数</summary>
            <label>模型参数<select aria-label="模型参数" disabled={!preview.parameters?.length || !!busy} value={performance.parameter} onChange={event => {
              const value = preview.parameters?.find(row => row.id === event.target.value);
              patch({ parameter: value?.id ?? "", parameterValue: value?.initial ?? 0 });
            }}>
              <option value="">沿用模型动作</option>{preview.parameters?.map(row => <option key={row.id} value={row.id}>{row.id}</option>)}
            </select></label>
            {parameter && <label>参数值（{parameter.min} 至 {parameter.max}）<input aria-label="模型参数值" type="number" step="any"
              min={parameter.min} max={parameter.max} value={Number.isNaN(performance.parameterValue) ? "" : performance.parameterValue} disabled={!!busy}
              onChange={event => patch({ parameterValue: event.target.valueAsNumber })} /></label>}
          </details>
          </>}
          <button className="external-portrait-mobile-try" type="button" disabled={!model || !!busy || !parametersValid || !!mappingError} onClick={() => { tryMotion(); setPane("preview"); }}>静音试动作</button>
        </section>
        <section aria-label="应用范围与替代图" className="external-portrait-card">
          <h3><StudioIcon name="story" />应用范围与替代图</h3>
          <label>应用范围<select aria-label="应用范围" value={scope} disabled={!!busy} onChange={event => setScope(event.target.value as Scope)}>
            {line && <option value="line">只在本句使用</option>}
            <option value="scene">用于本幕的相同底图</option><option value="default">设为相同底图的默认外观</option><option value="library">仅存到素材库</option>
          </select></label>
          <label>静态替代图<select aria-label="静态替代图素材" value={fallbackAsset ? idOf(fallbackAsset) : ""} disabled={!!busy} onChange={event => setFallbackId(event.target.value)}>
            {!fallbackAsset && <option value="">请选择替代图</option>}{bodies.map(asset => <option key={idOf(asset)} value={idOf(asset)}>{nameOf(asset)}</option>)}
            {fallbackAsset && !bodies.includes(fallbackAsset) && <option value={idOf(fallbackAsset)}>沿用已保存的替代图</option>}
          </select></label>
          <small>{scope === "line" ? "这句结束后恢复上一套立绘。" : "此前设定的范围保留，可在立绘列表继续取用。"}运行时不可用时，正式游戏会显示静态替代图。</small>
        </section>
      </div>
      <section aria-label="舞台试看" className="external-portrait-preview">
        <div className="external-portrait-preview-heading"><h3>舞台试看</h3><small>静音 · {staticView || preview.status !== "ready" ? "静态替代图" : engineLabel}</small></div>
        <div className="external-portrait-stage">
          {poster && <img src={poster.url} alt="静态替代图" hidden={!staticView && preview.status === "ready"} />}
          <canvas ref={canvas} aria-label={`${engineLabel || "动态立绘"} 模型试看`} role="img" hidden={staticView || preview.status !== "ready"}
            data-external-portrait={preview.status === "ready" ? engine : undefined} />
        </div>
        <div className="external-portrait-preview-actions">
          <button type="button" disabled={!model || !!busy || !parametersValid || !!mappingError} onClick={tryMotion}>静音试动作</button>
          <button type="button" disabled={!poster || !model || !!busy} aria-pressed={staticView} onClick={() => setStaticView(value => !value)}>{staticView ? "返回动态试看" : "看静态替代图"}</button>
          {line && <span className="external-portrait-line">{line}</span>}
        </div>
      </section>
    </div>
    <footer className="external-portrait-footer">
      <small>{scope === "line" ? "保存后回到本句，确认舞台画面再应用到剧情。" : "关闭前可以试动作和替代图。"}</small>
      <button type="button" className="studio-primary" disabled={!ready} onClick={() => void save()}>
        {busy === "save" ? "正在保存…" : scope === "library" ? "保存立绘" : scope === "line" ? "保存并预览本句" : "保存并使用"}
      </button>
    </footer>
    {picker && model && poster && <ModelActionPicker model={model} poster={poster} original={performance} motions={picker.motions} looks={picker.looks}
      onClose={closePicker} onAdopt={next => {
        setPerformance(next); setStaticView(false); setIssue("");
        setTrial(current => ({ performance: next, replay: current.replay + 1 }));
        closePicker();
      }}/>}
  </WorkspaceDialog>;
}
