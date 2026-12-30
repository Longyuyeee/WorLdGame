import { useLayoutEffect, useRef, useState } from "react";
import type { InvestigationObjectAction } from "@world-studio/project-domain";

const iconPaths: Record<InvestigationObjectAction["icon"], string> = {
  inspect: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  take: "M4 14h4l4-4a2 2 0 0 1 3 2l-2 2h5l2-2a2 2 0 0 1 2 2l-5 5H9l-5-1ZM5 10V3h8v4",
  open: "M3 20V6h6l2 3h9v3M3 20l4-8h15l-4 8H3Z",
  talk: "M3 4h18v13H9l-5 4v-4H3V4ZM7 9h10M7 12h6",
  move: "M3 12h17m-7-7 7 7-7 7",
  use: "m4 20 9-9a6 6 0 0 1 7-8l-4 4 2 2 4-4a6 6 0 0 1-8 8l-8 9Z",
};

export function ObjectActionIcon({icon}: { icon: InvestigationObjectAction["icon"] }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={iconPaths[icon]}/></svg>;
}

export function InvestigationObjectCommands({name, anchor, actions, compact, onChoose}: {
  name: string;
  anchor: HTMLButtonElement | null;
  compact?: boolean;
  actions: readonly {binding: InvestigationObjectAction; index: number; label: string; disabled: boolean; reason?: string | undefined}[];
  onChoose: (index: number, input: "keyboard" | "touch" | "pointer", button: HTMLButtonElement) => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  const touch = useRef(false);
  const [focused, setFocused] = useState<number>();
  const [hovered, setHovered] = useState<number>();
  const active = hovered ?? focused ?? actions.find(action => !action.disabled)?.index;
  const current = actions.find(action => action.index === active);
  useLayoutEffect(() => {
    const el = group.current;
    const parent = el?.offsetParent;
    if (!anchor || !el || !(parent instanceof HTMLElement)) return;
    function place() {
      if (!el || !anchor || !parent) return;
      const frame = parent.getBoundingClientRect(), target = anchor.getBoundingClientRect();
      const width = el.offsetWidth, height = el.offsetHeight;
      const x = target.left - frame.left + (target.width - width) / 2;
      const above = target.top - frame.top - height - 6;
      const y = above >= 4 ? above : target.bottom - frame.top + 6;
      el.style.left = Math.max(4, Math.min(x, frame.width - width - 4)) + "px";
      el.style.top = Math.max(4, Math.min(y, frame.height - height - 4)) + "px";
    }
    place();
    (el.querySelector<HTMLButtonElement>("button:enabled") ?? el).focus({preventScroll:true});
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", place);
      return () => window.removeEventListener("resize", place);
    }
    const observer = new ResizeObserver(place);
    observer.observe(parent); observer.observe(el); observer.observe(anchor);
    return () => observer.disconnect();
  }, [anchor]);
  return <div className="player-object-commands" ref={group} tabIndex={-1} role="group" aria-label={name + "的操作"}
    data-compact-actions={compact || undefined} onPointerLeave={() => setHovered(undefined)}
    onKeyDown={event => {
      if (!["ArrowLeft","ArrowRight","ArrowDown","ArrowUp","Home","End"].includes(event.key)) return;
      const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-object-action]:enabled")];
      if (!buttons.length) return;
      event.preventDefault();
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
        : (index + (["ArrowLeft","ArrowUp"].includes(event.key) ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }}>
    {!compact && <strong>{name}</strong>}
    <div>{actions.map(({binding,index,label,disabled,reason}) => <button key={binding.optionId} type="button" data-object-action disabled={disabled}
      aria-label={label} title={disabled ? reason : undefined}
      onFocus={() => { setFocused(index); setHovered(undefined); }}
      onPointerEnter={event => { if (event.pointerType !== "touch") setHovered(index); }}
      onPointerDown={event => { touch.current = event.pointerType === "touch"; }}
      onClick={event => onChoose(index, event.detail ? touch.current ? "touch" : "pointer" : "keyboard", event.currentTarget)}>
      <ObjectActionIcon icon={binding.icon}/><span>{label}</span>
    </button>)}</div>
    {compact && current && <button type="button" className="player-object-current-action" tabIndex={-1}
      aria-label={`执行：${current.label}`} disabled={current.disabled} title={current.disabled ? current.reason : undefined}
      onPointerDown={event => { touch.current = event.pointerType === "touch"; }}
      onClick={event => onChoose(current.index, event.detail ? touch.current ? "touch" : "pointer" : "keyboard", event.currentTarget)}>
      {actions.map(({binding,index,label}) => <span key={binding.optionId} data-current={index === active || undefined}>{label}</span>)}
    </button>}
  </div>;
}
