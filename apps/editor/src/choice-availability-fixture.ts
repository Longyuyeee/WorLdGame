import { createProjectTemplate, type CanonicalProject } from "@world-studio/project-domain";
import { choiceOptionProject } from "./choice-option-test-fixture";
export function choiceAvailabilityFixture():CanonicalProject {
  const base=choiceOptionProject(),identity=createProjectTemplate("N586 选项条件创作验收","choice-availability-586");
  return {...base,manifest:{...base.manifest,projectId:identity.manifest.projectId,title:identity.manifest.title},variables:{schemaVersion:1,variables:[
    {id:"affection",name:"好感度",type:"number",defaultValue:0,scope:"story"},
    {id:"letter",name:"收到来信",type:"boolean",defaultValue:false,scope:"story"},
    {id:"route",name:"约定路线",type:"string",defaultValue:"庭院",scope:"story"}
  ]}};
}

export function conditionalProject():CanonicalProject {
  const base=choiceAvailabilityFixture(),script=base.scripts.garden!,choice=script.statements[0]!;
  return {...base,scripts:{...base.scripts,garden:{...script,statements:[{...choice,options:[{id:"take_left",label:"留在庭院读完来信",targetSceneId:"option_end",visibleWhen:"letter"},{id:"take_right",label:"去车站迎接来信的人",targetSceneId:"option_end",enabledWhen:"affection >= 3",disabledReason:"好感度达到 3 后解锁"},{id:"wait_reply",label:"再等一封回信",targetSceneId:"option_end"}]}]}}};
}
