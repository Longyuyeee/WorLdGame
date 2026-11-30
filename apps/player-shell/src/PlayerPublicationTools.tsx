import { useLayoutEffect, useRef } from "react";

/** Only exported pages own this DOM. Keep offline requests/listeners alive across menus. */
export function PlayerPublicationTools({ onOpenBackup, onOpenManager, onCloseManager, expanded = false }: { onOpenBackup?: () => boolean; onOpenManager?: () => boolean; onCloseManager?: () => void; expanded?: boolean } = {}) {
  const slot = useRef<HTMLDivElement>(null);
  const backup = useRef(onOpenBackup); backup.current = onOpenBackup;
  const manager = useRef(onOpenManager); manager.current = onOpenManager;
  const close = useRef(onCloseManager); close.current = onCloseManager;
  useLayoutEffect(() => {
    const target = slot.current;
    const doc = target?.ownerDocument;
    const home = doc?.getElementById("world-publication-home");
    const tools = home?.querySelector<HTMLElement>("#world-publication-tools");
    if (!target || !home || !tools || !doc?.getElementById("player-root")?.contains(target)) return;
    // React owns the empty slot, never the exported document's children.
    target.append(tools);
    if (expanded) tools.querySelector<HTMLDetailsElement>('#offline-panel')?.setAttribute('open', '');
    const openBackup = (event: Event) => { if (backup.current?.()) event.preventDefault(); };
    const openManager = (event: Event) => { if (manager.current?.()) event.preventDefault(); };
    const closeManager = (event: Event) => { if (close.current) { event.preventDefault(); close.current(); } };
    const summary = tools.querySelector<HTMLElement>('#offline-panel > summary');
    const summaryHidden = summary?.hidden ?? false;
    if (expanded && summary) summary.hidden = true;
    tools.addEventListener('world-open-save-backup', openBackup);
    tools.addEventListener('world-close-offline', closeManager);
    summary?.addEventListener('click', openManager);
    return () => {
      tools.removeEventListener('world-open-save-backup', openBackup);
      tools.removeEventListener('world-close-offline', closeManager);
      summary?.removeEventListener('click', openManager);
      if (summary) summary.hidden = summaryHidden;
      tools.querySelectorAll("details").forEach(panel => { panel.open = false; });
      home.append(tools);
    };
  }, [expanded]);
  return <div ref={slot} className="player-publication-tools" />;
}
