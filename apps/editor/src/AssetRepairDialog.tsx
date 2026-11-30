import { useState, type ReactNode } from "react";
import { AssetUsageBrowser } from "./AssetUsageList";
import type { AssetUsageTarget, ProjectAssetUsage } from "./project-asset-usages";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function AssetRepairDialog({ usages, jumpBlocked, historyActions, onOpenUsage, onClose }: {
  usages: readonly ProjectAssetUsage[];
  jumpBlocked: boolean;
  historyActions: ReactNode;
  onOpenUsage: (target: AssetUsageTarget, assetId: string) => void;
  onClose: () => void;
}) {
  const [showHelp, setShowHelp] = useState(false);
  const missingAssetCount = new Set(usages.map(usage => usage.assetId)).size;

  return <>
    <WorkspaceDialog title="素材引用与恢复" className="asset-vault-tool-dialog asset-repair-dialog" onClose={onClose}>
      <div className="asset-repair-summary" data-missing={missingAssetCount > 0}>
        <strong role="status">{missingAssetCount > 0 ? `${usages.length} 处缺失引用 · ${missingAssetCount} 个素材` : "未发现缺失引用"}</strong>
        <button type="button" onClick={() => setShowHelp(true)}>恢复说明</button>
      </div>
      {jumpBlocked && missingAssetCount > 0 && <p className="asset-usage-blocked" role="status">跳转前请先保存或放弃正在编辑的内容。</p>}
      <AssetUsageBrowser usages={usages} missing disabled={jumpBlocked} onOpen={onOpenUsage} footerActions={historyActions} />
    </WorkspaceDialog>
    {showHelp && <WorkspaceDialog title="恢复说明" closeLabel="返回" className="asset-repair-help" onClose={() => setShowHelp(false)}>
      <dl>
        <dt>资源更新</dt>
        <dd>改名只改变显示名称。替换源文件会保留素材 ID，并更新所有引用位置。</dd>
        <dt>撤销与重做</dt>
        <dd>本窗口可撤销或重做最近一次资源更新。剧情引用使用脚本编辑器的撤销。关闭工程后请从备份恢复。</dd>
        <dt>缺失引用的检查范围</dt>
        <dd>检查已提交的演出、游戏外观、发布图标、附加内容和语言绑定。在「文件信息与维护」检查源文件是否可读。</dd>
      </dl>
    </WorkspaceDialog>}
  </>;
}
