import {expect,it} from "vitest";
import {createProjectTemplate} from "./project-lifecycle";
import {applyStageQuestion,readStageQuestionLayout} from "./stage-question";
import {applyNarrationCard,readNarrationCard} from "./narration-card";

function sample(){
  const base=createProjectTemplate("夜班","018f08d8-71a1-7bc2-a627-2f4a843ee583");
  const sceneId=base.manifest.entrySceneId;
  const script=base.scripts[sceneId]!;
  const options=["answer","ignore"].map(id=>({id,label:id,targetSceneId:sceneId}));
  const statements=[{kind:"choice",id:"ring",prompt:"来电",options},{kind:"narration",id:"line",text:"开班了。",textId:"speech"}] as const;
  const project={...base,scripts:{...base.scripts,[sceneId]:{...script,statements}}};
  return {project,scope:{sceneId,choiceId:"ring"},call:{answer:"answer",decline:"ignore",accent:"#b55550",photoZoom:1.8,delayMs:800}};
}

it("uses the same contact for ringing and dialogue and falls back after a source is removed",()=>{
  const {project,scope,call}=sample();
  const ring=applyStageQuestion(project,scope,"",{speaker:"",call});
  const compact=applyStageQuestion(ring,scope,"",{speaker:"",call:{...call,compact:true}});
  expect(readStageQuestionLayout(compact,scope)?.call).toEqual({...call,compact:true});
  const card={placement:"phone" as const,backdrop:"scene" as const,ink:"#202024",phoneSource:scope};
  const linked=applyNarrationCard(ring,scope.sceneId,"speech",card);
  expect(readStageQuestionLayout(linked,scope)?.call).toEqual(call);
  expect(readNarrationCard(linked,scope.sceneId,"speech")).toEqual(card);
  const removed=applyStageQuestion(linked,scope,undefined);
  expect(readNarrationCard(removed,scope.sceneId,"speech")).toBeUndefined();
  expect(()=>applyNarrationCard(removed,scope.sceneId,"speech",card)).toThrow();
});

it("requires two distinct existing routes and finite, bounded timing and framing",()=>{
  const {project,scope,call}=sample();
  for(const patch of [{answer:"ignore"},{answer:"missing"},{delayMs:-1},{delayMs:10001},{photoZoom:NaN},{photoZoom:4}]){
    expect(()=>applyStageQuestion(project,scope,"",{speaker:"",call:{...call,...patch}})).toThrow();
  }
  const ordinary=applyStageQuestion(project,scope,"",{speaker:"",align:"right"});
  expect(readStageQuestionLayout(ordinary,scope)).toEqual({speaker:"",align:"right"});
});
