import { createProjectTemplate } from "@world-studio/project-domain";
import { readingEnsembleFixture } from "./reading-ensemble-fixture";
export function readingFeedbackEnsembleFixture(){const base=readingEnsembleFixture(),identity=createProjectTemplate("N590 阅读事件反馈验收","reading-feedback-590");return {...base,manifest:{...base.manifest,projectId:identity.manifest.projectId,title:identity.manifest.title}};}
