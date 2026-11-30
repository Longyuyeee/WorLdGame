import {applyWebPlayerAppearance,createProjectTemplate,readWebPlayerAppearance} from "@world-studio/project-domain";
import {readingTextEnsembleFixture} from "./reading-text-ensemble-fixture";
import {setReadingLineValue} from "./reading-line-performance";
export function readingLineFixture(){const base=readingTextEnsembleFixture(),identity=createProjectTemplate("N592 本句正文与反馈验收","reading-line-592"),appearance=readWebPlayerAppearance(base)!,skin=setReadingLineValue(appearance.skin!,{sceneId:base.manifest.entrySceneId,textId:"letter_3"},{text:{textMotion:{effect:"wave",amplitude:2,period:1800,stagger:50}}});return applyWebPlayerAppearance({...base,manifest:{...base.manifest,projectId:identity.manifest.projectId,title:identity.manifest.title}},{...appearance,skin});}
export const readingLineScope=(project:ReturnType<typeof readingLineFixture>)=>({sceneId:project.manifest.entrySceneId,textId:"letter_2"});
