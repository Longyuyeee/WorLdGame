import { useEffect, useState } from "react";
import {
  isSharedItemInspection,
  isSharedItemInspectionBox,
  isSharedItemInspectionFlag,
  isSharedItemInspectionMode,
  isSharedItemInspectionViews,
  isSharedItemInspectionZoom,
  defaultSharedItemInspectionBoard,
  defaultSharedItemInspectionBox,
  itemInspectionBoxFaces,
  ITEM_INSPECTION_MODEL_MIME,
  sharedItemInspectionArrangement,
  sharedItemInspectionControls,
  sharedItemInspectionRegions,
  SHARED_ITEM_INSPECTION_ARRANGEMENTS,
  SHARED_ITEM_INSPECTION_LIMIT,
  SHARED_ITEM_INSPECTION_RECORD_POSITIONS,
  SHARED_ITEM_INSPECTION_STACKS,
  SHARED_ITEM_INSPECTION_TURN_POSITIONS,
  SHARED_ITEM_INSPECTION_ZOOM_LEVELS,
  type CanonicalProject,
  type GameplayWindowLayout,
  type ItemInspectionMappedBoxFace,
  type ItemInspectionSurfacePoint,
  type JsonObject,
  type SharedItem,
  type SharedItemInspectionControls,
  type SharedItemInspectionLayout,
  type SharedItemInspectionPoint,
  type SharedItemInspectionTool,
  type SharedItemInspectionWipe,
  defaultSharedItemInspectionWipe,
  sharedItemWipeThreshold,
  sharedItemWipeArtSlots,
  sharedItemWipeFrames,
  sharedItemWipeTraceBeforeClear,
  webPlayerCoverAssets,
  type SharedItemWipeArtSlot,
  type SharedItemWipeButtonLooks,
  type SharedItemWipeFrame,
  type SharedItemWipeRegion,
  type SharedItemWipeTrace,
  type SharedItemWipeLayoutSettings,
  type SharedItemInspectionView,
} from "@world-studio/project-domain";
import type { BlobDigest } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import { ReadingEffectNumberField } from "./ReadingTextFields";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { WipeRegionDialog, useWipeArtwork } from "./WipeRegionDialog";
import { WipeLayoutDialog } from "./WipeLayoutDialog";
import { WipeButtonStyleDialog } from "./WipeButtonStyleDialog";
import { WipePreparationDialog, type WipePreparationDraft } from "./WipePreparationDialog";
import { GameplayWindowBoardEditor } from "./GameplayWindowBoardEditor";
import { ItemInspectionModelView } from "@world-studio/player-shell/inspection-model";
import "./styles/gameplay-layout.css";
import "./styles/shared-item-inspection-editor.css";

const percent = (value: number) => Math.round(Math.max(0, Math.min(100, value)) * 10) / 10;
const layoutNames = {
  "image-left": "插画在左，说明在右",
  "notes-left": "说明在左，插画在右",
  "image-top": "插画在上，说明在下",
  "notes-top": "说明在上，插画在下",
};
const turnPositions = { bar: "换面栏", left: "插画左侧", right: "插画右侧" } as const;
const recordPositions = { notes: "说明区", picture: "插画下方" } as const;
type InspectionDraft = Pick<SharedItem, "inspection" | "inspectionViews" | "inspectionZoom" | "inspectionMode" | "inspectionBox" | "inspectionModel" | "inspectionLayout">;
const mappedBoxFaces = (Object.keys(itemInspectionBoxFaces) as (keyof typeof itemInspectionBoxFaces)[])
  .filter((side): side is ItemInspectionMappedBoxFace => side !== "front");

