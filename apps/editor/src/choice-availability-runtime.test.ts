import { mkdirSync,writeFileSync } from "node:fs";
import { expect,it } from "vitest";
import { compileProject } from "@world-studio/project-compiler";
import { exportProjectZip,importProjectZip,loadProject,saveProject } from "@world-studio/project-domain";
import { createPlayerCore,startPlayerCore,selectPlayerCoreChoice,createPlayerCoreSnapshotV1,applyPlayerCoreLayoutVariablesV1,backPlayerCore,createPlayerCoreSessionSaveV1,loadPlayerCoreSessionSaveV1 } from "@world-studio/player-core";
import { runRuntime,validateRuntimeStateV1 } from "@world-studio/runtime";
import { buildStoryLanguageIndex,formatStory,parseStory,projectStoryScene,renameStorySymbol,choiceAvailabilityMetadata } from "@world-studio/story-language";
import { conditionalProject,choiceAvailabilityFixture } from "./choice-availability-fixture";
import { canonicalSceneSource,projectCanonicalWithStory } from "./canonical-project-adapter";
import { choiceDraft,choiceEditOperations,type ChoiceStatement } from "./choice-edit";
import { createStudioSessionFromCanonical,reduceStudioSession } from "./studio-session";
import { duplicateSequencePlan } from "./sequence-editor-model";


