import { mkdirSync,writeFileSync } from "node:fs";
import { expect,it } from "vitest";
import { applyWebPlayerAppearance,defaultWebLayoutMotionCue as cue,isWebChoiceBranchMotions,isWebChoiceEnsemblePresets,isWebPlayerSkin,exportProjectZip,importProjectZip,loadProject,readWebPlayerAppearance,saveProject,webLayoutMotionSchedule } from "@world-studio/project-domain";
import { applyEnsemblePreset,applyEnsembleStages,arrangeEnsemble,captureEnsemble,choiceEnsembleMembers,ensembleCue,ensembleSoftStart,ensembleTrackKey,moveEnsembleCue,previewEnsembleSkin } from "./choice-ensemble";
import { choiceEffectBranches } from "./choice-option-effects";
import { choiceEnsembleFixture } from "./choice-ensemble-fixture";
const setup=()=>{const project=choiceEnsembleFixture(),skin=readWebPlayerAppearance(project)!.skin!,branches=choiceEffectBranches(project),branch=branches[0]!,members=choiceEnsembleMembers(branch);return {project,skin,branch,branches,members};};
it("moves complete parallel/sequence compositions while preserving disabled effects and relative timing",()=>{
  const base=cue("entrance","fade"),parallel={...base,mode:"parallel" as const,effectId:"effect_1",effectName:"淡入",effectEnabled:true,delay:100,effects:[{...base,id:"effect_2",name:"移动",enabled:true,delay:300},{...base,id:"effect_3",name:"关闭",enabled:false,delay:10}]};
  const moved=moveEnsembleCue(parallel,"entrance",20);expect(webLayoutMotionSchedule(moved,"entrance").map(row=>row.start)).toEqual([20,220,null]);expect(moved.effects![1]!.delay).toBe(10);expect(parallel.delay).toBe(100);
  const sequence=moveEnsembleCue({...parallel,mode:"sequence",effectEnabled:false},"entrance",80);expect(sequence.delay).toBe(100);expect(sequence.effects![0]!.delay).toBe(80);expect(sequence.effects![1]!.delay).toBe(10);
});
it("arranges native members atomically without global stagger, preserves other stages and scopes the prompt",()=>{
  const {skin,branch,members,branches}=setup(),chosen=[members[0]!,members[3]!,members[4]!];
  let next=applyEnsembleStages(skin,branch,chosen.flatMap(member=>(["entrance","exit"] as const).map(phase=>({member,phase,cue:{...ensembleSoftStart(phase,member,"soft"),duration:400}}))));
  const click=next.readingObjects!.choice!.feedback!.click,state=next.readingObjects!.choiceNumber!.choiceStateMotion;
  next=arrangeEnsemble(next,branch,chosen,"entrance","sequence",100,50);expect(chosen.map(member=>ensembleCue(next,branch,member,"entrance")!.delay)).toEqual([100,550,1000]);expect(next.readingObjects!.choice!.choiceOptionMotions![0]!.absoluteEntrance).toBe(true);expect(next.readingObjects!.choiceNumber!.choiceOptionMotions![0]!.absoluteEntrance).toBe(true);
  expect(next.readingObjects!.choice!.feedback!.click).toEqual(click);expect(next.readingObjects!.choiceNumber!.choiceStateMotion).toEqual(state);expect(ensembleCue(next,branches[1]!,choiceEnsembleMembers(branches[1]!)[0]!,"entrance")).toBeUndefined();expect(ensembleCue(next,branch,chosen[1]!,"exit")!.duration).toBe(400);
  const before=JSON.stringify(next);expect(()=>arrangeEnsemble(next,branch,chosen,"entrance","sequence",4500,100)).toThrow("5000");expect(JSON.stringify(next)).toBe(before);
  const off={...cue("entrance","fade"),mode:"sequence" as const,effectId:"effect_1",effectName:"暂不播放",effectEnabled:false,effects:[]};
  const withOff=applyEnsembleStages(next,branch,[{member:chosen[0]!,phase:"entrance",cue:off}]);
  const arranged=arrangeEnsemble(withOff,branch,chosen,"entrance","sequence",500,100);expect(ensembleCue(arranged,branch,chosen[1]!,"entrance")!.delay).toBe(500);
  expect(applyEnsembleStages(skin,branch,[{member:members[0]!,phase:"entrance",cue:undefined}])).toBe(skin);
});
it("captures identity-free roles, maps a partial phase to another branch and rejects missing or duplicate destinations",()=>{
  const {project,skin,branch,branches,members}=setup(),chosen=[members[0]!,members[1]!,members[2]!],authored=applyEnsembleStages(skin,branch,chosen.map(member=>({member,phase:"entrance",cue:{...cue("entrance","rise"),duration:800,delay:100}}))),preset=captureEnsemble(authored,branch,chosen,["entrance"],"choiceensemble_test","来信出现");
  expect(isWebChoiceEnsemblePresets([preset])).toBe(true);expect(JSON.stringify(preset)).not.toMatch(/garden|take_left|choiceId|optionId/);const destination=branches[1]!,targets=choiceEnsembleMembers(destination),mapping=Object.fromEntries(preset.tracks.map(track=>[ensembleTrackKey(track),targets.find(member=>member.target===track.target && member.slot===track.slot)?.key ?? ""]));
  const next=applyEnsemblePreset(authored,destination,preset,mapping,["entrance"]);expect(ensembleCue(next,destination,targets[1]!,"entrance")!.duration).toBe(800);expect(next.readingObjects!.choice!.feedback!.exit).toEqual(skin.readingObjects!.choice!.feedback!.exit);expect(()=>applyEnsemblePreset(next,destination,preset,{},["entrance"])).toThrow("映射");
  const duplicate={...preset,tracks:[...preset.tracks,{target:"choice" as const,slot:2,phases:{entrance:null}}]};expect(()=>applyEnsemblePreset(next,destination,duplicate,{...mapping,'["choice",2]':targets[1]!.key},["entrance"])).toThrow("同一对象");
  const saved=applyWebPlayerAppearance(project,{...readWebPlayerAppearance(project)!,skin:{...next,choiceEnsemblePresets:[preset]}});expect(readWebPlayerAppearance(loadProject(importProjectZip(exportProjectZip(saveProject(saved)))))!.skin!.choiceEnsemblePresets).toEqual([preset]);expect(isWebPlayerSkin(previewEnsembleSkin(next))).toBe(true);
});
it("strictly validates branch overrides and portable preset boundaries and emits a silent standard GUI fixture",()=>{
  const {project}=setup(),phases={entrance:cue("entrance","fade")},row={sceneId:"garden",choiceId:"garden_choice",phases};expect(isWebChoiceBranchMotions([row])).toBe(true);for(const value of [[row,row],[{...row,phases:{click:cue("click","press")}}],[{...row,phases:{entrance:{...phases.entrance,delay:5000}}}],[{...row,optionId:"bad"}]])expect(isWebChoiceBranchMotions(value)).toBe(false);
  const preset={id:"choiceensemble_x",name:"搭配",tracks:[{target:"choice" as const,slot:1,phases}]};for(const value of [[{...preset,sceneId:"bad"}],[{...preset,tracks:[{target:"choicePrompt",slot:1,phases}]}],[{...preset,tracks:[{target:"choice",slot:0,phases}]}],Array.from({length:33},(_,i)=>({...preset,id:`choiceensemble_${i}`}))])expect(isWebChoiceEnsemblePresets(value)).toBe(false);
  mkdirSync("evidence/web-choice-ensemble",{recursive:true});writeFileSync("evidence/web-choice-ensemble/ensemble-project.zip",exportProjectZip(saveProject(project)));writeFileSync("evidence/web-choice-ensemble/skin-before.json",JSON.stringify(readWebPlayerAppearance(project),null,2));
});
