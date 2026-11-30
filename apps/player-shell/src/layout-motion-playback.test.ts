import { afterEach, expect, it, vi } from "vitest";
import { defaultWebLayoutMotionCue, webLayoutMotionEffects, type WebLayoutMotionCue } from "@world-studio/project-domain";
import { startLayoutMotion } from "./layout-motion-playback";
import { layoutMotionFrames } from "./layout-motion-frames";

afterEach(() => vi.restoreAllMocks());
const base = { ...defaultWebLayoutMotionCue("emphasis", "pulse"), duration: 300, delay: 100, repeats: 2 };
const glow = { ...webLayoutMotionEffects(defaultWebLayoutMotionCue("emphasis", "glow"), "emphasis")[0]!, id: "effect_2", duration: 500, delay: 50, repeats: 1 };
const group: WebLayoutMotionCue = { ...base, mode: "parallel", effectId: "effect_1", effectName: "呼吸", effectEnabled: true, effects: [glow] };
function host(failAt = 0) {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const target = document.createElement("div"), calls: { frames: Keyframe[]; options: KeyframeAnimationOptions; finish: () => void; cancel: ReturnType<typeof vi.fn> }[] = [];
  target.animate = vi.fn((frames, options) => {
    if (failAt === calls.length + 1) throw new Error("animate failed");
    let finish!: () => void, reject!: () => void; const finished = new Promise<void>((yes, no) => { finish = yes; reject = no; });
    const cancel = vi.fn(reject); calls.push({ frames: frames as Keyframe[], options: options as KeyframeAnimationOptions, finish, cancel }); return { finished, cancel } as unknown as Animation;
  });
  return { target, calls };
}
it("renders responsive custom tracks and round trips without losing independent CSS properties", () => {
  const cue: WebLayoutMotionCue = { ...defaultWebLayoutMotionCue("entrance", "custom"), custom: { path: "once", tracks: { x: { from: -10, to: 6 }, y: { from: 5, to: 0 }, scale: { from: 80, to: 110 }, rotate: { from: -12, to: 4 }, opacity: { from: 0, to: 80 }, brightness: { from: 100, to: 120 } } } };
  const frames = layoutMotionFrames(cue); expect(frames).toEqual([{ transformOrigin:"50% 50%", translate: "-10% 5%", scale: "0.8", rotate: "-12deg", opacity: 0, filter: "brightness(1)" }, { transformOrigin:"50% 50%", translate: "6% 0%", scale: "1.1", rotate: "4deg", opacity: .8, filter: "brightness(1.2)" }]);
  expect(layoutMotionFrames({ ...cue, custom: { ...cue.custom!, path: "roundtrip" } })).toEqual([frames[0], { ...frames[1], offset: .5 }, frames[0]]);
});
it("uses the authored common origin in native playback and explicitly centers subsequent legacy transforms",async()=>{
 const {target,calls}=host(),cue={...defaultWebLayoutMotionCue("emphasis","custom"),custom:{path:"roundtrip" as const,origin:{x:0,y:100},tracks:{rotate:{from:-10,to:10},scale:{from:80,to:100}}}};
 const played=startLayoutMotion(target,cue,"emphasis");expect(calls[0]!.frames.every(frame=>frame.transformOrigin === "0% 100%")).toBe(true);calls[0]!.finish();await played.finished;played.cancel();
 const legacy=startLayoutMotion(target,defaultWebLayoutMotionCue("click","press"),"click");expect(calls[1]!.frames.every(frame=>frame.transformOrigin === "50% 50%")).toBe(true);calls[1]!.finish();await legacy.finished;legacy.cancel();expect(calls.every(call=>call.cancel.mock.calls.length === 1)).toBe(true);
 expect(layoutMotionFrames({...cue,custom:{...cue.custom,tracks:{opacity:{from:0,to:100}}}})[0]).not.toHaveProperty("transformOrigin");
});
it("retains only requested results, restores sibling effects and releases retained animations on cancel", async () => {
  const { target, calls } = host(), custom = defaultWebLayoutMotionCue("emphasis", "custom"); target.style.opacity = ".4";
  const playback = startLayoutMotion(target, { ...group, preset: "custom", custom: { ...custom.custom!, tracks: { opacity: { from: 100, to: 50 } } }, finish: "hold" }, "emphasis");
  expect(calls[0]!.options.fill).toBe("both"); expect(calls[0]!.frames[0]!.opacity).toBe(.4); calls.forEach(row => row.finish()); await playback.finished;
  expect(playback.settle()).toBe(true); expect(calls[0]!.cancel).not.toHaveBeenCalled(); expect(calls[1]!.cancel).toHaveBeenCalledOnce(); playback.cancel(); expect(calls[0]!.cancel).toHaveBeenCalledOnce(); expect(calls[1]!.cancel).toHaveBeenCalledOnce();
});
it("clears held results between complete loop cycles and never accumulates them", async () => {
  const { target, calls } = host(), playback = startLayoutMotion(target, { ...group, loop: true, finish: "hold" }, "emphasis"); calls.forEach(row => row.finish()); await Promise.resolve(); await Promise.resolve();
  expect(calls).toHaveLength(4); expect(calls[0]!.cancel).toHaveBeenCalledOnce(); const done = playback.finished.catch(() => {}); playback.cancel(); await done; expect(calls.every(row => row.cancel.mock.calls.length === 1)).toBe(true);
});
it("combines independent CSS properties in list order with each delay and repeat count", async () => {
  const { target, calls } = host(), playback = startLayoutMotion(target, group, "emphasis");
  expect(calls.map(row => row.options)).toMatchObject([{ id: "layout-emphasis:effect_1", delay: 100, iterations: 2 }, { id: "layout-emphasis:effect_2", delay: 50, iterations: 1 }]);
  expect(calls[0]!.frames[1]).toHaveProperty("scale"); expect(calls[0]!.frames[1]).not.toHaveProperty("transform"); expect(calls[1]!.frames[1]).toHaveProperty("filter");
  calls.forEach(row => row.finish()); await playback.finished; playback.cancel(); expect(calls.every(row => row.cancel.mock.calls.length === 1)).toBe(true);
});
it("sequences enabled effects, skips disabled rows and repeats complete cycles", async () => {
  const { target, calls } = host(), playback = startLayoutMotion(target, { ...group, mode: "sequence", loop: true }, "emphasis");
  expect(calls.map(row => row.options.delay)).toEqual([100, 750]); calls.forEach(row => row.finish()); await Promise.resolve(); await Promise.resolve();
  expect(calls).toHaveLength(4); expect(calls.slice(2).map(row => row.options.delay)).toEqual([100, 750]);
  const result = playback.finished.catch(() => {}); playback.cancel(); await result; expect(calls).toHaveLength(4); expect(calls.every(row => row.cancel.mock.calls.length === 1)).toBe(true);
  const disabled = host(); await startLayoutMotion(disabled.target, { ...group, loop: true, effectEnabled: false, effects: [{ ...glow, enabled: false }] }, "emphasis").finished; expect(disabled.calls).toHaveLength(0);
});
it("retains native legacy timing and exit opacity while bounding partial startup failures", async () => {
  const legacy = host(), playback = startLayoutMotion(legacy.target, { ...base, loop: true }, "emphasis"); expect(legacy.calls[0]!.options).toMatchObject({ iterations: Infinity, delay: 100 }); expect(legacy.calls[0]!.frames[1]).toHaveProperty("transform");
  const result = playback.finished.catch(() => {}); playback.cancel(); await result;
  const broken = host(2); expect(() => startLayoutMotion(broken.target, group, "emphasis")).toThrow("animate failed"); expect(broken.calls[0]!.cancel).toHaveBeenCalledOnce();
  const exit = host(), leaving = startLayoutMotion(exit.target, defaultWebLayoutMotionCue("exit", "fade-out"), "exit", .4, true); expect(exit.calls[0]!.frames[0]!.opacity).toBe(.4); expect(exit.calls[0]!.options.fill).toBe("both"); exit.calls[0]!.finish(); await leaving.finished;
});
