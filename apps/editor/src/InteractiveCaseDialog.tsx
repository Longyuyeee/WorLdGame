import { useRef, useState } from 'react';
import { isInvestigationLayout, type CanonicalProject } from '@world-studio/project-domain';
import { InvestigationPointDialog, investigationActions } from './InvestigationPointDialog';
import { WorkspaceDialog } from './WorkspaceDialog';
import { InvestigationAccessDialog } from './InvestigationAccessDialog';
import { CaseConversationDialog } from './CaseConversationDialog';
import { CaseLocationConnectionsDialog } from './CaseLocationConnectionsDialog';
import { CaseLocationMenuAppearanceDialog } from './CaseLocationMenuAppearanceDialog';
import { CaseMenuItemAppearanceDialog } from './CaseMenuItemAppearanceDialog';
import { investigationTargets, setInvestigationRule, type AccessTarget } from './investigation-access';
import { readSingleTestimony } from './legacy-testimony-case';
import {
  bindingProblem,
  caseExample,
  caseImageId,
  caseImages,
  caseProblem,
  caseVariables,
  caseVerdict,
  importCase,
  newClue,
  newLine,
  newPlace,
  newRound,
  portableCase,
  type CaseRecipe,
} from './interactive-case';
import './styles/testimony-chapter.css';

