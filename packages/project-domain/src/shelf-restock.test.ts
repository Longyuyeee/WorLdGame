import {expect,it} from "vitest";
import {activitySummaryRows, type ActivityBoard} from "./activity-board";
import {applyShelfRestockEdits, shelfRestockSources} from "./shelf-restock";
import {createProjectTemplate} from "./project-lifecycle";

const base=createProjectTemplate("补给","018f08d8-71a1-7bc2-a627-2f4a843ee583");
const project={...base,variables:{...base.variables,variables:["stock","quota","special","bag","price"].map(id=>
  ({id,type:"number",name:id,scope:"story",defaultValue:2}))},
  scripts:{wake:{schemaVersion:1 as const,sceneId:"wake",statements:[
    {kind:"set",id:"one",variable:"stock",expression:"quota"},
    {kind:"condition",id:"branch",expression:"stock > 1",targetLabel:"skip"},
    {kind:"set",id:"two",variable:"special",expression:"2"},
    {kind:"label",id:"end",name:"skip"},
    {kind:"set",id:"three",variable:"price",expression:"price + 1"}
  ]}}};
const board:ActivityBoard={layout:"counter",notes:{},back:"",pageSize:4,day:"",funds:"",currency:"元",startDate:"2026-04-30",
  restock:{sceneId:"wake",label:"明早"},shelfGoods:{a:{stock:"stock",owned:"bag"},b:{stock:"special"},c:{stock:"price"}}};

it("edits only unambiguous assignments, including zero and retaining the previous stock",()=>{
  expect([...shelfRestockSources(project,"wake",board.shelfGoods!)]).toEqual([["stock","quota"]]);
  const changed=applyShelfRestockEdits(project,board,{stock:0});
  expect(changed.scripts.wake!.statements[0]?.expression).toBe("0");
  expect(applyShelfRestockEdits(changed,board,{stock:"stock"}).scripts.wake!.statements[0]?.expression).toBe("stock");
  expect(project.scripts.wake.statements[0]?.expression).toBe("quota");
  expect(activitySummaryRows({title:"补货",rows:[{label:"货架",variable:"stock",next:0}]},{stock:1})[0]?.next).toBe(0);
});

it("rejects the entire batch on invalid quantities, conditional writes, missing variables or bag changes",()=>{
  for (const bad of [{stock:-1},{stock:0.5},{stock:"unknown"},{stock:2,special:2},{bag:3},{price:2}])
    expect(()=>applyShelfRestockEdits(project,board,bad)).toThrow();
});
