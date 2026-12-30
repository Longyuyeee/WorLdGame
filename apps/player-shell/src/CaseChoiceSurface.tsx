import { NativeAtlasImage } from './NativeAtlasImage';
import { fitStageDialog } from './fit-stage-dialog';
import { returningTalk, type TalkDeparture, type TalkReturn } from './investigation-topic-return';
import type { PlayerCoreState } from '@world-studio/player-core';
import './investigation-ribbon.css';
import { FieldLayoutStage, FieldObjectList, type FieldEntry } from './FieldLayoutStage';
import { visibleFieldLayer } from '@world-studio/project-domain';
import { InvestigationPanoramaViewport } from './InvestigationPanoramaViewport';
import { InvestigationObjectCommands, ObjectActionIcon } from './InvestigationObjectCommands';
import { InspectionDialogue, type InspectionTextTiming } from './InspectionDialogue';
import { GameplayRegionWindow, useGameplayLayout } from './GameplayRegionGrid';
import { detachedGameplayButton, GameplayActionButton } from './GameplayActionButton';
import type { PlayerMediaAssetSourceV1 } from './player-presentation-adapter';
import { caseLocationPresentationOrigin, gameplayButtonRegion, readBranchInvestigation, readInvestigationMenuAppearance, readInvestigationMenuItemAppearance, readInvestigationPanorama, readInvestigationPoint, sharedItemHolding, testimonyOptionAction, type InvestigationCondition } from '@world-studio/project-domain';
import { createContext, useContext, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { PlayerRichText } from './OrderedReadingText';
import { capturePlayerReturn, focusVisiblePlayerReturn } from './PlayerLayoutExcerpt';
import { layoutComponentAppearance } from './layout-component-appearance';
import type {
  BranchInvestigation,
  BranchInvestigationCommand,
  BranchInvestigationDock,
  BranchInvestigationSlot,
  CanonicalProject,
  GameplayProfiles,
  GameplayRegion,
  GameplayWindowLayout,
  InvestigationPoint,
  InvestigationMenuItemAppearance,
  ItemCommand,
  SharedItem,
  JsonObject,
  JsonValue,
  WebLayoutVariableValues,
} from '@world-studio/project-domain';
const object = (v: JsonValue | undefined): JsonObject | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as JsonObject) : undefined;
const rows = (v: JsonValue | undefined): JsonObject[] =>
  Array.isArray(v) ? v.map(object).filter((x): x is JsonObject => !!x) : [];
const color = (v: JsonValue | undefined) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
export function testimonyDirection(scene: string | undefined, optionId: string): 'previous' | 'next' | undefined {
  const action = testimonyOptionAction(scene, optionId);
  if (action === 'testimonyPrevious') return 'previous';
  if (action === 'testimonyNext') return 'next';
}
const ExhibitName = createContext<string | undefined>(undefined);

export function CaseChoicePrompt({ text, locale, investigation }: { text: string; locale: string; investigation?: boolean | undefined }) {
  const title = useContext(ExhibitName);
  const breakAt = investigation ? text.indexOf('\n') : -1;
  if (breakAt > 0) return <>
    <strong className="player-branch-investigation-title"><PlayerRichText text={text.slice(0, breakAt)} locale={locale}/></strong>
    <span><PlayerRichText text={text.slice(breakAt + 1)} locale={locale}/></span>
  </>;
  if (!title || !text.startsWith(title + '｜')) return <PlayerRichText text={text} locale={locale}/>;
  return <>
    <strong className="player-exhibit-title"><PlayerRichText text={title} locale={locale}/></strong>
    <span className="player-exhibit-description"><PlayerRichText text={text.slice(title.length + 1)} locale={locale}/></span>
  </>;
}
interface InvestigationMapProps {
  suspended?: boolean;
  options: readonly { optionId: string; label: string; disabled?: boolean | undefined; disabledReason?: string | undefined }[];
  media: readonly PlayerMediaAssetSourceV1[];
  bindOption: (index: number, element: HTMLButtonElement | null) => void;
  focusOption: (index: number) => void;
  onPick: (index: number, input: 'keyboard' | 'touch' | 'pointer', trigger: HTMLButtonElement) => void;
  investigationLauncher: RefObject<HTMLButtonElement | null>;
  investigationDialog: RefObject<HTMLDialogElement | null>;
}
export type OpenCaseLocationMenu = (menu: 'move' | 'talk', trigger: HTMLButtonElement) => void;
interface CaseLocationControls {
  openMenu: RefObject<OpenCaseLocationMenu | null>;
  moveOnLayout: boolean;
  talkOnLayout: boolean;
  inlineButtons?: ReactNode;
}
const noStageOptions: ReadonlySet<number> = new Set();
type ActiveInvestigationGuide = { index: number; descriptionId: string; title: string; text: string; pinned: boolean; markOption:boolean; locate: boolean };
const coverage = ({ area }: InvestigationPoint) => area ? area.width * area.height : 0;

function initialObjectAtCursor(map: HTMLElement) {
  const box = map.getBoundingClientRect();
  const x = box.left + box.width * Number(map.dataset.entryX) / 100;
  const y = box.top + box.height * Number(map.dataset.entryY) / 100;
  const targets = 'button:is([data-investigation-option],[data-field-contact]):enabled';
  const button = map.ownerDocument.elementFromPoint?.(x, y)?.closest<HTMLButtonElement>(targets);
  if (button && map.contains(button)) return button;
  let nearest: HTMLButtonElement | undefined, distance = Infinity;
  for (const candidate of map.querySelectorAll<HTMLButtonElement>(targets)) {
    const rect = candidate.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const fromPoint = Math.hypot(rect.x + rect.width / 2 - x, rect.y + rect.height / 2 - y);
    if (fromPoint < distance) { distance = fromPoint; nearest = candidate; }
  }
  return nearest;
}

function focusPointInDirection(buttons: HTMLButtonElement[], current: HTMLButtonElement, key: string) {
  const origin = current.getBoundingClientRect();
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
  const direction = key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1;
  let nearest: HTMLButtonElement | undefined;
  let bestDistance = Infinity;
  for (const button of buttons) {
    const box = button.getBoundingClientRect();
    const dx = box.x + box.width / 2 - origin.x - origin.width / 2;
    const dy = box.y + box.height / 2 - origin.y - origin.height / 2;
    if ((horizontal ? dx : dy) * direction <= 0.5) continue;
    const distance = Math.hypot(dx, dy) + 2 * Math.abs(horizontal ? dy : dx);
    if (distance < bestDistance) { nearest = button; bestDistance = distance; }
  }
  nearest?.focus({ preventScroll: true });
}

export function caseLocationMenus(project: CanonicalProject, scene: string | undefined, options: InvestigationMapProps['options'], values: WebLayoutVariableValues) {
  const key = scene?.match(/^scene_play_([a-z0-9]+)_place_[a-z0-9]+$/u)?.[1];
  if (!key || !scene) return;
  const data = object(project.chapters.find(chapter => chapter.id === 'chapter_play_' + key)?.preservedFields?.interactiveCaseV1);
  const places = rows(data?.places);
  const place = places.find(room => scene === 'scene_play_' + key + '_place_' + room.id);
  if (!place) return;
  const look = object(data?.look);
  const movement = object(look?.locationMenu);
  const panels = object(look?.locationPanels);
  const conversation = object(place.conversation);
  const moveLabel = typeof movement?.label === 'string' ? movement.label.trim() : '';
  const talkLabel = typeof conversation?.label === 'string' ? conversation.label.trim() : '';
  const presentationOption = place.presentation === true ? caseLocationPresentationOrigin(scene)?.optionId : undefined;
  if (!moveLabel && !talkLabel && !presentationOption) return;
  const menuPrefix = 'option_' + scene.slice('scene_play_'.length) + '_menu_';
  const movePrefix = menuPrefix + 'move_', talkPrefix = menuPrefix + 'talk_';
  const destinationLooks = new Map(places.filter(row => row.moveItem).map(row => [row.id, row.moveItem]));
  const topicLooks = new Map(rows(conversation?.topics).filter(row => row.menuItem).map(row => [row.id, row.menuItem]));
  const destinations: number[] = [];
  const topics: number[] = [];
  const spoken = new Set<number>();
  const itemLooks = new Map<number, InvestigationMenuItemAppearance>();
  let present: number | undefined;
  let overview = -1;
  for (const [index, option] of options.entries()) {
    let item: JsonValue | undefined;
    if (option.optionId === presentationOption) present = index;
    else if (moveLabel && option.optionId === menuPrefix + 'back') overview = index;
    else if (moveLabel && option.optionId.startsWith(movePrefix)) {
      destinations.push(index);
      item = destinationLooks.get(option.optionId.slice(movePrefix.length));
    }
    else if (talkLabel && option.optionId.startsWith(talkPrefix)) {
      topics.push(index);
      const topicId = option.optionId.slice(talkPrefix.length);
      item = topicLooks.get(topicId);
      if (values['var_play_' + key + '_talked_' + topicId] === 1) spoken.add(index);
    }
    const appearance = readInvestigationMenuItemAppearance(item);
    if (appearance) itemLooks.set(index, appearance);
  }
  if (overview >= 0) destinations.push(overview);
  if (destinations.length || topics.length || present !== undefined) return {
    move: destinations.length ? { label: moveLabel, indexes: destinations, appearance: readInvestigationMenuAppearance(panels?.move) } : undefined,
    talk: topics.length ? { label: talkLabel, indexes: topics, appearance: readInvestigationMenuAppearance(panels?.talk) } : undefined,
    present,
    spoken,
    itemLooks,
  };
}

function caseLocation(data: JsonObject, place: JsonObject, caseKey: string, values: WebLayoutVariableValues,
  map: InvestigationMapProps, multiView: boolean) {
  const views = [
    { id: '', label: '主视角', image: place.image, panorama: place.investigationPanorama },
    ...(multiView ? rows(place.investigationViews) : []),
  ].flatMap(row => {
    const image = map.media.find(asset => asset.assetId === row.image);
    const panorama = readInvestigationPanorama(row.panorama);
    if (!image || (!multiView && panorama) || typeof row.id !== 'string' || typeof row.label !== 'string') return [];
    return [{ id: row.id, label: row.label, image, panorama }];
  });
  const image = views[0]?.image;
  if (!image) return;
  const viewIds = new Set(views.map(view => view.id));
  const prefix = 'option_' + caseKey + '_place_' + place.id + '_menu_';
  const points = rows(data.clues).flatMap((clue) =>
    (['find', 'update'] as const).flatMap((action) => {
      if ((action === 'find' ? clue.place : clue.updatePlace) !== place.id) return [];
      const raw = object(clue[action + 'Point']);
      const point = readInvestigationPoint(raw);
      const viewId = typeof raw?.viewId === 'string' ? raw.viewId : '';
      const index = map.options.findIndex((o) => o.optionId === prefix + action + '_' + clue.id);
      const status = Number(values['var_play_' + caseKey + '_owned_' + clue.id]);
      const done = status >= (action === 'find' ? 1 : 2);
      return point && viewIds.has(viewId) && index >= 0 ? [{ point, viewId, index, option: map.options[index]!,
        completed: done ? (action === 'find' ? '已取得' : '已核实') : '' }] : [];
    }),
  );
  if (points.length || views.length > 1 || views[0]?.panorama) return {
    name: String(place.name), image, views, points,
    button: typeof place.investigationButton === 'string' ? place.investigationButton.trim() : '',
  };
}

