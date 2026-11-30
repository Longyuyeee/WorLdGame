import {fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {applyWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,loadProject,readWebPlayerAppearance,saveProject,webReadingLinePerformance,type CanonicalProject,type WebPlayerSkin} from "@world-studio/project-domain";
import {ReadingLineCustomizer} from "./ReadingLineCustomizer";
import {readingLineFixture,readingLineScope} from "./reading-line-fixture";
import {setReadingLineValue} from "./reading-line-performance";
import {App} from "./App";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project,readingObject,readingSample,readingScope,readingLineBase}:{project:CanonicalProject;readingObject:unknown;readingSample?:string;readingScope?:unknown;readingLineBase?:string})=><output data-testid="line-preview">{JSON.stringify({skin:readWebPlayerAppearance(project)!.skin,readingObject,readingSample,readingScope,readingLineBase})}</output>}));
const ui=()=>within(screen.getByRole("dialog",{name:"阅读多对象共同演出"})),press=(name:string)=>fireEvent.click(ui().getByRole("button",{name})),change=(name:string,value:string)=>fireEvent.change(ui().getByLabelText(name),{target:{value}}),preview=()=>JSON.parse(ui().getByTestId("line-preview").textContent!);
function setup(existing=false){const project=readingLineFixture(),scope=readingLineScope(project),original=readWebPlayerAppearance(project)!.skin!,skin=existing?setReadingLineValue(original,scope,{text:{reveal:{effect:"fade",interval:70,duration:420}}}):original,applied=vi.fn(),close=vi.fn(),props={project,skin,scope,text:"我想把这段故事，慢慢讲给你听。",reader:null,onApply:applied,onClose:close},view=render(<ReadingLineCustomizer {...props}/>);return {project,scope,skin,applied,close,view,props};}
it("previews an unadopted draft on another line, keeps it after cancelling and adopts both lines in one batch", () => {
 const {scope,skin,applied,close}=setup();
 const batch=()=>within(screen.getByRole("dialog",{name:"多句正文与反馈套用"}));
 const batchClick=(name:string)=>fireEvent.click(batch().getByRole("button",{name}));
 change("逐字间隔 ms","95");
 press("套用本句草稿到多句");
 fireEvent.click(batch().getByRole("checkbox",{name:/套用第3段/}));
 batchClick("2 设置套用类别");
 expect(batch().getByLabelText("套用类别：逐字出现与节奏")).toHaveValue("replace");
 expect(batch().queryByLabelText("套用类别：连续文字动效")).toBeNull();
 batchClick("返回本句草稿");
 expect(ui().getByLabelText("逐字间隔 ms")).toHaveValue(95);
 expect(applied).not.toHaveBeenCalled();
 press("套用本句草稿到多句");
 fireEvent.click(batch().getByRole("checkbox",{name:/套用第3段/}));
 batchClick("生成套用预览");
 expect(JSON.parse(batch().getByTestId("line-preview").textContent!).skin.readingObjects.text.reveal.interval).toBe(95);
 expect(applied).not.toHaveBeenCalled();
 batchClick("采用本句并套用到 1 句");
 expect(applied).toHaveBeenCalledOnce();
 const [next,kind]=applied.mock.lastCall!;
 expect(kind).toBe("batch");
 expect(webReadingLinePerformance(next,scope)?.value.text?.reveal?.interval).toBe(95);
 const target={...scope,textId:"letter_3"};
 expect(webReadingLinePerformance(next,target)?.value.text?.reveal?.interval).toBe(95);
 expect(webReadingLinePerformance(next,target)?.value.text?.textMotion).toEqual(webReadingLinePerformance(skin,target)?.value.text?.textMotion);
 expect(close).toHaveBeenCalledOnce();
},20000);
it("edits the exact line and saves only local categories plus portable reusable libraries in one adoption",()=>{
 const {skin,scope,applied}=setup();expect(preview().readingScope).toEqual(scope);expect(preview().readingSample).toContain("慢慢讲给你听");expect(ui().getByRole("button",{name:"共同入场"})).toBeEnabled();change("逐字间隔 ms","75");press("当前对象动作");change("阅读当前编排对象","name");change("组件动效时长","1100");change("反馈开始时机","page-read");press("保存与局部复用");fireEvent.click(ui().getByLabelText("共同搭配正文：逐字出现与节奏"));change("阅读共同演出搭配名称","本句慢读回应");press("保存所选阅读对象为搭配");press("采用本句演出");expect(applied).toHaveBeenCalledTimes(1);const after=applied.mock.lastCall![0] as WebPlayerSkin;expect(after.readingObjects).toEqual(skin.readingObjects);expect(after.readingLinePerformances![0]).toEqual(skin.readingLinePerformances![0]);expect(webReadingLinePerformance(after,scope)!.value).toMatchObject({text:{reveal:{interval:75}},tracks:[{target:"name",phases:{emphasis:{duration:1100}},timing:{when:"page-read"}}]});const preset=after.readingEnsemblePresets!.at(-1)!;expect(JSON.stringify(preset)).not.toMatch(/sceneId|textId|letter_2/);expect(preset.text!.reveal!.interval).toBe(75);
},15000);
it("tracks independent ownership, supports pinning and per-category inheritance, and keeps undo and cancel local",()=>{
 const {applied}=setup();fireEvent.click(ui().getByText(/本句继承与覆盖 ·/));press("本句独立：连续文字动效");expect(ui().getByRole("button",{name:"本句独立：连续文字动效"})).toBeDisabled();change("逐字间隔 ms","85");press("本句跟随统一：逐字出现与节奏");expect(ui().getByLabelText("逐字间隔 ms")).toHaveValue(40);expect(ui().getByRole("button",{name:"本句独立：连续文字动效"})).toBeDisabled();press("撤销阅读共同演出");expect(ui().getByLabelText("逐字间隔 ms")).toHaveValue(85);press("重做阅读共同演出");press("本句全部跟随统一");expect(ui().getByRole("button",{name:"采用本句演出"})).toBeDisabled();press("取消本句演出");expect(applied).not.toHaveBeenCalled();
},15000);
it("prevents adoption for missing or externally changed source text, and cancellation writes no metadata",()=>{
 const {view,props,applied,close}=setup(true);change("逐字间隔 ms","90");view.rerender(<ReadingLineCustomizer {...props} text="外部文字已改变"/>);expect(ui().getByRole("alert")).toHaveTextContent("正文正在同步");expect(ui().getByRole("button",{name:"采用本句演出"})).toBeDisabled();view.rerender(<ReadingLineCustomizer {...props} scope={{...props.scope,textId:"deleted_text"}}/>);expect(ui().getAllByRole("alert").some(row=>row.textContent?.includes("已不存在"))).toBe(true);expect(ui().getByRole("button",{name:"采用本句演出"})).toBeDisabled();press("取消本句演出");expect(close).toHaveBeenCalledTimes(1);expect(applied).not.toHaveBeenCalled();
});
it("reports the local binding limit inline for pinning and ordinary edits without replacing the draft",()=>{
 const project=readingLineFixture(),scope=readingLineScope(project),skin:WebPlayerSkin={...readWebPlayerAppearance(project)!.skin!,readingLinePerformances:Array.from({length:512},(_,index)=>({sceneId:`other_${index}`,textId:`text_${index}`,value:{text:{reveal:null}}}))},applied=vi.fn(),close=vi.fn();render(<ReadingLineCustomizer project={project} skin={skin} scope={scope} text="我想把这段故事，慢慢讲给你听。" reader={null} onApply={applied} onClose={close}/>);fireEvent.click(ui().getByText(/本句继承与覆盖 ·/));press("本句独立：连续文字动效");expect(ui().getByText("最多为512段文字保存本句演出。",{exact:true})).toHaveAttribute("role","status");expect(ui().getByRole("button",{name:"本句独立：连续文字动效"})).toBeEnabled();change("逐字间隔 ms","90");expect(ui().getByText("最多为512段文字保存本句演出。",{exact:true})).toHaveAttribute("role","status");expect(ui().getByLabelText("逐字间隔 ms")).toHaveValue(40);expect(ui().getByRole("button",{name:"采用本句演出"})).toBeDisabled();press("取消本句演出");expect(applied).not.toHaveBeenCalled();expect(close).toHaveBeenCalledTimes(1);
});
it("flushes a writing draft before opening its exact line, respects IME, and supports author-level undo without losing text",async()=>{
 const project=readingLineFixture(),scope=readingLineScope(project),changed=vi.fn(),view=render(<App initialProject={project} onCanonicalProjectChange={changed} autosaveDebounceMs={60000}/>);fireEvent.click(view.container.querySelector<HTMLButtonElement>('#statement-card-line_2')!);const field=screen.getByRole("textbox",{name:"对白内容"});fireEvent.compositionStart(field);fireEvent.change(field,{target:{value:"ping"}});fireEvent.click(screen.getByRole("button",{name:"应用文字并编辑本句演出"}));expect(screen.queryByRole("dialog",{name:"阅读多对象共同演出"})).toBeNull();fireEvent.compositionEnd(field);fireEvent.change(field,{target:{value:"把这一句，慢慢讲给你听。"}});fireEvent.click(screen.getByRole("button",{name:"应用文字并编辑本句演出"}));expect(preview().readingScope).toEqual(scope);expect(preview().readingSample).toBe("把这一句，慢慢讲给你听。");change("逐字间隔 ms","80");await waitFor(()=>expect(ui().getByRole("button",{name:"采用本句演出"})).toBeEnabled());press("采用本句演出");await waitFor(()=>expect(screen.getByRole("button",{name:"本句正文与反馈"})).toHaveFocus());expect(screen.getByTestId("workspace-shell")).toHaveAttribute("data-context-statement-id","line_2");const latest=()=>changed.mock.lastCall![0] as CanonicalProject;expect(webReadingLinePerformance(readWebPlayerAppearance(latest())!.skin,scope)).toBeDefined();fireEvent.click(screen.getByRole("button",{name:"撤销本句演出"}));expect(webReadingLinePerformance(readWebPlayerAppearance(latest())!.skin,scope)).toBeUndefined();fireEvent.click(screen.getByRole("button",{name:"重做本句演出"}));const saved=loadProject(saveProject(latest()));expect(webReadingLinePerformance(readWebPlayerAppearance(saved)!.skin,scope)!.value.text!.reveal!.interval).toBe(80);expect(saved.scripts[scope.sceneId]!.statements.find(row=>row.id==="line_2")!.text).toBe("把这一句，慢慢讲给你听。");
},30000);
it.each(["native","base"] as const)("preserves %s appearance when adopting a line in a project without an active skin",async mode=>{
 const original=readingLineFixture(),preserved={...original.ui.preservedFields};delete preserved.webPlayerAppearance;const native={...original,ui:{...original.ui,preservedFields:preserved}},project=mode==="native"?native:applyWebPlayerAppearance(native,{...DEFAULT_WEB_PLAYER_APPEARANCE,theme:"paper"}),scope=readingLineScope(project),changed=vi.fn(),view=render(<App initialProject={project} onCanonicalProjectChange={changed} autosaveDebounceMs={60000}/>);fireEvent.click(view.container.querySelector<HTMLButtonElement>('#statement-card-line_2')!);fireEvent.click(screen.getByRole("button",{name:"本句正文与反馈"}));expect(preview().readingLineBase).toBe(mode);change("正文出现方式","typewriter");change("逐字间隔 ms","65");press("采用本句演出");await waitFor(()=>expect(changed).toHaveBeenCalled());const appearance=readWebPlayerAppearance(changed.mock.lastCall![0] as CanonicalProject)!;expect(appearance.skin!.libraryOnly).toBe(mode);expect(appearance.skin!.readingObjects).toBeUndefined();expect(appearance.theme).toBe(mode==="native"?"midnight":"paper");expect(webReadingLinePerformance(appearance.skin,scope)!.value.text!.reveal!.interval).toBe(65);
},30000);
