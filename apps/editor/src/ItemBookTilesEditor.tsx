import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  availableItemTilePosition, canPlaceItemTile, defaultItemTileBoard, defaultItemTileProfile, ITEM_TILE_BOARD_MIN_SPAN,
  itemBookSections, itemTileContent, orderedItemTiles, partitionItemTileBoard, readSharedInventory,
  type CanonicalProject, type GameplayDevice, type ItemTileBoardLayout, type ItemTileOverride, type ItemTilePosition, type ItemTileProfile, type SharedItem,
} from "@world-studio/project-domain";
import { ItemBookTile, ItemBookTileBoard, ItemBookTileGrid } from "@world-studio/player-shell";
import type { AssetLibraryReader } from "./asset-library-card";
import { useAppearanceFlowAssets } from "./use-appearance-flow-assets";

const examples: readonly SharedItem[] = [
  { id: "sample_record", name: "维修记录", detail: "记录里留着交接人的签字。", stock: "", image: "", limit: 1 },
  { id: "sample_key", name: "值班钥匙", detail: "打开值班室的钥匙。", stock: "", image: "", limit: 1 },
  { id: "sample_register", name: "登记簿", detail: "记下了每次交接的时间。", stock: "", image: "", limit: 1 },
];
const fields = [
  ["columns", "网格列数", [1, 2, 3, 4, 5, 6], "列"],
  ["gap", "道具格间距", [4, 6, 8, 10, 12, 16, 20, 24], "px"],
  ["height", "道具格高度", [44, 56, 64, 72, 88, 104, 120, 132], "px"],
  ["radius", "道具格圆角", [0, 4, 8, 12, 16, 24, 32], "px"],
] as const;
const colors = [["selectedFill", "选中背景"], ["selectedInk", "选中文字"], ["selectedEdge", "选中边框"]] as const;
const coordinates = [["x", "左侧位置"], ["y", "顶部位置"], ["width", "摆放宽度"], ["height", "摆放高度"]] as const;
type TileUpdates = Partial<Pick<ItemTileProfile,
  (typeof fields)[number][0] | (typeof colors)[number][0] | "content" | "grouped" | "order" | "board">>;
interface BoardGesture {
  readonly id: string;
  readonly pointer: number;
  readonly x: number;
  readonly y: number;
  readonly area: DOMRect;
  readonly initial: ItemTilePosition;
  next?: ItemTilePosition;
}

