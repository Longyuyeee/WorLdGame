import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { createPlayerCore, dispatchPlayerCoreIntentV1, createPlayerCoreSnapshotV1, createPlayerCoreSessionSaveV1, loadPlayerCoreSessionSaveV1 } from "@world-studio/player-core";
import { PlayerShell } from "./PlayerShell";
import { derivePlayerStagePresentationV1 } from "./player-presentation-adapter";
import { PlayerCharacterImage } from "./PlayerCharacterImage";
afterEach(()=>{localStorage.clear();vi.restoreAllMocks();vi.useRealTimers();});
const media=[{assetId:"actor",displayName:"原表情",mimeType:"image/png",url:"data:image/png;base64,AA=="},{assetId:"smile",displayName:"微笑",mimeType:"image/png",url:"data:image/png;base64,AQ=="}];
function project(){const p=createProjectTemplate("表情交接","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId;
 return {...p,settings:withProjectSettings(p.settings,{text:{revealMode:"instant"}}),assets:{...p.assets,assets:[{assetId:"actor",kind:"character"},{assetId:"smile",kind:"character"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[
 {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=breathe motionLoop=true motionEnter=rise-in motionEnterDuration=800ms motionIdleDelay=100ms"},
 {id:"one",kind:"narration",textId:"one_words",text:"切换前"},
 {id:"change",kind:"direction",command:"show",summary:"action=show asset=smile slot=main x=25 y=80 scale=0.9 motion=none motionHandoff=keep portraitFade=400ms"},
 {id:"two",kind:"narration",textId:"two_words",text:"换表情"},
 {id:"reaction",kind:"direction",command:"show",summary:"action=show asset=smile slot=main x=25 y=80 scale=0.9 motion=nod motionHandoff=reaction motionDuration=600ms motionRepeat=2"},
 {id:"three",kind:"narration",textId:"three_words",text:"点头回应"},
 {id:"stop",kind:"direction",command:"show",summary:"action=show asset=smile slot=main x=25 y=80 scale=0.9 motion=none"},
 {id:"four",kind:"narration",textId:"four_words",text:"停止"},{id:"end",kind:"end",endingName:"结束"}]}}};}
it("carries only a new reaction through Compiler/Core/Host, history and saved session",()=>{
 const p=project();let core=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"});
 const original=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});
 const kept=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 expect(kept).toMatchObject({assetId:"smile",motionKey:original.motionKey,motionIdleKey:original.motionIdleKey,portraitFade:400,motion:{kind:"breathe",loop:true}});
 core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});
 const reacted=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 expect(reacted).toMatchObject({motionKey:original.motionKey,motionIdleKey:original.motionIdleKey,reactionStartDelay:0,motion:{composition:{reaction:{kind:"nod",duration:600,repeat:2}}}});
 expect(reacted.motionReactionKey).not.toBe(original.motionReactionKey);
 const saved=createPlayerCoreSessionSaveV1(core);if(!saved.ok)throw Error("save failed");
 const loaded=loadPlayerCoreSessionSaveV1(createPlayerCore(p),saved.serialized);if(!loaded.ok)throw Error(JSON.stringify(loaded.diagnostics));
 expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(loaded.state),media).characters[0]).toEqual(reacted);
 const back=dispatchPlayerCoreIntentV1(core,p,{kind:"back"});
 expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(back),media).characters[0]).toEqual(kept);
 const forward=dispatchPlayerCoreIntentV1(back,p,{kind:"forward"});
 expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(forward),media).characters[0]).toEqual(reacted);
});
it("renders the new reaction in a muted player without discarding the breathing channel",async()=>{
 const p=project(),view=render(<PlayerShell project={p} mediaAssets={media} editorPreview={{autoStart:true}}/>);await act(async()=>{});
 const next=()=>fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));
 fireEvent.load(view.container.querySelector('[data-stage-slot="main"]')!);next();await act(async()=>{});
 let image=view.container.querySelector('[data-stage-slot="main"]') as HTMLElement;
 expect(image.dataset.assetId).toBe("smile");expect(image.style.animationName).toContain("story-combo-idle-breathe");
 expect(view.container.querySelector('[data-portrait-outgoing]')).not.toBeNull();
 fireEvent.load(image);expect(view.container.querySelector('[data-portrait-layer="main"]')).toHaveAttribute("data-portrait-fading","true");
 next();await act(async()=>{});image=view.container.querySelector('[data-stage-slot="main"]') as HTMLElement;
 expect(image.style.animationName).toBe("story-combo-enter-rise-in, story-combo-idle-breathe, story-combo-react-nod");
 expect(image.style.animationDelay).toBe("0ms, 900ms, 0ms");expect(image.style.transform).toContain("scale(0.9)");
 expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted","true");
 next();await act(async()=>{});expect(view.container.querySelector('[data-stage-slot="main"]')).toHaveAttribute("data-story-motion","none");
});
it("bounds rapid image changes, clears failed outgoing art and resumes cleanup after a pause",()=>{
 vi.useFakeTimers();const state=dispatchPlayerCoreIntentV1(createPlayerCore(project()),project(),{kind:"primary"}),character=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state),media).characters[0]!;
 const report=vi.fn(),fail=vi.fn(),props={generation:0,onResourceState:report,onResourceFailure:fail};
 const view=render(<PlayerCharacterImage {...props} character={character}/>);fireEvent.load(view.container.querySelector('[data-stage-slot]')!);
 const changed={...character,assetId:"smile",url:media[1]!.url,displayName:"微笑",portraitFade:400};
 view.rerender(<PlayerCharacterImage {...props} character={changed} paused/>);fireEvent.load(view.container.querySelector('[data-stage-slot]')!);
 act(()=>vi.advanceTimersByTime(1000));expect(view.container.querySelectorAll('[data-portrait-outgoing]')).toHaveLength(1);
 view.rerender(<PlayerCharacterImage {...props} character={changed}/>);act(()=>vi.advanceTimersByTime(700));expect(view.container.querySelector('[data-portrait-outgoing]')).toBeNull();
 view.rerender(<PlayerCharacterImage {...props} character={{...changed,assetId:"third",url:"data:image/png;base64,Ag=="}}/>);
 view.rerender(<PlayerCharacterImage {...props} character={{...changed,assetId:"fourth",url:"data:image/png;base64,Aw=="}}/>);
 expect(view.container.querySelectorAll('[data-portrait-outgoing]')).toHaveLength(1);
 fireEvent.error(view.container.querySelector('[data-stage-slot]')!);expect(view.container.querySelector('[data-portrait-outgoing]')).toBeNull();expect(fail).toHaveBeenCalledOnce();
});
it("captures playheads before image detachment and restarts only a newly requested reaction",()=>{
 const original=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"getAnimations"),cache=new WeakMap<HTMLElement,Animation[]>();
 Object.defineProperty(HTMLElement.prototype,"getAnimations",{configurable:true,value:function(this:HTMLElement){
  if(!this.hasAttribute("data-story-motion"))return [...this.querySelectorAll<HTMLElement>("[data-story-motion]")].flatMap(el=>el.getAnimations());
  const names=this.style.animationName.split(", ").filter(Boolean),old=cache.get(this);
  if(old?.map(a=>(a as CSSAnimation).animationName).join(", ") === names.join(", "))return old;
  const animations=names.map(animationName=>{const animation={animationName,currentTime:0 as number|null,playState:"running",effect:{},timeline:{},cancel(){animation.currentTime=null;animation.playState="idle";}};return animation as unknown as Animation;});cache.set(this,animations);return animations;
 }});
 try{
  const p=project(),state=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"}),character=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state),media).characters[0]!,props={generation:0,onResourceState:vi.fn(),onResourceFailure:vi.fn()};
  const view=render(<PlayerCharacterImage {...props} character={character}/>),first=view.container.querySelector<HTMLElement>('[data-stage-slot]')!;
  fireEvent.load(first);const [entrance,idle]=first.getAnimations();entrance!.currentTime=800;idle!.currentTime=4500;
  const changed={...character,assetId:"smile",url:media[1]!.url,portraitFade:400};view.rerender(<PlayerCharacterImage {...props} character={changed}/>);
  const second=view.container.querySelector<HTMLElement>('[data-stage-slot]')!,transferred=second.getAnimations();
  expect(second).not.toBe(first);expect(Number(transferred[0]!.currentTime)).toBeGreaterThanOrEqual(800);expect(Number(transferred[1]!.currentTime)).toBeGreaterThanOrEqual(4500);
  const reaction={kind:"nod" as const,duration:600,strength:1,easing:"ease-in-out" as const,repeat:2};
  view.rerender(<PlayerCharacterImage {...props} character={{...changed,motionReactionKey:"new-reaction",reactionStartDelay:100,motion:{...changed.motion!,composition:{...changed.motion!.composition!,reaction}}}}/>);
  const reacted=view.container.querySelector<HTMLElement>('[data-stage-slot]')!.getAnimations();
  expect(Number(reacted[1]!.currentTime)).toBeGreaterThanOrEqual(4500);expect(reacted[2]!.currentTime).toBe(0);
  view.unmount();
 }finally{if(original)Object.defineProperty(HTMLElement.prototype,"getAnimations",original);else delete (HTMLElement.prototype as unknown as {getAnimations?:unknown}).getAnimations;}
});
