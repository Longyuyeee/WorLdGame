import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_NUMBER } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { skinPreviewProject } from "./player-skin-preview";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(()=>{vi.restoreAllMocks();localStorage.clear();if(original)Object.defineProperty(HTMLElement.prototype,"animate",original);else Reflect.deleteProperty(HTMLElement.prototype,"animate");});
function animations(){
  vi.spyOn(document,"hidden","get").mockReturnValue(false);vi.spyOn(document,"hasFocus").mockReturnValue(false);
  vi.spyOn(HTMLElement.prototype,"getBoundingClientRect").mockReturnValue({left:0,top:0,right:200,bottom:50,width:200,height:50,x:0,y:0,toJSON:()=>({})});
  const rows:{target:HTMLElement;options:KeyframeAnimationOptions;finish:()=>void;cancel:ReturnType<typeof vi.fn>}[]=[];
  Object.defineProperty(HTMLElement.prototype,"animate",{configurable:true,value:vi.fn(function(this:HTMLElement,_frames:Keyframe[],options:KeyframeAnimationOptions){let finish!:()=>void,reject!:()=>void;const finished=new Promise<void>((yes,no)=>{finish=yes;reject=no;}),cancel=vi.fn(reject);rows.push({target:this,options,finish,cancel});return {finished,cancel};})});return rows;
}
const motion={entrance:{...cue("entrance","rise"),duration:400,delay:80},emphasis:{...cue("emphasis","glow"),loop:true},exit:cue("exit","sink")};
function fixture(whole=false,reduce=false,hide=false){
  const base=skinPreviewProject(createProjectTemplate("分支装饰","018f08d8-71a1-7bc2-a627-2f4a843ee579"),"choice","decoration_player")!;
  return applyWebPlayerAppearance({...base,settings:withProjectSettings(base.settings,{accessibility:{reduceMotion:reduce}})},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),readingObjects:{choice:whole?{feedback:{exit:cue("exit","fade-out")}}:{},choicePrompt:{motion,prompt:{visible:!hide}},choiceNumber:{motion,number:{...DEFAULT_WEB_READING_NUMBER,display:hide?"hide":"show"},stagger:{enabled:true,delay:140,order:"reverse"}}}}});
}
const normal={autoStart:true};
it("animates real prompt and each number in independent order, then leaves inert copies while the branch advances immediately",async()=>{
  const rows=animations(),view=render(<PlayerShell project={fixture()} editorPreview={normal}/>),numbers=[...view.container.querySelectorAll('[data-choice-number]')];
  expect(numbers.map(node=>node.textContent)).toEqual(["1","2"]);
  const entries=rows.filter(row=>row.options.id==="layout-entrance");expect(entries).toHaveLength(3);
  expect(numbers.map(node=>entries.find(row=>row.target===node)!.options.delay)).toEqual([220,80]);
  await act(async()=>entries.forEach(row=>row.finish()));expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(3);
  fireEvent.click(screen.getByRole("button",{name:/现在就去/u}));expect(screen.getByText("外观片段预览完成")).toBeVisible();
  const layers=[...view.container.querySelectorAll('[data-layout-exit-layer]')];expect(layers).toHaveLength(3);layers.forEach(layer=>{expect(layer).toHaveAttribute("inert");expect(layer).toHaveAttribute("aria-hidden","true");expect(layer.querySelector('[id]')).toBeNull();});
  await act(async()=>rows.filter(row=>row.options.id==="layout-exit").forEach(row=>row.finish()));expect(view.container.querySelector('[data-layout-exit-layer]')).toBeNull();
});
it("uses the existing whole-choice exit once and suppresses hidden or reduced decoration animation",async()=>{
  const rows=animations(),view=render(<PlayerShell project={fixture(true)} editorPreview={normal}/>);fireEvent.keyDown(window,{key:"2"});expect(screen.getByText("外观片段预览完成")).toBeVisible();expect(view.container.querySelectorAll('.player-choice-exit-layer')).toHaveLength(1);expect(view.container.querySelector('[data-layout-exit-layer]')).toBeNull();
  await act(async()=>rows.filter(row=>row.options.id==="layout-exit").forEach(row=>row.finish()));view.unmount();const before=rows.length;
  const hidden=render(<PlayerShell project={fixture(false,false,true)} editorPreview={normal}/>);expect(rows).toHaveLength(before);expect(hidden.container.querySelector('[data-choice-number]')).toBeNull();hidden.unmount();
  render(<PlayerShell project={fixture(false,true)} editorPreview={normal}/>);expect(rows).toHaveLength(before);fireEvent.keyDown(window,{key:"1"});expect(screen.getByText("外观片段预览完成")).toBeVisible();expect(rows).toHaveLength(before);
});
it("keeps decoration previews and paused stage editing muted and blocks pointer and shortcut choices until normal playback returns",()=>{
  animations();const project=fixture(false,false,true),demo={...normal,readingObject:{target:"choiceNumber" as const,state:"normal" as const,motionPreview:{phase:"exit" as const,serial:1}}},view=render(<PlayerShell project={project} editorPreview={demo}/>);
  expect(view.container.querySelectorAll('[data-choice-number]')).toHaveLength(2);expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');expect(view.container.querySelector('.player-choice')).toHaveAttribute('inert');
  fireEvent.click(screen.getByRole('button',{name:/现在就去/u,hidden:true}));fireEvent.keyDown(window,{key:'2'});expect(screen.queryByText('外观片段预览完成')).toBeNull();
  view.rerender(<PlayerShell project={project} editorPreview={{...normal,layoutMotionPaused:true,readingObject:{target:'choicePrompt',state:'normal'}}}/>);fireEvent.keyDown(window,{key:'1'});expect(screen.queryByText('外观片段预览完成')).toBeNull();
  view.rerender(<PlayerShell project={project} editorPreview={normal}/>);expect(view.container.querySelector('[data-choice-number]')).toBeNull();fireEvent.keyDown(window,{key:'1'});expect(screen.getByText('外观片段预览完成')).toBeVisible();
});
