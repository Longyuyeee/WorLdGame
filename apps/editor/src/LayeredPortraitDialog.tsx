import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
  isLayeredPortrait, isPortraitMouthMarks, isPortraitPerformance, layeredPortraitBindings, layeredPortraitOf, PORTRAIT_LAYER_LIMIT, PORTRAIT_LAYER_ROLES, portraitLayerSource, portraitMouthCues,
  type CanonicalProject, type JsonObject, type LayeredPortrait, type PortraitLayer, type PortraitLayerRole, type PortraitMouthMark,
} from "@world-studio/project-domain";
import type { BlobDigest } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import { drawLayeredPortrait, portraitCanvasSize, portraitLayerBox } from "./layered-portrait-renderer";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { LayeredPerformancePanel } from "./LayeredPerformancePanel";
import { PortraitMouthTimelineDialog } from "./PortraitMouthTimelineDialog";
import { PortraitFacePreviewControls, usePortraitFacePreview, type PortraitLine } from "./portrait-face-preview";
import { usePortraitVoiceReference } from "./portrait-voice-reference";
import "./styles/layered-portrait.css";

export interface LayeredPortraitSave {
  readonly file: File;
  readonly name: string;
  readonly portrait: LayeredPortrait;
  readonly assetId: string;
  readonly asDefault: boolean;
  readonly sceneId: string;
  readonly inScene: boolean;
  readonly line?: { readonly textId: string; readonly marks: readonly PortraitMouthMark[] | undefined };
}

const assetId = (asset: JsonObject) => String(asset.assetId ?? asset.id);
const assetName = (asset: JsonObject) => String(asset.displayName ?? assetId(asset));
const imageSource = (asset: JsonObject) => asset.source as { digest: BlobDigest; mimeType: string };
const layer = (body: string): PortraitLayer =>
  ({ layerId: "body", role: "body", assetId: body, x: 50, y: 50, width: 100, anchorX: 50, anchorY: 50, opacity: 100, visible: true });
const blank = (body: string): LayeredPortrait => ({ schemaVersion: 1, bodyAssetId: body, layers: [layer(body)] });
const clamp = (n: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, n)) * 10) / 10;
const numberFields = [
  ["x", "横向位置", -100, 200], ["y", "纵向位置", -100, 200], ["width", "图片宽度", 1, 240],
  ["anchorX", "横向绑定点", 0, 100], ["anchorY", "纵向绑定点", 0, 100], ["opacity", "不透明度", 0, 100],
] as const;
type LayerPatch = Partial<Pick<PortraitLayer, (typeof numberFields)[number][0] | "role" | "assetId" | "visible">>;

function usePortraitImages(reader: AssetLibraryReader | null, sourceKey: string) {
  const [state, setState] = useState<{ key: string; reader: AssetLibraryReader | null; images: Map<string, ImageBitmap>; error: string }>();
  useEffect(() => {
    let cancelled = false;
    const images = new Map<string, ImageBitmap>();
    const sources = JSON.parse(sourceKey) as [string, string, BlobDigest, string][];
    let pixels = 0;
    void (async () => {
      try {
        for (const [id, name, digest, mimeType] of sources) {
          const bytes = await reader?.read(digest);
          if (cancelled) return;
          if (!bytes) throw Error(`找不到「${name}」的文件，请重新导入或替换图片。`);
          const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: mimeType }))
            .catch(() => { throw Error(`无法解码「${name}」，请选择可用的 PNG、JPEG 或 WebP。`); });
          if (cancelled) { image.close(); return; }
          pixels += image.width * image.height;
          if (pixels > 24_000_000) {
            image.close();
            throw Error("本次图层合计超过 2400 万像素，请换成较小的图片。");
          }
          images.set(id, image);
        }
        setState({ key: sourceKey, reader, images, error: "" });
      } catch (failure) {
        if (!cancelled) setState({ key: sourceKey, reader, images, error: (failure as Error).message });
      }
    })();
    return () => { cancelled = true; images.forEach(image => image.close()); };
  }, [reader, sourceKey]);
  return state?.key === sourceKey && state.reader === reader ? state : undefined;
}

