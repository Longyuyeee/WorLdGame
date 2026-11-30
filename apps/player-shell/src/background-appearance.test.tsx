import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_BACKGROUND_APPEARANCE as baseLook, DEFAULT_BACKGROUND_EFFECT as base } from "@world-studio/story-core";
import { PlayerBackground } from "./PlayerBackground";
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype,"animate");
afterEach(()=>{vi.restoreAllMocks();if(original)Object.defineProperty(HTMLElement.prototype,"animate",original);else Reflect.deleteProperty(HTMLElement.prototype,"animate");});
const image = (id:string,appearance=baseLook)=>({assetId:id,displayName:id,url:`blob:${id}`,transition:"none",durationMilliseconds:0,easing:"linear" as const,appearance});
const props={reduced:false,projectId:"preview",onResourceState:vi.fn(),onResourceFailure:vi.fn(),onError:vi.fn()};
it("keeps outgoing and incoming artwork separate from the transition, and retains the last look on clear",()=>{
  const animate=vi.fn(()=>({cancel:vi.fn(),pause:vi.fn(),currentTime:0,onfinish:null}));Object.defineProperty(HTMLElement.prototype,"animate",{configurable:true,value:animate});
  const old={...baseLook,scale:1.15,brightness:80},look={...baseLook,x:15,y:4,scale:1.4,rotation:5,brightness:65,blur:2};
  const r=render(<PlayerBackground {...props} image={image("day",old)} cue={{key:"day",effect:base}}/>);fireEvent.load(r.container.querySelector("img")!);
  r.rerender(<PlayerBackground {...props} image={image("night",look)} cue={{key:"night",effect:{...base,kind:"dissolve",appearance:look}}}/>);fireEvent.load(r.container.querySelector('img[alt="night"]')!);
  expect((r.container.querySelector('[data-background-artwork="previous"]') as HTMLElement).style.filter).toContain("brightness(80%)");
  expect((r.container.querySelector('[data-background-artwork="current"]') as HTMLElement).style.transform).toBe("translate(15%, 4%) scale(1.4) rotate(5deg)");expect(animate).toHaveBeenCalledTimes(2);
  r.rerender(<PlayerBackground {...props} image={null} cue={{key:"clear",effect:{...base,kind:"wipe"}}}/>);
  expect((r.container.querySelector('[data-background-artwork="previous"]') as HTMLElement).style.filter).toContain("brightness(65%)");expect(r.container.querySelector('[data-background-artwork="current"]')).toBeNull();
});
it("updates only the live preview appearance without replaying a transition, and rejects malformed or unauthorized changes",()=>{
  const animate=vi.fn();Object.defineProperty(HTMLElement.prototype,"animate",{configurable:true,value:animate});
  const r=render(<PlayerBackground {...props} image={image("night")} cue={{key:"preview",effect:base}} preview={{fromAssetId:null,sample:100,replay:0,appearance:baseLook}} previewToken="secret"/>);fireEvent.load(r.container.querySelector("img")!);
  const artwork=r.container.querySelector('[data-background-artwork="current"]') as HTMLElement;
  expect((r.container.querySelector("img") as HTMLElement).style.objectFit).toBe("");
  const send=(appearance:unknown,token="secret")=>act(()=>window.dispatchEvent(new MessageEvent("message",{source:window,data:{kind:"world-background-preview",token,projectId:"preview",sample:100,replay:0,appearance}})));
  send({...baseLook,x:12,brightness:80},"wrong");expect(artwork.style.filter).toContain("brightness(100%)");send({...baseLook,x:NaN});expect(artwork.style.transform).toContain("translate(0%, 0%)");
  send({...baseLook,x:12,brightness:80,fit:"contain"});expect(artwork.style.transform).toContain("translate(12%, 0%)");expect(artwork.style.filter).toContain("brightness(80%)");expect((r.container.querySelector("img") as HTMLElement).style.objectFit).toBe("contain");expect(animate).not.toHaveBeenCalled();
  send(baseLook);expect(artwork.style.transform).toContain("translate(0%, 0%)");expect(r.container.querySelectorAll("img")).toHaveLength(1);
});
