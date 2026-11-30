import { fireEvent,render,screen,within } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { applyWebPlayerAppearance,defaultWebLayoutMotionCue as cue,loadProject,readWebPlayerAppearance,saveProject,type CanonicalProject,type WebPlayerSkin } from "@world-studio/project-domain";
import { borrowChoiceButtonStates,choiceButtonStateStart } from "./choice-button-states";
import { ChoiceOptionCustomizer } from "./ChoiceOptionCustomizer";
import { choiceOptionProject,optionScope } from "./choice-option-test-fixture";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project,readingObject}:{project:CanonicalProject;readingObject:unknown})=><output data-testid="button-preview">{JSON.stringify({skin:readWebPlayerAppearance(project)?.skin,readingObject})}</output>}));
const dialog=()=>within(screen.getByRole("dialog")),press=(name:string)=>fireEvent.click(dialog().getByRole("button",{name})),change=(name:string,value:string)=>fireEvent.change(dialog().getByLabelText(name),{target:{value}}),demo=()=>JSON.parse(screen.getByTestId("button-preview").textContent!);
function setup(scope=optionScope){const project=choiceOptionProject(),appearance=readWebPlayerAppearance(project)!,skin:WebPlayerSkin={...appearance.skin!,readingObjects:{...appearance.skin!.readingObjects,choice:{choiceOptionMotions:[{...optionScope,phases:{exit:{...cue("exit","sink"),duration:1050}}}]}}},applied=vi.fn(),closed=vi.fn();render(<ChoiceOptionCustomizer project={applyWebPlayerAppearance(project,{...appearance,skin})} skin={skin} reader={null} selection={{target:"choice",scope}} onApply={applied} onClose={closed}/>);return {project,applied,closed};}
it("keeps appearance, six-state actions, automatic audition, response and unbound style in one saved round",()=>{
  const {applied,project}=setup();change("本项字体","serif");press("按钮状态动作");expect(demo().readingObject.choiceMotionTest.hovered).toBe(1);expect(demo().readingObject.choiceMotionTest.current).toBeNull();change("组件动效预设","glow");change("组件动效时长","1200");press("编辑按钮按下动作");expect(demo().readingObject.choiceMotionTest.pressed).toBe(1);change("组件动效预设","custom");change("组件动效时长","180");press("响应规则");change("按钮状态重播范围","once");press("局部复用");change("按钮动作样式名称","回信六态");press("保存无绑定按钮动作样式");press("进入、确认与退出");press("按钮状态动作");press("外观与编号");expect(dialog().getByLabelText("本项字体")).toHaveValue("serif");press("采用本轮自定义");expect(applied).toHaveBeenCalledOnce();
  const skin=applied.mock.lastCall![0] as WebPlayerSkin,saved=loadProject(saveProject(applyWebPlayerAppearance(project,{...readWebPlayerAppearance(project)!,skin}))),object=readWebPlayerAppearance(saved)!.skin!.readingObjects!.choice!;expect(object.choiceOptionMotions![0]!.phases.exit!.duration).toBe(1050);expect(object.choiceOptionButtonStates![0]).toMatchObject({...optionScope,enabled:true,states:{hover:{cue:{duration:1200}},pressed:{replay:"once",cue:{duration:180}}}});expect(skin.readingObjectPresets![0]!.object).toEqual({choiceButtonStateMotion:expect.objectContaining({states:expect.objectContaining({hover:expect.anything(),pressed:expect.anything()})})});expect(JSON.stringify(skin.readingObjectPresets)).not.toContain("garden");
});
it("copies selected states across a branch atomically, preserves untouched states and saves an unbound style",()=>{
  const {applied}=setup();press("按钮状态动作");change("组件动效预设","glow");change("组件动效时长","1400");press("局部复用");change("按钮动作样式名称","专用焦点");press("保存无绑定按钮动作样式");change("按钮动作复制目标分支",JSON.stringify(["station","station_choice"]));const targets=within(dialog().getByRole("group",{name:"按钮动作复制目标选项"}));fireEvent.click(targets.getByLabelText("1. 留在庭院读完来信"));fireEvent.click(targets.getByLabelText("2. 去车站迎接来信的人"));press("复制勾选状态到目标项");expect(demo().skin.readingObjects.choice.choiceOptionButtonStates).toHaveLength(3);press("撤销按钮状态调整");expect(demo().skin.readingObjects.choice.choiceOptionButtonStates).toHaveLength(1);press("重做按钮状态调整");expect(demo().skin.readingObjects.choice.choiceOptionButtonStates).toHaveLength(3);press("采用本轮自定义");expect(applied).toHaveBeenCalledOnce();expect(applied.mock.lastCall![0].readingObjects.choice.choiceOptionButtonStates[1].states).toEqual({hover:expect.objectContaining({cue:expect.objectContaining({duration:1400})})});
});
it("edits uniform settings deliberately, inherits them locally, and never dirties a no-op visit",()=>{
  const {applied}=setup();press("按钮状态动作");press("外观与编号");expect(dialog().getByRole("button",{name:"采用本轮自定义"})).toBeDisabled();press("按钮状态动作");change("按钮状态编辑范围","uniform");change("组件动效预设","glow");change("组件动效时长","950");change("按钮状态编辑范围","option");expect(dialog().getByLabelText("本项按钮状态来源")).toHaveValue("inherit");expect(dialog().getByLabelText("组件动效时长")).toHaveValue(950);change("本项按钮状态来源","off");press("采用本轮自定义");expect(applied.mock.lastCall![0].readingObjects.choice.choiceButtonStateMotion.states.hover.cue.duration).toBe(950);expect(applied.mock.lastCall![0].readingObjects.choice.choiceOptionButtonStates[0]).toMatchObject({enabled:false,states:{}});
});
it("cancels all drafts, blocks invalid timings then discards the whole round",()=>{
  const {applied,closed}=setup();press("按钮状态动作");change("组件动效预设","glow");change("组件动效时长","4000");change("组件动效延迟","2000");expect(dialog().getByRole("button",{name:"采用本轮自定义"})).toBeDisabled();expect(dialog().getByRole("button",{name:"外观与编号"})).toBeDisabled();change("组件动效延迟","0");press("取消本轮自定义");expect(applied).not.toHaveBeenCalled();expect(closed).toHaveBeenCalledOnce();
});