function SceneProps({points,propsById,media}:{
  points:NonNullable<ReturnType<typeof caseLocation>>["points"];
  propsById:BranchInvestigation["points"] | undefined;
  media:InvestigationMapProps["media"];
}) {
  return propsById && points.map(({option,point,completed})=>{
    const prop=propsById[option.optionId]?.prop;
    if (!prop || !point.area || completed) return null;
    const asset=media.find(row=>row.assetId===prop.image && row.mimeType.startsWith("image/"));
    if (!asset) return null;
    return <span key={"prop-"+option.optionId} aria-hidden="true" className="investigation-prop"
      style={{left:point.x+"%",top:point.y+"%",width:point.area.width+"%",height:point.area.height+"%",
        transform:"translate(-50%,-50%) rotate("+prop.angle+"deg)"}}>
      <NativeAtlasImage src={asset.url} atlas={asset.atlas} canvasSampling={asset.canvasSampling} alt="" draggable={false}/>
    </span>;
  });
}

function CaseLocationMap({ location, propsById, map, stageOptions, scan, onImageError, chrome, look, labelPoints, sceneMarkers, markerActions, lens, identify, entryCursor, contact, onProbeTarget, guide, previewable, activePoint, thumbnail }: {
  location: NonNullable<ReturnType<typeof caseLocation>>;
  map: InvestigationMapProps;
  stageOptions: ReadonlySet<number>;
  scan: boolean;
  onImageError: () => void;
  chrome?: { regions: readonly GameplayRegion[]; heading: ReactNode; back: ReactNode; window: GameplayWindowLayout | undefined };
  look?: ReturnType<typeof useGameplayLayout>['look'];
  labelPoints?: boolean;
  sceneMarkers?: boolean;
  markerActions?: BranchInvestigation["points"] | undefined;
  lens?: boolean;
  identify?: boolean;
  entryCursor?: BranchInvestigation['entryCursor'];
  contact?: (InvestigationPoint & { speaker:string; onTalk:() => void }) | undefined;
  onProbeTarget?: ((target: HTMLButtonElement | null) => void) | undefined;
  guide?: ActiveInvestigationGuide | undefined;
  previewable?: ReadonlySet<number> | undefined;
  activePoint?: number | undefined;
  thumbnail?: RefObject<HTMLCanvasElement | null>;
  propsById?: BranchInvestigation["points"] | undefined;
}) {
  const { name, views } = location;
  const mapElement = useRef<HTMLDivElement>(null);
  function paintThumbnail() {
    const target = thumbnail?.current;
    if (!target) return;
    const source = mapElement.current?.querySelector<HTMLImageElement | HTMLCanvasElement>(':scope > img, :scope > canvas');
    if (!source) return;
    const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    if (!width || !height) return;
    const scale = Math.max(target.width / width, target.height / height);
    target.getContext('2d')?.drawImage(source, (target.width - width * scale) / 2, (target.height - height * scale) / 2, width * scale, height * scale);
  }
  const [viewId, setViewId] = useState(views[0]!.id);
  const focusView = useRef(false);
  const activeViewButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (focusView.current) activeViewButton.current?.focus({ preventScroll: true });
    focusView.current = false;
  }, [viewId]);
  const [failedViews, setFailedViews] = useState<ReadonlySet<string>>(() => new Set());
  const view = views.find(row => row.id === viewId) ?? views[0]!;
  const points = location.points.filter(row => row.viewId === view.id);
  const failed = failedViews.has(view.id);
  const helpId = useId();
  const touchInput = useRef(false);
  const [showAll, setShowAll] = useState(false);
  const [touchPoint, setTouchPoint] = useState<string>();
  const lensMark = useRef<HTMLSpanElement>(null);
  const placedTarget = useRef<HTMLButtonElement | null>(null);
  const aim = useRef(entryCursor ?? { x:50, y:50 });
  const [emptyProbe, setEmptyProbe] = useState(false);
  function positionLens(x: number, y: number) {
    const surface = mapElement.current, mark = lensMark.current;
    if (!surface || !mark) return;
    const box = surface.getBoundingClientRect();
    const position = { x:Math.max(0, Math.min(100, x)), y:Math.max(0, Math.min(100, y)) };
    aim.current = position;
    mark.style.left = position.x + '%';
    mark.style.top = position.y + '%';
    const hit = surface.ownerDocument.elementFromPoint?.(box.left + position.x * box.width / 100, box.top + position.y * box.height / 100)
      ?.closest<HTMLButtonElement>('button[data-investigation-option]');
    const target = hit && surface.contains(hit) ? hit : undefined;
    mark.dataset.target = !target ? 'empty' : target.dataset.completed ? 'seen' : target.disabled ? 'locked' : 'found';
    if (identify) {
      const caption = mark.firstElementChild;
      if (caption) {
        const named = target?.hasAttribute('data-investigation-next') && target.closest('[data-located-step]');
        const label = named ? '' : target?.getAttribute('data-point-name') ?? '';
        if (caption.textContent !== label) caption.textContent = label;
        mark.dataset.align = position.x > 55 ? 'left' : 'right';
        mark.dataset.below = String(position.y < 12);
      }
    }
    onProbeTarget?.(target && !target.disabled ? target : null);
    setEmptyProbe(false);
    return target;
  }
  function pointAtPointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width && box.height) positionLens(100 * (event.clientX - box.left) / box.width, 100 * (event.clientY - box.top) / box.height);
  }
  const located = points.find(({ option }) => option.optionId === touchPoint);
  const hint = scan && located ? <p className="player-investigation-located" role="status">
    {located.option.label} · {located.option.disabled ? located.option.disabledReason || '暂不可调查' : '再次点按调查'}
  </p> : undefined;
  // Smaller targets remain reachable when authored areas overlap.
  const targetLayers = new Map([...points].sort((a, b) => coverage(b.point) - coverage(a.point))
    .map(({ index }, rank) => [index, rank + 2]));
  function fail() {
    if (views.length === 1) onImageError();
    else setFailedViews(current => current.has(view.id) ? current : new Set(current).add(view.id));
  }
  const tabs = views.length > 1 && <div className="player-investigation-views" role="group" aria-label="调查视角">
        {views.map(row => <button type="button" key={row.id} aria-pressed={view.id === row.id}
          ref={view.id === row.id ? activeViewButton : undefined}
          onClick={event => {
            if (row.id === view.id) return;
            focusView.current = event.currentTarget === document.activeElement;
            setViewId(row.id);
            setShowAll(false);
            setTouchPoint(undefined);
          }}>{row.label}</button>)}
      </div>;
  const picture = failed ? <div className="player-location-destinations player-investigation-view-fallback">
        <p role="status">此视角的图片无法显示，可以选择文字调查。</p>
        {points.map(({ index, option, completed }) => <button key={option.optionId} type="button"
          disabled={option.disabled && !previewable?.has(index)} data-investigation-option={option.optionId} data-point-name={option.label} aria-label={'现场调查：' + option.label}
          aria-pressed={previewable?.has(index) ? activePoint === index : undefined}
          aria-description={(option.disabled ? option.disabledReason : completed) || undefined}
          onPointerDown={event => { touchInput.current = event.pointerType === 'touch'; }}
          onClick={event => map.onPick(index, !event.detail ? 'keyboard' : touchInput.current ? 'touch' : 'pointer', event.currentTarget)}>
          <span>{option.label}{option.disabledReason && option.disabled && <small>{option.disabledReason}</small>}</span>
          <span className="player-location-locked">{option.disabled ? '未解锁' : completed}</span>
        </button>)}
      </div> : <div className="player-investigation-map" role="group" ref={mapElement}
        aria-label={name + (views.length > 1 ? ' · ' + view.label : '') + ' · 现场调查图'}
        aria-describedby={scan || lens ? helpId : undefined}
        tabIndex={lens ? 0 : undefined}
        onFocus={lens ? event => {
          if (event.target === event.currentTarget) { positionLens(aim.current.x, aim.current.y); return; }
          if (event.target instanceof HTMLButtonElement && (event.target.matches(':focus-visible') || event.target.closest('[data-located-step]'))) {
            const optionId = event.target.dataset.investigationOption;
            const point = points.find(row => row.option.optionId === optionId)?.point;
            if (point) positionLens(point.x, point.y);
          }
        } : undefined}
        data-investigation-scan={scan || undefined}
        data-investigation-labels={labelPoints || undefined}
        data-scene-markers={sceneMarkers === undefined ? undefined : sceneMarkers ? 'named' : 'rings'}
        data-object-icons={markerActions ? true : undefined}
        data-entry-x={markerActions && entryCursor?.x} data-entry-y={markerActions && entryCursor?.y}
        data-show-all={scan && showAll || undefined} data-probe-map={lens || undefined}
        data-place-probe={onProbeTarget ? true : undefined}
        onPointerMove={lens && !onProbeTarget ? pointAtPointer : undefined}
        onPointerDown={lens && !onProbeTarget ? pointAtPointer : undefined}
        onClickCapture={identify ? event => {
          if (event.detail && !(event.target as Element).closest('button')) {
            const box = event.currentTarget.getBoundingClientRect();
            positionLens(100 * (event.clientX - box.left) / box.width, 100 * (event.clientY - box.top) / box.height);
            setEmptyProbe(true);
          }
        } : onProbeTarget ? event => {
          if (!event.detail) return;
          const box = event.currentTarget.getBoundingClientRect();
          if (!box.width || !box.height) return;
          const target = positionLens(100 * (event.clientX - box.left) / box.width, 100 * (event.clientY - box.top) / box.height);
          const confirmed = target && !target.disabled && target === placedTarget.current;
          placedTarget.current = target ?? null;
          if (confirmed) return;
          event.stopPropagation();
          event.currentTarget.focus({preventScroll:true});
        } : undefined}
        onKeyDown={lens || markerActions ? event => {
          if (lens && event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            if (event.repeat) return;
            const hit = positionLens(aim.current.x, aim.current.y);
            if (hit && !hit.disabled) hit.click();
            else setEmptyProbe(true);
            return;
          }
          if (!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(event.key)) return;
          if (lens) {
            event.preventDefault();
            placedTarget.current = null;
            event.currentTarget.focus({preventScroll:true});
            const step = event.shiftKey ? 1 : 4;
            positionLens(aim.current.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
              aim.current.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0));
            return;
          }
          const targets = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'));
          const index = targets.indexOf(event.target as HTMLButtonElement);
          if (index < 0) return;
          event.preventDefault();
          focusPointInDirection(targets, targets[index]!, event.key);
        } : undefined}
        onClick={lens ? event => setEmptyProbe(event.target instanceof Element && !event.target.closest('button')) : scan ? (event) => {
          if (event.target instanceof Element && !event.target.closest('button')) setTouchPoint(undefined);
        } : undefined}
      >
        <NativeAtlasImage
          key={view.id}
          src={view.image.url}
          atlas={view.image.atlas}
          canvasSampling={view.image.canvasSampling}
          alt={view.id ? view.label : name}
          draggable={false}
          onLoad={paintThumbnail}
          onResourceState={state => { if (state === 'ready') paintThumbnail(); }}
          onError={fail}
          onResourceFailure={fail}
        />
        <SceneProps points={points} propsById={propsById} media={map.media}/>
        {contact && <button type="button" data-field-contact aria-label={'与' + contact.speaker + '交谈'}
          aria-haspopup="dialog" onClick={contact.onTalk} style={{ left:`clamp(22px, ${contact.x}%, calc(100% - 22px))`,
            top:`clamp(22px, ${contact.y}%, calc(100% - 22px))`, zIndex:1,
            ...(contact.area ? { width:`max(44px,${contact.area.width}%)`, height:`max(44px,${contact.area.height}%)` } : {}) }}>
          <ObjectActionIcon icon="talk"/><span className="player-scene-marker-label"
            data-edge={contact.x < 18 ? 'left' : contact.x > 82 ? 'right' : undefined} data-below={contact.y < 14 || undefined}>{contact.speaker}</span>
        </button>}
        {points.map(({ point, index, option, completed }) => (
          <button
            type="button"
            key={option.optionId}
            ref={stageOptions.has(index) ? (element) => map.bindOption(index, element) : undefined}
            onFocus={stageOptions.has(index) ? () => map.focusOption(index) : undefined}
            aria-label={'现场调查：' + option.label}
            data-investigation-option={option.optionId} data-point-name={option.label}
            title={onProbeTarget ? undefined : [option.label, option.disabled ? option.disabledReason : completed].filter(Boolean).join(' · ')}
            aria-description={(option.disabled ? option.disabledReason : completed) || undefined}
            aria-describedby={guide?.index === index ? guide.descriptionId : undefined}
            data-investigation-next={guide?.index === index || undefined}
            data-completed={completed ? true : undefined}
            data-touch-point={scan && touchPoint === option.optionId || undefined}
            data-investigation-area={!!point.area || undefined}
            disabled={!scan && option.disabled && !previewable?.has(index)}
            aria-disabled={scan && option.disabled && !previewable?.has(index) || undefined}
            aria-pressed={previewable?.has(index) ? activePoint === index : undefined}
            tabIndex={scan && option.disabled && !previewable?.has(index) ? -1 : undefined}
            onPointerDown={(event) => { touchInput.current = event.pointerType === 'touch'; }}
            style={{
              left: labelPoints ? `clamp(70px, ${point.x}%, calc(100% - 70px))` : (scan || sceneMarkers !== undefined) && !point.area ? `clamp(22px, ${point.x}%, calc(100% - 22px))` : point.x + '%',
              top: (labelPoints || (scan || sceneMarkers !== undefined) && !point.area) ? `clamp(22px, ${point.y}%, calc(100% - 22px))` : point.y + '%',
              zIndex: targetLayers.get(index),
              ...(point.area && { width: `max(44px, ${point.area.width}%)`, height: `max(44px, ${point.area.height}%)` }),
            }}
            onClick={(e) => {
              const native = e.nativeEvent;
              const input = !e.detail
                ? 'keyboard'
                : touchInput.current || ('pointerType' in native && native.pointerType === 'touch')
                  ? 'touch'
                  : 'pointer';
              if (previewable?.has(index)) {
                map.onPick(index, input, e.currentTarget);
                return;
              }
              if (scan && input === 'touch' && (option.disabled || (!showAll && !completed && touchPoint !== option.optionId))) {
                setTouchPoint(option.optionId);
                return;
              }
              if (!option.disabled) map.onPick(index, input, e.currentTarget);
            }}
          >
            {markerActions && <ObjectActionIcon icon={markerActions[option.optionId]?.markerIcon ?? markerActions[option.optionId]?.actions?.[0]?.icon ?? "inspect"}/>}
            {sceneMarkers !== undefined ? <span className="player-scene-marker-label" data-edge={point.x < 25 ? 'left' : point.x > 75 ? 'right' : undefined}
              data-below={point.y < 24 || undefined} aria-hidden="true">{completed && markerActions ? '✓ ' : ''}{option.label}</span>
              : labelPoints ? <span>{option.label}</span> : point.area ? <span className="player-investigation-region-mark" aria-hidden="true">{index + 1}</span> : index + 1}
          </button>
        ))}
        {!view.panorama && hint}
        {lens && <><span ref={lensMark} className="player-investigation-lens" aria-hidden="true" style={{left:aim.current.x+'%', top:aim.current.y+'%'}}>{identify && <span className="player-probe-caption"/>}</span>
          <span id={helpId} className="player-probe-help">{onProbeTarget
            ? <><span>点击定位 · Enter 或再点一次调查</span><span>轻点定位，再点物件调查</span></>
            : <><span>{identify ? '指向物件后单击调查 · 方向键 / Enter' : '方向键移动 · Enter 调查'}</span><span>点按物件调查</span></>}</span>
          {emptyProbe && <small className="player-investigation-probe-message" role="status">这里没有发现线索</small>}</>}
      </div>;
  const reveal = scan && !failed && <GameplayActionButton action="revealHotspots" look={look?.('revealHotspots')} media={map.media}
    className="player-investigation-reveal" aria-pressed={showAll} onClick={() => {
      setShowAll(!showAll);
      setTouchPoint(undefined);
    }}>显示全部热点</GameplayActionButton>;
  const revealDetached = detachedGameplayButton(chrome?.regions, 'revealHotspots');
  const hotspots = scan && !failed && <div className="player-investigation-help">
    <p id={helpId}>{previewable?.size ? '选择标记阅读线索，也可显示所有调查点。' : '移动指针找线索。触屏点一次定位，再点一次调查。'}</p>
    {!revealDetached && reveal}
  </div>;
  const grid = (art: ReactNode, pan?: ReactNode, left?: ReactNode, right?: ReactNode) => {
    if (!chrome) return null;
    const regions: Record<string, ReactNode> = {
      heading: chrome.heading, return: !detachedGameplayButton(chrome.regions, 'investigationBack') && chrome.back,
      views: tabs, picture: art, pan, hotspots,
      [gameplayButtonRegion('investigationBack')]: chrome.back,
      [gameplayButtonRegion('panLeft')]: left,
      [gameplayButtonRegion('panRight')]: right,
      [gameplayButtonRegion('revealHotspots')]: reveal,
    };
    return <GameplayRegionWindow regions={chrome.regions} layout={chrome.window} renderRegion={id => regions[id]}/>;
  };
  if (chrome) return view.panorama && !failed ? <InvestigationPanoramaViewport key={view.id}
    settings={view.panorama} hint={hint} render={grid} look={look} media={map.media}
    detachLeft={detachedGameplayButton(chrome.regions, 'panLeft')} detachRight={detachedGameplayButton(chrome.regions, 'panRight')}
  >{picture}</InvestigationPanoramaViewport> : grid(picture);
  return <div className="player-investigation-panel">
    {tabs}
    {view.panorama && !failed ? <InvestigationPanoramaViewport key={view.id} settings={view.panorama} hint={hint} look={look} media={map.media}>{picture}</InvestigationPanoramaViewport> : picture}
    {hotspots}
  </div>;
}
const fieldIcons = {
  inspect:"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6",
  move:"M3 12h17 M13 5l7 7-7 7",
  talk:"M4 4h16v13H10l-6 4z M8 9h8 M8 13h4",
  present:"M2 5h20v14H2z M6 9h3v5H6z M13 10h5 M13 14h3",
  evidence:"M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h5",
};
function FieldCommandIcon({command}:{command:BranchInvestigationCommand}) {
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={fieldIcons[command]}/>
  </svg>;
}

