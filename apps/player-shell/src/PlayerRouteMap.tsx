import { type CSSProperties, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PlayerCoreSnapshotV1, PlayerHistoryArchiveSnapshotV1, PlayerHistoryEntrySnapshotV1, PlayerHistoryVisibleEventV1 } from "@world-studio/player-core";
import type { CanonicalProject, WebRouteGuide, WebRouteMapSettings } from "@world-studio/project-domain";
import type { RuntimeHistorySessionV1 } from "@world-studio/runtime";
import { parsePlayerRichTextV1 } from "./player-typography";
import { makePlayerRouteBookmark, type PlayerRouteBookmark } from "./player-route-bookmarks";
import "./player-route-map.css";

type History = NonNullable<PlayerCoreSnapshotV1["history"]>;
type Scenes = CanonicalProject["scenes"];
interface RouteNode {
  entry: PlayerHistoryEntrySnapshotV1;
  title: string;
  archives: PlayerHistoryArchiveSnapshotV1[];
}

interface ChartStop {
  key: string;
  title: string;
  excerpt: string;
  current?: boolean | undefined;
  detached?: boolean;
  mark?: PlayerRouteBookmark | undefined;
  destination?: string | undefined;
  branches?: PlayerHistoryArchiveSnapshotV1[] | undefined;
}

