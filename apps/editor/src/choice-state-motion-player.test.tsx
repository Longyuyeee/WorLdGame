import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_CHOICE_MOTION_TIMING, DEFAULT_WEB_READING_NUMBER, type WebChoiceMotionTiming } from "@world-studio/project-domain";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { PlayerChoiceDecoration } from "../../player-shell/src/PlayerChoiceDecoration";
import { skinPreviewProject } from "./player-skin-preview";
const original=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"animate");
afterEach(()=>{vi.restoreAllMocks();localStorage.clear();if(original)Object.defineProperty(HTMLElement.prototype,"animate",original);else Reflect.deleteProperty(HTMLElement.prototype,"animate");});
function animations(){vi.spyOn(document,"hidden","get").mockReturnValue(false);vi.spyOn(document,"hasFocus").mockReturnValue(false);const rows:{target:HTMLElement;options:KeyframeAnimationOptions;finish:()=>void;cancel:ReturnType<typeof vi.fn>}[]=[];Object.defineProperty(HTMLElement.prototype,"animate",{configurable:true,value:vi.fn(function(this:HTMLElement,_frames:Keyframe[],options:KeyframeAnimationOptions){let finish!:()=>void,reject!:()=>void;const finished=new Promise<void>((yes,no)=>{finish=yes;reject=no;}),cancel=vi.fn(reject);rows.push({target:this,options,finish,cancel});return {finished,cancel};})});return rows;}
function policy(patch:Partial<Pick<WebChoiceMotionTiming,"when"|"replay"|"stop"|"retrigger">>={}):WebChoiceMotionTiming{return {...DEFAULT_WEB_CHOICE_MOTION_TIMING,...patch};}
const motion={entrance:cue("entrance","fade"),emphasis:{...cue("emphasis","glow"),loop:true}};
function fixture(when:WebChoiceMotionTiming["when"]="engaged",target:"choiceNumber"|"choicePrompt"="choiceNumber",enter=true){
 const base=skinPreviewProject(createProjectTemplate("分支联动","018f08d8-71a1-7bc2-a627-2f4a843ee591"),"choice","choice_state_player")!;
 return applyWebPlayerAppearance(base,{
  ...DEFAULT_WEB_PLAYER_APPEARANCE,
  skin:{...defaultWebPlayerSkin(),readingObjects:{
   choice:{feedback:{hover:cue("hover","lift")}},
   [target]:{motion:enter?motion:{emphasis:motion.emphasis},choiceMotionTiming:policy({when}),...(target === "choiceNumber"?{number:{...DEFAULT_WEB_READING_NUMBER,display:"show" as const}}:{})}
  }}
 });
}