export function LayeredPortraitDialog({ project, reader, initialAssetId, sceneId, location, lineAvailable, line, initialTask = "layers", onImport, onSave, onUse, onClose }: {
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader | null;
  readonly initialAssetId: string;
  readonly sceneId: string;
  readonly location: string;
  readonly lineAvailable: boolean;
  readonly line?: PortraitLine | undefined;
  readonly initialTask?: "layers" | "performance";
  readonly onImport: (file: File) => Promise<string>;
  readonly onSave: (value: LayeredPortraitSave, useLine: boolean) => Promise<void>;
  readonly onUse?: (assetId: string, fadeMs?: number) => void;
  readonly onClose: () => void;
}) {
  const sources = project.assets.assets.filter(portraitLayerSource);
  const saved = project.assets.assets.flatMap(asset => {
    const portrait = layeredPortraitOf(asset);
    return portrait ? [{ asset, portrait }] : [];
  });
  const bindings = useMemo(() => layeredPortraitBindings(project), [project.assets, project.characters, project.scenes]);
  const binding = (body: string, scene?: string) => bindings.find(row => row.bodyAssetId === body && row.sceneId === scene)?.assetId;
  const preferred = (body: string) => binding(body, sceneId) ?? binding(body);
  const cues = useMemo(() => portraitMouthCues(project), [project.characters]);
  const lineMarks = (id: string) => cues.find(cue => cue.sceneId === sceneId && cue.textId === line?.textId && cue.portraitAssetId === id)?.marks;
  const initial = saved.find(row => assetId(row.asset) === initialAssetId)
    ?? saved.find(row => assetId(row.asset) === preferred(initialAssetId));
  const initialBody = initial?.portrait.bodyAssetId ?? (sources.some(row => assetId(row) === initialAssetId) ? initialAssetId : "");
  const [selectedPreset, setSelectedPreset] = useState(initial ? assetId(initial.asset) : "");
  const [draft, setDraft] = useState(initial?.portrait ?? blank(initialBody));
  const [name, setName] = useState(initial ? assetName(initial.asset) : "");
  const [asDefault, setAsDefault] = useState(!!initial && binding(initialBody) === assetId(initial.asset));
  const [inScene, setInScene] = useState(!!initial && binding(initialBody, sceneId) === assetId(initial.asset));
  const [selected, setSelected] = useState(initial?.portrait.layers.at(-1)?.layerId ?? "body");
  const [pane, setPane] = useState<"layers" | "preview">("layers");
  const [task, setTask] = useState(initialTask);
  const [marks, setMarks] = useState(() => initial ? lineMarks(assetId(initial.asset)) : undefined);
  const [editingMouth, setEditingMouth] = useState(false);
  const mouthReturn = useRef<HTMLButtonElement | null>(null);
  const [original, setOriginal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const draftStart = useRef(JSON.stringify([draft, name, asDefault, inScene, marks]));
  const dirty = JSON.stringify([draft, name, asDefault, inScene, marks]) !== draftStart.current;
  const canvas = useRef<HTMLCanvasElement>(null);
  const display = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ row: PortraitLayer; x: number; y: number; w: number; h: number; layerWidth: number; layerHeight: number; anchor: boolean } | undefined>(undefined);
  const activeIndex = draft.layers.findIndex(row => row.layerId === selected);
  const active = draft.layers[activeIndex];
  const byId = new Map(sources.map(row => [assetId(row), row]));
  const sourceIds = [...new Set([...draft.layers.map(row => row.assetId),
    draft.performance?.blink?.imageAssetId, draft.performance?.mouth?.imageAssetId].filter((id): id is string => !!id))].sort();
  const missing = sourceIds.filter(id => !byId.has(id));
  const sourceKey = JSON.stringify(sourceIds.flatMap(id => {
    const asset = byId.get(id);
    return asset ? [[id, assetName(asset), imageSource(asset).digest, imageSource(asset).mimeType]] : [];
  }));
  const loaded = usePortraitImages(reader, sourceKey);
  const body = loaded?.images.get(draft.bodyAssetId);
  const size = body ? portraitCanvasSize(body) : null;
  const activeImage = active && loaded?.images.get(active.assetId);
  const box = active && activeImage && size ? portraitLayerBox(active, size, activeImage) : null;
  const voice = usePortraitVoiceReference(project, reader, sceneId, line?.textId,
    task === "performance" && draft.performance?.mouth?.source === "voice" && draft.performance.mouth.speakerId === line?.speakerId);
  const facePreview = usePortraitFacePreview(task === "performance" && !editingMouth, draft.performance, marks, line, voice);
  useEffect(() => {
    if (loaded && canvas.current) drawLayeredPortrait(canvas.current, draft, loaded.images, original, { blink: facePreview.blink, mouth: facePreview.mouth });
  }, [draft, original, loaded, facePreview.blink, facePreview.mouth]);

  const update = (id: string, patch: LayerPatch) => {
    setDraft(current => ({ ...current, layers: current.layers.map(row => row.layerId === id ? { ...row, ...patch } : row) }));
    setNotice("");
  };
  function openPreset(id: string, bodyId: string) {
    const row = saved.find(item => assetId(item.asset) === id);
    const next = row?.portrait ?? blank(bodyId), nextName = row ? assetName(row.asset) : "";
    const nextDefault = !!row && binding(next.bodyAssetId) === id;
    const nextInScene = !!row && binding(next.bodyAssetId, sceneId) === id;
    setSelectedPreset(id);
    setDraft(next);
    setName(nextName);
    setAsDefault(nextDefault);
    setInScene(nextInScene);
    const nextMarks = lineMarks(id);
    setMarks(nextMarks);
    setSelected(next.layers.at(-1)!.layerId);
    setNotice("");
    setOriginal(false);
    draftStart.current = JSON.stringify([next, nextName, nextDefault, nextInScene, nextMarks]);
  }
  function duplicate() {
    setSelectedPreset("");
    setName("");
    setAsDefault(false);
    setInScene(false);
    setMarks(undefined);
    setNotice("");
    draftStart.current = JSON.stringify([draft, "", false, false, undefined]);
  }
  function add() {
    const id = `layer_${crypto.randomUUID().replaceAll("-", "")}`;
    setDraft(current => ({ ...current, layers: [...current.layers, { ...layer(""), layerId: id, role: "expression" }] }));
    setSelected(id);
    setOriginal(false);
  }
  function move(delta: number) {
    const layers = [...draft.layers];
    [layers[activeIndex], layers[activeIndex + delta]] = [layers[activeIndex + delta]!, layers[activeIndex]!];
    setDraft({ ...draft, layers });
  }
  async function importImage(file: File, channel?: "blink" | "mouth") {
    if (!/\.(png|jpe?g|webp)$/iu.test(file.name)) { setNotice("请选择 PNG、JPEG 或 WebP 图片。"); return; }
    setBusy(true);
    setNotice("");
    try {
      const id = await onImport(file);
      if (channel) {
        const performance = draft.performance;
        if (channel === "blink" && performance?.blink) setDraft({ ...draft, performance: { ...performance, blink: { ...performance.blink, imageAssetId: id } } });
        if (channel === "mouth" && performance?.mouth) setDraft({ ...draft, performance: { ...performance, mouth: { ...performance.mouth, imageAssetId: id } } });
      } else if (!draft.bodyAssetId) openPreset("", id);
      else if (active && active.role !== "body" && !active.assetId) update(active.layerId, { assetId: id });
      else {
        const layerId = `layer_${crypto.randomUUID().replaceAll("-", "")}`;
        setDraft(current => ({ ...current, layers: [...current.layers, { ...layer(id), layerId, role: "expression" }] }));
        setSelected(layerId);
      }
    } catch (failure) {
      setNotice((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const ready = !!size && !!loaded && !loaded.error && !missing.length && !!name.trim() && isLayeredPortrait(draft)
    && draft.layers.some(row => row.visible && row.opacity > 0)
    && (!marks || draft.performance?.mouth?.speakerId === line?.speakerId && isPortraitMouthMarks(marks));
  async function save(useLine: boolean) {
    if (!ready || !loaded || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const output = document.createElement("canvas");
      drawLayeredPortrait(output, draft, loaded.images, false);
      const data = await new Promise<Blob | null>(resolve => output.toBlob(resolve, "image/png"));
      if (!data) throw Error("无法生成表情图片，请减小素材尺寸后重试。");
      const cleanName = name.trim();
      await onSave({ file: new File([data], "portrait.png", { type: "image/png" }), portrait: draft, name: cleanName,
        assetId: selectedPreset, asDefault, sceneId, inScene, ...(line ? { line: { textId: line.textId, marks } } : {}) }, useLine);
    } catch (failure) {
      setNotice((failure as Error).message);
      setBusy(false);
    }
  }
  function beginDrag(event: PointerEvent<HTMLElement>, anchor: boolean) {
    if (event.button !== 0 || !active || !box || !size || !display.current || busy) return;
    const bounds = display.current.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    drag.current = { row: active, x: event.clientX, y: event.clientY, w: bounds.width, h: bounds.height, layerWidth: box.width / size.width, layerHeight: box.height / size.height, anchor };
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function dragLayer(event: PointerEvent<HTMLElement>) {
    const start = drag.current;
    if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const x = (event.clientX - start.x) * 100 / start.w, y = (event.clientY - start.y) * 100 / start.h;
    if (!start.anchor) {
      update(start.row.layerId, { x: clamp(start.row.x + x, -100, 200), y: clamp(start.row.y + y, -100, 200) });
      return;
    }
    const anchorX = clamp(start.row.anchorX + x / start.layerWidth, 0, 100);
    const anchorY = clamp(start.row.anchorY + y / start.layerHeight, 0, 100);
    update(start.row.layerId, {
      anchorX, anchorY, x: clamp(start.row.x + (anchorX - start.row.anchorX) * start.layerWidth, -100, 200),
      y: clamp(start.row.y + (anchorY - start.row.anchorY) * start.layerHeight, -100, 200),
    });
  }
  const needsFaceSetup = draft.performance && !isPortraitPerformance(draft.performance, draft.layers);
  const status = notice || (missing.length ? "有图层图片已移除，请替换后再保存。" : loaded?.error)
    || (draft.bodyAssetId && !loaded ? "正在读取图层图片…" : "")
    || (needsFaceSetup ? "请完成动态图层、说话角色及时间设置，或关闭未完成的项目。" : "")
    || (marks && draft.performance?.mouth?.speakerId !== line?.speakerId ? "本句手动口型需要对应当前说话角色。" : "");
  const canImport = !busy && (!draft.bodyAssetId || draft.layers.length < PORTRAIT_LAYER_LIMIT || !!active && !active.assetId);
  const canReuse = !!selectedPreset && !dirty;
  const canPreviewMarks = !!size && !!loaded && !loaded.error && !missing.length && !!draft.performance?.mouth
    && loaded.images.has(draft.performance.mouth.imageAssetId);
  const closeMouthTimeline = () => {
    setEditingMouth(false);
    requestAnimationFrame(() => mouthReturn.current?.focus({ preventScroll: true }));
  };

  return <WorkspaceDialog title="分层立绘" location={location} className="layered-portrait-dialog" blocked={busy}
    initialFocusLabel={initialTask === "performance" ? "启用自动眨眼" : "身体底图"} onClose={onClose}>
    <nav className="portrait-rig-tabs" aria-label="分层立绘工作区">
      <button type="button" aria-pressed={pane !== "preview" && task === "layers"} onClick={() => { setTask("layers"); setPane("layers"); }}>图层构图</button>
      <button type="button" aria-pressed={pane !== "preview" && task === "performance"} onClick={() => { setTask("performance"); setPane("layers"); setOriginal(false); }}>动态表演</button>
      <button type="button" className="portrait-rig-mobile-preview" aria-pressed={pane === "preview"} onClick={() => setPane("preview")}>合成预览</button>
    </nav>
    <div className="portrait-rig-workspace" data-pane={pane}>
      <section className="portrait-rig-controls" aria-label="图层与参数" hidden={task !== "layers"}>
        <label>身体底图<select aria-label="身体底图" value={draft.bodyAssetId} disabled={busy || dirty} onChange={event => openPreset(preferred(event.target.value) ?? "", event.target.value)}>
          <option value="">选择立绘素材</option>
          {missing.includes(draft.bodyAssetId) && <option value={draft.bodyAssetId}>身体图片缺失</option>}
          {sources.map(row => <option key={assetId(row)} value={assetId(row)}>{assetName(row)}</option>)}
        </select></label>
        <div className="portrait-rig-row">
          <label>编辑表情<select aria-label="编辑表情" value={selectedPreset} disabled={busy || dirty || !draft.bodyAssetId} onChange={event => openPreset(event.target.value, draft.bodyAssetId)}>
            <option value="">新表情</option>
            {saved.filter(row => row.portrait.bodyAssetId === draft.bodyAssetId).map(({ asset }) => <option key={assetId(asset)} value={assetId(asset)}>{assetName(asset)}{binding(draft.bodyAssetId) === assetId(asset) ? " · 默认" : ""}{binding(draft.bodyAssetId, sceneId) === assetId(asset) ? " · 本幕" : ""}</option>)}
          </select></label>
          {dirty ? <button type="button" disabled={busy} onClick={() => openPreset(selectedPreset, draft.bodyAssetId)}>放弃改动</button>
            : <button type="button" disabled={busy || !selectedPreset} onClick={duplicate}>复制为新表情</button>}
        </div>
        <label>表情名称<input aria-label="表情名称" placeholder="例如：轻轻微笑" maxLength={48} disabled={busy} value={name} onChange={event => setName(event.target.value)}/></label>
        <div className="portrait-rig-actions">
          <button type="button" disabled={busy || !draft.bodyAssetId || draft.layers.length >= PORTRAIT_LAYER_LIMIT} onClick={add}><StudioIcon name="plus"/>新增图层</button>
          <button type="button" disabled={!canImport} onClick={() => input.current?.click()}><StudioIcon name="import"/>导入图层图片</button>
          <input ref={input} type="file" hidden aria-label="图层图片文件" accept=".png,.jpg,.jpeg,.webp" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file && canImport) void importImage(file);
          }}/>
        </div>
        {draft.bodyAssetId && <ol className="portrait-rig-layers" aria-label="立绘图层，从上到下">
          {[...draft.layers].reverse().map(row => <li key={row.layerId}>
            <button type="button" aria-pressed={row.layerId === selected} disabled={busy} aria-label={`选择${PORTRAIT_LAYER_ROLES[row.role]}图层：${assetName(byId.get(row.assetId) ?? { assetId: "待选图片" })}`} onClick={() => setSelected(row.layerId)}>
              <b>{PORTRAIT_LAYER_ROLES[row.role]}</b><span>{byId.has(row.assetId) ? assetName(byId.get(row.assetId)!) : "待选图片"}</span>{!row.visible && <small>隐藏</small>}
            </button>
          </li>)}
        </ol>}
        {active && draft.bodyAssetId && <section className="portrait-layer-inspector" aria-label="所选图层参数">
          <div className="portrait-rig-row"><strong>图层位置与绑定点</strong><button type="button" aria-label="上移所选图层" disabled={busy || activeIndex === draft.layers.length - 1} onClick={() => move(1)}>↑</button>
            <button type="button" aria-label="下移所选图层" disabled={busy || activeIndex === 0} onClick={() => move(-1)}>↓</button></div>
          {active.role !== "body" && <div className="portrait-rig-fields">
            <label>图层用途<select aria-label="图层用途" value={active.role} disabled={busy} onChange={event => update(active.layerId, { role: event.target.value as PortraitLayerRole })}>
              {Object.entries(PORTRAIT_LAYER_ROLES).filter(([id]) => id !== "body").map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select></label>
            <label>图层图片<select aria-label="图层图片" value={active.assetId} disabled={busy} onChange={event => update(active.layerId, { assetId: event.target.value })}>
              <option value="">选择立绘图片</option>
              {missing.includes(active.assetId) && <option value={active.assetId}>图片已移除</option>}
              {sources.map(row => <option key={assetId(row)} value={assetId(row)}>{assetName(row)}</option>)}
            </select></label>
          </div>}
          <div className="portrait-rig-numbers">
            {numberFields.map(([key, label, min, max]) => <PortraitNumber key={`${active.layerId}:${key}`} label={label} min={min} max={max} value={active[key]} disabled={busy} onChange={value => update(active.layerId, { [key]: value })}/>)}
          </div>
          <div className="portrait-rig-row"><label className="portrait-rig-check"><input type="checkbox" checked={active.visible} disabled={busy} onChange={event => update(active.layerId, { visible: event.target.checked })}/>显示图层</label>
            {active.role !== "body" && <button type="button" disabled={busy} onClick={() => {
              setDraft({ ...draft, layers: draft.layers.filter(row => row.layerId !== active.layerId) });
              setSelected(draft.layers[Math.max(0, activeIndex - 1)]?.layerId === active.layerId ? "body" : draft.layers[Math.max(0, activeIndex - 1)]!.layerId);
            }}>移除图层</button>}
          </div>
        </section>}
      </section>
      {task === "performance" && <section className="portrait-rig-controls" aria-label="动态表演参数">
        <fieldset className="portrait-performance-fields" disabled={busy}>
          <LayeredPerformancePanel performance={draft.performance} layers={draft.layers} sources={sources} characters={project.characters.characters}
            lineSpeaker={line?.speakerId} marks={marks} canPreviewMarks={canPreviewMarks}
            onEditMarks={event => { mouthReturn.current = event.currentTarget; facePreview.setPlaying(false); setEditingMouth(true); }} onClearMarks={() => setMarks(undefined)}
            onPerformance={performance => setDraft(current => ({ ...current, performance }))}
            onImport={(file, channel) => void importImage(file, channel)}/>
        </fieldset>
      </section>}
      <section className="portrait-rig-preview" aria-label="合成预览">
        {task === "performance" ? <PortraitFacePreviewControls placement="tools" preview={facePreview} available={!!body} marks={marks}/>
          : <div className="portrait-rig-row"><div><strong>{original ? "身体原图" : "合成预览"}</strong><p>拖动图层框可移动，拖动圆点可调整绑定点。</p></div><button type="button" disabled={!body} aria-pressed={original} onClick={() => setOriginal(value => !value)}>{original ? "返回合成" : "对比原图"}</button></div>}
        <div className="portrait-rig-display">
          {size ? <div ref={display} className="portrait-rig-canvas" style={{ "--portrait-ratio": size.width / size.height } as CSSProperties}>
            <canvas ref={canvas} role="img" aria-label={original ? "身体原图" : "立绘合成结果"} data-portrait-blink={facePreview.blink} data-portrait-mouth={facePreview.mouth}/>
            {task === "layers" && !original && active && active.visible && box && <div className="portrait-rig-outline"
              style={{ left: `${100 * box.x / size.width}%`, top: `${100 * box.y / size.height}%`, width: `${100 * box.width / size.width}%`, height: `${100 * box.height / size.height}%` }}
              onPointerDown={event => beginDrag(event, false)} onPointerMove={dragLayer} onLostPointerCapture={() => { drag.current = undefined; }}>
              <span className="portrait-rig-anchor" style={{ left: `${active.anchorX}%`, top: `${active.anchorY}%` }}
                onPointerDown={event => beginDrag(event, true)} onPointerMove={event => { event.stopPropagation(); dragLayer(event); }} onLostPointerCapture={() => { drag.current = undefined; }}/>
            </div>}
          </div> : <p>{draft.bodyAssetId ? "正在准备身体底图" : "选择或导入身体底图，即可预览。"}</p>}
        </div>
        {task === "performance" && <PortraitFacePreviewControls placement="track" preview={facePreview} available={!!body} marks={marks}/>}
      </section>
    </div>
    <p className="portrait-rig-status" role="status">{status}</p>
    <footer>
      <div className="portrait-rig-scope" role="group" aria-label="外观应用范围">
        <label className="portrait-rig-check"><input type="checkbox" aria-label="设为身体底图默认外观" checked={asDefault} disabled={busy || !draft.bodyAssetId} onChange={event => setAsDefault(event.target.checked)}/>身体底图默认外观</label>
        <label className="portrait-rig-check"><input type="checkbox" aria-label="设为本幕外观" checked={inScene} disabled={busy || !draft.bodyAssetId} onChange={event => setInScene(event.target.checked)}/>本幕外观</label>
      </div>
      <button type="button" disabled={!ready || busy} onClick={() => void save(false)}>{canReuse ? "重新合成" : "保存表情"}</button>
      {lineAvailable && onUse && <button type="button" className="studio-primary" disabled={busy || !canReuse && !ready}
        onClick={() => canReuse ? onUse(selectedPreset, draft.performance?.fadeMs) : void save(true)}>{canReuse ? "用于这句" : "保存并试用这句"}</button>}
    </footer>
    {editingMouth && line && size && loaded && <PortraitMouthTimelineDialog voice={voice} portrait={draft} images={loaded.images}
      ratio={size.width / size.height} line={line} location={name.trim() || location} initial={marks} onClose={closeMouthTimeline} onApply={next => {
        setMarks(next); facePreview.setMode("line"); facePreview.setTime(0); closeMouthTimeline();
      }}/>}
  </WorkspaceDialog>;
}

function PortraitNumber({ label, min, max, value, disabled, onChange }: {
  label: string; min: number; max: number; value: number; disabled: boolean; onChange: (value: number) => void;
}) {
  const [typed, setTyped] = useState<string>();
  return <label>{label} %<input aria-label={label} type="number" min={min} max={max} step="0.1" value={typed ?? value} disabled={disabled}
    onChange={event => {
      setTyped(event.currentTarget.value);
      const number = event.currentTarget.valueAsNumber;
      if (Number.isFinite(number)) onChange(clamp(number, min, max));
    }} onBlur={() => setTyped(undefined)} /></label>;
}
