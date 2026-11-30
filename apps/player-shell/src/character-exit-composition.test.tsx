import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { createPlayerCore, dispatchPlayerCoreIntentV1, createPlayerCoreSnapshotV1, createPlayerCoreSessionSaveV1, loadPlayerCoreSessionSaveV1 } from "@world-studio/player-core";
import { PlayerShell } from "./PlayerShell";
import { PlayerCharacterImage } from "./PlayerCharacterImage";
import { derivePlayerStagePresentationV1 } from "./player-presentation-adapter";
afterEach(()=>{localStorage.clear();vi.restoreAllMocks();});
const media=[{assetId:"actor",displayName:"人物",mimeType:"image/png",url:"data:image/png;base64,AA=="},{assetId:"smile",displayName:"微笑",mimeType:"image/png",url:"data:image/png;base64,AQ=="}];
function project(){const p=createProjectTemplate("告别","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId;return {...p,settings:withProjectSettings(p.settings,{text:{revealMode:"instant"}}),assets:{...p.assets,assets:[{assetId:"actor",kind:"character"},{assetId:"smile",kind:"character"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[
 {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=breathe motionDuration=2400ms motionLoop=true motionReaction=nod motionReactionDuration=500ms motionReactionRepeat=2 motionSequence=together motionExit=slide-out motionExitDirection=left motionExitDistance=80 motionExitDuration=700ms motionExitAfter=after-reaction motionExitDelay=200ms"},
 {id:"one",kind:"narration",textId:"one_words",text:"告别"},{id:"two",kind:"narration",textId:"two_words",text:"离开后仍可阅读"},
 {id:"keep",kind:"direction",command:"show",summary:"action=show asset=smile slot=main x=25 y=80 scale=0.9 motion=none motionHandoff=keep"},{id:"three",kind:"narration",textId:"three_words",text:"换图不重新登场"},
 {id:"replace",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=none"},{id:"four",kind:"narration",textId:"four_words",text:"明确重新出场"},{id:"end",kind:"end",endingName:"结束"}]}}};}
function finish(element:Element,name:string){const event=new Event("animationend",{bubbles:true});Object.defineProperty(event,"animationName",{value:name});fireEvent(element,event);}
it("plays exit separately from geometry and keeps finished art hidden through reading and keep handoffs",async()=>{
 const p=project(),view=render(<PlayerShell project={p} mediaAssets={media} editorPreview={{autoStart:true}}/>);await act(async()=>{});
 const actor=view.container.querySelector<HTMLElement>('[data-stage-slot="main"]')!;
 expect(actor.style.animationName).toBe("story-combo-idle-breathe, story-combo-react-nod, story-combo-exit-slide-out");expect(actor.style.animationDelay).toBe("0ms, 0ms, 1200ms");expect(actor.style.getPropertyValue("--story-exit-distance-x")).toBe("-80px");expect(actor.style.transform).toContain("scale(0.9)");
 finish(actor,"story-combo-react-nod");expect(actor).not.toHaveAttribute("data-story-exit-finished");finish(actor,"story-combo-exit-slide-out");expect(actor).toHaveAttribute("data-story-exit-finished","true");expect(actor).toHaveAttribute("aria-hidden","true");
 fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});expect(screen.getByText("离开后仍可阅读")).toBeVisible();expect(view.container.querySelector('[data-stage-slot="main"]')).toBe(actor);
 fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});const kept=view.container.querySelector('[data-stage-slot="main"]')!;expect(kept).toHaveAttribute("data-asset-id","smile");expect(kept).toHaveAttribute("data-story-exit-finished","true");
 fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});expect(view.container.querySelector('[data-stage-slot="main"]')).not.toHaveAttribute("data-story-exit-finished");expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted","true");
});
it("keeps exit configuration and its origin through a session save and history restore",()=>{
 const p=project();let core=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"});core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});core=dispatchPlayerCoreIntentV1(core,p,{kind:"primary"});
 const stage=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters[0]!;expect(stage).toMatchObject({assetId:"smile",exitStartDelay:1200,motion:{composition:{exit:{kind:"slide-out",direction:"left",distance:80}}}});
 const save=createPlayerCoreSessionSaveV1(core);if(!save.ok)throw Error("save failed");const loaded=loadPlayerCoreSessionSaveV1(createPlayerCore(p),save.serialized);if(!loaded.ok)throw Error(JSON.stringify(loaded.diagnostics));
 expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(loaded.state),media).characters[0]).toEqual(stage);
 const back=dispatchPlayerCoreIntentV1(core,p,{kind:"back"}),forward=dispatchPlayerCoreIntentV1(back,p,{kind:"forward"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(forward),media).characters[0]).toEqual(stage);
});
it("uses a final hidden pose for reduced effects and keeps it hidden when the setting is turned off",async()=>{
 const p=project(),reduced={...p,settings:withProjectSettings(p.settings,{accessibility:{reduceMotion:true}})},view=render(<PlayerShell project={reduced} mediaAssets={media} editorPreview={{autoStart:true}}/>);await act(async()=>{});
 expect(view.container.querySelector('[data-stage-slot]')).toHaveAttribute("data-story-exit-finished","true");view.unmount();
 const state=dispatchPlayerCoreIntentV1(createPlayerCore(p),p,{kind:"primary"}),character=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state),media).characters[0]!,props={generation:0,onResourceState:vi.fn(),onResourceFailure:vi.fn()};
 const component=render(<PlayerCharacterImage {...props} character={character} finishExitImmediately/>);component.rerender(<PlayerCharacterImage {...props} character={character}/>);expect(component.container.querySelector('[data-stage-slot]')).toHaveAttribute("data-story-exit-finished","true");
 component.rerender(<PlayerCharacterImage {...props} character={{...character,motionExitKey:"new_exit"}}/>);expect(component.container.querySelector('[data-stage-slot]')).not.toHaveAttribute("data-story-exit-finished");
});