// Mount a fresh loading state for each destination. A previous selection's
// decode must never uncover the next selection's empty canvas.
function DestinationPhoto({ picture, label, onFailure }: {
  picture: PlayerMediaAssetSourceV1 | undefined;
  label: string;
  onFailure: (url: string) => void;
}) {
  const [ready, setReady] = useState(false);
  return <figure className="player-destination-photo" aria-label={label} aria-busy={!!picture && !ready}>
    {picture ? <NativeAtlasImage src={picture.url} atlas={picture.atlas} canvasSampling={picture.canvasSampling} alt={label}
      onResourceState={state => { if (state === 'ready') setReady(true); }}
      onLoad={() => setReady(true)} onError={() => onFailure(picture.url)} onResourceFailure={() => onFailure(picture.url)}/> :
      <span role="img" aria-label="暂无目的地预览">?</span>}
  </figure>;
}

function CaseLocationActions({ name, location, layout, map, stageOptions, menus, book, onImageError, controls, profiles, labelPoints, actionsAbove, evidenceIndex, actionSlots, actionLooks, guide, pointDetails, revisiting, field, destinationImage, inspectionTiming, returning, rememberTopic }: {
  name: string;
  location: ReturnType<typeof caseLocation>;
  layout: JsonValue | undefined;
  map: InvestigationMapProps;
  stageOptions: ReadonlySet<number>;
  menus: ReturnType<typeof caseLocationMenus>;
  book: ReactNode;
  onImageError: () => void;
  controls?: CaseLocationControls | undefined;
  profiles?: GameplayProfiles | undefined;
  labelPoints?: boolean;
  actionsAbove?: boolean | undefined;
  evidenceIndex?: number | undefined;
  actionSlots?: BranchInvestigation['actionSlots'];
  actionLooks?: BranchInvestigation['actionLooks'];
  guide?: ActiveInvestigationGuide | undefined;
  pointDetails?: BranchInvestigation["points"];
  revisiting?: ReadonlySet<string>;
  inspectionTiming?: InspectionTextTiming | undefined;
  returning?: TalkReturn | undefined;
  rememberTopic?: (id:string, fromContact:boolean, available:string[], component:string | undefined) => void;
  destinationImage?: (id: string) => PlayerMediaAssetSourceV1 | undefined;
  field?: { free?: {layout:NonNullable<BranchInvestigation["fieldLayout"]>; matches:(condition:InvestigationCondition)=>boolean} | undefined;
    menuRecord?:boolean | undefined; briefing: ReactNode; progress: ReactNode; count?: string; markerView?: BranchInvestigation['markerView']; entryCursor?: BranchInvestigation['entryCursor']; conversation?: BranchInvestigation['conversation']; probeInput?: BranchInvestigation['probeInput']; guideDock?: BranchInvestigation['guideDock']; directMove?: BranchInvestigation['directMove']; objectShortcuts?: BranchInvestigation['objectShortcuts']; objectCommands?: BranchInvestigation['objectCommands']; locationBadge?: BranchInvestigation['locationBadge']; exploration?: BranchInvestigation['exploration']; commandView?: BranchInvestigation['commandView']; sceneCommands: boolean; liveBackground: boolean };
}) {
  const { investigationLauncher, investigationDialog } = map;
  const free = field?.free;
  const investigate = !!location && layout === 'dialog';
  const nativeMove = controls?.moveOnLayout ? undefined : menus?.move;
  const nativeTalk = controls?.talkOnLayout ? undefined : menus?.talk;
  const [open, setOpen] = useState<'investigate' | 'move' | 'talk' | 'notes' | null>(
    returning ? 'talk' : investigate && field?.sceneCommands && field.exploration === 'direct' ? 'investigate' : null);
  const [reply, setReply] = useState(returning);
  const returnObject = useRef<string | undefined>(undefined);
  const menuFocus = useRef<string | undefined>(undefined);
  const resumeOption = useRef<string | undefined>(undefined);
  const fromContact = useRef(returning?.fromContact ?? (!!returning && field?.exploration === 'direct' && !!field.conversation?.point));
  const layoutTrigger = useRef(returning?.component);
  const restoreContact = useRef(false);
  const visiblePage = map.suspended ? null : open;
  const [activePointId, setActivePointId] = useState<string>();
  const [choosingAction, setChoosingAction] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const { device, regions, look, window: windowLayout } = useGameplayLayout('investigation', profiles);
  const customInvestigation = !free && open === 'investigate' && !!regions;
  const sceneCommand = field?.sceneCommands && open !== 'notes' && !customInvestigation ? open : null;
  const placeProbe = sceneCommand === 'investigate' && field?.commandView === 'ribbon' && field.markerView !== 'icons' && field.probeInput === 'place';
  const [probeTarget, setProbeTarget] = useState<HTMLButtonElement | null>(null);
  const [objectNames,setObjectNames]=useState(false);
  const [namedPoints, setNamedPoints] = useState(false);
  const [locateRequest, setLocateRequest] = useState<{index:number}>();
  const located = locateRequest && locateRequest.index===guide?.index && guide.locate;
  const [highlightedPlace,setHighlightedPlace] = useState<number>();
  const [failedPhoto,setFailedPhoto] = useState<string>();
  const menu = open === 'move' || open === 'talk' ? menus?.[open] : undefined;
  const conversation = field?.conversation;
  const [pendingTopic,setPendingTopic] = useState<{id:string; trigger:HTMLButtonElement}>();
  function topicCheck(index:number) {
    const id = map.options[index]?.optionId;
    const checks = visiblePage === 'talk' ? conversation?.confirmations : undefined;
    return id && checks && Object.hasOwn(checks,id) ? checks[id] : undefined;
  }
  const pendingIndex = menu?.indexes.find(i => map.options[i]?.optionId === pendingTopic?.id && !map.options[i]?.disabled);
  const pendingCheck = pendingIndex === undefined ? undefined : topicCheck(pendingIndex);
  useLayoutEffect(() => {
    if (!pendingCheck && pendingTopic) setPendingTopic(undefined);
  }, [pendingCheck,pendingTopic]);
  const newTopics = reply && menu ? menu.indexes.filter(index => !map.options[index]!.disabled && !reply.available.includes(map.options[index]!.optionId)) : [];
  const replyFocus = reply && menu ? newTopics.find(i => !topicCheck(i)) ?? menu.indexes.find(index => !topicCheck(index) && !map.options[index]!.disabled &&
    map.options[index]!.optionId !== reply.option && !menus?.spoken.has(index)) : undefined;
  const placeIndex = open === 'move' && field?.commandView === 'ribbon'
    ? highlightedPlace ?? menu?.indexes.find(index => !map.options[index]?.disabled) : undefined;
  const place = placeIndex === undefined ? undefined : map.options[placeIndex];
  const photograph = place && destinationImage?.(place.optionId);
  const heading = useId();
  const detailHeading = useId();
  const origin = useRef<HTMLButtonElement | null>(null);
  const returnPoint = useRef<ReturnType<typeof capturePlayerReturn> | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const placeThumbnail = useRef<HTMLCanvasElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const inspectButton = useRef<HTMLButtonElement>(null);
  const detailFocus = useRef<HTMLHeadingElement>(null);
  const detailOrigin = useRef<HTMLButtonElement | null>(null);
  const touchInput = useRef(false);
  const previewable = new Set(location?.points.filter(row => {
    const point = pointDetails?.[row.option.optionId];
    return point?.detail || point?.actions?.length;
  }).map(row => row.index));
  const activePoint = activePointId === undefined ? -1 : map.options.findIndex(option => option.optionId === activePointId);
  const activeOption = previewable.has(activePoint) ? map.options[activePoint] : undefined;
  const activeSettings = activeOption && pointDetails?.[activeOption.optionId];
  const detail = !choosingAction && activeSettings?.detail;
  const contact = sceneCommand === 'investigate' && field?.markerView === 'icons' && menus?.talk && conversation?.point && !detail && !choosingAction
    ? { speaker:conversation.speaker, ...conversation.point, onTalk:() => { fromContact.current = true; setOpen('talk'); } } : undefined;
  const objectActions = choosingAction && activeSettings?.actions?.flatMap(binding => {
    const index = map.options.findIndex(option => option.optionId === binding.optionId);
    const option = map.options[index];
    if (!option || !stageOptions.has(index)) return [];
    const review = index === activePoint && revisiting?.has(option.optionId);
    return [{binding, index, label:binding.label || option.label, disabled:!review && !!option.disabled, reason:review ? undefined : option.disabledReason}];
  });
  const activeLabel = detail && activeOption?.label;

  useLayoutEffect(() => {
    const dialog = investigationDialog.current;
    const stage = surface.current?.closest<HTMLElement>('.player-stage');
    if (!sceneCommand || !stage || !dialog) return;
    return fitStageDialog(dialog, stage);
  }, [investigationDialog, sceneCommand, visiblePage]);

  useLayoutEffect(() => {
    if (activeLabel) detailFocus.current?.focus();
  }, [activePoint, activeLabel]);

  useLayoutEffect(() => {
    const dialog = investigationDialog.current;
    if (!visiblePage || !dialog) return;
    const previousObject = returnObject.current;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    const objectMap = dialog.querySelector<HTMLElement>('[data-object-icons][data-entry-x][data-entry-y]');
    const guidedTopic = dialog.querySelector<HTMLElement>("[data-guided-topic]:enabled");
    const firstChoice = dialog.dataset.sceneCommand && (guidedTopic ?? dialog.querySelector<HTMLElement>(':scope[data-pinned-step] .player-location-destinations [data-investigation-next]:enabled:not([data-topic-confirm])') ?? dialog.querySelector<HTMLElement>('[data-topic-focus]:enabled') ?? (objectMap && initialObjectAtCursor(objectMap)) ?? dialog.querySelector<HTMLElement>('[data-probe-map]')
      ?? dialog.querySelector<HTMLElement>('.player-location-destinations button:enabled, [data-object-icons] button:enabled'));
    const previous = visiblePage === 'investigate' && previousObject && Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-investigation-option]:enabled')).find(button => button.dataset.investigationOption === previousObject);
    const person = visiblePage === 'investigate' && restoreContact.current && dialog.querySelector<HTMLElement>('[data-field-contact]');
    restoreContact.current = false;
    const resumed = resumeOption.current && Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-field-menu-option]:enabled'))
      .find(button=>button.dataset.fieldMenuOption===resumeOption.current);
    resumeOption.current=undefined;
    const list = dialog.querySelector<HTMLElement>(".fl-list:not([hidden])");
    const listed = list?.querySelector<HTMLButtonElement>("button[data-guided]:enabled") ?? list?.querySelector<HTMLButtonElement>("button:enabled");
    const focus = dialog.querySelector<HTMLElement>(".player-inspection-advance") || person || previous || resumed || listed || firstChoice || closeButton.current;
    focus?.focus({preventScroll:true});
    if (focus && list?.contains(focus)) focus.scrollIntoView({block:"nearest"});
    (resumed || guidedTopic)?.scrollIntoView({block:"nearest"});
    return () => { if (dialog.open && typeof dialog.close === 'function') dialog.close(); };
  }, [visiblePage, investigationDialog]);

  function close() {
    setReply(undefined);
    if (open === 'talk' && fromContact.current) {
      fromContact.current = false;
      restoreContact.current = true;
      setOpen('investigate');
      return;
    }
    setOpen(null);
    setActivePointId(undefined);
    const trigger = origin.current;
    const host = trigger?.closest<HTMLElement>('.player-shell') ?? surface.current;
    const restore = returnPoint.current?.restoreScroll;
    setLocateRequest(undefined);
    if (!trigger && open === 'talk') requestAnimationFrame(() => {
      const host = surface.current?.closest('.player-shell');
      const component = layoutTrigger.current && host?.querySelector<HTMLElement>(`[data-layout-component="${CSS.escape(layoutTrigger.current)}"]`);
      const launcher = component && (component.matches('button') ? component : component.querySelector<HTMLButtonElement>('button:enabled'));
      (launcher || surface.current?.querySelector<HTMLButtonElement>('[data-investigation-command="talk"]:enabled'))?.focus({preventScroll:true});
    });
    if (!trigger && open === 'investigate') requestAnimationFrame(() => inspectButton.current?.focus({preventScroll:true}));
    if (trigger && host && restore) requestAnimationFrame(() => {
      restore();
      if (focusVisiblePlayerReturn(trigger, host, restore)) return;
      if (trigger.hasAttribute('data-locate-step')) {
        const step = surface.current?.querySelector<HTMLButtonElement>('button[data-locate-step]');
        if (step && focusVisiblePlayerReturn(step,host,restore)) return;
      }
      const id = open === 'investigate' ? 'inspect' : open;
      const replacement = id ? host.querySelector<HTMLButtonElement>(`[data-investigation-command="${id}"]:enabled`) : null;
      focusVisiblePlayerReturn(replacement ?? investigationLauncher.current, host, restore);
    });
  }
  function fail() {
    const hadFocus = open === 'investigate' ||
      (investigate && document.activeElement === inspectButton.current);
    const choiceSurface = surface.current?.closest('.player-choice-surface');
    if (open === 'investigate') {
      setOpen(null);
      setActivePointId(undefined);
    }
    onImageError();
    if (hadFocus) requestAnimationFrame(() => {
      choiceSurface?.querySelector<HTMLButtonElement>('.player-choice button:enabled')?.focus({ preventScroll: true });
    });
  }
  function show(page: 'investigate' | 'move' | 'talk' | 'notes', trigger: HTMLButtonElement) {
    setReply(undefined);
    layoutTrigger.current = trigger.closest<HTMLElement>('[data-layout-component]')?.dataset.layoutComponent;
    fromContact.current = false;
    const host = trigger.closest<HTMLElement>('.player-shell') ?? surface.current;
    if (host) returnPoint.current = capturePlayerReturn(trigger, host);
    origin.current = trigger;
    setHighlightedPlace(undefined);
    setNamedPoints(false);
    detailOrigin.current = null;
    setChoosingAction(false);
    setOpen(page);
  }
  function failPreview() {
    if ((location?.views.length ?? 0) > 1) setPreviewFailed(true);
    else fail();
  }
  useImperativeHandle(controls?.openMenu, () => (page, trigger) => {
    if (menus?.[page]) show(page, trigger);
  });
  function pick(index: number, input: 'keyboard' | 'touch' | 'pointer', trigger: HTMLButtonElement) {
    const optionId = map.options[index]?.optionId;
    if (open === 'talk' && optionId && Object.hasOwn(conversation?.replies ?? {}, optionId) && menu) {
      rememberTopic?.(optionId, fromContact.current, menu.indexes.filter(i => !map.options[i]!.disabled).map(i => map.options[i]!.optionId), layoutTrigger.current);
    }
    const stay = sceneCommand === 'investigate' && !!field?.exploration;
    if (stay) {
      returnObject.current = activePointId ?? map.options[index]?.optionId;
      const point = detailOrigin.current;
      requestAnimationFrame(() => { if (point?.isConnected && investigationDialog.current?.open) point.focus({preventScroll:true}); });
    } else setOpen(null);
    setChoosingAction(false);
    setActivePointId(undefined);
    map.onPick(index, input, origin.current ?? trigger);
  }

  function pickHotspot(index: number, input: 'keyboard' | 'touch' | 'pointer', trigger: HTMLButtonElement) {
    returnObject.current = map.options[index]?.optionId;
    detailOrigin.current = trigger;
    if (!previewable.has(index)) {
      pick(index, input, trigger);
      return;
    }
    setChoosingAction(!!pointDetails?.[map.options[index]!.optionId]?.actions?.length);
    if (index === activePoint) detailFocus.current?.focus();
    else setActivePointId(map.options[index]?.optionId);
  }
  function backFromDetail() {
    if (detail && activeSettings?.actions?.length) {
      setChoosingAction(true);
      return;
    }
    if ((!detail && !choosingAction) || detailOrigin.current?.matches('[data-field-object],[data-preview-step]')) {
      close();
      return;
    }
    setActivePointId(undefined);
    setChoosingAction(false);
    const trigger = detailOrigin.current;
    requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus({ preventScroll: true }); });
  }

  const title = <h2 id={heading}>{open === 'notes' ? '调查笔记' : menu?.appearance?.title || (menu?.label ?? name + ' · 现场调查')}</h2>;
  const fromShortcut = detailOrigin.current?.matches('[data-field-object],[data-preview-step]');
  const returnToActions = !!(detail && activeSettings?.actions?.length);
  const back = open === 'investigate' ? <GameplayActionButton action="investigationBack" look={look('investigationBack')} media={map.media}
    className="player-investigation-return" ref={closeButton} onClick={sceneCommand || choosingAction || returnToActions ? backFromDetail : close}>{returnToActions ? '返回物件操作' : fromShortcut ? '返回现场' : (sceneCommand && detail || choosingAction) ? '继续查看现场' : field?.exploration ? '现场指令' : '返回现场'}</GameplayActionButton>
    : <button className="player-investigation-return" type="button" ref={closeButton} onClick={close}>
      {menu?.appearance?.closeLabel || '返回现场'}</button>;

  const picture = location && (investigate || field?.sceneCommands && !location.points.length ? !previewFailed && <div className="player-investigation-preview" data-live-background={field?.sceneCommands && field.liveBackground || undefined}>
      {!(open === 'investigate' && sceneCommand) && <NativeAtlasImage src={location.image.url} atlas={location.image.atlas} canvasSampling={location.image.canvasSampling} alt={name}
        onError={failPreview} onResourceFailure={failPreview} />}
    </div> : <CaseLocationMap location={location} stageOptions={stageOptions} scan={layout === 'scan'} map={map} onImageError={fail} labelPoints={!!labelPoints} guide={guide} />);
  const commands: {
    id: BranchInvestigationCommand;
    label: string;
    menu?: 'investigate' | 'move' | 'talk';
    index?: number;
    disabled?: boolean | undefined;
    reason?: string | undefined;
  }[] = [];
  if (investigate) commands.push({ id: 'inspect', label: location.button || '查看现场', menu: 'investigate' });
  if (nativeMove) commands.push({ id: 'move', label: nativeMove.label, menu: 'move' });
  if (nativeTalk) commands.push({ id: 'talk', label: nativeTalk.label, menu: 'talk' });
  for (const [id, index] of [['present', menus?.present], ['evidence', evidenceIndex]] as const) {
    if (index === undefined) continue;
    const option = map.options[index];
    if (option) commands.push({ id, label: option.label, index, disabled: option.disabled, reason: option.disabledReason });
  }
  const slots = actionSlots?.[device];
  const ribbon = field?.commandView === 'ribbon' && !slots;
  const pinned = ribbon && guide?.pinned && (!free || !!menu);
  // Count visible routes, including locked destinations so the menu can explain the lock.
  const onlyRoute = field?.directMove && nativeMove?.indexes.length === 1 ? nativeMove.indexes[0] : undefined;
  const directMove = onlyRoute !== undefined && map.options[onlyRoute] && !map.options[onlyRoute]?.disabled
    ? onlyRoute : undefined;
  const speakerPoint = nativeTalk && conversation?.point;
  const showStepInMenu = pinned && !!sceneCommand && !detail && !choosingAction &&
    (sceneCommand === "investigate" ? location?.points.some(p=>p.index===guide.index) : menu?.indexes.includes(guide.index));
  const markOption = showStepInMenu && guide.markOption && (open==="talk" || open==="move");
  const guidedMenu = pinned && guide.locate && commands.find(command=>command.menu && !command.disabled && matchesGuide(command));
  // Moving focus must not call pick() or trigger a conversation, travel or item award.
  useLayoutEffect(()=>{
    if (!located || !visiblePage || !showStepInMenu) return;
    const target = investigationDialog.current?.querySelector<HTMLButtonElement>(
      'button[data-investigation-next]:enabled');
    target?.focus({preventScroll:true});
    if (visiblePage!=="investigate") target?.scrollIntoView({block:"nearest"});
  },[locateRequest,visiblePage,located,showStepInMenu,investigationDialog]);
  // Only offer direct viewing when the same object can be previewed on the stage.
  const beacon = !free && ribbon && field.objectShortcuts==="beacon";
  const showAction = beacon || !free && ribbon && field.objectShortcuts === "action";
  const markShortcut = showAction || field?.objectShortcuts === "guide";
  const primaryGuide = pinned && field.guideDock==="primary";
  const directPreview = (showAction || primaryGuide) && !open && guide && guidedMenu && guidedMenu.menu === "investigate" &&
    !previewFailed && !regions && previewable.has(guide.index) &&
    location?.points.some(({index,option})=>index===guide.index && (!option.disabled || revisiting?.has(option.optionId)));
  function previewObject(index:number, trigger:HTMLButtonElement, detail:number) {
    if (map.suspended || open || !previewable.has(index)) return;
    show("investigate",trigger);
    pickHotspot(index,detail ? "pointer" : "keyboard",trigger);
  }
  const inBand = pinned && (field.guideDock === "commands" || primaryGuide) && !open;
  // A topic or destination list already has an action in the ribbon.
  // Let that action carry the guide, keeping the existing caption and skin.
  const guidedCommand = primaryGuide && !open && guidedMenu &&
    (guidedMenu.menu==="talk" || guidedMenu.menu==="move" && directMove===undefined) ? guidedMenu : undefined;
  const priority = primaryGuide && !open && !guidedCommand && guidedMenu && guidedMenu.menu &&
    !(guidedMenu.menu==="move" && directMove!==undefined);
  const actionText = priority && (directPreview ? "查看"+map.options[guide.index]?.label :
    guidedMenu.menu==="talk" ? "选择话题" : guidedMenu.menu==="move" ? "选择地点" : "定位线索");
  const stepContent = pinned && <><strong>{inBand && <span className="field-step-place">{name}　/　</span>}{guide.title}</strong><span id={guide.descriptionId}>{guide.text}</span></>;
  const side = sceneCommand==="investigate" && field?.locationBadge==="left" ? "right" : "left";
  const stepLabel = pinned && (!guidedCommand && guidedMenu && guidedMenu.menu && !(guidedMenu.menu === "move" && directMove !== undefined)
    ? <button type="button" className="field-step-label" data-locate-step="" data-side={side}
        data-preview-step={directPreview || undefined} data-primary-step={priority || undefined}
        ref={button=>{if(priority)investigationLauncher.current=button;}}
        aria-label={actionText || (directPreview ? "查看线索 · " : "定位到")+map.options[guide.index]?.label} aria-describedby={guide.descriptionId}
        onClick={event=>{
          if (directPreview) return previewObject(guide.index,event.currentTarget,event.detail);
          if (!open && guidedMenu.menu) show(guidedMenu.menu,event.currentTarget);
          setLocateRequest({index:guide.index});
        }}>
        {stepContent}<b>{actionText || (directPreview ? "查看" : "定位")} ›</b>
      </button>
    : <aside className="field-step-label" aria-live="polite" data-side={side}>{stepContent}</aside>);
  const placed = commands.flatMap(command => {
    const slot = slots?.[command.id];
    return slot ? [{ command, slot }] : [];
  }).sort((a, b) => a.slot.row - b.slot.row || a.slot.column - b.slot.column);
  const recordCommand = field?.sceneCommands && !slots?.evidence ? commands.find(command => command.id === 'evidence') : undefined;
  const automatic = commands.filter(command => !slots?.[command.id] && command !== recordCommand);
  const defaultDock = actionsAbove ? 'above' : 'below';
  const firstTopColumn = placed.find(({ slot }) => slot.dock === 'above' && slot.row === 1)?.slot.column ?? 1;
  const guideAlongside = !field && device === 'desktop' && firstTopColumn >= 7;
  const guideNote = guide && <aside className="player-investigation-next" id={guide.descriptionId} aria-live="polite"
    style={guideAlongside ? { gridRow: 1, gridColumn: `1 / ${firstTopColumn}` } : undefined}>
    <strong>{guide.title}</strong><span>{guide.text}</span>
  </aside>;
  function matchesGuide(command: typeof commands[number]) {
    return !!guide && (command.index === guide.index ||
      (command.menu === 'investigate' ? location?.points.some(point => point.index === guide.index)
        : command.menu && menus?.[command.menu]?.indexes.includes(guide.index)));
  }
  const launcher = slots ? (
    placed.find(row => row.slot.dock === 'above' && !row.command.disabled)?.command ??
    (actionsAbove ? automatic.find(command => !command.disabled) : undefined) ??
    placed.find(row => row.slot.dock === 'below' && !row.command.disabled)?.command ??
    automatic.find(command => !command.disabled) ?? commands[0]
  ) : (pinned && automatic.find(command => !command.disabled && matchesGuide(command))) || commands[0];

  function commandButton(command: typeof commands[number], slot?: BranchInvestigationSlot) {
    const appearance = actionLooks?.[command.id];
    const guided = guide && matchesGuide(command);
    const destination = command.menu === "move" ? directMove : undefined;
    const label = destination !== undefined ? "去" + map.options[destination]!.label
      : primaryGuide && command.id==="inspect" && command.label==="调查" ? "自由调查" : command.label;
    return <button key={command.id} className="player-investigation-launch" type="button"
      data-direct-move={destination !== undefined || undefined}
      data-primary-step={command===guidedCommand || undefined}
      aria-haspopup={command.menu && destination === undefined ? "dialog" : undefined}
      ref={button => {
        if (command === launcher && !priority) investigationLauncher.current = button;
        if (command.id === 'inspect') inspectButton.current = button;
      }}
      data-investigation-command={command.id} data-investigation-command-appearance={appearance ? '' : undefined}
      data-case-location-menu={destination === undefined && (command.menu === 'move' || command.menu === 'talk') ? command.menu : undefined}
      style={{ ...(slot ? { gridRow: slot.row, gridColumn: `${slot.column} / span ${slot.columns}` } : {}),
        ...layoutComponentAppearance({ kind: 'button', ...(appearance ? { appearance } : {}) }) }}
      disabled={command.disabled} title={command.disabled ? command.reason : destination !== undefined ? label : undefined}
      data-investigation-next={!!guided && !priority || undefined} aria-describedby={guided ? guide.descriptionId : undefined}
      aria-description={command.disabled ? command.reason : undefined}
      onPointerDown={event => { touchInput.current = event.pointerType === 'touch'; }}
      onClick={event => {
        if (destination !== undefined) {
          if (!map.suspended && !open) map.onPick(destination,
            !event.detail ? 'keyboard' : touchInput.current ? 'touch' : 'pointer', event.currentTarget);
        } else if (command.menu) {
          show(command.menu, event.currentTarget);
          if (guide && command===guidedCommand) setLocateRequest({index:guide.index});
        }
        else if (command.index !== undefined) map.onPick(command.index,
          !event.detail ? 'keyboard' : touchInput.current ? 'touch' : 'pointer', event.currentTarget);
      }}>{inBand && !slot && command!==recordCommand && (!primaryGuide && destination === undefined || label.length < 4) && <FieldCommandIcon command={command.id}/>}<span>{label}</span>{command.disabled && command.reason &&
        <small className="player-investigation-disabled-reason" aria-hidden="true">{command.reason}</small>}</button>;
  }
  const entries = free?.layout.layers.flatMap<FieldEntry>(layer=>{
    if (layer.target.startsWith("point:")) {
      const row=location?.points.find(p=>p.option.optionId===layer.target.slice(6));
      if (!row) return [];
      const {index,option}=row;
      const review=revisiting?.has(option.optionId);
      const disabled=!!option.disabled && !review;
      return [{
        layer, label:layer.caption || option.label, disabled, reason:option.disabledReason, review,
        visible:visibleFieldLayer(layer,free.layout.mode,!disabled,free.matches),
        guided:index===guide?.index, activate:event=>{
          if (map.suspended || disabled) return;
          if (!open && previewable.has(index)) show("investigate",event.currentTarget);
          if (!open && !previewable.has(index)) origin.current=event.currentTarget;
          pickHotspot(index,event.detail ? "pointer" : "keyboard",event.currentTarget);
        },
      }];
    }
    const command=commands.find(c=>c.id===layer.target);
    if (!command) return [];
    const destination=command.menu==="move" ? directMove : undefined;
    const label=destination!==undefined ? "去"+map.options[destination]!.label :
      command.id==="inspect" && free.layout.mode==="scene" ? "调查清单" : command.label;
    return [{
      layer,label:layer.caption || label,disabled:command.disabled,reason:command.reason,
      visible:visibleFieldLayer(layer,free.layout.mode,!command.disabled,free.matches),
      guided:command.id!=="inspect" && !!matchesGuide(command),
      activate:event=>{
        if (map.suspended || command.disabled) return;
        const target=destination ?? command.index;
        if (target!==undefined) map.onPick(target,event.detail?"pointer":"keyboard",event.currentTarget);
        else if (command.menu) {
          show(command.menu,open && origin.current ? origin.current : event.currentTarget);
          if (guide && matchesGuide(command)) setLocateRequest({index:guide.index});
        }
      },
    }];
  });
  function renderDock(dock: BranchInvestigationDock) {
    const positioned = placed.filter(row => row.slot.dock === dock);
    return <>
      {positioned.length > 0 && <div className="player-location-actions player-location-actions--grid" data-location-dock={dock}
        role="group" aria-label={dock === 'above' ? '插画上方操作' : '插画下方操作'}>
        {guideAlongside && dock === 'above' && guideNote}
        {positioned.map(({ command, slot }) => commandButton(command, slot))}
      </div>}
      {defaultDock === dock && <div className="player-location-actions" data-location-dock={dock} role="group" aria-label="现场操作">
        {automatic.map(command => commandButton(command))}
        {controls?.inlineButtons}
        {book}
      </div>}
    </>;
  }
  return <div className={location ? 'player-investigation-panel' : 'player-location-actions-only'} data-field-ribbon={ribbon || undefined} data-pinned-step={pinned || undefined} data-actions-above={actionsAbove} ref={surface}>
    {field && <div className="player-field-location">
      <strong>{name}</strong>
      {showAction && !open && !previewFailed && !regions && location?.points.some(({index,option})=>
        previewable.has(index) && (!option.disabled || revisiting?.has(option.optionId))) &&
        <button type="button" className="player-investigation-launch" aria-pressed={objectNames}
          onClick={()=>setObjectNames(!objectNames)}>{objectNames ? "隐藏物件名" : "显示物件名"}</button>}
      <button type="button" className="player-investigation-launch" data-investigation-command="notes" aria-haspopup="dialog"
        onClick={event => show('notes', event.currentTarget)}>调查笔记{field.count && <span>{field.count}</span>}</button>
      {!free && recordCommand && commandButton(recordCommand)}
    </div>}
    {!free && ribbon && !inBand && guide && open !== 'notes' && !showStepInMenu && (pinned && !open ? stepLabel :
      <span className="player-field-guidance-text" id={guide.descriptionId}>{guide.text}</span>)}
    {!ribbon && !guideAlongside && guideNote}
    {!free && ribbon && field.objectShortcuts && location && (investigate || speakerPoint) && !previewFailed && !regions &&
      <div className="field-object-shortcuts" data-names={showAction && objectNames || undefined} data-show-action={showAction && (!beacon || objectNames) || undefined} data-beacon={beacon || undefined} role="group" aria-label="现场物件" hidden={!!open}>
        {!open && <SceneProps points={location.points} propsById={pointDetails} media={map.media}/>}
        {speakerPoint && conversation && <button type="button" data-field-object="" data-talk-shortcut=""
          aria-label={"与"+conversation.speaker+"交谈"} aria-haspopup="dialog"
          data-guided={!primaryGuide && markShortcut && guide && nativeTalk?.indexes.includes(guide.index) || undefined}
          style={{left:speakerPoint.x+"%",top:speakerPoint.y+"%",
            width:"max(44px, "+(speakerPoint.area?.width ?? 5)+"%)",height:"max(44px, "+(speakerPoint.area?.height ?? 8)+"%)"}}
          onClick={e=>{
            if(map.suspended || open)return;
            show("talk",e.currentTarget);
            if(guide && guidedCommand?.menu==="talk")setLocateRequest({index:guide.index});
          }}>
          <span aria-hidden="true" style={showAction ? {"--lead-x":speakerPoint.x+"cqw"} as CSSProperties : undefined}><i/>与{conversation.speaker}交谈</span>
        </button>}
        {/* Only objects with a preview can be opened here. Never invoke a bare branch action. */}
        {[...location.points].sort((a,b)=>coverage(b.point)-coverage(a.point)).map(({point,index,option})=>{
          if (!previewable.has(index) || (option.disabled && !revisiting?.has(option.optionId))) return null;
          const guided=markShortcut && guide?.index===index;
          return <button key={option.optionId} type="button" data-field-object={option.optionId}
            data-on-prop={!!pointDetails?.[option.optionId]?.prop || undefined}
            data-guided={guided || undefined} aria-label={"查看 · "+option.label} aria-haspopup="dialog"
            style={{left:point.x+"%",top:point.y+"%",width:"max(44px, "+(point.area?.width ?? 5)+"%)",
              height:"max(44px, "+(point.area?.height ?? 8)+"%)"}}
            onClick={event=>previewObject(index,event.currentTarget,event.detail)}>
            <span aria-hidden="true" data-below={point.y<25 || undefined}
              style={showAction ? {"--lead-x":point.x+"cqw"} as CSSProperties : undefined}>
              <i/>{revisiting?.has(option.optionId) && "✓ "}{guided && showAction && !primaryGuide ? "查看 · " : ""}{option.label}
            </span>
          </button>;
        })}
      </div>}
    {entries && location ? <>{picture}
      <FieldLayoutStage entries={entries} launcher={investigationLauncher} inspect={inspectButton} hidden={!!open}
        hint={guide?.pinned && <><strong>{name}　/　{guide.title}</strong>{guide.text}</>}>
        <SceneProps points={location.points} propsById={pointDetails} media={map.media}/>
      </FieldLayoutStage>
    </> : ribbon ? <>{picture}<div className="player-field-command-band" data-guide-band={inBand || undefined} data-primary-guide={inBand && primaryGuide || undefined} role="group" aria-label="现场操作" onKeyDown={event => {
      if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'));
      const index = buttons.indexOf(event.target as HTMLButtonElement);
      if (index < 0) return;
      event.preventDefault();
      event.stopPropagation();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (index + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next]?.focus({preventScroll:true});
    }}>{inBand && stepLabel}{automatic.map(command => commandButton(command))}{controls?.inlineButtons}{book}</div></> :
      <>{renderDock('above')}{picture}{renderDock('below')}</>}
    {pendingTopic && pendingIndex !== undefined && pendingCheck && <TalkConfirmation
      title={map.options[pendingIndex]!.label} prompt={pendingCheck.prompt} label={pendingCheck.label}
      suggested={pendingTopic.trigger.hasAttribute("data-guided-topic")}
      cancel={() => {
        setPendingTopic(undefined);
        requestAnimationFrame(() => {
          if (pendingTopic.trigger.isConnected && investigationDialog.current?.open)
            pendingTopic.trigger.focus({preventScroll:true});
        });
      }}
      accept={input => {
        setPendingTopic(undefined);
        pick(pendingIndex,input,pendingTopic.trigger);
      }}/>}
    {visiblePage && <dialog ref={investigationDialog} className="player-investigation-dialog"
      data-pinned-step={showStepInMenu || undefined} data-located-step={located && showStepInMenu || undefined}
      data-scene-command={sceneCommand ?? undefined} data-command-ribbon={field?.commandView === 'ribbon' || undefined}
      data-talk-layout={sceneCommand === 'talk' && conversation ? conversation.layout ?? 'center' : undefined}
      data-talk-skin={sceneCommand === 'talk' ? conversation?.skin : undefined}
      data-live-contact={sceneCommand === 'investigate' && field?.markerView === 'icons' && conversation?.point && field.liveBackground && !(detail && detail.reading?.portrait) || undefined}
      data-hotspot-details={!sceneCommand && open === 'investigate' && previewable.size > 0 || undefined}
      data-investigation-notes={open === 'notes' || undefined}
      data-location-destinations={!!menu || undefined} data-location-menu-layout={menu ? menu.appearance?.layout ?? 'list' : undefined}
      aria-labelledby={heading}
      onFocusCapture={event => {
        if (event.target instanceof HTMLButtonElement && event.target.dataset.fieldMenuOption) {
          menuFocus.current=event.target.dataset.fieldMenuOption;
        }
        if (event.target instanceof HTMLButtonElement && event.target.dataset.investigationOption) {
          returnObject.current = event.target.dataset.investigationOption;
        }
      }}
      onCancel={event => { event.preventDefault(); backFromDetail(); }} onClose={event => { if (event.currentTarget.isConnected && !event.currentTarget.open) close(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          backFromDetail();
        }
        if (sceneCommand && menu && ['ArrowUp','ArrowDown'].includes(event.key)) {
          const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.player-location-destinations button:enabled'));
          if (!buttons.length) return;
          event.preventDefault();
          const index = buttons.findIndex(button => button === document.activeElement);
          buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
        }
      }}>
      {!customInvestigation && <header>{title}{!sceneCommand && back}</header>}
      {showStepInMenu && (markOption ? <span id={guide.descriptionId} hidden>{guide.text}</span> : stepLabel)}
      {open === 'notes' && field && <div className="player-field-notes">
        {field.briefing}
        {ribbon && guideNote}
        {field.progress}
      </div>}
      {open === 'investigate' && location && <div className="player-investigation-workarea" inert={!!(detail && detail.reading)} onClick={event => {
        if (choosingAction && event.target instanceof Element && !event.target.closest('button,.player-object-commands')) backFromDetail();
      }}>
        {sceneCommand && field?.locationBadge && <div className="player-investigation-place-badge" data-corner={field.locationBadge} style={detail ? {display:'none'} : undefined}>
          <canvas ref={placeThumbnail} width={192} height={112} aria-hidden="true"/>
          <span>{name}</span>
        </div>}
        {entries ? <>
          <div className="fl-backdrop" aria-hidden="true">
            <NativeAtlasImage src={location.image.url} atlas={location.image.atlas} canvasSampling={location.image.canvasSampling}
              alt="" onError={fail} onResourceFailure={fail}/>
            <SceneProps points={location.points} propsById={pointDetails} media={map.media}/>
          </div>
          <FieldObjectList entries={entries} name={name} hidden={!!detail || choosingAction}/>
        </> : <CaseLocationMap location={location} propsById={pointDetails} stageOptions={stageOptions} scan={!sceneCommand && !labelPoints} labelPoints={!sceneCommand && !!labelPoints}
          {...(sceneCommand ? { sceneMarkers: namedPoints } : {})}
          markerActions={sceneCommand === 'investigate' && field?.markerView === 'icons' ? pointDetails : undefined}
          identify={field?.probeInput === 'identify' && sceneCommand === 'investigate' && field.commandView === 'ribbon' && field.markerView !== 'icons'}
          entryCursor={field?.entryCursor}
          contact={contact}
          onProbeTarget={placeProbe ? setProbeTarget : undefined}
          lens={sceneCommand === 'investigate' && field?.commandView === 'ribbon' && field.markerView !== 'icons'}
          {...(customInvestigation && regions ? { chrome: { regions, heading: title, back, window: windowLayout } } : {})} look={look}
          onImageError={fail} map={{ ...map, onPick: pickHotspot }} guide={guide} previewable={previewable} activePoint={activePoint} thumbnail={placeThumbnail} />}
        {objectActions && activeOption && <InvestigationObjectCommands key={activeOption.optionId} name={activeOption.label}
          compact={field?.objectCommands === 'compact'} anchor={detailOrigin.current} actions={objectActions} onChoose={(index,input,button) => {
            if (index === activePoint && activeSettings?.detail) setChoosingAction(false);
            else pick(index,input,button);
          }}/>}
        {!choosingAction && !(detail && detail.reading) && previewable.size > 0 && (!sceneCommand || detail) && <section className="player-investigation-detail" aria-labelledby={detailHeading}>
          <h3 id={detailHeading} ref={detailFocus} tabIndex={-1}>{activeLabel || '线索详情'}</h3>
          {detail && activeOption ? <>
            <p>{detail.text}</p>
            {activeOption.disabled && <p className="player-investigation-detail-status">{activeOption.disabledReason || '暂不可执行'}</p>}
            <button type="button" className="player-investigation-return player-investigation-confirm" disabled={activeOption.disabled}
              onPointerDown={event => { touchInput.current = event.pointerType === 'touch'; }}
              onClick={event => pick(activePoint, !event.detail ? 'keyboard' : touchInput.current ? 'touch' : 'pointer', event.currentTarget)}>
              {detail.actionLabel || '继续调查'}
            </button>
          </> : <p>选择场景中的调查点。</p>}
        </section>}
      </div>}
      {detail && detail.reading && activeOption && <InspectionDialogue key={activeOption.optionId} detail={detail} reading={detail.reading} disabled={activeOption.disabled} media={map.media} timing={inspectionTiming}
        backLabel={returnToActions ? '返回物件操作' : fromShortcut ? '返回现场' : free ? '返回清单' : '返回调查'} onBack={backFromDetail} onFinish={(button, input) => {
          if (activeOption.disabled || detail.reading?.finish === 'return') backFromDetail();
          else pick(activePoint, input, button);
        }}/>}
      {menu && <>
        {sceneCommand === 'talk' && conversation && <div className="player-conversation-prompt">
          <strong>{conversation.speaker}</strong><p>{(reply && conversation.replies?.[reply.option]) || conversation.prompt}</p>
        </div>}
        {open === 'move' && field?.commandView === 'ribbon' && <DestinationPhoto
          key={photograph?.url} picture={photograph?.url === failedPhoto ? undefined : photograph}
          label={place?.label || '目的地'} onFailure={setFailedPhoto}/>}
        {menu.appearance?.showLocation !== false && <p className="player-location-current">当前位置 · {name}</p>}
        <div className="player-location-destinations">
          {menu.indexes.map(index => {
            const option = map.options[index]!;
            const overview = option.optionId.endsWith('_menu_back');
            const confirmation = topicCheck(index);
            // Confirmed topics still require the player's explicit approval.
            const guidedTopic = primaryGuide && open==="talk" && guide.index===index && !option.disabled;
            const marked = markOption && guide.index===index && (!confirmation || guidedTopic);
            const item = menus?.itemLooks.get(index);
            const subtitle = option.disabled ? '' : item?.subtitle;
            const accent = option.disabled ? '' : item?.accent;
            const reason = option.disabled ? option.disabledReason || '尚未满足条件' : '';
            const status = reason ? '未解锁' : open === 'talk' && menus?.spoken.has(index) ? '已交谈' : '';
            const reasonId = reason ? heading + '-reason-' + index : undefined;
            const subtitleId = subtitle ? heading + '-subtitle-' + index : undefined;
            const statusId = status && !reason ? heading + '-status-' + index : undefined;
            return <button key={option.optionId} type="button" data-return-overview={overview || undefined}
              data-full-width={item?.fullWidth || undefined}
              data-field-menu-option={option.optionId}
              data-guided-topic={guidedTopic || undefined} data-topic-confirm={!!confirmation || undefined} aria-haspopup={confirmation ? 'dialog' : undefined}
              data-investigation-next={guide?.index === index || undefined} data-option-step={marked || undefined} data-topic-read={open === 'talk' && menus?.spoken.has(index) || undefined}
              data-topic-focus={replyFocus === index || undefined} aria-description={newTopics.includes(index) ? '新解锁的话题' : undefined}
              data-destination-selected={placeIndex === index || undefined}
              onFocus={open === 'move' ? () => setHighlightedPlace(index) : undefined}
              onPointerEnter={open === 'move' && !option.disabled ? () => setHighlightedPlace(index) : undefined}
              data-item-accent={!!accent || undefined}
              style={accent ? { '--location-item-accent': accent } as CSSProperties : undefined}
              disabled={option.disabled} aria-label={option.label}
              aria-describedby={[reasonId, subtitleId, statusId, guide?.index === index ? guide.descriptionId : undefined].filter(Boolean).join(' ') || undefined}
              onPointerDown={event => { touchInput.current = event.pointerType === 'touch'; }}
              onClick={event => {
                if (confirmation) setPendingTopic({id:option.optionId,trigger:event.currentTarget});
                else pick(index, !event.detail ? 'keyboard' : touchInput.current ? 'touch' : 'pointer', event.currentTarget);
              }}>
              <span>{option.label}{reason && <small id={reasonId}>{reason}</small>}
                {subtitle && <small id={subtitleId}>{subtitle}</small>}
              </span>
              {confirmation && !reason && !marked && <b aria-hidden="true">›</b>}
              {marked && <b className="field-option-step" aria-hidden="true">{guide.title}</b>}
              {status && <span id={statusId} className="player-location-locked" aria-hidden={reason ? true : undefined}>{status}</span>}
            </button>;
          })}
        </div>
      </>}
      {sceneCommand && !(detail && detail.reading) && <footer className="player-scene-command-bar">
        {back}
        {menu && field?.menuRecord && field.commandView==="ribbon" && evidenceIndex!==undefined &&
          <button type="button" className="player-investigation-return" data-field-record="" aria-haspopup="dialog"
            disabled={map.options[evidenceIndex]?.disabled} onClick={event=>{
              resumeOption.current=menuFocus.current;
              map.onPick(evidenceIndex, event.detail ? "pointer" : "keyboard",event.currentTarget);
            }}>{map.options[evidenceIndex]?.label}</button>}
        {!free && open === 'investigate' && !detail && !choosingAction && <>
          {placeProbe ? <button type="button" className="player-investigation-return" disabled={!probeTarget?.isConnected || probeTarget.disabled}
            onClick={() => { if (probeTarget?.isConnected) probeTarget.click(); }}>
            <kbd aria-hidden="true">Enter</kbd> 调查</button> : field?.probeInput !== 'identify' && <span>选择场景中的物件调查</span>}
          {evidenceIndex !== undefined && <button type="button" className="player-investigation-return" aria-haspopup="dialog"
            disabled={map.options[evidenceIndex]?.disabled} onClick={event => {
              map.onPick(evidenceIndex, event.detail ? 'pointer' : 'keyboard', event.currentTarget);
            }}>{map.options[evidenceIndex]?.label}</button>}
          <button type="button" className="player-investigation-return" aria-pressed={namedPoints}
            onClick={() => setNamedPoints(!namedPoints)}>{namedPoints ? '隐藏物件名称' : '显示物件名称'}</button>
        </>}
      </footer>}
    </dialog>}
  </div>;
}

