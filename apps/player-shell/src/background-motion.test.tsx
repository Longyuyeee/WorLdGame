import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_BACKGROUND_APPEARANCE as look, DEFAULT_BACKGROUND_APPEARANCE_MOTION as defaults, DEFAULT_BACKGROUND_EFFECT as effect, type BackgroundAppearanceMotion } from "@world-studio/story-core";
import { PlayerBackground } from "./PlayerBackground";

const image=(id:string,appearance=look)=>({assetId:id,displayName:id,url:`blob:${id}`,transition:"none",durationMilliseconds:0,easing:"linear" as const,appearance});
const props={reduced:false,projectId:"preview",onResourceState:vi.fn(),onResourceFailure:vi.fn(),onError:vi.fn()};
const target={...look,x:20,scale:2,brightness:60,blur:0};
const motion:BackgroundAppearanceMotion={...defaults,enabled:true,source:"custom",from:{...look,x:0,scale:1,brightness:140,blur:12},composition:{enabled:true,duration:4000,delay:0,easing:"linear"},color:{enabled:true,duration:2000,delay:1000,easing:"linear"}};
const original=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"animate");
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();if(original)Object.defineProperty(HTMLElement.prototype,"animate",original);else Reflect.deleteProperty(HTMLElement.prototype,"animate");});
function clock(){
  let now=0,next=0;const pending=new Map<number,FrameRequestCallback>();
  vi.spyOn(performance,"now").mockImplementation(()=>now);
  vi.stubGlobal("requestAnimationFrame",vi.fn((cb:FrameRequestCallback)=>{const id=++next;pending.set(id,cb);return id;}));
  vi.stubGlobal("cancelAnimationFrame",vi.fn((id:number)=>pending.delete(id)));
  return {pending,advance:(ms:number)=>act(()=>{now+=ms;const callbacks=[...pending.values()];pending.clear();callbacks.forEach(cb=>cb(now));})};
}
const artwork=(container:HTMLElement,role="current")=>container.querySelector(`[data-background-artwork="${role}"]`) as HTMLElement;
it("samples independent native channels, authenticates overrides and replays without remounting the image",()=>{
  const c=clock(),r=render(<PlayerBackground {...props} image={image("night",target)} cue={{key:"sample",effect:{...effect,appearance:target,appearanceMotion:motion}}} preview={{fromAssetId:null,sample:100,replay:0,appearanceMotionSample:50}} previewToken="secret"/>);
  fireEvent.load(r.container.querySelector("img")!);const img=r.container.querySelector("img"),host=artwork(r.container);
  expect(host.style.transform).toContain("translate(10%, 0%) scale(1.5)");expect(host.style.filter).toContain("brightness(100%)");expect(host.style.filter).toContain("blur(6px)");expect(c.pending.size).toBe(0);
  const send=(extra:Record<string,unknown>,token="secret")=>act(()=>window.dispatchEvent(new MessageEvent("message",{source:window,data:{kind:"world-background-preview",token,projectId:"preview",sample:100,replay:0,...extra}})));
  for(const invalid of [{appearanceMotionSample:NaN},{appearanceMotionSample:101},{appearanceMotionReplay:-1},{appearanceMotion:{...motion,composition:{...motion.composition,duration:-1}}}])send(invalid);
  send({appearanceMotionSample:0},"wrong");expect(host.style.transform).toContain("translate(10%, 0%)");
  send({appearanceMotion:motion,appearanceMotionSample:100,appearanceMotionReplay:1});expect(r.container.querySelector('[data-background-motion-playing="true"]')).toBeTruthy();expect(host.style.filter).toContain("brightness(140%)");
  c.advance(2000);expect(host.style.transform).toContain("scale(1.5)");c.advance(2000);expect(host.style.transform).toContain("scale(2)");expect(r.container.querySelector('[data-background-motion-playing="false"]')).toBeTruthy();expect(r.container.querySelector("img")).toBe(img);
  send({appearanceMotion:null,appearanceMotionSample:0});expect(host.style.transform).toContain("scale(2)");expect(c.pending.size).toBe(0);
});
it("continues appearance motion after the outer transition releases its outgoing layer and on unrelated renders",()=>{
  const c=clock(),animations:{onfinish:(()=>void)|null;cancel:ReturnType<typeof vi.fn>}[]=[];
  Object.defineProperty(HTMLElement.prototype,"animate",{configurable:true,value:vi.fn(()=>{const a={onfinish:null,cancel:vi.fn()};animations.push(a);return a;})});
  const r=render(<PlayerBackground {...props} image={image("day")} cue={{key:"day",effect}}/>);fireEvent.load(r.container.querySelector("img")!);
  const cue={key:"night",effect:{...effect,kind:"dissolve" as const,duration:1000,appearance:target,appearanceMotion:{...motion,source:"current" as const}}};
  r.rerender(<PlayerBackground {...props} image={image("night",target)} cue={cue}/>);fireEvent.load(r.container.querySelector('img[alt="night"]')!);
  c.advance(1000);expect(artwork(r.container).style.transform).toContain("scale(1.25)");
  act(()=>animations[0]!.onfinish?.());expect(r.container.querySelector('[data-background-artwork="previous"]')).toBeNull();
  r.rerender(<PlayerBackground {...props} image={image("night",target)} cue={{...cue}}/>);c.advance(1000);
  expect(artwork(r.container).style.transform).toContain("scale(1.5)");expect(artwork(r.container)).toHaveAttribute("data-appearance-time","2000");
  r.unmount();expect(c.pending.size).toBe(0);
});
it("freezes an interrupted frame and inherits its actual appearance into the next cue",()=>{
  const c=clock(),r=render(<PlayerBackground {...props} image={image("first",target)} cue={{key:"first",effect:{...effect,appearance:target,appearanceMotion:motion}}}/>);
  fireEvent.load(r.container.querySelector("img")!);c.advance(2000);
  expect(artwork(r.container).style.transform).toContain("scale(1.5)");
  // Keep the next image unready: the outgoing layer must remain at its sampled look.
  r.rerender(<PlayerBackground {...props} image={image("second",{...target,scale:2.5})} cue={{key:"second",effect:{...effect,appearanceMotion:{...motion,source:"current"}}}}/>);
  expect(artwork(r.container,"previous").style.transform).toContain("scale(1.5)");expect(artwork(r.container,"previous").style.filter).toContain("brightness(100%)");expect(c.pending.size).toBe(0);
  fireEvent.load(r.container.querySelector('img[alt="second"]')!);expect(artwork(r.container).style.transform).toContain("scale(1.5)");
  c.advance(2000);expect(artwork(r.container).style.transform).toContain("scale(2)");expect(artwork(r.container).style.filter).toContain("brightness(80%)");
});
it("completes immediately for reduced motion and stops an active animation when skipping",()=>{
  const c=clock(),r=render(<PlayerBackground {...props} reduced image={image("night",target)} cue={{key:"night",effect:{...effect,appearanceMotion:motion}}}/>);fireEvent.load(r.container.querySelector("img")!);
  expect(artwork(r.container).style.transform).toContain("scale(2)");expect(c.pending.size).toBe(0);
  r.rerender(<PlayerBackground {...props} image={image("night",target)} cue={{key:"night",effect:{...effect,appearanceMotion:motion}}}/>);c.advance(1000);expect(c.pending.size).toBe(1);
  r.rerender(<PlayerBackground {...props} reduced image={image("night",target)} cue={{key:"night",effect:{...effect,appearanceMotion:motion}}}/>);expect(artwork(r.container).style.transform).toContain("scale(2)");expect(c.pending.size).toBe(0);
});
