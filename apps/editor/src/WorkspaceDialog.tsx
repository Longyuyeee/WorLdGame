import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

export function WorkspaceDialog({ title, location, children, footer, onClose, blocked = false, blockedReason, inline = false, keepMounted = false, closeLabel = "关闭", className, initialFocusLabel }: {
  readonly title: string;
  readonly location?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly onClose: () => void;
  readonly blocked?: boolean;
  readonly blockedReason?: string;
  readonly inline?: boolean;
  readonly keepMounted?: boolean;
  readonly closeLabel?: string;
  readonly className?: string;
  readonly initialFocusLabel?: string | undefined;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (inline || !panel) return;
    panel.showModal();
    if (initialFocusLabel) {
      [...panel.querySelectorAll<HTMLElement>("[aria-label]")].find(element =>
        element.getAttribute("aria-label") === initialFocusLabel)?.focus({ preventScroll: true });
    }
    return () => { if (panel.open) panel.close(); };
  }, [inline, initialFocusLabel]);

  if (inline && !keepMounted) return <>{children}{footer}</>;
  return <dialog ref={dialog} className={["writer-dialog", className, inline && "writer-dialog--inline"].filter(Boolean).join(" ")}
    style={inline ? { display: "contents" } : undefined}
    role={inline ? "presentation" : undefined} aria-labelledby={inline ? undefined : heading}
    onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      event.stopPropagation();
      if (!blocked) onClose();
    }}>
    {!inline && <header><div><h2 id={heading}>{title}</h2>{location && <small>{location}</small>}</div>
      <button type="button" disabled={blocked} title={blocked ? blockedReason ?? "请先应用或放弃当前修改" : undefined} onClick={onClose}>{closeLabel}</button>
    </header>}
    <div className="writer-dialog-body">{children}</div>
    {footer}
  </dialog>;
}
