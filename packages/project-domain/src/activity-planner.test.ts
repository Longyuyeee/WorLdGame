import { createProjectTemplate } from "./project-lifecycle";
import { describe, expect, it } from "vitest";
import {
  applyPlannerOpeningEdits, ensurePlannerVariables, changePlannerSlot, currentPlannerPeriod, defaultPlannerPeriods, plannerSlots, plannerWeekStart,
  comparePlannerForecasts, plannerEditsToActions, previewPlannerRoutine, reservedPlannerActivity, validActivityPlanner, type ActivityPlanner
} from "./activity-planner";

const shift = { optionId: "work", name: "核票", variable: "plan_work" };
const appointment = { optionId: "office", name: "归档", variable: "plan_office",
  reservation: { day: "bookingDay", period: 0, gate: "reply", equals: 1 } };
const planner: ActivityPlanner = { title: "行程", periods: defaultPlannerPeriods, activities: [shift, appointment] };

describe("player weekly activity planner", () => {
  it("quotes gross pay minus current fees and supplies only for opted-in activities", () => {
    const contacts={work:{costs:[
      {variable:"cash",amount:"fee",icon:"¥",name:"邮资"},
      {variable:"paper",amount:1,icon:"",name:"票纸"}
    ]}};
    const job={...shift,forecast:[{variable:"cash",label:"工资",operation:"gain",amount:"pay"}]} as const;
    const dispatch={...job,includeCosts:true} as const;
    const values={pay:14,fee:2,cash:10,paper:1};
    expect(comparePlannerForecasts(job,dispatch,values,[],contacts)).toEqual([
      {variable:"cash",label:"工资",balance:10,original:14,proposed:12},
      {variable:"paper",label:"票纸",balance:1,original:null,proposed:-1}
    ]);
    const reset={...dispatch,forecast:[{variable:"cash",label:"余额",operation:"set",amount:20}]} as const;
    expect(comparePlannerForecasts(dispatch,reset,{...values,fee:null},[],contacts)[0]).toMatchObject({original:null,proposed:10});
  });
  it("compares the same resources from one balance without treating an omitted forecast as zero", () => {
    const job={...shift,forecast:[{variable:"cash",label:"工资",operation:"gain",amount:"wage"}]} as const;
    const rest={optionId:"sleep",name:"休息",variable:"plan_sleep",forecast:[
      {variable:"energy",label:"精力",operation:"set",amount:8},
      {variable:"cash",label:"住宿",operation:"spend",amount:5}
    ]} as const;
    const values={cash:10,energy:8,wage:18};
    expect(comparePlannerForecasts(job,rest,values,[{variable:"cash",label:"余额"}])).toEqual([
      {variable:"cash",label:"余额",balance:10,original:18,proposed:-5},
      {variable:"energy",label:"精力",balance:8,original:null,proposed:0}
    ]);
    expect(validActivityPlanner({...planner,compareActivities:true,activities:[{...job,accent:"#12abef"}]})).toBe(true);
    expect(validActivityPlanner({...planner,compareActivities:"false"})).toBe(false);
    expect(validActivityPlanner({...planner,activities:[{...job,accent:"blue"}]})).toBe(false);
  });
  it("keeps Monday boundaries across month changes and respects the author's opening hours", () => {
    expect(plannerWeekStart("2026-04-30", 0)).toBe(-3);
    expect(plannerWeekStart("2026-04-30", 4)).toBe(4);
    expect([7, 8, 11, 12, 17, 18].map(hour => currentPlannerPeriod(planner.periods, hour))).toEqual([-1, 0, 0, 1, 1, 2]);
  });
  it("keeps future dated choices across week changes and clears only the selected cell", () => {
    const monday = -3;
    let stored = changePlannerSlot("", monday, 0, true);
    stored = changePlannerSlot(stored, monday, 12, true);
    stored = changePlannerSlot(stored, monday, 13, true);
    expect(plannerSlots(stored)).toEqual([0, 12, 13]);
    expect(plannerSlots(changePlannerSlot(stored, 4, 13, false))).toEqual([12]);
    expect(plannerSlots("legacy invalid value")).toEqual([]);
    let full = "";
    for (let slot = 0; slot < 42; slot++) full = changePlannerSlot(full, 0, slot, true);
    expect(full.length).toBeLessThanOrEqual(200);
    expect(plannerSlots(full)).toHaveLength(42);
  });
  it("overlays a story booking only for the exact reply, date and period", () => {
    const saved = changePlannerSlot("", -3, 6, true);
    expect(reservedPlannerActivity(planner, 2, 0, { bookingDay: 2, reply: 1 })).toEqual(appointment);
    expect(reservedPlannerActivity(planner, 2, 1, { bookingDay: 2, reply: 1 })).toBeUndefined();
    expect(reservedPlannerActivity(planner, 3, 0, { bookingDay: 2, reply: 1 })).toBeUndefined();
    expect(reservedPlannerActivity(planner, 2, 0, { bookingDay: 2, reply: 0 })).toBeUndefined();
    expect(plannerSlots(saved)).toContain(6);
  });
  it("replaces one opening activity, retaining other days and the following week", () => {
    const rest={optionId:"sleep",name:"休息",variable:"plan_sleep"};
    const config={...planner,activities:[shift,rest]};
    const date="2026-04-30";
    const base=ensurePlannerVariables(createProjectTemplate("班表","018f08d8-71a1-7bc2-a627-2f4a843ee583"),config);
    const first=applyPlannerOpeningEdits(base,config,date,{0:"work",1:"work",15:"sleep"});
    const edited=applyPlannerOpeningEdits(first,config,date,{0:"sleep",1:""});
    const slots=(id:string)=>plannerSlots(edited.variables.variables.find(v=>v.id===id)?.defaultValue);
    expect(slots("plan_work")).toEqual([]);
    expect(slots("plan_sleep")).toEqual([0,15]);
    expect(plannerSlots(first.variables.variables.find(v=>v.id==="plan_work")?.defaultValue)).toEqual([0,1]);
    expect(()=>ensurePlannerVariables(base,{...config,playback:{stats:[{variable:"plan_work",label:"数值"}]}})).toThrow();
  });
  it("validates an author’s playback attributes and available periods", () => {
    const stats = [{ variable: "stamina", label: "精力" }];
    const activity = { ...shift, pauseBefore: true, allowedPeriods: [0, 1] };
    expect(validActivityPlanner({ ...planner, playback: { stats }, activities: [activity] })).toBe(true);
    expect(validActivityPlanner({ ...planner, playback: { stats: [...stats, ...stats] } })).toBe(false);
    for (const allowedPeriods of [[], [0, 0], [-1], [3]]) {
      expect(validActivityPlanner({ ...planner, activities: [{ ...activity, allowedPeriods }] })).toBe(false);
    }
  });
  it("rejects overlapping periods and shared storage for independent activities", () => {
    expect(validActivityPlanner(planner)).toBe(true);
    expect(validActivityPlanner({ ...planner, periods: [...defaultPlannerPeriods.slice(0, 2), { name: "晚", start: 12 }] })).toBe(false);
    expect(validActivityPlanner({ ...planner, activities: [shift, { ...appointment, variable: shift.variable }] })).toBe(false);
  });
});

