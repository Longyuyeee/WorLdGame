import type { MouseEventHandler } from "react";

export function itemBookMouseBack(enabled: boolean, back: () => void): MouseEventHandler<HTMLElement> | undefined {
  if (!enabled) return;
  return event => {
    const device = event.nativeEvent;
    if (event.defaultPrevented || event.button !== 2 || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
        ("pointerType" in device && device.pointerType && device.pointerType !== "mouse") ||
        (event.target instanceof Element && event.target.closest("a[href],input,select,textarea,[contenteditable=true]"))) return;
    event.preventDefault();
    event.stopPropagation();
    back();
  };
}