function RouteChart({ stops, settings, canPlace, canRemove, onPlace, onRemove, onNavigate, guide, onResume, canBack }: {
  guide?: WebRouteGuide | undefined;
  onResume?: (() => void) | undefined;
  canBack: boolean;
  stops: ChartStop[]; settings: WebRouteMapSettings; canPlace: boolean; canRemove: boolean;
  onPlace: () => void; onRemove: (id:string) => void; onNavigate: (entry:string, mark?:string) => void;
}) {
  const [selection, setSelection] = useState<string>();
  const [branchId, setBranchId] = useState<string>();
  const map = useRef<HTMLDivElement>(null);
  const options = settings.bookmarks;
  const current = stops.find(stop => stop.current);
  // Route order, not the order in which marks were placed. Never offer a future or archived checkpoint.
  const recent = guide?.action === "return" ? stops.slice().reverse().find(stop => stop.mark && stop.destination) : undefined;
  const selected = stops.find(stop => stop.key === selection) ?? recent ?? current ?? stops[0];
  const actions = useRef<HTMLDivElement>(null);
  const focusAction = () => actions.current?.querySelector<HTMLButtonElement>("[data-route-primary]:enabled")?.focus({preventScroll:true});
  useLayoutEffect(() => { if (guide) focusAction(); }, [guide]);
  if (!selected) return <p>到达分岔后，这里会显示走过的路线。</p>;
  const pageSize = 3, index = stops.indexOf(selected), page = Math.floor(index / pageSize);
  const visible = stops.slice(page * pageSize, (page + 1) * pageSize);
  const marks = stops.filter(stop => stop.mark);
  // A scene can have several bookmarked lines. Number the stops in route order,
  // including other pages, without changing any stored bookmark identity.
  const counts = new Map<string, number>();
  for (const stop of stops) counts.set(stop.title, (counts.get(stop.title) ?? 0) + 1);
  const numbers = new Map<ChartStop, string>();
  stops.forEach((stop, i) => {
    if (counts.get(stop.title)! > 1) numbers.set(stop, String(i + 1).padStart(2, "0"));
  });
  const label = (stop: ChartStop) => numbers.has(stop) ? stop.title + " · " + numbers.get(stop) : stop.title;
  const branch = selected.branches?.find(row => row.archiveId === branchId);
  const branchEntry = branch?.entries.find(row => row.event.kind !== "wait");
  const placing = options && guide?.action === "place" && selected.current && !branch;
  const returning = options && guide?.action === "return" && !branch;
  const unavailable = returning && !recent && selected.current;
  const full = placing && !selected.mark && marks.length >= options.limit;
  const resume = onResume && ((placing && selected.mark) || unavailable);
  const instruction = placing
    ? selected.mark ? "已放置，返回故事后可以继续选择。" : full ? "标记已满。请先选中不再需要的标记并移除。"
      : !canPlace ? "当前进度暂时不能放置标记。" : guide.message || "先在这里留下标记，之后可以回到这个位置。"
    : unavailable ? (canBack ? "没有可返回的标记。回到故事，点「← 后退」回到分岔，再打开路线图放置标记。" : "没有可返回的标记。请继续故事或读取先前的存档。")
    : returning && selected === recent ? guide.message || "确认后会回到这里。"
    : undefined;
  function select(stop: ChartStop, focus = false) {
    setSelection(stop.key);
    setBranchId(undefined);
    if (focus) requestAnimationFrame(() => map.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus({preventScroll:true}));
  }
  return <div className="player-route-chart">
    {options && <div className="player-route-chart__slots" aria-label={options.name+"列表"}>
      <strong>{options.name} {marks.length} / {options.limit}</strong>
      {marks.map(stop => <button type="button" key={stop.key} aria-label={options.name+" · "+label(stop)}
        title={label(stop) + "　" + stop.excerpt} onClick={() => select(stop, true)}>◆{numbers.has(stop) && " " + numbers.get(stop)}</button>)}
      {Array.from({length:Math.max(0, options.limit-marks.length)}, (_, i) => <span key={i} aria-hidden="true">◇</span>)}
    </div>}
    <div className="player-route-chart__grid" ref={map} role="group" aria-label="已发现的路线">
      {stops.length > pageSize && <nav aria-label="路线图翻页"><button type="button" disabled={!page}
        onClick={() => select(stops[(page-1)*pageSize]!, true)}>‹ 上一段</button><span>{page+1} / {Math.ceil(stops.length/pageSize)}</span>
        <button type="button" disabled={(page+1)*pageSize >= stops.length} onClick={() => select(stops[(page+1)*pageSize]!, true)}>下一段 ›</button></nav>}
      <ol>{visible.map(stop => <li key={stop.key} data-detached={stop.detached || undefined}>
        <button type="button" aria-pressed={selected === stop} aria-current={stop.current ? "location" : undefined}
          onClick={() => select(stop)} onKeyDown={event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const next = stops[stops.indexOf(stop) + (event.key === 'ArrowLeft' ? -1 : 1)];
            if (next) select(next, true);
          }}>
          <i aria-hidden="true">{stop.mark ? "◆" : stop.current ? "◎" : "●"}</i><span>{label(stop)}</span>
          {stop.current && <small>当前位置</small>}
          {stop === recent && <small>可返回</small>}
          {stop.detached && <small>其他路线</small>}
        </button>
        {!!stop.branches?.length && <button type="button" className="player-route-chart__fork"
          onClick={() => {select(stop);setBranchId(stop.branches![0]!.archiveId);}}>分支 · {stop.branches.length}</button>}
      </li>)}</ol>
    </div>
    <div className="player-route-chart__detail">
      <div aria-live="polite"><strong>{returning && selected.destination && selected.mark ? "返回" + label(selected)
        : label(selected) + (selected.mark && options ? " · 已放置" + options.name : "")}</strong>
        {branch && <select aria-label="已走过的分支" value={branch.archiveId} onChange={event=>setBranchId(event.target.value)}>
          {selected.branches?.map((row, i) => <option key={row.archiveId} value={row.archiveId}>分支 {i+1}</option>)}</select>}
        <p>{branchEntry ? eventExcerpt(branchEntry.event) : instruction ?? selected.excerpt}</p></div>
      <div className="player-route-chart__actions" ref={actions} onKeyDown={event => {
        if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
      }}>
        {branch ? <button type="button" onClick={()=>setBranchId(undefined)}>回到节点</button> : <>
          {resume && <button type="button" data-route-primary="" onClick={onResume}>返回故事</button>}
          {options && selected.current && !selected.mark && <button type="button" data-route-primary={placing || undefined} disabled={!canPlace || marks.length>=options.limit}
            onClick={() => {
              onPlace();
              select(selected, !placing);
              if (placing) requestAnimationFrame(focusAction);
            }}>在此放置{options.name}</button>}
          {selected.destination && <button type="button" data-route-primary={returning && selected === recent || undefined} onClick={()=>onNavigate(selected.destination!, selected.mark?.fingerprint)}>
            {options && selected.mark ? "使用"+options.name+"返回" : "回到"+selected.title}</button>}
          {options && selected.mark && <button type="button" disabled={!canRemove}
            onClick={() => {onRemove(selected.mark!.fingerprint); select(selected, true);}}>移除{options.name}</button>}
        </>}
      </div>
    </div>
  </div>;
}

