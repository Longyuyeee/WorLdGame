import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CameraStageCanvas } from "./CameraStageCanvas";
import { CAMERA_DEFAULT } from "./camera-authoring";
afterEach(() => vi.unstubAllGlobals());
it("moves the native camera continuously, commits once, cancels safely and samples native animation timing", async () => {
  vi.stubGlobal("DOMMatrixReadOnly", class { e = 0; f = 0; });
  vi.stubGlobal("PointerEvent", class extends MouseEvent { readonly pointerId: number; constructor(type: string, opts: PointerEventInit) { super(type, opts); this.pointerId = opts.pointerId ?? 1; } });
  const iframe = document.createElement("iframe"); document.body.append(iframe); const doc = iframe.contentDocument!; doc.body.innerHTML = '<div class="player-stage-world" style="transform:translate(0%, 0%) scale(1) rotate(0deg)"></div>';
  const world = doc.querySelector<HTMLElement>(".player-stage-world")!;
  Object.defineProperties(world, { clientWidth: { value: 960 }, clientHeight: { value: 540 } }); world.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 } as DOMRect);
  const animated = { cancel: vi.fn(), pause: vi.fn(), currentTime: 0 }, animate = vi.fn(() => animated as unknown as Animation); world.animate = animate;
  const frame = createRef<HTMLIFrameElement>(), host = createRef<HTMLDivElement>(); frame.current = iframe; host.current = document.createElement("div"); Object.defineProperties(host.current, { clientWidth: { value: 480 }, clientHeight: { value: 270 } });
  const change = vi.fn(), value = { ...CAMERA_DEFAULT, zoom: 1.5, rotation: 12 }, binding = { value, from: CAMERA_DEFAULT, mode: "pan" as const, guides: true, sample: 100, playRequest: 0, onChange: change };
  const props = { frame, host, revision: 1, scale: .5, viewport: { zoom: 1, offsetX: 0, offsetY: 0 }, binding };
  const rendered = render(<CameraStageCanvas {...props}/>);
  try {
    const handle = await screen.findByRole("button", { name: "舞台拖动镜头平移" });
    fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 240, clientY: 135 }); fireEvent.pointerMove(handle, { pointerId: 1, clientX: 264, clientY: 135, altKey: true });
    expect(world.style.transform).toContain("translate(5%, 0%)"); expect(change).not.toHaveBeenCalled(); fireEvent.pointerUp(handle, { pointerId: 1 }); expect(change).toHaveBeenCalledExactlyOnceWith({ ...value, x: 5 });
    fireEvent.pointerDown(handle, { pointerId: 2, button: 0, clientX: 240, clientY: 135 }); fireEvent.pointerMove(handle, { pointerId: 2, clientX: 288, clientY: 135 }); fireEvent.keyDown(handle, { key: "Escape" }); fireEvent.pointerUp(handle, { pointerId: 2 }); expect(world.style.transform).toContain("translate(0%, 0%)"); expect(change).toHaveBeenCalledTimes(1);
    rendered.rerender(<CameraStageCanvas {...props} binding={{ ...binding, playRequest: 1 }}/>); expect(animate).toHaveBeenLastCalledWith(expect.any(Array), { duration: 600, easing: "ease-in-out" });
    rendered.rerender(<CameraStageCanvas {...props} binding={{ ...binding, sample: 50 }}/>); expect(animated.pause).toHaveBeenCalled(); expect(animated.currentTime).toBe(300); expect(screen.queryByRole("button", { name: "舞台拖动镜头平移" })).toBeNull();
  } finally { rendered.unmount(); iframe.remove(); }
});
