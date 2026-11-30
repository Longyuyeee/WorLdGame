import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { readPlaytestProgress, writePlaytestProgress } from './playtest-progress';
import { routeReviewSourceHash } from './route-review';
import type { PlaytestProgressState } from './use-playtest-progress';
import { WorkspaceDialog } from './WorkspaceDialog';

export function PlaytestProgressRestore({ raw, project, progress, disabled, fromBundle = false, onClose, onMerged }: {
  raw: string; project: CanonicalProject; progress: PlaytestProgressState; disabled: boolean; fromBundle?: boolean;
  onClose: () => void; onMerged: () => void;
}) {
  const [error, setError] = useState('');
  const summary = useMemo(() => {
    try {
      const records = readPlaytestProgress(raw, project.manifest.projectId), hash = routeReviewSourceHash(project);
      return { total: records.length, current: records.filter(record => record.sourceHash === hash).length, error: '' };
    } catch (reason) { return { total: 0, current: 0, error: reason instanceof Error ? reason.message : '文件无法读取。' }; }
  }, [raw, project]);
  return <section className="playtest-progress-restore" aria-label={fromBundle ? '交付包试玩进度' : '待合并试玩进度'}>
    <div>{fromBundle && <strong>这个制作交付包附带试玩进度</strong>}
      {!summary.error && <p className="playtest-progress-restore__summary">文件中有 {summary.total} 条记录。当前版本 {summary.current} 条，旧版本 {summary.total - summary.current} 条。</p>}
      <small>合并保留本机记录，同一版本的同一结局只计一次。旧版本的结局仍需重新试玩。</small></div>
    <div className="playtest-progress__actions"><button type="button" className={fromBundle ? undefined : 'studio-primary'} disabled={disabled || !!summary.error} onClick={() => {
      try { const result = progress.merge(raw);
        if (result.ok) { setError(''); onMerged(); } else setError(result.error);
      } catch (reason) { setError(reason instanceof Error ? reason.message : '处理未完成，附带进度仍保留，可以重试。'); }
    }}>合并试玩进度</button><button type="button" disabled={disabled} onClick={() => { try { onClose(); } catch (reason) { setError(reason instanceof Error ? reason.message : '处理未完成，附带进度仍保留。'); } }}>{fromBundle ? '保留本机试玩进度' : '取消合并试玩进度'}</button></div>
    {(summary.error || error) && <p role="alert">{summary.error || error}</p>}
  </section>;
}

export function PlaytestProgressTransfer({ project, progress, disabled }: { project: CanonicalProject; progress: PlaytestProgressState; disabled: boolean }) {
  const [incoming, setIncoming] = useState<string | null>(null), [error, setError] = useState(''), [message, setMessage] = useState('');
  const fileRequest = useRef(0);
  const load = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    const request = ++fileRequest.current;
    setMessage(''); setError(''); setIncoming(null);
    try {
      if (file.size > 2 * 1024 * 1024) throw Error('试玩进度文件超过 2 MB，请选择 .worldplaytest 文件。');
      const raw = await file.text();
      if (request !== fileRequest.current) return;
      readPlaytestProgress(raw, project.manifest.projectId); setIncoming(raw);
    } catch (reason) { if (request === fileRequest.current) setError(reason instanceof Error ? reason.message : '文件无法读取。'); }
  };
  const download = () => {
    setError(''); setMessage('');
    try {
      const raw = writePlaytestProgress(project.manifest.projectId, progress.completions);
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' })), anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'playtest-progress.worldplaytest'; document.body.append(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); setMessage('试玩进度文件已生成，可在另一浏览器的同一工程中合并。');
    } catch (reason) { setError(reason instanceof Error ? reason.message : '无法生成试玩进度文件。'); }
  };
  return <div className="playtest-progress-transfer">
    <p>换浏览器或交接前，可单独备份进度，也可在发布时选择随制作交付包附带。普通工程 ZIP 和玩家游戏不包含这些记录。</p>
    <div className="playtest-progress__actions"><button type="button" disabled={disabled || !!progress.error || progress.completions.length === 0} onClick={download}>导出试玩进度</button><label className="playtest-progress__file" aria-disabled={disabled}>导入试玩进度<input type="file" aria-label="导入试玩进度" accept=".worldplaytest,application/json" disabled={disabled} onChange={event => { void load(event); }} /></label></div>
    {incoming !== null && <WorkspaceDialog title="合并试玩进度" closeLabel="返回" className="checks-dialog playtest-progress-merge" onClose={() => setIncoming(null)}>
      <PlaytestProgressRestore raw={incoming} project={project} progress={progress} disabled={disabled} onClose={() => setIncoming(null)} onMerged={() => { setIncoming(null); setMessage('试玩进度已合并并保存到本机。'); }} />
    </WorkspaceDialog>}
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
  </div>;
}