function eventExcerpt(event: PlayerHistoryVisibleEventV1): string {
  const text = event.kind === "choice" ? event.prompt
    : event.kind === "dialogue" || event.kind === "narration" ? event.text
    : event.kind === "ending" ? event.name : "";
  return parsePlayerRichTextV1(text).map(part => part.kind === "ruby" ? part.base : part.text).join("").trim();
}

function routeNodes(settings: WebRouteMapSettings, scenes: Scenes, history: History, session: RuntimeHistorySessionV1) {
  const names = new Map(scenes.map(scene => [scene.id, scene.title]));
  const markers = new Map(settings.markers.map(marker => [marker.sceneId, marker.title?.trim() || names.get(marker.sceneId)]));
  const currentScene = session.checkpoints[history.cursor]?.state.cursor.sceneId;
  let previousScene: string | undefined;
  let current: RouteNode | undefined;
  let currentVisibleId: string | undefined;
  const nodes: RouteNode[] = [];
  for (const entry of history.activeEntries) {
    if (entry.position !== "future") currentVisibleId = entry.entryId;
    if (entry.event.kind === "wait") continue;
    const sceneId = session.checkpoints[entry.historyIndex + 1]?.state.cursor.sceneId;
    if (!sceneId) continue;
    const isNode = markers.size ? sceneId !== previousScene && markers.has(sceneId) : entry.event.kind === "choice";
    if (isNode) {
      const node: RouteNode = { entry, title: markers.get(sceneId) ?? names.get(sceneId) ?? "分支节点", archives: [] };
      nodes.push(node);
      if (sceneId === currentScene && entry.position !== "future") current = node;
    }
    previousScene = sceneId;
  }
  const originalForks = new Map(session.archives.map(archive => [archive.archiveId, archive.branchPointCheckpointId]));
  const detached: PlayerHistoryArchiveSnapshotV1[] = [];
  let index = 0;
  for (const archive of [...history.archives].sort((a, b) => a.branchPointHistoryIndex - b.branchPointHistoryIndex)) {
    if (!archive.entries.some(({ event }) => event.kind !== "wait")) continue;
    if (session.checkpoints[archive.branchPointHistoryIndex]?.checkpointId !== originalForks.get(archive.archiveId)) {
      detached.push(archive);
      continue;
    }
    while (index < nodes.length && nodes[index]!.entry.historyIndex < archive.branchPointHistoryIndex) index++;
    const parent = nodes[index - 1];
    (parent?.archives ?? detached).push(archive);
  }
  return { nodes, current, currentVisibleId, detached, location: currentScene ? names.get(currentScene) : undefined };
}

function RouteArchives({ archives }: { archives: readonly PlayerHistoryArchiveSnapshotV1[] }) {
  if (archives.length === 0) return null;
  return <ul className="player-route-map__branches" aria-label="曾走过的分支">
    {archives.map(archive => {
      const first = archive.entries.find(({ event }) => event.kind !== "wait");
      return <li key={archive.archiveId}><strong>曾走过的分支</strong>
        {first && <p>{eventExcerpt(first.event)}</p>}</li>;
    })}
  </ul>;
}

function markedRouteEntries(history: History, session: RuntimeHistorySessionV1, records?: readonly PlayerRouteBookmark[]) {
  const targets = new Map<string, PlayerHistoryEntrySnapshotV1>();
  if (!records?.length) return targets;
  const revisions = new Set(records.map(mark => mark.revision));
  for (const entry of history.activeEntries) {
    const candidate = session.checkpoints[entry.historyIndex + 1]?.state;
    if (candidate && revisions.has(candidate.stateRevision)) targets.set(makePlayerRouteBookmark(candidate).fingerprint, entry);
  }
  return targets;
}