function pointer(target:Element,type:string,relatedTarget:Element|null=null,pointerType="mouse"){const event=new Event(type,{bubbles:true});Object.defineProperties(event,{relatedTarget:{value:relatedTarget},pointerType:{value:pointerType}});fireEvent(target,event);}
const normal={autoStart:true,readingObject:{target:"choiceNumber" as const,state:"normal" as const}};
it("coalesces hover and keyboard focus for each number, preserves another focused number and never delays branch selection",async()=>{
 const rows=animations(),view=render(<PlayerShell project={fixture()} editorPreview={normal}/>),buttons=screen.getAllByRole("button",{name:/现在就去|把心意写/u}),numbers=[...view.container.querySelectorAll('[data-choice-number]')],hash=view.container.querySelector('main')!.getAttribute('data-runtime-state-hash');
 pointer(buttons[0]!,"pointerover");fireEvent.focusIn(buttons[0]!);pointer(buttons[0]!,"pointerout");await act(async()=>rows.filter(row=>row.options.id==="layout-entrance").forEach(row=>row.finish()));
 const emphasis=()=>rows.filter(row=>row.options.id==="layout-emphasis");expect(emphasis().map(row=>row.target)).toEqual([numbers[0]]);
 pointer(buttons[1]!,"pointerover");expect(emphasis().map(row=>row.target)).toEqual([numbers[0],numbers[1]]);expect(emphasis()[0]!.cancel).not.toHaveBeenCalled();fireEvent.focusOut(buttons[0]!);expect(emphasis()[0]!.cancel).toHaveBeenCalled();expect(emphasis()[1]!.cancel).not.toHaveBeenCalled();pointer(buttons[1]!,"pointerout");expect(emphasis()[1]!.cancel).toHaveBeenCalled();expect(view.container.querySelector('main')!.getAttribute('data-runtime-state-hash')).toBe(hash);
 fireEvent.keyDown(window,{key:"2"});expect(screen.getByText("外观片段预览完成")).toBeVisible();
});
it("replaces obsolete entrance-pending prompt events and follows hover before focus without replaying entrance",async()=>{
 const rows=animations(),view=render(<PlayerShell project={fixture("engaged","choicePrompt")} editorPreview={normal}/>),buttons=screen.getAllByRole("button",{name:/现在就去|把心意写/u}),prompt=view.container.querySelector('[data-reading-object="choicePrompt"]')!;
 pointer(buttons[0]!,"pointerover");pointer(buttons[1]!,"pointerover");pointer(buttons[1]!,"pointerout");await act(async()=>rows.filter(row=>row.options.id==="layout-entrance").forEach(row=>row.finish()));expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(0);
 pointer(buttons[1]!,"pointerover");fireEvent.focusIn(buttons[0]!);expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(1);pointer(buttons[1]!,"pointerout");expect(rows.filter(row=>row.options.id==="layout-emphasis").map(row=>row.target)).toEqual([prompt,prompt]);expect(rows.filter(row=>row.options.id==="layout-entrance")).toHaveLength(1);
});
it("counts actual first plays and supports keep, ignore and later replay while hidden hosts cancel playback",async()=>{
 const rows=animations(),initial={hovered:null,focused:null,current:null},hover={...initial,hovered:0};
 function Host({state=initial,timing=policy({replay:"once"}),enabled=true}:{state?:typeof initial|typeof hover;timing?:WebChoiceMotionTiming;enabled?:boolean}){return <main className="player-shell"><PlayerChoiceDecoration target="choiceNumber" identity="number" index={0} skin={{...defaultWebPlayerSkin(),readingObjects:{choiceNumber:{motion:{emphasis:cue("emphasis","glow")},choiceMotionTiming:timing}}}} media={[]} motionEnabled={enabled} interaction={state}>1</PlayerChoiceDecoration></main>;}
 const view=render(<Host/>);view.rerender(<Host state={hover}/>);await act(async()=>rows[0]!.finish());view.rerender(<Host/>);view.rerender(<Host state={hover}/>);expect(rows).toHaveLength(1);
 const each=policy({stop:"keep",retrigger:"ignore"});view.rerender(<Host timing={each} state={hover}/>);expect(rows).toHaveLength(2);view.rerender(<Host timing={each}/>);expect(rows[1]!.cancel).not.toHaveBeenCalled();view.rerender(<Host timing={each} state={hover}/>);expect(rows).toHaveLength(2);await act(async()=>rows[1]!.finish());view.rerender(<Host timing={each}/>);view.rerender(<Host timing={each} state={hover}/>);expect(rows).toHaveLength(3);view.rerender(<Host timing={each} state={hover} enabled={false}/>);expect(rows[2]!.cancel).toHaveBeenCalled();
});
it("ignores touch hover and focus, resumes keyboard focus and follows the actual highlight without confirming a branch",()=>{
 const rows=animations(),project=fixture("focus","choiceNumber",false),view=render(<PlayerShell project={project} editorPreview={normal}/>),button=screen.getByRole("button",{name:/现在就去/u});pointer(button,"pointerdown",null,"touch");pointer(button,"pointerover",null,"touch");fireEvent.focusIn(button);expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(0);fireEvent.keyDown(document,{key:"Tab"});fireEvent.focusIn(button);expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(1);
 view.unmount();const next=render(<PlayerShell project={fixture("current","choiceNumber",false)} editorPreview={normal}/>),numbers=[...next.container.querySelectorAll('[data-choice-number]')],before=rows.length;expect(rows.at(-1)!.target).toBe(numbers[0]);fireEvent.keyDown(window,{key:"ArrowDown"});expect(rows.length).toBeGreaterThan(before);expect(rows.at(-1)!.target).toBe(numbers[1]);expect(screen.queryByText("外观片段预览完成")).toBeNull();
});
it("accepts ordered opted-in trial signals, previews existing button feedback and keeps story and player input inert and muted",async()=>{
 const rows=animations(),project=fixture(),value={hovered:null,focused:null,current:0,serial:1},view=render(<PlayerShell project={project} editorPreview={{...normal,layoutVariablePreviewToken:"choice_test",readingObject:{target:"choiceNumber",state:"normal",choiceMotionTest:value}}}/>);await act(async()=>rows.filter(row=>row.options.id==="layout-entrance").forEach(row=>row.finish()));
 const send=(revision:number,patch:Record<string,unknown>={},token="choice_test",source:Window|null=window)=>fireEvent(window,new MessageEvent("message",{source,data:{kind:"world-choice-motion-test-set",token,projectId:project.manifest.projectId,revision,value:{...value,hovered:0,...patch}}}));
 send(1,{},"wrong");send(1,{},"choice_test",null);send(1,{focused:"yes"});expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(0);send(2);expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(1);expect(rows.filter(row=>row.options.id==="layout-hover")).toHaveLength(1);send(1,{hovered:1});expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(1);send(3,{hovered:1,current:1});expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(2);
 expect(view.container.querySelector('.player-choice')).toHaveAttribute('inert');expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');fireEvent.keyDown(window,{key:'2'});expect(screen.queryByText('外观片段预览完成')).toBeNull();expect(view.container.querySelectorAll('[data-player-selected="true"]')).toHaveLength(1);
});
