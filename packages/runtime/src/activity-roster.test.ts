import { expect, it } from "vitest";
import { createRuntimeState, runRuntime, type RuntimeProgramV1 } from "./index";

it("guards a displaced choice in the runtime even if a client submits its option id directly",()=>{
  const variables=[{id:"day",defaultValue:1},{id:"hour",defaultValue:16}].map(v=>({...v,scope:"story" as const}));
  const options=["A","B"].map((id,priority)=>({
    optionId:id,label:id,targetSceneId:"end",
    activityWeek:{day:"day",hour:"hour",startDate:"2026-04-30",weekdays:[5],start:"12",end:"18",
      duty:{person:"worker",place:id,label:id,priority}},
  }));
  const program:RuntimeProgramV1={schemaVersion:1,irVersion:"1.2.0",projectId:"roster",entrySceneId:"main",
    variableLifecycle:{variables,chapterByScene:{main:"chapter",end:"chapter"}},
    scenes:[{sceneId:"main",instructions:[{instructionId:"map",opcode:"choice",operands:{prompt:"去哪",options}}]},
      {sceneId:"end",instructions:[{instructionId:"done",opcode:"narration",operands:{text:"交班",textId:"text"}}]}]};
  const created=createRuntimeState(program,{executionId:"roster",buildId:"roster_test"});
  if(!created.ok) throw Error(JSON.stringify(created.diagnostics));
  const state=runRuntime(program,created.state).state;
  const choice=state.pendingChoice!;
  expect(choice.options[0]).toMatchObject({disabled:true,disabledReason:"已转岗 · B"});
  expect(choice.options[1]?.disabled).toBeFalsy();
  const select=(optionId:string)=>runRuntime(program,state,{input:{
    schemaVersion:1,kind:"choiceSelected",executionId:state.executionId,inputId:"select",optionId,
    expectedStateRevision:state.stateRevision,logicalSequence:choice.logicalSequence,
    instructionId:choice.instructionId,requestId:choice.requestId,
  }});
  expect(select("A").state.pendingChoice).toEqual(choice);
  expect(select("B").state.pendingChoice).toBeNull();
});
