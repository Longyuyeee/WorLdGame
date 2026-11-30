import type { RefObject } from 'react';
import { PlayerPublicationTools } from './PlayerPublicationTools';

export function PlayerVersionPanel({ panel, close, onOpenBackup, returnLabel }: {
  panel: RefObject<HTMLDivElement | null>;
  close(): void;
  onOpenBackup(): boolean;
  returnLabel: string;
}) {
  return <div ref={panel} className="player-version-panel" role="dialog" aria-modal="true" aria-label="版本与离线">
    <header><div><small>本机游戏管理</small><h2>版本与离线</h2></div><button type="button" onClick={close}>{returnLabel}</button></header>
    <div className="player-version-panel__body"><PlayerPublicationTools expanded onOpenBackup={onOpenBackup} onCloseManager={close} /></div>
  </div>;
}
