import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { readStoryMotion, storyMotionError, type StoryMotion } from "@world-studio/story-language";
import { createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { motionApplication, motionPreviewProject, readMotionPresets, writeMotionPresets, exportMotionPreset, importMotionPreset, validateMotionPreset, effectiveCharacterMotion } from "./motion-presets";
const motion:StoryMotion={kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1,handoff:"keep",portraitFade:400};
function setup(){const p=createProjectTemplate("表情交接","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId;
 const project={...p,assets:{...p.assets,assets:[{assetId:"actor",kind:"character"},{assetId:"smile",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[
 {id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=breathe motionLoop=true motionEnter=rise-in motionEnterDuration=800ms"},
 {id:"line",kind:"narration",textId:"words",text:"换一个表情"},{id:"next",kind:"narration",textId:"next_words",text:"后一句"},{id:"end",kind:"end",endingName:"结束"}]}}};
 const session=createStudioSessionFromCanonical(project);return {project,sceneId,session,rows:session.project.scenes[0]!.statements};}
it("applies portable handoff with a preview beat and restores the prior full performance in one undo step",()=>{
 const s=setup(),preset={name:"柔和换表情",target:"character" as const,motion};let serial=0;
 const ops=motionApplication(s.rows,"line",preset,"main",prefix=>`${prefix}_${++serial}`,s.sceneId,{scope:"line",assetId:"smile"});
 const changed=reduceStudioSession(s.session,{type:"p0-batch",commandId:"apply",operations:ops});
 expect(reduceStudioSession(changed,{type:"undo"}).project).toEqual(s.session.project);
 expect(effectiveCharacterMotion(changed.project.scenes[0]!.statements,"line","main")).toMatchObject({kind:"breathe",loop:true,composition:{entrance:{kind:"rise-in",duration:800}}});
 const reset=changed.project.scenes[0]!.statements.find(row=>row.id.startsWith("motion_reset_"))!;
 if(reset.kind !== "direction")throw Error("reset expected");
 expect(reset.summary).toContain("asset=actor");expect(reset.summary).toContain("motionEnter=rise-in");expect(reset.summary).not.toContain("motionHandoff");
 const preview=motionPreviewProject(s.project,s.rows,"line",ops,"character","main")!;
 expect(preview.scripts[s.sceneId]!.statements.map(row=>row.id)).toEqual(["show","motion_preview_before","motion_cue_1","line","motion_reset_2","motion_preview_after","motion_preview_end"]);
 expect(compileProject(preview).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
 expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);
 expect(readMotionPresets(loadProject(saveProject(writeMotionPresets(s.project,[preset]))))).toEqual([preset]);
});
it.each([{motionHandoff:"script"},{portraitFade:"2001ms"},{portraitFade:"-1ms"},{portraitFade:"0.5ms"},{portraitFade:400},{motionHandoff:"reaction"}])("rejects unsupported handoff parameters %#",patch=>{
 expect(storyMotionError("show","show",{motion:"none",...patch})).toBeTruthy();
});
it("validates finite portrait timings and character-only handoffs",()=>{
 for(const portraitFade of [NaN,Infinity,-1,2001,0.5])expect(validateMotionPreset({name:"bad",target:"character",motion:{...motion,portraitFade}})).toBe(false);
 expect(storyMotionError("textbox","motion",{motion:"none",motionHandoff:"keep"})).toBeTruthy();
 expect(storyMotionError("show","hide",{asset:"actor",motion:"fade-out",portraitFade:"300ms"})).toBeTruthy();
 expect(readStoryMotion("show","show",{motion:"nod",motionHandoff:"reaction",portraitFade:"0ms"})).toMatchObject({kind:"nod",handoff:"reaction",portraitFade:0});
});
