import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_MOTION_TIMING, type WebReadingMotionTiming, type WebLayoutComponentMotion } from "@world-studio/project-domain";
import { PlayerReadingWindow } from "./PlayerReadingWindow";
import { PlayerShell } from "./PlayerShell";
import type { ReadingMotionState } from "./use-reading-motion-signal";
const original=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"animate");
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();localStorage.clear();if(original)Object.defineProperty(HTMLElement.prototype,"animate",original);else Reflect.deleteProperty(HTMLElement.prototype,"animate");});
function animationHost(){
 vi.spyOn(document,"hidden","get").mockReturnValue(false);const rows:{target:HTMLElement;options:KeyframeAnimationOptions;finish:()=>void;cancel:ReturnType<typeof vi.fn>}[]=[];
 Object.defineProperty(HTMLElement.prototype,"animate",{configurable:true,value:vi.fn(function(this:HTMLElement,_frames:Keyframe[],options:KeyframeAnimationOptions){let finish!:()=>void,reject!:()=>void;const finished=new Promise<void>((yes,no)=>{finish=yes;reject=no;}),cancel=vi.fn(reject);rows.push({target:this,options,finish,cancel});return {finished,cancel};})});return rows;
}
const initial:ReadingMotionState={lineKey:"one",ready:false,read:false,auto:false};
const timing=(patch:Partial<Pick<WebReadingMotionTiming,"when"|"replay"|"stop"|"retrigger">>={}):WebReadingMotionTiming=>({...DEFAULT_WEB_READING_MOTION_TIMING,when:"text-ready",replay:"line",...patch});
function Host({state=initial,policy=timing(),motion={emphasis:cue("emphasis","glow")},enabled=true}:{state?:ReadingMotionState;policy?:WebReadingMotionTiming;motion?:WebLayoutComponentMotion;enabled?:boolean}){
 return <main className="player-shell"><PlayerReadingWindow skin={{...defaultWebPlayerSkin(),readingObjects:{dialogue:{motion,motionTiming:policy}}}} preview={undefined} motionEnabled={enabled} motionState={state} bindElement={()=>{}}>阅读</PlayerReadingWindow></main>;
}
it("waits for entrance and the current line, discards obsolete pending events and never replays entrance on the next sentence",async()=>{
 const rows=animationHost(),motion={entrance:cue("entrance","fade"),emphasis:cue("emphasis","glow")},view=render(<Host motion={motion}/>);
 view.rerender(<Host motion={motion} state={{...initial,ready:true}}/>);expect(rows).toHaveLength(1);
 view.rerender(<Host motion={motion} state={{...initial,lineKey:"two"}}/>);await act(async()=>rows[0]!.finish());expect(rows).toHaveLength(1);
 const ready={...initial,lineKey:"two",ready:true};view.rerender(<Host motion={motion} state={ready}/>);expect(rows).toHaveLength(2);await act(async()=>rows[1]!.finish());
 view.rerender(<Host motion={motion} state={{...ready,ready:false}}/>);view.rerender(<Host motion={motion} state={ready}/>);expect(rows).toHaveLength(2);
 view.rerender(<Host motion={motion} state={{...ready,lineKey:"three"}}/>);expect(rows).toHaveLength(3);expect(rows.map(row=>row.options.id)).toEqual(["layout-entrance","layout-emphasis","layout-emphasis"]);
});
it("distinguishes once, each transition and ignore-while-playing without consuming a line that never played",async()=>{
 const rows=animationHost(),policy=timing({replay:"once"}),ready={...initial,ready:true},view=render(<Host policy={policy} state={ready}/>);expect(rows).toHaveLength(1);await act(async()=>rows[0]!.finish());
 view.rerender(<Host policy={policy} state={{...ready,lineKey:"two"}}/>);expect(rows).toHaveLength(1);
 const each=timing({replay:"each",retrigger:"ignore",stop:"keep"});view.rerender(<Host policy={each} state={initial}/>);view.rerender(<Host policy={each} state={ready}/>);expect(rows).toHaveLength(2);
 view.rerender(<Host policy={each} state={initial}/>);view.rerender(<Host policy={each} state={ready}/>);expect(rows).toHaveLength(2);await act(async()=>rows[1]!.finish());
 view.rerender(<Host policy={each} state={initial}/>);view.rerender(<Host policy={each} state={ready}/>);expect(rows).toHaveLength(3);
});
it("requires both completed text and a read page, cancels unmatching loops and resumes eligible loops after tab visibility",()=>{
 const rows=animationHost(),policy=timing({when:"page-read",replay:"each"}),motion={emphasis:{...cue("emphasis","float"),loop:true}},view=render(<Host policy={policy} motion={motion} state={{...initial,ready:true}}/>);expect(rows).toHaveLength(0);
 const read={...initial,ready:true,read:true};view.rerender(<Host policy={policy} motion={motion} state={read}/>);expect(rows).toHaveLength(1);
 vi.spyOn(document,"hidden","get").mockReturnValue(true);fireEvent(document,new Event("visibilitychange"));expect(rows[0]!.cancel).toHaveBeenCalled();vi.spyOn(document,"hidden","get").mockReturnValue(false);fireEvent(document,new Event("visibilitychange"));expect(rows).toHaveLength(2);
 view.rerender(<Host policy={policy} motion={motion} state={{...read,read:false}}/>);expect(rows[1]!.cancel).toHaveBeenCalled();fireEvent(document,new Event("visibilitychange"));expect(rows).toHaveLength(2);
});
it("uses auto state, preserves ongoing keep effects, honors restart and suppresses events during reduction",()=>{
 const rows=animationHost(),policy=timing({when:"auto",replay:"each",stop:"keep"}),motion={emphasis:{...cue("emphasis","pulse"),loop:true}},view=render(<Host policy={policy} motion={motion}/>);
 view.rerender(<Host policy={policy} motion={motion} state={{...initial,auto:true}}/>);expect(rows).toHaveLength(1);view.rerender(<Host policy={policy} motion={motion}/>);expect(rows[0]!.cancel).not.toHaveBeenCalled();
 view.rerender(<Host policy={policy} motion={motion} state={{...initial,auto:true}}/>);expect(rows).toHaveLength(2);expect(rows[0]!.cancel).toHaveBeenCalled();
 view.rerender(<Host policy={policy} motion={motion} state={{...initial,lineKey:"two",auto:true}}/>);expect(rows).toHaveLength(2);
 view.rerender(<Host policy={policy} motion={motion} state={{...initial,auto:true}} enabled={false}/>);expect(rows[1]!.cancel).toHaveBeenCalled();
});
function projectFixture(){const base=createProjectTemplate("阅读触发","018f08d8-71a1-7bc2-a627-2f4a843ee584"),id=base.manifest.entrySceneId;return applyWebPlayerAppearance({...base,scripts:{...base.scripts,[id]:{...base.scripts[id]!,statements:[{id:"line1",kind:"narration",textId:"words1",text:"第一封信。"},{id:"line2",kind:"narration",textId:"words2",text:"第二封信。"},{id:"end",kind:"end",endingName:"回信"}]}}},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),readingObjects:{dialogue:{motion:{emphasis:cue("emphasis","glow")},motionTiming:timing()},text:{reveal:{effect:"typewriter",interval:40,duration:100}}}}});}
it("waits for the next real paragraph's reveal instead of inheriting the previous ready state",()=>{
 vi.useFakeTimers();const rows=animationHost(),view=render(<PlayerShell project={projectFixture()} editorPreview={{autoStart:true,readingObject:{target:"text",state:"normal"}}}/>),reader=screen.getByRole("button",{name:"继续下一句"});
 expect(rows).toHaveLength(0);act(()=>vi.advanceTimersByTime(2000));expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(1);fireEvent.click(reader);expect(reader).toHaveTextContent("第二封信。");expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(1);
 act(()=>vi.advanceTimersByTime(2000));expect(rows.filter(row=>row.options.id==="layout-emphasis")).toHaveLength(2);expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted","true");
});
it("accepts only opted-in ordered editor test messages and keeps the actual story inert and muted",()=>{
 const rows=animationHost(),project=projectFixture(),value={line:1,ready:false,unread:false,auto:false,serial:1},view=render(<PlayerShell project={project} editorPreview={{autoStart:true,layoutVariablePreviewToken:"reading_test",readingObject:{target:"dialogue",state:"normal",motionTest:value}}}/>),reader=screen.getByRole("button",{name:"继续下一句"});
 expect(view.container.querySelector('[data-reading-object="indicator"]')).toHaveTextContent("点击显示全文");
 const send=(revision:number,patch:Record<string,unknown>={},token="reading_test",source:Window|null=window)=>fireEvent(window,new MessageEvent("message",{source,data:{kind:"world-reading-motion-test-set",token,projectId:project.manifest.projectId,revision,value:{...value,ready:true,...patch}}}));
 send(1,{},"wrong");send(1,{},"reading_test",null);send(1,{ready:"yes"});expect(rows).toHaveLength(0);send(2);expect(rows).toHaveLength(1);send(1,{line:2});expect(rows).toHaveLength(1);
 expect(view.container.querySelector('[data-reading-object="indicator"]')).toHaveTextContent("点击继续");
 const hash=view.container.querySelector("main")!.getAttribute("data-runtime-state-hash");fireEvent.click(reader);expect(reader).toHaveTextContent("第一封信。");expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted","true");expect(view.container.querySelector("main")!.getAttribute("data-runtime-state-hash")).toBe(hash);
});