function isReturnTarget(entry: PlayerHistoryEntrySnapshotV1, currentVisibleId: string | undefined) {
  return entry.canNavigateBack && entry.position === "past" && entry.entryId !== currentVisibleId;
}

// A saved mark can outlive its branch. Check the same destinations as the chart before promising a return.
export function hasRouteReturn(history: History, session: RuntimeHistorySessionV1, records: readonly PlayerRouteBookmark[]) {
  if (!history.canBack || !records.length) return false;
  const marked = markedRouteEntries(history, session, records);
  const current = history.activeEntries.filter(entry => entry.position !== "future").at(-1);
  return records.some(mark => {
    const entry = marked.get(mark.fingerprint);
    return !!entry && isReturnTarget(entry, current?.entryId);
  });
}

export function PlayerRouteMap({ settings, scenes, history, session, canNavigate, carriesItems = false, bookmarks, onNavigate, guide, onResume }: {
  guide?: WebRouteGuide | undefined;
  onResume?: (() => void) | undefined;
  settings: WebRouteMapSettings;
  scenes: Scenes;
  history: History;
  session: RuntimeHistorySessionV1;
  canNavigate: boolean;
  carriesItems?: boolean;
  bookmarks?: {
    readonly records: readonly PlayerRouteBookmark[];
    readonly canPlace: boolean;
    readonly onPlace: (mark: PlayerRouteBookmark) => void;
    readonly onRemove: (fingerprint: string) => void;
  };
  onNavigate: (entryId: string, bookmark?: string) => void;
}) {
  const { nodes, current, currentVisibleId, detached, location } = useMemo(() => routeNodes(settings, scenes, history, session), [settings, scenes, history, session]);
  const bookmarkHeading = useRef<HTMLHeadingElement>(null);
  const options = settings.bookmarks;
  const currentEntry = options ? history.activeEntries.find(entry => entry.entryId === currentVisibleId) : undefined;
  const placeState = currentEntry ? session.checkpoints[currentEntry.historyIndex + 1]?.state : undefined;
  const currentMark = useMemo(() => placeState ? makePlayerRouteBookmark(placeState) : undefined, [placeState]);
  const records = bookmarks?.records;
  const markedEntries = useMemo(() => markedRouteEntries(history, session, records), [history, records, session]);
  const canReturn = (entry: PlayerHistoryEntrySnapshotV1) => canNavigate && history.canBack && isReturnTarget(entry, currentVisibleId);
  if (settings.presentation === "chart") {
    const sceneNames = new Map(scenes.map(scene => [scene.id,scene.title]));
    for (const marker of settings.markers) if (marker.title) sceneNames.set(marker.sceneId, marker.title);
    const byEntry = new Map(nodes.map(node => [node.entry.entryId,node]));
    const markByEntry = new Map(records?.map(mark=>[markedEntries.get(mark.fingerprint)?.entryId,mark]));
    const stops: ChartStop[] = [];
    for (const entry of history.activeEntries) {
      const node = byEntry.get(entry.entryId), mark = markByEntry.get(entry.entryId), here = entry.entryId === currentVisibleId;
      if (!node && !mark && !here) continue;
      const sceneId = session.checkpoints[entry.historyIndex+1]?.state.cursor.sceneId;
      stops.push({key:entry.entryId,title:node?.title ?? (sceneId && sceneNames.get(sceneId)) ?? "剧情位置",excerpt:eventExcerpt(entry.event),
        mark,current:here,branches:node?.archives,destination:canReturn(entry) && (mark || !options?.onlyBookmarks) ? entry.entryId : undefined});
    }
    for (const mark of records ?? []) if (!markedEntries.has(mark.fingerprint)) {
      stops.push({key:mark.fingerprint, title:sceneNames.get(mark.sceneId) ?? "剧情位置", mark, detached:true, excerpt:"已离开可返回的路线，可移除此标记。"});
    }
    return <section className="player-route-map" aria-label={settings.title} style={{"--route-map-accent":settings.accent} as CSSProperties}>
      <RouteChart stops={stops} settings={settings} guide={guide} onResume={onResume} canBack={history.canBack} canPlace={!!bookmarks?.canPlace && !!currentMark} canRemove={canNavigate}
        onPlace={()=>{if(currentMark) bookmarks?.onPlace(currentMark);}} onRemove={id=>bookmarks?.onRemove(id)} onNavigate={onNavigate}/>
      <RouteArchives archives={detached}/>
    </section>;
  }
  return <section className="player-route-map" aria-label={settings.title} data-branches={settings.branches}
    style={{ "--route-map-accent": settings.accent } as CSSProperties}>
    {location && <p className="player-route-map__location">当前位置 <strong>{current?.title ?? location}</strong></p>}
    {carriesItems && <p className="player-route-map__carry">指定道具会随你回到过去。</p>}
    {options && bookmarks && records && <section className="player-route-map__bookmarks" aria-label={`${options.name}列表`}>
      <div className="player-route-map__bookmark-bar">
        <h3 ref={bookmarkHeading} tabIndex={-1} aria-live="polite">{options.name} {records.length} / {options.limit}</h3>
        <button type="button" disabled={!bookmarks.canPlace || !currentMark || records.length >= options.limit ||
          records.some(mark => mark.fingerprint === currentMark.fingerprint)} onClick={() => {
          if (!currentMark) return;
          bookmarks.onPlace(currentMark);
          bookmarkHeading.current?.focus({ preventScroll: true });
        }}>
          在此放置{options.name}
        </button>
      </div>
      <p>{options.afterReturn === "release" ? `返回后释放${options.name}，腾出一个名额。` : `返回后保留${options.name}，可再次使用。`}</p>
      {records.length === 0 ? <p>在当前剧情位置放置后，可从这里返回。</p> : <ul>
        {records.map(mark => {
          const entry = markedEntries.get(mark.fingerprint);
          const title = settings.markers.find(marker => marker.sceneId === mark.sceneId)?.title ??
            scenes.find(scene => scene.id === mark.sceneId)?.title ?? "剧情位置";
          const available = entry && canReturn(entry);
          const here = mark.fingerprint === currentMark?.fingerprint;
          return <li key={mark.fingerprint}>
            <strong>{title}{here ? " · 当前位置" : ""}</strong>
            {entry && <p>{eventExcerpt(entry.event)}</p>}
            {!entry && <p>该标记已离开当前路线的可回退范围。</p>}
            {entry && !here && !available && <p>暂时无法回到该位置。</p>}
            <div className="player-route-map__bookmark-actions">
              <button type="button" disabled={!available} aria-label={`使用${options.name}返回${title}`}
                onClick={() => entry && onNavigate(entry.entryId, mark.fingerprint)}>使用{options.name}返回</button>
              <button type="button" disabled={!canNavigate} aria-label={`移除${title}的${options.name}`}
                onClick={() => { bookmarks.onRemove(mark.fingerprint); bookmarkHeading.current?.focus({ preventScroll: true }); }}>移除{options.name}</button>
            </div>
          </li>;
        })}
      </ul>}
    </section>}
    {nodes.length === 0 && !detached.length && <p className="player-route-map__empty">到达回跳节点后，这里会显示已走过的路线。</p>}
    {nodes.length > 0 && <ol className="player-route-map__nodes">
      {nodes.map(node => {
        const { entry, title, archives } = node;
        const isCurrent = node === current;
        const position = entry.position === "future" ? "曾读至此" : isCurrent ? "当前位置" : "已到达";
        return <li key={entry.entryId}>
          <article className="player-route-map__node" aria-current={isCurrent ? "location" : undefined}>
            <span>{position}</span><h3>{title}</h3><p>{eventExcerpt(entry.event)}</p>
            {!options?.onlyBookmarks && canReturn(entry) && <button type="button" onClick={() => onNavigate(entry.entryId)}>回到{title}</button>}
          </article>
          <RouteArchives archives={archives}/>
        </li>;
      })}
    </ol>}
    <RouteArchives archives={detached}/>
  </section>;
}