it("round-trips quoted metadata, keeps unknown source metadata, validates booleans and renames only references",()=>{
  const base=conditionalProject(),scene=base.scenes[0]!,source=canonicalSceneSource(scene,base.scripts.garden!),document=parseStory(source),projection=projectStoryScene(parseStory(formatStory(document)));
  expect(document.diagnostics).toEqual([]);expect(projection.ok).toBe(true);if(!projection.ok)throw Error("projection");expect(projection.scene.statements[0]).toEqual(base.scripts.garden!.statements[0]);
  const tricky=`scene "A" @id(a)\nchoice "Pick" @id(c)\n "A" -> a${choiceAvailabilityMetadata({enabledWhen:'route == "affection"',disabledReason:'先收下 @id(fake) 的信 (完成)'})} @id(o) @custom(keep)\n`;
  const parsed=parseStory(tricky);expect(parsed.diagnostics).toEqual([]);expect(parsed.nodes[2]).toMatchObject({id:"o",trailingMetadata:"@custom(keep)",disabledReason:'先收下 @id(fake) 的信 (完成)'});
  const renamed=renameStorySymbol(tricky,"variable","route","path");expect(renamed.source).toContain('path == \\"affection\\"');expect(renamed.source).toContain('@custom(keep)');
  expect(parseStory(tricky.replace('"enabledWhen":','"unknown":')).diagnostics.some(item=>item.severity==="error")).toBe(true);
  const index=buildStoryLanguageIndex(document,{variables:[{id:"affection",type:"number"},{id:"letter",type:"boolean"}],characters:[],assets:[]});expect(index.references.filter(item=>item.kind==="variable").map(item=>item.name)).toEqual(["letter","affection"]);
  const wrong={...base,scripts:{...base.scripts,garden:{...base.scripts.garden!,statements:[{...base.scripts.garden!.statements[0]!,options:[{id:"bad",label:"Bad",targetSceneId:"option_end",enabledWhen:"affection + 1"}]}]}}};expect(compileProject(wrong,"release").diagnostics.some(item=>item.code==="TYPE_MISMATCH")).toBe(true);
});
it("edits, reorders, duplicates, clears and saves conditions as one undoable source transaction",()=>{
  const project=conditionalProject(),session=createStudioSessionFromCanonical(project),choice=session.project.scenes[0]!.statements[0] as ChoiceStatement,draft={...choiceDraft(choice),options:[choice.options[1]!,choice.options[0]!,choice.options[2]!]};
  const edited=reduceStudioSession(session,{type:"p0-batch",commandId:"conditions",operations:choiceEditOperations(choice,draft,project.scenes.map(scene=>scene.id))});expect(edited.notice.tone).not.toBe("error");expect(edited.project.scenes[0]!.statements[0]).toEqual({...choice,...draft});expect(reduceStudioSession(edited,{type:"undo"}).project).toEqual(session.project);
  let serial=0;expect(duplicateSequencePlan(choice,choice.id,prefix=>`${prefix}_${++serial}`).filter(item=>item.node.kind==="choice-option")[1]!.node).toMatchObject({enabledWhen:"affection >= 3",disabledReason:"好感度达到 3 后解锁"});
  const cleared=reduceStudioSession(session,{type:"p0-batch",commandId:"clear",operations:choiceEditOperations(choice,{...choiceDraft(choice),options:choice.options.map(({visibleWhen:_v,enabledWhen:_e,disabledReason:_r,...option})=>option)},project.scenes.map(scene=>scene.id))});
  const saved=loadProject(saveProject(projectCanonicalWithStory(project,cleared.project)));expect(saved.scripts.garden!.statements[0]!.options).toEqual(choice.options.map(({visibleWhen:_v,enabledWhen:_e,disabledReason:_r,...option})=>option));
  expect(loadProject(importProjectZip(exportProjectZip(saveProject(project)))).scripts).toEqual(project.scripts);
});
it("filters hidden options, locks by runtime conditions, rejects forged selection and refreshes after variable actions",()=>{
  const project=conditionalProject(),state=startPlayerCore(createPlayerCore(project),project);expect(state.status,JSON.stringify(state.diagnostics)).toBe("waiting-choice");
  expect(state.runtimeState!.pendingChoice!.options).toMatchObject([{optionId:"take_right",disabled:true,sourceIndex:1},{optionId:"wait_reply",sourceIndex:2}]);expect(selectPlayerCoreChoice(state,"take_right")).toBe(state);
  const pending=state.runtimeState!.pendingChoice!,input={schemaVersion:1 as const,kind:"choiceSelected" as const,inputId:"forged",executionId:state.runtimeState!.executionId,expectedStateRevision:state.runtimeState!.stateRevision,logicalSequence:pending.logicalSequence,requestId:pending.requestId,instructionId:pending.instructionId,optionId:"take_right"};expect(runRuntime(state.artifacts!.story,state.runtimeState!,{input}).diagnostics[0]!.code).toBe("RUNTIME_CHOICE_MISMATCH");
  expect(validateRuntimeStateV1(state.artifacts!.story,{...state.runtimeState!,pendingChoice:{...pending,options:pending.options.map(option=>({...option,disabled:false}))}})).not.toEqual([]);
  const changed=applyPlayerCoreLayoutVariablesV1(state,{then:"none",operations:[{variableId:"affection",operation:"set",value:4},{variableId:"letter",operation:"set",value:true}]},project.variables.variables);if(!changed.ok)throw Error(changed.message);
  expect(createPlayerCoreSnapshotV1(changed.state).presentation).toMatchObject({kind:"choice",options:[{optionId:"take_left"},{optionId:"take_right"},{optionId:"wait_reply"}]});expect(changed.state.runtimeState!.pendingChoice!.options.some(option=>option.disabled)).toBe(false);expect(backPlayerCore(changed.state).runtimeState!.pendingChoice!.options[0]!.disabled).toBe(true);
  const saved=createPlayerCoreSessionSaveV1(changed.state);if(!saved.ok)throw Error(JSON.stringify(saved.diagnostics));const loaded=loadPlayerCoreSessionSaveV1(createPlayerCore(project),saved.serialized);expect(loaded.ok,JSON.stringify(loaded)).toBe(true);if(!loaded.ok)throw Error("load");expect(selectPlayerCoreChoice(loaded.state,"take_right").status).toBe("ended");
});
it("saves and reopens an entirely hidden branch and exports a silent standard GUI fixture",()=>{
  const base=conditionalProject(),script=base.scripts.garden!,project={...base,scripts:{...base.scripts,garden:{...script,statements:[{...script.statements[0]!,options:[{id:"hide",label:"隐藏",targetSceneId:"option_end",visibleWhen:"false"}]}]}}};
  const state=startPlayerCore(createPlayerCore(project),project);expect(state.status).toBe("waiting-choice");expect(state.runtimeState!.pendingChoice!.options).toEqual([]);const saved=createPlayerCoreSessionSaveV1(state);expect(saved.ok,JSON.stringify(saved)).toBe(true);if(!saved.ok)throw Error("save");expect(loadPlayerCoreSessionSaveV1(createPlayerCore(project),saved.serialized).ok).toBe(true);
  mkdirSync("evidence/web-choice-availability",{recursive:true});writeFileSync("evidence/web-choice-availability/condition-project.zip",exportProjectZip(saveProject(choiceAvailabilityFixture())));
});
