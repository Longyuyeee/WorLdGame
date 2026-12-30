import type { ReactNode } from 'react';
import { sharedItemHolding, type SharedItem } from '@world-studio/project-domain';
import type { PlayerCoreState } from '@world-studio/player-core';
import { RoutePrompt } from './RouteDepartureDialog';

export function historyItemChanges(items: readonly SharedItem[], before: Readonly<Record<string, unknown>>, after: Readonly<Record<string, unknown>>) {
  return items.flatMap(item => {
    const from = sharedItemHolding(item, before).quantity;
    const to = sharedItemHolding(item, after).quantity;
    return from === to ? [] : [{ name: item.name, from, to }];
  });
}

export interface HistoryReturnPreview {
  readonly session: PlayerCoreState['historySession'];
  readonly runtime: PlayerCoreState['runtimeState'];
  readonly changes: ReturnType<typeof historyItemChanges>;
}

export function HistoryReturnDialog({ label, text, preview, prompt, accent, onResolve }: {
  label: string;
  text: ReactNode;
  preview: HistoryReturnPreview;
  prompt: string | undefined;
  accent: string | undefined;
  onResolve: (action: 'cancel' | 'confirm') => void;
}) {
  return <RoutePrompt<'cancel' | 'confirm'> accent={accent ?? '#45ded8'} cancel="cancel" onResolve={onResolve}>
    {(finish, title, description) => <>
      <header><strong>阅读记录　 /　 {label}</strong></header>
      <h2 id={title}>回到这一句？</h2>
      <div id={description} data-prompt-scroll="" className="history-return-body" tabIndex={-1}>
        <blockquote>{text}</blockquote>
        {preview.changes.length > 0 && <dl aria-label="回退前后的道具数量">
          {preview.changes.map(({ name, from, to }, index) => <div key={index}>
            <dt>{name}</dt><dd data-decrease={from > to}>{from} → {to}</dd>
          </div>)}
        </dl>}
        <p>剧情进度将回到当时。{prompt}</p>
      </div>
      <footer>
        <button type="button" data-route-cancel onClick={() => finish('cancel')}>留在记录</button>
        <button type="button" onClick={() => finish('confirm')}>确认回退</button>
      </footer>
    </>}
  </RoutePrompt>;
}
