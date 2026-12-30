import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  isSharedItemInspectionPointVisible,
  itemInspectionBoxFaces,
  sharedItemInspectionArrangement,
  sharedItemInspectionControls,
  sharedItemInspectionRegions,
  sharedItemHolding,
  sharedItemWipeButtonActions,
  sharedItemWipeButtonLabels,
  sharedItemWipeDialogTitle,
  sharedItemWipeStageList,
  sharedItemWipeWindow,
  type GameplayButtonLook,
  type GameplayDevice,
  type SharedItemWipePhase,
  type ItemInspectionAction,
  type ItemInspectionBoxFace,
  type ItemInspectionRecordResult,
  type SharedItem,
  type SharedItemInspectionPoint,
  type SharedItemInspectionTool,
  type SharedItemInspectionZoom,
  type WebLayoutMotionCue,
} from "@world-studio/project-domain";
import { GameplayActionButton } from "./GameplayActionButton";
import { GameplayRegionWindow } from "./GameplayRegionGrid";
import { NativeAtlasImage } from "./NativeAtlasImage";
import { ItemInspectionModelView } from "./ItemInspectionModelView";
import { clearInspectionTouchActivation, InspectionGestureButton, ItemInspectionWipe, suppressInspectionTouchClick } from "./ItemInspectionWipe";
import { SharedItemInspectionObject, itemInspectionBackVisible, itemInspectionFacingBoxSide, inspectionBoxFaceOrder,
  inspectionBoxFacePose, type ItemInspectionPose } from "./SharedItemInspectionObject";
import { capturePlayerReturn, focusVisiblePlayerReturn } from "./PlayerLayoutExcerpt";
import { itemBookMouseBack } from "./item-book-mouse-back";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

const canvasRegions = Object.keys(sharedItemInspectionRegions).map(id => ({ id, columns: 12, align: "fill" as const }));

export interface PlayerItemInspectionView {
  id: string;
  label: string;
  points: readonly SharedItemInspectionPoint[];
  art: PlayerMediaAssetSourceV1 | undefined;
}

