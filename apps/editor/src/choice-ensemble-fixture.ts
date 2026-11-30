import { applyWebPlayerAppearance,createProjectTemplate,defaultWebLayoutMotionCue as cue,readWebPlayerAppearance,type CanonicalProject } from "@world-studio/project-domain";
import { choiceOptionProject } from "./choice-option-test-fixture";
export function choiceEnsembleFixture():CanonicalProject {
  const base=choiceOptionProject(),appearance=readWebPlayerAppearance(base)!,identity=createProjectTemplate("N587 多对象共同演出验收","choice-ensemble-587");
  return applyWebPlayerAppearance({...base,manifest:{...base.manifest,projectId:identity.manifest.projectId,title:identity.manifest.title}},{...appearance,skin:{...appearance.skin!,readingObjects:{...appearance.skin!.readingObjects,choice:{entrance:"fade",stagger:{enabled:true,delay:100,order:"forward"},feedback:{click:cue("click","press"),exit:cue("exit","fade-out")}},choicePrompt:{entrance:"none",prompt:{visible:true}},choiceNumber:{...appearance.skin!.readingObjects!.choiceNumber!,stagger:{enabled:true,delay:80,order:"forward"}}}}});
}
