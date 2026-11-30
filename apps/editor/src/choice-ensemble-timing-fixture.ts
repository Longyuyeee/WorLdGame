import { applyWebPlayerAppearance,createProjectTemplate,defaultWebLayoutMotionCue,readWebPlayerAppearance } from "@world-studio/project-domain";
import { applyEnsembleStages,choiceEnsembleMembers } from "./choice-ensemble";
import { choiceEffectBranches } from "./choice-option-effects";
import { choiceEnsembleFixture } from "./choice-ensemble-fixture";
export function timingFixture(){
  const base=choiceEnsembleFixture(),identity=createProjectTemplate("N588 共同演出时间图验收","choice-ensemble-timing-588"),project={...base,manifest:{...base.manifest,projectId:identity.manifest.projectId,title:identity.manifest.title}},branch=choiceEffectBranches(project)[0]!,members=choiceEnsembleMembers(branch),chosen=[members[0]!,members[3]!,members[4]!],keys=chosen.map(member=>member.key);
  const skin=applyEnsembleStages(readWebPlayerAppearance(project)!.skin!,branch,chosen.flatMap((member,index)=>(["entrance","exit"] as const).map(phase=>({member,phase,cue:{...defaultWebLayoutMotionCue(phase,phase==="entrance"?"fade":"fade-out"),duration:[400,600,350][index]!,delay:phase==="entrance"?[200,800,1500][index]!:index*300}}))));
  return {project:applyWebPlayerAppearance(project,{...readWebPlayerAppearance(project)!,skin}),skin,branch,members,chosen,keys};
}
