import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect,it } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { storyMotionStyle } from "./story-motion-style";
import { PlayerShell } from "./PlayerShell";

it("projects custom phase amplitudes without replacing the author's stage transform",async()=>{
 const p=createProjectTemplate("动作幅度","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId;
 const project={...p,assets:{...p.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[
  {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 rotation=3 motion=float motionLoop=true motionOffsetX=10 motionOffsetY=-12 motionRotation=1 motionScale=1.008 motionEnter=rise-in motionEnterOffsetX=-80 motionEnterOffsetY=8 motionEnterRotation=-3 motionEnterScale=0.96 motionReaction=nod motionReactionOffsetX=6 motionReactionOffsetY=2 motionReactionRotation=-5 motionReactionScale=1"},
  {id:"one",kind:"narration",textId:"one_words",text:"从侧面入场"},{id:"two",kind:"narration",textId:"two_words",text:"继续浮动"},{id:"end",kind:"end",endingName:"完成"}]}}};
 const view=render(<PlayerShell project={project} mediaAssets={[{assetId:"actor",displayName:"测试人物",mimeType:"image/png",url:"data:image/png;base64,AA=="}]} editorPreview={{autoStart:true}}/>);await act(async()=>{});
 const actor=view.container.querySelector('[data-stage-slot="main"]') as HTMLElement;
 expect(actor.style.transform).toBe("translate(-50%, -100%) scale(0.9) rotate(3deg)");
 expect(actor.style.getPropertyValue("--story-enter-offset-x")).toBe("-80px");expect(actor.style.getPropertyValue("--story-enter-peak-scale")).toBe("0.96");
 expect(actor.style.getPropertyValue("--story-idle-offset-y")).toBe("-12px");expect(actor.style.getPropertyValue("--story-react-angle")).toBe("-5deg");
 expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
 fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});
 expect(view.container.querySelector('[data-stage-slot="main"]')).toBe(actor);expect(screen.getByText("继续浮动")).toBeVisible();
});
it("uses absolute single-effect values and keeps the legacy low-strength scale precise",()=>{
 const base={kind:"pulse" as const,duration:600,strength:.25,easing:"linear" as const,repeat:1};
 expect(storyMotionStyle(base)).toMatchObject({"--story-motion-peak-scale":1.00875});
 expect(storyMotionStyle({...base,strength:2,shape:{x:0,y:-14,rotation:4,scale:.97}})).toMatchObject({"--story-motion-offset-y":"-14px","--story-motion-angle":"4deg","--story-motion-peak-scale":.97});
});
