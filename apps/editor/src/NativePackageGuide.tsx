import { useEffect, useState } from 'react';
import { WorkspaceDialog } from './WorkspaceDialog';

const kit = './downloads/world-game-packager-win-x64.zip';

export function NativePackageGuide({ onClose, onChooseHtml }: { onClose: () => void; onChooseHtml?: () => void }) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(kit, { method: 'HEAD', signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setAvailable(response.ok && /zip|octet-stream/i.test(response.headers.get('content-type') ?? ''));
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  return <WorkspaceDialog title="制作 Windows 或 Android 游戏" className="publication-dialog" onClose={onClose}>
    <ol className="web-release-checklist">
      <li>在「导出方式」选择「单文件 HTML」，生成并下载游戏。</li>
      <li>在 Windows 电脑上完整解压 WorLd 游戏打包器，双击 <code>build-native-game.cmd</code>，选择刚下载的 HTML。源码版也可从项目根目录打开该工具。</li>
      <li><strong>Windows</strong> 生成便携文件夹。将整个文件夹压缩给玩家，解压后双击 WorLdPlayer.exe。</li>
      <li><strong>Android</strong> 生成可安装的 APK。打包电脑需要 JDK 17+ 和 Android SDK。首次试用可选本机试玩签名，正式分发可选择自己的发行密钥库。</li>
    </ol>
    <footer className="release-reference-actions">
      {available && <a href={kit} download>下载 Windows 打包器</a>}
      {onChooseHtml && <button type="button" className="studio-primary" onClick={onChooseHtml}>使用单文件 HTML</button>}
    </footer>
  </WorkspaceDialog>;
}
