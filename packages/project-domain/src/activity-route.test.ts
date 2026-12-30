import { describe, expect, it } from "vitest";
import { activityClockLabel, activityRouteChoices, activityMapStatus, activityRouteProblem, currentActivityRoute, currentShelfRoute, type ActivityRouteHint } from "./activity-board";
import { createProjectTemplate } from "./project-lifecycle";

const routes:ActivityRouteHint[] = [
  {optionId:"intake", text:"交一卷纸", when:{match:"all",rules:[
    {variableId:"day",operator:"gte",value:1}, {variableId:"paper",operator:"gt",value:0}
  ]}},
  {optionId:"shop",text:"购买票纸 · {price} 元",when:{match:"all",rules:[{variableId:"paper",operator:"eq",value:0}]}},
  {optionId:"desk",text:"核票"},
];
const places = ["intake","shop","desk"].map(optionId=>({optionId}));

describe("map guidance",()=>{
  it("tracks one live step per goal and temporarily falls back if a stop closes",()=>{
    const grouped=[{...routes[2]!,goal:"兼职"},...routes.map(row=>({...row,goal:"补给"}))];
    const value={day:1,paper:0,price:8};
    expect(activityRouteChoices(grouped,places,value).map(r=>r.optionId)).toEqual(["desk","shop"]);
    expect(currentActivityRoute(grouped,places,{...value,paper:1},"补给")?.optionId).toBe("intake");
    expect(currentActivityRoute(grouped,places,value,"补给")?.optionId).toBe("shop");
    expect(currentActivityRoute(grouped,places.slice(0,2),value,"兼职")?.optionId).toBe("shop");
    expect(currentActivityRoute(grouped,places,value,"旧目标")?.optionId).toBe("desk");
    expect(currentShelfRoute(grouped,[{optionId:"shop",disabled:true},{optionId:"desk"}],value,"补给")?.optionId).toBe("shop");
  });
  it("locates a visible but unavailable good, never a hidden or already acquired one",()=>{
    const goods=[{optionId:"shop",disabled:true}];
    const values={paper:0,price:8};
    expect(currentShelfRoute(routes,goods,values)).toEqual({optionId:"shop",text:"购买票纸 · 8 元"});
    expect(currentActivityRoute(routes,goods,values)).toBeUndefined();
    expect(currentShelfRoute(routes,[],values)).toBeUndefined();
    expect(currentShelfRoute(routes,goods,{...values,paper:1})).toBeUndefined();
  });
  it("picks one available stop in author order as stock and dates change",()=>{
    const day = {day:0,paper:0,price:8};
    expect(currentActivityRoute(routes,places,day)?.text).toBe("购买票纸 · 8 元");
    expect(currentActivityRoute(routes,places,{...day,paper:1})?.optionId).toBe("desk");
    expect(currentActivityRoute(routes,places,{...day,paper:1,day:1})?.optionId).toBe("intake");
  });
  it("skips unavailable stops and invalid conditions without forcing a destination",()=>{
    expect(currentActivityRoute(routes,[{optionId:"shop",disabled:true},{optionId:"desk"}],{paper:0})?.optionId).toBe("desk");
    expect(currentActivityRoute(routes,places.slice(0,2),{})).toBeUndefined();
    expect(currentActivityRoute(routes,[],{day:1,paper:1})).toBeUndefined();
  });
  it("reports the offending row on missing bindings and destinations",()=>{
    const project=createProjectTemplate("目标","018f08d8-71a1-7bc2-a627-2f4a843ee583");
    const desk = routes[2]!;
    expect(activityRouteProblem(project,["desk"],[desk])).toBe("");
    expect(activityRouteProblem(project,["desk"],[desk,routes[0]])).toContain("第 2 条");
    expect(activityRouteProblem(project,["intake"],[routes[0]])).toContain("剧情变量");
  });
});

describe("building status", () => {
  const calendar = { startDate: "2026-04-30", day: "day", hour: "hour" };
  const place = { name: "店员", task: "领货", schedule: "", remaining: "left",
    shift: { person: "keeper", start: "open", end: "close" } };
  const values = { day: 0, hour: 8, open: 12, close: 20, left: 1 };
  it("tracks opening, closing and refresh without overriding author locks", () => {
    const status = (hour: number, disabled: boolean, left=1) =>
      activityMapStatus(place, disabled, calendar, {...values,hour,left}, "zh-CN");
    expect(status(8,true)).toBe("12:00 开始");
    expect(status(12,false)).toBe("20:00 结束");
    expect(status(12,true)).toBe("未开放");
    expect(status(12,true,0)).toBe("已办完");
    expect(status(20,true)).toBe("已打烊");
  });
  it("handles overnight shifts and missing material separately", () => {
    expect(activityMapStatus(place,false,calendar,{...values,open:20,close:6,hour:2},"zh-CN")).toBe("06:00 结束");
    expect(activityMapStatus({...place,costs:[{icon:"",name:"票纸",amount:1,variable:"rolls"}]},true,
      calendar,{...values,hour:14,rolls:0},"zh-CN")).toBe("缺票纸");
  });
});

it("手机和地图只在当前路线指向等候时显示该路线的时刻",()=>{
  const clock={optionId:"clock",label:"等到下一时段"};
  const route={optionId:"clock",travelLabel:"等到 {hour}:00"};
  expect(activityClockLabel(clock,route,{hour:12})).toBe("等到 12:00");
  expect(activityClockLabel(clock,{...route,optionId:"shop"},{hour:12})).toBe(clock.label);
  expect(activityClockLabel(clock,undefined,{})).toBe(clock.label);
});