export function SharedItemInspection({ name, views, maxZoom, mode, boxSettings, modelSource, layout, device, buttonLook, media, reduceMotion, values, tools, onRecord, trigger, rightClickBack = false, onClose }: {
  name: string;
  views: readonly PlayerItemInspectionView[];
  maxZoom: SharedItemInspectionZoom | undefined;
  mode: SharedItem["inspectionMode"];
  boxSettings: SharedItem["inspectionBox"];
  modelSource: string | undefined;
  layout: SharedItem["inspectionLayout"];
  device: GameplayDevice;
  buttonLook: (id: ItemInspectionAction) => GameplayButtonLook | undefined;
  media: readonly PlayerMediaAssetSourceV1[];
  reduceMotion: boolean;
  values: Readonly<Record<string, unknown>>;
  tools: readonly SharedItem[];
  onRecord: ((viewId: string, pointId: string, toolId?: string) => Promise<ItemInspectionRecordResult>) | undefined;
  trigger: HTMLButtonElement;
  rightClickBack?: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const focusedControl = useRef<string | null>(null);
  const returnPoint = useRef<ReturnType<typeof capturePlayerReturn> | undefined>(undefined);
  const titleId = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const pendingCenter = useRef<{ x: number; y: number } | null>(null);
  const pendingTouchTurn = useRef<-1 | 1 | null>(null);
  const hotspotTap = useRef<{ pointer: number; x: number; y: number } | undefined>(undefined);
  const drag = useRef<{
    id: number; x: number; y: number; left: number; top: number; kind: "pan" | "turn";
  } | null>(null);
  const [viewId, setViewId] = useState(mode === "box" ? "" : views[0]?.id ?? "");
  const [selected, setSelected] = useState("");
  const recordInFlight = useRef(false);
  const [recording, setRecording] = useState(false);
  const [toolPicker, setToolPicker] = useState<{ key: string; trigger: HTMLButtonElement }>();
  const [confirmation, setConfirmation] = useState<{ key: string; cue: WebLayoutMotionCue; device: GameplayDevice }>();
  const feedbackSettings = useRef({ buttonLook, reduceMotion, device });
  feedbackSettings.current = { buttonLook, reduceMotion, device };
  const [failedPoint, setFailedPoint] = useState("");
  const [imageState, setImageState] = useState<"loading" | "ready" | "failed">("loading");
  const [imageRatio, setImageRatio] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pose, setPose] = useState<ItemInspectionPose>({ yaw: 0, pitch: 0 });
  const [modelViewState, setModelViewState] = useState<{ status: "loading" | "ready" | "failed"; visible: readonly string[] }>({ status: "loading", visible: [] });
  const box = mode === "box" ? boxSettings : undefined;
  const front = mode === "flip" || box ? views.find(row => row.id === "") : undefined;
  const reverse = mode === "flip" && front?.art ? views.find(row => row.id && row.art) : undefined;
  const boxView = !!box && viewId === "";
  const boxFace = boxView ? itemInspectionFacingBoxSide(pose) : undefined;
  const boxViews: Partial<Record<ItemInspectionBoxFace, PlayerItemInspectionView | undefined>> = box ? {
    front, ...Object.fromEntries(Object.entries(box.faces).map(([side, id]) => [side, views.find(row => row.id === id)])),
  } : {};
  const extraViews = box ? views.filter(row => row.id && !Object.values(box.faces).includes(row.id)) : [];
  const viewIndex = Math.max(0, views.findIndex(row => row.id === viewId));
  const view = boxFace ? boxViews[boxFace] : views[viewIndex];
  const art = view?.art;
  const modelView = mode === "model" && view?.id === "";
  const showModel = !!modelSource && modelView && modelViewState.status !== "failed";
  const flipView = !!reverse && (view?.id === front?.id || view?.id === reverse.id);
  const objectView = boxView || flipView;
  const permittedPoints = view?.points.filter(point => isSharedItemInspectionPointVisible(point, values)) ?? [];
  const points = showModel ? permittedPoints.filter(point => !point.surface || modelViewState.visible.includes(point.id)) : permittedPoints;
  const hasNotes = views.some(row => row.points.length > 0);
  const active = points.find(point => point.id === selected);
  const pointKey = view && active ? view.id + "/" + active.id : "";
  const recorded = !!active?.discoveryFlag && values[active.discoveryFlag] === true;
  const recordAction = recorded ? "inspectRecorded" : active?.tool ? "inspectTool" : "inspectRecord";
  let recordLook = buttonLook(recordAction);
  if (recording && !recorded && recordLook) {
    const { label: _authorLabel, ...pendingLook } = recordLook;
    recordLook = pendingLook;
  }
  const previousLook = buttonLook("inspectPrevious");
  const nextLook = buttonLook("inspectNext");
  const showImage = showModel || objectView || !!art && imageState !== "failed";
  const zoomAvailable = !!maxZoom && (objectView || showModel && modelViewState.status === "ready" || imageState === "ready" && imageRatio > 0);
  const rotation = !!box || !!reverse || mode === "model" && views.length > 1 || mode === "rotate" && views.filter(row => row.art).length > 1;
  const dragToTurn = rotation && !objectView && !showModel && zoom === 1 && imageState === "ready";
  const canvas = layout?.boards?.[device];
  const canvasEnabled = canvas?.enabled === true;
  const controls = sharedItemInspectionControls(layout, device);
  const previousSlot = showImage ? controls.previous : "bar";
  const nextSlot = showImage ? controls.next : "bar";
  const recordAtPicture = showImage && controls.record === "picture";
  const host = trigger.closest<HTMLElement>(".player-item-book") ?? trigger.ownerDocument.body;
  useLayoutEffect(() => {
    if (reduceMotion || confirmation && confirmation.device !== device) setConfirmation(undefined);
  }, [reduceMotion, device, confirmation]);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel?.open || !focusedControl.current) return;
    const active = panel.ownerDocument.activeElement;
    if (active !== panel && active !== panel.ownerDocument.body) return;
    const selector = focusedControl.current === "inspectRecord"
      ? '[data-gameplay-action="inspectRecord"],[data-gameplay-action="inspectRecorded"],[data-gameplay-action="inspectTool"]'
      : `[data-gameplay-action="${focusedControl.current}"]`;
    panel.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
  }, [device, canvasEnabled, previousSlot, nextSlot, recordAtPicture]);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    returnPoint.current = capturePlayerReturn(trigger, host);
    if (typeof panel.showModal === "function") panel.showModal(); else panel.setAttribute("open", "");
    closeButton.current?.focus({ preventScroll: true });
    return () => { if (panel.open && typeof panel.close === "function") panel.close(); };
  }, [trigger, host]);
  useLayoutEffect(() => {
    const panel = viewport.current;
    const center = pendingCenter.current;
    pendingCenter.current = null;
    if (!panel || !center) return;
    panel.scrollLeft = zoom === 1 ? 0 : center.x * panel.scrollWidth - panel.clientWidth / 2;
    panel.scrollTop = zoom === 1 ? 0 : center.y * panel.scrollHeight - panel.clientHeight / 2;
  }, [zoom]);
  useLayoutEffect(() => {
    const panel = viewport.current;
    if (!dragToTurn || !panel) return;
    const preventHorizontalScroll = (event: TouchEvent) => {
      const gesture = drag.current;
      if (gesture?.kind !== "turn" || !event.cancelable || event.touches.length !== 1) return;
      const touch = event.touches[0]!;
      const x = Math.abs(touch.clientX - gesture.x);
      const y = Math.abs(touch.clientY - gesture.y);
      // Let the dialog scroll vertically without a horizontal swipe swallowing the next tap.
      if (x >= 8 && x > y) event.preventDefault();
    };
    panel.addEventListener("touchmove", preventHorizontalScroll, { passive: false });
    return () => panel.removeEventListener("touchmove", preventHorizontalScroll);
  }, [dragToTurn, view?.id, canvasEnabled]);

  function imageReady(image?: HTMLImageElement) {
    const canvas = image ? undefined : viewport.current?.querySelector("canvas");
    const width = image?.naturalWidth ?? canvas?.width ?? 0;
    const height = image?.naturalHeight ?? canvas?.height ?? 0;
    if (width > 0 && height > 0) setImageRatio(width / height);
    setImageState("ready");
  }
  function resetView() {
    setSelected("");
    setConfirmation(undefined);
    setImageRatio(0);
    setImageState("loading");
    setFailedPoint("");
    pendingCenter.current = null;
    drag.current = null;
    pendingTouchTurn.current = null;
    if (mode === "model") setModelViewState({ status: "loading", visible: [] });
  }
  function chooseView(id: string, nextPose?: ItemInspectionPose) {
    if (nextPose) {
      setPose(nextPose);
      setViewId(id);
    }
    if (id === view?.id) return;
    resetView();
    if (!nextPose) {
      setViewId(id);
      setPose(inspectionBoxFacePose[id === reverse?.id ? "back" : "front"]);
      setZoom(1);
    }
  }
  const boxIndex = boxFace ? inspectionBoxFaceOrder.indexOf(boxFace)
    : inspectionBoxFaceOrder.length + extraViews.findIndex(row => row.id === viewId);
  const boxCount = inspectionBoxFaceOrder.length + extraViews.length;
  function rotateBox(next: ItemInspectionPose) {
    setPose(next);
    if (boxFace !== itemInspectionFacingBoxSide(next)) resetView();
  }
  function turn(offset: -1 | 1) {
    if (box) {
      const index = (boxIndex + offset + boxCount) % boxCount;
      const side = inspectionBoxFaceOrder[index];
      if (side) {
        setViewId("");
        rotateBox(inspectionBoxFacePose[side]);
        if (!boxView) setZoom(1);
      } else {
        const extra = extraViews[index - inspectionBoxFaceOrder.length];
        if (extra) chooseView(extra.id);
      }
      return;
    }
    const next = views[(viewIndex + offset + views.length) % views.length];
    if (next) chooseView(next.id);
  }
  function changeZoom(value: number) {
    const panel = viewport.current;
    if (!zoomAvailable || !maxZoom) return;
    const next = Math.min(maxZoom, Math.max(1, value));
    if (next === zoom) return;
    if (!objectView && panel) pendingCenter.current = {
      x: (panel.scrollLeft + panel.clientWidth / 2) / panel.scrollWidth,
      y: (panel.scrollTop + panel.clientHeight / 2) / panel.scrollHeight,
    };
    setZoom(next);
  }
  function selectFromList(point: SharedItemInspectionPoint) {
    selectPoint(point.id);
    const panel = viewport.current;
    if (!panel || zoom === 1) return;
    panel.scrollLeft = panel.scrollWidth * point.x / 100 - panel.clientWidth / 2;
    panel.scrollTop = panel.scrollHeight * point.y / 100 - panel.clientHeight / 2;
  }
  function selectPoint(id: string) {
    if (selected !== id) setConfirmation(undefined);
    setSelected(id);
  }
  async function recordPoint(toolId?: string): Promise<ItemInspectionRecordResult> {
    if (!view || !active?.discoveryFlag || !onRecord || recorded || recordInFlight.current) return "unavailable";
    recordInFlight.current = true;
    setRecording(true);
    setFailedPoint("");
    try {
      const result = await onRecord(view.id, active.id, toolId);
      if (result === "recorded") {
        const { buttonLook, reduceMotion, device } = feedbackSettings.current;
        const cue = buttonLook("inspectRecorded")?.feedbackMotion;
        if (cue && !reduceMotion) setConfirmation({ key: pointKey, cue, device });
      }
      if (result === "unavailable" && !toolId) setFailedPoint(pointKey);
      return result;
    } catch {
      if (!toolId) setFailedPoint(pointKey);
      return "unavailable";
    } finally {
      recordInFlight.current = false;
      setRecording(false);
    }
  }
  const close = () => {
    if (dialog.current?.open && typeof dialog.current.close === "function") dialog.current.close();
    const restore = returnPoint.current?.restoreScroll;
    if (restore) {
      restore();
      focusVisiblePlayerReturn(trigger, host, restore);
    }
    onClose();
  };
  const arrangement = sharedItemInspectionArrangement(layout, device);
  const zoomBelow = layout?.zoomTools === "below";
  const zoomTools = showImage && maxZoom && <div className="player-item-inspection__zoom" role="group" aria-label="插画缩放">
    <button type="button" aria-label="缩小插画" aria-disabled={!zoomAvailable || zoom <= 1} onClick={() => changeZoom(zoom - 0.5)}>−</button>
    <output aria-label="当前放大比例">{Math.round(zoom * 100)}%</output>
    <button type="button" aria-label="放大插画" aria-disabled={!zoomAvailable || zoom >= maxZoom} onClick={() => changeZoom(zoom + 0.5)}>＋</button>
    <button type="button" aria-disabled={zoom === 1} onClick={() => changeZoom(1)}>适合窗口</button>
  </div>;
  const previousButton = <GameplayActionButton action="inspectPrevious" look={previousLook} media={media}
    aria-label={previousLook?.label ?? "上一个角度"} data-custom-label={previousLook?.label ? "" : undefined}
    reduceMotion={reduceMotion} onClick={() => turn(-1)}>‹</GameplayActionButton>;
  const nextButton = <GameplayActionButton action="inspectNext" look={nextLook} media={media}
    aria-label={nextLook?.label ?? "下一个角度"} data-custom-label={nextLook?.label ? "" : undefined}
    reduceMotion={reduceMotion} onClick={() => turn(1)}>›</GameplayActionButton>;
  const recordButton = active?.discoveryFlag && onRecord && <div className="player-item-inspection__record"
    data-placement={canvasEnabled ? "canvas" : recordAtPicture ? "picture" : "notes"}>
    <GameplayActionButton action={recordAction} media={media}
      look={recordLook} reduceMotion={reduceMotion}
      entryFeedback={confirmation?.key === pointKey && confirmation.device === device ? confirmation.cue : undefined}
      aria-disabled={recorded || recording} onClick={event => {
        if (recorded || recording) return;
        if (active.tool) setToolPicker({ key: pointKey, trigger: event.currentTarget });
        else void recordPoint();
      }}>
      {recorded ? "已记录线索" : recording ? "正在记录…" : active.tool ? "使用道具" : "记录线索"}
    </GameplayActionButton>
    {!recorded && failedPoint === pointKey && <p role="status">线索暂未记录，可重试。</p>}
  </div>;
  const renderHotspot = (point: SharedItemInspectionPoint, index: number, x = point.x, y = point.y) =>
    <button key={`${boxFace ?? ""}:${point.id}`} type="button"
    aria-label={`图中检查点 ${index + 1}：${point.label}`} aria-pressed={active?.id === point.id}
    onClick={() => selectPoint(point.id)}
    onPointerDown={objectView ? event => {
      if (event.pointerType === "touch" && event.isPrimary) {
        hotspotTap.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
      }
    } : undefined}
    onPointerUp={objectView ? event => {
      const start = hotspotTap.current;
      if (start?.pointer !== event.pointerId) return;
      hotspotTap.current = undefined;
      // After a rotation gesture, a subsequent tap can reach the button without a synthesized click.
      const hit = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY);
      if (event.currentTarget.contains(hit) && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10) {
        selectPoint(point.id);
      }
    } : undefined}
    onPointerCancel={objectView ? event => {
      if (hotspotTap.current?.pointer === event.pointerId) hotspotTap.current = undefined;
    } : undefined}
    style={{ left: `clamp(22px, ${x}%, calc(100% - 22px))`, top: `clamp(22px, ${y}%, calc(100% - 22px))` }}>
    {index + 1}
  </button>;
  const hotspots = boxView ? undefined : points.map((point, index) => renderHotspot(point, index));
  const image = showModel && modelSource ? <ItemInspectionModelView source={modelSource} zoom={zoom} points={permittedPoints} selected={selected}
    onSelect={selectPoint} onView={(status, visible) => setModelViewState({ status, visible })}/>
    : boxView && box ? <SharedItemInspectionObject faces={boxViews} box={box} name={name}
    pose={pose} zoom={zoom} surfacePoints={{ points, render: renderHotspot }} onRotate={rotateBox}/>
    : flipView && front?.art && reverse?.art ? <SharedItemInspectionObject faces={{ front, back: reverse }} name={name}
      pose={pose} zoom={zoom} hotspots={hotspots} onRotate={next => chooseView(itemInspectionBackVisible(next) ? reverse.id : front.id, next)}/>
    : showImage && art && <div key={view?.id} ref={viewport} className="player-item-inspection__viewport"
      data-enlarge={zoomAvailable || undefined} data-zoomed={zoom > 1 || undefined} data-turn={dragToTurn || undefined}
      style={zoomAvailable ? { "--inspection-image-ratio": imageRatio } as CSSProperties : undefined}
      tabIndex={zoom > 1 ? 0 : undefined} aria-label={zoom > 1 ? "放大插画滚动区" : undefined}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 ||
            (event.target instanceof Element && event.target.closest("button"))) return;
        const pan = zoom > 1 && event.pointerType === "mouse";
        if (!pan && !dragToTurn) return;
        const panel = event.currentTarget;
        drag.current = {
          id: event.pointerId, x: event.clientX, y: event.clientY,
          left: panel.scrollLeft, top: panel.scrollTop, kind: pan ? "pan" : "turn",
        };
        panel.setPointerCapture(event.pointerId);
        if (pan) event.preventDefault();
      }}
      onPointerMove={event => {
        const gesture = drag.current;
        if (!gesture || gesture.id !== event.pointerId || gesture.kind !== "pan") return;
        event.currentTarget.scrollLeft = gesture.left + gesture.x - event.clientX;
        event.currentTarget.scrollTop = gesture.top + gesture.y - event.clientY;
      }}
      onPointerUp={event => {
        const gesture = drag.current;
        if (!gesture || gesture.id !== event.pointerId) return;
        drag.current = null;
        if (gesture.kind !== "turn" || !dragToTurn) return;
        const x = event.clientX - gesture.x;
        const y = event.clientY - gesture.y;
        if (Math.abs(x) < 40 || Math.abs(x) <= Math.abs(y)) return;
        const offset = x < 0 ? 1 : -1;
        // Finish the touch before replacing its image target.
        if (event.pointerType === "touch") pendingTouchTurn.current = offset;
        else turn(offset);
      }}
      onTouchEnd={event => {
        const offset = pendingTouchTurn.current;
        pendingTouchTurn.current = null;
        if (offset && event.touches.length === 0) turn(offset);
      }}
      onTouchCancel={() => { pendingTouchTurn.current = null; }}
      onLostPointerCapture={event => { if (drag.current?.id === event.pointerId) drag.current = null; }}
    >
      <div className="player-item-inspection__image" style={zoomAvailable ? { width: zoom * 100 + "%" } : undefined}>
      <NativeAtlasImage src={art.url} atlas={art.atlas} canvasSampling={art.canvasSampling}
        alt={view?.id ? name + " · " + view.label : name} draggable={false} onLoad={event => imageReady(event.currentTarget)} onError={() => setImageState("failed")}
        onResourceState={status => { if (status === "ready") imageReady(); }}
        onResourceFailure={() => setImageState("failed")} />
      {imageState === "ready" && hotspots}
      </div>
    </div>;
  const rail = (slot: "left" | "right") => rotation && (previousSlot === slot || nextSlot === slot) &&
    <div className="player-item-inspection__rail" data-side={slot}>
      {previousSlot === slot && previousButton}{nextSlot === slot && nextButton}
    </div>;
  const leftRail = rail("left");
  const rightRail = rail("right");
  const angleLabel = boxFace ? [itemInspectionBoxFaces[boxFace], boxFace !== "front" && view?.label].filter(Boolean).join(" · ") : modelView ? "模型检查" : view?.label;
  const angle = <output aria-label="当前观察角度">{box ? boxIndex + 1 : viewIndex + 1} / {box ? boxCount : views.length} · {angleLabel}</output>;
  const turnHint = showModel ? "拖动旋转模型" : objectView ? "拖动旋转物件" : zoom > 1 ? "拖动平移" : "拖动插画换面";
  const viewTabs = !rotation && views.length > 1 && <div className="player-item-inspection__views" role="group" aria-label="检查视图">
    {views.map(row => <button key={row.id} type="button" aria-pressed={row.id === view?.id}
      onClick={() => chooseView(row.id)}>{row.label}</button>)}
  </div>;
  const picture = (showImage || rotation) && <div key="picture" className="player-item-inspection__picture-column"
    data-zoom-tools={zoomBelow ? "below" : undefined} role={rotation ? "group" : undefined}
    aria-label={rotation ? "换观察角度" : undefined}>
    {!zoomBelow && zoomTools}
    {showImage && <div className="player-item-inspection__frame" data-left={!!leftRail} data-right={!!rightRail}>
      {leftRail}<div className="player-item-inspection__frame-image">{image}</div>{rightRail}
    </div>}
    {zoomBelow && zoomTools}
    {rotation && <>
      <div className="player-item-inspection__turn" data-docked={previousSlot !== "bar" && nextSlot !== "bar"}>
        {previousSlot === "bar" && previousButton}
        {angle}
        {nextSlot === "bar" && nextButton}
      </div>
      {showImage && <p className="player-item-inspection__turn-hint">
        {showModel ? "拖动或用方向键旋转模型，Home 复位" : objectView ? "拖动或用方向键旋转，Home 摆正当前面" : zoom > 1 ? "放大时拖动浏览，使用换面按钮切换角度" : "左右拖动插画可换角度"}
      </p>}
    </>}
    {showModel && !rotation && <p className="player-item-inspection__turn-hint">拖动或用方向键旋转模型，Home 复位</p>}
    {recordAtPicture && recordButton}
  </div>;
  const notes = hasNotes && <div key="notes" className="player-item-inspection__notes">
    {points.length > 0 && <div role="group" aria-label="检查点列表">
      {points.map((point, index) => <button type="button" key={point.id}
        aria-pressed={active?.id === point.id} onClick={() => selectFromList(point)}>
        {showModel ? permittedPoints.indexOf(point) + 1 : index + 1} · {point.label}
      </button>)}
    </div>}
    <div className="player-item-inspection__note" role="status">
      {active ? <><strong>{active.label}</strong>
        {recorded && active.tool?.wipe && <span className="player-item-inspection__discovered-mark">{active.tool.wipe.mark}</span>}
        <p>{active.tool && !recorded ? active.tool.pendingDetail : active.detail}</p></> :
        <p>{points.length ? "选择检查点查看说明。" : "暂无可查看的细节。"}</p>}
    </div>
    {!canvasEnabled && !recordAtPicture && recordButton}
  </div>;
  const canvasContent: Record<string, ReactNode> = {
    picture: showImage && <div className="player-item-inspection__canvas-picture">{image}</div>,
    notes,
    previous: rotation && previousButton,
    next: rotation && nextButton,
    views: rotation || showModel ? <div className="player-item-inspection__canvas-views">
      {angle}{showImage && <small>{turnHint}</small>}
    </div> : viewTabs,
    zoom: zoomTools,
    record: recordButton,
  };

  return <dialog ref={dialog} className="player-item-inspection" aria-labelledby={titleId} data-device={device}
    onContextMenu={itemBookMouseBack(rightClickBack, close)}
    onFocusCapture={event => {
      const action = event.target instanceof HTMLButtonElement ? event.target.dataset.gameplayAction : undefined;
      if (event.target instanceof Element && event.target.closest(".player-item-inspection-tools")) return;
      focusedControl.current = action === "inspectRecorded" || action === "inspectTool" ? "inspectRecord" : action ?? null;
    }}
    onCancel={event => { event.preventDefault(); close(); }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
      if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && event.target instanceof HTMLButtonElement &&
        (event.target.dataset.gameplayAction === "inspectPrevious" || event.target.dataset.gameplayAction === "inspectNext")) {
        event.preventDefault();
        const action = event.key === "ArrowLeft" ? "inspectPrevious" : "inspectNext";
        event.currentTarget.querySelector<HTMLButtonElement>(`[data-gameplay-action="${action}"]`)?.click();
      }
    }}>
    <header>
      <h2 id={titleId}>{name} · 查看细节</h2>
      <GameplayActionButton action="inspectBack" look={buttonLook("inspectBack")} media={media}
        ref={closeButton} onClick={close}>返回道具</GameplayActionButton>
    </header>
    {canvasEnabled ? <div className="player-item-inspection__canvas" role="group" aria-label="道具检查画布">
      <GameplayRegionWindow regions={canvasRegions} layout={canvas} renderRegion={id => canvasContent[id]}/>
    </div> : <>
      {viewTabs}
      <div className="player-item-inspection__body" data-arrangement={arrangement} data-image={showImage} data-points={hasNotes}>
        {arrangement.startsWith("notes-") ? [notes, picture] : [picture, notes]}
      </div>
    </>}
    {modelView && !showModel && <p role="status">{hasNotes ? "模型暂不可用，可使用检查点列表。" : "模型暂不可用。"}</p>}
    {!showImage && !hasNotes && <p role="status">插画暂不可用。</p>}
    {active?.tool && toolPicker?.key === pointKey && <InspectionToolPicker
      trigger={toolPicker.trigger} rightClickBack={rightClickBack} pointLabel={active.label} rule={active.tool} media={media} device={device}
      tools={tools.flatMap(tool => {
        const { quantity } = sharedItemHolding(tool, values);
        return quantity ? [{ id: tool.id, name: tool.name, quantity }] : [];
      })}
      onUse={recordPoint} onClose={() => setToolPicker(undefined)} />}
  </dialog>;
}

