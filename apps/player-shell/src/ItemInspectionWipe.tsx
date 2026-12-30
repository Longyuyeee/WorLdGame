import { useId, useLayoutEffect, useMemo, useRef, useState, type ComponentPropsWithRef, type CSSProperties,
  type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { sharedItemWipeButtonActions, sharedItemWipeButtonLabels, sharedItemWipeClearBatch, sharedItemWipeGrid, sharedItemWipeProgress, sharedItemWipeRegionPosition, sharedItemWipeStageList, sharedItemWipeTargetCells, sharedItemWipeTraceTargets,
  sharedItemWipeTraceBeforeClear, sharedItemWipeWindow, sharedItemWipeWindowRegions, type GameplayDevice, type SharedItemInspectionWipe,
  type SharedItemWipePhase } from "@world-studio/project-domain";
import { GameplayRegionWindow } from "./GameplayRegionGrid";
import { GameplayActionButton } from "./GameplayActionButton";
import { NativeAtlasImage } from "./NativeAtlasImage";
import { useWipeMicrophone } from "./use-wipe-microphone";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

const { columns, rows } = sharedItemWipeGrid;
type SurfacePosition = { x: number; y: number };
const traceMoves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const;
const wipeWindowRegions = Object.keys(sharedItemWipeWindowRegions).map(id => ({ id, columns: 12, align: "fill" as const }));
type WipeControl = "picture" | "assist" | "primary";
const inspectionTouchActivations = new WeakMap<HTMLDialogElement, { time: number; x: number; y: number }>();

export function clearInspectionTouchActivation(event: PointerEvent<HTMLDialogElement>) {
  inspectionTouchActivations.delete(event.currentTarget);
}

export function suppressInspectionTouchClick(event: MouseEvent<HTMLDialogElement>) {
  const activation = inspectionTouchActivations.get(event.currentTarget);
  if (!activation || event.detail === 0 || event.timeStamp - activation.time > 700 ||
      Math.hypot(event.clientX - activation.x, event.clientY - activation.y) >= 10) return;
  inspectionTouchActivations.delete(event.currentTarget);
  event.preventDefault();
  event.stopPropagation();
}

function tracePinPosition(cell: number): CSSProperties {
  return { left: `${(cell % columns + 0.5) * 100 / columns}%`, top: `${(Math.floor(cell / columns) + 0.5) * 100 / rows}%` };
}

function surfaceClip(cells: Iterable<number>, invert = false) {
  const outer = invert ? "0% 0%,100% 0%,100% 100%,0% 100%,0% 0%" : "0% 0%";
  // Return to the origin after each rectangle so connecting edges retrace.
  const rectangles = Array.from(cells, cell => {
    const column = cell % columns, row = Math.floor(cell / columns);
    const left = column * 100 / columns, right = (column + 1) * 100 / columns;
    const top = row * 100 / rows, bottom = (row + 1) * 100 / rows;
    return `${left}% ${top}%,${left}% ${bottom}%,${right}% ${bottom}%,${right}% ${top}%,${left}% ${top}%,0% 0%`;
  });
  return rectangles.length ? `polygon(evenodd,${outer},${rectangles.join(",")})` : undefined;
}

export function InspectionGestureButton({ onActivate, keepTouchFocus = false, presentation, ...props }: Omit<ComponentPropsWithRef<"button">, "onClick"> & {
  onActivate: () => void;
  keepTouchFocus?: boolean;
  presentation?: Pick<ComponentPropsWithRef<typeof GameplayActionButton>, "action" | "look" | "media"> | undefined;
}) {
  const tap = useRef<{ id: number; x: number; y: number } | undefined>(undefined);
  const enabled = !props.disabled && props["aria-disabled"] !== true;
  const buttonProps: ComponentPropsWithRef<"button"> = { ...props, type: "button", onPointerDown: event => {
    tap.current = enabled && event.isPrimary && event.pointerType === "touch"
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined;
    // The next phase may move this button before a touch's compatibility mouse events.
    if (keepTouchFocus && tap.current) event.preventDefault();
  }, onPointerUp: event => {
    const start = tap.current;
    if (start?.id !== event.pointerId) return;
    tap.current = undefined;
    if (!enabled || Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 10 ||
      !event.currentTarget.contains(event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY))) return;
    // A delayed click can land on a different control when the dialog changes phase.
    const dialog = event.currentTarget.closest("dialog");
    if (dialog) inspectionTouchActivations.set(dialog, { time: event.timeStamp, x: event.clientX, y: event.clientY });
    onActivate();
  }, onPointerCancel: event => {
    if (tap.current?.id === event.pointerId) tap.current = undefined;
  }, onClick: () => {
    if (enabled) onActivate();
  } };
  return presentation ? <GameplayActionButton {...buttonProps} {...presentation} /> : <button {...buttonProps} />;
}

