import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  defaultSharedItemWipeRegion, SHARED_ITEM_WIPE_TRACE_LIMIT, sharedItemWipeGrid, sharedItemWipeRegionPosition,
  sharedItemWipeTargetCells, sharedItemWipeTraceOverlaps, sharedItemWipeTraceTargets,
  type JsonObject, type SharedItemInspectionWipe, type SharedItemWipeRegion, type SharedItemWipeTrace,
  type SharedItemWipeTraceOrder,
} from "@world-studio/project-domain";
import type { BlobDigest } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import { ReadingEffectNumberField } from "./ReadingTextFields";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function useWipeArtwork(source: JsonObject | undefined, reader: AssetLibraryReader | null) {
  const { digest, mimeType } = source ?? {};
  const [preview, setPreview] = useState<{ digest: string; url: string }>();
  useEffect(() => {
    if (!reader || typeof digest !== "string" || typeof mimeType !== "string") return;
    let active = true, objectUrl = "";
    void reader.read(digest as BlobDigest).then(bytes => {
      if (!bytes || !active) return;
      objectUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
      setPreview({ digest, url: objectUrl });
    }).catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [reader, digest, mimeType]);
  return preview?.digest === digest ? preview?.url : undefined;
}

const { columns, rows } = sharedItemWipeGrid;
function position(event: PointerEvent<HTMLDivElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    column: Math.max(0, Math.min(columns - 1, Math.floor((event.clientX - box.left) * columns / box.width))),
    row: Math.max(0, Math.min(rows - 1, Math.floor((event.clientY - box.top) * rows / box.height))),
  };
}

