import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { itemBookMouseBack } from "./item-book-mouse-back";

export function ItemInfoDialog({ label, backLabel, trigger, rightClickBack, onClose, children }: {
  label: string; backLabel: string; trigger: HTMLButtonElement; rightClickBack: boolean; onClose: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const panel = dialog.current!;
    if (typeof panel.showModal === "function") panel.showModal();
    else panel.setAttribute("open", "");
    panel.querySelector<HTMLButtonElement>("[data-info-back]")?.focus({preventScroll:true});
    return () => {
      if (panel.open) panel.close?.();
      if (trigger.isConnected) trigger.focus({preventScroll:true});
    };
  }, [trigger]);
  return <dialog ref={dialog} className="item-info-dialog" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onContextMenu={itemBookMouseBack(rightClickBack, onClose)}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      if (!event.repeat) onClose();
    }}>
    <header><h2 id={titleId}>{label}</h2></header>
    {children}
    <footer><button type="button" data-info-back onClick={onClose}>{backLabel}</button></footer>
  </dialog>;
}
