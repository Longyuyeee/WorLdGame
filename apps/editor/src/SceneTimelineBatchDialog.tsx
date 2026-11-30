import { useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { performanceLabel } from './PerformanceCueFields';
import type { SelectedSceneCue } from './SceneTimelineAlignment';
import { planSceneTimelineBatch, SCENE_TIMELINE_MAX_TIME, type SceneTimelineBlock, type SceneTimelineDraft } from './scene-timeline-arrangement';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/scene-timeline-batch.css';

export function SceneTimelineBatchDialog({ sceneTitle, selection, project, blocks, draft, ids, onApply, onClose }: {
  readonly sceneTitle: string;
  readonly selection: readonly SelectedSceneCue[];
  readonly project: CanonicalProject;
  readonly blocks: readonly SceneTimelineBlock[];
  readonly draft: SceneTimelineDraft;
  readonly ids: ReadonlySet<string>;
  readonly onApply: (draft: SceneTimelineDraft, changed: number) => void;
  readonly onClose: () => void;
}) {
  const [pane, setPane] = useState<'controls' | 'results'>('controls');
  const resultsTab = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<'align' | 'shift'>('align');
  const times = selection.map(({ clip }) => clip.at);
  const earliest = Math.min(...times), latest = Math.max(...times);
  const [time, setTime] = useState(String(earliest));
  const [delta, setDelta] = useState('0');
  const raw = mode === 'align' ? time : delta;
  let plan: ReturnType<typeof planSceneTimelineBatch> | undefined;
  let problem: string | undefined;
  try {
    plan = planSceneTimelineBatch(blocks, draft, ids, mode, raw.trim() ? Number(raw) : NaN);
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  const changed = plan?.starts.size ?? 0;
  const waitChanges = plan?.waits ?? [];
  const lines = new Set(selection.map(row => row.line)).size;
  const field = mode === 'align' ? '指定句前起点（毫秒）' : '平移量（毫秒）';
  return <WorkspaceDialog title="批量调整起点" location={`${sceneTitle} · 已选 ${selection.length} 个动作 · ${lines} 句`}
    closeLabel="返回时间轴" className="scene-batch-dialog" onClose={onClose}>
    <nav className="scene-batch-mobile" aria-label="批量调整面板">
      <button type="button" aria-pressed={pane === 'controls'} onClick={() => setPane('controls')}>调整方式</button>
      <button type="button" ref={resultsTab} aria-pressed={pane === 'results'} onClick={() => setPane('results')}>变更预览</button>
    </nav>
    <div className="scene-batch-body" data-pane={pane}>
      <section className="scene-batch-controls" aria-label="调整方式">
        <h3>调整方式</h3>
        <div role="group" aria-label="批量调整方式">
          <button type="button" aria-pressed={mode === 'align'} onClick={() => setMode('align')}>对齐起点</button>
          <button type="button" aria-pressed={mode === 'shift'} onClick={() => setMode('shift')}>整体平移</button>
        </div>
        {mode === 'align' && <div role="group" aria-label="快捷起点">
          <button type="button" onClick={() => setTime(String(earliest))}>最早 · {earliest} ms</button>
          {latest !== earliest && <button type="button" onClick={() => setTime(String(latest))}>最晚 · {latest} ms</button>}
        </div>}
        <label key={mode}>{field}<input aria-label={field} type="number" step={1}
          min={mode === 'align' ? 0 : -earliest} max={mode === 'align' ? SCENE_TIMELINE_MAX_TIME : SCENE_TIMELINE_MAX_TIME - latest}
          value={raw} aria-invalid={!!problem} onChange={event => (mode === 'align' ? setTime : setDelta)(event.currentTarget.value)}/></label>
        {mode === 'shift' && <small>正数延后，负数提前。</small>}
        <small>每个动作按所属台词的句前起点计时。已有的句前等待会保留。</small>
        {problem && <p role="alert">{problem}</p>}
      </section>
      <section className="scene-batch-results" aria-label="变更预览">
        <h3>变更预览</h3>
        <table aria-label="动作起点预览"><thead><tr><th scope="col">选中动作</th><th scope="col">现在</th><th scope="col">调整后</th></tr></thead>
          <tbody>{selection.map(({ clip, line }) => {
            const at = plan?.starts.get(clip.id);
            return <tr key={clip.id}><th scope="row">第 {line} 句 · {performanceLabel(clip, project)}</th>
              <td>{clip.at} ms</td><td data-changed={at !== undefined || undefined}>{plan ? `${at ?? clip.at} ms` : '—'}</td></tr>;
          })}</tbody>
        </table>
        {waitChanges.length > 0 && <div className="scene-batch-waits" aria-label="句前等待变化">
          <strong>{waitChanges.length} 句的句前等待变长</strong>
          <ul>{waitChanges.map(wait => <li key={wait.line}>第 {wait.line} 句 · {wait.before} → {wait.after} ms</li>)}</ul>
          <small>随后台词的预计时间也会顺延。</small>
        </div>}
        {plan && !waitChanges.length && <small>句前等待保持原时长。</small>}
        {!plan && <small>修正调整值后可查看新起点。</small>}
      </section>
    </div>
    <footer className="scene-batch-footer" data-pane={pane}><small>{problem ? '调整值需要修正。' : changed ? `将调整 ${changed} 个动作，可一起撤销。` : '起点尚无变化。'}</small>
      <button type="button" className="scene-batch-primary scene-batch-review" disabled={!plan} onClick={() => {
        setPane('results');
        resultsTab.current?.focus({ preventScroll: true });
      }}>查看变更</button>
      <button type="button" className="scene-batch-primary scene-batch-apply" disabled={!plan || !changed}
        onClick={() => { if (plan && changed) onApply(plan.draft, changed); }}>采用到时间轴草稿</button>
    </footer>
  </WorkspaceDialog>;
}
