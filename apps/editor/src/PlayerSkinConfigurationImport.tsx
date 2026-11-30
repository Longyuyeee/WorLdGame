import { useEffect, useRef, useState } from 'react';
import type { CanonicalProject, WebPlayerAppearance } from '@world-studio/project-domain';
import { readAssetFile } from './asset-file-import';
import { importPlayerSkinPreset } from './player-skin-preset';

export function PlayerSkinConfigurationImport({ project, appearance, blocked, onImported, onBusy, onMessage }: {
  project: CanonicalProject;
  appearance: WebPlayerAppearance;
  blocked: boolean;
  onImported(value: ReturnType<typeof importPlayerSkinPreset>): void;
  onBusy(value: boolean): void;
  onMessage(value: string): void;
}) {
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const current = useRef({ project, appearance, onImported, onMessage }); current.current = { project, appearance, onImported, onMessage };
  const cancel = (message: string) => {
    const controller = pending.current; pending.current = null; controller?.abort();
    setBusy(false); if (controller) current.current.onMessage(message);
  };
  useEffect(() => { onBusy(busy); }, [busy, onBusy]);
  useEffect(() => { cancel('工程或外观已变化，已停止读取皮肤配置；请重新选择文件。'); }, [project, appearance]);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  return <><label className="skin-import">导入皮肤配置<input type="file" accept=".json,application/json" aria-label="导入皮肤配置" disabled={blocked} onChange={event => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    cancel('');
    if (file.size > 256 * 1024) { onMessage('皮肤配置最大 256 KB。'); return; }
    const controller = new AbortController(), target = { project, appearance }; pending.current = controller;
    setBusy(true); onMessage('正在读取皮肤配置，当前外观尚未改变…');
    void readAssetFile(file, { maxBytes: 256 * 1024, signal: controller.signal }).then(bytes => {
      if (controller.signal.aborted || pending.current !== controller) return;
      if (current.current.project !== target.project || current.current.appearance !== target.appearance) { cancel('工程或外观已变化，请重新选择皮肤配置。'); return; }
      let text: string; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { throw Error('皮肤配置不是有效的 UTF-8 文本，请重新导出后再试。'); }
      const imported = importPlayerSkinPreset(text, target.project, target.appearance);
      pending.current = null; setBusy(false); current.current.onImported(imported);
    }).catch(error => {
      if (pending.current !== controller || controller.signal.aborted) return;
      current.current.onMessage(error instanceof Error ? error.message : '皮肤配置读取失败，请重新选择文件。');
    }).finally(() => { if (pending.current === controller) { pending.current = null; setBusy(false); } });
  }} /></label>{busy && <button type="button" onClick={() => cancel('已停止读取皮肤配置，当前外观未更改。')}>停止读取皮肤配置</button>}</>;
}
