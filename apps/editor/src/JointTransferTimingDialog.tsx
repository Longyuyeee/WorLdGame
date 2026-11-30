import { useState } from 'react';
import type { CanonicalProject, WebReadingLineScope } from '@world-studio/project-domain';
import { PerformanceTimingTimeline } from './PerformanceTimingTimeline';
import { WorkspaceDialog } from './WorkspaceDialog';
import { PlayerSkinPreview } from './player-skin-preview';
import type { AssetLibraryReader } from './asset-library-card';
import type { PerformanceArrangement } from './performance-arrangement';

const playbackLabels = {
  original: '当前演出',
  before: '调整前候选',
  draft: '本次调整',
};
type PlaybackVariant = keyof typeof playbackLabels;
type TimingPlayback = Record<PlaybackVariant, CanonicalProject>;
type PreviewDevice = 'desktop' | 'mobile';

function JointTimingPlayback({ snapshot, changed, project, scope, reader, device, onDeviceChange, onClose }: {
  snapshot: TimingPlayback;
  changed: number;
  project: CanonicalProject;
  scope: WebReadingLineScope;
  reader: AssetLibraryReader | null;
  device: PreviewDevice;
  onDeviceChange: (value: PreviewDevice) => void;
  onClose: () => void;
}) {
  const [variant, setVariant] = useState<PlaybackVariant>(changed ? 'draft' : 'before');
  const options: readonly PlaybackVariant[] = changed ? ['original', 'before', 'draft'] : ['original', 'before'];
  const label = (value: PlaybackVariant) => value === 'before' && !changed ? '取用候选' : playbackLabels[value];
  return <WorkspaceDialog title="取用时间静音对照" closeLabel="返回时间线" onClose={onClose}
    className="joint-transfer-playback-dialog"
    location={changed ? `同一句台词 · ${changed} 个调整起点 · 切换版本时从头播放` : '同一句台词 · 切换版本时从头播放'}>
    <div className="joint-transfer-compare joint-timing-playback-options" role="group" aria-label="选择演出对照版本">
      {options.map(value => <button key={value} type="button" aria-pressed={variant === value}
        onClick={() => setVariant(value)}>{label(value)}</button>)}
    </div>
    <div className="performance-parts-live joint-timing-playback-stage">
      <PlayerSkinPreview key={variant} project={project} storyPreview={snapshot[variant]} reader={reader}
        surface="reading" setSurface={() => {}} fixedSurface fitHeight respectReadingLineOverrides readingScope={scope}
        hideStateExperiment hideObjectPicker resetProgressOnReplay previewDevice={device} onPreviewDevice={onDeviceChange}
        storyPreviewLabel={label(variant)}/>
    </div>
  </WorkspaceDialog>;
}

export function JointTransferTimingDialog({ original, arrangement, project, sources, preview, onApply, onClose }: {
  original: PerformanceArrangement;
  arrangement: PerformanceArrangement;
  project: CanonicalProject;
  sources: ReadonlyMap<string, string>;
  preview: {
    prepare: (draft: PerformanceArrangement) => TimingPlayback;
    scope: WebReadingLineScope;
    reader: AssetLibraryReader | null;
    device: PreviewDevice;
    onDeviceChange: (value: PreviewDevice) => void;
  };
  onApply: (times: Readonly<Record<string, number>>) => void;
  onClose: () => void;
}) {
  const [history, setHistory] = useState<{
    past: PerformanceArrangement[];
    draft: PerformanceArrangement;
    future: PerformanceArrangement[];
  }>({ past: [], draft: arrangement, future: [] });
  const [selection, setSelection] = useState<readonly string[]>([]);
  const [active, setActive] = useState(sources.keys().next().value ?? '');
  const [playback, setPlayback] = useState<TimingPlayback | null>(null);
  const [previewError, setPreviewError] = useState('');
  const { past, draft, future } = history;
  const times = Object.fromEntries(draft.cues.flatMap(cue => {
    const source = sources.get(cue.id);
    const previous = arrangement.cues.find(originalCue => originalCue.id === cue.id);
    return source !== undefined && previous && cue.at !== previous.at ? [[source, cue.at] as const] : [];
  }));
  const changed = Object.keys(times).length;
  const undo = () => {
    setHistory(current => {
      const previous = current.past.at(-1);
      return previous ? { past: current.past.slice(0, -1), draft: previous, future: [current.draft, ...current.future] } : current;
    });
  };
  const redo = () => {
    setHistory(current => {
      const next = current.future[0];
      return next ? { past: [...current.past, current.draft], draft: next, future: current.future.slice(1) } : current;
    });
  };

  const play = () => {
    try {
      setPlayback(preview.prepare(draft));
      setPreviewError('');
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : '无法打开静音对照。');
    }
  };

  return <><WorkspaceDialog title="调整取用时间线" className="joint-transfer-timing-dialog" closeLabel="取消调整"
    location="拖动新增动作安排起点。现有动作供对照，虚线表示原来的时长。" onClose={onClose}>
    <PerformanceTimingTimeline original={original} arrangement={draft} project={project} activeId={active}
      selection={selection} onSelection={(ids, id) => { setSelection(ids); setActive(id); }}
      onChange={next => setHistory(current => ({ past: [...current.past, current.draft], draft: next, future: [] }))}
      onUndo={undo} onRedo={redo}/>
    <footer>
      {previewError && <p role="alert">{previewError}</p>}
      <div>
        <button type="button" disabled={!past.length} onClick={undo}>撤销调整</button>
        <button type="button" disabled={!future.length} onClick={redo}>重做调整</button>
      </div>
      <div>
        <button type="button" aria-haspopup="dialog" onClick={play}>静音对照</button>
        <button type="button" className="joint-transfer-timing-apply" disabled={!changed} onClick={() => onApply(times)}>
          使用调整后的时间{changed ? ` · ${changed} 项` : ''}
        </button>
      </div>
    </footer>
  </WorkspaceDialog>
    {playback && <JointTimingPlayback snapshot={playback} changed={changed} project={project}
      scope={preview.scope} reader={preview.reader} device={preview.device} onDeviceChange={preview.onDeviceChange}
      onClose={() => setPlayback(null)}/>}
  </>;
}