function InspectionToolPicker({ trigger, pointLabel, rule, media, device, tools, rightClickBack, onUse, onClose }: {
  trigger: HTMLButtonElement;
  rightClickBack: boolean;
  pointLabel: string;
  rule: SharedItemInspectionTool;
  media: readonly PlayerMediaAssetSourceV1[];
  device: GameplayDevice;
  tools: readonly { id: string; name: string; quantity: number }[];
  onUse: (itemId: string) => Promise<ItemInspectionRecordResult>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const returnFocused = useRef(false);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState("");
  const [message, setMessage] = useState("");
  const [wiping, setWiping] = useState(false);
  const [wipePhase, setWipePhase] = useState<SharedItemWipePhase>("wipe");
  const titleId = useId();
  const selectedTool = tools.find(tool => tool.id === selection);
  const wipe = wiping ? rule.wipe : undefined;
  const board = wipe && sharedItemWipeWindow(wipe, wipePhase, device);
  const headingInBoard = !!board?.enabled && !!board.positions.heading;
  const backInBoard = !!board?.enabled && !!board.positions.back;
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (typeof panel.showModal === "function") panel.showModal();
    else panel.setAttribute("open", "");
    cancelButton.current?.focus({ preventScroll: true });
    return () => {
      if (panel.open && typeof panel.close === "function") panel.close();
      const parent = trigger.closest(".player-item-inspection");
      requestAnimationFrame(() => {
        if (!parent?.isConnected) return;
        const target = trigger.isConnected ? trigger : parent.querySelector<HTMLButtonElement>('[data-gameplay-action="inspectBack"]');
        target?.focus({ preventScroll: true });
      });
    };
  }, [trigger]);
  useLayoutEffect(() => {
    if (wiping && rule.wipe && sharedItemWipeStageList(rule.wipe)[0] === "trace") return;
    const confirm = confirmButton.current;
    const target = !wiping && confirm?.getAttribute("aria-disabled") === "false" ? confirm : cancelButton.current;
    target?.focus({ preventScroll: true });
  }, [wiping, rule.wipe]);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel || !returnFocused.current) return;
    const active = panel.ownerDocument.activeElement;
    if (active === panel || active === panel.ownerDocument.body) cancelButton.current?.focus({ preventScroll: true });
  }, [backInBoard, device, wipePhase]);
  async function confirm(completedWipe = false) {
    if (!selectedTool || pending.current) return;
    if (selectedTool.id === rule.itemId && rule.wipe && !completedWipe) {
      setMessage("");
      setWipePhase(sharedItemWipeStageList(rule.wipe)[0] ?? "wipe");
      setWiping(true);
      return;
    }
    pending.current = true;
    setBusy(true);
    setMessage("");
    const result = await onUse(selectedTool.id);
    if (result === "recorded") onClose();
    else {
      pending.current = false;
      setBusy(false);
      setMessage(result === "mismatch" ? rule.mismatch : "暂时无法使用这件道具，可以重试。");
    }
  }
  function cancel() {
    if (pending.current) return;
    if (wiping) {
      setMessage("");
      setWiping(false);
    } else onClose();
  }
  const heading = <div className="player-item-wipe__heading">
    <h2 id={titleId}>{wipe ? sharedItemWipeDialogTitle(wipe, wipePhase) : "选择道具"}</h2>
    {!wipe?.phaseHeadings?.[wipePhase]?.hideContext && <p>{wipe && selectedTool ? `${pointLabel} · ${selectedTool.name}` : pointLabel}</p>}
  </div>;
  const back = <InspectionGestureButton ref={cancelButton} aria-disabled={busy} onActivate={cancel} keepTouchFocus={backInBoard}
    onFocus={() => { returnFocused.current = true; }} onBlur={event => {
      const next = event.relatedTarget;
      if (next && next !== event.currentTarget.ownerDocument.body && next !== dialog.current) returnFocused.current = false;
    }}
    presentation={wipe ? { action: sharedItemWipeButtonActions.back, look: wipe.buttonLooks?.[wipePhase]?.back, media } : undefined}>
    {wipe ? sharedItemWipeButtonLabels[wipePhase].back : "取消"}
  </InspectionGestureButton>;
  return <dialog ref={dialog} className="player-item-inspection-tools" aria-labelledby={titleId}
    onContextMenu={itemBookMouseBack(rightClickBack, cancel)}
    data-wipe-phase={wipe ? wipePhase : undefined}
    data-wipe-board={board?.enabled ? device : undefined}
    data-wipe-header={headingInBoard && backInBoard ? "canvas" : undefined}
    onPointerDownCapture={clearInspectionTouchActivation} onClickCapture={suppressInspectionTouchClick}
    onCancel={event => { event.stopPropagation(); event.preventDefault(); cancel(); }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      }
    }}>
    {(!headingInBoard || !backInBoard) && <header>{!headingInBoard && heading}{!backInBoard && back}</header>}
    {wipe ? <ItemInspectionWipe settings={wipe} media={media} device={device} busy={busy} message={message}
      windowHeading={headingInBoard ? heading : undefined} windowBack={backInBoard ? back : undefined}
      onPhaseChange={setWipePhase} onTraceMiss={hint => { setMessage(hint); setWiping(false); }}
      onRecord={() => void confirm(true)} /> : <>
    <div className="player-item-inspection-tools__body">
      {tools.length === 0 && <p>当前没有可用道具。</p>}
      <div className="player-item-inspection-tools__choices" role="group" aria-label="持有的道具">
        {tools.map(tool => <button type="button" key={tool.id} aria-pressed={selection === tool.id} aria-disabled={busy}
          onClick={() => { if (!pending.current) { setSelection(tool.id); setMessage(""); } }}>
          <span>{tool.name}</span><span>×{tool.quantity}</span>
        </button>)}
      </div>
      {message && <p className="player-item-inspection-tools__message" role="status">{message}</p>}
    </div>
    <footer><InspectionGestureButton data-primary="" ref={confirmButton} aria-disabled={!selectedTool || busy}
      keepTouchFocus={!!rule.wipe && selectedTool?.id === rule.itemId} onActivate={() => void confirm()}>
      {busy ? "正在使用…" : "确认使用"}
    </InspectionGestureButton></footer>
    </>}
  </dialog>;
}
