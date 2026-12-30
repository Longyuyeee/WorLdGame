import {describe,expect,it} from "vitest";
import {activityWeekClosure,validShiftDates,type ActivityWeekRule} from "./activity-board";
import {storyAction,deliveryCount,deliveryDue,validDelivery,type DeliverySchedule} from "./activity-cycle";

describe("calendar overrides and stock",()=>{
  const shift:ActivityWeekRule={day:"day",hour:"time",startDate:"2026-04-30",weekdays:[1,2,3,4,5],
    start:"20",end:"6",exceptions:[{date:"2026-05-01",open:false},{date:"2026-05-02",open:true}]};
  it("uses the opening day of an overnight shift, including days off and make-up shifts",()=>{
    expect(activityWeekClosure(shift,{day:1,time:3})).toBeUndefined();
    expect(activityWeekClosure(shift,{day:1,time:20})).toContain("05/02");
    expect(activityWeekClosure(shift,{day:2,time:3})).toContain("今天");
    expect(activityWeekClosure(shift,{day:3,time:2})).toBeUndefined();
    expect(validShiftDates([{date:"2026-05-01",open:false},{date:"2026-05-01",open:true}])).toBe(false);
  });
  it("forecasts the next open day even if two weekly shifts were cancelled",()=>{
    const special={...shift,weekdays:[5],exceptions:[{date:"2026-05-01",open:false},{date:"2026-05-08",open:false}]};
    expect(activityWeekClosure(special,{day:1,time:20})).toContain("05/15");
  });
  it("only offers a currently usable journal choice after the stage opens",()=>{
    const step={title:"交件",sceneId:"signed",day:2,hint:"",action:"deliver",fallback:"map"};
    const deliver={optionId:"deliver",disabled:false},map={optionId:"map",disabled:false};
    expect(storyAction(step,1,[deliver,map])).toBeUndefined();
    expect(storyAction(step,2,[map,deliver])).toBe(deliver);
    expect(storyAction(step,2,[map])).toBe(map);
    expect(storyAction(step,3,[{...deliver,disabled:true},map])).toBe(map);
    expect(storyAction(step,3,[{...deliver,disabled:true}])).toBeUndefined();
    expect(storyAction(undefined,3,[map])).toBeUndefined();
  });
  const policy:DeliverySchedule={mode:"add",weekdays:[5],startDate:shift.startDate,day:"day",limit:4};
  it("keeps unsold stock until a score or the incoming date unlocks deliveries",()=>{
    const gate={variable:"score",minimum:2,hint:"核票两次"};
    const plan={...policy,limit:2,unlock:gate};
    expect(validDelivery({...plan,unlock:{...gate,hint:" "}})).toBe(false);
    expect(deliveryCount(plan,1,2,0,1,{score:1})).toBe(1);
    expect(deliveryCount(plan,1,2,0,1,{score:2})).toBe(2);
    expect(deliveryCount(plan,3,2,1,0,{score:2})).toBe(3);
    expect(deliveryCount({...plan,mode:"replace"},3,2,1,0,{score:1})).toBe(3);
    const timed={...plan,unlock:{...gate,variable:"day",minimum:1}};
    expect(deliveryCount(timed,0,2,0,1)).toBe(2);
    expect(deliveryCount(timed,0,2,1)).toBe(2);
    expect(deliveryCount(timed,0,2,2)).toBe(0);
  });
  it("uses identical quantities for the preview and the next morning without discarding surplus",()=>{
    expect(deliveryCount(policy,3,2,0,1)).toBe(4);
    expect(deliveryCount(policy,3,2,1)).toBe(4);
    expect(deliveryCount(policy,6,2,1)).toBe(6);
    expect(deliveryCount(policy,1,2,2)).toBe(1);
    expect(deliveryDue(policy,1,1)).toBe(false);
    expect(deliveryCount({...policy,mode:"replace"},3,2,1)).toBe(2);
    expect(validDelivery({...policy,limit:-1})).toBe(false);
    expect(validDelivery({...policy,weekdays:[]})).toBe(false);
  });
});
