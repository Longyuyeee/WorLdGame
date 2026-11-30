import { act,fireEvent,render,screen } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { applyWebPlayerAppearance,readWebPlayerAppearance,defaultWebLayoutMotionCue as cue } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { choiceOptionProject,optionScope } from "./choice-option-test-fixture";
const original=Object.getOwnPropertyDescriptor(HTMLElement.prototype,"animate");
afterEach(()=>{vi.restoreAllMocks();localStorage.clear();if(original)Object.defineProperty(HTMLElement.prototype,"animate",original);else Reflect.deleteProperty(HTMLElement.prototype,"animate");});
function host(){vi.spyOn(document,"hidden","get").mockReturnValue(false);vi.spyOn(document,"hasFocus").mockReturnValue(false);const rows:{target:HTMLElement;options:KeyframeAnimationOptions;finish:()=>void;cancel:ReturnType<typeof vi.fn>}[]=[];Object.defineProperty(HTMLElement.prototype,"animate",{configurable:true,value:vi.fn(function(this:HTMLElement,_frames:unknown,options:KeyframeAnimationOptions){let finish!:()=>void,reject!:(error:Error)=>void;const finished=new Promise<void>((yes,no)=>{finish=yes;reject=no;}),cancel=vi.fn(()=>reject(Error("cancelled")));rows.push({target:this,options,finish,cancel});return {finished,cancel};})});return rows;}
function project(){
  const base=choiceOptionProject(),appearance=readWebPlayerAppearance(base)!;
  const choice={entrance:"none" as const,feedback:{exit:{...cue("exit","fade-out"),duration:400}},choiceOptionMotions:[{...optionScope,phases:{entrance:{...cue("entrance","rise"),duration:1250},click:{...cue("click","press"),duration:250},exit:{...cue("exit","sink"),duration:1050}}}]};
  const choiceNumber={...appearance.skin!.readingObjects!.choiceNumber!,motion:{},choiceOptionMotions:[{...optionScope,phases:{entrance:null,exit:{...cue("exit","shrink"),duration:850}}}]};
  return applyWebPlayerAppearance(base,{...appearance,skin:{...appearance.skin!,readingObjects:{choice,choiceNumber}}});
}
const normal={autoStart:true};
it("does not activate dormant numbered state effects when only a local lifecycle stage is added",()=>{
  const rows=host(),base=choiceOptionProject(),appearance=readWebPlayerAppearance(base)!,{motion:_motion,...number}=appearance.skin!.readingObjects!.choiceNumber!;
  const local=applyWebPlayerAppearance(base,{...appearance,skin:{...appearance.skin!,readingObjects:{choiceNumber:{...number,choiceOptionMotions:[{...optionScope,phases:{exit:cue("exit","fade-out")}}]}}}}),view=render(<PlayerShell project={local} editorPreview={normal}/>),event=new Event("pointerover",{bubbles:true});Object.defineProperty(event,"pointerType",{value:"mouse"});fireEvent(screen.getByRole("button",{name:"去车站迎接来信的人"}),event);expect(rows.some(row=>row.options.duration===500)).toBe(false);expect(view.container.querySelector('[data-choice-effect-state]')).toBeNull();
});
it.each(["pointer","keyboard"])("commits %s immediately, then runs distinct selected button, sibling and numbered exits on inert copies",async source=>{
  const rows=host(),view=render(<PlayerShell project={project()} editorPreview={normal}/>),button=screen.getByRole("button",{name:"去车站迎接来信的人"});expect(rows.find(row=>row.target===button)!.options.duration).toBe(1250);expect(button).toHaveAttribute("data-reading-entrance","none");expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
  if(source === "pointer")fireEvent.click(button);else fireEvent.keyDown(window,{key:"2"});expect(screen.getByText("一封回信")).toBeVisible();const layer=view.container.querySelector<HTMLElement>('.player-choice-exit-layer')!;expect(layer).toHaveAttribute('aria-hidden','true');expect(layer.inert).toBe(true);const click=rows.find(row=>row.target.closest('.player-choice-exit-layer') && row.options.duration===250)!;expect(click).toBeDefined();await act(async()=>click.finish());
  const exits=rows.filter(row=>row.target.closest('.player-choice-exit-layer') && row.options.duration!==250);expect(exits.map(row=>row.options.duration).sort((a,b)=>Number(a)-Number(b))).toEqual([400,400,850,1050]);expect(exits.find(row=>row.options.duration===850)!.target).toHaveAttribute('data-reading-object','choiceNumber');await act(async()=>exits.forEach(row=>row.finish()));expect(view.container.querySelector('.player-choice-exit-layer')).toBeNull();
});
it("previews only the exact button instance, blocks input, and respects reduced motion",()=>{
  const rows=host(),base=project(),view=render(<PlayerShell project={base} editorPreview={{...normal,readingObject:{target:"choice",state:"normal",motionInstance:1,motionPreview:{phase:"exit",serial:1}}}}/>);const buttons=screen.getAllByRole('button',{name:/留在庭院|去车站/u});expect(rows.filter(row=>row.options.duration===1050)).toHaveLength(1);expect(rows.find(row=>row.options.duration===1050)!.target).toBe(buttons[1]);fireEvent.keyDown(window,{key:"2"});expect(screen.queryByText("一封回信")).toBeNull();view.unmount();rows.length=0;render(<PlayerShell project={{...base,settings:withProjectSettings(base.settings,{accessibility:{reduceMotion:true}})}} editorPreview={normal}/>);expect(rows).toHaveLength(0);fireEvent.click(screen.getByRole('button',{name:'去车站迎接来信的人'}));expect(screen.getByText('一封回信')).toBeVisible();expect(document.querySelector('.player-choice-exit-layer')).toBeNull();
});
