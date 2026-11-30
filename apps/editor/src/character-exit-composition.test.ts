import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { inspectDirectiveArguments, readStoryMotion, storyMotionTimings } from "@world-studio/story-language";
import { createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { BUILTIN_MOTION_PRESETS, exportMotionPreset, importMotionPreset, motionApplication, motionPreviewProject, readMotionPresets, validateMotionPreset, writeMotionPresets } from "./motion-presets";
const exits=BUILTIN_MOTION_PRESETS.filter(p=>p.motion.composition?.exit);
function fixture(){const base=createProjectTemplate("退场编排","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=base.manifest.entrySceneId;
 const project={...base,assets:{...base.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=breathe motionLoop=true"},{id:"line",kind:"narration",textId:"words",text:"最后的回应"},{id:"next",kind:"narration",textId:"next_words",text:"继续阅读"},{id:"end",kind:"end",endingName:"结束"}]}}};
 const session=createStudioSessionFromCanonical(project);return {project,session,sceneId,rows:session.project.scenes[0]!.statements};}
it.each(exits)("applies, compiles, previews and saves $name with one undo",preset=>{
 const s=fixture();let serial=0;const ops=motionApplication(s.rows,"line",preset,"main",prefix=>`${prefix}_${++serial}`,s.sceneId,{scope:"line"});
 const edited=reduceStudioSession(s.session,{type:"p0-batch",commandId:"exit",operations:ops});
 expect(reduceStudioSession(edited,{type:"undo"}).project).toEqual(s.session.project);
 const cue=edited.project.scenes[0]!.statements.find(row=>row.id.startsWith("motion_cue_"))!;if(cue.kind !== "direction")throw Error("cue expected");
 const parsed=inspectDirectiveArguments(cue.summary).parameters;expect(parsed.action).toBe("show");expect(parsed.motionExit).toBe(preset.motion.composition!.exit!.kind);
 expect(readStoryMotion("show","show",parsed)).toEqual(preset.motion);
 expect(compileProject(motionPreviewProject(s.project,s.rows,"line",ops,"character","main")!).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
 expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);
 expect(readMotionPresets(loadProject(saveProject(writeMotionPresets(s.project,[preset]))))).toEqual([preset]);
});
it("clears the entire exit on stop and restores the original loop for line scope",()=>{
 const s=fixture(),preset=exits[0]!;let serial=0;const create=(prefix:string)=>`${prefix}_${++serial}`;
 const changed=reduceStudioSession(s.session,{type:"p0-batch",commandId:"exit",operations:motionApplication(s.rows,"line",preset,"main",create,s.sceneId,{scope:"line"})});
 const rows=changed.project.scenes[0]!.statements,reset=rows.find(row=>row.id.startsWith("motion_reset_"))!;if(reset.kind !== "direction")throw Error("reset expected");
 expect(reset.summary).toContain("motion=breathe");expect(reset.summary).not.toContain("motionExit");
 const stop=BUILTIN_MOTION_PRESETS.find(p=>p.name === "停止人物动效")!;
 const stopped=reduceStudioSession(changed,{type:"p0-batch",commandId:"stop",operations:motionApplication(rows,"line",stop,"main",create,s.sceneId)}),cue=stopped.project.scenes[0]!.statements.find(row=>row.id.startsWith("motion_cue_"))!;
 expect(cue.kind === "direction"?cue.summary:"").not.toContain("motionExit");
});
it("rejects malformed nested exits and invalid finite anchors",()=>{
 const preset=exits[0]!,c=preset.motion.composition!,e=c.exit!;
 for(const exit of [{...e,css:"bad"},{...e,distance:NaN},{...e,scale:1.1},{...e,scale:.333},{...e,repeat:2}])expect(validateMotionPreset({...preset,motion:{...preset.motion,composition:{...c,exit}}})).toBe(false);
 expect(validateMotionPreset({...preset,motion:{...preset.motion,composition:{...c,exitAfter:["at-time"]}}})).toBe(false);
 expect(storyMotionTimings(preset.motion).exit).toBe(1400);
});
