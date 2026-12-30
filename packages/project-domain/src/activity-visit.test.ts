import {describe,expect,it} from "vitest";
import {activityVisit} from "./activity-visit";
import type {ActivityBoard} from "./activity-board";

const calendar={day:"day",hour:"time",startDate:"2026-04-30"};
const goods=[{id:"paper",name:"票纸",limit:3,detail:"",image:"",stock:"stock"}];
const worker={name:"站务员",task:"交票纸",remaining:"count",schedule:"",bring:[{item:"paper",quantity:1}]};
const booth={optionId:"booth",label:"站台",disabled:true};
const lighthouse={optionId:"lighthouse",label:"灯塔"};
const shop={optionId:"shop",label:"商店"};
const clock={id:"clock",label:"下一时段"};
function map():ActivityBoard{
  return {layout:"map",funds:"cash",currency:"元",day:"day",startDate:calendar.startDate,back:"",notes:{},visitGuide:"blocked",
    missionPocket:{title:"背包",includeMissing:true,items:[{id:"paper",source:"shop"}]},contacts:{
      booth:{...worker,shift:{person:"A",start:"12",end:"16"}},
      lighthouse:{...worker,shift:{person:"A",start:"16",end:"20"}},
      shop:{name:"店主",task:"购物",schedule:"",remaining:"",shift:{person:"B",start:"12",end:"20"}}
    }};
}
const check=(board:ActivityBoard,time=16,stock=1,count=1,disabled=true)=>activityVisit(board,
  [booth,lighthouse,{...shop,disabled:time<12}],{...booth,disabled},{time,day:1,stock,count},calendar,"zh-CN",goods,clock);

describe("地图地点提示",()=>{
  it("关闭时不接管地点，开启时可仅提示阻碍",()=>{
    const board=map();
    expect(check(board,12,1,1,false)).toBeUndefined();
    board.visitGuide="contacts";
    expect(check(board,12,1,1,false)?.action?.id).toBe("booth");
    delete board.visitGuide;
    expect(check(board)).toBeUndefined();
  });
  it("开门前只能选择真实时钟，办完后不跳转",()=>{
    expect(check(map(),8)?.action).toMatchObject({kind:"wait",id:"clock"});
    expect(check(map(),16,1,0)?.action).toBeUndefined();
    expect(check(map(),21)?.action).toBeUndefined();
  });
  it("换岗保持同一任务，齐备直达，需确认时只定位",()=>{
    const board=map();
    expect(check(board)?.action).toMatchObject({kind:"go",id:"lighthouse"});
    board.activation="confirm";
    expect(check(board)?.action?.kind).toBe("locate");
    board.contacts!.lighthouse!.task="另一份委托";
    expect(check(board)?.action).toBeUndefined();
  });
  it("缺货先去来源，保留可访问的原地点，不代付成本",()=>{
    const board=map();
    const guide=check(board,12,0,1,false);
    expect(guide?.action).toMatchObject({kind:"go",id:"shop"});
    expect(guide?.alternative?.id).toBe("booth");
    expect(check(board,8,0)?.action?.kind).toBe("wait");
    board.contacts!.shop!.costs=[{name:"费用",variable:"cash",icon:"",amount:1}];
    expect(check(board,12,0)?.action?.kind).toBe("locate");
  });
});
