import {applyWebPlayerAppearance,createProjectTemplate,readWebPlayerAppearance} from "@world-studio/project-domain";
import {readingFeedbackEnsembleFixture} from "./reading-feedback-ensemble-fixture";
import {READING_ENSEMBLE_STARTS,applyReadingEnsemblePreset,captureReadingEnsemble} from "./reading-ensemble";
export function readingTextEnsembleFixture(){
 const base=readingFeedbackEnsembleFixture(),identity=createProjectTemplate("N591 正文联动编辑验收","reading-text-591"),appearance=readWebPlayerAppearance(base)!,skin=applyReadingEnsemblePreset(appearance.skin!,READING_ENSEMBLE_STARTS[0]!,["dialogue","name","indicator"],["emphasis"]);
 const text={appearance:{normal:{color:"#f1e8ff"}},typography:{shadow:{x:0,y:2,blur:6,color:"#090b18",opacity:70}},reveal:{effect:"typewriter" as const,interval:40,duration:220,rhythm:{comma:100,sentence:240,newline:300}}};
 return applyWebPlayerAppearance({...base,manifest:{...base.manifest,projectId:identity.manifest.projectId,title:identity.manifest.title}},{...appearance,skin:{...skin,readingObjects:{...skin.readingObjects,text},readingEnsemblePresets:[captureReadingEnsemble(skin,["name"],["entrance","exit"],"readingensemble_existing","原姓名开合")]}});
}
