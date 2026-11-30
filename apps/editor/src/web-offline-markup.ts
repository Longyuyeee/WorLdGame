const escapeHtml = (value: string) => value.replace(/[&<>"']/gu, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

export function webOfflinePanel(publicationVersion: string, size: string): string {
  return `<div id="world-publication-home" hidden>
<section id="world-publication-tools" data-world-release="__WORLD_RELEASE__" data-publication-version="${escapeHtml(publicationVersion)}" aria-label="游戏信息" data-offline-view="download">
  <p id="world-publication-version">版本 ${escapeHtml(publicationVersion)}</p>
  <details id="offline-panel"><summary>版本与离线 · <span id="offline-summary" role="status">尚未下载</span></summary>
    <nav id="offline-navigation" aria-label="版本与离线分区" hidden>
      <button id="offline-download-open" type="button" aria-pressed="true" aria-controls="offline-download">离线内容</button>
      <button id="offline-update-open" type="button" aria-pressed="false" aria-controls="offline-update-plan">更新与备份</button>
      <button id="offline-storage-open" type="button" aria-label="查看缓存与空间" aria-pressed="false" aria-controls="offline-storage" hidden>缓存空间</button>
    </nav>
    <div class="offline-status-card"><p id="offline-status" role="status">尚未下载离线内容</p><div class="offline-actions"><button id="offline-action" type="button">下载离线内容</button><button id="offline-cancel" type="button" hidden>取消下载</button></div></div>
    <section id="offline-download" aria-label="离线内容">
      <h3>把游戏留在本机</h3><p>本版完整离线内容约 <strong>${escapeHtml(size)} MiB</strong>。下载完成后，可在这个浏览器中离线打开。</p>
      <button id="offline-install" type="button" hidden>安装游戏</button>
      <details class="offline-help"><summary>安装、换机和离线说明</summary><p>安装入口由浏览器提供，也可查看菜单中的“安装/添加到主屏幕”。保留多个版本会另占空间；浏览器清理数据后需重新下载。换机请保留原版完整游戏和进度备份，本机入口不能代替完整游戏文件。</p></details>
    </section>
    <section id="offline-update-plan" aria-label="更新前准备" hidden>
      <h3>更新与备份</h3><p id="offline-version-note"></p>
      <div class="offline-versions"><div><small>当前窗口</small><strong>${escapeHtml(publicationVersion)}</strong><span>继续使用本版</span></div><div><small>本机新版</small><strong id="offline-new-version">尚未发现</strong><span id="offline-new-state">检查后显示结果</span></div></div>
      <p class="offline-note">新旧版共用存档槽位。先备份需要的进度，再更新；当前故事不会被强制切换。</p>
      <ol class="offline-steps"><li><div><strong>备份游玩进度</strong><small>保留当前进度或已有槽位的 .worldsave 文件。</small></div><button id="offline-backup" type="button">备份游玩进度</button></li>
      <li><div><strong>保留本版入口</strong><small>仅在保留缓存的同一浏览器中有效。</small></div><button id="offline-keep-entry" type="button">显示本版入口</button><label id="offline-current-entry-field" hidden>本版浏览器内入口<input id="offline-current-entry" aria-label="本版浏览器内入口" type="text" readonly hidden></label></li></ol>
      <details class="offline-help"><summary>旧档兼容和原版保留说明</summary><p>新剧情可能不兼容旧档。请保留作者提供的原版完整游戏与备份。本版入口依赖本浏览器缓存，换机或清理数据后可能失效。新旧版缓存同时占用空间；继续保存也可能覆盖另一版的槽位。</p></details>
      <label class="offline-ack"><input id="offline-update-ack" type="checkbox">我已了解旧档可能不兼容，并已保留需要的资料</label>
      <div class="offline-actions"><button id="offline-update-confirm" type="button" disabled>确认检查并下载</button><a id="offline-open-latest" target="_blank" rel="noopener" hidden>在新窗口打开新版</a><button id="offline-update-later" type="button">稍后，继续本版</button></div>
    </section>
    <section id="offline-storage" aria-label="缓存与空间" hidden>
      <h3>缓存空间</h3><p id="offline-storage-status" role="status"></p>
      <details class="offline-help"><summary>缓存与存档有什么区别？</summary><p>这里只统计本游戏缓存文件的内容大小，不含存档和浏览器索引／压缩开销，不等于实际磁盘占用。清理不删除进度，但该版本的本机入口会失效；请先保留原版完整游戏与进度备份。</p></details>
      <div id="offline-storage-actions" class="offline-actions"><button id="offline-storage-backup" type="button">先备份游玩进度</button><button id="offline-storage-refresh" type="button">刷新缓存列表</button><button id="offline-storage-close" type="button" aria-label="收起缓存管理">返回离线内容</button></div>
      <div id="offline-storage-list"></div>
      <section id="offline-storage-confirm" aria-label="清理版本确认" hidden><h4>确认清理版本</h4><p id="offline-storage-selected"></p><p>只删除所选版本的游戏缓存，不删除存档。旧入口将不能重开该版，当前服务器也可能无法重新提供原版；此操作不能撤销。</p><label class="offline-ack"><input id="offline-storage-ack" type="checkbox">我已保留需要的原版游戏与进度备份</label><div class="offline-actions"><button id="offline-storage-delete" type="button" disabled>确认清理所选版本</button><button id="offline-storage-cancel" type="button">取消清理</button></div></section>
    </section>
  </details>
</section></div>`;
}

export const WEB_OFFLINE_CSS = String.raw`
#offline-panel{box-sizing:border-box;width:100%;color:var(--player-ink,#eee);font:14px/1.6 system-ui;overflow-wrap:anywhere;text-align:start}
#offline-panel *{box-sizing:border-box}#offline-panel [hidden]{display:none!important}
#offline-panel summary{cursor:pointer;min-height:44px;padding:10px 12px;border:1px solid var(--player-muted,#b9a8ed);border-radius:10px}
#offline-panel :is(button,a,input,summary):focus-visible{outline:3px solid var(--player-accent,#b9a8ed);outline-offset:2px}
#offline-panel p{margin:12px 0}#offline-panel h3{margin:18px 0 8px;font-size:19px}#offline-panel button,#offline-panel a{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--player-muted,#b9a8ed);background:var(--player-panel,#292638);color:inherit;cursor:pointer;font:inherit;text-decoration:none}
#offline-panel button:disabled{opacity:.5;cursor:not-allowed}#offline-navigation{display:flex;gap:6px;position:sticky;top:-1px;z-index:1;padding:8px 0;background:var(--player-panel,#292638)}
#offline-navigation button{flex:1;padding:9px 6px;font-size:13px;white-space:nowrap}#offline-navigation [aria-pressed=true]{border-color:var(--player-accent,#b9a8ed);background:color-mix(in srgb,var(--player-accent,#b9a8ed) 14%,var(--player-panel,#292638));font-weight:700}
.offline-status-card{padding:12px 14px;border:1px solid var(--player-muted,#b9a8ed);border-radius:12px;margin:8px 0 16px}.offline-status-card p:first-child{margin-top:0}.offline-status-card p:last-child{margin-bottom:0}
.offline-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.offline-help{margin:14px 0}.offline-help summary{font-size:13px}.offline-help p{padding:0 10px;font-size:13px}
.offline-versions{display:grid;grid-template-columns:1fr 1fr;gap:10px}.offline-versions>div{padding:12px;border:1px solid var(--player-muted,#b9a8ed);border-radius:12px;display:grid;gap:3px;min-width:0}.offline-versions strong{font-size:22px}.offline-versions :is(span,small){font-size:12px}
#offline-version-note{font-size:12px}.offline-note{font-size:13px}.offline-steps{list-style:none;counter-reset:step;padding:0;margin:16px 0;display:grid;gap:10px}.offline-steps li{counter-increment:step;display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:10px;padding:12px;border:1px solid var(--player-muted,#b9a8ed);border-radius:12px}.offline-steps li:before{content:counter(step);font-weight:700;text-align:center;border-radius:50%;border:1px solid currentColor;width:26px;line-height:24px}.offline-steps small{display:block;font-size:12px;margin-top:4px}.offline-steps label{grid-column:1/-1}
#offline-current-entry{width:100%;max-width:100%;min-height:44px;padding:8px;border:1px solid var(--player-muted,#b9a8ed);border-radius:8px;background:var(--player-panel,#292638);color:inherit;font:inherit}
.offline-ack{display:flex;align-items:flex-start;gap:8px;padding:12px 0}.offline-ack input{flex-shrink:0;min-width:20px;min-height:20px;margin:2px 0;accent-color:var(--player-accent,#b9a8ed)}
#offline-storage article,#offline-storage-confirm{border:1px solid var(--player-muted,#b9a8ed);border-radius:12px;padding:14px;margin:12px 0}#offline-storage article h4{margin:0;font-size:16px}#offline-storage article small{display:inline-block;padding:2px 8px;border:1px solid currentColor;border-radius:20px;font-size:11px;margin:8px 0}.offline-build{font-size:12px}
@media(max-width:620px){.offline-steps li{grid-template-columns:28px minmax(0,1fr)}.offline-steps li>button{grid-column:2;justify-self:start}.offline-versions strong{font-size:20px}.offline-actions>*{flex:1 1 auto}#offline-navigation button{padding:8px 4px;font-size:12px}}
`;
