import {NativeContent} from './NativeObjectStructure';
import {nativeObject} from './native-object';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import type { PlayerCoreSnapshotV1, PlayerHistoryVisibleEventV1 } from '@world-studio/player-core';
import { defaultWebReadingLog, type WebReadingLogSettings } from '@world-studio/project-domain';
import { createHistoryLogView, useHistoryViewport, type HistoryLogView } from './history-log-view';
import { HistoryReturnDialog, type HistoryReturnPreview } from './HistoryReturnDialog';
import { PlayerHistoryPage } from './PlayerHistoryPage';
import { parsePlayerRichTextV1 } from './player-typography';
import type { HistoryChoiceSelections } from './history-reading-context';
import { useHistoryVoice, type HistoryVoiceClip, type HistoryVoicePlaybackProps } from './use-history-voice';

const noNames: Readonly<Record<string, string>> = {};

function eventLabel(event: PlayerHistoryVisibleEventV1): string {
  switch (event.kind) {
    case 'dialogue': case 'narration': return event.text;
    case 'choice': return event.prompt;
    case 'wait': return `等待 ${event.durationMilliseconds} 毫秒`;
    case 'ending': return event.name;
  }
}
function eventKind(event: PlayerHistoryVisibleEventV1): string {
  return { dialogue: '对白', narration: '旁白', choice: '选择', wait: '等待', ending: '结局' }[event.kind];
}
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();
function selectedLabel(event: PlayerHistoryVisibleEventV1, selectedOptionId?: string) {
  return event.kind === 'choice' ? event.options.find(option => option.optionId === selectedOptionId)?.label : undefined;
}
function speaker(event: PlayerHistoryVisibleEventV1, names: Readonly<Record<string, string>>) {
  if (event.kind !== 'dialogue' || !Object.hasOwn(names, event.speakerId)) return undefined;
  const name = names[event.speakerId]; return typeof name === 'string' ? name.trim() || undefined : undefined;
}
function searchText(event: PlayerHistoryVisibleEventV1, names: Readonly<Record<string, string>>, selectedOptionId?: string): string {
  const parts = parsePlayerRichTextV1([speaker(event, names), eventLabel(event), selectedLabel(event, selectedOptionId)].filter(Boolean).join('\n'));
  return normalize(parts.map(part => part.kind === 'text' ? part.text : part.base).join('') + '\n' +
    parts.flatMap(part => part.kind === 'ruby' ? [part.annotation] : []).join(' '));
}

/** Search visible snapshot text and recorded display context, not unchosen
 * options or a story catalog. Core remains the navigation authority;
 * archived and future rows never gain a rollback action through filtering.
 */
