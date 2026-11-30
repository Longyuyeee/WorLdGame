import { act,fireEvent,render,screen } from "@testing-library/react";
import { expect,it } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { createPlayerCore,dispatchPlayerCoreIntentV1,createPlayerCoreSnapshotV1,createPlayerCoreSessionSaveV1,loadPlayerCoreSessionSaveV1 } from "@world-studio/player-core";
import { derivePlayerStagePresentationV1 } from "./player-presentation-adapter";
import { PlayerShell } from "./PlayerShell";
import { characterReactionKeyframes,characterReactionSequenceName } from "./character-reaction-sequence";

const queue="motion=none motionHandoff=reaction motionReaction=nod motionReactionDuration=500ms motionReactionRepeat=2 motionReactionDelay=150ms motionReaction2=shake motionReaction2Duration=250ms motionReaction2Repeat=2 motionReaction2Delay=200ms motionReaction3=pulse motionReaction3Duration=600ms motionReaction3Delay=350ms motionExit=slide-out motionExitAfter=after-reaction motionExitDelay=300ms motionExitDuration=900ms";
const media=[{assetId:"actor",displayName:"人物",mimeType:"image/png",url:"data:image/png;base64,AA=="}];
function finish(element:Element,name:string){const event=new Event("animationend",{bubbles:true});Object.defineProperty(event,"animationName",{value:name});fireEvent(element,event);}
function project(){const p=createProjectTemplate("连续人物反应","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId;
 return {...p,settings:withProjectSettings(p.settings,{text:{revealMode:"instant"}}),assets:{...p.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[
  {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=float motionLoop=true motionOffsetX=10 motionOffsetY=-12 motionRotation=1 motionScale=1.008 motionEnter=rise-in motionEnterDuration=800ms motionReaction=nod motionReaction2=pulse motionReaction2Delay=120ms"},
  {id:"one",kind:"narration",textId:"one_words",text:"开始"},
  {id:"keep",kind:"direction",command:"show",summary:"action=show asset=actor slot=main motion=none motionHandoff=keep"},{id:"two",kind:"narration",textId:"two_words",text:"保持整组"},
  {id:"response",kind:"direction",command:"show",summary:`action=show asset=actor slot=main x=25 y=80 scale=0.9 ${queue}`},{id:"three",kind:"narration",textId:"three_words",text:"新的连续回应"},{id:"four",kind:"narration",textId:"four_words",text:"阅读照常继续"},{id:"end",kind:"end",endingName:"完成"}]}}};}
it("retains or replaces the whole response group through real host handoff, history and session save",()=>{
 const p=project();let core=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"});
 const first=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});const kept=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 expect(kept.motion?.composition?.reactionTail).toEqual(first.motion?.composition?.reactionTail);expect(kept.motionReactionKey).toBe(first.motionReactionKey);
 core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});const changed=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;
 expect(changed.motion?.kind).toBe("float");expect(changed.motion?.shape).toEqual(first.motion?.shape);expect(changed.motion?.composition?.reactionTail).toHaveLength(2);expect(changed.exitStartDelay).toBe(3100);expect(changed.motionReactionKey).not.toBe(first.motionReactionKey);
 const saved=createPlayerCoreSessionSaveV1(core);if(!saved.ok)throw Error("save failed");const loaded=loadPlayerCoreSessionSaveV1(createPlayerCore(p),saved.serialized);if(!loaded.ok)throw Error("load failed");
 expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(loaded.state),media).characters[0]).toEqual(changed);
 const back=dispatchPlayerCoreIntentV1(core,p,{kind:"back"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(back),media).characters[0]!.motion?.composition?.reactionTail).toEqual(kept.motion?.composition?.reactionTail);
 const forward=dispatchPlayerCoreIntentV1(back,p,{kind:"forward"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(forward),media).characters[0]).toEqual(changed);
});
it("renders one finite sequence track, preserves it during reading and only hides on the exit end",async()=>{
 const p=project(),view=render(<PlayerShell project={p} mediaAssets={media} editorPreview={{autoStart:true}}/>);await act(async()=>{});
 fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});
 const actor=view.container.querySelector('[data-stage-slot="main"]') as HTMLElement;
 expect(actor.style.animationName).toMatch(/story-combo-react-sequence-/u);expect(actor.style.animationDuration).toContain("2650ms");expect(actor.style.animationDelay).toBe("0ms, 800ms, 150ms, 3100ms");
 expect(actor.style.transform).toBe("translate(-50%, -100%) scale(0.9) rotate(0deg)");expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
 expect(view.container.querySelector('style[data-character-reaction-sequence]')?.textContent).toContain('--story-react-x:-3px');
 fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});expect(view.container.querySelector('[data-stage-slot="main"]')).toBe(actor);expect(screen.getByText("阅读照常继续")).toBeVisible();
 const reaction=actor.style.animationName.split(', ').find(name=>name.startsWith('story-combo-react-sequence-'))!;
 finish(actor,reaction);expect(actor).not.toHaveAttribute('data-story-exit-finished','true');
 finish(actor,'story-combo-exit-slide-out');await act(async()=>{});expect(actor).toHaveAttribute('data-story-exit-finished','true');
});
it("generates deterministic bounded keyframes for repeats, still gaps and a final neutral pose",()=>{
 const p=project();let core=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"});core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});
 const motion=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!.motion!,css=characterReactionKeyframes(motion)!;
 expect(css).toContain(`@keyframes ${characterReactionSequenceName(motion)}`);expect(css).toContain('100%{--story-react-x:0px;--story-react-y:0px;--story-react-rotate:0deg;--story-react-scale:1;');
 const percentages=[...css.matchAll(/([\d.]+)%\{/gu)].map(match=>Number(match[1]));expect(percentages[0]).toBe(0);expect(percentages.at(-1)).toBe(100);expect(percentages.every((p,index)=>p>=0 && p<=100 && (index === 0 || p>percentages[index-1]!))).toBe(true);
 expect(characterReactionKeyframes({...motion,composition:{...motion.composition!,reactionTail:motion.composition!.reactionTail!.map((step,index)=>index === 0?{...step,delay:300}:step)}})).not.toBe(css);
});
