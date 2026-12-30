import { expect, it } from "vitest";
import { activityMapStatus, type ActivityBoard, type ActivityContact } from "./activity-board";
import { resolveActivityRoster } from "./activity-roster";

const calendar={startDate:"2026-04-30",day:"days",hour:"hour"};
const options=[{optionId:"a",label:"站台"},{optionId:"b",label:"灯塔"}];
function shift(start:string,end:string,priority=0):ActivityContact {
  return {name:"站务员",task:"交班",remaining:"",schedule:"",shift:{person:"worker",start,end,priority}};
}
function map(a:ActivityContact,b:ActivityContact):ActivityBoard {
  return {layout:"map",...calendar,sharedCalendar:true,uniqueShifts:true,funds:"",currency:"",back:"",notes:{},contacts:{a,b}};
}
const at=(board:ActivityBoard,hour:number,days=1)=>
  resolveActivityRoster(board,calendar,options,{hour,days,transfer:16,first:1}).contacts!;

it("keeps the authored time, but shows the real handoff before and during an overlap",()=>{
  const board=map(shift("12","17",5),shift("transfer","20",8));
  const noon=at(board,12);
  expect(activityMapStatus(noon.a,false,calendar,{days:1,hour:12},"zh-CN")).toBe("16:00 结束");
  expect(at(board,16).a?.onDutyElsewhere).toBe("灯塔");
  expect(at(board,17).a?.onDutyElsewhere).toBeUndefined();
  expect(board.contacts?.a?.shift?.end).toBe("17");
  expect(resolveActivityRoster(board,calendar,options.slice(0,1),{hour:16,days:1,transfer:16})).toBe(board);
  expect(at({...board,places:{a:{x:1,y:1},b:{x:1,y:1}}},16).a?.onDutyElsewhere).toBeUndefined();
  const {uniqueShifts,...legacy}=board;
  expect(at(legacy,16)).toBe(legacy.contacts);
});

it("breaks ties in option order, gives overtime precedence, and resumes after a shorter shift",()=>{
  const board=map(shift("10","19",9),shift("12","15",9));
  expect(at(board,13).b?.onDutyElsewhere).toBe("站台");
  const special=map(shift("10","19",99),{...shift("12","15"),weekdays:[1],
    exceptions:[{date:"2026-05-01",open:true},{date:"2026-05-02",open:false}]});
  expect(at(special,11).a?.dutyWindow).toEqual({start:10,end:12});
  expect(at(special,12).a?.onDutyElsewhere).toBe("灯塔");
  expect(at(special,15).a?.dutyWindow).toEqual({start:15,end:19});
  expect(at(special,13,2).a?.dutyWindow).toBeUndefined();
});

it("uses the date the night shift started for exceptions, weekdays and the first appointment",()=>{
  const night=shift("22","6",6);
  const board=map(shift("0","8"),{...night,weekdays:[4,5]});
  expect(at(board,2).a?.onDutyElsewhere).toBe("灯塔");
  night.shift!.firstDay="first";
  expect(at(board,2).a?.onDutyElsewhere).toBeUndefined();
  expect(at(board,2,2).a?.onDutyElsewhere).toBe("灯塔");
  expect(at(board,6,2).a?.onDutyElsewhere).toBeUndefined();
  board.contacts!.b!.exceptions=[{date:"2026-05-01",open:false}];
  expect(at(board,2,2).a?.onDutyElsewhere).toBeUndefined();
});

it("does not advertise a future time at a fully displaced location",()=>{
  const board=map(shift("12","16"),shift("10","17",1));
  const morning=at(board,8);
  expect(activityMapStatus(morning.a,true,calendar,{days:1,hour:8},"zh-CN")).toBe("已转岗");
  expect(at(board,12).a?.onDutyElsewhere).toBe("灯塔");
  expect(at(board,12).b?.dutyWindow).toBeUndefined();
});
