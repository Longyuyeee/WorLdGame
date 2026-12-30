import {useListLayout} from "./VariableList";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import {
  defaultItemTileProfile,
  isSharedItemInspectionPointVisible,
  itemCommandRoutesForTarget,
  itemBookSections,
  itemOutcomeDurability,
  formatItemArchiveTime,
  matchingItemOutcome, quoteItemUse,
  orderedItemTiles,
  partitionItemTileBoard,
  readItemArchiveHistory,
  isItemBookStrip,
  resolveItemBookAppearance,
  sharedItemArchiveDetail,
  sharedItemArchiveRows,
  sharedItemHolding,
  sharedItemDurability,
  type ItemCommand,
  type ItemInspectionRecordResult,
  type ItemBookAppearance,
  type ItemBookView,
  type ItemArchiveHistoryKind,
  type ItemBookWord,
  type TestimonyChoiceDisplay,
  type SharedItem,
  type SharedItemCategory,
  type GameplayDevice,
  type GameplayProfiles,
  type ItemTilePosition,
  gameplayButtonRegion,
} from "@world-studio/project-domain";
import { GameplayRegionWindow, useGameplayLayout } from "./GameplayRegionGrid";
import { detachedGameplayButton, GameplayActionButton } from "./GameplayActionButton";
import { NativeAtlasImage } from "./NativeAtlasImage";
import { TestimonyStatus } from "./TestimonyControls";
import { ItemBookTile, ItemBookTileBoard, ItemBookTileGrid, navigateItemBookTiles } from "./ItemBookTile";
import { ItemRecordStrip } from "./ItemRecordStrip";
import { ItemDocumentReader } from "./ItemDocumentReader";
import { ItemInfoDialog } from "./ItemInfoDialog";
import { SharedItemInspection } from "./SharedItemInspection";
import { itemBookMouseBack } from "./item-book-mouse-back";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import "./shared-item-book.css";
import "./item-record-strip.css";
import "./item-record-comparison.css";

const historyLabels = {
  acquired: "historyAcquired", verified: "historyVerified", removed: "historyRemoved", kept: "historyKept",
  worn: "historyWorn", restored: "historyRestored",
} satisfies Record<ItemArchiveHistoryKind, ItemBookWord>;