it("takes selected built-in button states directly, compares without committing and preserves the exit cue",()=>{
  const {applied}=setup();
  press("取用本项按钮状态预设");
  const states=within(dialog().getByRole("group",{name:"取用按钮状态"}));
  fireEvent.click(states.getByLabelText("悬停"));
  fireEvent.click(states.getByLabelText("焦点"));
  fireEvent.click(states.getByLabelText("当前高亮"));
  change("按钮动作借用来源","builtin:lively");
  press("静音试看所选按钮状态");
  expect(demo().readingObject.choiceMotionTest.focused).toBe(1);
  expect(demo().skin.readingObjects.choice.choiceOptionButtonStates[0]).toMatchObject({
    ...optionScope,enabled:true,states:{focus:{cue:{preset:"glow"}},current:{cue:{preset:"sway"}}},
  });
  expect(dialog().getByRole("button",{name:"采用本轮自定义"})).toBeDisabled();
  press("返回当前按钮动作");
  expect(dialog().getByRole("button",{name:"静音试看所选按钮状态"})).toHaveFocus();
  expect(demo().skin.readingObjects.choice.choiceOptionButtonStates).toBeUndefined();
  press("借用所选按钮状态");
  press("撤销按钮状态调整");
  expect(demo().skin.readingObjects.choice.choiceOptionButtonStates).toBeUndefined();
  press("重做按钮状态调整");
  press("采用本轮自定义");
  const object=applied.mock.lastCall![0].readingObjects.choice;
  expect(Object.keys(object.choiceOptionButtonStates[0].states)).toEqual(["focus","current"]);
  expect(object.choiceOptionMotions[0].phases.exit.duration).toBe(1050);
});

it("provides immediate single-play held starts and borrows only selected states without changing target mode, priority or other states",()=>{
  const start=choiceButtonStateStart("soft"),prior={...optionScope,enabled:false,priority:["focus","current","hover","pressed","disabled"] as const,states:{focus:{enabled:true,replay:"once" as const,retrigger:"ignore" as const,cue:cue("emphasis","glow")}}},copy=borrowChoiceButtonStates(prior,start,["pressed","disabled"],false,false);
  expect(copy.enabled).toBe(false);expect(copy.priority).toEqual(prior.priority);expect(copy.states.focus).toEqual(prior.states.focus);expect(copy.states.pressed!.cue).toMatchObject({delay:0,repeats:1,finish:"hold"});expect(copy.states.disabled!.cue).toMatchObject({delay:0,repeats:1,finish:"hold"});expect(copy.states.hover).toBeUndefined();expect(copy.states.pressed).not.toBe(start.states.pressed);
});
