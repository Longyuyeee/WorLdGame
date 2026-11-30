import { useState } from 'react';
import type { PublicationWorkflow } from './studio-work-position';
import { StudioIcon, type StudioIconName } from './studio-icon';
import { WorkspaceDialog } from './WorkspaceDialog';

const tasks = [
  { id: 'play', title: '下载并试玩', summary: '打开游戏文件', icon: 'director', tone: 'violet' },
  { id: 'routes', title: '检查路线和存档', summary: '分支、刷新与读档', icon: 'route', tone: 'teal' },
  { id: 'source', title: '保留可编辑工程', summary: '备份制作源文件', icon: 'folder', tone: 'blue' },
  { id: 'deploy', title: '网站部署', summary: '上传文件并验证实际网址', icon: 'publish', tone: 'amber' },
] as const satisfies readonly { id: string; title: string; summary: string; icon: StudioIconName; tone: string }[];

const playInstructions = {
  html: '从导出结果下载 HTML 并用浏览器打开，也可点击「打开试玩」。',
  directory: '从导出结果下载 ZIP 并完整解压，打开 index.html 试玩。需要检查离线与更新时，按包内说明启动本地站点。',
  website: '下载「网站上传包」并完整解压，保持 index.html 与 media 等文件的位置。打开 index.html 检查普通阅读。离线和更新需在 HTTPS 或本地站点验证。此包不含本地启动助手。',
} satisfies Record<PublicationWorkflow['format'], string>;

const deploymentSteps = {
  html: ['返回「导出方式」，选择「网站上传 ZIP」。可直接生成公开文件，无需先安装 Node.js。'],
  directory: [
    '完整解压 ZIP，双击 check-deployment.cmd，选择「生成纯网站目录」。也可在「导出方式」直接选择「网站上传 ZIP」。',
    '只上传纯网站目录中的内容，最后上传 sw.js。已有网站时，用包内检查器核对最终 HTTPS 目录地址，定位漏传或混版。检查器需 Node.js 22+，无需 npm install。',
    '本地预览地址只能用于本地验证。',
  ],
  website: [
    '把解压出的公开内容直接放到网站目标目录，保留文件层级和 build-info.json，最后更新 sw.js。制作交付包、源工程、release 和 review 资料请单独保留。',
    '生成上传包无需 Node.js。把文件上传到你有权限的网站后，打开正式网址验收。此处不执行上传，不生成网址。',
    '保留同版「网页目录 ZIP」时，可用其中的检查器核对实际 HTTPS 地址。检查器需要 Node.js。',
  ],
} satisfies Record<PublicationWorkflow['format'], readonly string[]>;

export function WebReleaseGuide({ format, ready, productionReady = false }: { format: PublicationWorkflow['format']; ready: boolean; productionReady?: boolean }) {
  const [detail, setDetail] = useState<(typeof tasks)[number]['id'] | 'checks' | null>(null);
  const selected = tasks.find(task => task.id === detail);
  const closeDetail = () => setDetail(null);

  return <section className="web-release-guide" aria-label="试玩与部署说明">
    <div className="release-reference-content" role="region" aria-label="指南主题" tabIndex={0}>
      <p>{ready ? '用已生成的文件试玩，并在正式网址验收。' : '生成文件后，可按以下步骤验证和发布作品。'}</p>
      <ul className="web-release-guide__tasks">{tasks.map(task => <li key={task.id}>
        <button type="button" aria-label={task.title} aria-haspopup="dialog" onClick={() => setDetail(task.id)}>
          <span className="publication-tool__icon" data-tone={task.tone}><StudioIcon name={task.icon} /></span>
          <span><strong>{task.title}</strong><small>{task.summary}</small></span>
          <StudioIcon name="chevron" className="web-release-guide__chevron" />
        </button>
      </li>)}</ul>
    </div>
    <footer className="release-reference-actions">
      <button type="button" aria-haspopup="dialog" onClick={() => setDetail('checks')}>上线与更新前检查</button>
    </footer>

    {selected && <WorkspaceDialog title={selected.title} className="publication-dialog web-release-guide-detail" closeLabel="返回指南" onClose={closeDetail}>
      {detail === 'play' && <p>{playInstructions[format]}</p>}
      {detail === 'routes' && <p>从标题开始，走完选择和结局。中途存档、刷新、读档，检查画面、文字和声音，再用目标手机实际体验。</p>}
      {detail === 'source' && <p>{productionReady ? '下载制作交付包。源工程、游戏与交付清单来自这次保存，可在编辑器首页重新导入继续制作。' : '在「导出方式」勾选「同时生成制作交付包」后重新生成，也可在项目菜单单独导出工程 ZIP。'}游戏文件给玩家，工程文件用于继续制作和备份。</p>}
      {detail === 'deploy' && <ol className="web-release-checklist">{deploymentSteps[format].map(step => <li key={step}>{step}</li>)}</ol>}
    </WorkspaceDialog>}
    {detail === 'checks' && <WorkspaceDialog title="上线与更新前检查" className="publication-dialog web-release-guide-detail" closeLabel="返回指南" onClose={closeDetail}>
      <ul className="web-release-checklist web-release-checklist--labeled">
        <li><strong>正式网址</strong><p>在实际网址重新检查素材、各条路线、声音、保存刷新与读取。</p></li>
        <li><strong>断网重开</strong><p>离线内容就绪后，用目标浏览器断网重开，检查画面、声音及存读档。媒体失败时可联网重试或下载完整文件。</p></li>
        <li><strong>署名与许可</strong><p>在「作品信息」填写制作名单与致谢。玩家可在游戏内查看，目录包同时提供 credits.txt。核对展示资料和素材使用许可。</p></li>
        <li><strong>版本更新与旧档</strong><p>更新前，在「作品信息」打开「旧版存档兼容」核对上一版工程 ZIP。只有版本号变化且内容一致时支持旧档。若内容有变化，保留原版入口。部署时完整替换同一构建的文件。</p></li>
      </ul>
    </WorkspaceDialog>}
  </section>;
}
