import { describe, expect, it } from "vitest";
import { createProjectTemplate } from "./project-lifecycle";
import { pocketOffer, pocketUseProblem, resolvePocketLink, validatePocketLinks } from "./activity-pocket-use";
import { applyWebLayoutVariableActions } from "./index";

const item={id:"tea",name:"茶",limit:5,detail:"",image:"",stock:"held"};
const rule={label:"饮用",variable:"energy",cost:2,gain:3,limit:8};
const action={item,rule,attribute:"精力"};
const initial=createProjectTemplate("随身使用","018f08d8-71a1-7bc2-9827-2f4a843ee583");
const sceneId=initial.scenes[0]!.id;
const link={sceneId,choiceId:"map",itemId:item.id};
function fixture(include=true) {
  const variables=["energy","held"].map(id=>({id,type:"number",scope:"story",name:id,defaultValue:0}));
  const missionPocket={title:"背包",includeMissing:true,items:[{id:item.id,source:"",...(include?{use:rule}:{})}]};
  return {...initial,variables:{...initial.variables,variables,preservedFields:{
    sharedInventory:{version:1,menu:false,items:[item],sources:[]}
  }},scripts:{...initial.scripts,[sceneId]:{...initial.scripts[sceneId]!,
    statements:[{id:"map",kind:"choice",options:[]}],preservedFields:{activityBoards:{
      map:{layout:"map",missionPocket},bag:{layout:"journal",pocketLink:link}
    }}
  }}};
}
describe("随身使用",()=>{
  it("预览不写入，确认时合并扣除和封顶增益",()=>{
    const before={held:2,energy:7};
    const quote=pocketOffer(action,before);
    expect(quote).toMatchObject({count:2,left:0,current:7,next:8});
    expect(before).toEqual({held:2,energy:7});
    if(!quote.operations)throw Error("missing quote");
    const changed=applyWebLayoutVariableActions({then:"none",operations:quote.operations},fixture().variables.variables,before);
    expect(changed).toMatchObject({ok:true,values:{held:0,energy:8}});
  });
  it("缺货、属性满值和变量缺失均不产生扣减",()=>{
    for(const values of [{held:1,energy:2},{held:2,energy:8},{held:2,energy:10},{held:3}])
      expect(pocketOffer(action,values).operations).toBeUndefined();
  });
  it("拒绝零成本、错误上限、库存自增和证物消耗",()=>{
    for(const bad of [{cost:0},{cost:6},{gain:-1},{limit:0},{variable:"held"}])
      expect(pocketUseProblem(fixture(),[item],item,{...rule,...bad})).not.toBe("");
    expect(pocketUseProblem(fixture(),[item],{...item,caseKey:"case"},rule)).not.toBe("");
  });
  it("手记和地图使用同一规则，删除源配置时报告引用",()=>{
    expect(resolvePocketLink(fixture(),link)?.action.rule).toEqual(rule);
    expect(()=>validatePocketLinks(fixture())).not.toThrow();
    expect(()=>validatePocketLinks(fixture(false))).toThrow("背包快捷操作");
  });
});
