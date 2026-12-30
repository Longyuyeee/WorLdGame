import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { inspectDirectiveArguments } from '@world-studio/story-language';
import type { AssetLibraryReader } from './asset-library-card';
import { PlayerSkinPreview } from './player-skin-preview';
import { buildSceneRangePreview } from './scene-preview-range';
import { useSceneTimelinePlayback } from './scene-timeline-playback';
import { WorkspaceDialog } from './WorkspaceDialog';
import { resolvePreviewCharacterGeometry } from './preview-media-runtime';
import { dialogueCast, directActor, type CastEdit, type dialoguePortraits } from './scene-dialogue-cast';
import { sceneTimelineTiming, type SceneTimelineBlock, type SceneTimelineDraft } from './scene-timeline-arrangement';
import './styles/dialogue-director.css';

const motions = new Map([['none', '无动作'], ['nod', '点头'], ['shake', '摇动'], ['pulse', '轻弹'], ['fade-in', '淡入'], ['rise-in', '升起入场']]);

export function DialogueDirectorDialog({ title, blocks, initial, catalog, draft, reader, previewProject, allocate, onCancel, onTake }: {
  title: string;
  reader: AssetLibraryReader | null;
  previewProject: (timing: SceneTimelineDraft) => CanonicalProject;
  blocks: readonly SceneTimelineBlock[];
  initial: string;
  catalog: ReturnType<typeof dialoguePortraits>;
  draft: SceneTimelineDraft;
  allocate: () => string;
  onCancel: () => void;
  onTake: (timing: SceneTimelineDraft, block: SceneTimelineBlock, slot: string) => void;
}) {
  const [timing, setTiming] = useState(draft);
  const [selected, setSelected] = useState(initial);
  const [override, setOverride] = useState<string>();
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ project: CanonicalProject; range: ReturnType<typeof buildSceneRangePreview>; key: number }>();
  const [document, setDocument] = useState<Document | null>(null);
  const playback = useSceneTimelinePlayback(document);
  const trigger = useRef<HTMLButtonElement>(null);
  const closePreview = () => {
    setPreview(undefined);
    setDocument(null);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const list = useRef<HTMLElement>(null);
  const detail = useRef<HTMLElement>(null);
  const rows = useMemo(() => dialogueCast(catalog, blocks, timing), [catalog, blocks, timing]);
  const row = rows.find(item => item.line.id === selected) ?? rows[0]!;
  const { line, actors, block, matched } = row;
  const slot = override ?? matched?.slot ?? (actors.length === 1 ? actors[0]!.slot : actors.length ? '' : '+');
  const actor = actors.find(item => item.slot === slot);
  const pose = actor && resolvePreviewCharacterGeometry(actor);
  const current = sceneTimelineTiming(block, timing).clips.find(clip => clip.id === actor?.statementId);
  const motion = current?.parameters.motion ?? '';
  const needsCheck = rows.filter(item => !item.matched);
  const next = needsCheck.find(item => item.number > row.number) ?? needsCheck.find(item => item !== row);
  const changed = timing[line.id] !== draft[line.id];
  const looks = [...catalog.looks].sort(([, a], [, b]) => Number(b.speaker === line.speakerId) - Number(a.speaker === line.speakerId));
  const select = (id: string) => { setOverride(undefined); setError(''); setSelected(id); };
  useLayoutEffect(() => {
    const active = list.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    active?.focus({ preventScroll: true });
    active?.scrollIntoView?.({ block: 'nearest' });
    if (detail.current) detail.current.scrollTop = 0;
  }, [selected]);
  const showPreview = () => {
    try {
      const project = previewProject(timing);
      const range = buildSceneRangePreview(project, project.manifest.entrySceneId, line.id, line.id);
      setDocument(null);
      setPreview({ project, range, key: (preview?.key ?? 0) + 1 });
      setError('');
    } catch (cause) { setError((cause as Error).message); }
  };
  const edit = (patch: CastEdit) => {
    try {
      let target = slot;
      if (target === '+') {
        const used = new Set(blocks.flatMap(item => [
          ...sceneTimelineTiming(item, timing).clips.map(clip => clip.parameters.slot),
          ...item.locked.map(step => inspectDirectiveArguments(step.summary).parameters.slot),
        ]));
        let i = 1;
        while (used.has('actor_' + i)) i++;
        target = 'actor_' + i;
      }
      setTiming(directActor(timing, block, actor, target, patch, allocate));
      setOverride(patch.exit ? undefined : target);
      setError('');
    } catch (cause) { setError((cause as Error).message); }
  };
  const reset = () => {
    const restored = { ...timing };
    if (draft[line.id]) restored[line.id] = draft[line.id]!;
    else delete restored[line.id];
    setTiming(restored);
    setOverride(undefined);
    setError('');
  };
  return <WorkspaceDialog title="对白联排" location={title + ' · 按说话人核对本场立绘与口型'} className="dialogue-director"
    closeLabel="取消" onClose={onCancel} footer={<footer>
      {error ? <small role="alert">{error}</small> : <small>先带回时间轴，可撤销、静音试看，再统一应用。</small>}
      <button type="button" aria-haspopup="dialog" ref={trigger} onClick={showPreview}>静音试看本句</button>
      <button type="button" className="scene-timeline-primary" onClick={() => {
        try { onTake(timing, block, actor?.slot ?? ''); } catch (cause) { setError((cause as Error).message); }
      }}>带回时间轴</button>
    </footer>}>
    <nav ref={list} aria-label="本场对白">
      <div><strong>{rows.length} 句对白</strong><small>{needsCheck.length} 句待核对</small></div>
      {rows.map(item => <button type="button" key={item.line.id} aria-pressed={row === item}
        onClick={() => select(item.line.id)} onKeyDown={event => {
          if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
          event.preventDefault();
          const to = rows[rows.indexOf(item) + (event.key === 'ArrowUp' ? -1 : 1)];
          if (to) select(to.line.id);
        }}>
        <b>{String(item.number).padStart(2, '0')}　{item.speaker}</b><small data-warn={!item.matched}>{item.status}</small>
        <span>{item.line.text}</span>
      </button>)}
    </nav>
    <section ref={detail} aria-label="本句表演">
      <h3>第 {row.number} 句　{row.speaker}</h3>
      <p>{line.text}</p>
      <div role="status"><strong>{row.speaker} · {row.status}</strong>　<small>{row.guidance}</small></div>
      <div className="director-pair">
        <label>在场位置<select value={slot} aria-label="联排在场位置" onChange={event => setOverride(event.target.value)}>
          {!slot && <option disabled value="">请选择要调整的位置</option>}
          {actors.map(item => <option key={item.slot} value={item.slot}>{resolvePreviewCharacterGeometry(item).x}% · {item.label}（{item.slot}）</option>)}
          <option value="+">＋ 新位置入场</option>
        </select></label>
        <label>立绘与表情<select value={actor?.assetId ?? ''} aria-label="联排立绘与表情" disabled={!slot}
          onChange={event => edit({ asset: event.target.value })}>
          {!actor && <option value="" disabled>选择立绘</option>}
          {actor && !actor.look && <option value={actor.assetId}>未找到素材 · {actor.assetId}</option>}
          {looks.map(([id, look]) => <option key={id} value={id}>{look.label}{look.speaker ? ' · ' + (catalog.names.get(look.speaker) ?? look.speaker) + '口型' : ''}</option>)}
        </select></label>
      </div>
      {actor && pose && <div className="director-pair" key={JSON.stringify([line.id, slot, actor.statementId])}>
        {([['x', '横向位置（%）', 0, 100], ['y', '纵向位置（%）', 0, 100], ['scale', '人物大小', 0.1, 3]] as const).map(([key, text, min, max]) =>
          <label key={key}>{text}<input aria-label={'联排' + text} key={pose[key]} type="number" min={min} max={max} step="any"
            defaultValue={pose[key]} onKeyDown={event => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }} onBlur={event => {
              const field = event.currentTarget;
              if (!field.value || !field.validity.valid) {
                field.value = String(pose[key]);
                setError(text + '应为 ' + min + ' 至 ' + max + '，已保留原值。');
              } else if (field.valueAsNumber !== pose[key]) edit({ [key]: field.value });
            }}/></label>)}
        <label>句前动作<select aria-label="联排句前动作" value={motion} onChange={event => edit({ motion: event.target.value })}>
          {!motions.has(motion) && <option value={motion} disabled>{motion || '沿用原设置'}</option>}
          {[...motions].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
      </div>}
      <small>{actor && actor !== matched && matched ? '正在调整听者。' : ''}更换立绘会延续到下一次换人或退场。只调整选中的位置。</small>
      <div className="director-pair">
        {actor && <button type="button" onClick={() => edit({ exit: true })}>本句前退场</button>}
        <button type="button" disabled={!changed} onClick={reset}>还原本句</button>
        <button type="button" disabled={!next} onClick={() => next && select(next.line.id)}>下一句待核对</button>
      </div>
    </section>
    {preview && <WorkspaceDialog className="dialogue-director director-preview" title="本句静音试看"
      location={title + ' · 第 ' + row.number + ' 句 · ' + row.speaker} closeLabel="返回联排" onClose={closePreview}
      footer={<footer>
        <small role="status">{playback?.range === 'blocked' ? '分支未到达本句。请在时间轴从本场开头选择路线。'
          : '本句结束后停留在当前画面。'}</small>
        <button type="button" onClick={showPreview}>重播本句</button>
      </footer>}>
      <div className="scene-timeline-live" data-range="true" hidden={playback?.range === 'blocked'}>
        <PlayerSkinPreview key={preview.key} project={preview.project} reader={reader} surface="reading"
          setSurface={() => {}} storyPreview={preview.project} storyPreviewLabel="对白联排"
          sceneRange={preview.range} fixedSurface fitHeight hideStateExperiment respectReadingLineOverrides onFlowDocument={setDocument}/>
      </div>
    </WorkspaceDialog>}
  </WorkspaceDialog>;
}
