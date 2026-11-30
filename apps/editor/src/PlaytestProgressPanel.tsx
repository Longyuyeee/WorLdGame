import { useMemo, useRef, useState, type Ref } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { routeReviewSourceHash, type RouteReviewTrace } from './route-review';
import { playtestEndingTargets, type PlaytestCompletion } from './playtest-progress';
import type { PlaytestProgressState } from './use-playtest-progress';
import { StudioIcon } from './studio-icon';
import { PlaytestProgressTransfer } from './PlaytestProgressTransfer';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/playtest-progress.css';

const ENDINGS_PER_PAGE = 8;
const OVERVIEW_ENDINGS = 3;
const FILTERS = ['all', 'pending', 'completed'] as const;
type EndingFilter = typeof FILTERS[number];
type EndingRow = ReturnType<typeof playtestEndingTargets>[number] & {
  record: PlaytestCompletion | undefined;
  previouslyReached: boolean;
};
const filterLabels: Record<EndingFilter, string> = { all: '全部', pending: '待试玩', completed: '已到达' };
const endingKey = ({ sceneId, endingId }: { sceneId: string; endingId: string }) => JSON.stringify([sceneId, endingId]);

function EndingList({ endings, showDate = false }: { endings: readonly EndingRow[]; showDate?: boolean }) {
  return <ul className="playtest-endings-list">{endings.map(ending => <li key={endingKey(ending)}>
    <div>
      <strong>{ending.name}</strong>
      <small>{ending.sceneTitle}
        {showDate && ending.record && ` · 首次到达 ${new Date(ending.record.completedAt).toLocaleString('zh-CN', { hour12: false })}`}
      </small>
    </div>
    <span className="playtest-ending-status" data-state={ending.record ? 'completed' : ending.previouslyReached ? 'outdated' : 'pending'}>
      {ending.record ? '已从开头到达' : ending.previouslyReached ? '内容已变 · 待重试' : '待从开头试玩'}
    </span>
  </li>)}</ul>;
}

