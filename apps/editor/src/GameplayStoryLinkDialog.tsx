import { useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { WorkspaceDialog } from './WorkspaceDialog';
import { caseImageId, caseImages } from './interactive-case';
import {
  availableSteps,
  chapterRecipe,
  savedStoryLinks,
  stepCaption,
  storyOptions,
  storyScenes,
  type LinkChange,
  type MissRoute,
  type StoryLink,
} from './gameplay-story-links';
import './styles/testimony-chapter.css';

interface Props {
  project: CanonicalProject;
  initialChapterId: string;
  initialSceneId: string;
  initialStepId?: string | undefined;
  error: string | null;
  onClose: () => void;
  onUndo: () => void;
  onCommit: (chapterId: string, change: LinkChange) => boolean;
}
export function GameplayStoryLinkDialog({
  project,
  initialChapterId,
  initialSceneId,
  initialStepId,
  error,
  onClose,
  onCommit,
  onUndo,
}: Props) {
  const cases = project.chapters.filter((ch) => !!chapterRecipe(ch)),
    ordinary = storyScenes(project);
  const [chapterId, setChapter] = useState(initialChapterId || cases[0]?.id || '');
  const [sceneId, setScene] = useState(ordinary.find((s) => s.id === initialSceneId)?.id || ordinary[0]?.id || '');
  const [stepId, setStep] = useState(initialStepId || ''),
    [branch, setBranch] = useState(false),
    [optionId, setOption] = useState('');
  const [miss, setMiss] = useState<MissRoute>('retry'),
    [failure, setFailure] = useState(''),
    [bg, setBg] = useState('');
  const [tab, setTab] = useState<'form' | 'list'>('form'),
    [editing, setEditing] = useState(''),
    [removing, setRemoving] = useState('');
  const [notice, setNotice] = useState(''),
    [canUndo, setCanUndo] = useState(false);
  const chapter = cases.find((c) => c.id === chapterId),
    source = chapter && chapterRecipe(chapter);
  let links: StoryLink[] = [],
    recordError = '';
  try {
    if (source) links = savedStoryLinks(source);
  } catch (reason) {
    recordError = reason instanceof Error ? reason.message : String(reason);
  }
  const scene = ordinary.find((s) => s.id === sceneId);
  const steps = availableSteps(project, sceneId, branch),
    step = steps.find((s) => s.id === stepId) || (!editing ? steps[0] : undefined);
  const options = storyOptions(step),
    option = options.find((o) => o.id === optionId) || (!editing ? options[0] : undefined);
  const current = links.find((l) => l.id === editing);
  const effectiveMiss = source?.chances === 0 ? 'retry' : miss;
  const originalTarget = current?.originalTarget || String(option?.targetSceneId ?? '');
  const title = (id: string) => project.scenes.find((s) => s.id === id)?.title || '场景已移除';
  const chosen = !!scene && !!step && (!branch || !!option);
  const duplicate =
    !editing &&
    links.some((l) => l.sceneId === sceneId && l.stepId === step?.id && l.optionId === (branch ? option?.id : ''));
  const occupied = !editing && branch && String(option?.targetSceneId).startsWith('scene_storylink_');
  const available =
    !!source && !recordError && chosen && !duplicate && !occupied && (effectiveMiss !== 'scene' || !!failure);
  const originalLabel = branch ? String(option?.label || '请选择分支选项') : stepCaption(step);
  const returnLabel = branch ? title(originalTarget) : originalLabel;
  const reset = () => {
    setEditing('');
    setRemoving('');
    setNotice('');
    setMiss('retry');
    setFailure('');
    setBg('');
  };
  const selectChapter = (id: string) => {
    reset();
    setCanUndo(false);
    setChapter(id);
  };
  const edit = (link: StoryLink) => {
    setEditing(link.id);
    setRemoving('');
    setScene(link.sceneId);
    setStep(link.stepId);
    setBranch(!!link.optionId);
    setOption(link.optionId);
    setMiss(link.miss);
    setFailure(link.failureSceneId);
    setBg(link.backdrop);
    setNotice('');
    setTab('form');
  };
  const submit = () => {
    if (!available || !step) return;
    const settings = {
      sceneId,
      stepId: String(step.id),
      optionId: branch ? String(option!.id) : '',
      miss: effectiveMiss,
      failureSceneId: effectiveMiss === 'scene' ? failure : '',
      backdrop: bg,
    };
    const ok = onCommit(
      chapterId,
      editing
        ? { kind: 'edit', id: editing, settings }
        : { kind: 'add', id: crypto.randomUUID().replaceAll('-', ''), settings },
    );
    if (ok) {
      reset();
      setCanUndo(true);
      setNotice(editing ? '接入规则已更新。' : '已接入剧情。');
      setTab('list');
    }
  };
  return (
    <WorkspaceDialog title="接入已有玩法" className="testimony-chapter-dialog case-story-dialog" onClose={onClose}>
      <nav className="testimony-tabs" aria-label="玩法接入">
        <button type="button" aria-pressed={tab === 'form'} onClick={() => setTab('form')}>
          {editing ? '修改接入规则' : '接入位置'}
        </button>
        <button
          type="button"
          aria-pressed={tab === 'list'}
          onClick={() => {
            setRemoving('');
            setTab('list');
          }}
        >
          已接入（{links.length}）
        </button>
      </nav>
      <div className="testimony-body">
        <label>
          玩法
          <select aria-label="玩法" value={chapterId} onChange={(e) => selectChapter(e.target.value)}>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        {tab === 'form' && (
          <>
            <div className="case-link-pair">
              <label>
                故事场景
                <select
                  aria-label="故事场景"
                  value={sceneId}
                  disabled={!!editing}
                  onChange={(e) => {
                    setScene(e.target.value);
                    setStep('');
                    setOption('');
                    setNotice('');
                  }}
                >
                  {ordinary.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                触发方式
                <select
                  aria-label="触发方式"
                  value={branch ? 'option' : 'step'}
                  disabled={!!editing}
                  onChange={(e) => {
                    setBranch(e.target.value === 'option');
                    setOption('');
                    setNotice('');
                  }}
                >
                  <option value="step">在步骤之前</option>
                  <option value="option">选择分支时</option>
                </select>
              </label>
            </div>
            <label>
              {branch ? '故事分支' : '接在哪一步之前'}
              <select
                aria-label={branch ? '故事分支' : '接在哪一步之前'}
                disabled={!!editing || !steps.length}
                value={String(step?.id ?? '')}
                onChange={(e) => {
                  setStep(e.target.value);
                  setOption('');
                }}
              >
                {!step && <option value="">{editing ? '原步骤已移除' : '此场景没有可选步骤'}</option>}
                {steps.map((s) => (
                  <option key={String(s.id)} value={String(s.id)}>
                    {String((project.scripts[sceneId]?.statements.indexOf(s) ?? 0) + 1)} · {stepCaption(s)}
                  </option>
                ))}
              </select>
            </label>
            {branch && (
              <label>
                触发选项
                <select
                  aria-label="触发选项"
                  disabled={!!editing || !options.length}
                  value={String(option?.id ?? '')}
                  onChange={(e) => setOption(e.target.value)}
                >
                  {options.map((o) => (
                    <option key={String(o.id)} value={String(o.id)}>
                      {String(o.label)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {source?.chances === 0 ? (
              <small>本玩法允许无限次尝试，通关后接回剧情。</small>
            ) : (
              <label>
                机会用尽时
                <select
                  aria-label="机会用尽时"
                  value={miss}
                  onChange={(e) => setMiss(e.target.value as MissRoute)}
                >
                  <option value="retry">重试本轮</option>
                  <option value="continue">允许结束玩法，继续原剧情</option>
                  <option value="scene">允许结束玩法，转到另一场景</option>
                </select>
              </label>
            )}
            {effectiveMiss === 'scene' && (
              <label>
                提前结束后前往
                <select aria-label="提前结束后前往" value={failure} onChange={(e) => setFailure(e.target.value)}>
                  <option value="">请选择场景</option>
                  {ordinary.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              回到剧情时的背景
              <select aria-label="回到剧情时的背景" value={bg} onChange={(e) => setBg(e.target.value)}>
                <option value="">沿用玩法结束时的背景</option>
                <option value="clear">清空背景</option>
                {caseImages(project).map((a) => (
                  <option key={caseImageId(a)} value={caseImageId(a)}>
                    {String(a.displayName || a.name || caseImageId(a))}
                  </option>
                ))}
              </select>
            </label>
            {chosen && (
              <aside className="case-link-route" aria-label="玩家路线">
                <strong>玩家路线</strong>
                <p>
                  {branch ? originalLabel : scene?.title} → {chapter?.title} → {returnLabel}
                </p>
                {effectiveMiss !== 'retry' && (
                  <small>
                    提前结束 →{' '}
                    {effectiveMiss === 'scene' ? (failure ? title(failure) : '请选择场景') : returnLabel}
                  </small>
                )}
              </aside>
            )}
            {(duplicate || occupied) && <small>这个位置已接入玩法，可在对应玩法的「已接入」中调整。</small>}
          </>
        )}
        {tab === 'list' && (
          <>
            {notice && (
              <div className="case-actions">
                <p role="status">{notice}</p>
                {canUndo && (
                  <button
                    type="button"
                    onClick={() => {
                      onUndo();
                      reset();
                      setCanUndo(false);
                      setNotice('已撤销刚才的修改。');
                    }}
                  >
                    撤销刚才的修改
                  </button>
                )}
              </div>
            )}
            {!recordError && !links.length && <p>这套玩法还没有接入故事。</p>}
            {links.map((link) => {
              const s = project.scripts[link.sceneId]?.statements.find((v) => v.id === link.stepId);
              const label = link.optionId
                ? String(storyOptions(s).find((o) => o.id === link.optionId)?.label || '原选项已移除')
                : stepCaption(s);
              return (
                <section key={link.id}>
                  <strong>
                    {title(link.sceneId)} · {label}
                  </strong>
                  <small>
                    {link.optionId ? '选择后进入' : '步骤前进入'} ·{' '}
                    {link.miss === 'retry'
                      ? '机会耗尽后重试'
                      : link.miss === 'continue'
                        ? '可提前回到原剧情'
                        : '可提前转到「' + title(link.failureSceneId) + '」'}
                  </small>
                  <div className="case-actions">
                    {removing === link.id ? (
                      <>
                        <span>解除这处接入并恢复原路线？</span>
                        <button onClick={() => setRemoving('')}>保留接入</button>
                        <button
                          onClick={() => {
                            if (onCommit(chapterId, { kind: 'remove', id: link.id })) {
                              reset();
                              setCanUndo(true);
                              setNotice('已解除接入。');
                            }
                          }}
                        >
                          确认解除
                        </button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => edit(link)}>修改规则</button>
                        <button onClick={() => setRemoving(link.id)}>解除接入</button>
                      </>
                    )}
                  </div>
                </section>
              );
            })}
          </>
        )}
        {(recordError || error) && <p role="alert">{recordError || error}</p>}
      </div>
      <footer className="testimony-footer">
        {tab === 'form' ? (
          <>
            <small>{editing ? '修改当前接入点' : '应用后可立即撤销'}</small>
            <button className="studio-primary" disabled={!available} onClick={submit}>
              {editing ? '保存接入规则' : '接入剧情'}
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                reset();
                setTab('form');
              }}
            >
              新增接入位置
            </button>
            <button className="studio-primary" onClick={onClose}>
              完成
            </button>
          </>
        )}
      </footer>
    </WorkspaceDialog>
  );
}
