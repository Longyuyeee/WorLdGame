import { useEffect, useRef } from 'react';
import type { ProjectImportPhase } from './project-archive-import-protocol';
import { StudioIcon } from './studio-icon';
import './styles/project-library.css';

export function ProjectOpenFeedback({ title, phase, error, busy, onCancel, onRetry, onImport, onDirectory, onDismiss }: {
  title: string; phase: ProjectImportPhase | null; error: string | null; busy: boolean;
  onCancel(): void; onRetry(): void; onImport(): void; onDirectory?: (() => void) | undefined; onDismiss(): void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (error) heading.current?.focus(); }, [error, title]);
  const protectedWrite = phase === 'writing' || phase === 'opening';
  const index = phase === 'reading' ? 0 : phase === 'checking' || phase === 'choosing' ? 1 : 2;
  return <section className={`home-open-feedback ${error ? 'is-error' : ''}`} role={error ? 'alert' : 'status'} aria-label={error ? `无法打开：${title}` : `正在打开：${title}`}>
    <span className="home-open-feedback__icon"><StudioIcon name={error ? 'folder' : 'story'} /></span><div className="home-open-feedback__body">
      <h2 ref={heading} tabIndex={-1}>{error ? '暂时无法打开' : '正在打开'} · {title}</h2>
      {error ? <><p>这次未能完成工程读取或核对。工程入口仍在列表中，可以重试，或选择原工程 ZIP／制作交付包继续。</p><details><summary>查看具体原因</summary><p>{error}</p></details></> : <>
        <ol aria-label="工程打开步骤">{['读取工程', '核对身份与素材', '准备场景与演出'].map((step, i) => <li key={step} aria-current={index === i ? 'step' : undefined} data-complete={i < index}><span>{i < index ? '✓' : i + 1}</span>{step}</li>)}</ol>
        <p>{phase === 'choosing' ? '请在打开方式窗口中选择如何继续。' : phase === 'writing' ? '正在保存独立工程与素材，请等写入完成。' : phase === 'opening' ? '正在登记本机入口并进入编辑器。' : phase === 'compiling' ? '正在整理故事、场景和演出。大工程可能需要一些时间。' : '正在读取并核对所选工程。'}</p>
        <small>{protectedWrite ? '本机写入已经开始，完成后会自动进入。' : '可以返回项目列表；取消后迟到的结果不会打开工程。'}</small>
      </>}
      <div className="home-open-feedback__actions">{error ? <>
        <button type="button" className="is-primary" disabled={busy} onClick={onRetry}>重试打开</button>
        {onDirectory && <button type="button" disabled={busy} onClick={onDirectory}>重新选择目录</button>}
        <button type="button" disabled={busy} onClick={onImport}>改用工程 ZIP</button><button type="button" disabled={busy} onClick={onDismiss}>返回项目列表</button>
      </> : <button type="button" disabled={protectedWrite} onClick={onCancel}>返回项目列表</button>}</div>
    </div>
  </section>;
}
