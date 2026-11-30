import { expect, it } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { inspectDirectiveArguments } from "@world-studio/story-language";
import { createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { BUILTIN_MOTION_PRESETS, effectiveCharacterMotion, exportMotionPreset, importMotionPreset, lineCharacterMotionReset, motionApplication, motionPreviewProject } from "./motion-presets";

function setup() {
  const base=createProjectTemplate("人物演出", "018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=base.manifest.entrySceneId;
  const project={...base,assets:{...base.assets,assets:[{assetId:"actor",kind:"character"},{assetId:"smile",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[
    {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=32 y=95 scale=0.8 rotation=4 anchorX=0.4 anchorY=0.9 z=2 motion=breathe motionLoop=true"},
    {id:"line",kind:"narration",textId:"words",text:"这一句"},{id:"next",kind:"narration",textId:"next_words",text:"下一句"},{id:"end",kind:"end",endingName:"完成"}
  ]}}};
  let session=createStudioSessionFromCanonical(project),serial=0;
  const create=(prefix:string)=>`${prefix}_${++serial}`;
  const rows=()=>session.project.scenes[0]!.statements;
  const apply=(name:string,scope:"line"|"hold",assetId?:string)=>{
    const before=session,operations=motionApplication(rows(),"line",BUILTIN_MOTION_PRESETS.find(p=>p.name===name)!,"main",create,sceneId,{scope,...(assetId?{assetId}:{})});
    session=reduceStudioSession(session,{type:"p0-batch",commandId:create("apply"),operations});
    expect(reduceStudioSession(session,{type:"undo"}).project).toEqual(before.project);
    return operations;
  };
  return {project,sceneId,rows,apply,create};
}
it("changes expression at the same geometry and restores the previous picture and loop after one line",()=>{
  const s=setup();s.apply("紧张轻颤","line","smile");
  const cue=s.rows().find(row=>row.id.startsWith("motion_cue_"))!;
  if(cue.kind!=="direction")throw Error("cue expected");
  expect(inspectDirectiveArguments(cue.summary).parameters).toMatchObject({asset:"smile",slot:"main",x:"32",scale:"0.8",rotation:"4",anchorX:"0.4",motion:"shake"});
  const reset=lineCharacterMotionReset(s.rows(),"line","main")!;
  expect(inspectDirectiveArguments(reset.summary).parameters).toMatchObject({asset:"actor",x:"32",motion:"breathe",motionLoop:"true"});
  expect(effectiveCharacterMotion(s.rows(),"next","main")).toMatchObject({kind:"breathe",loop:true});
  s.apply("轻轻点头","line");
  expect(s.rows().filter(row=>row.id.startsWith("motion_reset_"))).toHaveLength(1);
  expect(lineCharacterMotionReset(s.rows(),"line","main")).toEqual(reset);
});
it("switches line scope to hold and removes only the actor restoration, retaining the text restoration",()=>{
  const s=setup();s.apply("轻轻摇摆","line");
  const textOps=motionApplication(s.rows(),"line",BUILTIN_MOTION_PRESETS.find(p=>p.name==="文字轻提")!,"",s.create,s.sceneId);
  const interleaved=reduceStudioSession(createStudioSessionFromCanonical({...s.project,scripts:{[s.sceneId]:{schemaVersion:1,sceneId:s.sceneId,statements:JSON.parse(JSON.stringify(s.rows()))}}}),{type:"p0-batch",commandId:"text",operations:textOps});
  const rows=interleaved.project.scenes[0]!.statements;
  const ops=motionApplication(rows,"line",BUILTIN_MOTION_PRESETS.find(p=>p.name==="悬浮起伏")!,"main",s.create,s.sceneId,{scope:"hold"});
  const held=reduceStudioSession(interleaved,{type:"p0-batch",commandId:"hold",operations:ops});
  expect(lineCharacterMotionReset(held.project.scenes[0]!.statements,"line","main")).toBeUndefined();
  expect(held.project.scenes[0]!.statements.filter(row=>row.kind==="direction" && row.command==="textbox" && row.id.startsWith("motion_reset_"))).toHaveLength(1);
  const preview=motionPreviewProject(s.project,rows,"line",motionApplication(rows,"line",BUILTIN_MOTION_PRESETS.find(p=>p.name==="持续呼吸")!,"main",s.create,s.sceneId,{scope:"line"}),"character","main")!;
  expect(compileProject(preview).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
  expect(preview.scripts[s.sceneId]!.statements).toContainEqual(expect.objectContaining({id:"motion_preview_after"}));
});
it("round-trips every new reaction and loop preset and previews its source",()=>{
  const s=setup();
  for(const name of ["持续呼吸","轻轻摇摆","悬浮起伏","紧张轻颤","轻轻点头"]){
    const p=BUILTIN_MOTION_PRESETS.find(p=>p.name===name)!;
    expect(importMotionPreset(exportMotionPreset(p))).toEqual(p);
    const ops=motionApplication(s.rows(),"line",p,"main",s.create,s.sceneId,{scope:"line",assetId:"smile"});
    expect(compileProject(motionPreviewProject(s.project,s.rows(),"line",ops,"character","main")!).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
  }
});