type Row = { id: string; name: string };
function Select({
  label,
  value,
  rows,
  empty,
  onChange,
}: {
  label: string;
  value: string;
  rows: Row[];
  empty?: string;
  onChange: (id: string) => void;
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {empty !== undefined && <option value="">{empty}</option>}
        {rows.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Field({
  label,
  value,
  onChange,
  long = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  long?: boolean;
}) {
  return (
    <label>
      {label}
      {long ? (
        <textarea aria-label={label} value={value} rows={2} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="testimony-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
function Order({
  index,
  length,
  move,
  remove,
  reason,
}: {
  index: number;
  length: number;
  move: (delta: number) => void;
  remove: () => void;
  reason?: string;
}) {
  return (
    <div className="case-order">
      <button type="button" disabled={!index} onClick={() => move(-1)}>
        上移
      </button>
      <button type="button" disabled={index === length - 1} onClick={() => move(1)}>
        下移
      </button>
      <button type="button" disabled={length < 2 || !!reason} onClick={remove}>
        移除
      </button>
      {reason && <small>{reason}</small>}
    </div>
  );
}
function shift<T>(rows: T[], index: number, delta: number) {
  const [x] = rows.splice(index, 1);
  rows.splice(index + delta, 0, x!);
}
const names = {
  investigate: '调查入口',
  start: '开始本轮',
  press: '追问动作',
  list: '线索册',
  submit: '出示动作',
  ending: '结局名称',
} as const;
const tabs = ['概览与复用', '调查地点', '线索', '轮次与判定', '试判与衔接'];
export function InteractiveCaseDialog({
  project,
  existing,
  onPointReward,
  entry,
  error,
  onClose,
  onApply,
}: {
  project: CanonicalProject;
  existing: CaseRecipe | null;
  onPointReward: (scene: string, step: string, option: string) => void;
  entry: string;
  error: string | null;
  onClose: () => void;
  onApply: (r: CaseRecipe, start: boolean, presentPlaceId?: string) => void;
}) {
  const [r, set] = useState(() => existing ?? caseExample()),
    [tab, setTab] = useState(0);
  const [pointsOpen, setPointsOpen] = useState(false);
  const [conversationOpen, setConversationOpen] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [menuAppearanceOpen, setMenuAppearanceOpen] = useState(false);
  const [moveItemOpen, setMoveItemOpen] = useState(false);
  const [accessTarget, setAccessTarget] = useState<AccessTarget|null>(null);
  const [placeId, selPlace] = useState(''),
    [clueId, selClue] = useState(''),
    [roundId, selRound] = useState(''),
    [lineId, selLine] = useState('');
  const [testId, selTest] = useState(''),
    [verified, setVerified] = useState(false);
  const blank =
    project.scenes.length === 1 &&
    project.scripts[project.manifest.entrySceneId]?.statements.every((s) => s.kind === 'end');
  const isEntry = !!existing && project.manifest.entrySceneId === entry;
  const [makeEntry, setEntry] = useState(Boolean(isEntry || (!existing && blank)));
  const [dirty, setDirty] = useState(false),
    [issue, warn] = useState(''),
    [discard, askDiscard] = useState(false);
  const [hints, setHints] = useState<Record<string, string>>({}),
    [replacement, setReplacement] = useState<ReturnType<typeof importCase> | null>(null);
  const file = useRef<HTMLInputElement>(null),
    latestFile = useRef(0);
  const pi = Math.max(
      0,
      r.places.findIndex((x) => x.id === placeId),
    ),
    ci = Math.max(
      0,
      r.clues.findIndex((x) => x.id === clueId),
    ),
    ri = Math.max(
      0,
      r.rounds.findIndex((x) => x.id === roundId),
    );
  const p = r.places[pi]!,
    c = r.clues[ci]!,
    round = r.rounds[ri]!,
    li = Math.max(
      0,
      round.lines.findIndex((x) => x.id === lineId),
    ),
    l = round.lines[li]!;
  const test = r.clues.find((x) => x.id === testId) ?? r.clues[0]!;
  const change = (edit: (recipe: CaseRecipe) => void) => {
    set((old) => {
      const copy = structuredClone(old);
      edit(copy);
      return copy;
    });
    setDirty(true);
    warn('');
    askDiscard(false);
  };
  const roundPatch = (v: Partial<typeof round>) => change((m) => Object.assign(m.rounds[ri]!, v));
  const linePatch = (v: Partial<typeof l>) => change((m) => Object.assign(m.rounds[ri]!.lines[li]!, v));
  const cluePatch = (v: Partial<typeof c>) => change((m) => Object.assign(m.clues[ci]!, v));
  const placePatch = (v: Partial<typeof p>) => change((m) => Object.assign(m.places[pi]!, v));
  const imageRows = caseImages(project).map((a) => ({
    id: caseImageId(a),
    name: String(a.displayName || a.name || caseImageId(a)),
  }));
  const imageField = (kind: string, row: { id: string; image: string }, apply: (value: string) => void) => (
    <>
      <Select label="舞台图片" value={row.image} rows={imageRows} empty="使用默认舞台" onChange={apply} />
      {hints[kind + '/' + row.id] && (
        <small>来源作品使用了「{hints[kind + '/' + row.id]}」，可在本作品中重新选择。</small>
      )}
    </>
  );
  const lines = round.lines.map((x, i) => ({ id: x.id, name: i + 1 + ' · ' + (x.text || '待填写') }));
  const selectRound = (id: string) => {
    selRound(id);
    selLine('');
  };
  const load = (v: ReturnType<typeof importCase>) => {
    set(v.recipe);
    setHints(Object.fromEntries(v.bindings.map((b) => [b.slot, b.name])));
    selPlace('');
    selClue('');
    selRound('');
    selLine('');
    selTest('');
    setVerified(false);
    setDirty(true);
    setReplacement(null);
    warn('');
  };
  const replace = (v: ReturnType<typeof importCase>) => {
    if (dirty || existing) setReplacement(v);
    else load(v);
  };
  const download = () => {
    const issue = caseProblem(r);
    if (issue) {
      warn(issue);
      return;
    }
    const contents = portableCase(r, project);
    const url = URL.createObjectURL(new Blob([JSON.stringify(contents, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = r.title + '.玩法.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const apply = (presentPlaceId?: string) => {
    const problem = caseProblem(r) || bindingProblem(r, project);
    if (problem) warn(problem);
    else onApply(r, makeEntry, presentPlaceId);
  };
  const verdict = caseVerdict(r, round, l, test.id, verified);
  const inUse = r.rounds
    .flatMap((q) => q.lines)
    .find((v) => v.solutions.includes(c.id) || v.rejections.some((x) => x.clue === c.id));
  const accessEntries = investigationTargets(r);
  const ruleUses = accessEntries.filter(t=>t.rule?.requires.some(q=>q.clue===c.id));
  function accessButton(kind:Exclude<AccessTarget['kind'], 'route'>,id:string,label:string) {
    const subject=accessEntries.find(t=>t.kind===kind&&t.id===id);
    return <button type="button" aria-haspopup="dialog" onClick={()=>setAccessTarget({kind,id})}>{label} · {subject?.rule ? subject.rule.requires.length+' 项' : '无前置线索'}</button>;
  }
  return (
    <WorkspaceDialog
      title="调查与推理玩法"
      className="testimony-chapter-dialog case-workbench"
      onClose={() => (dirty ? askDiscard(true) : onClose())}
    >
      <nav className="testimony-tabs" aria-label="玩法设置">
        {tabs.map((name, i) => (
          <button type="button" key={name} aria-pressed={tab === i} onClick={() => setTab(i)}>
            {name}
          </button>
        ))}
      </nav>
      <div className="testimony-body" key={tab}>
        {tab === 0 && (
          <>
            <Field
              label="玩法名称"
              value={r.title}
              onChange={(v) =>
                change((m) => {
                  m.title = v;
                })
              }
            />
            <section>
              <h3>从样章开始</h3>
              <div className="case-actions">
                {['钟楼邮局', '泵站停机诊断'].map((s, i) => (
                  <button key={s} onClick={() => replace({ recipe: caseExample(!!i), bindings: [] })}>
                    {s}
                  </button>
                ))}
              </div>
            </section>
            {project.chapters.some((ch) => ch.id.startsWith('chapter_case_')) && (
              <section>
                <h3>取用已有单轮盘问</h3>
                <small>复制证词、追问、证物、匹配和结局。原章节的手工演出可继续在写作区编辑。</small>
                <div className="case-actions">
                  {project.chapters
                    .filter((ch) => ch.id.startsWith('chapter_case_'))
                    .map((ch) => (
                      <button
                        key={ch.id}
                        onClick={() => {
                          try {
                            replace({ recipe: readSingleTestimony(project, ch), bindings: [] });
                          } catch (e) {
                            warn(e instanceof Error ? e.message : String(e));
                          }
                        }}
                      >
                        取用《{ch.title}》
                      </button>
                    ))}
                </div>
              </section>
            )}
            <section>
              <h3>跨作品复用</h3>
              <div className="case-actions">
                <button onClick={download}>导出玩法配方</button>
                <button onClick={() => file.current?.click()}>导入玩法配方</button>
              </div>
              <input
                ref={file}
                hidden
                aria-label="玩法配方文件"
                type="file"
                accept=".json,application/json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  const n = ++latestFile.current;
                  try {
                    const value = importCase(await f.text());
                    if (n === latestFile.current) replace(value);
                  } catch (reason) {
                    warn(reason instanceof SyntaxError ? '文件不是有效的 JSON。' : String(reason));
                  }
                }}
              />
              <small>配方携带地点、线索、轮次与文案。导入后可重新选择本作品的图片、完成变量和剧情出口。</small>
            </section>
            {replacement && (
              <div className="case-confirm" role="group">
                <span>用《{replacement.recipe.title}》替换当前草稿？</span>
                <button onClick={() => setReplacement(null)}>保留草稿</button>
                <button onClick={() => load(replacement)}>载入配方</button>
              </div>
            )}
            <details>
              <summary>玩法外观与提示</summary>
              <section>
                <label>
                  调查入口展示
                  <select aria-label="调查入口展示" value={r.look.investigationLayout ?? 'both'}
                    onChange={(event) => {
                      const layout = event.target.value;
                      if (isInvestigationLayout(layout)) change((draft) => { draft.look.investigationLayout = layout; });
                    }}>
                    <option value="both">地图与列表</option>
                    <option value="stage">舞台调查优先</option>
                    <option value="scan">扫描发现</option>
                    <option value="dialog">弹窗调查</option>
                    <option value="list">文字列表</option>
                  </select>
                </label>
                <small>舞台调查优先会显示已定位的热点。扫描发现会隐藏未调查的热点。弹窗调查把扫描图收进独立窗口，按钮文字可按地点填写。地图不可用时显示所有动作。</small>
                <Check label="在现场显示换地点按钮" checked={!!r.look.locationMenu}
                  onChange={enabled => change(draft => {
                    if (enabled) draft.look.locationMenu = { label: '换地点' };
                    else delete draft.look.locationMenu;
                  })} />
                {r.look.locationMenu && <>
                  <label>
                    换地点按钮文字
                    <input aria-label="换地点按钮文字" value={r.look.locationMenu.label} maxLength={48}
                      onChange={event => change(draft => { draft.look.locationMenu = { label: event.target.value }; })} />
                  </label>
                  <small>可在「调查地点 → 移动路线」配置直达目的地和总览入口。目的地仍沿用各自的进入条件。</small>
                </>}
                <div className="case-actions">
                  <button type="button" aria-haspopup="dialog" onClick={() => setMenuAppearanceOpen(true)}>现场菜单外观</button>
                </div>
                <Check
                  label="使用本玩法配色"
                  checked={r.look.custom}
                  onChange={(v) =>
                    change((m) => {
                      m.look.custom = v;
                    })
                  }
                />
                {r.look.custom && (
                  <div className="case-actions">
                    {(
                      [
                        ['panel', '面板'],
                        ['ink', '文字'],
                        ['accent', '强调'],
                      ] as const
                    ).map(([k, label]) => (
                      <label key={k}>
                        {label}
                        <input
                          type="color"
                          value={r.look[k]}
                          onChange={(e) => {
                            const color = e.target.value;
                            change((m) => {
                              m.look[k] = color;
                            });
                          }}
                        />
                      </label>
                    ))}
                  </div>
                )}
                <Check
                  label="宽屏选项双列"
                  checked={r.look.columns}
                  onChange={(v) =>
                    change((m) => {
                      m.look.columns = v;
                    })
                  }
                />
                <Check label="横向翻证词" checked={!!r.look.testimonyNavigation}
                  onChange={enabled => change(draft => {
                    if (enabled) draft.look.testimonyNavigation = { previous: '上一句', next: '下一句' };
                    else delete draft.look.testimonyNavigation;
                  })} />
                {r.look.testimonyNavigation && <div className="case-actions">
                  {(['previous', 'next'] as const).map(direction => <Field key={direction}
                    label={direction === 'previous' ? '向前按钮文字' : '向后按钮文字'}
                    value={r.look.testimonyNavigation![direction]}
                    onChange={value => change(draft => { draft.look.testimonyNavigation![direction] = value; })} />)}
                  <small>点击按钮或按方向键切换同轮已解锁陈述，按列表顺序翻阅。</small>
                </div>}
                <Check label="在证物详情中并排展示插画和记录" checked={r.look.evidenceCard === true}
                  onChange={v => change(m => { m.look.evidenceCard = v; })} />
                <Check
                  label="显示当前轮次、核对的陈述和剩余机会"
                  checked={r.look.context}
                  onChange={(v) =>
                    change((m) => {
                      m.look.context = v;
                    })
                  }
                />
                {r.look.custom && (
                  <figure className="case-look-preview" data-columns={r.look.columns}
                    style={{ backgroundColor:r.look.panel, color:r.look.ink, borderColor:r.look.accent }}>
                    <figcaption>配色预览</figcaption>
                    {r.look.context && <small>{round.name}{r.chances ? ' · 剩余 '+r.chances+' 次' : ''}</small>}
                    <strong>{l.text}</strong>
                    <div><span style={{borderColor:r.look.accent}}>{r.labels.press}</span><span>{r.labels.list}</span></div>
                  </figure>
                )}
              </section>
            </details>
            <details>
              <summary>玩家界面文案</summary>
              <section>
                {(Object.keys(names) as (keyof typeof names)[]).map((k) => (
                  <Field
                    key={k}
                    label={names[k]}
                    value={r.labels[k]}
                    onChange={(v) =>
                      change((m) => {
                        m.labels[k] = v;
                      })
                    }
                  />
                ))}
              </section>
            </details>
          </>
        )}
        {tab === 1 && (
          <>
            <div className="testimony-row">
              <Select label="当前地点" rows={r.places} value={p.id} onChange={selPlace} />
              <button
                onClick={() => {
                  const v = newPlace();
                  change((m) => m.places.push(v));
                  selPlace(v.id);
                }}
              >
                添加地点
              </button>
            </div>
            <section>
              <Field label="地点名称" value={p.name} onChange={(name) => placePatch({ name })} />
              <Field
                long
                label="调查时的描述"
                value={p.description}
                onChange={(description) => placePatch({ description })}
              />
              {imageField('place', p, (image) => placePatch({ image }))}
              {r.look.investigationLayout === 'dialog' && <label>
                调查按钮文字
                <input aria-label="调查按钮文字" value={p.investigationButton ?? ''} maxLength={48} placeholder="查看现场"
                  onChange={event => placePatch({ investigationButton: event.target.value })} />
                <small>留空时显示「查看现场」。地点有图片和已布置的调查点时才显示按钮。</small>
              </label>}
              <div className="case-actions">
              {accessButton('place',p.id,'进入条件')}
              <button type="button" aria-haspopup="dialog" disabled={!investigationActions(p.id,r.clues).length} onClick={() => setPointsOpen(true)}>布置现场调查点</button>
              <button type="button" aria-haspopup="dialog" onClick={() => setConversationOpen(true)}>
                现场交谈{p.conversation?.topics.length ? ' · ' + p.conversation.topics.length + ' 个话题' : ''}
              </button>
              {r.look.locationMenu && <button type="button" aria-haspopup="dialog" onClick={() => setConnectionsOpen(true)}>
                移动路线{p.connections ? ' · ' + p.connections.direct.length + ' 个直达' : ''}
              </button>}
              {r.look.locationMenu && <button type="button" aria-haspopup="dialog" onClick={() => setMoveItemOpen(true)}>目的地卡片</button>}
              </div>
              <Check label="启用现场出示" checked={p.presentation === true} onChange={enabled =>
                change(draft => {
                  const place = draft.places[pi]!;
                  if (enabled) place.presentation = true;
                  else delete place.presentation;
                })} />
              {p.presentation && <div className="case-actions">
                <button type="button" aria-haspopup="dialog" onClick={() => apply(p.id)}>应用并配置出示规则</button>
                <small>配置道具命令后，玩家可以从现场操作区出示道具。</small>
              </div>}
              <Order
                length={r.places.length}
                index={pi}
                move={(n) => {
                  selPlace(p.id);
                  change((m) => shift(m.places, pi, n));
                }}
                remove={() =>
                  change((m) => {
                    const removed = m.places[pi]!.id;
                    m.places.splice(pi, 1);
                    for (const place of m.places) {
                      if (place.connections) place.connections.direct = place.connections.direct.filter(id => id !== removed);
                      if (place.routeRules) {
                        place.routeRules = place.routeRules.filter(row => row.destination !== removed);
                        if (!place.routeRules.length) delete place.routeRules;
                      }
                    }
                  })
                }
                reason={
                  r.clues.some((v) => v.place === p.id || v.updatePlace === p.id)
                    ? '有线索使用此地点，移除前请更换调查地点。'
                    : ''
                }
              />
            </section>
            <section>
              <h3>可调查的对象</h3>
              {r.clues
                .filter((x) => x.place === p.id || x.updatePlace === p.id)
                .map((x) => (
                  <button
                    key={x.id}
                    onClick={() => {
                      selClue(x.id);
                      setTab(2);
                    }}
                  >
                    {x.name} · {x.place === p.id ? x.inspect : x.updateInspect}
                  </button>
                ))}
              <button
                onClick={() => {
                  const n = { ...newClue(), place: p.id };
                  change((m) => m.clues.push(n));
                  selClue(n.id);
                  setTab(2);
                }}
              >
                在此添加线索
              </button>
            </section>
          </>
        )}
        {tab === 2 && (
          <>
            <div className="testimony-row">
              <Select label="当前线索" rows={r.clues} value={c.id} onChange={selClue} />
              <button
                onClick={() => {
                  const v = newClue();
                  change((m) => m.clues.push(v));
                  selClue(v.id);
                }}
              >
                添加线索
              </button>
            </div>
            <section>
              <Field label="线索名称" value={c.name} onChange={(name) => cluePatch({ name })} />
              <Field long label="初始详情" value={c.detail} onChange={(detail) => cluePatch({ detail })} />
              {imageField('clue', c, (image) => cluePatch({ image }))}
              <Select
                label="取得地点"
                value={c.place}
                rows={r.places}
                empty="开场持有"
                onChange={place => change(m => { m.clues[ci]!.place = place; delete m.clues[ci]!.findPoint; if(!place)delete m.clues[ci]!.findAccess; })}
              />
              {c.place && (
                <Field label="调查动作" value={c.inspect} onChange={(inspect) => cluePatch({ inspect })} />
              )}
              {c.place && accessButton('find',c.id,'取得条件')}
              <Check
                label="取得后才能开始盘问或诊断"
                checked={c.required}
                onChange={(required) => cluePatch({ required })}
              />
            </section>
            <section>
              <Select
                label="核实地点"
                value={c.updatePlace}
                rows={r.places}
                empty="无需更新"
                onChange={updatePlace => {
                  const dependent=ruleUses.find(t=>t.rule!.requires.some(q=>q.clue===c.id && q.state==='verified'));
                  if(!updatePlace && dependent){warn(dependent.label+'需要这件线索已核实，请先修改对应条件。');return;}
                  change(m => { m.clues[ci]!.updatePlace = updatePlace; delete m.clues[ci]!.updatePoint; if(!updatePlace)delete m.clues[ci]!.updateAccess; });
                }}
              />
              {c.updatePlace && (
                <>
                  <Field
                    label="核实动作"
                    value={c.updateInspect}
                    onChange={(updateInspect) => cluePatch({ updateInspect })}
                  />
                  <Field
                    long
                    label="核实后详情"
                    value={c.updated}
                    onChange={(updated) => cluePatch({ updated })}
                  />
                  {accessButton('update',c.id,'核实条件')}
                </>
              )}
              <Order
                length={r.clues.length}
                index={ci}
                move={(n) => {
                  selClue(c.id);
                  change((m) => shift(m.clues, ci, n));
                }}
                remove={() =>
                  change((m) => {
                    m.clues.splice(ci, 1);
                  })
                }
                reason={ruleUses.length ? ruleUses[0]!.label+'的解锁条件使用了这件线索。' : inUse ? '判定中使用了这件线索，移除前请先解除对应关系。' : ''}
              />
            </section>
          </>
        )}
        {tab === 3 && (
          <>
            <div className="testimony-row">
              <Select label="当前轮次" value={round.id} rows={r.rounds} onChange={selectRound} />
              <button
                onClick={() => {
                  const v = newRound();
                  change((m) => m.rounds.push(v));
                  selectRound(v.id);
                }}
              >
                添加轮次
              </button>
            </div>
            <details key={round.id}>
              <summary>轮次设置 · {round.name}</summary>
              <section>
                <Field label="轮次名称" value={round.name} onChange={(name) => roundPatch({ name })} />
                <Field label="本轮目标" value={round.goal} onChange={(goal) => roundPatch({ goal })} />
                <Field
                  long
                  label="通过反馈"
                  value={round.success}
                  onChange={(success) => roundPatch({ success })}
                />
                {imageField('round', round, (image) => roundPatch({ image }))}
                <Order
                  index={ri}
                  length={r.rounds.length}
                  move={(n) => {
                    selRound(round.id);
                    change((m) => shift(m.rounds, ri, n));
                  }}
                  remove={() =>
                    change((m) => {
                      m.rounds.splice(ri, 1);
                    })
                  }
                />
              </section>
            </details>
            <div className="testimony-row">
              <Select label="当前陈述" value={l.id} rows={lines} onChange={selLine} />
              <button
                onClick={() => {
                  const v = newLine();
                  change((m) => m.rounds[ri]!.lines.push(v));
                  selLine(v.id);
                }}
              >
                添加陈述
              </button>
            </div>
            <section>
              <h3>陈述与追问</h3>
              <Field label="陈述正文" value={l.text} onChange={(text) => linePatch({ text })} />
              <Field label="追问回应" value={l.press} onChange={(press) => linePatch({ press })} />
              <Field
                label="追问后的修订（可选）"
                value={l.revised}
                onChange={(revised) => linePatch({ revised })}
              />
              <Select
                label="追问哪句后解锁"
                value={l.after}
                rows={lines.filter((x) => x.id !== l.id)}
                empty="本轮开始时显示"
                onChange={(after) => linePatch({ after })}
              />
              <Order
                index={li}
                length={lines.length}
                move={(n) => {
                  selLine(l.id);
                  change((m) => shift(m.rounds[ri]!.lines, li, n));
                }}
                remove={() =>
                  change((m) => {
                    m.rounds[ri]!.lines.splice(li, 1);
                  })
                }
                reason={round.lines.some((x) => x.after === l.id) ? '其他陈述依赖本句的追问。' : ''}
              />
            </section>
            <section>
              <h3>出示判定</h3>
              {r.clues.map((x) => {
                const pass = l.solutions.includes(x.id);
                return (
                  <div className="case-rule" key={x.id}>
                    <Check
                      label={x.name + '可通过'}
                      checked={pass}
                      onChange={(yes) =>
                        linePatch({
                          solutions: yes ? [...l.solutions, x.id] : l.solutions.filter((id) => id !== x.id),
                          updatedOnly: l.updatedOnly.filter((id) => id !== x.id),
                          rejections: l.rejections.filter((a) => a.clue !== x.id),
                        })
                      }
                    />
                    {pass && x.updatePlace && (
                      <Check
                        label="需要先核实"
                        checked={l.updatedOnly.includes(x.id)}
                        onChange={(yes) =>
                          linePatch({
                            updatedOnly: yes
                              ? [...l.updatedOnly, x.id]
                              : l.updatedOnly.filter((id) => id !== x.id),
                          })
                        }
                      />
                    )}
                    {!pass && (
                      <Field
                        label={x.name + '专属驳回（可选）'}
                        value={l.rejections.find((a) => a.clue === x.id)?.text || ''}
                        onChange={(text) =>
                          linePatch({
                            rejections: [
                              ...l.rejections.filter((a) => a.clue !== x.id),
                              ...(text ? [{ clue: x.id, text }] : []),
                            ],
                          })
                        }
                      />
                    )}
                  </div>
                );
              })}
            </section>
          </>
        )}
        {tab === 4 && (
          <>
            <section>
              <h3>试判组合</h3>
              <Select label="试判轮次" value={round.id} rows={r.rounds} onChange={selectRound} />
              <Select label="试判陈述" value={l.id} rows={lines} onChange={selLine} />
              <Select label="出示线索" value={test.id} rows={r.clues} onChange={selTest} />
              {test.updatePlace && <Check label="模拟已核实" checked={verified} onChange={setVerified} />}
              <output className="case-verdict" data-pass={verdict.pass}>
                <strong>{verdict.pass ? '通过' : '驳回'}</strong> {verdict.text}
              </output>
            </section>
            <section>
              <Select
                label="每轮失误机会"
                value={String(r.chances)}
                rows={Array.from({ length: 10 }, (_, i) => ({ id: String(i), name: i ? i + ' 次' : '不限次数' }))}
                onChange={(s) =>
                  change((m) => {
                    m.chances = Number(s);
                  })
                }
              />
              <Field
                label="默认失误反馈"
                value={r.wrong}
                onChange={(v) =>
                  change((m) => {
                    m.wrong = v;
                  })
                }
              />
              <Select
                label="完成时设为真的变量"
                value={r.result}
                rows={caseVariables(project).map((v) => ({ id: String(v.id), name: String(v.name) }))}
                empty="无需写入"
                onChange={(v) =>
                  change((m) => {
                    m.result = v;
                  })
                }
              />
              {hints.result && <small>原变量为「{hints.result}」。</small>}
              <Select
                label="成功后的剧情"
                value={r.exit}
                rows={project.scenes
                  .filter(
                    (s) =>
                      !existing ||
                      !project.chapters
                        .find((c) => c.scenePaths.includes('scenes/' + entry + '.json'))
                        ?.scenePaths.includes('scenes/' + s.id + '.json'),
                  )
                  .map((s) => ({ id: s.id, name: s.title }))}
                empty="显示本玩法结局"
                onChange={(v) =>
                  change((m) => {
                    m.exit = v;
                  })
                }
              />
              {hints.exit && <small>原出口为「{hints.exit}」。</small>}
              {isEntry ? (
                <small>当前为游戏开场</small>
              ) : (
                <Check
                  label="设为游戏开场"
                  checked={makeEntry}
                  onChange={(v) => {
                    setEntry(v);
                    setDirty(true);
                  }}
                />
              )}
            </section>
          </>
        )}
      </div>
      {(issue || error) && (
        <p className="case-error" role="alert">
          {issue || error}
        </p>
      )}
      <footer className="testimony-footer">
        {discard ? (
          <>
            <span>放弃本次修改？</span>
            <button onClick={() => askDiscard(false)}>继续填写</button>
            <button onClick={onClose}>放弃草稿</button>
          </>
        ) : (
          <>
            <small>
              {r.places.length} 个地点 · {r.clues.length} 件线索 · {r.rounds.length} 轮
            </small>
            <button className="studio-primary" onClick={() => apply()}>
              应用到作品
            </button>
          </>
        )}
      </footer>
      {accessTarget && <InvestigationAccessDialog recipe={r} target={accessTarget} onClose={()=>setAccessTarget(null)} onApply={rule=>{
        change(m=>setInvestigationRule(m,accessTarget,rule));setAccessTarget(null);
      }}/>}
      {conversationOpen && <CaseConversationDialog place={p} recipe={r} project={project} hints={hints}
        onClose={() => setConversationOpen(false)} onApply={conversation => {
          change(draft => {
            const place = draft.places[pi]!;
            if (conversation) place.conversation = conversation;
            else delete place.conversation;
          });
          setConversationOpen(false);
        }} />}
      {menuAppearanceOpen && <CaseLocationMenuAppearanceDialog recipe={r}
        onClose={() => setMenuAppearanceOpen(false)} onApply={appearance => {
          change(draft => {
            if (appearance) draft.look.locationPanels = appearance;
            else delete draft.look.locationPanels;
          });
          setMenuAppearanceOpen(false);
        }} />}
      {moveItemOpen && <CaseMenuItemAppearanceDialog kind="move" label={p.name} look={r.look} value={p.moveItem}
        onClose={() => setMoveItemOpen(false)} onApply={value => {
          change(draft => {
            const place = draft.places[pi]!;
            if (value) place.moveItem = value;
            else delete place.moveItem;
          });
          setMoveItemOpen(false);
        }} />}
      {connectionsOpen && <CaseLocationConnectionsDialog place={p} recipe={r}
        onClose={() => setConnectionsOpen(false)} onApply={(connections, rules) => {
          change(draft => {
            const place = draft.places[pi]!;
            if (connections) place.connections = connections;
            else delete place.connections;
            if (rules.length) place.routeRules = rules;
            else delete place.routeRules;
          });
          setConnectionsOpen(false);
        }} />}
      {pointsOpen && <InvestigationPointDialog project={project} rewardFor={actionId=>{
        const scene = entry.replace(/_entry$/u, '_place_' + p.id);
        const choice = project.scripts[scene]?.statements.find(s=>s.kind==='choice' && s.id==='step_'+scene.slice('scene_play_'.length)+'_menu');
        const option = 'option_' + String(choice?.id).slice(5) + '_' + actionId;
        if (!choice || !Array.isArray(choice.options) || !choice.options.some(o=>o && typeof o==='object' && !Array.isArray(o) && o.id===option)) return;
        return () => onPointReward(scene, String(choice.id), option);
      }} place={p} clues={r.clues} hints={hints} multiView={r.look.investigationLayout === 'dialog'}
        onClose={()=>setPointsOpen(false)} onApply={(points, views, panorama)=>{
        change(m=>{
          const place = m.places[pi]!;
          if (views.length) place.investigationViews = views;
          else delete place.investigationViews;
          if (panorama) place.investigationPanorama = panorama;
          else delete place.investigationPanorama;
          for (const row of points) {
            const clue = m.clues.find(value => value.id === row.clueId)!;
            if (row.point) clue[row.field] = row.point;
            else delete clue[row.field];
          }
        });
        setPointsOpen(false);
      }}/>}
    </WorkspaceDialog>
  );
}