export function WipeRegionDialog({ purpose, settings, source, reader, location, onApply, onClose }: {
  purpose: "wipe" | "trace";
  settings: SharedItemInspectionWipe;
  source: JsonObject | undefined;
  reader: AssetLibraryReader | null;
  location: string;
  onApply: (draft: { region: SharedItemWipeRegion; trace?: SharedItemWipeTrace }) => void;
  onClose: () => void;
}) {
  const trace = purpose === "trace";
  const [targets, setTargets] = useState(() => trace && settings.trace ? sharedItemWipeTraceTargets(settings.trace) : [{
    label: "痕迹 1",
    region: trace ? { ...defaultSharedItemWipeRegion, missHint: "这个位置没有正确的痕迹。" } : settings.region ?? defaultSharedItemWipeRegion,
  }]);
  const [active, setActive] = useState(0);
  const [order, setOrder] = useState<SharedItemWipeTraceOrder>(settings.trace?.order ?? "any");
  const [instruction, setInstruction] = useState(settings.trace?.instruction ?? "点击画面里的痕迹，然后确认位置。");
  const targetList = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; start: ReturnType<typeof position>; original: SharedItemWipeRegion } | undefined>(undefined);
  const preview = useWipeArtwork(source, reader);
  const current = targets[active]!;
  const draft = current.region;
  const multi = targets.length > 1;
  const labels = targets.map(target => target.label.trim());
  const problem = !instruction.trim() ? "请填写定位说明。" : labels.includes("") || new Set(labels).size !== labels.length
    ? "请为每处痕迹填写不同的名称。" : sharedItemWipeTraceOverlaps(targets) ? "痕迹区域重叠，请调整框选范围。" : "";
  const occupied = new Set(targets.flatMap(({ region }) => sharedItemWipeTargetCells(region)));
  const free = sharedItemWipeTargetCells().find(cell => !occupied.has(cell));

  function setDraft(update: SharedItemWipeRegion | ((region: SharedItemWipeRegion) => SharedItemWipeRegion)) {
    setTargets(previous => previous.map((target, index) => index === active
      ? { ...target, region: typeof update === "function" ? update(target.region) : update } : target));
  }

  function select(index: number) {
    drag.current = undefined;
    setActive(index);
  }

  function addTrace() {
    if (free === undefined || targets.length >= SHARED_ITEM_WIPE_TRACE_LIMIT) return;
    const label = Array.from({ length: SHARED_ITEM_WIPE_TRACE_LIMIT }, (_, index) =>
      `痕迹 ${(targets.length + index) % SHARED_ITEM_WIPE_TRACE_LIMIT + 1}`)
      .find(name => !labels.includes(name))!;
    setTargets([...targets, { label, region: { column: free % columns, row: Math.floor(free / columns),
      width: 1, height: 1, showOutline: false, missHint: "" } }]);
    select(targets.length);
    focusTrace();
  }

  function focusTrace() {
    requestAnimationFrame(() => targetList.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true }));
  }

  function moveTrace(index: number) {
    const next = [...targets];
    [next[active], next[index]] = [next[index]!, current];
    setTargets(next);
    select(index);
    focusTrace();
  }

  function apply() {
    if (!trace) {
      onApply({ region: { ...draft, missHint: draft.missHint.trim() } });
      return;
    }
    const [first, ...additional] = targets.map(({ label, region }) => ({ label: label.trim(), region: { ...region, missHint: region.missHint.trim() } }));
    if (!first || problem) return;
    onApply({ region: first.region, trace: { region: first.region, instruction: instruction.trim(),
      ...(first.label !== "痕迹 1" ? { label: first.label } : {}), ...(additional.length ? { order, additional } : {}) } });
  }

  function resize(event: PointerEvent<HTMLDivElement>) {
    const move = drag.current;
    if (!move || move.id !== event.pointerId) return;
    const end = position(event);
    setDraft(current => ({ ...current,
      column: Math.min(move.start.column, end.column), row: Math.min(move.start.row, end.row),
      width: Math.abs(move.start.column - end.column) + 1, height: Math.abs(move.start.row - end.row) + 1,
    }));
  }
  function finish(event: PointerEvent<HTMLDivElement>, cancel = false) {
    const move = drag.current;
    if (move?.id !== event.pointerId) return;
    if (cancel) setDraft(move.original);
    else resize(event);
    drag.current = undefined;
  }

  const missLabel = trace ? "选错痕迹时的提示" : "擦到区域外的提示";
  const showMissField = !trace || !multi || order === "sequence" || active === 0;
  return <WorkspaceDialog title={trace ? "定位正确痕迹" : "擦拭目标区域"} location={location} onClose={onClose}
    className="shared-item-inspection-editor item-inspection-wipe-region-dialog"
    footer={<footer>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={trace && !!problem} onClick={apply}>
        {trace ? "采用痕迹" : "采用区域"}
      </button>
    </footer>}>
    {trace && <div className="item-inspection-trace-tools">
      {multi && <label>确认顺序<select aria-label="确认顺序" value={order}
        onChange={event => setOrder(event.currentTarget.value as SharedItemWipeTraceOrder)}>
        <option value="any">不限顺序</option><option value="sequence">按列表顺序</option>
      </select></label>}
      <div ref={targetList} className="item-inspection-wipe-style__switch" role="group" aria-label="痕迹列表">
        {targets.map(({ label }, index) => <button key={index} type="button" aria-pressed={active === index}
          onClick={() => select(index)}>{index + 1} · {label.trim() || "未命名"}</button>)}
        <button type="button" disabled={free === undefined || targets.length >= SHARED_ITEM_WIPE_TRACE_LIMIT} onClick={addTrace}>添加痕迹</button>
      </div>
      {problem && <p role="status">{problem}</p>}
    </div>}
    <div className="item-inspection-wipe-region-editor">
      <div>
        <div className="item-inspection-wipe-region-preview" role="img" aria-label={trace ? "痕迹区域预览" : "擦拭区域预览"}
          data-frame={settings.frame ?? "wide"} style={{ backgroundSize: `${100 / columns}% ${100 / rows}%` }}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { id: event.pointerId, start: position(event), original: draft };
            resize(event);
          }}
          onPointerMove={resize} onPointerUp={event => finish(event)}
          onPointerCancel={event => finish(event, true)} onLostPointerCapture={event => finish(event, true)}>
          {preview && <img src={preview} alt="" draggable={false} />}
          {(!preview || settings.overlayMark !== false) && <strong>{settings.mark}</strong>}
          {targets.map(({ region }, index) => <div key={index} className="item-inspection-wipe-region-selection"
            data-trace-inactive={index !== active || undefined} style={sharedItemWipeRegionPosition(region)}>
            {trace && multi && <span>{index + 1}</span>}
          </div>)}
        </div>
        <small>{trace ? "选中一处痕迹后在定位底图上框选，各区域可以相邻。" : "在画面上拖出目标区域，或填写位置和大小。"}</small>
      </div>
      <div className="item-inspection-author-fields">
        {trace && <label>痕迹名称<input aria-label="痕迹名称" maxLength={36} value={current.label}
          onChange={event => {
            const label = event.currentTarget.value;
            setTargets(previous => previous.map((entry, index) => index === active ? { ...entry, label } : entry));
          }} /></label>}
        {trace && multi && <div className="item-inspection-wipe-style__switch">
          <button type="button" disabled={active === 0} onClick={() => moveTrace(active - 1)}>上移</button>
          <button type="button" disabled={active === targets.length - 1} onClick={() => moveTrace(active + 1)}>下移</button>
          <button type="button" onClick={() => {
            setTargets(targets.filter((_, index) => active !== index));
            select(Math.min(active, targets.length - 2));
            focusTrace();
          }}>移除痕迹</button>
        </div>}
        <div className="item-inspection-author-coordinates">
          <ReadingEffectNumberField label="起始列" min={1} max={columns} step={1} value={draft.column + 1}
            onChange={column => setDraft(current => ({ ...current, column: column - 1, width: Math.min(current.width, columns - column + 1) }))} />
          <ReadingEffectNumberField label="起始行" min={1} max={rows} step={1} value={draft.row + 1}
            onChange={row => setDraft(current => ({ ...current, row: row - 1, height: Math.min(current.height, rows - row + 1) }))} />
          <ReadingEffectNumberField label="横跨格数" min={1} max={columns - draft.column} step={1} value={draft.width}
            onChange={width => setDraft(current => ({ ...current, width }))} />
          <ReadingEffectNumberField label="纵跨格数" min={1} max={rows - draft.row} step={1} value={draft.height}
            onChange={height => setDraft(current => ({ ...current, height }))} />
        </div>
        <label className="item-inspection-author-tool__consume">
          <input type="checkbox" checked={draft.showOutline}
            onChange={event => setDraft({ ...draft, showOutline: event.currentTarget.checked })} />
          玩家可见区域边框
        </label>
        {trace && <label>定位痕迹时的说明
          <textarea aria-label="定位痕迹时的说明" rows={2} maxLength={240} value={instruction}
            onChange={event => setInstruction(event.currentTarget.value)} />
        </label>}
        {showMissField && <label>{missLabel}
          <textarea aria-label={missLabel} rows={3} maxLength={120} value={draft.missHint}
            onChange={event => setDraft({ ...draft, missHint: event.currentTarget.value })} />
        </label>}
        <small>{!showMissField ? "不限顺序时，未命中提示在第一处痕迹中设置。" : trace ? "留空时，选错会标记所选位置。" : "留空时，擦到区域外不显示提示。"}</small>
      </div>
    </div>
  </WorkspaceDialog>;
}
