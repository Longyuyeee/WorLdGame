import { fireEvent,render } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { createPlayerCore,createPlayerCoreSessionSaveV1,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1,loadPlayerCoreSessionSaveV1 } from "@world-studio/player-core";
import { derivePlayerStagePresentationV1 } from "./player-presentation-adapter";
import { PlayerCharacterImage } from "./PlayerCharacterImage";
afterEach(()=>vi.restoreAllMocks());
const media=[{assetId:"actor",displayName:"小夏",mimeType:"image/png",url:"data:image/png;base64,AA=="}];
function project(){const p=createProjectTemplate("局部演出","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId;return {...p,assets:{...p.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[
 {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=breathe motionLoop=true motionEnter=rise-in motionEnterDuration=800ms motionIdleDelay=100ms motionReaction=nod motionReactionDuration=500ms motionReactionRepeat=2 motionReactionDelay=150ms"},
 {id:"one",kind:"narration",textId:"one",text:"前序动作"},
 {id:"change",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=float motionDuration=1800ms motionLoop=true motionHandoff=phases motionEnterMode=cancel motionIdleMode=replace motionReactionMode=keep motionExitMode=replace motionExit=fade-out motionExitAfter=after-reaction motionExitDelay=200ms"},
 {id:"two",kind:"narration",textId:"two",text:"只改浮动与告别"},{id:"end",kind:"end",endingName:"完成"}]}}};}
it("carries independent phase clocks and exit references through Compiler/Core/Host, history and session saves",()=>{
 const p=project();let core=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"});const first=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});const changed=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 expect(changed).toMatchObject({scale:.9,motion:{kind:"float",duration:1800,loop:true},idleStartDelay:0,reactionStartDelay:950,exitStartDelay:2150,exitSyncPhase:"reaction",exitSyncOrigin:first.motionReactionKey,motionReactionKey:first.motionReactionKey});
 expect(changed.motion?.composition?.entrance).toBeUndefined();expect(changed.motionIdleKey).not.toBe(first.motionIdleKey);
 const save=createPlayerCoreSessionSaveV1(core);if(!save.ok)throw Error("save failed");const load=loadPlayerCoreSessionSaveV1(createPlayerCore(p),save.serialized);if(!load.ok)throw Error("load failed");expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(load.state),media).characters[0]).toEqual(changed);
 const back=dispatchPlayerCoreIntentV1(core,p,{kind:"back"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(back),media).characters[0]).toEqual(first);
 expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(dispatchPlayerCoreIntentV1(back,p,{kind:"forward"})),media).characters[0]).toEqual(changed);
});
it("restarts same-kind replacements, retains other playheads, and waits only the remaining time before a new exit",()=>{
 const descriptor=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"getAnimations"),cache=new WeakMap<HTMLElement,Animation[]>();
 Object.defineProperty(HTMLElement.prototype,"getAnimations",{configurable:true,value:function(this:HTMLElement){
  if(!this.hasAttribute("data-story-motion"))return [...this.querySelectorAll<HTMLElement>("[data-story-motion]")].flatMap(el=>el.getAnimations());
  const old=cache.get(this);if(old)return old;
  const animations=this.style.animationName.split(", ").filter(Boolean).map(animationName=>{const a={animationName,currentTime:0 as number|null,playState:"running",effect:{},timeline:{},cancel(){a.currentTime=null;a.playState="idle";}};return a as unknown as Animation;});cache.set(this,animations);return animations;
 }});
 try {
  const p=project(),state=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"}),base=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state),media).characters[0]!,props={generation:0,onResourceState:vi.fn(),onResourceFailure:vi.fn()};
  const view=render(<PlayerCharacterImage {...props} character={base}/>);let image=view.container.querySelector<HTMLElement>("[data-stage-slot]")!;fireEvent.load(image);
  image.getAnimations()[0]!.currentTime=800;image.getAnimations()[1]!.currentTime=4500;image.getAnimations()[2]!.currentTime=1500;
  const idle={...base,motionIdleKey:"new-idle",idleStartDelay:0};view.rerender(<PlayerCharacterImage {...props} character={idle}/>);image=view.container.querySelector<HTMLElement>("[data-stage-slot]")!;
  expect(image.getAnimations()[1]!.currentTime).toBe(0);expect(Number(image.getAnimations()[0]!.currentTime)).toBeGreaterThanOrEqual(800);expect(Number(image.getAnimations()[2]!.currentTime)).toBeGreaterThanOrEqual(1500);
  const exit={...idle,motionExitKey:"new-exit",exitStartDelay:2150,exitSyncPhase:"reaction" as const,exitSyncOrigin:base.motionReactionKey!,motion:{...idle.motion!,composition:{...idle.motion!.composition!,exit:{kind:"fade-out" as const,duration:700,strength:1,easing:"ease-in-out" as const,repeat:1,direction:"right" as const,distance:48,scale:.75},exitAfter:"after-reaction" as const,exitDelay:200}}};
  view.rerender(<PlayerCharacterImage {...props} character={exit}/>);image=view.container.querySelector<HTMLElement>("[data-stage-slot]")!;expect(Number(image.getAnimations()[3]!.currentTime)).toBeGreaterThanOrEqual(1500);expect(Number(image.getAnimations()[3]!.currentTime)).toBeLessThan(2150);
  image.getAnimations()[2]!.currentTime=10000;const late={...exit,motionExitKey:"late-exit"};view.rerender(<PlayerCharacterImage {...props} character={late}/>);image=view.container.querySelector<HTMLElement>("[data-stage-slot]")!;
  expect(image.getAnimations()[3]!.currentTime).toBe(2150);
  const ended=new Event("animationend",{bubbles:true});Object.defineProperty(ended,"animationName",{value:"story-combo-exit-fade-out"});fireEvent(image,ended);expect(image).toHaveAttribute("data-story-exit-finished","true");
  const {exit:_exit,exitAfter:_after,exitDelay:_delay,...composition}=late.motion.composition!;
  view.rerender(<PlayerCharacterImage {...props} character={{...late,motionExitKey:"cancel-exit",motion:{...late.motion,composition}}}/>);expect(view.container.querySelector("[data-stage-slot]")).not.toHaveAttribute("data-story-exit-finished");
  view.unmount();
 } finally {if(descriptor)Object.defineProperty(HTMLElement.prototype,"getAnimations",descriptor);else delete (HTMLElement.prototype as unknown as {getAnimations?:unknown}).getAnimations;}
});