export function PlayerHistoryContent({ history, locale, canNavigate, onNavigate, previewReturn, accent, renderText, speakerNames = noNames, selections, voiceFor, voicePlayback, settings = defaultWebReadingLog, view: sharedView }: {
  readonly settings?: WebReadingLogSettings | undefined;
  readonly view?: HistoryLogView;
  readonly history: NonNullable<PlayerCoreSnapshotV1['history']>;
  readonly locale: string;
  readonly canNavigate: boolean;
  readonly onNavigate: (entryId: string, preview?: HistoryReturnPreview) => void | boolean;
  readonly previewReturn?: (entryId: string) => HistoryReturnPreview | null;
  readonly accent?: string | undefined;
  readonly renderText: (text: string) => ReactNode;
  readonly speakerNames?: Readonly<Record<string, string>>;
  readonly selections?: HistoryChoiceSelections | undefined;
  readonly voiceFor?: ((entryId: string, event: PlayerHistoryVisibleEventV1) => HistoryVoiceClip | null | undefined) | undefined;
  readonly voicePlayback?: HistoryVoicePlaybackProps | undefined;
}) {
  const audition = useHistoryVoice(voicePlayback ?? { active: canNavigate, muted: false, volume: 1 });
  const [localView] = useState(createHistoryLogView);
  const view = sharedView ?? localView;
  const [query, updateQuery] = useState(view.query), search = normalize(query.trim());
  const input = useRef<HTMLInputElement | null>(null);
  const [showWaits, updateWaits] = useState(view.showWaits ?? settings.showWaits);
  const body = useHistoryViewport(view, `${showWaits}:${search}`);
  function resetPosition() {
    view.pages.clear();
    delete view.anchor;
  }
  function setQuery(value: string) {
    if (normalize(value.trim()) !== search) resetPosition();
    view.query = value;
    updateQuery(value);
  }
  function setShowWaits(value: boolean) {
    resetPosition();
    view.showWaits = value;
    updateWaits(value);
  }
  const indexed = useMemo(() => ({ active: history.activeEntries.map(entry => ({ entry, text: searchText(entry.event, speakerNames, selections?.active.get(entry.entryId)) })),
    archives: history.archives.map((archive, index) => ({ archive, index, rows: archive.entries.map(entry => ({ entry, text: searchText(entry.event, speakerNames, selections?.archives.get(archive.archiveId)?.get(entry.entryId)) })) })) }), [history, speakerNames, selections]);
  // Keep the cursor and all navigation distances in the original history.
  const waits = indexed.active.filter(({entry}) => entry.event.kind === 'wait' && entry.position !== 'current').length
    + indexed.archives.reduce((n, {rows}) => n + rows.filter(({entry}) => entry.event.kind === 'wait').length, 0);
  const matchesQuery = (row: {entry: {event: PlayerHistoryVisibleEventV1}; text: string}, current = false) =>
    (showWaits || current || row.entry.event.kind !== 'wait') && (!search || row.text.includes(search));
  const active = indexed.active.filter(row => matchesQuery(row, row.entry.position === 'current')).map(row => row.entry);
  const archives = indexed.archives.map(item => ({ ...item, entries: item.rows.filter(row => matchesQuery(row)).map(row => row.entry) }));
  const matches = active.length + archives.reduce((count, archive) => count + archive.entries.length, 0);
  const [pending, setPending] = useState<{ id: string; event: PlayerHistoryVisibleEventV1; preview: HistoryReturnPreview }>();
  const [unavailable, setUnavailable] = useState(false);
  function requestReturn(id: string, event: PlayerHistoryVisibleEventV1) {
    if (pending || settings.readOnly || !canNavigate) return;
    setUnavailable(false);
    if (!settings.confirmation) {
      setUnavailable(onNavigate(id) === false);
      return;
    }
    const preview = previewReturn?.(id);
    if (!preview) { setUnavailable(true); return; }
    if (settings.confirmation === 'always' || preview.changes.length) setPending({ id, event, preview });
    else setUnavailable(onNavigate(id, preview) === false);
  }
  const record = (event: PlayerHistoryVisibleEventV1, position: string, optionId: string | undefined, navigate?: () => void, voice?: HistoryVoiceClip | null) => {
    const choice = selectedLabel(event, optionId), label = eventLabel(event);
    return <div className="player-history-record">
      <span className="player-history-record__identity">{speaker(event, speakerNames) ?? eventKind(event)} · {position}</span>
      <strong className="player-typography-text" lang={locale}>{renderText(label)}</strong>
      {choice !== undefined && <p className="player-history-choice">已选择：{renderText(choice)}</p>}
      {event.kind === 'choice' && position === '当前' && <p className="player-history-choice-pending">等待选择</p>}
      {voice !== undefined && <button type="button" aria-label={`重听语音：${label}`} disabled={!canNavigate || voice === null} onClick={event => { if (voice) audition.play(voice, label, event.currentTarget); }}>重听语音{voice === null ? ' · 资源不可用' : ''}</button>}
      {navigate && <button type="button" data-history-return="" aria-label={`回退到：${label}`} disabled={!canNavigate} onClick={navigate}>回到这一句</button>}
    </div>;
  };
  return <><NativeContent surface='history'><>
    <div className="player-history-search">
      {unavailable && <p role="alert">暂时无法回退，进度未变。请重新选择已读的句子。</p>}
      <label htmlFor="player-history-query">查找已记录的剧情</label>
      <div><input {...nativeObject('search','input','查找已记录的剧情')} ref={input} id="player-history-query" type="search" value={query} placeholder="人物、正文、已选选项或结局" maxLength={256} onChange={event => setQuery(event.target.value)} onKeyDown={event => {
        if (event.key === 'Escape' && query && !event.nativeEvent.isComposing) { event.preventDefault(); event.stopPropagation(); setQuery(''); }
      }} />
        {search && <span className="player-history-count" aria-hidden="true">{matches} 条</span>}
        {query && <button type="button" onClick={() => { setQuery(''); input.current?.focus(); }}>清除查找</button>}</div>
      <p role="status" className={search ? 'player-history-count-full' : undefined}>{search ? `找到 ${matches} 条记录` : settings.readOnly ? '阅读记录只供查找和回看，关闭后回到原句。' : settings.confirmation === 'always' ? '关闭回到原句。选择已读的句子，确认后回退。' : settings.confirmation === 'items' ? '关闭回到原句。回退会还原进度，道具数量变化时需确认。' : '查找当前主线与只读归档。关闭回到原句，点“回到这一句”才回退。'}</p>
      {voiceFor && !search && <p>重听只播放声音，不回退剧情。</p>}
      {waits > 0 && <div className="player-history-options"><label>
        <input type="checkbox" checked={showWaits} onChange={event => setShowWaits(event.target.checked)} />
        显示演出等待（{waits}）
      </label></div>}
    </div>
    <div className="player-history-panel-body" ref={body} tabIndex={0} role="region" aria-label="阅读记录列表">
      {audition.player}
      {history.forwardPolicy.blocked && <p className="player-history-panel__notice" role="status">项目设置禁止在回退后沿原分支前进。</p>}
      {history.backwardBarrier !== null && <p className="player-history-panel__barrier" role="status"><strong>不可逆边界</strong><span>{history.backwardBarrier.reason}</span><small>距离当前位置 {history.backwardBarrier.distance} 步 · {history.backwardBarrier.descriptorId}</small></p>}
      {search && matches === 0 && <p className="player-history-panel__empty">没有找到匹配记录，试试更短的词句，或清除查找回到当前句。</p>}
      {(!search || active.length > 0) && <section className="player-history-panel__section">
        <h3>当前主线{search ? ` · ${active.length} 条` : ''}</h3>
        {active.length === 0 ? <p className="player-history-panel__empty">尚无可显示条目。</p> : <PlayerHistoryPage view={view} pageSize={settings.pageSize} key={`active:${showWaits}:${search}`} entries={active} currentEntryId={active.find(entry => entry.position === 'current')?.entryId} label="当前主线">{visible => <ol className="player-history-list">{visible.map(entry => {
          const position = entry.position === 'current' ? '当前' : entry.position === 'future' ? '前方 · 不可回退' : settings.readOnly || entry.canNavigateBack ? '已读' : '已读 · 不可回退';
          return <li {...nativeObject('entry_'+entry.entryId,'card','历史条目')} key={entry.entryId} data-history-entry={entry.entryId} data-history-position={entry.position} aria-current={entry.position === 'current' ? 'location' : undefined}>{record(entry.event, position, selections?.active.get(entry.entryId), !settings.readOnly && entry.canNavigateBack && entry.position === 'past' ? () => requestReturn(entry.entryId, entry.event) : undefined, entry.position !== 'future' ? voiceFor?.(entry.entryId, entry.event) : undefined)}</li>;
        })}</ol>}</PlayerHistoryPage>}
      </section>}
      {archives.filter(item => item.entries.length > 0 || (!search && item.rows.length === 0)).map(({ archive, index, entries }) => <section className="player-history-panel__section player-history-panel__archive" key={archive.archiveId} data-archive-id={archive.archiveId}>
        <h3>归档记录 {index + 1}{search ? ` · ${entries.length} 条` : ''}</h3><p>旧分支或内存保护归档 · 只读，不支持回滚</p>
        <PlayerHistoryPage view={view} pageSize={settings.pageSize} key={`${archive.archiveId}:${showWaits}:${search}`} entries={entries} label={`归档记录 ${index + 1}`}>{visible => <ol className="player-history-list">{visible.map(entry => <li {...nativeObject('entry_'+entry.entryId,'card','历史条目')} key={entry.entryId} data-history-entry={entry.entryId}>{record(entry.event, '归档', selections?.archives.get(archive.archiveId)?.get(entry.entryId))}</li>)}</ol>}</PlayerHistoryPage>
      </section>)}
    </div>
  </></NativeContent>
    {pending && <HistoryReturnDialog label={speaker(pending.event, speakerNames) ?? eventKind(pending.event)}
      text={renderText(eventLabel(pending.event))} preview={pending.preview} prompt={settings.returnPrompt} accent={accent}
      onResolve={action => {
        setPending(undefined);
        if (action === 'confirm') {
          const valid = canNavigate && !settings.readOnly && active.some(entry =>
            entry.entryId === pending.id && entry.position === 'past' && entry.canNavigateBack);
          setUnavailable(!valid || onNavigate(pending.id, pending.preview) === false);
        }
      }}/>}
  </>;
}
