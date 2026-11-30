import { CURRENT_PROJECT_SCHEMA_VERSION } from '@world-studio/project-persistence';

type Phase = 'loading' | 'migrating' | 'position' | 'readonly' | 'blocked' | 'conflict';
const copy = {
  loading: ['打开工程', '正在打开工程…', '正在读取已保存的内容，并确认本窗口可以安全编辑。'],
  migrating: ['升级工程', '正在安全升级项目格式…', '正在保留原始备份并升级旧版格式，完成后会自动进入编辑器。'],
  position: ['继续制作', '正在恢复工作位置…', '正在找回上次的页面、场景和导出选择。'],
  readonly: ['需要更新编辑器', '项目来自更新版本', '请使用更新的 WorLd Studio 打开这个工程。当前窗口不会修改工程内容。'],
  blocked: ['工程暂未打开', '项目尚未开放编辑', '未能安全打开工程。可以重试检查，或返回项目首页选择原工程或备份。'],
  conflict: ['工程编辑保护', '此项目已在另一个窗口编辑', '请先在另一个窗口保存并关闭这个工程，再回来重试。当前窗口不会强行接管。']
} as const;

export function ProjectStartupGate({ phase, detail, schemaVersion, projectTitle, onRetry, onHome }: {
  phase: Phase;
  detail?: string | undefined;
  schemaVersion?: number | undefined;
  projectTitle?: string | undefined;
  onRetry?: (() => void) | undefined;
  onHome?: (() => void) | undefined;
}) {
  const pending = phase === 'loading' || phase === 'migrating' || phase === 'position';
  const [eyebrow, title, description] = copy[phase];
  return <div className={`startup-gate${pending ? '' : ` startup-gate--${phase}`}`}>
    <div className="startup-gate__content">
      <div role={pending ? 'status' : 'alert'} aria-live={pending ? 'polite' : 'assertive'}>
        <span className={pending ? 'startup-gate__orb' : `startup-gate__lock${phase === 'readonly' ? ' startup-gate__lock--readonly' : ''}`} aria-hidden="true">{pending ? '' : phase === 'readonly' ? '◇' : '!'}</span>
        <p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p>
        {phase === 'readonly' && <p>{projectTitle ? `“${projectTitle}” · ` : ''}工程格式版本 {schemaVersion}，当前支持到 {CURRENT_PROJECT_SCHEMA_VERSION}。</p>}
      </div>
      {(onRetry || onHome) && <div className="startup-gate__actions">
        {onRetry && <button className="startup-gate__retry" onClick={onRetry}>{phase === 'readonly' ? '重新检测项目版本' : phase === 'conflict' ? '重试获取编辑权' : '重新执行安全检查'}</button>}
        {onHome && <button className="startup-gate__home" onClick={onHome}>返回项目首页</button>}
      </div>}
      {!pending && detail && <details className="startup-gate__details"><summary>查看技术详情</summary><p>{detail}</p></details>}
    </div>
  </div>;
}
