import { useLayoutEffect, useRef, useState } from 'react';
import {
  READING_EVENT_ATTEMPT_LABELS, READING_EVENT_REPLAY_LABELS, WEB_LAYOUT_CONDITION_OPERATORS,
  type ReadingEventAttempt, type ReadingEventExecution, type ReadingEventExecutionCue, type WebLayoutVariableValue,
} from '@world-studio/project-domain';

export type ReadingEventHistoryRow = ReadingEventAttempt & { readonly number: number; readonly execution: ReadingEventExecution };
interface Props {
  readonly rule: string;
  readonly rows: readonly ReadingEventHistoryRow[];
  readonly describe: (row: ReadingEventHistoryRow) => { scene: string; line?: string; source: string };
  readonly names: Readonly<Record<string, string>>;
  readonly canEdit: (row: ReadingEventHistoryRow, index: number) => boolean;
  readonly onLocate: (row: ReadingEventHistoryRow) => void;
  readonly onEdit: (index?: number) => void;
  readonly canEditCue: (id: string) => boolean;
  readonly onEditCue: (id: string) => void;
  readonly onClose: () => void;
}

function displayValue(value: WebLayoutVariableValue | null) {
  return value === null ? '未取得' : value === true ? '是' : value === false ? '否' : value === '' ? '空文本' : String(value);
}

const cueStatus = {pending: '等待送入舞台', sent: '已送入舞台', blocked: '受阻', skipped: '已跳过'} as const;
function cueName(cue: ReadingEventExecutionCue) {
  if (cue.command === 'camera') return cue.action === 'effect' ? '舞台效果' : cue.action === 'reset' ? '恢复镜头' : '镜头移动';
  if (cue.command === 'show') return cue.action === 'hide' ? '人物退场' : cue.action === 'move' ? '人物移动' : '显示人物';
  return cue.command === 'background' ? '背景变化' : '对白框变化';
}

