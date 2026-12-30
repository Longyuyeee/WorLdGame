import { expect, it } from "vitest";
import { createProjectTemplate, type StoryEvent } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { createRuntimeState, previewRuntimeItemUseV1, runRuntime, type RuntimeProgramV1, type RuntimeStateV1 } from "./index";

function event(trigger: StoryEvent["trigger"], targetId: string, amount: number, optionId = ""): StoryEvent {
  return { id:trigger, name:trigger, enabled:true, trigger, sceneId:trigger==="item"||trigger==="day" ? "" : "main", targetId, optionId,
    interaction:{then:"none",operations:[{operation:"add",variableId:"score",value:amount}]} };
}

const variables = ["score","day","held"].map(id=>({id,scope:"story" as const,defaultValue:id==="held"?1:0}));
const main: RuntimeProgramV1 = {
  schemaVersion:1, irVersion:"1.2.0", projectId:"events", entrySceneId:"main",
  variableLifecycle:{variables,chapterByScene:{main:"chapter"},storyEvents:[
    event("arrival","",1),event("line","read",2),event("item","ticket",4),event("day","day",8),
    event("button","choose",16,"move"),event("hotspot","choose",32,"search"),
  ]},
  scenes:[{sceneId:"main",instructions:[
    {instructionId:"read",opcode:"narration",operands:{textId:"text",text:"交班",itemCommands:[
      {commandId:"use",mode:"submit",optionId:"",routes:[{itemId:"ticket",stock:"held",caseState:false,consume:true,targetSceneId:""}]},
    ]}},
    {instructionId:"choose",opcode:"choice",operands:{prompt:"去哪",options:[
      {optionId:"move",label:"移动",targetSceneId:"main"},{optionId:"search",label:"调查",targetSceneId:"main"},
    ]}},
  ]}],
};
function start(program:RuntimeProgramV1) {
  const result=createRuntimeState(program,{executionId:"author",buildId:"event_test"});
  if(!result.ok)throw Error(JSON.stringify(result.diagnostics));
  return runRuntime(program,result.state).state;
}
function use(state:RuntimeStateV1, inputId:string) {
  return {schemaVersion:1,kind:"variablesChanged",executionId:state.executionId,inputId,logicalSequence:state.nextInputSequence,
    expectedStateRevision:state.stateRevision,instructionId:"read",updates:[],itemUse:{commandId:"use",itemId:"ticket"}} as const;
}

it("only commits the confirmed item use once and rolls back a failed event with the debit",()=>{
  const line=start(main);
  expect(line.variables).toMatchObject({score:3,held:1});
  const input=use(line,"once");
  const paid=runRuntime(main,line,{input}).state;
  expect(paid.variables).toMatchObject({score:7,held:0});
  expect(runRuntime(main,paid,{input}).state.variables).toEqual(paid.variables);
  expect(runRuntime(main,paid,{input:use(paid,"twice")}).state.variables).toEqual(paid.variables);
  const overflow={...main,variableLifecycle:{...main.variableLifecycle!,storyEvents:[event("item","ticket",Number.MAX_SAFE_INTEGER)]}};
  expect(runRuntime(overflow,line,{input}).state.variables).toEqual(line.variables);
});

it("does not fire on a pending choice, an unchanged day or a repeated input",()=>{
  const line=start(main);
  const dayInput = (state:RuntimeStateV1, inputId:string) => ({
    schemaVersion:1,kind:"variablesChanged",executionId:state.executionId,inputId,logicalSequence:state.nextInputSequence,
    expectedStateRevision:state.stateRevision,instructionId:"read",updates:[{variableId:"day",value:1}],
  } as const);
  const next=runRuntime(main,line,{input:dayInput(line,"sleep")}).state;
  expect(next.variables.score).toBe(11);
  expect(runRuntime(main,next,{input:dayInput(next,"same")}).state.variables.score).toBe(11);
  const choice=runRuntime(main,next).state, pending=choice.pendingChoice!;
  expect(runRuntime(main,choice).state.variables.score).toBe(11);
  for(const [optionId,delta] of [["move",16],["search",32]] as const) {
    const input={schemaVersion:1,kind:"choiceSelected",inputId:"select",executionId:choice.executionId,expectedStateRevision:choice.stateRevision,
      logicalSequence:pending.logicalSequence,requestId:pending.requestId,instructionId:pending.instructionId,optionId} as const;
    const returned=runRuntime(main,choice,{input}).state;
    expect(returned.variables.score).toBe(11+delta+3);
    expect(runRuntime(main,returned,{input}).state.variables).toEqual(returned.variables);
  }
});

it("compiles ordered events on stable sources and rejects broken bindings or incompatible actions",()=>{
  const project=createProjectTemplate("报到","018f08d8-71a1-7bc2-9827-2f4a843ee583");
  const sceneId=project.manifest.entrySceneId;
  const compile=(events:StoryEvent[])=>compileProject({...project,variables:{...project.variables,
    variables:[{id:"score",type:"number",defaultValue:0,name:"分数",scope:"story"}],
    preservedFields:{storyEvents:events}}});
  const first={...event("arrival","",2),sceneId};
  const second:StoryEvent={...first,id:"bonus",interaction:{then:"none", operations:[{operation:"add",variableId:"score",value:5}],
    event:{match:"all",groups:[{match:"all",rules:[{variableId:"score",operator:"eq",value:2}]}],otherwise:{then:"none",operations:[]}}}};
  const built=compile([first,second,{...first,id:"skip",enabled:false}]);
  if (!built.ok) throw Error(JSON.stringify(built.diagnostics));
  expect(start(built.artifacts.story).variables.score).toBe(7);
  expect(compile([{...first,sceneId:"deleted"}]).ok).toBe(false);
  expect(compile([{...first,interaction:{then:"none",operations:[{variableId:"score",operation:"toggle"}]}}]).ok).toBe(false);
});

