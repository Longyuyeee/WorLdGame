import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useReadingMediaQuery } from "./use-reading-surface";

it("updates every layout subscriber at the resize step before a delayed media event", () => {
  let narrow = true;
  let measure: (() => void) | undefined;
  const observe = vi.fn(), disconnect = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { measure = callback; }
    observe = observe;
    disconnect = disconnect;
  });
  vi.stubGlobal("matchMedia", () => ({ get matches() { return narrow; } }));
  try {
    const first = renderHook(() => useReadingMediaQuery("(max-width:800px)"));
    const second = renderHook(() => useReadingMediaQuery("(max-height:480px)"));
    expect(observe).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledWith(document.documentElement);
    expect(first.result.current).toBe(true);
    narrow = false;
    act(() => { measure!(); });
    expect(first.result.current).toBe(false);
    expect(second.result.current).toBe(false);
    first.unmount();
    expect(disconnect).not.toHaveBeenCalled();
    narrow = true;
    act(() => { window.dispatchEvent(new Event("resize")); });
    expect(second.result.current).toBe(true);
    second.unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("ignores unused device breakpoints and follows a device layer when one is enabled", () => {
  const media = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  const match = vi.fn(() => media);
  vi.stubGlobal("matchMedia", match);
  try {
    const result = renderHook(({ query }: { query: string | null }) => useReadingMediaQuery(query),
      { initialProps: { query: null as string | null } });
    expect(result.result.current).toBe(false);
    expect(match).not.toHaveBeenCalled();
    result.rerender({ query: "(max-width: 800px)" });
    expect(result.result.current).toBe(true);
    expect(media.addEventListener).toHaveBeenCalledOnce();
    result.rerender({ query: null });
    expect(result.result.current).toBe(false);
    expect(media.removeEventListener).toHaveBeenCalledOnce();
    result.unmount();
  } finally {
    vi.unstubAllGlobals();
  }
});
