import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import {
  availableGameplayBox, canPlaceGameplayBox, gameplayWindowMinimum, gameplayWindowOverlapAllowed,
  type GameplayBox, type GameplayDevice, type GameplayWindowLayout,
} from "@world-studio/project-domain";
import { gameplayWindowBoxStyle } from "@world-studio/player-shell";

type WindowRegion = { readonly id: string; readonly label: string; readonly sample: string };
const fields = [["x", "左边距"], ["y", "上边距"], ["width", "宽度"], ["height", "高度"]] as const;
const boxOrder = (a: GameplayBox, b: GameplayBox) => a.y - b.y || a.x - b.x;

export function GameplayWindowBoardEditor({ controls, device, current, preset, inheritance, previewLabel, initialRegion, regions, image,
  context, overlayAnchor, heightLimits = { min: 500, max: 1000 }, onChange }: {
  readonly controls: ReactNode;
  readonly device: GameplayDevice;
  readonly current: GameplayWindowLayout | undefined;
  readonly preset: GameplayWindowLayout;
  readonly inheritance?: { readonly layout: GameplayWindowLayout | undefined; readonly label?: string; readonly notice?: string } | undefined;
  readonly previewLabel: string;
  readonly initialRegion: string;
  readonly regions: readonly WindowRegion[];
  readonly image: string | undefined;
  readonly context?: ReactNode;
  readonly overlayAnchor?: string;
  readonly heightLimits?: { readonly min: number; readonly max: number };
  readonly onChange: (layout: GameplayWindowLayout | undefined) => void;
}) {
  const [selectedId, setSelection] = useState(initialRegion);
  const [notice, setNotice] = useState<{ device: GameplayDevice; text: string }>();
  const [draft, setDraft] = useState<{ id: string; box: GameplayBox }>();
  const board = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: string; pointer: number; x: number; y: number; bounds: DOMRect; from: GameplayBox }>(undefined);
  const layout = current ?? inheritance?.layout ?? preset;
  const enabled = current?.enabled === true;
  const { positions, overlays } = layout;
  const selected = regions.find(region => region.id === selectedId) ?? regions.find(region => region.id === initialRegion)!;
  const selection = selected.id;
  const active = positions[selection];
  const positioned = regions.filter(region => positions[region.id]).sort((a, b) => boxOrder(positions[a.id]!, positions[b.id]!));
  const setMessage = (text: string) => setNotice(text ? { device, text } : undefined);
  const canPlace = (id: string, box: GameplayBox, allowed = overlays) =>
    canPlaceGameplayBox(positions, id, box, gameplayWindowMinimum,
      (candidate, other) => gameplayWindowOverlapAllowed(overlayAnchor, allowed, candidate, other));

  function saveBox(id: string, box: GameplayBox) {
    if (!canPlace(id, box)) {
      setMessage("区域不能重叠或超出画布，请调整位置或尺寸。");
      return false;
    }
    setMessage("");
    onChange({ ...layout, positions: { ...positions, [id]: box } });
    return true;
  }
  function addSelected() {
    const box = availableGameplayBox(positions, selection, { width: 24, height: 10 }, gameplayWindowMinimum)
      ?? availableGameplayBox(positions, selection, gameplayWindowMinimum, gameplayWindowMinimum);
    if (box) saveBox(selection, box);
    else setMessage("画布空间不足。可以先缩小其他区域，或把暂时用不到的区域移回网格。");
  }
  function removeSelected() {
    const next = { ...positions };
    delete next[selection];
    const remaining = selection === overlayAnchor ? [] : overlays?.filter(id => id !== selection);
    const { overlays: _overlays, ...rest } = layout;
    onChange({ ...rest, positions: next, ...(remaining?.length ? { overlays: remaining } : {}) });
    setMessage("");
  }
  function setOverlay(checked: boolean, box: GameplayBox) {
    const next = checked ? [...(overlays ?? []), selection] : (overlays ?? []).filter(id => id !== selection);
    if (!canPlace(selection, box, next)) {
      setMessage("请先把区域移出插画，再取消叠放。");
      return;
    }
    const { overlays: _overlays, ...rest } = layout;
    onChange(next.length ? { ...rest, overlays: next } : rest);
    setMessage("");
  }
  function startDrag(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (!enabled || event.button !== 0 || !board.current || gesture.current) return;
    const bounds = board.current.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    setSelection(id);
    setMessage("");
    gesture.current = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, bounds, from: positions[id]! };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function dragBox(event: PointerEvent<HTMLButtonElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    return { id: drag.id, box: { ...drag.from,
      x: Math.max(0, Math.min(100 - drag.from.width, drag.from.x + Math.round(100 * (event.clientX - drag.x) / drag.bounds.width))),
      y: Math.max(0, Math.min(100 - drag.from.height, drag.from.y + Math.round(100 * (event.clientY - drag.y) / drag.bounds.height))),
    } };
  }
  function endDrag(event: PointerEvent<HTMLButtonElement>, apply: boolean) {
    const next = dragBox(event);
    if (!next) return;
    gesture.current = undefined;
    setDraft(undefined);
    const original = positions[next.id]!;
    if (apply && (next.box.x !== original.x || next.box.y !== original.y)) saveBox(next.id, next.box);
  }

  return <div className="gameplay-layout-workspace" data-window-board-editor>
    <section aria-label={previewLabel} className="gameplay-layout-preview">
      {controls}
      <div className="gameplay-layout-stage gameplay-window-editor-stage" data-device={device}>
        {context}
        <div className="gameplay-window-board" ref={board} data-author-window-board
          style={{ "--gameplay-window-height": `${layout.height}px` } as CSSProperties}>
          {positioned.map(region => {
            const box = draft?.id === region.id ? draft.box : positions[region.id]!;
            return <button key={region.id} type="button" className="gameplay-window-region gameplay-window-editor-region"
              aria-label={region.label} aria-pressed={selection === region.id} data-window-author-region={region.id}
              data-window-overlay={overlays?.includes(region.id) || undefined}
              data-window-invalid={draft?.id === region.id && !canPlace(region.id, box) || undefined}
              style={gameplayWindowBoxStyle(box)} onClick={() => setSelection(region.id)}
              onPointerDown={event => startDrag(event, region.id)} onPointerMove={event => {
                const next = dragBox(event);
                if (next) setDraft(next);
              }} onPointerUp={event => endDrag(event, true)} onPointerCancel={event => endDrag(event, false)}
              onLostPointerCapture={event => endDrag(event, false)}>
              {region.id === "picture" && image && <img src={image} alt="" draggable={false}/>}
              <strong>{region.label}</strong><span>{region.sample}</span>
            </button>;
          })}
          {!positioned.length && <p className="gameplay-window-editor-empty">从右侧选择一个区域，放入自由布局。</p>}
        </div>
      </div>
    </section>
    <section className="gameplay-layout-inspector" aria-label="窗口摆放设置">
      <label>窗口布局<select aria-label="窗口布局" value={inheritance && !current ? "inherit" : enabled ? "board" : "grid"} onChange={event => {
        setMessage("");
        onChange(event.target.value === "inherit" ? undefined : { ...(current ?? preset), enabled: event.target.value === "board" });
      }}>
        {inheritance && <option value="inherit">{inheritance.label ?? "跟随浏览道具"}</option>}
        <option value="grid">常规布局</option><option value="board">自由摆放</option>
      </select></label>
      {enabled ? <>
        <label>画布高度（像素）<input aria-label="画布高度（像素）" key={`${device}:${layout.height}`} type="number"
          min={heightLimits.min} max={heightLimits.max} defaultValue={layout.height}
          onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} onBlur={event => {
            const height = event.currentTarget.valueAsNumber;
            if (!Number.isInteger(height) || height < heightLimits.min || height > heightLimits.max) {
              event.currentTarget.value = String(layout.height);
              setMessage(`画布高度可设为 ${heightLimits.min}–${heightLimits.max} 像素。`);
            } else if (height !== layout.height) {
              setMessage("");
              onChange({ ...layout, height });
            }
          }}/></label>
        <label>当前区域<select aria-label="当前区域" value={selection} onChange={event => { setSelection(event.target.value); setMessage(""); }}>
          {regions.map(region => <option key={region.id} value={region.id}>
            {region.label}{positions[region.id] ? "" : " · 网格或原位"}
          </option>)}
        </select></label>
        {active ? <>
          {overlayAnchor && selection !== overlayAnchor && Object.hasOwn(positions, overlayAnchor) &&
            <label className="gameplay-window-editor-overlay">
              <input type="checkbox" checked={overlays?.includes(selection) ?? false}
                onChange={event => setOverlay(event.target.checked, active)}/>叠放到插画上
            </label>}
          <fieldset className="gameplay-window-editor-fields">
            <legend>位置与尺寸（%）</legend>
            {fields.map(([field, label]) => <label key={`${device}:${selection}:${field}:${active[field]}`}>{label}
              <input aria-label={label} type="number" min={0} max={100} defaultValue={active[field]}
                onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} onBlur={event => {
                  const value = event.currentTarget.valueAsNumber;
                  if (active[field] !== value && !saveBox(selection, { ...active, [field]: value })) {
                    event.currentTarget.value = String(active[field]);
                  }
                }}/>
            </label>)}
          </fieldset>
          <button type="button" onClick={removeSelected}>移回网格或原位</button>
        </> : <button type="button" onClick={addSelected}>把{selected.label}放入画布</button>}
        <small>拖动区域即可摆放。未定位的区域接在画布下方。单个按钮移出画布后，回到它原来的区域或网格位置。</small>
      </> : <small>{inheritance && !current ? inheritance.notice ?? "正在沿用该设备的浏览布局。选择「自由摆放」可以单独设置出示或使用界面。" :
        "选择「自由摆放」即可调整画布中的位置与尺寸。"}</small>}
      {notice?.device === device && <p className="gameplay-window-editor-status" role="status">{notice.text}</p>}
    </section>
  </div>;
}