export interface ItemRecordCursor {
  view: ItemBookView;
  picks: Partial<Record<ItemBookView, string>>;
}
export function SharedItemBook({
  items,
  categories = [],
  values,
  media,
  title,
  command,
  prompt,
  testimony,
  appearance,
  layoutProfiles,
  layoutPreviewDevice,
  reduceMotion = false,
  initialView,
  retryItem,
  initialPair,
  initialCursor,
  onCursorChange,
  onSubmit, submissionProblem,
  onRecordInspection,
  onMenu,
  onClose,
}: {
  items: readonly SharedItem[];
  categories?: readonly SharedItemCategory[];
  values: Readonly<Record<string, unknown>>;
  media: readonly PlayerMediaAssetSourceV1[];
  title: string;
  command?: ItemCommand | undefined;
  prompt?: string | undefined;
  testimony?: TestimonyChoiceDisplay | undefined;
  appearance?: ItemBookAppearance | undefined;
  layoutProfiles?: GameplayProfiles | undefined;
  layoutPreviewDevice?: GameplayDevice | undefined;
  reduceMotion?: boolean;
  initialView?: ItemBookView | undefined;
  retryItem?: string | undefined;
  initialPair?: {first:string;other:string|undefined;view:"held"|"profiles"} | undefined;
  initialCursor?: ItemRecordCursor | undefined;
  onCursorChange?: (cursor: ItemRecordCursor) => void;
  submissionProblem?: (itemId:string, targetId?:string) => string;
  onSubmit?: (itemId: string, targetId?: string, pointer?: { x: number; y: number }) => void;
  onRecordInspection?: (itemId: string, viewId: string, pointId: string, toolId?: string) => Promise<ItemInspectionRecordResult>;
  onMenu: () => void;
  onClose: () => void;
}) {
  const [targetId, setTargetId] = useState<string>();
  const look = resolveItemBookAppearance(appearance, command?.book);
  const submitting = command?.mode === "submit";
  const { device, regions, window: windowLayout, look: buttonLook } = useGameplayLayout("itemBook", layoutProfiles, layoutPreviewDevice, submitting);
  const variable=useListLayout("records");
  const strip = isItemBookStrip(look.items) || !!variable && look.items==="list";
  const presentation = !regions && (look.items === "caseFile" || look.items === "belt") ? look.items : undefined;
  const commandViews = !!presentation && look.recordViews !== "tabs";
  const compactBelt = presentation === "belt" && look.beltSummary === "name";
  const viewKey = look.recordViews === "commandC" ? "C" : look.recordViews === "commandR" ? "R" : undefined;
  const tileProfile = layoutProfiles?.itemTiles?.[device];
  const tiles = look.items === "list" || strip ? undefined : tileProfile ??
    (look.items === "tiles" ? defaultItemTileProfile(device) : undefined);
  const allowCompare = presentation === "caseFile" && look.recordComparison !== "off";
  // The automatic retry comparison only applies in the view that still contains the previous choice.
  const [showComparison, setShowComparison] = useState<boolean | undefined>(
    look.recordComparison === "open" || initialPair?.other ? true : undefined);
  const [referenceId, setReferenceId] = useState(initialPair?.other);
  const stripTiles = strip ? tileProfile ?? { ...defaultItemTileProfile(device), content: allowCompare ? "both" as const : "image" as const } : undefined;
  const { words } = look;
  const previewSubmit = submitting && look.items === "caseFile" && look.recordSubmit === "preview";
  const focusSubmit = previewSubmit || (submitting && presentation === "caseFile" && look.recordSubmit === "focus");
  const requireSelection = submitting && (focusSubmit || look.requireSelection || !!retryItem);
  const inventory = items.filter(item => sharedItemHolding(item, values).quantity > 0);
  const targets = submitting ? (command.targets ?? []) : [];
  const target = targets.find(row => row.id === targetId);
  const permitted = submitting ? itemCommandRoutesForTarget(command, inventory, target?.id) : undefined;
  const showAllHeld = submitting && look.showAllHeldForSubmit;
  const held = permitted && (!showAllHeld || targets.length > 0 && !target)
    ? inventory.filter((item) => permitted.has(item.id)) : inventory;
  const profileIds = new Set(inventory.filter(item => item.profile).map(item => item.id));
  const hasProfiles = profileIds.size > 0 && (!submitting || showAllHeld || (targets.length ? targets.map(row => row.id) : [undefined]).some(id =>
    [...itemCommandRoutesForTarget(command, inventory, id).keys()].some(itemId => profileIds.has(itemId))));
  const remember = (!!presentation || !!variable && strip) && !targets.length && !requireSelection;
  const restored = remember ? initialCursor : undefined;
  const retryView = look.recordComparison==="retry" && retryItem && !targets.length && held.some(row=>row.id===retryItem)
    ? profileIds.has(retryItem) ? "profiles" : "held" : undefined;
  const [view, setView] = useState(initialPair?.view ?? initialView ?? retryView ?? restored?.view ?? (hasProfiles && submitting && !targets.length &&
    !held.some(item => !item.profile) ? "profiles" : look.archiveDefaultView));
  const [picks, setPicks] = useState<ItemRecordCursor["picks"]>(initialPair ? {...restored?.picks,[initialPair.view]:initialPair.first} : restored?.picks ?? {});
  const [previewId, setPreviewId] = useState<string>();
  const [documentTrigger, setDocumentTrigger] = useState<HTMLButtonElement>();
  const [infoTrigger, setInfoTrigger] = useState<HTMLButtonElement>();
  const root = useRef<HTMLElement>(null);
  // A freshly opened record can remount a still-decoding canvas. Present its first
  // frame together with the artwork. Never wait again when browsing other entries.
  useLayoutEffect(()=>{
    const book=root.current;
    const frame = book?.querySelector(".player-record-frame");
    if (!book || !frame) return;
    const pending = () => frame.querySelector(".player-art-pending") ||
      Array.from(frame.querySelectorAll("img")).some(image => !image.complete);
    if (!pending()) return;
    book.dataset.waitingForRecord = "";
    const check = () => { if (!pending()) reveal(); };
    const observer = new MutationObserver(check);
    // Slow decoding used to expose a blank frame before the loading status even appeared.
    // Bound the wait on first open as well as retry, so failed artwork cannot block the controls.
    const timer = window.setTimeout(reveal, 450);
    function reveal() {
      observer.disconnect();
      frame!.removeEventListener("load", check, true);
      frame!.removeEventListener("error", check, true);
      window.clearTimeout(timer);
      delete book!.dataset.waitingForRecord;
    }
    frame.addEventListener("load", check, true);
    frame.addEventListener("error", check, true);
    observer.observe(frame, {subtree:true, childList:true});
    return reveal;
  },[]);
  const focusStrip = useRef(false);
  const categoryControl = useRef<HTMLButtonElement>(null);
  const [archiveCategory, setArchiveCategory] = useState("");
  const [seriesVisibility, setSeriesVisibility] = useState<Record<string, boolean>>({});
  const [inspection, setInspection] = useState<{ itemId: string; trigger: HTMLButtonElement }>();
  const bookId = useId();
  const list = useRef<HTMLElement>(null);
  const scroll = useRef({
    held: { left: 0, top: 0 }, archive: { left: 0, top: 0 }, profiles: { left: 0, top: 0 },
  });
  const hasArchive = !submitting && look.archiveMode !== "off";
  const activeView = view === "archive" && hasArchive || view === "profiles" && hasProfiles ? view : "held";
  const archives = activeView === "archive" ? sharedItemArchiveRows(items, values, look.archiveMode) : [];
  const filterCategories = look.archiveCategoryFilter ? categories.filter((category) => category.id === archiveCategory ||
    archives.some((item) => item.categoryIds?.includes(category.id))) : [];
  const activeCategory = filterCategories.some((category) => category.id === archiveCategory) ? archiveCategory : "";
  useLayoutEffect(() => {
    if (list.current) {
      list.current.scrollLeft = scroll.current[activeView].left;
      list.current.scrollTop = scroll.current[activeView].top;
    }
    if (focusStrip.current) {
      focusStrip.current = false;
      const slots = root.current?.querySelector(".player-record-strip");
      const button = slots?.querySelector<HTMLButtonElement>('button[data-item-tile][aria-pressed=true]') ??
        slots?.querySelector<HTMLButtonElement>("button[data-item-tile]");
      (button ?? categoryControl.current)?.focus({ preventScroll: true });
    }
  }, [activeView]);
  function switchView(next: ItemBookView) {
    if (activeView === next) return;
    focusStrip.current = !!presentation;
    setPreviewId(undefined);
    setReferenceId(undefined);
    if (list.current) scroll.current[activeView] = { left: list.current.scrollLeft, top: list.current.scrollTop };
    setView(next);
    if (remember) onCursorChange?.({ view: next, picks });
  }
  const style = {
    "--item-book-stock-width": look.listWidth + "%",
    "--item-book-surface": look.surface,
    "--item-book-ink": look.ink,
    "--item-book-accent": look.accent,
    "--item-book-record-text": look.recordText,
  } as CSSProperties;
  const visible = orderedItemTiles(activeView === "archive"
    ? archives.filter((row) => !activeCategory || row.categoryIds?.includes(activeCategory))
    : held.filter(item => !!item.profile === (activeView === "profiles")), stripTiles ?? tiles);
  const { placed, automatic } = partitionItemTileBoard(visible, tiles?.board);
  const previousPick = retryItem && activeView !== "archive" && visible.find(row=>row.id===retryItem);
  const previousArt = previousPick && look.art!=="hidden" && media.find(asset=>asset.assetId===previousPick.image);
  const activeSelection = picks[activeView];
  const item = visible.find((row) => row.id === activeSelection) ??
    (targets.length || requireSelection ? undefined : placed[0]?.item ?? visible[0]);
  // A preview cannot supply an item to a command, a retry, or an X shortcut.
  const retryReference = look.recordComparison==="retry" && allowCompare && submitting && previousPick && visible.length>1
    ? previousPick : undefined;
  const comparing = showComparison ?? !!retryReference;
  const alternative = retryReference && comparing && !item ? visible.find(row=>row.id!==retryReference.id) : undefined;
  const preview = alternative ?? (previewSubmit && !item && !previousPick
    ? visible.find(row=>row.id===previewId) ?? visible[0] : undefined);
  const previewArt = preview && look.art !== "hidden" && media.find(asset=>asset.assetId===preview.image);
  // Compare only entries already visible in this view. Never reveal undiscovered items or select a submission automatically.
  const comparisonItem = item ?? alternative;
  const canCompare = allowCompare && activeView !== "archive" && (item || retryReference) && visible.length > 1;
  const reference = canCompare && comparing && comparisonItem
    ? visible.find(row => row.id === (referenceId ?? retryReference?.id) && row.id !== comparisonItem.id)
      ?? visible.find(row => row.id !== comparisonItem.id)
    : undefined;
  const referenceHolding = reference && sharedItemHolding(reference, values);
  const referenceArt = reference && look.art !== "hidden" && media.find(asset => asset.assetId === reference.image);
  const sections = itemBookSections(automatic, (tiles?.grouped ?? look.groupSeries) ? categories : []);
  const art = item && media.find((a) => a.assetId === item.image);
  const inspectionArt = look.art === "hidden" ? undefined : art;
  const inspectionViews = item ? [
    { id: "", label: "原插画", points: item.inspection ?? [], art: inspectionArt },
    ...(item.inspectionViews ?? []).map(row => ({
      ...row, art: look.art === "hidden" ? undefined : media.find(asset => asset.assetId === row.image),
    })),
  ].filter(row => row.points.length || row.art || row.id === "" && item.inspectionMode === "model") : [];
  const canInspect = !!item?.inspection?.some(point => isSharedItemInspectionPointVisible(point, values)) ||
    !!item?.inspectionModel ||
    !!item?.inspectionBox ||
    !!(inspectionArt && item?.inspectionZoom) ||
    inspectionViews.some(row => !!row.id);
  const holding = item && sharedItemHolding(item, values);
  const archive = item && holding?.quantity === 0 ? sharedItemArchiveDetail(item, values) : undefined;
  const history = activeView === "archive" && item?.archiveHistoryId && item.archive?.history !== false && look.archiveHistory !== "off"
    ? readItemArchiveHistory(values[item.archiveHistoryId]).filter((record) =>
      (look.archiveHistory === "all" || record.kind !== "kept") && (look.showDurability || !record.durability))
    : [];
  const route = item && permitted?.get(item.id);
  const readOnly = !!item && submitting && !route;
  const durability = item && sharedItemDurability(item, values);
  const outcome = route?.outcomes && matchingItemOutcome(route.outcomes, values, durability?.value);
  const nextDurability = durability && itemOutcomeDurability(outcome, durability.value, durability.maximum);
  const missingDetail = (look.recordActivation === "document" && !item?.document)
    || (look.recordActivation === "inspect" && !canInspect);
  const activation = !presentation ? "select" : missingDetail ? "info" : look.recordActivation;
  function activateItem(trigger: HTMLButtonElement) {
    if (!item) return;
    if (activation === "document") setDocumentTrigger(trigger);
    else if (activation === "inspect") setInspection({itemId:item.id, trigger});
    else if (activation === "info") setInfoTrigger(trigger);
  }
  function selectItem(id: string) {
    if (reference && item && id !== item.id) setReferenceId(id === reference.id ? item.id : reference.id);
    const next = { ...picks, [activeView]: id };
    setPicks(next);
    if (remember) onCursorChange?.({ view: activeView, picks: next });
  }
  function itemButton(row: SharedItem, position?: ItemTilePosition) {
    const quantity = sharedItemHolding(row, values).quantity;
    const badge = showAllHeld && !permitted?.has(row.id) ? words.readOnlyItem
      : row.profile ? undefined : look.showQuantity && quantity > 0 ? `×${quantity}` : look.showStatus && quantity === 0
      ? row.archive?.status?.trim() || words.archiveStatus : undefined;
    const select = () => selectItem(row.id);
    const profile = stripTiles ?? tiles;
    if (profile) return <ItemBookTile key={row.id} itemId={row.id} name={row.name} badge={badge} profile={profile} position={position}
      data-vl-readonly={variable && showAllHeld && !permitted?.has(row.id) || undefined}
      data-record-preview={preview?.id === row.id || undefined}
      onFocus={preview ? ()=>setPreviewId(row.id) : undefined}
      onPointerMove={preview ? event=>{
        if (event.pointerType==="touch" || event.buttons) return;
        const button=event.currentTarget;
        // Follow the mouse within the strip, without taking focus away from a return or category button.
        if (button.closest(".player-record-strip")?.contains(button.ownerDocument.activeElement))
          button.focus({preventScroll:true});
        setPreviewId(row.id);
      } : undefined}
      image={media.find(asset => asset.assetId === row.image)} aria-pressed={row.id === item?.id} onClick={select}
      onDoubleClick={activation !== "select" && item?.id === row.id ? event => activateItem(event.currentTarget) : undefined}
      onKeyDown={event => {
        if (event.key !== "Enter" || activation === "select" || item?.id !== row.id || event.nativeEvent.isComposing ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault(); event.stopPropagation();
        if (!event.repeat) activateItem(event.currentTarget);
      }}/>;
    return <button type="button" key={row.id} aria-pressed={row.id === item?.id}
      onClick={select}>
      <span>{row.name}</span>
      {badge && <small>{badge}</small>}
    </button>;
  }
  const viewLabels = { held:words.heldTab, archive:words.archiveTab, profiles:words.profilesTab };
  const views: ItemBookView[] = ["held"];
  if (hasProfiles) views.push("profiles");
  if (hasArchive) views.push("archive");
  const nextView = views[(views.indexOf(activeView) + 1) % views.length]!;
  const hasViewCommand = commandViews && views.length > 1;
  const viewAction = nextView === "held" ? "bookHeld" : nextView === "profiles" ? "bookProfiles" : "bookArchive";
  const viewCommand = hasViewCommand && <GameplayActionButton ref={categoryControl} action={viewAction} look={buttonLook(viewAction)} media={media}
    keyHint={viewKey} aria-keyshortcuts={viewKey} onClick={() => switchView(nextView)}>{viewLabels[nextView]}</GameplayActionButton>;
  const heading = <div className="player-item-book__heading">
          {look.showPrompt && prompt && !testimony && !focusSubmit && <small>{prompt}</small>}
          <h2>{hasViewCommand ? viewLabels[activeView] : words.title || title}</h2>
          {look.showPrompt && prompt && focusSubmit && <p className="record-submit-line">{prompt}</p>}
          {look.showPrompt && prompt && testimony && !focusSubmit && <div className="player-item-book__testimony">
            <TestimonyStatus display={testimony} values={values} />
            <p>{prompt}</p>
          </div>}
          {!targets.length && command?.targetLabel && <small>使用对象 · {command.targetLabel}</small>}
        </div>;
  const menuButton = look.showMenu && <GameplayActionButton action="bookMenu" look={buttonLook("bookMenu")} media={media} onClick={onMenu}>
    {words.menu}
  </GameplayActionButton>;
  const backButton = <GameplayActionButton action="bookBack" look={buttonLook("bookBack")} media={media} onClick={onClose}
    keyHint={presentation ? "Esc" : undefined}>
    {words.back || (command ? "返回原处" : "返回原句")}
  </GameplayActionButton>;
  const inlineMenu = !detachedGameplayButton(regions, "bookMenu") && menuButton;
  const inlineBack = !detachedGameplayButton(regions, "bookBack") && backButton;
  const navigation = (inlineMenu || inlineBack) && <div className="player-item-book__navigation">{inlineMenu}{inlineBack}</div>;

  const heldButton = (hasArchive || hasProfiles) && <GameplayActionButton action="bookHeld" look={buttonLook("bookHeld")} media={media}
    aria-pressed={activeView === "held"} onClick={() => switchView("held")}>{words.heldTab}</GameplayActionButton>;
  const archiveButton = hasArchive && <GameplayActionButton action="bookArchive" look={buttonLook("bookArchive")} media={media}
    aria-pressed={activeView === "archive"} onClick={() => switchView("archive")}>{words.archiveTab}</GameplayActionButton>;
  const profilesButton = hasProfiles && <GameplayActionButton action="bookProfiles" look={buttonLook("bookProfiles")} media={media}
    aria-pressed={activeView === "profiles"} onClick={() => switchView("profiles")}>{words.profilesTab}</GameplayActionButton>;
  const inlineHeld = !detachedGameplayButton(regions, "bookHeld") && heldButton;
  const inlineArchive = !detachedGameplayButton(regions, "bookArchive") && archiveButton;
  const inlineProfiles = !detachedGameplayButton(regions, "bookProfiles") && profilesButton;
  const showCategory = activeView === "archive" && filterCategories.length > 0;
  const tabs = !hasViewCommand && (inlineHeld || inlineArchive || inlineProfiles);
  const filters = (tabs || showCategory) && <div className="player-item-book__filters">
        {tabs && <div role="group" aria-label="道具视图">{inlineHeld}{inlineArchive}{inlineProfiles}</div>}
        {showCategory && <select aria-label="档案分类" value={activeCategory}
          onChange={(event) => setArchiveCategory(event.target.value)}>
          <option value="">{words.allArchiveCategories}</option>
          {filterCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>}
      </div>;
  const targetPicker = command?.mode === "submit" && targets.length > 0 && (
        <div className="player-item-targets">
          <p>{command?.book?.words?.chooseTarget || command?.targetLabel?.trim() || words.chooseTarget}</p>
          <div role="group" aria-label="使用对象">
            {targets.map((row) => (
              <button
                key={row.id}
                type="button"
                aria-pressed={target?.id === row.id}
                onClick={() => {
                  setTargetId(row.id);
                  setPicks({});
                  const available = [...itemCommandRoutesForTarget(command, inventory, row.id).keys()];
                  if (available.length && available.every(id => profileIds.has(id))) switchView("profiles");
                  else if (available.length && available.every(id => !profileIds.has(id))) switchView("held");
                }}
              >
                {row.label}
              </button>
            ))}
          </div>
        </div>
      );
  const inventoryRows = sections.map((section) => {
              if ("item" in section) return itemButton(section.item);
              const { series, members } = section;
              const viewKey = `${activeView}:${target?.id ?? ""}:${series.id}`;
              const expanded = seriesVisibility[viewKey] ??
                ((submitting && !!target && members.length === 1) || members.some((row) => row.id === item?.id));
              const membersId = `${bookId}-${series.id}`;
              return <div className="player-item-book__series" key={`series:${series.id}`}>
                <button type="button" className="player-item-book__series-toggle" aria-expanded={expanded} aria-controls={membersId}
                  onClick={() => setSeriesVisibility((current) => ({ ...current, [viewKey]: !expanded }))}>
                  <span>{series.name}</span>
                  {look.showQuantity && <small>{members.length} 项</small>}
                </button>
                <div id={membersId} className="player-item-book__series-items" hidden={!expanded}>
                  {tiles ? <ItemBookTileGrid profile={tiles}>{members.map(row => itemButton(row))}</ItemBookTileGrid> : members.map(row => itemButton(row))}
                </div>
              </div>;
            });
  const listLabel = activeView === "archive" ? words.archiveTab : activeView === "profiles" ? words.profilesTab : words.heldTab;
  const inventoryList = visible.length > 0 && (strip ? <ItemRecordStrip items={visible} selectedId={item?.id ?? preview?.id}
    label={listLabel} fillSlots={!!presentation && !focusSubmit} rows={presentation === "belt" ? 2 : 1}
    preferredColumns={look.recordColumns} onSelect={preview ? setPreviewId : selectItem} renderItem={itemButton}/> : <nav ref={list}
    aria-label={listLabel}
    className={tiles ? "item-book-tile-container" : undefined} data-free-item-board={placed.length ? "" : undefined}
    onKeyDown={tiles ? navigateItemBookTiles : undefined}>
    {tiles && tiles.board && placed.length > 0 && <ItemBookTileBoard profile={tiles} height={tiles.board.height}>
      {placed.map(({ item, position }) => itemButton(item, position))}
    </ItemBookTileBoard>}
    {tiles ? automatic.length > 0 && <ItemBookTileGrid profile={tiles}>{inventoryRows}</ItemBookTileGrid> : inventoryRows}
  </nav>);
  const hint = (action: typeof activation) => activation === action && !infoTrigger
    ? <kbd aria-hidden="true" className="gameplay-action-key">Enter</kbd> : null;
  const openDocument = item?.document && <button type="button" className="item-document-open" aria-haspopup="dialog"
    onClick={event => setDocumentTrigger(event.currentTarget)}>{hint("document")}{item.document.label}</button>;
  const inspectItem = item && canInspect && <GameplayActionButton action="inspectOpen" look={buttonLook("inspectOpen")} media={media}
    keyHint={activation === "inspect" && !infoTrigger ? "Enter" : undefined} aria-haspopup="dialog"
    onClick={event => setInspection({itemId:item.id, trigger:event.currentTarget})}>查看细节</GameplayActionButton>;
  const actionBar = presentation && (commandViews || compactBelt);
  const infoButton = item && (compactBelt || activation === "info") && <button type="button" aria-haspopup="dialog"
    onClick={event => setInfoTrigger(event.currentTarget)}>{hint("info")}{words.itemInfo}</button>;
  const detail = visible.length > 0 && <article className="player-item-book__item-detail" aria-live="polite">
            {item ? (
              <>
                {look.art !== "hidden" && art && (
                  <NativeAtlasImage
                    src={art.url}
                    atlas={art.atlas}
                    canvasSampling={art.canvasSampling}
                    alt={item.name}
                  />
                )}
                <div className="player-item-book__item-copy">
                  <div>
                    {item.profile ? item.profile.role && <small>{item.profile.role}</small> : look.showStatus && <small>{archive
                      ? [item.archive?.status?.trim() || words.archiveStatus, archive.verified && words.archiveVerified].filter(Boolean).join(" · ")
                      : holding?.verified ? words.verified : words.acquired}</small>}
                    <h3>{item.name}</h3>
                    <p>{archive ? archive.detail : holding?.verified && item.verifiedDetail ? item.verifiedDetail : item.detail}</p>
                    {(!actionBar || infoTrigger) && inspectItem}
                    {(!presentation || infoTrigger) && openDocument}
                    {durability && look.showDurability && <div className="player-item-book__durability">
                      <strong>{durability.label} {durability.value} / {durability.maximum}</strong>
                      <progress aria-label={durability.label} max={durability.maximum} value={durability.value} />
                      {durability.value === 0 && durability.empty && <small>{durability.empty}</small>}
                      {submitting && nextDurability !== undefined && nextDurability !== durability.value &&
                        <small>{words.durabilityAfter} {durability.value} → {nextDurability}</small>}
                    </div>}
                  </div>
                  {history.length > 0 && <details className="player-item-book__journal" key={item.id}>
                    <summary>{words.historyTitle}</summary>
                    <ol>
                      {history.map((entry) => <li key={entry.order}>
                        <div className="player-item-book__journal-heading">
                          <strong>{words[historyLabels[entry.kind]]}{look.showQuantity && entry.quantity !== undefined ? ` ×${entry.quantity}` : ""}</strong>
                          {look.showArchiveTime && entry.time !== undefined && <small className="player-item-book__journal-time">
                            {formatItemArchiveTime(entry.time, look.archiveTimeFormat)}
                          </small>}
                        </div>
                        {entry.durability && <small>
                          {durability?.label ?? "耐久"} {entry.durability.before} → {entry.durability.after}
                        </small>}
                        {entry.note && <small>{entry.note}</small>}
                      </li>)}
                    </ol>
                  </details>}
                </div>
              </>
            ) : (
              preview ? <>
                {previewArt && <NativeAtlasImage src={previewArt.url} atlas={previewArt.atlas}
                  canvasSampling={previewArt.canvasSampling} alt=""/>}
                <div className="player-item-book__item-copy record-preview">
                  {!alternative && <small>预览　{visible.indexOf(preview)+1} / {visible.length}</small>}
                  <h3>{preview.name}</h3>
                  <p>{sharedItemHolding(preview,values).verified && preview.verifiedDetail ? preview.verifiedDetail : preview.detail}</p>
                  <strong>{activeView==="profiles" ? words.chooseProfile : words.chooseItem}</strong>
                </div>
              </> : previousPick && presentation==="caseFile" ? <>
                {previousArt && <NativeAtlasImage src={previousArt.url} atlas={previousArt.atlas}
                  canvasSampling={previousArt.canvasSampling} alt=""/>}
                <div className="player-item-book__item-copy">
                  <h3>{words.previousPick} · {previousPick.name}</h3>
                  <p>{sharedItemHolding(previousPick,values).verified && previousPick.verifiedDetail
                    ? previousPick.verifiedDetail : previousPick.detail}</p>
                  <b>{activeView === "profiles" ? words.chooseProfile : words.chooseItem}</b>
                </div>
              </> : <p>{previousPick && <><b>{words.previousPick} · {previousPick.name}</b><br/></>}
                {activeView === "profiles" ? words.chooseProfile : words.chooseItem}</p>
            )}
          </article>;
  const empty = !visible.length && <p className="player-item-book__empty" role="status">
          {activeView === "archive" ? activeCategory ? words.emptyArchiveCategory : words.emptyArchive : targets.length && !target
            ? words.targetRequired
            : activeView === "profiles" ? words.emptyProfiles
            : submitting
              ? target
                ? words.emptyTarget
                : words.emptyCommand
              : variable?.empty ?? words.emptyInventory}
        </p>;
  const cost = route && holding ? quoteItemUse(outcome ?? route, holding.quantity, values) : undefined;
  const consumes = !!cost?.count;
  function settlementText(template: string) {
    if (!cost || !holding) return template;
    return template.replaceAll("{数量}", String(cost.count)).replaceAll("{持有}", String(holding.quantity))
      .replaceAll("{剩余}", String(cost.after)).replaceAll("{缺少}", String(Math.max(0, cost.count - holding.quantity)));
  }
  const warning = cost?.completed ? settlementText(words.completed) :
    cost?.shortage ? settlementText(words.shortage) : cost?.problem;
  const problem = item && route ? cost?.problem || submissionProblem?.(item.id, target?.id) : "";
  const blocked = problem && (warning?.trim() || problem);
  const canSubmit = !!item && !!route && !blocked;
  const quantityHint = settlementText(cost && cost.count > 1 ? words.multiConsume : words.consume);
  const confirmAction = consumes ? "confirmConsume" : "confirmKeep";
  const showConfirmation = submitting && (item || requireSelection && visible.length > 0);
  const confirmButton = showConfirmation && <GameplayActionButton action={confirmAction} look={buttonLook(confirmAction)} media={media}
    keyHint={presentation ? "X" : undefined} aria-keyshortcuts={presentation ? "X" : undefined}
    aria-description={blocked || (readOnly ? words.readOnlySelection : consumes ? quantityHint :
      (focusSubmit || look.showSelection) && item ? `${words.selectedItem} ${item.name}` : undefined)}
    disabled={!canSubmit} data-awaiting-item={!route || undefined} onClick={event => {
      if (!item || !canSubmit) return;
      if (event.detail) onSubmit?.(item.id, target?.id, { x: event.clientX, y: event.clientY });
      else onSubmit?.(item.id, target?.id);
    }}>
    {command.confirmLabel?.trim() || command.label}
  </GameplayActionButton>;
  const confirmation = showConfirmation && (
        <footer className="player-item-book__submit">
          {target && <strong>{target.label}</strong>}
          {focusSubmit && !item && <span className="record-pending">{words.pendingSelection}</span>}
          {(look.showSelection || focusSubmit) && item && !readOnly && <span className="player-item-book__selection">
            <small>{words.selectedItem}</small><strong>{item.name}</strong>
          </span>}
          {item && (blocked || readOnly || consumes || look.showKeepHint) && <span role="status"
            className={blocked ? "player-settlement-blocked" : readOnly ? "player-item-book__read-only" : undefined}>
            {blocked || (readOnly ? words.readOnlySelection : item.profile ? words.keepProfile : consumes ? quantityHint : words.keep)}
          </span>}
          {!detachedGameplayButton(regions, confirmAction) && confirmButton}
        </footer>
      );
  const filtersAboveCanvas = submitting && hasProfiles && windowLayout?.enabled && !windowLayout.positions.filters;
  const layout: Record<string, React.ReactNode> = {
    heading, return: navigation, filters: !filtersAboveCanvas && filters, targets: targetPicker, items: inventoryList, detail: detail || empty, confirm: confirmation,
    [gameplayButtonRegion("bookMenu")]: menuButton,
    [gameplayButtonRegion("bookBack")]: backButton,
    [gameplayButtonRegion("bookHeld")]: heldButton,
    [gameplayButtonRegion("bookArchive")]: archiveButton,
    [gameplayButtonRegion("bookProfiles")]: profilesButton,
    [gameplayButtonRegion(confirmAction)]: confirmButton,
  };
  const compareControls = canCompare && <div className="record-comparison-controls">
    {reference && item && <button type="button" onClick={() => selectItem(reference.id)}>⇄ 交换两件</button>}
    <button type="button" aria-pressed={!!reference} onClick={() => {
      setReferenceId(undefined);
      setShowComparison(!comparing);
    }}>{reference ? "退出对照" : "并排对照"}</button>
  </div>;
  const comparison = reference && <div className="record-comparison" aria-label="物品对照" role="group">
    <section>
      <strong>{reference===retryReference ? words.previousPick : "参考"}</strong>
      <article className="player-item-book__item-detail">
        {referenceArt && <NativeAtlasImage src={referenceArt.url} atlas={referenceArt.atlas}
          canvasSampling={referenceArt.canvasSampling} alt={reference.name}/>}
        <div className="player-item-book__item-copy"><div>
          {reference.profile?.role && <small>{reference.profile.role}</small>}
          <h3>{reference.name}</h3>
          <p>{referenceHolding?.verified && reference.verifiedDetail ? reference.verifiedDetail : reference.detail}</p>
        </div></div>
      </article>
    </section>
    <section data-current-item={item?.id} data-alternative={alternative?.id}>
      <strong>{alternative ? "预览 · "+words.pendingSelection : "当前选择"}{readOnly && " · " + words.readOnlyItem}</strong>
      {detail}
    </section>
  </div>;
  const recordContent = <>
    {(!compactBelt || filters || look.showPrompt && prompt || command?.targetLabel) && <header>{heading}{filters}{compareControls}</header>}
    {targetPicker}
    {presentation === "belt" && inventoryList}
    {compactBelt && item ? <h3 className="player-belt-caption" aria-live="polite">{item.name}</h3> : comparison || detail || empty}
    {presentation !== "belt" && inventoryList}
  </>;
  const recordActions = <div className="player-record-actions">
    {infoButton}
    {actionBar && !compactBelt && inspectItem}
    {presentation && (!compactBelt || activation === "document") && openDocument}
    {compactBelt && activation === "inspect" && inspectItem}
    {viewCommand}{navigation}{confirmation}
  </div>;
  return <section
    ref={root}
    className="player-item-book"
    onContextMenu={itemBookMouseBack(look.rightClickBack, onClose)}
    data-record-strip={strip || undefined}
    data-record-sheet={strip && !regions || undefined}
    data-record-presentation={presentation}
    data-comparable={canCompare || undefined}
    data-submit-focus={focusSubmit || undefined}
    data-command-views={commandViews || undefined}
    data-compact-belt={compactBelt || undefined}
    onKeyDown={presentation ? event => {
      if (inspection || documentTrigger || infoTrigger || event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || event.ctrlKey ||
          event.metaKey || event.shiftKey || (event.target as HTMLElement).closest("input,select,textarea,[contenteditable=true]")) return;
      const submit = event.key.toLowerCase() === "x" && submitting && item && route;
      const changeView = hasViewCommand && viewKey && event.key.toUpperCase() === viewKey;
      if (!submit && !changeView && event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (submit && root.current?.hasAttribute("data-waiting-for-record")) return;
      if (submit) { if (canSubmit) onSubmit?.(item.id, target?.id); }
      else if (changeView) switchView(nextView);
      else onClose();
    } : undefined}
    data-book-list={look.desktop}
    data-book-mobile={tiles ? undefined : look.mobile}
    data-book-targets={look.targets}
    data-book-art={look.art}
    data-book-density={look.density}
    data-book-view={hasArchive || hasProfiles ? activeView : undefined}
    data-book-selection={submitting && look.showSelection || undefined}
    data-book-mixed={showAllHeld || undefined}
    style={style}>
      {regions ? <>
        {filtersAboveCanvas && filters && <div className="gameplay-region player-item-book__floating-filters" data-gameplay-region="filters">{filters}</div>}
        <GameplayRegionWindow regions={regions} layout={windowLayout} renderRegion={id => layout[id]}/>
      </> : strip ? <>
        {presentation ? <div className="player-record-frame">
          {recordContent}
          {presentation === "caseFile" && recordActions}
        </div> : recordContent}
        {presentation !== "caseFile" && recordActions}
      </> : <>
        <header>{heading}{navigation}</header>
        {filters}
        {targetPicker}
        {visible.length ? <div className="player-item-book__body">{inventoryList}{detail}</div> : empty}
        {confirmation}
      </>}
      {infoTrigger && item && <ItemInfoDialog label={words.itemInfo} backLabel={presentation === "caseFile" ? "返回卷宗" : "返回物品栏"}
        trigger={infoTrigger} rightClickBack={look.rightClickBack}
        onClose={() => setInfoTrigger(undefined)}>{detail}</ItemInfoDialog>}
      {item?.document && documentTrigger && <ItemDocumentReader name={item.name} document={item.document}
        trigger={documentTrigger} rightClickBack={look.rightClickBack} onClose={() => setDocumentTrigger(undefined)}/>}
      {item && canInspect && inspection?.itemId === item.id && <SharedItemInspection
        key={item.id} name={item.name} views={inspectionViews} maxZoom={item.inspectionZoom} mode={item.inspectionMode} boxSettings={item.inspectionBox}
        modelSource={media.find(asset => asset.assetId === item.inspectionModel && asset.mimeType === "model/gltf-binary")?.url}
        layout={item.inspectionLayout} device={device} buttonLook={buttonLook} media={media} reduceMotion={reduceMotion}
        values={values} tools={items.filter(row => !row.profile && row.id !== item.id)}
        onRecord={onRecordInspection ? (viewId, pointId, toolId) => onRecordInspection(item.id, viewId, pointId, toolId) : undefined}
        trigger={inspection.trigger} rightClickBack={look.rightClickBack} onClose={() => setInspection(undefined)} />}
    </section>;
}