export function CaseChoiceSurface({
  project,
  scene,
  choiceId,
  reservedOptions,
  itemActions,
  items,
  values,
  map,
  menus,
  roomBook,
  locationControls,
  talkSession,
  investigationProfiles,
  inspectionTiming,
  prompt,
  backgroundId,
  locale,
  children,
}: {
  project: CanonicalProject;
  scene: string | undefined;
  choiceId?: string | undefined;
  reservedOptions?: ReadonlyMap<string, unknown>;
  itemActions?: ReadonlyMap<string, ItemCommand>;
  items?: readonly SharedItem[];
  values: WebLayoutVariableValues;
  map: InvestigationMapProps | undefined;
  menus: ReturnType<typeof caseLocationMenus>;
  roomBook?: ReactNode;
  locationControls?: CaseLocationControls;
  talkSession?: { state:PlayerCoreState; departure:RefObject<TalkDeparture | null> };
  investigationProfiles?: GameplayProfiles | undefined;
  inspectionTiming?: InspectionTextTiming | undefined;
  prompt?: string;
  backgroundId?: string | undefined;
  locale?: string;
  children: (stageOptions: ReadonlySet<number>, bookInActions: boolean, investigation?: boolean, guidance?: ReactNode, guide?: ActiveInvestigationGuide) => ReactNode;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const [failedAuthoredImage, setFailedAuthoredImage] = useState<PlayerMediaAssetSourceV1>();
  const guideId = useId();
  const key = scene?.match(/^scene_play_([a-z0-9]+)_/)?.[1];
  const data = key
    ? object(project.chapters.find((c) => c.id === 'chapter_play_' + key)?.preservedFields?.interactiveCaseV1)
    : undefined;
  const authored = useMemo(() => {
    const source=scene && choiceId ? readBranchInvestigation(project,{sceneId:scene,choiceId}) : undefined;
    if (!source?.fieldLayout) return source;
    if (!Object.keys(source.points).length) {
      const {fieldLayout:_unused,...original}=source;
      return original as BranchInvestigation;
    }
    // Free placement replaces only the presentation. Preserve the underlying project settings.
    const {actionSlots:_slots, exploration:_explore, markerView:_marker, routePoints:_exits, ...rest}=source;
    const points={...source.points};
    for (const layer of source.fieldLayout.layers) {
      if (!layer.target.startsWith("point:")) continue;
      const id=layer.target.slice(6);
      if (Object.hasOwn(points,id)) points[id]={...points[id]!,x:layer.x,y:layer.y,area:{width:layer.width,height:layer.height}};
    }
    return {...rest,points,presentation:"field",commandView:"ribbon",inspectLabel:source.inspectLabel || "调查"} as BranchInvestigation;
  },[project,scene,choiceId]);
  const image = authored && map?.media.find(asset => asset.assetId === authored.image && asset.mimeType.startsWith('image/'));
  const progress = map ? authored?.progress : undefined;
  const tasks = progress?.items.flatMap(row => {
    const item = items?.find(item => item.id === row.itemId);
    return item ? [{ ...row, name: item.name, held: sharedItemHolding(item, values).quantity > 0 }] : [];
  }) ?? [];
  const guidance = progress && tasks.length > 0 ? <section className="player-investigation-progress" aria-label={progress.title}>
    <header><strong>{progress.title}</strong><span>{tasks.filter(task => task.held).length} / {tasks.length}</span></header>
    <ul>{tasks.map(task => <li key={task.itemId} data-collected={task.held}>
      <div>{task.name}{task.hint && <small>{task.hint}</small>}</div>
      <span>{task.held ? '✓ 已收集' : '待收集'}</span>
    </li>)}</ul>
  </section> : null;
  if (authored && map && image && image !== failedAuthoredImage) {
    const name = project.scenes.find(row => row.id === scene)?.title || '调查现场';
    const { title = '', steps = [] } = authored.guidance ?? {};
    function conditionMet(condition: InvestigationCondition) {
      if ("variableId" in condition) return values[condition.variableId] === true;
      const item = items?.find(row => row.id === condition.itemId);
      return !!item && sharedItemHolding(item, values).quantity > 0;
    }
    const completedSteps = new Set(steps.filter(step => step.until && conditionMet(step.until)).map(step => step.optionId));
    const displayedPoints = { ...authored.points };
    const revisiting = new Set<string>();
    for (const [id, point] of Object.entries(authored.points)) {
      if (!point.revisit || !conditionMet(point.revisit.when)) continue;
      const { detail, label } = point.revisit;
      revisiting.add(id);
      completedSteps.add(id);
      displayedPoints[id] = { ...point, detail, ...(point.actions && { actions: point.actions.map(action =>
        action.optionId === id ? { ...action, icon: 'inspect' as const, label: label || '复查' } : action) }) };
    }
    if (authored.presentation === 'field' && authored.commandView) {
      for (const [id, position] of Object.entries(authored.routePoints ?? {})) displayedPoints[id] = { ...position, markerIcon: 'move' };
    }
    const points = map.options.flatMap((option, index) => {
      const point = Object.hasOwn(displayedPoints, option.optionId) && displayedPoints[option.optionId];
      return point && !reservedOptions?.has(option.optionId)
        ? [{ point, viewId: '', index, option, completed: completedSteps.has(option.optionId) ? '已调查' : '' }] : [];
    });
    const stageOptions = new Set(points.map(({ index }) => index));
    const objectOptions = new Set(Object.values(authored.points).flatMap(point => point.actions?.map(action => action.optionId) ?? []));
    const destinations: number[] = [];
    const topics: number[] = [];
    const spoken = new Set<number>();
    let evidence: number | undefined;
    let presentation: number | undefined;
    for (const [index, option] of map.options.entries()) {
      const id = option.optionId;
      if (reservedOptions?.has(id)) continue;
      if (objectOptions.has(id)) stageOptions.add(index);
      if (authored.routes?.includes(id)) destinations.push(index);
      else if (authored.topics && Object.hasOwn(authored.topics, id)) {
        topics.push(index);
        const flag = authored.topics[id];
        if (flag && values[flag] === true) spoken.add(index);
      }
      else if (authored.evidenceOption === id && itemActions?.get(id)?.mode === 'browse') evidence = index;
      else if (authored.presentOption === id && itemActions?.get(id)?.mode === 'submit') presentation = index;
    }
    destinations.forEach(index => stageOptions.add(index));
    topics.forEach(index => stageOptions.add(index));
    if (evidence !== undefined) stageOptions.add(evidence);
    if (presentation !== undefined) stageOptions.add(presentation);
    const authoredMenus: ReturnType<typeof caseLocationMenus> = {
      move: destinations.length ? { label: authored.moveLabel || '移动', indexes: destinations,
        appearance: { layout: 'cards', title: '选择地点', closeLabel: '返回现场', showLocation: true } } : undefined,
      talk: topics.length ? { label: authored.talkLabel || '交谈', indexes: topics,
        appearance: { layout: 'list', title: '选择话题', closeLabel: '返回现场', showLocation: false } } : undefined,
      present: presentation, spoken, itemLooks: new Map(),
    };
    const hasContact = authored.presentation === 'field' && !!authored.commandView &&
      (authored.markerView === 'icons' || (authored.commandView === 'ribbon' && !!authored.objectShortcuts)) &&
      !!authored.conversation?.point && topics.length > 0;
    const usesMap = authored.presentation === 'field' && authored.commandView && (authored.exploration || authored.routePoints || hasContact);
    const inspectLabel = authored.inspectLabel || (usesMap || points.some(({ point }) => point.detail || point.actions?.length) ? '查看现场' : '');
    const inspect = !!inspectLabel && (points.length > 0 || hasContact || !!authored.fieldLayout);
    const field = authored.presentation === 'field' && (inspect || !!authored.commandView && !points.length);
    let guide: ActiveInvestigationGuide | undefined;
    for (const step of steps) {
      const index = map.options.findIndex(option => option.optionId === step.optionId && !option.disabled);
      if (index < 0 || reservedOptions?.has(step.optionId) || completedSteps.has(step.optionId)) continue;
      guide = { index, descriptionId: guideId, title, text: step.text, pinned: !!authored.guidance?.pinToScene, markOption:!!authored.guidance?.markOption, locate: !!authored.guidance?.locate };
      break;
    }
    const location = { name, image, views: [{ id: '', label: name, image, panorama: undefined }], points, button: inspectLabel };
    const fieldNotes = field ? {
      free:authored.fieldLayout ? {layout:authored.fieldLayout,matches:conditionMet} : undefined,
      sceneCommands: !!authored.commandView,
      menuRecord:authored.menuRecord,
      markerView: authored.markerView,
      entryCursor: authored.entryCursor,
      conversation: authored.conversation,
      probeInput: authored.probeInput,
      guideDock: authored.guideDock, directMove: authored.directMove,
      objectShortcuts: authored.objectShortcuts,
      objectCommands: authored.objectCommands,
      exploration: authored.exploration,
      locationBadge: authored.fieldLayout ? undefined : authored.locationBadge,
      commandView: authored.commandView,
      liveBackground: backgroundId === image.assetId,
      briefing: prompt && <p><CaseChoicePrompt text={prompt} locale={locale ?? 'zh-CN'} investigation /></p>,
      progress: guidance,
      ...(tasks.length ? { count: `${tasks.filter(task => task.held).length}/${tasks.length}` } : {}),
    } : undefined;
    const pending = talkSession?.state.runtimeState?.pendingChoice;
    const followReplies = field && !!authored.commandView && authored.conversation?.replies;
    const returning = followReplies && talkSession && topics.some(index => !map.options[index]!.disabled)
      ? returningTalk(talkSession.state, followReplies, talkSession.departure.current) : undefined;
    return <div className="player-choice-surface" data-authored-investigation={field ? 'field' : inspect ? authored.presentation ?? '' : ''}
      data-scene-commands={field && !!authored.commandView || undefined}>
      <CaseLocationActions key={`${scene}:${choiceId}:${image.assetId}:${returning && pending ? pending.requestId : ''}`} location={location} name={name} map={map} layout={inspect ? 'dialog' : undefined}
        returning={returning} rememberTopic={(option, fromContact, available, component) => {
          if (talkSession && pending) talkSession.departure.current = { scene:pending.sceneId, choice:pending.instructionId, request:pending.requestId,
            option, fromContact, available, ...(component ? { component } : {}) };
        }}
        pointDetails={displayedPoints} revisiting={revisiting} inspectionTiming={inspectionTiming}
        {...(fieldNotes ? { field: fieldNotes } : {})}
        menus={authoredMenus} book={null} evidenceIndex={evidence} labelPoints stageOptions={stageOptions} profiles={investigationProfiles} actionsAbove={authored.actionsAbove}
        actionSlots={authored.actionSlots} actionLooks={authored.actionLooks} guide={guide}
        destinationImage={id => {
          let assetId = authored.routeImages?.[id];
          if (!assetId && scene) {
            const source = project.scripts[scene]?.statements.find(step => step.id === choiceId);
            const target = rows(source?.options).find(option => option.id === id)?.targetSceneId;
            const destination = typeof target === 'string' ? project.scripts[target] : undefined;
            const settings = object(destination?.preservedFields?.branchInvestigations);
            const first = destination?.statements.find(step => step.kind === 'choice' && typeof step.id === 'string' && settings?.[step.id]);
            const inferred = typeof first?.id === 'string' ? object(settings?.[first.id])?.image : undefined;
            if (typeof inferred === 'string') assetId = inferred;
          }
          return map.media.find(asset=>asset.assetId === assetId);
        }}
        onImageError={() => setFailedAuthoredImage(image)} />
      {children(stageOptions, false, true, field ? undefined : guidance, guide)}
    </div>;
  }
  if (!data) return <div className="player-choice-surface">{children(noStageOptions, false, !!map && !!authored, guidance)}</div>;
  const look = object(data.look),
    prefix = 'var_play_' + key + '_',
    round = rows(data.rounds).find((r) => r.id === values[prefix + 'round']);
  const line = rows(round?.lines).find((l) => l.id === values[prefix + 'line']);
  const detail = !!scene && /_(book|detail_[a-z0-9]+|verified_[a-z0-9]+)$/.test(scene);
  const checking =
    line && detail
      ? String(values[prefix + 'pressed_' + line.id] === 1 && line.revised ? line.revised : line.text)
      : '';
  const investigating =
    !line && !!scene && /_(map|place_[a-z0-9]+|book|detail_[a-z0-9]+|verified_[a-z0-9]+)$/.test(scene);
  const custom = look?.custom === true;
  const layout = look?.investigationLayout;
  const place = key ? rows(data.places).find(row => scene === 'scene_play_' + key + '_place_' + row.id) : undefined;
  const location = map && place && key && layout !== 'list' ? caseLocation(data, place, key, values, map, layout === 'dialog') : undefined;
  const visibleLocation = location?.image.url === failedImage ? undefined : location;
  const scan = layout === 'scan';
  const stageOptions = new Set([...(menus?.move?.indexes ?? []), ...(menus?.talk?.indexes ?? [])]);
  if (menus?.present !== undefined) stageOptions.add(menus.present);
  if ((layout === 'stage' || layout === 'dialog' || scan) && visibleLocation)
    visibleLocation.points.forEach(({ index }) => stageOptions.add(index));
  const bookInActions = !!menus && !!roomBook;
  const clue = look?.evidenceCard === true && map && scene
    ? rows(data.clues).find(c => ['detail_', 'verified_'].some(action => scene === 'scene_play_' + key + '_' + action + c.id))
    : undefined;
  const artwork = clue && map?.media.find(asset => asset.assetId === clue.image);
  const style = custom
    ? ({
        '--case-panel': color(look?.panel),
        '--case-ink': color(look?.ink),
        '--case-accent': color(look?.accent),
      } as CSSProperties)
    : undefined;
  return (
    <div
      className="player-choice-surface"
      data-case-palette={custom || undefined}
      data-case-columns={look?.columns === true || undefined}
      style={style}
    >
      {look?.context === true && (
        <aside className="player-case-context" aria-label="当前玩法进度">
          <strong>{String(investigating ? data.title : (round?.name ?? data.title))}</strong>
          {!investigating && Number(data.chances) > 0 && (
            <span>剩余 {String(values[prefix + 'chances'] ?? data.chances)} 次</span>
          )}
          {checking && <small>正在核对 · {checking}</small>}
        </aside>
      )}
      {map && place && (menus || layout === 'dialog' && visibleLocation)
        ? <CaseLocationActions key={scene} name={String(place.name)} location={visibleLocation} layout={layout}
            map={map} stageOptions={stageOptions} menus={menus} book={bookInActions ? roomBook : null} controls={locationControls}
            profiles={investigationProfiles}
            onImageError={() => setFailedImage(visibleLocation?.image.url)} />
        : map && visibleLocation && <CaseLocationMap key={scene} location={visibleLocation} map={map} scan={scan} stageOptions={stageOptions}
            onImageError={() => setFailedImage(visibleLocation.image.url)} />}
      {artwork && clue && <figure className="player-evidence-plate">
        <NativeAtlasImage src={artwork.url} atlas={artwork.atlas} canvasSampling={artwork.canvasSampling} alt={String(clue.name)}/>
        <figcaption>{Number(values[prefix + 'owned_' + clue.id]) >= 2 ? '已核实' : '已取得'}</figcaption>
      </figure>}
      <ExhibitName.Provider value={artwork && clue ? String(clue.name) : undefined}>{children(stageOptions, bookInActions)}</ExhibitName.Provider>
    </div>
  );
}

function TalkConfirmation({title,prompt,label,cancel,accept,suggested}:{
  suggested:boolean;
  title:string; prompt:string; label:string; cancel:()=>void; accept:(input:'keyboard'|'touch'|'pointer')=>void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const description = useId();
  const touch = useRef(false);
  useLayoutEffect(() => {
    const node = ref.current!;
    if (node.showModal) node.showModal();
    else node.setAttribute('open','');
    node.querySelectorAll('button')[suggested ? 1 : 0]?.focus({preventScroll:true});
    return () => node.close?.();
  },[suggested]);
  return <dialog className="player-topic-confirm" ref={ref} aria-label={title} aria-describedby={description}
    onCancel={event => {event.preventDefault(); cancel();}}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === 'Escape') {event.preventDefault(); cancel();}
      if (event.repeat && ['Enter',' '].includes(event.key)) event.preventDefault();
      if (['ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault();
        ref.current?.querySelectorAll('button')[event.key === 'ArrowLeft' ? 0 : 1]?.focus();
      }
    }}>
    <h2>{title}</h2><p id={description}>{prompt}</p>
    <div><button type="button" onClick={cancel}>继续交谈</button>
      <button type="button" onPointerDown={event => {touch.current=event.pointerType==='touch';}}
        onClick={event=>accept(!event.detail ? 'keyboard' : touch.current ? 'touch' : 'pointer')}>{label}</button></div>
  </dialog>;
}