export function ItemBookTilesEditor({ controls, project, reader, device, current, onChange }: {
  readonly controls: ReactNode;
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader | null;
  readonly device: GameplayDevice;
  readonly current: ItemTileProfile | undefined;
  readonly onChange: (profile: ItemTileProfile | undefined) => void;
}) {
  const inventory = useMemo(() => readSharedInventory(project), [project]);
  const profile = current ?? defaultItemTileProfile(device);
  const hasItems = inventory.items.length > 0;
  const items = orderedItemTiles(hasItems ? inventory.items : examples, profile);
  const [selection, setSelection] = useState("");
  const [dragging, setDragging] = useState<string>();
  const [notice, setNotice] = useState("");
  const [draftPosition, setDraftPosition] = useState<{ id: string; value: ItemTilePosition }>();
  const boardGesture = useRef<BoardGesture | undefined>(undefined);
  const selected = items.find(item => item.id === selection) ?? items[0]!;
  const index = items.findIndex(item => item.id === selected.id);
  const entries = profile.entries ?? {};
  const entry = Object.hasOwn(entries, selected.id) ? entries[selected.id] : undefined;
  const assets = useAppearanceFlowAssets(null, project, [], reader,
    hasItems && profile.content !== "name" ? [...items.slice(0, 16).map(item => item.image), selected.image] : []);
  const board = profile.board?.enabled ? profile.board : undefined;
  const { placed, automatic } = partitionItemTileBoard(items, board);
  const positions = Object.fromEntries(placed.map(({ item, position }) => [item.id, position]));
  const position = Object.hasOwn(positions, selected.id) ? positions[selected.id] : undefined;
  const isAutomatic = (item: SharedItem) => !Object.hasOwn(positions, item.id);
  const categories = profile.grouped ? inventory.categories ?? [] : [];
  const sections = itemBookSections(automatic, categories);
  const validSeries = new Set(categories.map(category => category.id));
  const scope = (item: SharedItem) => item.seriesId && validSeries.has(item.seriesId) ? item.seriesId : "";
  const patch = (next: TileUpdates) => onChange({ ...profile, ...next });

  function canMove(from: number, to: number) {
    const before = items[from], after = items[to];
    return !!current && hasItems && !!before && !!after && from !== to &&
      isAutomatic(before) && isAutomatic(after) && scope(before) === scope(after);
  }
  function move(from: number, to: number) {
    if (!canMove(from, to)) return;
    const source = items[from]!, target = items[to]!;
    const series = scope(source);
    const sameLane = (item: SharedItem) => isAutomatic(item) && scope(item) === series;
    const peers = items.filter(sameLane).map(item => item.id);
    const insertion = peers.indexOf(target.id);
    peers.splice(peers.indexOf(source.id), 1);
    peers.splice(insertion, 0, source.id);
    let at = 0;
    const order = items.map(item => sameLane(item) ? peers[at++]! : item.id);
    patch({ order });
    setSelection(source.id);
  }
  const sameLane = (item: SharedItem) => isAutomatic(item) && scope(item) === scope(selected);
  const previous = items.slice(0, index).map(sameLane).lastIndexOf(true);
  const next = items.findIndex((item, at) => at > index && sameLane(item));

  function updateEntry(next: ItemTileOverride | undefined) {
    const updated = { ...entries };
    if (next && Object.keys(next).length) updated[selected.id] = next;
    else delete updated[selected.id];
    const { entries: _removed, ...rest } = profile;
    onChange({ ...rest, ...(Object.keys(updated).length ? { entries: updated } : {}) });
  }

  function updateBoard(patchBoard: Partial<Pick<ItemTileBoardLayout, "height" | "positions">>) {
    if (board) patch({ board: { ...board, ...patchBoard } });
  }
  function place(id: string, candidate: ItemTilePosition) {
    if (!canPlaceItemTile(positions, id, candidate)) {
      setNotice("这个位置会重叠或超出画布。请调整位置或大小。");
      return false;
    }
    updateBoard({ positions: { ...positions, [id]: candidate } });
    setNotice("");
    return true;
  }
  function moveOnBoard(event: PointerEvent<HTMLButtonElement>) {
    const gesture = boardGesture.current;
    if (!gesture || event.pointerId !== gesture.pointer) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!gesture.next && Math.hypot(dx, dy) < 4) return;
    const { initial, area } = gesture;
    const x = Math.max(0, Math.min(100 - initial.width, Math.round(initial.x + 100 * dx / area.width)));
    const y = Math.max(0, Math.min(100 - initial.height, Math.round(initial.y + 100 * dy / area.height)));
    const candidate = { ...initial, x, y };
    gesture.next = candidate;
    if (canPlaceItemTile(positions, gesture.id, candidate)) {
      setDraftPosition({ id: gesture.id, value: candidate });
      setNotice("");
    } else {
      setNotice("不能和另一个道具格重叠。");
    }
  }
  function finishBoardMove(event: PointerEvent<HTMLButtonElement>, apply: boolean) {
    const gesture = boardGesture.current;
    if (!gesture || event.pointerId !== gesture.pointer) return;
    boardGesture.current = undefined;
    setDraftPosition(undefined);
    if (apply && gesture.next) place(gesture.id, gesture.next);
    else setNotice("");
  }

  function renderTile(item: SharedItem, tilePosition?: ItemTilePosition) {
    const movable = !!current && hasItems;
    return <ItemBookTile key={item.id} itemId={item.id} name={item.name} badge="×1" profile={profile}
      position={draftPosition?.id === item.id ? draftPosition.value : tilePosition}
      image={assets.media.find(asset => asset.assetId === item.image)} aria-pressed={item.id === selected.id}
      draggable={movable && !tilePosition} onClick={() => setSelection(item.id)}
      onPointerDown={tilePosition && movable ? event => {
        if (event.button !== 0) return;
        const area = event.currentTarget.closest("[data-item-tile-board]")?.getBoundingClientRect();
        if (!area?.width || !area.height) return;
        setSelection(item.id);
        setNotice("");
        boardGesture.current = { id: item.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, initial: tilePosition, area };
        event.currentTarget.setPointerCapture(event.pointerId);
      } : undefined}
      onPointerMove={tilePosition ? moveOnBoard : undefined}
      onPointerUp={tilePosition ? event => finishBoardMove(event, true) : undefined}
      onPointerCancel={tilePosition ? event => finishBoardMove(event, false) : undefined}
      onLostPointerCapture={tilePosition ? event => finishBoardMove(event, false) : undefined}
      onDragStart={event => {
        if (!movable) return;
        event.dataTransfer.setData("text/plain", item.id);
        event.dataTransfer.effectAllowed = "move";
        setDragging(item.id);
        setSelection(item.id);
      }}
      onDragOver={event => {
        if (canMove(items.findIndex(row => row.id === dragging), items.indexOf(item))) event.preventDefault();
      }}
      onDrop={event => {
        event.preventDefault();
        move(items.findIndex(row => row.id === dragging), items.indexOf(item));
        setDragging(undefined);
      }}
      onDragEnd={() => setDragging(undefined)}/>;
  }

  const individual = hasItems && <fieldset className="item-tile-individual">
          <legend>单个道具格</legend>
          <label>当前道具<select aria-label="当前道具" value={selected.id} onChange={event => setSelection(event.target.value)}>
            {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          {board && (position ? <>
            <div className="item-tile-fields">{coordinates.map(([field, label]) => <label key={field}>{label} %
              <input aria-label={`道具${label}`} key={`${selected.id}:${position[field]}`} type="number"
                min={field === "width" || field === "height" ? ITEM_TILE_BOARD_MIN_SPAN : 0} max={100} step={1}
                defaultValue={position[field]} onKeyDown={event => {
                  if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
                }} onBlur={event => {
                  const value = event.currentTarget.valueAsNumber;
                  if (value === position[field]) return;
                  if (!place(selected.id, { ...position, [field]: value })) event.currentTarget.value = String(position[field]);
                }}/>
            </label>)}</div>
            <small>可以直接拖动格子。位置以画布左上角为起点。</small>
            <button type="button" onClick={() => {
              const next = { ...positions };
              delete next[selected.id];
              updateBoard({ positions: next });
              setNotice("");
            }}>移回自动排列</button>
          </> : <button type="button" onClick={() => {
            const next = availableItemTilePosition(positions, selected.id);
            if (next) place(selected.id, next);
            else setNotice("画布没有足够空间。请缩小或移走一个已摆放的道具格。");
          }}>加入画布</button>)}
          {notice && <small role="status">{notice}</small>}
          {!position && <><label>占用列数<select aria-label="道具格占用列数" value={Math.min(profile.columns, entry?.columns ?? 1)} onChange={event =>
            updateEntry({ ...entry, columns: Number(event.target.value) })}>
            {Array.from({ length: profile.columns }, (_, index) => <option key={index} value={index + 1}>{index + 1} 列</option>)}
          </select></label>
          <div className="gameplay-layout-reorder">
            <button type="button" disabled={previous < 0} onClick={() => move(index, previous)}>道具前移</button>
            <button type="button" disabled={next < 0} onClick={() => move(index, next)}>道具后移</button>
          </div>
          </>}
          <label>独立选中边框<input type="color" aria-label="独立选中边框" value={entry?.selectedEdge ?? profile.selectedEdge}
            onChange={event => updateEntry({ ...entry, selectedEdge: event.target.value })}/></label>
          {entry && <button type="button" onClick={() => updateEntry(undefined)}>恢复此格外观和宽度</button>}
          {profile.order?.length ? <button type="button" onClick={() => {
            const { order: _removed, ...rest } = profile;
            onChange(rest);
          }}>恢复道具原顺序</button> : null}
        </fieldset>;

  return <div className="gameplay-layout-workspace" data-item-tile-editor>
    <section className="gameplay-layout-preview" aria-label="布局预览">
      {controls}
      <div className="gameplay-layout-stage item-tile-preview" data-device={device}>
        <h3>道具格预览</h3>
        <div className="item-book-tile-container">
          {board && <ItemBookTileBoard profile={profile} height={board.height}>
            {placed.length ? placed.map(({ item, position }) => renderTile(item, position)) :
              <p className="item-tile-board-empty">选择一个道具，再加入画布。</p>}
          </ItemBookTileBoard>}
          {board && automatic.length > 0 && <small className="item-tile-automatic-label">自动排列</small>}
          {automatic.length > 0 && <ItemBookTileGrid profile={profile}>
            {sections.map(section => "item" in section ? renderTile(section.item) :
              <section className="player-item-book__series" key={section.series.id}>
                <strong>{section.series.name}</strong>
                <ItemBookTileGrid profile={profile}>{section.members.map(item => renderTile(item))}</ItemBookTileGrid>
              </section>)}
          </ItemBookTileGrid>}
        </div>
        <div className="item-tile-preview-detail"><strong>{selected.name}</strong>{selected.detail && <p>{selected.detail}</p>}</div>
      </div>
      {!hasItems && <small>创建道具后，就能在这里排列作品里的道具。</small>}
      {assets.error && <small role="status">{assets.error}</small>}
    </section>
    <section className="gameplay-layout-inspector" aria-label="道具格设置">
      <label>排列方式<select aria-label="道具排列方式" value={board ? "board" : current ? "grid" : "default"} onChange={event => {
        const next = event.target.value;
        setNotice("");
        if (next === "default") onChange(undefined);
        else if (next === "board") patch({ board: { ...(profile.board ?? defaultItemTileBoard()), enabled: true } });
        else if (profile.board) patch({ board: { ...profile.board, enabled: false } });
        else onChange(profile);
      }}>
        <option value="default">原有列表</option><option value="grid">道具网格</option><option value="board">自由摆放</option>
      </select></label>
      {current && <>
        {board && <label>画布高度<select aria-label="道具画布高度" value={board.height} onChange={event =>
          updateBoard({ height: Number(event.target.value) })}>
          {[...new Set([240, 280, 320, 360, 420, 500, 640, board.height])].sort((a, b) => a - b).map(value =>
            <option key={value} value={value}>{value} px</option>)}
        </select></label>}
        {board && individual}
        <div className="item-tile-fields">
          {fields.map(([field, label, options, unit]) => <label key={field}>{label}
            <select aria-label={label} value={profile[field]} onChange={event => patch({ [field]: Number(event.target.value) })}>
              {[...new Set([...options, profile[field]])].sort((a, b) => a - b).map(value =>
                <option key={value} value={value}>{value} {unit}</option>)}
            </select></label>)}
        </div>
        <small>{board ? "未摆放的道具会在画布下方自动排列。" : "列数是上限。列表区域较窄时会自动减少列数。"}</small>
        <label>格内内容<select aria-label="格内内容" value={profile.content} onChange={event =>
          patch({ content: event.target.value as ItemTileProfile["content"] })}>
          {Object.entries(itemTileContent).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="gameplay-layout-check"><input type="checkbox" aria-label="保留系列分组" checked={profile.grouped}
          onChange={event => patch({ grouped: event.target.checked })}/>保留系列分组</label>
        <div className="item-tile-palette">
          {colors.map(([field, label]) => <label key={field}>{label}<input type="color" aria-label={label}
            value={profile[field]} onChange={event => patch({ [field]: event.target.value })}/></label>)}
        </div>
        {!board && individual}
      </>}
    </section>
  </div>;
}
