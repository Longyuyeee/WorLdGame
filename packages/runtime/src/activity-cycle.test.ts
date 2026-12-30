import {expect,it} from "vitest";
import {applyActivityBoard,createProjectTemplate,type ActivityBoard} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {createRuntimeState,runRuntime} from "./index";

function fixture(){
  const project=createProjectTemplate("排班","018f08d8-71a1-7bc2-9827-2f4a843ee583");
  const sceneId=project.manifest.entrySceneId;
  const document=project.scripts[sceneId]!;
  const variables=["cash","day"].map(id=>({id,name:id,type:"number",defaultValue:0}));
  const statements:typeof document.statements=[{kind:"choice",id:"tasks",prompt:"手记",options:[
    {id:"again",label:"重访",targetLabel:sceneId,targetSceneId:sceneId},
    {id:"leave",label:"结束",targetLabel:"exit",targetSceneId:"exit"}
  ]}];
  const source={...project,
    chapters:project.chapters.map((chapter,i)=>i===0?{...chapter,scenePaths:[...chapter.scenePaths,"scenes/exit.json"]}:chapter),
    scenes:[...project.scenes,{...project.scenes[0]!,id:"exit",title:"结束",scriptPath:"scripts/exit.json",layoutPath:"layouts/exit.json"}],
    layouts:{...project.layouts,exit:{...project.layouts[sceneId]!,sceneId:"exit"}},
    variables:{...project.variables,variables},scripts:{
    ...project.scripts,[sceneId]:{...document,statements},
    exit:{...document,sceneId:"exit",statements:[{kind:"end",id:"finish",endingName:"完成"}]}
  }};
  return {source,sceneId,statements};
}

it("advances at most one step per visit, respects the day gate and only pays once",()=>{
  const {source,sceneId,statements}=fixture();
  const board:ActivityBoard={layout:"journal",notes:{},day:"day",startDate:"2026-04-30",funds:"cash",currency:"元",back:"",
    storyChain:{title:"回访",progress:"story_step_1",reward:2,steps:[
      {title:"报到",sceneId,day:1,hint:""},{title:"交接",sceneId,day:2,hint:""}
    ]}};
  const story=applyActivityBoard(source,{sceneId,choiceId:"tasks"},board);
  const compiled=compileProject(story);
  if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics));
  const enter=(day:number,step:number,cash:number)=>{
    const program=compiled.artifacts.story;
    const started=createRuntimeState(program,{executionId:"visit",buildId:"cycle",initialVariables:{day,cash,story_step_1:step}});
    if(!started.ok)throw Error(JSON.stringify(started.diagnostics));
    return runRuntime(program,started.state).state.variables;
  };
  expect(enter(1,0,8)).toMatchObject({story_step_1:1,cash:8});
  expect(enter(0,1,8)).toMatchObject({story_step_1:1,cash:8});
  expect(enter(1,1,8)).toMatchObject({story_step_1:2,cash:10});
  expect(enter(2,2,10)).toMatchObject({story_step_1:2,cash:10});
  expect(story.scripts[sceneId]?.statements).toEqual(statements);
});

it.each([true,"unlock"] as const)("guards paid choices and only pays once with entry mode %s",(mode)=>{
  const {source,sceneId,statements}=fixture();
  const options=statements[0]!.options as Array<Record<string,unknown>>;
  options[1]!.activityCosts=[{variable:"cash",name:"车费",icon:"",amount:3}];
  const story=applyActivityBoard(source,{sceneId,choiceId:"tasks"},{
    layout:"journal",notes:{},day:"day",startDate:"2026-04-30",funds:"cash",currency:"元",back:"",
    storyChain:{title:"抵达",progress:"story_step_1",steps:[{title:"签到",sceneId,day:2,hint:""}]},
    sideStories:[{title:"乘车",progress:"story_step_2",requiresStep:1,allowDecline:true,endsOn:3,reward:7,
      steps:[{title:"车站",sceneId:"exit",restrictEntry:mode,day:3,hint:"",action:"leave"}]}]
  });
  const compiled=compileProject(story);
  if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics));
  const program=compiled.artifacts.story;
  function attempt(day:number,cash=4,declined=false,step=0){
    const started=createRuntimeState(program,{executionId:"fare",buildId:"cycle",
      initialVariables:{day,cash,story_step_2:step,story_step_2_declined:declined}});
    if(!started.ok)throw Error(JSON.stringify(started.diagnostics));
    const {state}=runRuntime(program,started.state);
    const {requestId,instructionId,logicalSequence,expectedStateRevision,options}=state.pendingChoice!;
    const paid=runRuntime(program,state,{input:{schemaVersion:1,kind:"choiceSelected",inputId:"ride",executionId:"fare",requestId,
      instructionId,expectedStateRevision,logicalSequence,optionId:"leave"}});
    return {reason:options[1]?.disabledReason,variables:paid.state.variables};
  }
  expect(attempt(0).reason).toContain("先完成主线");
  expect(attempt(1).reason).toContain("第 3 天开放");
  expect(attempt(2,2).variables).toMatchObject({cash:2,story_step_2:0});
  expect(attempt(2,4,true)).toMatchObject({reason:"乘车 · 已拒绝",variables:{cash:4,story_step_2:0}});
  expect(attempt(3)).toMatchObject({reason:"乘车 · 已过期",variables:{cash:4,story_step_2:0}});
  expect(attempt(2).variables).toMatchObject({cash:8,story_step_2:1});
  expect(attempt(2,8,false,1).variables).toMatchObject({cash:mode===true?8:5,story_step_2:1});
});

it("does not cascade when the main step unlocks a side step at the same location",()=>{
  const {source,sceneId}=fixture();
  const board:ActivityBoard={
    layout:"journal",notes:{},day:"day",startDate:"2026-04-30",funds:"cash",currency:"元",back:"",
    storyChain:{title:"报到",progress:"story_step_1",steps:[{title:"登记",sceneId,day:1,hint:""}]},
    sideStories:[{title:"巡检",progress:"story_step_2",requiresStep:1,reward:2,
      steps:[{title:"签到",sceneId:"exit",alternativeSceneId:sceneId,day:1,hint:""}]}]
  };
  const compiled=compileProject(applyActivityBoard(source,{sceneId,choiceId:"tasks"},board));
  if(!compiled.ok)throw Error(JSON.stringify(compiled.diagnostics));
  const program=compiled.artifacts.story;
  function visit(main:number,side:number){
    const started=createRuntimeState(program,{executionId:"visit",buildId:"cycle",
      initialVariables:{story_step_1:main,story_step_2:side}});
    if(!started.ok)throw Error(JSON.stringify(started.diagnostics));
    return runRuntime(program,started.state).state.variables;
  }
  expect(visit(0,0)).toMatchObject({story_step_1:1,story_step_2:0,cash:0});
  expect(visit(1,0)).toMatchObject({story_step_2:1,cash:2});
  expect(visit(1,1)).toMatchObject({story_step_2:1,cash:0});
  board.sideStories![0]!.requiresStep=2;
  expect(()=>applyActivityBoard(source,{sceneId,choiceId:"tasks"},board)).toThrow(/前置/);
});
