import { fireEvent,render,screen,waitFor,within } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { DEFAULT_WEB_READING_NUMBER,loadProject,saveProject,applyWebPlayerAppearance,readWebPlayerAppearance,defaultWebLayoutMotionCue,offsetWebLayoutEntrance,webChoiceOptionEntranceOffset,webLayoutMotionSchedule,type CanonicalProject,type WebPlayerSkin } from "@world-studio/project-domain";
import { ChoiceOptionCustomizer } from "./ChoiceOptionCustomizer";
import { choiceOptionProject,optionScope } from "./choice-option-test-fixture";
import { exportPlayerSkinPreset, importPlayerSkinPreset } from "./player-skin-preset";
import { exportChoiceCombination } from "./choice-combination-file";
import { choiceButtonStateStart } from "./choice-button-states";
import type { ChoiceCombinationTakeMemory } from "./choice-option-combinations";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project,readingObject}:{project:CanonicalProject;readingObject:unknown})=><output data-testid="motion-preview">{JSON.stringify({skin:readWebPlayerAppearance(project)?.skin,readingObject})}</output>}));
const dialog=()=>within(screen.getByRole("dialog")),press=(name:string)=>fireEvent.click(dialog().getByRole("button",{name})),change=(name:string,value:string)=>fireEvent.change(dialog().getByLabelText(name),{target:{value}}),demo=()=>JSON.parse(screen.getByTestId("motion-preview").textContent!);
function setup(){const project=choiceOptionProject(),applied=vi.fn(),closed=vi.fn();render(<ChoiceOptionCustomizer project={project} skin={readWebPlayerAppearance(project)!.skin!} reader={null} selection={{target:"choice",scope:optionScope}} onApply={applied} onClose={closed}/>);return {applied,closed,project};}
it("keeps look, button stages, numbered exit and state drafts until one adoption, with save/reopen",()=>{
  const {applied,project}=setup();change("本项字体","serif");press("进入、确认与退出");expect(dialog().getByLabelText("本项阶段来源")).toHaveValue("inherit");change("组件动效时长","1250");press("动效预设 · 保存与复用");fireEvent.click(screen.getByRole("button",{name:"保存当前阶段"}));fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"回信轻入"}});fireEvent.click(screen.getByRole("button",{name:"保存为工程动效预设"}));fireEvent.click(screen.getByRole("button",{name:"关闭动效预设库"}));press("编辑本项退出阶段");change("本项阶段来源","off");press("01 编号");press("编辑本项退出阶段");change("本项阶段来源","local");change("组件动效时长","850");press("外观与编号");press("☷ 按钮与文字");expect(dialog().getByLabelText("本项字体")).toHaveValue("serif");press("编号状态动效");change("组件动效时长","1350");press("继承与复用");fireEvent.click(dialog().getByText("把本项效果存为对象样式"));change("本项效果样式名称","回信编号全阶段");press("保存本项效果为对象样式");press("采用本轮自定义");expect(applied).toHaveBeenCalledOnce();
  const skin=applied.mock.lastCall![0] as WebPlayerSkin;expect(skin.readingObjectPresets![0]!.object.motion!.exit!.duration).toBe(850);expect(skin.readingObjectPresets![0]!.object.choiceOptionMotions).toBeUndefined();expect(skin.motionPresets![0]!.cue).toMatchObject({duration:1250});expect(JSON.stringify(skin.motionPresets)).not.toContain("garden");const reopened=loadProject(saveProject(applyWebPlayerAppearance(project,{...readWebPlayerAppearance(project)!,skin})));
  const objects=readWebPlayerAppearance(reopened)!.skin!.readingObjects!;expect(objects.choice!.choiceOptionMotions![0]).toMatchObject({...optionScope,phases:{entrance:{duration:1250},exit:null}});expect(objects.choiceNumber!.choiceOptionMotions![0]!.phases.exit!.duration).toBe(850);expect(objects.choiceNumber!.choiceOptionStates![0]!.states.hover!.cue!.duration).toBe(1350);expect(objects.choiceNumber!.choiceStateMotion!.states.hover!.cue!.duration).toBe(500);
});
it("copies only selected effective stages across branches, leaves other content alone, and undoes the batch atomically",()=>{
  const {applied}=setup();press("进入、确认与退出");change("组件动效时长","1440");press("局部复用");change("演出复制目标分支",JSON.stringify(["station","station_choice"]));const targets=dialog().getByRole("group",{name:"演出复制目标选项"});fireEvent.click(within(targets).getByLabelText("1. 留在庭院读完来信"));fireEvent.click(within(targets).getByLabelText("2. 去车站迎接来信的人"));press("复制所选阶段到勾选项");expect(demo().skin.readingObjects.choice.choiceOptionMotions).toHaveLength(3);expect(demo().skin.readingObjects.choice.choiceOptionMotions[1]).toMatchObject({sceneId:"station",optionId:"station_left",phases:{entrance:{duration:1440},exit:null}});press("撤销本项演出");expect(demo().skin.readingObjects.choice.choiceOptionMotions).toHaveLength(1);press("重做本项演出");expect(demo().skin.readingObjects.choice.choiceOptionMotions).toHaveLength(3);press("采用本轮自定义");expect(applied).toHaveBeenCalledOnce();
});
it("takes stages directly from the selected option, previews without adoption and reuses a saved combination across branches",()=>{
  const {applied}=setup();
  press("取用本项演出预设");
  change("本项进入预设","preset:motion_builtin_entry");
  change("本项确认预设","preset:motion_builtin_click");
  change("本项退出预设","off");
  press("静音试看本项演出预设");
  expect(demo().skin.readingObjects.choice.choiceOptionMotions[0]).toMatchObject({...optionScope,phases:{entrance:{mode:"parallel"},click:{mode:"sequence"},exit:null}});
  expect(dialog().getByRole("button",{name:"采用本轮自定义"})).toBeDisabled();
  press("返回本项当前演出");
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  press("取用到本项演出草稿");
  press("撤销本项演出");
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  press("重做本项演出");
  fireEvent.click(dialog().getByText("将本项阶段存为演出组合"));
  change("本项演出组合名称","轻入与确认");
  press("保存本项为工程演出组合");
  const saved=demo().skin.motionBundles[0];
  expect(Object.keys(saved.motion)).toEqual(["entrance","click"]);
  change("演出编辑选项",JSON.stringify(["station","station_choice","station_right"]));
  change("本项演出组合来源",saved.id);
  expect(dialog().getByLabelText("本项退出预设")).toHaveValue("");
  press("取用到本项演出草稿");
  press("采用本轮自定义");
  const skin=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(skin.readingObjects!.choice!.choiceOptionMotions).toEqual([
    expect.objectContaining({...optionScope,phases:{...saved.motion,exit:null}}),
    {sceneId:"station",choiceId:"station_choice",optionId:"station_right",phases:saved.motion},
  ]);
});
it("stores appearance, closed stages and button states in one portable combination and selectively applies it across branches",()=>{
  const {applied,project}=setup();
  change("本项字体","serif");
  press("进入、确认与退出");press("编辑本项退出阶段");change("本项阶段来源","off");
  press("按钮状态动作");press("编辑按钮焦点动作");change("组件动效预设","glow");
  press("外观与编号");press("本项外观与演出组合");
  change("本项组合名称","来信演出");press("保存为工程选项组合");
  const combo=demo().skin.readingObjectPresets[0];
  expect(combo).toMatchObject({object:{appearance:{normal:{font:"serif"}},choiceButtonStateMotion:{states:{focus:{cue:{preset:"glow"}}}}},choiceStages:{exit:null}});
  expect(JSON.stringify(combo)).not.toContain(optionScope.optionId);
  change("外观预览分支",JSON.stringify(["station","station_choice"]));change("外观编辑选项","station_right");
  const take=within(dialog().getByRole("group",{name:"取用范围"}));
  fireEvent.click(take.getByLabelText("外观与文字装饰"));
  fireEvent.click(take.getByLabelText("按钮状态与响应规则"));
  change("本项组合试看内容","entrance");press("静音试看本项组合");
  expect(demo().readingObject.motionPreview.phase).toBe("entrance");
  expect(demo().skin.readingObjects.choice.choiceOptionMotions).toHaveLength(2);
  press("返回本项当前设置");
  expect(demo().skin.readingObjects.choice.choiceOptionMotions).toHaveLength(1);
  press("取用组合到本项草稿");press("采用本轮自定义");
  const skin=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(skin.readingObjects!.choice!.choiceOptionLooks).toHaveLength(1);
  expect(skin.readingObjects!.choice!.choiceOptionButtonStates).toHaveLength(1);
  expect(skin.readingObjects!.choice!.choiceOptionMotions![1]).toMatchObject({sceneId:"station",optionId:"station_right",phases:{exit:null}});
  const updated=applyWebPlayerAppearance(project,{...readWebPlayerAppearance(project)!,skin});
  const reopened=loadProject(saveProject(updated)),appearance=readWebPlayerAppearance(reopened)!;
  const portable=exportPlayerSkinPreset(reopened,appearance,"来信演出");
  expect(importPlayerSkinPreset(portable,project,readWebPlayerAppearance(project)!).appearance.skin?.readingObjectPresets?.[0]).toEqual(combo);
  expect(reopened.scripts).toEqual(project.scripts);
});
it("imports one combination as a selected source before applying it to the current option",async()=>{
  const {applied,project}=setup();
  const source=exportChoiceCombination(project,{id:"reading_portable",name:"隔海来信",target:"choice",object:{appearance:{normal:{background:"#fff3df"}}},choiceStages:{exit:null}});
  press("本项外观与演出组合");
  fireEvent.click(dialog().getByText("跨作品交换组合"));
  fireEvent.change(dialog().getByLabelText("导入选项组合"),{target:{files:[new File([source],"letter.worldchoice.json",{type:"application/json"})]}});
  await dialog().findByRole("region",{name:"选项组合导入检查"});
  expect(demo().skin.readingObjectPresets).toBeUndefined();
  press("加入样式库草稿");
  const selected=await dialog().findByRole("option",{name:"隔海来信"});
  const select=dialog().getByLabelText("本项组合来源");
  expect(select).toHaveValue((selected as HTMLOptionElement).value);
  await waitFor(()=>expect(select).toHaveFocus());
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  press("取用组合到本项草稿");
  press("采用本轮自定义");
  const skin=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(skin.readingObjects!.choice!.choiceOptionLooks![0]).toMatchObject({...optionScope,appearance:{normal:{background:"#fff3df"}}});
  expect(skin.readingObjects!.choice!.choiceOptionMotions![0]).toMatchObject({...optionScope,phases:{exit:null}});
  expect(skin.readingObjectPresets).toHaveLength(1);
});
it("imports a pair directly from the preset task and applies button and number separately",async()=>{
  const project=choiceOptionProject(),skin=readWebPlayerAppearance(project)!.skin!,applied=vi.fn();
  const pair=exportChoiceCombination(project,
    {id:"reading_button",name:"纸笺按钮",target:"choice",object:{appearance:{normal:{background:"#fff3df"}}},choiceStages:{exit:null}},
    {id:"reading_number",name:"纸笺编号",target:"choiceNumber",object:{number:{...DEFAULT_WEB_READING_NUMBER,format:"letters",display:"show"}},choiceStages:{exit:null}});
  render(<ChoiceOptionCustomizer project={project} skin={skin} reader={null} selection={{target:"choice",scope:optionScope}} startAtPresets onApply={applied} onClose={()=>{}}/>);
  press("导入跨作品组合");
  const file=dialog().getByLabelText("导入选项组合");
  expect(file).toHaveFocus();
  fireEvent.change(file,{target:{files:[new File([pair],"letter.worldchoice.json",{type:"application/json"})]}});
  const review=await dialog().findByRole("region",{name:"选项组合导入检查"});
  expect(within(review).getByText("导入前检查")).toHaveFocus();
  expect(within(review).getByText("按钮 · 纸笺按钮")).toBeVisible();
  expect(within(review).getByText("编号 · 纸笺编号")).toBeVisible();
  press("取消本次导入");
  expect(file).toHaveFocus();
  expect(demo().skin.readingObjectPresets).toBeUndefined();
  fireEvent.change(file,{target:{files:[new File([pair],"letter.worldchoice.json",{type:"application/json"})]}});
  await dialog().findByRole("region",{name:"选项组合导入检查"});
  press("加入样式库草稿");
  const button=await dialog().findByRole<HTMLOptionElement>("option",{name:"纸笺按钮"});
  expect(dialog().getByLabelText("本项组合来源")).toHaveValue(button.value);
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  press("01 编号与排版");
  expect(dialog().getByLabelText("本项组合来源")).toHaveValue(dialog().getByRole<HTMLOptionElement>("option",{name:"纸笺编号"}).value);
  fireEvent.click(dialog().getByLabelText("退出动效（关闭）"));
  press("取用组合到本项草稿");
  expect(demo().skin.readingObjects.choiceNumber.choiceOptionMotions).toBeUndefined();
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  press("☷ 按钮与文字");
  expect(dialog().getByLabelText("本项组合来源")).toHaveValue(button.value);
  press("取用组合到本项草稿");press("采用本轮自定义");
  const adopted=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(adopted.readingObjects!.choice!.choiceOptionLooks![0]).toMatchObject({...optionScope,appearance:{normal:{background:"#fff3df"}}});
  expect(adopted.readingObjects!.choiceNumber!.choiceOptionLooks![0]).toMatchObject({...optionScope,number:{format:"letters"}});
  expect(adopted.readingObjectPresets).toHaveLength(2);
});
it("reuses either the source timing or target stagger while preserving the other phases",()=>{
  const project=choiceOptionProject(),appearance=readWebPlayerAppearance(project)!,applied=vi.fn();
  const destination={sceneId:"station",choiceId:"station_choice",optionId:"station_left"};
  const entrance={...defaultWebLayoutMotionCue("entrance","fade"),delay:30,mode:"parallel" as const,effectId:"effect_1",effectName:"淡入",effectEnabled:true,effects:[{...defaultWebLayoutMotionCue("entrance","rise"),id:"effect_2",name:"升起",enabled:true,delay:80}]};
  const skin:WebPlayerSkin={...appearance.skin!,readingObjects:{...appearance.skin!.readingObjects,choice:{
    stagger:{enabled:true,order:"forward",delay:240},choiceOptionMotions:[{...optionScope,phases:{entrance}},{...destination,phases:{entrance,exit:null}}],
  }}};
  render(<ChoiceOptionCustomizer project={applyWebPlayerAppearance(project,{...appearance,skin})} skin={skin} reader={null} selection={{target:"choice",scope:optionScope}} onApply={applied} onClose={()=>{}}/>);
  press("本项外观与演出组合");change("本项组合名称","来信错峰");
  fireEvent.click(dialog().getByLabelText("确认动效"));fireEvent.click(dialog().getByLabelText("退出动效"));
  press("保存为工程选项组合");
  const preset=demo().skin.readingObjectPresets[0];
  expect(preset.choiceEntranceOffset).toBe(240);
  change("外观预览分支",JSON.stringify([destination.sceneId,destination.choiceId]));change("外观编辑选项",destination.optionId);
  change("本项组合试看内容","entrance");change("组合入场时序","source");press("静音试看本项组合");
  const local=()=>demo().skin.readingObjects.choice.choiceOptionMotions.find((row:{optionId:string})=>row.optionId===destination.optionId);
  expect(local()).toMatchObject({absoluteEntrance:true,entranceOffset:240,phases:{exit:null}});
  expect(demo().readingObject.motionPreview).toMatchObject({phase:"entrance",includeEntranceOffset:true});
  expect(applied).not.toHaveBeenCalled();
  const effective=(row:ReturnType<typeof local>)=>webLayoutMotionSchedule(offsetWebLayoutEntrance(row.phases.entrance,webChoiceOptionEntranceOffset(skin.readingObjects!.choice,row,0,2)),"entrance").map(effect=>effect.start);
  expect(effective(local())).toEqual([270,320]);
  press("取用组合到本项草稿");change("组合入场时序","target");press("静音试看本项组合");
  expect(local()).not.toHaveProperty("absoluteEntrance");expect(effective(local())).toEqual([30,80]);
  press("取用组合到本项草稿");press("采用本轮自定义");
  expect(applied.mock.lastCall![0].readingObjects.choice.choiceOptionMotions.find((row:{optionId:string})=>row.optionId===destination.optionId)).toMatchObject({...destination,phases:{exit:null}});
});
it("applies only the checked state while treating the source enable mode and priority as independent choices",()=>{
  const project=choiceOptionProject(),appearance=readWebPlayerAppearance(project)!,applied=vi.fn();
  const prior=choiceButtonStateStart("soft"),source=choiceButtonStateStart("lively");
  const skin:WebPlayerSkin={...appearance.skin!,readingObjects:{...appearance.skin!.readingObjects,choice:{choiceOptionButtonStates:[{...optionScope,enabled:false,priority:prior.priority,states:{hover:prior.states.hover!}}]}},readingObjectPresets:[{id:"reading_states",name:"按钮动作组合",target:"choice",object:{choiceButtonStateMotion:{...source,priority:["focus","pressed","hover","current","disabled"],states:{hover:source.states.hover!,pressed:source.states.pressed!}}},choiceStages:{}}]};
  render(<ChoiceOptionCustomizer project={applyWebPlayerAppearance(project,{...appearance,skin})} skin={skin} reader={null} selection={{target:"choice",scope:optionScope}} onApply={applied} onClose={()=>{}}/>);
  press("本项外观与演出组合");
  const group=within(dialog().getByRole("group",{name:"本项组合按钮状态"}));
  fireEvent.click(group.getByLabelText("悬停"));
  change("本项组合试看内容","pressed");press("静音试看本项组合");
  const candidate=()=>demo().skin.readingObjects.choice.choiceOptionButtonStates[0];
  expect(demo().readingObject.choiceMotionTest.pressed).toBe(1);
  expect(candidate()).toMatchObject({enabled:false,priority:prior.priority,states:{hover:prior.states.hover,pressed:source.states.pressed}});
  fireEvent.click(group.getByLabelText("同时取用启用方式"));
  press("静音试看本项组合");
  expect(candidate().enabled).toBe(true);
  expect(candidate().priority).toEqual(prior.priority);
  press("取用组合到本项草稿");press("采用本轮自定义");
  expect(applied.mock.lastCall![0].readingObjects.choice.choiceOptionButtonStates[0]).toMatchObject({enabled:true,priority:prior.priority,states:{hover:prior.states.hover,pressed:source.states.pressed}});
});
it("keeps the take range across adjacent targets and a reopened session while clearing the old preview",async()=>{
  const project=choiceOptionProject(),appearance=readWebPlayerAppearance(project)!,applied=vi.fn();
  const first={...optionScope,optionId:"take_left"};
  const entrance=defaultWebLayoutMotionCue("entrance","fade");
  const skin:WebPlayerSkin={...appearance.skin!,readingObjectPresets:[
    {id:"reading_other",name:"其他组合",target:"choice",object:{},choiceStages:{exit:null}},
    {id:"reading_recent",name:"来信组合",target:"choice",object:{appearance:{normal:{background:"#fff3df"}}},choiceStages:{entrance,exit:null},choiceEntranceOffset:180},
  ]};
  const takeMemory:ChoiceCombinationTakeMemory={};
  const open=(scope:typeof optionScope)=>render(<ChoiceOptionCustomizer project={applyWebPlayerAppearance(project,{...appearance,skin})} skin={skin} reader={null} selection={{target:"choice",scope}} startAtPresets takeMemory={takeMemory} onApply={applied} onClose={()=>{}}/>);
  const view=open(first);
  change("本项组合来源","reading_recent");
  fireEvent.click(dialog().getByLabelText("外观与文字装饰"));fireEvent.click(dialog().getByLabelText("退出动效（关闭）"));
  change("组合入场时序","source");
  press("保存本项为组合");expect(dialog().getByLabelText("外观与文字装饰")).toBeChecked();
  press("取用已有组合");expect(dialog().getByLabelText("外观与文字装饰")).not.toBeChecked();
  press("静音试看本项组合");
  expect(demo().skin.readingObjects.choice.choiceOptionMotions[0]).toMatchObject(first);
  press("下一个选项 →");
  await waitFor(()=>expect(dialog().getByRole("button",{name:"下一分支 →"})).toHaveFocus());
  expect(dialog().getByRole("button",{name:"下一分支 →"})).toHaveAttribute("aria-disabled","false");
  expect(dialog().getByLabelText("本项组合来源")).toHaveValue("reading_recent");
  expect(dialog().getByLabelText("退出动效（关闭）")).not.toBeChecked();
  expect(dialog().getByLabelText("组合入场时序")).toHaveValue("source");
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  press("取用组合到本项草稿");press("采用本轮自定义");
  expect(applied.mock.lastCall![0].readingObjects.choice.choiceOptionMotions).toEqual([{...optionScope,phases:{entrance},absoluteEntrance:true,entranceOffset:180}]);
  view.unmount();
  open(first);
  expect(dialog().getByLabelText("本项组合来源")).toHaveValue("reading_recent");
  expect(dialog().getByLabelText("外观与文字装饰")).not.toBeChecked();
  expect(demo().skin.readingObjects.choice).toBeUndefined();
});
it("takes only the selected categories before continuing across a branch, with independent preview and undo",async()=>{
  const project=choiceOptionProject(),appearance=readWebPlayerAppearance(project)!,applied=vi.fn();
  const skin:WebPlayerSkin={...appearance.skin!,readingObjectPresets:[
    {id:"reading_cross",name:"跨分支纸笺",target:"choice",object:{appearance:{normal:{background:"#fff3df"}}},choiceStages:{exit:null}},
  ]};
  render(<ChoiceOptionCustomizer project={applyWebPlayerAppearance(project,{...appearance,skin})} skin={skin} reader={null} selection={{target:"choice",scope:optionScope}} startAtPresets onApply={applied} onClose={()=>{}}/>);
  fireEvent.click(dialog().getByLabelText("退出动效（关闭）"));
  press("下一分支 →");
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  press("← 上一分支");
  press("取用并继续下一项");
  await waitFor(()=>expect(dialog().getByRole("button",{name:"静音试看本项组合"})).toHaveFocus());
  expect(dialog().getByLabelText("外观预览分支")).toHaveValue(JSON.stringify(["station","station_choice"]));
  expect(dialog().getByLabelText("退出动效（关闭）")).not.toBeChecked();
  expect(demo().skin.readingObjects.choice.choiceOptionLooks).toEqual([expect.objectContaining(optionScope)]);
  expect(demo().skin.readingObjects.choice.choiceOptionMotions).toBeUndefined();
  press("静音试看本项组合");
  expect(demo().skin.readingObjects.choice.choiceOptionLooks).toHaveLength(2);
  press("撤销上一步");
  expect(demo().skin.readingObjects.choice).toBeUndefined();
  expect(dialog().getByLabelText("外观编辑选项")).toHaveValue("station_left");
  press("重做上一步");
  expect(demo().skin.readingObjects.choice.choiceOptionLooks).toHaveLength(1);
  press("取用组合到本项草稿");
  press("采用本轮自定义");
  const accepted=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(accepted.readingObjects!.choice!.choiceOptionLooks).toEqual([
    expect.objectContaining(optionScope),
    expect.objectContaining({sceneId:"station",choiceId:"station_choice",optionId:"station_left"}),
  ]);
  expect(accepted.readingObjects!.choice!.choiceOptionMotions).toBeUndefined();
  expect(applyWebPlayerAppearance(project,{...appearance,skin:accepted}).scripts).toEqual(project.scripts);
});
it("does not dirty a no-op visit and keeps invalid parameters editable without adopting, then cancels the entire round",()=>{
  const {applied,closed}=setup();press("进入、确认与退出");press("外观与编号");expect(dialog().getByRole("button",{name:"采用本轮自定义"})).toBeDisabled();change("本项字体","serif");press("进入、确认与退出");change("组件动效时长","4000");change("组件动效延迟","2000");expect(dialog().getByRole("button",{name:"采用本轮自定义"})).toBeDisabled();expect(dialog().getByRole("button",{name:"外观与编号"})).toBeDisabled();expect(dialog().getByRole("alert")).toHaveTextContent("5000ms");change("组件动效延迟","0");press("取消本轮自定义");expect(applied).not.toHaveBeenCalled();expect(closed).toHaveBeenCalledOnce();
});