export function ReadingEventHistory({ rule, rows, describe, names, canEdit, onLocate, onEdit, canEditCue, onEditCue, onClose }: Props) {
  const [selected, setSelected] = useState<number>();
  const [narrowDetail, setNarrowDetail] = useState(false);
  const focusNext = useRef<'detail' | 'list' | null>(null);
  const panel = useRef<HTMLElement>(null);
  const listPosition = useRef(0);
  const title = useRef<HTMLHeadingElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const selectedButton = useRef<HTMLButtonElement>(null);
  const current = rows.find(row => row.number === selected) ?? rows[0];
  const location = current && describe(current);
  useLayoutEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  useLayoutEffect(() => {
    if (focusNext.current === 'detail') {
      if (back.current && back.current.offsetWidth) back.current.focus();
      focusNext.current = null;
    } else if (focusNext.current === 'list') {
      selectedButton.current?.focus({ preventScroll: true });
      if (panel.current?.parentElement) panel.current.parentElement.scrollTop = listPosition.current;
      focusNext.current = null;
    }
  }, [narrowDetail, selected]);

  return <section ref={panel} className="reading-event-history" aria-label="运行记录">
    <div className="reading-event-history-bar">
      <div><h3 ref={title} tabIndex={-1}>运行记录</h3><small>{rule} · 最近 {rows.length} 次检查</small></div>
      <button type="button" onClick={onClose}>返回试演</button>
    </div>
    {!current ? <div className="performance-parts-empty"><h3>还没有检查记录</h3><p>模拟来源操作，或载入候选后改变条件用到的变量。每次实际检查会记录当时的台词、变量和结果。</p></div> :
      <div className="reading-event-history-body" data-narrow-detail={narrowDetail}>
        <ol className="reading-event-history-list" aria-label="运行记录列表">
          {rows.map(row => {
            const entry = describe(row);
            return <li key={row.number}><button type="button" ref={row.number === current.number ? selectedButton : undefined}
              aria-pressed={row.number === current.number} onClick={() => {
                listPosition.current = panel.current?.parentElement?.scrollTop ?? 0;
                focusNext.current = 'detail';
                setSelected(row.number);
                setNarrowDetail(true);
              }}>
              <span className="reading-event-source-heading"><strong>第 {row.number} 次检查</strong><span className="reading-event-chip" data-outcome={row.outcome}>{READING_EVENT_ATTEMPT_LABELS[row.outcome]}</span></span>
              <small>{entry.scene} · {entry.source}</small>
            </button></li>;
          })}
        </ol>
        <div className="reading-event-history-detail">
          <button ref={back} className="reading-event-history-back" type="button" onClick={() => { focusNext.current = 'list'; setNarrowDetail(false); }}>返回记录列表</button>
          <section className="reading-event-source-card">
            <div className="reading-event-source-heading">
              <h3>第 {current.number} 次检查</h3>
              <span className="reading-event-chip" data-outcome={current.outcome}>{READING_EVENT_ATTEMPT_LABELS[current.outcome]}</span>
            </div>
            <p>{location?.scene} · {location?.source}</p>
            {location?.line && <small className="reading-event-history-excerpt">{location.line}</small>}
            <p>{READING_EVENT_REPLAY_LABELS[current.replay]}{current.outcome === 'limited' && ' · 这次跳过演出'}</p>
            <div className="performance-parts-tools">
              <button type="button" onClick={() => onLocate(current)}>{current.source ? '查看来源' : '定位试读台词'}</button>
              <button type="button" onClick={() => onEdit()}>编辑触发次数</button>
            </div>
          </section>
          <section className="reading-event-source-card" aria-label="操作去向">
            <div className="reading-event-source-heading"><h3>操作去向</h3>
              <span className="reading-event-chip" data-outcome={current.execution.route.mode==='actual'?'triggered':undefined}>
                {current.execution.route.mode==='actual'?'播放器实际':'按设置推算'}
              </span>
            </div>
            <ol className="reading-event-history-route">
              {current.execution.route.steps.map((step,index)=><li key={index}>{step}</li>)}
            </ol>
            {current.execution.route.mode==='simulation'&&<small>沿原剧情试玩并点击真实控件，可查看玩家实际去向。</small>}
          </section>
          {current.execution.cues.length>0&&<section className="reading-event-source-card" aria-label="舞台动作">
            <div className="reading-event-source-heading">
              <h3>舞台动作</h3>
              <span className="reading-event-chip">{current.execution.cues.filter(cue=>cue.status==='sent').length}／{current.execution.cues.length} 已送入舞台</span>
            </div>
            <ol className="reading-event-history-checks reading-event-history-cues">
              {current.execution.cues.map(cue=><li key={cue.id}>
                <div>
                  <strong>{cueName(cue)}</strong>
                  <small>{cue.at<1000?`${cue.at} 毫秒`:`${(cue.at/1000).toFixed(2)} 秒`} · 从触发起</small>
                  {cue.reason&&<small>{cue.reason}</small>}
                </div>
                <span className="reading-event-chip" data-outcome={cue.status==='sent'?'triggered':cue.status==='blocked'||cue.status==='skipped'?'blocked':undefined}>{cueStatus[cue.status]}</span>
                <button type="button" disabled={!canEditCue(cue.id)} onClick={()=>onEditCue(cue.id)}>编辑{cueName(cue)}</button>
              </li>)}
            </ol>
          </section>}
          <section className="reading-event-source-card">
            <div className="reading-event-source-heading">
              <h3>条件检查{current.checks.length > 0 && (current.match === 'all' ? ' · 全部满足' : ' · 任一满足')}</h3>
              <span className="reading-event-chip" data-outcome={current.result === true ? 'triggered' : 'blocked'}>{current.result === null ? '待修复' : current.result ? '通过' : '未通过'}</span>
            </div>
            {current.checks.length ? <ol className="reading-event-history-checks">
              {current.checks.map((check, index) => <li key={index}>
                <div>
                  <strong>{Object.hasOwn(names, check.variableId) ? names[check.variableId] : check.variableId} · {WEB_LAYOUT_CONDITION_OPERATORS[check.operator]} {displayValue(check.value)}</strong>
                  <small>{displayValue(check.before)} → {displayValue(check.actual)} · {check.result === null ? '变量缺失或类型不符' : check.result ? '通过' : '未通过'}</small>
                </div>
                <button type="button" disabled={!canEdit(current, index)} onClick={() => onEdit(index)}>编辑条件 {index + 1}</button>
              </li>)}
            </ol> : <p>这条规则没有变量条件。</p>}
          </section>
        </div>
      </div>}
  </section>;
}