export function PlaytestProgressPanel({ project, progress, trace, blocked, onStart, onRoutes, showEndingOverview = false, startButtonRef }: {
  project: CanonicalProject; progress: PlaytestProgressState; trace: RouteReviewTrace | null; blocked: boolean;
  onStart: () => void; onRoutes: () => void; showEndingOverview?: boolean;
  startButtonRef?: Ref<HTMLButtonElement>;
}) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<EndingFilter>('all');
  const [dialog, setDialog] = useState<'endings' | 'transfer' | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const sourceHash = useMemo(() => routeReviewSourceHash(project), [project]);
  const targets = useMemo(() => playtestEndingTargets(project), [project]);
  const current = new Map<string, PlaytestCompletion>();
  const previous = new Set<string>();
  let olderCount = 0;
  for (const item of progress.completions) {
    if (item.sourceHash === sourceHash) {
      current.set(endingKey(item), item);
    } else {
      previous.add(endingKey(item));
      olderCount++;
    }
  }
  const endings = targets.map(target => ({
    ...target, record: current.get(endingKey(target)), previouslyReached: previous.has(endingKey(target)),
  }));
  const pending = endings.filter(ending => !ending.record);
  const completed = endings.filter(ending => ending.record);
  const visible = { all: endings, pending, completed }[filter];
  const counts = { all: endings.length, pending: pending.length, completed: completed.length };
  const overview = [...pending, ...completed].slice(0, OVERVIEW_ENDINGS);
  const lastPage = Math.max(0, Math.ceil(visible.length / ENDINGS_PER_PAGE) - 1);
  const currentPage = Math.min(page, lastPage);
  const offset = currentPage * ENDINGS_PER_PAGE;
  const changePage = (next: number) => {
    setPage(next);
    if (list.current) list.current.scrollTop = 0;
  };
  const latest = !trace ? '从头玩到结局后自动记录进度。'
    : trace.sourceHash !== sourceHash ? '作品已修改，请重新试玩。'
    : trace.startKind !== 'entry' ? '最近一次为局部复测，此次到达的结局未计入进度。'
    : trace.playtestSourceHash !== trace.sourceHash ? '本次中途修改过作品，请从开头重新试玩后再计入。'
    : trace.status === 'ended' ? `最近从入口试玩到结局：${trace.endingName ?? '未命名结局'}` : '本次从开头试玩仍在进行，可以继续走到结局。';

  return <section className={showEndingOverview ? 'playtest-progress playtest-progress--workspace' : 'playtest-progress'} aria-label="结局试玩进度">
    <header className="playtest-progress__header">
      <div className="playtest-progress__heading">
        <span className="playtest-progress__icon"><StudioIcon name="director" /></span>
        <h3>结局试玩进度</h3>
        <strong role="status">已到达 {completed.length} / {endings.length}</strong>
      </div>
      <div className="playtest-progress__actions">
        <button type="button" disabled={blocked} onClick={onRoutes}>打开故事路线图 <StudioIcon name="arrow" /></button>
        <button ref={startButtonRef} type="button" className="studio-primary" disabled={blocked} onClick={onStart}>从头试玩当前版本</button>
      </div>
    </header>
    <div className="playtest-progress__meter">
      <progress aria-label="已到达结局数量" value={completed.length} max={Math.max(1, endings.length)} />
      <p className="playtest-progress__trace">{latest}</p>
      {progress.error && <div className="playtest-progress__error" role="alert"><p>{progress.error}本次记录仍在内存中。</p><button type="button" onClick={progress.retry}>重试保存试玩进度</button></div>}
    </div>
    <div className="playtest-progress__queue">
      {showEndingOverview && <div className="playtest-progress__overview" role="region" aria-label="结局概览" tabIndex={0}>
        {overview.length > 0 ? <EndingList endings={overview} /> : <p>暂时没有可列出的结局。添加结局并解决阻断后，可在这里跟踪路线进度。</p>}
      </div>}
      <div className="playtest-progress__toolbar">
        {(!showEndingOverview || olderCount > 0) && <div className="playtest-progress__queue-summary">
          {!showEndingOverview && <strong>结局 · {pending.length} 个待试玩</strong>}
          {olderCount > 0 && <small>{olderCount} 条旧版本到达记录已保留</small>}
        </div>}
        <div className="playtest-progress__tools">
          <button type="button" aria-haspopup="dialog" onClick={() => {
            setFilter('all');
            setPage(0);
            setDialog('endings');
          }}>查看全部结局</button>
          <button type="button" aria-haspopup="dialog" onClick={() => setDialog('transfer')}>
            <StudioIcon name="folder" />备份或合并试玩进度
          </button>
        </div>
      </div>
    </div>
    {dialog === 'endings' && <WorkspaceDialog title="结局试玩明细" className="checks-dialog playtest-endings-dialog" onClose={() => setDialog(null)}>
      <div className="playtest-endings-dialog__filters" role="group" aria-label="按试玩状态筛选">
        {FILTERS.map(choice => <button key={choice} type="button" aria-pressed={choice === filter} onClick={() => {
          if (choice === filter) return;
          setFilter(choice);
          changePage(0);
        }}>{filterLabels[choice]} {counts[choice]}</button>)}
      </div>
      <div ref={list} className="playtest-endings-dialog__list" role="region" aria-label="结局条目" tabIndex={0}>
        {visible.length > 0 ? <EndingList endings={visible.slice(offset, offset + ENDINGS_PER_PAGE)} showDate /> :
          <p>{endings.length === 0 ? '暂时没有可列出的结局，请先完成故事与检查。'
            : filter === 'pending' ? '当前版本的所有结局都已试玩。' : '当前版本还没有从开头试玩到达的结局。'}</p>}
      </div>
      {(endings.length > ENDINGS_PER_PAGE || olderCount > 0) && <footer>
        {endings.length > ENDINGS_PER_PAGE && <nav aria-label="结局试玩分页">
          <button type="button" aria-disabled={currentPage === 0} onClick={() => {
            if (currentPage > 0) changePage(currentPage - 1);
          }}>上一页结局</button>
          <span role="status">{visible.length > 0 ? `${offset + 1}–${Math.min(offset + ENDINGS_PER_PAGE, visible.length)} / ${visible.length}` : '0 个结局'}</span>
          <button type="button" aria-disabled={currentPage === lastPage} onClick={() => {
            if (currentPage < lastPage) changePage(currentPage + 1);
          }}>下一页结局</button>
        </nav>}
        {olderCount > 0 && <p>{olderCount} 条旧版本到达记录已保留，当前版本需重新试玩后才计入。</p>}
      </footer>}
    </WorkspaceDialog>}
    {dialog === 'transfer' && <WorkspaceDialog title="备份或合并试玩进度" className="checks-dialog" onClose={() => setDialog(null)}>
      <PlaytestProgressTransfer project={project} progress={progress} disabled={blocked} />
    </WorkspaceDialog>}
  </section>;
}
