import { questionRecordPair } from "./stage-question";
import { describe, expect, it } from "vitest";
import { questionReferenceProblem, stageQuestionMaterials } from "./stage-question";
import { activityRouteProblem, currentActivityRoute } from "./activity-board";
import { createProjectTemplate } from "./project-lifecycle";

const options = [{optionId:"send"}];
const items = [{id:"paper",name:"票纸",stock:"count",image:"",detail:"",limit:99}];
const ref = {itemId:"paper",optionId:"send",text:"报酬 {pay} 元"};

describe("question materials",()=>{
  it("opens the clicked item first and never pairs a missing or hidden record",()=>{
    const both=[...items,{...items[0]!,id:"tea",stock:"tea"}];
    const refs=[ref,{itemId:"tea",required:1}];
    const rows=stageQuestionMaterials(refs,both,options,{count:1,tea:1});
    expect(questionRecordPair(rows,"tea")).toEqual({first:"tea",other:"paper",view:"held"});
    expect(questionRecordPair(stageQuestionMaterials(refs,both,[],{count:1,tea:1}),"tea")?.other).toBeUndefined();
    expect(questionRecordPair(stageQuestionMaterials(refs,both,options,{count:1,tea:0}),"tea")).toBeUndefined();
  });
  it("keeps unowned evidence and hidden branches private",()=>{
    expect(stageQuestionMaterials([ref],items,options,{count:0})).toEqual([]);
    expect(stageQuestionMaterials([{...ref,required:1}],items,[],{count:1})).toEqual([]);
    expect(stageQuestionMaterials([ref],[],options,{count:1})).toEqual([]);
    expect(stageQuestionMaterials([ref],items,options,{count:1,pay:6})[0]?.text).toBe("报酬 6 元");
  });
  it("shows the requested supply even at zero without charging or modifying inventory",()=>{
    const values=Object.freeze({count:0,pay:12});
    expect(stageQuestionMaterials([{...ref,required:2}],items,options,values)[0])
      .toMatchObject({text:"报酬 12 元",quantity:0,required:2});
    expect(values.count).toBe(0);
  });
  it("rejects stale links, invalid quantities and a third item",()=>{
    expect(questionReferenceProblem([ref],items,["send"])).toBe("");
    expect(questionReferenceProblem([ref],items,[])).toContain("选项");
    expect(questionReferenceProblem([ref],[],["send"])).toContain("道具");
    for(const required of [0,1.1,10000,NaN]) expect(questionReferenceProblem([{...ref,required}],items,["send"])).toContain("数量");
    expect(questionReferenceProblem([ref,ref,ref],items,["send"])).toContain("两份");
  });
  it("routes the action to the current unlocked destination",()=>{
    const template=createProjectTemplate("资料","018f08d8-71a1-7bc2-a627-2f4a843ee583");
    const route={optionId:"send",text:"补给",travelLabel:"去交付"};
    expect(activityRouteProblem(template,["send"],[{...route,travelLabel:"  "}])).toContain("按钮");
    expect(currentActivityRoute([route],options,{})).toEqual(route);
    expect(currentActivityRoute([route],[{optionId:"send",disabled:true}],{})).toBeUndefined();
  });
});