describe("day routines in the player planner", () => {
  const shop = {optionId:"shop", variable:"plan_shop", name:"采购", allowedPeriods:[1]};
  const routine = {name:"早班", slots:["work","shop",""]};
  const board:ActivityPlanner = {...planner, activities:[shift,appointment,shop], routines:[routine]};
  it("validates names, slot counts, period restrictions and scripted appointments", () => {
    expect(validActivityPlanner(board)).toBe(true);
    for (const slots of [["","",""],["office","",""],["shop","",""],["work"],["gone","",""]]) {
      expect(validActivityPlanner({...board,routines:[{...routine,slots}]})).toBe(false);
    }
    expect(validActivityPlanner({...board,routines:[routine,{...routine,name:" 早班 "}]})).toBe(false);
  });
  it("skips past periods, appointments and closures, and preserves all existing plans by default", () => {
    const values = {bookingDay:1, reply:1, plan_work:changePlannerSlot("",-3,7,true)};
    const preview = (replace:boolean)=>previewPlannerRoutine(board,routine,[0,1,2,2],1,replace,values,(_,slot)=>slot===4);
    expect(preview(false)).toMatchObject({occupied:1, protectedCount:3, edits:[{slot:1},{slot:6}]});
    const changed = preview(true);
    expect(changed.edits).toMatchObject([{slot:1},{slot:6},{slot:7,previous:shift,assigned:shop}]);
    const actions=plannerEditsToActions(changed.edits,values,-3);
    expect(actions).toHaveLength(2);
    const after=Object.fromEntries(actions.map(a=>[a.variableId,a.value]));
    expect(plannerSlots(after.plan_shop)).toEqual([1,7]);
    expect(plannerSlots(after.plan_work)).toEqual([6]);
    const reverse=changed.edits.map(({slot,previous,assigned})=>({slot,assigned:previous,previous:assigned}));
    const restored=plannerEditsToActions(reverse,after,-3);
    expect(Object.fromEntries(restored.map(a=>[a.variableId,a.value]))).toEqual({plan_shop:"",plan_work:values.plan_work});
  });
  it("retains next-week cells and leaves an omitted period alone when replacing", () => {
    const stored = changePlannerSlot("",0,2,true);
    const values = {plan_work:stored};
    const plan=previewPlannerRoutine(board,routine,[0,6,7,13],0,true,values,()=>false);
    const actions=plannerEditsToActions(plan.edits,values,0);
    expect(plannerSlots(actions.find(a=>a.variableId==="plan_work")?.value)).toEqual([0,2,18,21,39]);
  });
});