export function SharedItemInspectionDialog({ item, toolItems, project, reader, onApply, onClose }: {
  item: SharedItem;
  toolItems: readonly SharedItem[];
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  onApply: (draft: InspectionDraft) => void;
  onClose: () => void;
}) {
  const [basePoints, setBasePoints] = useState(() => item.inspection?.map(point => ({ ...point })) ?? []);
  const [views, setViews] = useState(() => structuredClone(item.inspectionViews ?? []));
  const [mode, setMode] = useState(item.inspectionMode);
  const [model, setModel] = useState(item.inspectionModel ?? "");
  const [box, setBox] = useState(item.inspectionBox ?? defaultSharedItemInspectionBox);
  const [layout, setLayout] = useState<SharedItemInspectionLayout>(() => ({ ...item.inspectionLayout }));
  const [section, setSection] = useState<"details" | "layout" | "canvas">("details");
  const [regionTrigger, setRegionTrigger] = useState<{ element: HTMLElement; purpose: "wipe" | "trace" }>();
  const [layoutTrigger, setLayoutTrigger] = useState<HTMLButtonElement>();
  const [buttonStyleTrigger, setButtonStyleTrigger] = useState<HTMLButtonElement>();
  const [preparationTrigger, setPreparationTrigger] = useState<HTMLButtonElement>();
  const [controlsDevice, setControlsDevice] = useState<"desktop" | "mobile">("desktop");
  const [viewId, setViewId] = useState("");
  const [selection, setSelection] = useState(basePoints[0]?.id ?? "");
  const [maxZoom, setMaxZoom] = useState(item.inspectionZoom);
  const [mediaUrl, setMediaUrl] = useState<{ digest: string; url: string }>();
  const [failed, setFailed] = useState(false);
  const viewIndex = views.findIndex(row => row.id === viewId);
  const view = views[viewIndex];
  const points = view?.points ?? basePoints;
  const modelView = mode === "model" && !view;
  const controls = sharedItemInspectionControls(layout, controlsDevice);
  const faceViews = mode === "flip" ? views.filter(row => row.image) : [];
  const hasRecord = [basePoints, ...views.map(row => row.points)].some(rows => rows.some(row => row.discoveryFlag));
  const assets = project.assets.assets;
  const wipeImages = webPlayerCoverAssets(project);
  const models = assets.filter(asset => (asset.source as JsonObject | undefined)?.mimeType === ITEM_INSPECTION_MODEL_MIME);
  const image = modelView && section === "details" ? model : view ? view.image : item.image;
  const source = assets.find(asset => (asset.assetId ?? asset.id) === image)?.source as JsonObject | undefined;
  const { digest, mimeType } = source ?? {};
  const url = mediaUrl?.digest === digest ? mediaUrl?.url : undefined;
  useEffect(() => {
    setMediaUrl(undefined);
    setFailed(false);
    if (!reader || typeof digest !== "string" || typeof mimeType !== "string" ||
      !(mimeType.startsWith("image/") || mimeType === ITEM_INSPECTION_MODEL_MIME)) {
      setFailed(true);
      return;
    }
    let active = true, objectUrl = "";
    void reader.read(digest as BlobDigest).then(bytes => {
      if (!bytes) throw Error("图片资源缺失");
      if (!active) return;
      objectUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
      setMediaUrl({ digest, url: objectUrl });
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [reader, digest, mimeType]);

  const current = points.find(row => row.id === selection);
  const flags = project.variables.variables.filter(isSharedItemInspectionFlag);
  const tools = toolItems.filter(row => !row.profile && row.id !== item.id);
  const valid = isSharedItemInspection(basePoints) && isSharedItemInspectionViews(views) &&
    (mode !== "model" || models.some(asset => (asset.assetId ?? asset.id) === model)) &&
    (mode !== "box" || isSharedItemInspectionBox(box, views)) &&
    views.every(row => !row.image || assets.some(asset => (asset.assetId ?? asset.id) === row.image)) &&
    [basePoints, ...views.map(row => row.points)].every(list => list.every(point =>
      (!point.tool || tools.some(tool => tool.id === point.tool?.itemId)) &&
      Object.keys(sharedItemWipeArtSlots).every(slot => {
        const image = point.tool?.wipe?.[slot as SharedItemWipeArtSlot];
        return !image || wipeImages.some(asset => (asset.assetId ?? asset.id) === image);
      }) &&
      [point.discoveryFlag, point.visibleAfterFlag].every(id => !id || flags.some(flag => flag.id === id))));
  function patchView(value: Partial<Pick<SharedItemInspectionView, "label" | "image" | "points">>) {
    setViews(rows => rows.map(row => row.id === viewId ? { ...row, ...value } : row));
  }
  function setPoints(next: SharedItemInspectionPoint[]) {
    if (view) patchView({ points: next });
    else setBasePoints(next);
  }
  function selectView(id: string) {
    setViewId(id);
    setSelection((views.find(row => row.id === id)?.points ?? basePoints)[0]?.id ?? "");
  }
  function moveView(offset: -1 | 1) {
    const destination = viewIndex + offset;
    if (!view || destination < 0 || destination >= views.length) return;
    const ordered = [...views];
    ordered.splice(viewIndex, 1);
    ordered.splice(destination, 0, view);
    setViews(ordered);
  }
  const patch = (value: Partial<Pick<SharedItemInspectionPoint, "x" | "y" | "label" | "detail">>) => {
    setPoints(points.map(row => row.id === selection ? { ...row, ...value } : row));
  };
  function patchFlag(key: "discoveryFlag" | "visibleAfterFlag", id: string) {
    setPoints(points.map(row => {
      if (row.id !== selection) return row;
      const { [key]: _previous, ...rest } = row;
      return id ? { ...rest, [key]: id } : rest;
    }));
  }
  function setTool(tool: SharedItemInspectionTool | undefined) {
    setPoints(points.map(row => {
      if (row.id !== selection) return row;
      const { tool: _previous, ...rest } = row;
      return tool ? { ...rest, tool } : rest;
    }));
  }
  function patchWipe(update: Partial<Pick<SharedItemInspectionWipe, "threshold" | "cover" | "mark" | "instruction" | "frame" | "overlayMark">>) {
    if (!current?.tool?.wipe) return;
    setTool({ ...current.tool, wipe: { ...current.tool.wipe, ...update } });
  }
  function setWipeImage(slot: SharedItemWipeArtSlot, image: string) {
    if (!current?.tool?.wipe) return;
    const { [slot]: _previous, ...wipe } = current.tool.wipe;
    setTool({ ...current.tool, wipe: image ? { ...wipe, [slot]: image } : wipe });
  }
  function setWipeRegion(region: SharedItemWipeRegion | undefined) {
    if (!current?.tool?.wipe) return;
    const { region: _previous, ...wipe } = current.tool.wipe;
    setTool({ ...current.tool, wipe: region ? { ...wipe, region } : wipe });
  }
  function closeRegion() {
    setRegionTrigger(undefined);
    requestAnimationFrame(() => regionTrigger?.element.focus({ preventScroll: true }));
  }
  function setWipeTrace(trace: SharedItemWipeTrace | undefined) {
    if (!current?.tool?.wipe) return;
    const { trace: _previous, ...wipe } = current.tool.wipe;
    if (wipe.operationOrder) {
      if (trace && !_previous) wipe.operationOrder = [...wipe.operationOrder, "trace"];
      if (!trace) {
        const order = wipe.operationOrder.filter(operation => operation !== "trace");
        wipe.operationOrder = order.length ? order : ["wipe"];
      }
    }
    setTool({ ...current.tool, wipe: trace ? { ...wipe, trace } : wipe });
  }
  function closeWipeLayout(next?: SharedItemWipeLayoutSettings) {
    if (next && current?.tool?.wipe) {
      const { boards: _previous, phaseBoards: _previousPhases, phaseHeadings: _previousHeadings, ...wipe } = current.tool.wipe;
      setTool({ ...current.tool, wipe: { ...wipe, ...next } });
    }
    setLayoutTrigger(undefined);
    requestAnimationFrame(() => layoutTrigger?.focus({ preventScroll: true }));
  }
  function closeWipeButtonStyle(next?: SharedItemWipeButtonLooks) {
    if (next && current?.tool?.wipe) {
      const { buttonLooks: _previous, ...wipe } = current.tool.wipe;
      setTool({ ...current.tool, wipe: Object.keys(next).length ? { ...wipe, buttonLooks: next } : wipe });
    }
    setButtonStyleTrigger(undefined);
    requestAnimationFrame(() => buttonStyleTrigger?.focus({ preventScroll: true }));
  }
  function closeWipePreparation(next?: WipePreparationDraft) {
    if (next && current?.tool?.wipe) {
      const { preparation: _preparation, clearBatch: _batch, clearMicrophone: _microphone, initialImage: _image,
        traceFirst: _traceFirst, operationOrder: _order, traceMiss: _miss, ...wipe } = current.tool.wipe;
      setTool({ ...current.tool, wipe: { ...wipe, ...next } });
    }
    setPreparationTrigger(undefined);
    requestAnimationFrame(() => preparationTrigger?.focus({ preventScroll: true }));
  }
  function patchControls(change: SharedItemInspectionControls) {
    setLayout(current => ({
      ...current,
      controls: { ...current.controls, [controlsDevice]: { ...current.controls?.[controlsDevice], ...change } },
    }));
  }
  function patchBoard(board: GameplayWindowLayout | undefined) {
    setLayout(current => {
      const { boards, ...rest } = current;
      const next = { ...boards };
      if (board) next[controlsDevice] = board;
      else delete next[controlsDevice];
      return { ...rest, ...(Object.keys(next).length ? { boards: next } : {}) };
    });
  }
  return <WorkspaceDialog title="插画检查点" location={item.name} className="shared-item-inspection-editor" onClose={onClose}
    footer={<footer>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!valid} onClick={() => onApply({
        ...(basePoints.length ? { inspection: basePoints } : {}),
        ...(views.length ? { inspectionViews: views } : {}),
        ...(maxZoom ? { inspectionZoom: maxZoom } : {}),
        ...(mode ? { inspectionMode: mode } : {}),
        ...(mode === "box" ? { inspectionBox: box } : {}),
        ...(mode === "model" && model ? { inspectionModel: model } : {}),
        ...(Object.keys(layout).length ? { inspectionLayout: layout } : {}),
      })}>采用到道具草稿</button>
    </footer>}>
    <div className="item-inspection-author-sections" role="group" aria-label="检查设置">
      <button type="button" aria-pressed={section === "details"} onClick={() => setSection("details")}>插画与检查点</button>
      <button type="button" aria-pressed={section === "layout"} onClick={() => setSection("layout")}>窗口布局</button>
      <button type="button" aria-pressed={section === "canvas"} onClick={() => setSection("canvas")}>自由画布</button>
    </div>
    {section === "canvas" ? <GameplayWindowBoardEditor key={controlsDevice}
      device={controlsDevice}
      current={layout.boards?.[controlsDevice]}
      preset={defaultSharedItemInspectionBoard(controlsDevice)}
      previewLabel="道具检查自由画布" initialRegion="picture" overlayAnchor="picture"
      image={url && !failed ? url : undefined}
      regions={Object.entries(sharedItemInspectionRegions).map(([id, label]) => ({ id, label, sample: "" }))}
      controls={<div className="gameplay-layout-device" role="group" aria-label="画布设备">
        <button type="button" aria-pressed={controlsDevice === "desktop"} onClick={() => setControlsDevice("desktop")}>宽屏画布</button>
        <button type="button" aria-pressed={controlsDevice === "mobile"} onClick={() => setControlsDevice("mobile")}>窄屏画布</button>
      </div>}
      onChange={patchBoard}
    /> : section === "layout" ? <section className="item-inspection-layout-editor" aria-label="检查窗口布局">
      <div className="item-inspection-layout-fields">
        <label>宽屏排布
          <select aria-label="宽屏排布" value={sharedItemInspectionArrangement(layout, "desktop")} onChange={event => {
            const desktop = SHARED_ITEM_INSPECTION_ARRANGEMENTS.find(value => value === event.currentTarget.value);
            if (desktop) setLayout(current => ({ ...current, desktop }));
          }}>
            {SHARED_ITEM_INSPECTION_ARRANGEMENTS.map(value => <option key={value} value={value}>{layoutNames[value]}</option>)}
          </select>
        </label>
        <label>窄屏排布
          <select aria-label="窄屏排布" value={sharedItemInspectionArrangement(layout, "mobile")} onChange={event => {
            const mobile = SHARED_ITEM_INSPECTION_STACKS.find(value => value === event.currentTarget.value);
            if (mobile) setLayout(current => ({ ...current, mobile }));
          }}>
            {SHARED_ITEM_INSPECTION_STACKS.map(value => <option key={value} value={value}>{layoutNames[value]}</option>)}
          </select>
        </label>
        <label>缩放工具位置
          <select aria-label="缩放工具位置" value={layout.zoomTools ?? "above"} onChange={event => {
            const zoomTools = event.currentTarget.value === "below" ? "below" : "above";
            setLayout(current => ({ ...current, zoomTools }));
          }}>
            <option value="above">插画上方</option>
            <option value="below">插画下方</option>
          </select>
        </label>
        <fieldset className="item-inspection-control-fields">
          <legend>检查按钮位置</legend>
          <div className="item-inspection-author-sections" role="group" aria-label="设置按钮位置的设备">
            <button type="button" aria-pressed={controlsDevice === "desktop"} onClick={() => setControlsDevice("desktop")}>宽屏控件</button>
            <button type="button" aria-pressed={controlsDevice === "mobile"} onClick={() => setControlsDevice("mobile")}>窄屏控件</button>
          </div>
          {(["previous", "next"] as const).map(key => {
            const label = key === "previous" ? "上一面位置" : "下一面位置";
            return <label key={key}>{label}
              <select aria-label={label} value={controls[key]} onChange={event => {
                const value = SHARED_ITEM_INSPECTION_TURN_POSITIONS.find(slot => slot === event.currentTarget.value);
                if (value) patchControls({ [key]: value });
              }}>
                {SHARED_ITEM_INSPECTION_TURN_POSITIONS.map(value => <option key={value} value={value}>{turnPositions[value]}</option>)}
              </select>
            </label>;
          })}
          <label>记录按钮位置
            <select aria-label="记录按钮位置" value={controls.record} onChange={event => {
              const record = SHARED_ITEM_INSPECTION_RECORD_POSITIONS.find(slot => slot === event.currentTarget.value);
              if (record) patchControls({ record });
            }}>
              {SHARED_ITEM_INSPECTION_RECORD_POSITIONS.map(value => <option key={value} value={value}>{recordPositions[value]}</option>)}
            </select>
          </label>
        </fieldset>
        <button type="button" disabled={!Object.keys(layout).length} onClick={() => setLayout({})}>恢复默认布局</button>
      </div>
      <div className="item-inspection-layout-previews" role="group" aria-label="布局示意">
        {(["desktop", "mobile"] as const).map(device => {
          const placement = sharedItemInspectionArrangement(layout, device);
          const positions = sharedItemInspectionControls(layout, device);
          const turn = (slot: "bar" | "left" | "right") => mode && (positions.previous === slot || positions.next === slot) &&
            <small data-turn-slot={slot}>{[positions.previous === slot && "上一面", positions.next === slot && "下一面"].filter(Boolean).join(" · ")}</small>;
          const record = hasRecord && <small>记录按钮</small>;
          const picture = <div key="picture" className="item-inspection-layout-picture">
            {maxZoom && layout.zoomTools !== "below" && <small>缩放工具</small>}
            <div className="item-inspection-layout-illustration">
              {turn("left")}<span>插画</span>{turn("right")}
            </div>
            {maxZoom && layout.zoomTools === "below" && <small>缩放工具</small>}
            {turn("bar")}
            {positions.record === "picture" && record}
          </div>;
          const notes = <div key="notes" className="item-inspection-layout-notes">
            <span>检查点与说明</span>{positions.record === "notes" && record}
          </div>;
          return <figure key={device} data-device={device}>
            <figcaption>{device === "desktop" ? "宽屏" : "窄屏"}</figcaption>
            <div className="item-inspection-layout-preview" data-placement={placement}>
              {placement.startsWith("notes-") ? [notes, picture] : [picture, notes]}
            </div>
          </figure>;
        })}
      </div>
    </section> : <>
    <div className="item-inspection-author-views">
      <label>玩家观察方式
        <select aria-label="玩家观察方式" value={mode ?? ""} onChange={event => {
          const next = event.currentTarget.value;
          setMode(isSharedItemInspectionMode(next) ? next : undefined);
        }}>
          <option value="">视图页签</option>
          <option value="rotate">拖动换角度</option>
          <option value="flip">双面连续翻转</option>
          <option value="box">六面立体物件</option>
          <option value="model">GLB 模型取证</option>
        </select>
      </label>
      <label>检查视图
        <select aria-label="检查视图" value={viewId} onChange={event => selectView(event.currentTarget.value)}>
          <option value="">原插画</option>
          {views.map(row => <option key={row.id} value={row.id}>{row.label || "未命名视图"}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => {
        let index = views.length + 1;
        while (views.some(row => row.label.trim() === "视图 " + index)) index++;
        const id = "view_" + crypto.randomUUID().replaceAll("-", "");
        setViews([...views, { id, label: "视图 " + index, image: "", points: [] }]);
        setViewId(id);
        setSelection("");
      }}>添加视图</button>
    </div>
    {mode === "model" && <div className="item-inspection-author-faces">
      <label>检查模型<select aria-label="检查模型" value={model} onChange={event => {
        setModel(event.currentTarget.value);
        setBasePoints(points => points.map(({ surface: _position, ...point }) => point));
        selectView("");
      }}>
        <option value="">选择已导入的 GLB</option>
        {models.map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>
          {String(asset.displayName ?? asset.assetId ?? asset.id)}
        </option>)}
      </select></label>
      <p>从素材库导入 GLB。选中检查点后，拖动模型并点击表面定位。原插画和检查点列表可在模型不可用时使用。</p>
    </div>}
    {mode === "rotate" && <p className="item-inspection-author-order">
      {Number(!!item.image) + views.filter(row => row.image).length < 2
        ? "至少为两个视图选择插画，玩家才可以拖动切换。"
        : "玩家从原插画开始，按检查视图顺序翻看。"}
    </p>}
    {mode === "flip" && <div className="item-inspection-author-faces">
      <label>翻转背面<select aria-label="翻转背面" value={faceViews[0]?.id ?? ""} disabled={!faceViews.length} onChange={event => {
        const back = faceViews.find(row => row.id === event.currentTarget.value);
        if (!back) return;
        setViews([back, ...views.filter(row => row !== back)]);
        selectView(back.id);
      }}>
        {!faceViews.length && <option value="">先添加带插画的检查视图</option>}
        {faceViews.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
      </select></label>
      <p>{!item.image || !faceViews.length
        ? "给道具和至少一个附加视图选择插画后，玩家可以翻转正反面。"
        : "原插画是正面。正反面的检查点随物件一起旋转，其他视图用换面按钮打开。"}</p>
    </div>}
    {mode === "box" && <fieldset className="item-inspection-author-box">
      <legend>盒体与表面</legend>
      <div className="item-inspection-author-box-fields">
        <ReadingEffectNumberField label="盒体高度（%）" value={box.height} min={25} max={100}
          onChange={height => setBox(current => ({ ...current, height }))}/>
        <ReadingEffectNumberField label="盒体厚度（%）" value={box.depth} min={25} max={100}
          onChange={depth => setBox(current => ({ ...current, depth }))}/>
        <label>盒体底色<input type="color" aria-label="盒体底色" value={box.color}
          onChange={event => setBox({ ...box, color: event.currentTarget.value })}/></label>
      </div>
      <div className="item-inspection-author-box-fields">
        <label>正面<input value="原插画" readOnly/></label>
        {mappedBoxFaces.map(side => <label key={side}>{itemInspectionBoxFaces[side]}
          <select aria-label={`${itemInspectionBoxFaces[side]}视图`} value={box.faces[side] ?? ""} onChange={event => {
            const id = event.currentTarget.value;
            const faces = { ...box.faces };
            if (id) faces[side] = id;
            else delete faces[side];
            setBox({ ...box, faces });
            if (id) selectView(id);
          }}>
            <option value="">仅显示底色</option>
            {views.map(row => <option key={row.id} value={row.id}
              disabled={Object.entries(box.faces).some(([other, id]) => other !== side && id === row.id)}>{row.label}</option>)}
          </select>
        </label>)}
      </div>
      <small>高度和厚度以盒体宽度为基准。为表面指定视图后，可在下方编辑该面的检查点。</small>
    </fieldset>}
    <div className="item-inspection-author-grid">
      <section aria-label="插画定位">
        {url && !failed && modelView ? <ItemInspectionModelView key={url} source={url} points={points} selected={selection}
          onSelect={setSelection} onPick={(surface: ItemInspectionSurfacePoint) => {
            if (current) setBasePoints(points => points.map(point => point.id === current.id ? { ...point, surface } : point));
          }}/>
          : url && !failed ? <div className="item-inspection-author-image">
          <img src={url} alt={view ? item.name + " · " + view.label : item.name} draggable={false} onError={() => setFailed(true)} onClick={event => {
            if (!current) return;
            const rect = event.currentTarget.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            patch({ x: percent((event.clientX - rect.left) * 100 / rect.width), y: percent((event.clientY - rect.top) * 100 / rect.height) });
          }} />
          {points.map((point, index) => Number.isFinite(point.x) && Number.isFinite(point.y) &&
            <span key={point.id} data-inspection-position={point.id} data-selected={point.id === selection} aria-hidden="true"
              style={{ left: point.x + "%", top: point.y + "%" }}>{index + 1}</span>)}
        </div> : <p role="status">{failed ? "插画暂不可预览，可填写坐标与说明。" : "正在加载插画…"}</p>}
      </section>
      <div className="item-inspection-author-fields">
        {view && <>
          <label>视图名称<input aria-label="视图名称" maxLength={48} value={view.label}
            onChange={event => patchView({ label: event.currentTarget.value })} /></label>
          <label>视图插画
            <select aria-label="视图插画" value={view.image} onChange={event => patchView({ image: event.currentTarget.value })}>
              <option value="">无插画，使用文字检查点</option>
              {view.image && !assets.some(asset => (asset.assetId ?? asset.id) === view.image) &&
                <option value={view.image}>原插画不可用，请重新选择</option>}
              {assets.filter(asset => ["cg", "background", "character", "image"].includes(String(asset.kind)) ||
                (asset.assetId ?? asset.id) === view.image).map(asset =>
                <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>
                  {String(asset.displayName ?? asset.name ?? asset.assetId)}
                </option>)}
            </select>
          </label>
          {mode === "rotate" && <div className="item-inspection-author-reorder" role="group" aria-label="调整当前视图顺序">
            <button type="button" aria-disabled={viewIndex === 0} onClick={() => moveView(-1)}>前移</button>
            <button type="button" aria-disabled={viewIndex === views.length - 1} onClick={() => moveView(1)}>后移</button>
          </div>}
          <button type="button" onClick={() => {
            setViews(views.filter(row => row.id !== viewId));
            setBox(current => ({ ...current, faces: Object.fromEntries(Object.entries(current.faces).filter(([, id]) => id !== viewId)) }));
            selectView("");
          }}>移除当前视图</button>
        </>}
        <label>插画放大上限
          <select aria-label="插画放大上限" value={maxZoom ?? ""} onChange={event => {
            const selected = Number(event.currentTarget.value);
            setMaxZoom(isSharedItemInspectionZoom(selected) ? selected : undefined);
          }}>
            <option value="">固定画幅</option>
            {SHARED_ITEM_INSPECTION_ZOOM_LEVELS.map(level => <option key={level} value={level}>{level} 倍</option>)}
          </select>
        </label>
        <label>检查点
          <select aria-label="检查点" value={selection} onChange={event => setSelection(event.currentTarget.value)}>
            {!points.length && <option value="">还没有检查点</option>}
            {points.map((point, index) => <option key={point.id} value={point.id}>{index + 1} · {point.label || "未命名"}</option>)}
          </select>
        </label>
        <button type="button" disabled={points.length >= SHARED_ITEM_INSPECTION_LIMIT} onClick={() => {
          const id = Array.from({ length: SHARED_ITEM_INSPECTION_LIMIT }, (_, index) => "spot_" + (index + 1))
            .find(candidate => !points.some(point => point.id === candidate))!;
          setPoints([...points, { id, x: 50, y: 50, label: "", detail: "" }]);
          setSelection(id);
        }}>添加检查点</button>
        {current && <>
          <label>检查点名称<input aria-label="检查点名称" maxLength={48} value={current.label} onChange={event => patch({ label: event.currentTarget.value })} /></label>
          <label>检查点出现条件
            <select aria-label="检查点出现条件" value={current.visibleAfterFlag ?? ""}
              onChange={event => patchFlag("visibleAfterFlag", event.currentTarget.value)}>
              <option value="">一直显示</option>
              {current.visibleAfterFlag && !flags.some(flag => flag.id === current.visibleAfterFlag) &&
                <option value={current.visibleAfterFlag}>原开关不可用，请重新选择</option>}
              {flags.map(flag => <option key={String(flag.id)} value={String(flag.id)}>{String(flag.name ?? flag.id)} 开启后</option>)}
            </select>
          </label>
          {current.visibleAfterFlag && <small>开关开启前，玩家看不到图上的标记和列表里的检查点。</small>}
          {modelView ? <small role="status">{current.surface ? "已定位到模型表面" : "点击模型表面定位此检查点"}</small> : <><div className="item-inspection-author-coordinates">
            <ReadingEffectNumberField label="检查点横向位置（%）" min={0} max={100} step={0.1} value={current.x} onChange={x => patch({ x })} />
            <ReadingEffectNumberField label="检查点纵向位置（%）" min={0} max={100} step={0.1} value={current.y} onChange={y => patch({ y })} />
          </div>
          <small>点击插画定位，或填写横向和纵向百分比。</small></>}
          <label>记录后开启的本局开关
            <select aria-label="记录后开启的本局开关" value={current.discoveryFlag ?? ""}
              onChange={event => patchFlag("discoveryFlag", event.currentTarget.value)}>
              <option value="">只展示说明</option>
              {current.discoveryFlag && !flags.some(flag => flag.id === current.discoveryFlag) &&
                <option value={current.discoveryFlag}>原开关不可用，请重新选择</option>}
              {flags.map(flag => <option key={String(flag.id)} value={String(flag.id)}>{String(flag.name ?? flag.id)}</option>)}
            </select>
          </label>
          <small>记录成功后开启，可用于剧情分支和条件演出。</small>
          {(tools.length > 0 || current.tool) && <fieldset className="item-inspection-author-tool">
            <legend>工具检查</legend>
            <label>所需道具
              <select aria-label="所需道具" value={current.tool?.itemId ?? ""} onChange={event => {
                const itemId = event.currentTarget.value;
                setTool(itemId ? {
                  consume: false,
                  pendingDetail: "试着用持有的道具检查这里。",
                  mismatch: "这件道具在这里没有效果。",
                  ...current.tool, itemId,
                } : undefined);
              }}>
                <option value="">直接检查</option>
                {current.tool && !tools.some(tool => tool.id === current.tool?.itemId) &&
                  <option value={current.tool.itemId}>原道具已不可用，请重新选择</option>}
                {tools.map(tool => <option key={tool.id} value={tool.id}>{tool.name || "未命名道具"}</option>)}
              </select>
            </label>
            {current.tool && <>
              {!current.discoveryFlag && <small role="status">请为工具检查选择记录后开启的本局开关。</small>}
              <label className="item-inspection-author-tool__consume">
                <input type="checkbox" checked={current.tool.consume}
                  onChange={event => current.tool && setTool({ ...current.tool, consume: event.currentTarget.checked })} />
                检查成功时消耗 1 件
              </label>
              <label>使用工具前的说明
                <textarea aria-label="使用工具前的说明" rows={2} maxLength={500} value={current.tool.pendingDetail}
                  onChange={event => current.tool && setTool({ ...current.tool, pendingDetail: event.currentTarget.value })} />
              </label>
              <label>用错道具时的提示
                <textarea aria-label="用错道具时的提示" rows={2} maxLength={500} value={current.tool.mismatch}
                  onChange={event => current.tool && setTool({ ...current.tool, mismatch: event.currentTarget.value })} />
              </label>
              <label>选对道具后
                <select aria-label="选对道具后" value={current.tool.wipe ? "wipe" : "record"} onChange={event => {
                  if (!current.tool) return;
                  const { wipe, ...tool } = current.tool;
                  setTool(event.currentTarget.value === "wipe" ? { ...tool, wipe: wipe ?? { ...defaultSharedItemInspectionWipe } } : tool);
                }}>
                  <option value="record">直接记录</option>
                  <option value="wipe">完成表面操作后记录</option>
                </select>
              </label>
              {current.tool.wipe && <>
                <label>擦拭画幅
                  <select aria-label="擦拭画幅" value={current.tool.wipe.frame ?? "wide"}
                    onChange={event => patchWipe({ frame: event.currentTarget.value as SharedItemWipeFrame })}>
                    {Object.entries(sharedItemWipeFrames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select>
                </label>
                <div className="item-inspection-author-wipe-method">
                  <label>擦拭判定
                    <select aria-label="擦拭判定" value={current.tool.wipe.region ? "region" : "whole"}
                      onChange={event => {
                        if (event.currentTarget.value === "region") setRegionTrigger({ element: event.currentTarget, purpose: "wipe" });
                        else setWipeRegion(undefined);
                      }}>
                      <option value="whole">整个画面</option>
                      <option value="region">指定区域</option>
                    </select>
                  </label>
                  {current.tool.wipe.region && <button type="button" aria-haspopup="dialog"
                    onClick={event => setRegionTrigger({ element: event.currentTarget, purpose: "wipe" })}>编辑目标区域</button>}
                </div>
                <div className="item-inspection-author-wipe-art">
                  {(Object.keys(sharedItemWipeArtSlots) as SharedItemWipeArtSlot[]).map(slot => {
                    const image = current.tool?.wipe?.[slot] ?? "";
                    const selected = wipeImages.find(asset => (asset.assetId ?? asset.id) === image);
                    return <div key={slot}>
                      <label>{sharedItemWipeArtSlots[slot]}
                        <select aria-label={sharedItemWipeArtSlots[slot]} value={image}
                          onChange={event => setWipeImage(slot, event.currentTarget.value)}>
                          <option value="">{slot === "coverImage" ? "使用遮盖颜色" : "使用内置纹理"}</option>
                          {image && !selected && <option value={image}>原图片不可用</option>}
                          {wipeImages.map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>
                            {String(asset.displayName ?? asset.name ?? asset.assetId)}
                          </option>)}
                        </select>
                      </label>
                      {selected && <WipeArtThumbnail source={selected.source as JsonObject} reader={reader} label={sharedItemWipeArtSlots[slot]} />}
                    </div>;
                  })}
                </div>
                <small>从素材库选图。两张图铺满同一画幅，选用相同尺寸可对齐细节。</small>
                <div className="item-inspection-author-wipe-fields">
                  <ReadingEffectNumberField label={current.tool.wipe.region ? "目标区域擦净比例（%）" : "要求擦净的面积（%）"} min={sharedItemWipeThreshold.min}
                    max={sharedItemWipeThreshold.max} step={1} value={current.tool.wipe.threshold}
                    onChange={threshold => patchWipe({ threshold })} />
                  <label>遮盖颜色<input type="color" aria-label="遮盖颜色" value={current.tool.wipe.cover}
                    onChange={event => patchWipe({ cover: event.currentTarget.value })} /></label>
                </div>
                <label>擦拭后显露的标记
                  <input aria-label="擦拭后显露的标记" maxLength={40} value={current.tool.wipe.mark}
                    onChange={event => patchWipe({ mark: event.currentTarget.value })} />
                </label>
                {current.tool.wipe.revealImage && <label>底图上的文字标记
                  <select aria-label="底图上的文字标记" value={current.tool.wipe.overlayMark !== false ? "show" : "hide"}
                    onChange={event => patchWipe({ overlayMark: event.currentTarget.value === "show" })}>
                    <option value="show">叠加文字</option>
                    <option value="hide">由底图显示</option>
                  </select>
                </label>}
                <label>擦拭时的提示
                  <textarea aria-label="擦拭时的提示" rows={2} maxLength={240} value={current.tool.wipe.instruction}
                    onChange={event => patchWipe({ instruction: event.currentTarget.value })} />
                </label>
                <div className="item-inspection-author-wipe-method">
                  <label>痕迹定位
                    <select aria-label="痕迹定位" value={current.tool.wipe.trace ? "trace" : "record"}
                      onChange={event => {
                        if (event.currentTarget.value === "trace") setRegionTrigger({ element: event.currentTarget, purpose: "trace" });
                        else setWipeTrace(undefined);
                      }}>
                      <option value="record">无需定位</option>
                      <option value="trace">定位正确痕迹</option>
                    </select>
                  </label>
                  {current.tool.wipe.trace && <button type="button" aria-haspopup="dialog"
                    onClick={event => setRegionTrigger({ element: event.currentTarget, purpose: "trace" })}>编辑痕迹位置</button>}
                </div>
                <div className="item-inspection-wipe-style__switch">
                  <button type="button" aria-haspopup="dialog" onClick={event => setPreparationTrigger(event.currentTarget)}>表面操作流程</button>
                  <button type="button" aria-haspopup="dialog" onClick={event => setLayoutTrigger(event.currentTarget)}>取证窗口布局</button>
                  <button type="button" aria-haspopup="dialog" onClick={event => setButtonStyleTrigger(event.currentTarget)}>取证按钮外观</button>
                </div>
              </>}
            </>}
          </fieldset>}
          <label>{current.tool ? "检查成功后的细节" : "细节说明"}
            <textarea aria-label={current.tool ? "检查成功后的细节" : "细节说明"} maxLength={500} rows={3}
              value={current.detail} onChange={event => patch({ detail: event.currentTarget.value })} />
          </label>
          <button type="button" onClick={() => {
            const remaining = points.filter(point => point !== current);
            setPoints(remaining);
            setSelection(remaining[0]?.id ?? "");
          }}>移除当前检查点</button>
        </>}
      </div>
    </div>
    </>}
    {!valid && <p role="status">请在「插画与检查点」核对视图名称、插画及检查点的名称、说明、坐标与开关。视图名称不可重复。</p>}
    {regionTrigger && current?.tool?.wipe && <WipeRegionDialog settings={current.tool.wipe} purpose={regionTrigger.purpose}
      source={wipeImages.find(asset => (asset.assetId ?? asset.id) === (regionTrigger.purpose === "trace" && current.tool?.wipe && sharedItemWipeTraceBeforeClear(current.tool.wipe)
        ? current.tool.wipe.initialImage ?? current.tool.wipe.revealImage : current.tool?.wipe?.revealImage))?.source as JsonObject | undefined}
      reader={reader} location={item.name + " · " + current.label} onClose={closeRegion}
      onApply={({ region, trace }) => {
        if (trace) setWipeTrace(trace);
        else setWipeRegion(region);
        closeRegion();
      }} />}
    {layoutTrigger && current?.tool?.wipe && <WipeLayoutDialog settings={current.tool.wipe}
      initialSource={wipeImages.find(asset => (asset.assetId ?? asset.id) === current.tool?.wipe?.initialImage)?.source as JsonObject | undefined}
      coverSource={wipeImages.find(asset => (asset.assetId ?? asset.id) === current.tool?.wipe?.coverImage)?.source as JsonObject | undefined}
      revealSource={wipeImages.find(asset => (asset.assetId ?? asset.id) === current.tool?.wipe?.revealImage)?.source as JsonObject | undefined}
      reader={reader} location={item.name + " · " + current.label}
      onClose={() => closeWipeLayout()} onApply={closeWipeLayout} />}
    {buttonStyleTrigger && current?.tool?.wipe && <WipeButtonStyleDialog settings={current.tool.wipe} images={wipeImages}
      reader={reader} location={item.name + " · " + current.label}
      onClose={() => closeWipeButtonStyle()} onApply={closeWipeButtonStyle} />}
    {preparationTrigger && current?.tool?.wipe && <WipePreparationDialog settings={current.tool.wipe} images={wipeImages}
      reader={reader} location={item.name + " · " + current.label}
      onClose={() => closeWipePreparation()} onApply={closeWipePreparation} />}
  </WorkspaceDialog>;
}

function WipeArtThumbnail({ source, reader, label }: { source: JsonObject; reader: AssetLibraryReader | null; label: string }) {
  const url = useWipeArtwork(source, reader);
  return url ? <img src={url} alt={label + "预览"} /> : null;
}
