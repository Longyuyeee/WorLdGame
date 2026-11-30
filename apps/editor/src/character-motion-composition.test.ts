import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { inspectDirectiveArguments, readStoryMotion } from "@world-studio/story-language";
import { createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { BUILTIN_MOTION_PRESETS, exportMotionPreset, importMotionPreset, motionApplication, motionParameters, motionPreviewProject, readMotionPresets, validateMotionPreset, writeMotionPresets } from "./motion-presets";
const compositions=BUILTIN_MOTION_PRESETS.filter(p=>p.motion.composition);
function setup(){
  const p=createProjectTemplate("组合演出","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId;
  const project={...p,assets:{...p.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[
    {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=90 scale=0.8 motion=breathe motionLoop=true motionEnter=fade-in motionEnterDuration=500ms"},
    {id:"line",kind:"narration",textId:"words",text:"一段演出"},{id:"next",kind:"narration",textId:"next_words",text:"下一句"},{id:"end",kind:"end",endingName:"完成"}
  ]}}};
  return {project,session:createStudioSessionFromCanonical(project),sceneId};
}
it.each(compositions)("round-trips and compiles the $name composition",p=>{
  const {project,session,sceneId}=setup(),rows=session.project.scenes[0]!.statements;
  expect(validateMotionPreset(p)).toBe(true);expect(importMotionPreset(exportMotionPreset(p))).toEqual(p);
  expect(readStoryMotion("show","show",motionParameters(p.motion))).toEqual(p.motion);
  expect(readMotionPresets(loadProject(saveProject(writeMotionPresets(project,[p]))))).toEqual([p]);
  const ops=motionApplication(rows,"line",p,"main",prefix=>`${prefix}_combo`,sceneId,{scope:"line"});
  const preview=motionPreviewProject(project,rows,"line",ops,"character","main")!;
  expect(compileProject(preview).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
  const edited=reduceStudioSession(session,{type:"p0-batch",commandId:"combo",operations:ops});
  expect(reduceStudioSession(edited,{type:"undo"}).project).toEqual(session.project);
  const restored=edited.project.scenes[0]!.statements.find(row=>row.id.startsWith("motion_reset_"))!;
  if(restored.kind!=="direction")throw Error("restore expected");
  expect(inspectDirectiveArguments(restored.summary).parameters).toMatchObject({asset:"actor",x:"25",scale:"0.8",motionEnter:"fade-in",motionEnterDuration:"500ms"});
});
it("updates a composition and clears every track when the stop preset is applied",()=>{
  const {project,session,sceneId}=setup();let serial=0;const create=(prefix:string)=>`${prefix}_${++serial}`;
  const first=reduceStudioSession(session,{type:"p0-batch",commandId:"first",operations:motionApplication(session.project.scenes[0]!.statements,"line",compositions[0]!,"main",create,sceneId)});
  const rows=first.project.scenes[0]!.statements,stop=BUILTIN_MOTION_PRESETS.find(p=>p.target==="character"&&p.motion.kind==="none")!;
  const ops=motionApplication(rows,"line",stop,"main",create,sceneId);
  expect(ops).toHaveLength(1);expect(ops[0]).toMatchObject({kind:"update"});
  const stopped=reduceStudioSession(first,{type:"p0-batch",commandId:"stop",operations:ops});
  const cue=stopped.project.scenes[0]!.statements.find(row=>row.id.startsWith("motion_cue_"))!;
  if(cue.kind!=="direction")throw Error("cue expected");
  const params=inspectDirectiveArguments(cue.summary).parameters;expect(params.motion).toBe("none");expect(params.motionEnter).toBeUndefined();expect(params.motionIdleDelay).toBeUndefined();
  expect(compileProject(motionPreviewProject(project,rows,"line",ops,"character","main")!).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
});
it("rejects unknown nested fields, recursive compositions and invalid delays in portable presets",()=>{
  const p=compositions[0]!,c=p.motion.composition!;
  for(const composition of [{...c,css:"bad"},{...c,idleDelay:-1},{...c,entrance:{...c.entrance!,loop:true}},{...c,reaction:{...c.entrance!,composition:c}}])expect(validateMotionPreset({...p,motion:{...p.motion,composition}})).toBe(false);
});
