import { act,fireEvent,render,screen,waitFor } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import { readStoryMotion,storyMotionParameters } from "@world-studio/story-core";
import { PlayerShell } from "./PlayerShell";
import { characterMotionHasPivot,characterMotionRender } from "./character-motion-space";
import { characterReactionKeyframes } from "./character-reaction-sequence";

it("compiles spatial parameters into the muted player, tracks live box sizes and preserves them across reading",async()=>{
 const callbacks:ResizeObserverCallback[]=[],disconnect=vi.fn();
 vi.stubGlobal("ResizeObserver",class {constructor(callback:ResizeObserverCallback){callbacks.push(callback);}observe(){}disconnect(){disconnect();}});
 const width=vi.spyOn(HTMLElement.prototype,"offsetWidth","get").mockImplementation(function(this:HTMLElement){return this.classList.contains("player-stage-character")?300:0;}),height=vi.spyOn(HTMLElement.prototype,"offsetHeight","get").mockImplementation(function(this:HTMLElement){return this.classList.contains("player-stage-character")?600:0;});
 const stageWidth=vi.spyOn(HTMLElement.prototype,"clientWidth","get").mockReturnValue(1000),stageHeight=vi.spyOn(HTMLElement.prototype,"clientHeight","get").mockReturnValue(600);
 try {
  const p=createProjectTemplate("相对动作","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId,source="action=show asset=actor slot=main x=25 y=80 scale=0.9 rotation=3 motion=float motionLoop=true motionOffsetX=8 motionOffsetY=-3 motionRotation=-6 motionScale=1.02 motionUnit=stage motionPivotX=50 motionPivotY=100 motionReaction=nod motionReactionOffsetX=2 motionReactionOffsetY=0 motionReactionRotation=5 motionReactionScale=1 motionReactionUnit=character motionReactionPivotX=25 motionReactionPivotY=50 motionReaction2=shake motionReaction2OffsetX=-3 motionReaction2OffsetY=0 motionReaction2Rotation=-2 motionReaction2Scale=1 motionReaction2Unit=stage motionReaction2PivotX=50 motionReaction2PivotY=0";
  const project=loadProject(saveProject({...p,assets:{...p.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[id]:{schemaVersion:1,sceneId:id,statements:[{id:"show",kind:"direction",command:"show",summary:source},{id:"one",kind:"narration",textId:"words",text:"围绕脚底浮动"},{id:"two",kind:"narration",textId:"words2",text:"接着阅读"},{id:"end",kind:"end",endingName:"完成"}]}}}));
  const view=render(<PlayerShell project={project} mediaAssets={[{assetId:"actor",displayName:"人物",mimeType:"image/png",url:"data:image/png;base64,AA=="}]} editorPreview={{autoStart:true}}/>);await act(async()=>{});
  const actor=view.container.querySelector('[data-stage-slot="main"]') as HTMLElement;
  expect(view.container.querySelector('main')).toHaveAttribute("data-player-muted","true");expect(actor).toHaveAttribute("data-story-space","true");expect(actor.style.transform).toContain("translate(-50%, -100%) scale(0.9) rotate(3deg)");
  expect(actor.style.getPropertyValue("--story-stage-width")).toBe("1000px");expect(actor.style.getPropertyValue("--story-art-width")).toBe("300px");
  const frames=view.container.querySelector('style[data-character-reaction-sequence]')?.textContent!;expect(frames).toContain("var(--story-art-width, 0px) * var(--story-actor-scale, 1)");expect(frames).toContain("var(--story-stage-width, 0px)");expect(frames).toContain("--story-react-pivot-x:");
  stageWidth.mockReturnValue(700);act(()=>callbacks.forEach(callback=>callback([],{} as ResizeObserver)));await waitFor(()=>expect(actor.style.getPropertyValue("--story-stage-width")).toBe("700px"));
  fireEvent.click(screen.getByRole("button",{name:"继续下一句"}));await act(async()=>{});expect(view.container.querySelector('[data-stage-slot="main"]')).toBe(actor);expect(screen.getByText("接着阅读")).toBeVisible();view.unmount();expect(disconnect).toHaveBeenCalled();
 } finally {width.mockRestore();height.mockRestore();stageWidth.mockRestore();stageHeight.mockRestore();vi.unstubAllGlobals();}
});
it("normalizes pivot rendering without changing portable motion, and each sequence step carries its own pivot and unit",()=>{
 const motion=readStoryMotion("show","show",{motion:"nod",motionOffsetX:"2",motionOffsetY:"0",motionRotation:"-6",motionScale:"1",motionUnit:"character",motionPivotX:"50",motionPivotY:"100"})!,before=storyMotionParameters(motion),render=characterMotionRender(motion)!;
 expect(render.composition?.reaction?.shape).toEqual(motion.shape);expect(storyMotionParameters(motion)).toEqual(before);expect(characterMotionHasPivot(motion)).toBe(true);
 const group={...render,composition:{...render.composition!,reactionTail:[{clip:{...render.composition!.reaction!,shape:{x:4,y:0,rotation:3,scale:1,unit:"stage" as const,pivotX:20,pivotY:30}},delay:300}]}};
 const css=characterReactionKeyframes(group)!;expect(css).toContain("var(--story-art-width, 0px) * var(--story-actor-scale, 1) * 0.02");expect(css).toContain("var(--story-stage-width, 0px) * 0.04");expect(css).toContain("* -0.3");expect(css).toContain("* -0.7");
 const old=readStoryMotion("show","show",{motion:"nod"})!;expect(characterMotionRender(old)).toBe(old);
});
