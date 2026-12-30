import { useLayoutEffect, useRef, useState, type RefObject } from "react";

export function HandsetKeys({canvas, pageId, onBack, nested}: {
  canvas: RefObject<HTMLDivElement | null>; pageId: string; onBack: () => void; nested: boolean;
}) {
  const selected = useRef<HTMLButtonElement | null>(null);
  const [hasActions, setHasActions] = useState(false);
  const actions = () => Array.from(canvas.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])
    .filter(button => button.getAttribute("aria-disabled") !== "true" && (button.checkVisibility ? button.checkVisibility() : button.getClientRects().length > 0) && !button.closest("[inert]"));

  function mark(button: HTMLButtonElement | null) {
    selected.current?.removeAttribute("data-keypad-current");
    selected.current = button;
    button?.setAttribute("data-keypad-current", "");
  }
  function move(step: number) {
    const buttons = actions();
    if (!buttons.length) return;
    const index = selected.current ? buttons.indexOf(selected.current) : -1;
    const next = index < 0 ? (step > 0 ? 0 : buttons.length - 1) : (index + step + buttons.length) % buttons.length;
    const target=buttons[next]!;
    mark(target);
    target.focus();
  }
  function confirm() {
    const buttons = actions();
    const target = selected.current && buttons.includes(selected.current) ? selected.current : buttons[0];
    target?.click();
  }

  useLayoutEffect(() => {
    const content = canvas.current;
    const dialog = content?.closest("dialog");
    if (!content || !dialog) return;
    mark(null);
    const update = () => setHasActions(actions().length > 0);
    const focus = (event: FocusEvent) => {
      if (event.target instanceof HTMLButtonElement) { mark(event.target); update(); }
    };
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]"))) return;
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      // Let a configurable grid handle its own vertical step and page boundaries.
      if(event.target instanceof Element && event.target.closest(".vl-grid,.vl-pages"))return;
      if (!actions().length) return;
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    };
    update();
    const firstPaint = requestAnimationFrame(update);
    const observer = new MutationObserver(update);
    observer.observe(dialog, {attributes:true, attributeFilter:["open", "inert"]});
    observer.observe(content, {childList:true, subtree:true, attributes:true, attributeFilter:["disabled","hidden","aria-disabled","inert"]});
    content.addEventListener("focusin", focus);
    dialog.addEventListener("keydown", keys);
    return () => {
      cancelAnimationFrame(firstPaint);
      observer.disconnect();
      mark(null);
      content.removeEventListener("focusin", focus);
      dialog.removeEventListener("keydown", keys);
    };
  }, [canvas, pageId]);
  return <footer className="handset-keys" aria-label="手机按键">
    <button type="button" aria-label="上一项" disabled={!hasActions} onClick={()=>move(-1)}>▲</button>
    <button type="button" aria-label="下一项" disabled={!hasActions} onClick={()=>move(1)}>▼</button>
    <button type="button" disabled={!hasActions} onClick={confirm}>确认</button>
    <button type="button" data-custom-back aria-label={nested ? "返回上一页" : "关闭页面"} onClick={onBack}>{nested ? "返回" : "收起"}</button>
  </footer>;
}
