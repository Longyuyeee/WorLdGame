import { mkdirSync,writeFileSync } from "node:fs";
import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue,exportProjectZip,readWebPlayerAppearance,saveProject,webLayoutMotionSchedule } from "@world-studio/project-domain";
import { applyEnsembleStages,captureEnsemble,ensembleCue } from "./choice-ensemble";
import { alignEnsembleTiming,ensembleShiftBounds,ensembleTimingRows,shiftEnsembleTiming,snapEnsembleTiming } from "./choice-ensemble-timing";
import { timingFixture } from "./choice-ensemble-timing-fixture";

it("moves selected native stages with one clamped delta and preserves other phases, source identities and disabled objects",()=>{
  const {skin,branch,keys,members}=timingFixture(),before=structuredClone(skin),next=shiftEnsembleTiming(skin,branch,"entrance",keys,500),rows=ensembleTimingRows(next,branch,"entrance");
  expect(rows.filter(row=>keys.includes(row.member.key)).map(row=>row.start)).toEqual([700,1300,2000]);expect(skin).toEqual(before);expect(ensembleCue(next,branch,members[3]!,"exit")).toEqual(ensembleCue(skin,branch,members[3]!,"exit"));expect(next.readingObjects!.choiceNumber!.choiceStateMotion).toEqual(skin.readingObjects!.choiceNumber!.choiceStateMotion);expect(next.readingObjects!.choice!.feedback).toEqual(skin.readingObjects!.choice!.feedback);expect(ensembleCue(next,branch,members[1]!,"entrance")).toEqual(ensembleCue(skin,branch,members[1]!,"entrance"));
  expect(ensembleTimingRows(shiftEnsembleTiming(skin,branch,"entrance",keys,-9000),branch,"entrance").filter(row=>keys.includes(row.member.key)).map(row=>row.start)).toEqual([0,600,1300]);expect(ensembleTimingRows(shiftEnsembleTiming(skin,branch,"entrance",keys,9000),branch,"entrance").filter(row=>keys.includes(row.member.key)).map(row=>row.end)).toEqual([3750,4550,5000]);expect(shiftEnsembleTiming(skin,branch,"entrance",keys,0)).toBe(skin);
  const off=applyEnsembleStages(skin,branch,[{member:members[0]!,phase:"entrance",cue:null}]),shifted=shiftEnsembleTiming(off,branch,"entrance",keys,100);expect(ensembleCue(shifted,branch,members[0]!,"entrance")).toBeUndefined();expect(()=>shiftEnsembleTiming(skin,branch,"entrance",["gone"],100)).toThrow("当前分支");
});
it("snaps dragged edges to unselected timing marks, allows exact Alt movements and never breaks shared boundary offsets",()=>{
  const {skin,branch,keys,members}=timingFixture(),rows=ensembleTimingRows(skin,branch,"entrance").map(row=>row.member.key===members[1]!.key?{...row,start:600,end:1000}:row);
  expect(snapEnsembleTiming(rows,keys,members[3]!.key,113,50,1)).toEqual({delta:100});expect(snapEnsembleTiming(rows,keys,members[3]!.key,113,0,100)).toEqual({delta:113});expect(snapEnsembleTiming(rows,keys,members[0]!.key,-198,50,10)).toEqual({delta:-200,guide:0});
  const single=[members[3]!.key];expect(snapEnsembleTiming(rows,single,members[3]!.key,-197,50,5)).toEqual({delta:-200,guide:600});expect(snapEnsembleTiming(rows,keys,members[3]!.key,99999,50,10).delta).toBe(3150);expect(ensembleShiftBounds(rows,keys)).toEqual({min:-200,max:3150});
});
it("aligns starts, ends and following with an explicit reference and atomically rejects impossible alignments",()=>{
  const {skin,branch,keys,members}=timingFixture(),starts=(value:typeof skin)=>ensembleTimingRows(value,branch,"entrance").filter(row=>keys.includes(row.member.key)).map(row=>row.start);
  expect(starts(alignEnsembleTiming(skin,branch,"entrance",keys,members[3]!.key,"start"))).toEqual([800,800,800]);expect(starts(alignEnsembleTiming(skin,branch,"entrance",keys,members[3]!.key,"end"))).toEqual([1000,800,1050]);expect(starts(alignEnsembleTiming(skin,branch,"entrance",keys,members[3]!.key,"after",125))).toEqual([1525,800,1525]);const before=JSON.stringify(skin);expect(()=>alignEnsembleTiming(skin,branch,"entrance",keys,members[1]!.key,"end")).toThrow("0–5000");expect(JSON.stringify(skin)).toBe(before);expect(()=>alignEnsembleTiming(skin,branch,"entrance",keys,members[3]!.key,"after",NaN)).toThrow("整数");
});
it("preserves composition internals in a reusable timing edit and emits a silent normal project for GUI acceptance",()=>{
  const {project,skin,branch,members}=timingFixture(),base=defaultWebLayoutMotionCue("entrance","fade"),composition={...base,delay:100,duration:200,mode:"parallel" as const,effectId:"effect_1",effectName:"淡入",effectEnabled:true,effects:[{...base,id:"effect_2",name:"位移",enabled:true,delay:400,duration:300},{...base,id:"effect_3",name:"关闭",enabled:false,delay:30}]},authored=applyEnsembleStages(skin,branch,[{member:members[3]!,phase:"entrance",cue:composition}]),shifted=shiftEnsembleTiming(authored,branch,"entrance",[members[3]!.key],230),value=ensembleCue(shifted,branch,members[3]!,"entrance")!;
  expect(webLayoutMotionSchedule(value,"entrance").map(row=>row.start)).toEqual([330,630,null]);expect(value.effects![1]!.delay).toBe(30);const captured=captureEnsemble(shifted,branch,[members[3]!],["entrance"],"choiceensemble_timing","时间片段");expect(captured.tracks[0]!.phases.entrance).toEqual(value);expect(JSON.stringify(captured)).not.toMatch(/garden|take_right|optionId/);
  mkdirSync("evidence/web-choice-ensemble-timing",{recursive:true});writeFileSync("evidence/web-choice-ensemble-timing/ensemble-timing-project.zip",exportProjectZip(saveProject(project)));writeFileSync("evidence/web-choice-ensemble-timing/skin-before.json",JSON.stringify(readWebPlayerAppearance(project),null,2));
});