// Keep a second payment in stock: a zero balance could mask a missing completion guard.
function exchange(held = 4, gift = 0, caseState = false): RuntimeProgramV1 {
  return {
    ...main,
    variableLifecycle: {
      ...main.variableLifecycle!,
      variables: [
        ...variables.map(row => row.id === "held" ? { ...row, defaultValue: held } : row),
        { id: "gift", scope: "story", defaultValue: gift },
        { id: "done", scope: "story", defaultValue: false },
      ],
    },
    scenes: [{ sceneId: "main", instructions: [
      { instructionId: "read", opcode: "narration", operands: { textId: "text", text: "交班", itemCommands: [
        { commandId: "use", mode: "submit", optionId: "", routes: [
          { itemId: "ticket", stock: "held", caseState, targetSceneId: "", consume: false, outcomes: [{
            conditions: [], destination: "stay", targetSceneId: "", feedback: "",
            consume: true, consumeQuantity: 2, onceVariableId: "done",
            effects: [{ kind: "grant", itemId: "reward", stock: "gift", caseState: false, limit: 2, amount: 2 }],
          }] },
        ] },
      ] } },
      main.scenes[0]!.instructions[1]!,
    ] }],
  };
}

it("quotes without writing and settles the reward, event and completion together across reentry", () => {
  const program = exchange();
  const line = start(program);
  const input = use(line, "confirm");
  const quote = previewRuntimeItemUseV1(program, line, input.itemUse);
  expect(quote.plan?.consumedQuantity).toBe(2);
  expect(line.variables).toMatchObject({ held: 4, gift: 0, done: false });
  const paid = runRuntime(program, line, { input }).state;
  expect(paid.variables).toMatchObject({ held: 2, gift: 2, done: true, score: 7 });
  expect(runRuntime(program, paid, { input }).state.variables).toEqual(paid.variables);
  const choice = runRuntime(program, paid).state;
  const pending = choice.pendingChoice!;
  const returned = runRuntime(program, choice, { input: {
    schemaVersion: 1, kind: "choiceSelected", inputId: "return", executionId: choice.executionId,
    expectedStateRevision: choice.stateRevision, logicalSequence: pending.logicalSequence,
    requestId: pending.requestId, instructionId: pending.instructionId, optionId: "move",
  } }).state;
  expect(returned.variables.score).toBe(26);
  expect(previewRuntimeItemUseV1(program, returned, input.itemUse).problem).toContain("已经完成");
  expect(runRuntime(program, returned, { input: use(returned, "retry") }).state.variables).toEqual(returned.variables);
});

it("refuses short stock, a single verified exhibit, stale targets and partial rewards atomically", () => {
  for (const [program, reason] of [
    [exchange(1), "还差 1 件"], [exchange(2, 0, true), "还差 1 件"], [exchange(4, 1), "奖励放不下"],
    [exchange(), "对象已失效"],
  ] as const) {
    const line = start(program);
    const input = use(line, "blocked");
    const itemUse = reason === "对象已失效" ? { ...input.itemUse, targetId: "removed" } : input.itemUse;
    expect(previewRuntimeItemUseV1(program, line, itemUse).problem).toContain(reason);
    const before = { ...line.variables };
    expect(runRuntime(program, line, { input: { ...input, itemUse } }).state.variables).toEqual(before);
  }
});

it("gives the first matching rule priority and remembers its receipt on the next line", () => {
  const storyEvents:StoryEvent[] = [
    {...event("speaker","clerk",2), once:true, exclusive:"工资",followUp:"line"},
    {...event("speaker","clerk",10), id:"base",exclusive:"工资"},
    event("line","read",4),
  ];
  const program:RuntimeProgramV1 = {...main,variableLifecycle:{...main.variableLifecycle!,storyEvents,
    variables:[...variables,{id:"event_once_speaker",scope:"story",defaultValue:false}]},
    scenes:[{sceneId:"main",instructions:["read","next"].map(instructionId=>({
      instructionId,opcode:"dialogue" as const,operands:{speakerId:"clerk",textId:instructionId,text:"交班"},
    }))}]};
  const first=start(program);
  expect(first.variables).toMatchObject({score:6,event_once_speaker:true});
  expect(runRuntime(program,JSON.parse(JSON.stringify(first))).state.variables.score).toBe(16);
});

it("rejects missing links and cycles in the compiler and rolls back forged links at runtime", () => {
  const project=createProjectTemplate("登记","018f08d8-71a1-7bc2-9827-2f4a843ee583");
  const first={...event("arrival","",2),once:true,followUp:"bonus"};
  const next={...event("arrival","",4),id:"bonus"};
  for (const rows of [[first],[first,{...next,followUp:first.id}],[first,next]]) {
    const built=compileProject({...project, variables:{...project.variables,
      variables:[{id:"score",type:"number",defaultValue:0,name:"分数",scope:"story"}],
      preservedFields:{storyEvents:rows.map(row=>({...row,sceneId:project.manifest.entrySceneId}))}}});
    if (rows[1]===next) {
      if (!built.ok) throw Error(JSON.stringify(built.diagnostics));
      expect(start(built.artifacts.story).variables).toMatchObject({score:6,event_once_arrival:true});
    } else {
      expect(built.ok).toBe(false);
      expect(start({...main,variableLifecycle:{...main.variableLifecycle!,
        storyEvents:rows.map(row=>({...row,once:false}))}}).variables.score).toBe(0);
    }
  }
});
