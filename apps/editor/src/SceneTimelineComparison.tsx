import { useMemo, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { PlayerSkinPreview } from './player-skin-preview';
import { buildSceneRangePreview } from './scene-preview-range';
import { useSceneTimelinePlayback } from './scene-timeline-playback';
import type { SceneTimelineBlock } from './scene-timeline-arrangement';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/scene-timeline-comparison.css';

const versions = { original: '原编排', draft: '当前草稿' } as const;
type Version = keyof typeof versions;
export type SceneComparisonSource = { project: CanonicalProject; error?: never } | { project?: never; error: string };

export function SceneTimelineComparison({ sceneId, location, blocks, from, through, summary, sources, reader, onClose }: {
  readonly sceneId: string;
  readonly location: string;
  readonly blocks: readonly SceneTimelineBlock[];
  readonly from: number;
  readonly through: number;
  readonly summary: string;
  readonly sources: Readonly<Record<Version, SceneComparisonSource>>;
  readonly reader: AssetLibraryReader | null;
  readonly onClose: () => void;
}) {
  const [version, setVersion] = useState<Version>('draft');
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(through);
  const [pane, setPane] = useState<'range' | 'stage'>('stage');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [replay, setReplay] = useState(0);
  const [document, setDocument] = useState<Document | null>(null);
  const playing = useSceneTimelinePlayback(document);
  const source = sources[version];
  const fromId = blocks[start]!.line.id;
  const throughId = blocks[end]!.line.id;
  const candidate = useMemo(() => {
    if (!source.project) return source;
    try {
      return { project: source.project, range: buildSceneRangePreview(source.project, sceneId, fromId, throughId) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [source, sceneId, fromId, throughId]);
  const current = playing?.scene === sceneId ? playing : null;
  const lineIndex = current ? blocks.findIndex(block => block.line.textId === current.line) : -1;
  let status = lineIndex < 0 ? '正在进入选定范围' : `正在阅读 · 第 ${lineIndex + 1} 句`;
  if (current?.range === 'last') status = `已到范围末句 · 第 ${lineIndex + 1} 句`;
  if (current?.range === 'complete') status = '已停在范围末句';
  if (playing?.range === 'blocked') status = '未到达所选范围。请缩短范围，或从本场开头选择路线。';

  return <WorkspaceDialog title="场景片段对照" location={location} closeLabel="返回时间轴" className="scene-comparison-dialog" onClose={onClose}>
    <nav className="scene-comparison-mobile" aria-label="场景片段对照面板">
      <button type="button" aria-pressed={pane === 'range'} onClick={() => setPane('range')}>范围与记录</button>
      <button type="button" aria-pressed={pane === 'stage'} onClick={() => setPane('stage')}>舞台</button>
    </nav>
    <div className="scene-comparison-body" data-pane={pane}>
      <section className="scene-comparison-controls" aria-label="试看范围与播放记录">
        <h3>试看范围</h3>
        {start === from && end === through && <small>{summary}</small>}
        <label>起始台词<select aria-label="对照起始台词" value={start} onChange={event => {
          const next = Number(event.currentTarget.value);
          if (next === start) return;
          setDocument(null); setStart(next); setEnd(Math.max(next, end));
        }}>{blocks.map((block, index) => <option key={block.line.id} value={index}>第 {index + 1} 句 · {block.line.text.slice(0, 64)}</option>)}</select></label>
        <label>结束台词<select aria-label="对照结束台词" value={end} onChange={event => {
          const next = Number(event.currentTarget.value);
          if (next === end) return;
          setDocument(null); setEnd(next);
        }}>{blocks.slice(start).map((block, index) => <option key={block.line.id} value={start + index}>第 {start + index + 1} 句 · {block.line.text.slice(0, 64)}</option>)}</select></label>
        <div className="scene-comparison-record">
          <h3>播放记录</h3>
          {candidate.project && <small role="status">{status}</small>}
          {current?.voiceMark && <small role="status">词标记 · {current.voiceMark} · {current.voiceMarkAt} ms</small>}
          {current?.cameraAt != null && <small role="status">固定镜头 · {current.cameraAt} ms 已触发</small>}
        </div>
      </section>
      <section className="scene-comparison-stage" aria-label="静音舞台">
        <div className="scene-comparison-heading"><h3>静音舞台</h3><div role="group" aria-label="对照片段版本">
          {Object.entries(versions).map(([key, label]) => <button key={key} type="button" aria-pressed={version === key} onClick={() => {
            if (version === key) return;
            setDocument(null); setVersion(key as Version);
          }}>{label}</button>)}
        </div></div>
        {candidate.project ? <div className="scene-timeline-live" data-range="true">
          <PlayerSkinPreview key={`${version}:${start}:${end}:${replay}`} project={candidate.project} reader={reader}
            surface="reading" setSurface={() => undefined} storyPreview={candidate.project} storyPreviewLabel={versions[version]}
            sceneRange={candidate.range} previewDevice={device} onPreviewDevice={setDevice}
            fixedSurface fitHeight hideStateExperiment respectReadingLineOverrides onFlowDocument={setDocument}/>
        </div> : <p className="scene-comparison-error" role="alert">{candidate.error}</p>}
      </section>
    </div>
    <footer className="scene-comparison-footer"><small>两版从所选起始台词播放。</small>
      <button type="button" className="scene-range-start" disabled={!candidate.project} onClick={() => {
        setDocument(null); setReplay(replay + 1); setPane('stage');
      }}>从范围起点重播</button>
    </footer>
  </WorkspaceDialog>;
}
