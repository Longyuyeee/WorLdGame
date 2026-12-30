import { describe, expect, it } from "vitest";
import { activitySummaryRows, activitySummaryProblem, supportsActivitySummary, type ActivitySummary } from "./activity-board";
import { createProjectTemplate } from "./project-lifecycle";
import { isItemBookAppearance, resolveItemBookAppearance } from "./item-book-appearance";

const summary: ActivitySummary = {title:"明日预告",tomorrow:true,rows:[
  {label:"货架",variable:"remaining",next:"supply",unit:"卷"},
  {label:"收件",variable:"request",when:{match:"all",rules:[{variableId:"remaining",operator:"gt",value:0}]}}
]};

describe("activity summaries",()=>{
  it("shows only changed comparisons and currently available rows without running a choice",()=>{
    const values = Object.freeze({remaining:0,supply:1,request:"票纸"});
    expect(activitySummaryRows(summary,values)).toEqual([{label:"货架",current:0,next:1,unit:"卷"}]);
    const rows = activitySummaryRows(summary,{...values,remaining:1});
    expect(rows.map(r=>r.current)).toEqual([1,"票纸"]);
    expect(rows[0]?.next).toBeUndefined();
    expect(activitySummaryRows(summary,{})).toEqual([]);
  });
  it("recomputes fixed and price-linked goals from each snapshot",()=>{
    const goals: ActivitySummary = {title:"交班进度",rows:[
      {label:"预算",variable:"cash",target:"price"},{label:"已备",variable:"stock",target:1}
    ]};
    const values = Object.freeze({cash:8,price:8,stock:0});
    expect(activitySummaryRows(goals,values)).toMatchObject([{target:8,met:true},{target:1,met:false}]);
    expect(activitySummaryRows(goals,{...values,price:10,stock:2})).toMatchObject([{met:false},{met:true}]);
    for (const snapshot of [{cash:8},{...values,price:0},{...values,price:"8"}]) {
      expect(activitySummaryRows(goals,snapshot)[0]).not.toHaveProperty("target");
    }
  });
  it("checks variable types, row count, conditions and supported layouts",()=>{
    const base=createProjectTemplate("交班","018f08d8-71a1-7bc2-a627-2f4a843ee583");
    const project={...base,variables:{...base.variables,variables:[
      {id:"remaining",type:"number"},{id:"supply",type:"number"},{id:"request",type:"string"}
    ]}};
    const problem=(rows:unknown[])=>activitySummaryProblem(project,{...summary,rows});
    expect(problem(summary.rows)).toBe("");
    const goal={label:"库存",variable:"remaining",target:"supply"};
    expect(problem([goal])).toBe("");
    expect(problem([{...goal,target:1}])).toBe("");
    for (const target of [0,-1,Infinity,"request","unknown"]) expect(problem([{...goal,target}])).toContain("目标");
    expect(problem([{...goal,variable:"request"}])).toContain("数值型");
    expect(problem([{...goal,next:"supply"}])).toContain("对照值");
    expect(activitySummaryProblem(project,{...summary,ticket:"  "})).toContain("票面");
    expect(activitySummaryProblem(project,{...summary,ticket:"目的地 {request}"})).toBe("");
    expect(problem([{...summary.rows[0],next:"request"}])).toContain("对照值");
    expect(problem([{...summary.rows[1],when:{}}])).toContain("显示条件");
    expect(problem([null])).toContain("名称");
    expect(problem(Array(7).fill(summary.rows[0]))).toContain("6");
    expect(supportsActivitySummary({layout:"counter",scenePanel:"left",pageSize:4})).toBe(false);
    expect(supportsActivitySummary({layout:"journal",scenePanel:"right"})).toBe(true);
  });
});
it("keeps retries opt-in with independent command and project preferences",()=>{
  expect(resolveItemBookAppearance().retryMode).toBe("off");
  expect(isItemBookAppearance({retryMode:"always"})).toBe(false);
  const book = {retryMode:"reject",words:{retry:"换件证物"}} as const;
  expect(isItemBookAppearance(book)).toBe(true);
  expect(resolveItemBookAppearance(book,{retryMode:"off"})).toMatchObject({retryMode:"off",words:{retry:"换件证物"}});
});