export function ItemInspectionWipe({ settings, media, device, busy, message, windowHeading, windowBack, onRecord, onPhaseChange, onTraceMiss }: {
  settings: SharedItemInspectionWipe;
  media: readonly PlayerMediaAssetSourceV1[];
  device: GameplayDevice;
  busy: boolean;
  message: string;
  windowHeading?: ReactNode;
  windowBack?: ReactNode;
  onRecord: () => void;
  onPhaseChange: (phase: SharedItemWipePhase) => void;
  onTraceMiss: (message: string) => void;
}) {
  const instructionId = useId();
  const surface = useRef<HTMLDivElement>(null);
  const assist = useRef<HTMLButtonElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const focusedControl = useRef<WipeControl | undefined>(undefined);
  const stroke = useRef<{ id: number; phase: SharedItemWipePhase; previous: SurfacePosition | undefined; hit: boolean; outside: boolean } | undefined>(undefined);
  const traceTap = useRef<{ id: number; x: number; y: number } | undefined>(undefined);
  const [applied, setApplied] = useState<ReadonlySet<number>>(() => new Set());
  const [cleared, setCleared] = useState<ReadonlySet<number>>(() => new Set());
  const [missedRegion, setMissedRegion] = useState(false);
  const [selected, setSelected] = useState<number>();
  const [traceFailure, setTraceFailure] = useState<"miss" | "duplicate" | "order">();
  const [confirmedTraces, setConfirmedTraces] = useState<ReadonlyMap<number, number>>(() => new Map());
  const [failedCover, setFailedCover] = useState(false);
  const [failedInitial, setFailedInitial] = useState(false);
  const [failedReveal, setFailedReveal] = useState(false);
  const cover = media.find(asset => asset.assetId === settings.coverImage && asset.mimeType.startsWith("image/"));
  const initial = media.find(asset => asset.assetId === settings.initialImage && asset.mimeType.startsWith("image/"));
  const reveal = media.find(asset => asset.assetId === settings.revealImage && asset.mimeType.startsWith("image/"));
  const region = settings.region;
  const stages = useMemo(() => sharedItemWipeStageList(settings), [settings]);
  const trace = stages.includes("trace") ? settings.trace : undefined;
  const usesClear = stages.includes("wipe");
  const traceBeforeClear = sharedItemWipeTraceBeforeClear(settings);
  const traceTargets = useMemo(() => trace ? sharedItemWipeTraceTargets(trace) : [], [trace]);
  const multipleTraces = traceTargets.length > 1;
  const orderedTraces = trace?.order === "sequence";
  const nextTraceIndex = traceTargets.findIndex((_, index) => !confirmedTraces.has(index));
  const nextTrace = traceTargets[nextTraceIndex];
  const traceFound = !!trace && nextTraceIndex < 0;
  const target = useMemo(() => sharedItemWipeTargetCells(region), [region]);
  const targetSet = useMemo(() => new Set(target), [target]);
  const preparation = stages.includes("apply") ? settings.preparation : undefined;
  const appliedPercent = sharedItemWipeProgress(applied, target);
  const needsPreparation = !!preparation && appliedPercent < preparation.threshold;
  const clearTarget = preparation ? target.filter(cell => applied.has(cell)) : target;
  const percent = needsPreparation ? 0 : sharedItemWipeProgress(cleared, clearTarget);
  const revealed = usesClear && !needsPreparation && percent >= settings.threshold;
  const pending = { apply: needsPreparation, wipe: !revealed, trace: !traceFound, record: true };
  const phase = stages.find(stage => pending[stage]) ?? "record";
  const applying = phase === "apply";
  const locating = phase === "trace";
  const complete = phase === "record";
  const earlyTrace = locating && traceBeforeClear;
  const appliedOnlyResult = complete && stages.at(-2) === "apply";
  const previousPhase = useRef<SharedItemWipePhase>(phase);
  const batch = settings.clearBatch;
  const board = sharedItemWipeWindow(settings, phase, device);
  const microphoneConfig = phase === "wipe" ? settings.clearMicrophone : undefined;
  const microphone = useWipeMicrophone(microphoneConfig, clearNextBatch);
  const microphoneHint = useId();
  const position = selected === undefined ? undefined : { column: selected % columns, row: Math.floor(selected / columns) };
  useLayoutEffect(() => {
    onPhaseChange(phase);
  }, [onPhaseChange, phase]);
  useLayoutEffect(() => {
    const from = previousPhase.current;
    const beganClearing = phase === "wipe" && from !== phase;
    previousPhase.current = phase;
    if (beganClearing) setMissedRegion(false);
    const readyToRecord = complete && (from === "apply" || traceFound || batch !== undefined || focusedControl.current === "assist");
    const target = beganClearing ? assist.current : locating ? surface.current :
      (applying && from === "trace" || readyToRecord) ? primary.current : null;
    if (!target) return;
    target.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => {
      const dialog = target.closest("dialog");
      const owner = target.ownerDocument;
      if (dialog?.open && (owner.activeElement === owner.body || owner.activeElement === dialog))
        target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [phase, applying, locating, complete, batch, traceFound]);
  useLayoutEffect(() => {
    const element = focusedControl.current === "picture" ? surface.current :
      focusedControl.current === "assist" ? assist.current : focusedControl.current === "primary" ? primary.current : null;
    if (!element) return;
    const active = element.ownerDocument.activeElement;
    if (active === element.ownerDocument.body || active === element.closest("dialog")) element.focus({ preventScroll: true });
  }, [device, board]);

  function focusControl(control: WipeControl) {
    return {
      onFocus: () => { focusedControl.current = control; },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (event.relatedTarget && event.relatedTarget !== event.currentTarget.ownerDocument.body) focusedControl.current = undefined;
      },
    };
  }

  function selectTrace(column: number, row: number) {
    setSelected(row * columns + column);
    setTraceFailure(undefined);
  }
  function confirmTrace() {
    if (!locating || !trace || selected === undefined) return;
    const index = traceTargets.findIndex(({ region }) => sharedItemWipeTargetCells(region).includes(selected));
    if (index < 0) {
      if (settings.traceMiss === "return") {
        const retryRegion = orderedTraces ? nextTrace?.region : trace.region;
        onTraceMiss(retryRegion?.missHint || "位置不正确，请重新选择道具。");
      } else setTraceFailure("miss");
    }
    else if (confirmedTraces.has(index)) setTraceFailure("duplicate");
    else if (orderedTraces && index !== nextTraceIndex) setTraceFailure("order");
    else {
      setTraceFailure(undefined);
      setConfirmedTraces(current => current.has(index) ? current : new Map(current).set(index, selected));
      if (confirmedTraces.size + 1 < traceTargets.length) surface.current?.focus({ preventScroll: true });
    }
  }

  function clear(indices?: readonly number[]) {
    setCleared(current => {
      const eligible = indices === undefined ? clearTarget.filter(cell => !current.has(cell)).slice(0, batch ?? sharedItemWipeClearBatch.start)
        : preparation ? indices.filter(cell => applied.has(cell)) : indices;
      if (sharedItemWipeProgress(current, clearTarget) >= settings.threshold || eligible.every(index => current.has(index))) return current;
      return new Set([...current, ...eligible]);
    });
  }

  function clearNextBatch() {
    setMissedRegion(false);
    clear();
  }

  function apply(ids: readonly number[]) {
    if (!preparation) return;
    const eligible = ids.filter(cell => targetSet.has(cell));
    setApplied(current => {
      if (sharedItemWipeProgress(current, target) >= preparation.threshold || eligible.every(cell => current.has(cell))) return current;
      return new Set([...current, ...eligible]);
    });
  }

  function wipe(event: PointerEvent<HTMLDivElement>) {
    const pointer = stroke.current;
    if (!pointer || event.pointerId !== pointer.id || pointer.phase !== phase || revealed || busy) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width * columns;
    const y = (event.clientY - box.top) / box.height * rows;
    if (!(x >= 0 && x < columns && y >= 0 && y < rows)) {
      pointer.previous = undefined;
      return;
    }
    const previous = pointer.previous ?? { x, y };
    pointer.previous = { x, y };
    const dx = x - previous.x, dy = y - previous.y;
    const segments = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2));
    const indices = Array.from({ length: segments + 1 }, (_, index) => {
      const fraction = index / segments;
      return Math.floor(previous.x + dx * fraction) + columns * Math.floor(previous.y + dy * fraction);
    });
    if (region) {
      const accepts = (cell: number) => !applying && preparation ? applied.has(cell) : targetSet.has(cell);
      pointer.hit ||= indices.some(accepts);
      pointer.outside ||= indices.some(cell => !accepts(cell));
    }
    (applying ? apply : clear)(indices);
  }

  function stopStroke(event: PointerEvent<HTMLDivElement>, finished = false) {
    const pointer = stroke.current;
    if (pointer?.id !== event.pointerId) return;
    stroke.current = undefined;
    if (finished && region && pointer.phase === phase) setMissedRegion(pointer.outside && !pointer.hit);
  }

  function finishPointer(event: PointerEvent<HTMLDivElement>) {
    const tap = traceTap.current;
    if (tap?.id !== event.pointerId) {
      stopStroke(event, true);
      return;
    }
    traceTap.current = undefined;
    if (!locating || Math.hypot(tap.x - event.clientX, tap.y - event.clientY) >= 10) return;
    const box = event.currentTarget.getBoundingClientRect();
    const column = Math.floor((event.clientX - box.left) * columns / box.width);
    const row = Math.floor((event.clientY - box.top) * rows / box.height);
    if (column < 0 || column >= columns || row < 0 || row >= rows) return;
    selectTrace(column, row);
    event.currentTarget.focus({ preventScroll: true });
  }
  function cancelPointer(event: PointerEvent<HTMLDivElement>) {
    if (traceTap.current?.id === event.pointerId) traceTap.current = undefined;
    stopStroke(event);
  }

  const traceHint = traceFailure === "duplicate" ? "这处痕迹已经确认。" : traceFailure === "order" && nextTrace
    ? `请先定位「${nextTrace.label}」。` : (orderedTraces ? nextTrace?.region : trace?.region)?.missHint;
  const hint = locating || revealed ? traceHint : region?.missHint;
  const showMiss = locating ? !!traceFailure : (applying || phase === "wipe") && missedRegion;
  const showTracePositions = locating || complete && !traceBeforeClear && !appliedOnlyResult;
  const showCursor = showTracePositions && selected !== undefined &&
    (!multipleTraces || !!traceFailure || ![...confirmedTraces.values()].includes(selected));
  const instruction = <p id={instructionId}>{phase === "record" ? "确认后记录这条线索。" :
    locating && trace ? trace.instruction : applying && preparation ? preparation.instruction : settings.instruction}</p>;
  const processing = !!preparation && (applying || phase === "wipe" || appliedOnlyResult);
  const initialArt = (processing || earlyTrace) && !failedInitial ? initial : undefined;
  const revealDisplayed = earlyTrace ? !initialArt : !processing || cleared.size > 0;
  const coveredCells = processing ? [...applied].filter(cell => !cleared.has(cell)) : undefined;
  const coverClip = coveredCells ? surfaceClip(coveredCells) : surfaceClip(cleared, true);
  const picture = <div className="player-item-wipe__surface" ref={surface} {...focusControl("picture")} aria-hidden={!locating} data-frame={settings.frame ?? "wide"}
        data-locating={locating || undefined} tabIndex={locating ? 0 : undefined} role={locating ? "group" : undefined}
        aria-label={locating ? "痕迹选择区" : undefined} aria-describedby={locating ? instructionId : undefined}
        style={{ "--wipe-cover": settings.cover } as CSSProperties}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || complete || busy) return;
          if (!locating && !applying && batch !== undefined) {
            event.preventDefault();
            return;
          }
          event.currentTarget.setPointerCapture(event.pointerId);
          if (locating) traceTap.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          else {
            stroke.current = { id: event.pointerId, phase, previous: undefined, hit: false, outside: false };
            wipe(event);
          }
        }}
        onPointerMove={wipe} onPointerUp={finishPointer}
        onPointerCancel={cancelPointer} onLostPointerCapture={cancelPointer}
        onKeyDown={event => {
          if (!locating) return;
          const move = Object.hasOwn(traceMoves, event.key) ? traceMoves[event.key as keyof typeof traceMoves] : undefined;
          if (move) {
            event.preventDefault();
            if (!position) selectTrace(Math.floor(columns / 2), Math.floor(rows / 2));
            else selectTrace(Math.max(0, Math.min(columns - 1, position.column + move[0])),
              Math.max(0, Math.min(rows - 1, position.row + move[1])));
          } else if (event.key === "Enter") {
            event.preventDefault();
            confirmTrace();
          }
        }}>
        {initialArt && <NativeAtlasImage className="player-item-wipe__art" aria-hidden="true" alt="" src={initialArt.url}
          atlas={initialArt.atlas} canvasSampling={initialArt.canvasSampling} hideResourceError draggable={false}
          onResourceFailure={() => setFailedInitial(true)} onError={() => setFailedInitial(true)} />}
        {revealDisplayed && reveal && !failedReveal && <NativeAtlasImage className="player-item-wipe__art" aria-hidden="true" alt="" src={reveal.url}
          style={processing ? { clipPath: surfaceClip(cleared) } : undefined}
          atlas={reveal.atlas} canvasSampling={reveal.canvasSampling} hideResourceError draggable={false}
          onResourceFailure={() => setFailedReveal(true)} onError={() => setFailedReveal(true)} />}
        {!processing && !initialArt && (settings.overlayMark !== false || !reveal || failedReveal) && <span aria-hidden="true">{settings.mark}</span>}
        {!earlyTrace && (processing || phase === "wipe") && (!coveredCells || coveredCells.length > 0) && <div className="player-item-wipe__cover" style={{ clipPath: coverClip }}>
          {cover && !failedCover && <NativeAtlasImage className="player-item-wipe__art" alt="" src={cover.url}
            atlas={cover.atlas} canvasSampling={cover.canvasSampling} hideResourceError draggable={false}
            onResourceFailure={() => setFailedCover(true)} onError={() => setFailedCover(true)} />}
        </div>}
        {(applying || phase === "wipe") && region?.showOutline && <div className="player-item-wipe__outline" style={sharedItemWipeRegionPosition(region)} />}
        {locating && traceTargets.map(({ region }, index) => region.showOutline && !confirmedTraces.has(index) &&
          (!orderedTraces || index === nextTraceIndex) && <div key={index} className="player-item-wipe__outline" aria-hidden="true"
            style={sharedItemWipeRegionPosition(region)} />)}
        {multipleTraces && showTracePositions && [...confirmedTraces].map(([index, cell]) => <div key={index} className="player-item-wipe__pin"
          aria-hidden="true" data-trace-confirmed="" style={tracePinPosition(cell)}>{index + 1}</div>)}
        {showCursor && selected !== undefined && <div className="player-item-wipe__pin" aria-hidden="true"
          data-wrong={!!traceFailure || undefined} style={tracePinPosition(selected)} />}
      </div>;
  const feedback = <>
      {(applying || appliedOnlyResult) && preparation ? <div className="player-item-wipe__progress">
        <p role="status">{appliedOnlyResult ? "介质已施加" : `已覆盖 ${appliedPercent}% · 需要 ${preparation.threshold}%`}</p>
        <progress aria-label="施加进度" value={Math.min(appliedPercent, preparation.threshold)} max={preparation.threshold} />
      </div> : trace && (locating || complete) && multipleTraces ? <div className="player-item-wipe__trace-progress">
        <p role="status">{traceFound ? "全部痕迹已确认" : `已确认 ${confirmedTraces.size} / ${traceTargets.length}`}</p>
        {orderedTraces && nextTrace && <p>下一处 · {nextTrace.label}</p>}
      </div> : trace && (locating || complete) ? <p className="player-item-wipe__trace-status">
        {traceFound ? "痕迹已确认" : position ? `已选第 ${position.row + 1} 行，第 ${position.column + 1} 列` : "点击画面，或用方向键定位后按回车。"}
      </p> : <div className="player-item-wipe__progress">
        <p>{revealed ? "刻印已显露" : batch !== undefined ? `已清除 ${percent}% · 需要 ${settings.threshold}%` : region ? `目标区域已擦净 ${percent}% · 需要 ${settings.threshold}%` :
          `已擦净 ${percent}% · 目标 ${settings.threshold}%`}</p>
        <progress aria-label={batch === undefined ? "擦拭进度" : "清除进度"} value={Math.min(percent, settings.threshold)} max={settings.threshold} />
      </div>}
      <p className="player-item-wipe__announcement" role="status">{complete ? (usesClear ? `刻印已显露 · ${settings.mark}` : `已完成 · ${settings.mark}`) :
        locating && traceFailure && !hint ? "位置不正确。" :
        locating && position ? `第 ${position.row + 1} 行，第 ${position.column + 1} 列` : ""}</p>
      {(!!hint || multipleTraces && locating) && <div className="player-item-wipe__miss" data-shown={showMiss && !!hint || undefined}>
        <p aria-hidden="true">{hint || "\u00a0"}</p>
        <p role="status">{showMiss ? hint : ""}</p>
      </div>}
      {message && <p className="player-item-inspection-tools__message" role="status">{message}</p>}
    </>;
  const assistButton = (phase === "wipe" || complete && usesClear && !trace && !board?.enabled) && <InspectionGestureButton ref={assist} {...focusControl("assist")} aria-disabled={revealed || busy}
        keepTouchFocus={batch !== undefined}
        presentation={{ action: sharedItemWipeButtonActions.assist, look: settings.buttonLooks?.wipe?.assist, media }}
        onActivate={clearNextBatch}>{batch === undefined ? sharedItemWipeButtonLabels.wipe.assist : "清除一批"}</InspectionGestureButton>;
  const microphoneLook = settings.buttonLooks?.wipe?.mic;
  const listening = microphone.status === "listening";
  const requesting = microphone.status === "requesting";
  const switchLabel = listening ? "关闭麦克风" : requesting ? "取消麦克风请求" : sharedItemWipeButtonLabels.wipe.mic;
  const microphoneControls = microphoneConfig && <div className="player-item-wipe__microphone" role="group" aria-label="声音触发"
    data-listening={listening || undefined}>
    <InspectionGestureButton aria-pressed={listening} aria-describedby={microphoneHint} onActivate={() => void microphone.toggle()}
      presentation={{ action: sharedItemWipeButtonActions.mic,
        look: microphoneLook && (requesting || listening) ? { ...microphoneLook, label: switchLabel } : microphoneLook, media }}>
      {switchLabel}
    </InspectionGestureButton>
    <p id={microphoneHint} role="status">{microphone.hint}</p>
  </div>;
  const primaryLook = settings.buttonLooks?.[phase]?.primary;
  const primaryButton = <InspectionGestureButton ref={primary} {...focusControl("primary")} keepTouchFocus={locating || applying}
        aria-disabled={(locating ? selected === undefined : !complete && !applying) || busy} data-primary=""
        presentation={{ action: sharedItemWipeButtonActions.primary, look: busy && primaryLook ? { ...primaryLook, label: "正在记录…" } : primaryLook, media }}
        onActivate={applying ? () => {
          setMissedRegion(false);
          apply(target.filter(cell => !applied.has(cell)).slice(0, sharedItemWipeClearBatch.start));
        } : locating ? confirmTrace : onRecord}>
        {busy ? "正在记录…" : sharedItemWipeButtonLabels[phase].primary}
      </InspectionGestureButton>;

  if (board?.enabled) {
    const regions: Record<string, ReactNode> = { heading: windowHeading, back: windowBack,
      picture, instruction, feedback, assist: assistButton, primary: primaryButton, mic: microphoneControls };
    return <div className="player-item-inspection-tools__body player-item-wipe__canvas" aria-label="取证自由画布" role="group">
      <GameplayRegionWindow regions={wipeWindowRegions} layout={board} renderRegion={id => regions[id]} />
    </div>;
  }
  return <>
    <div className="player-item-inspection-tools__body player-item-wipe">{instruction}{picture}{feedback}{microphoneControls}</div>
    <footer>{assistButton}{primaryButton}</footer>
  </>;
}
