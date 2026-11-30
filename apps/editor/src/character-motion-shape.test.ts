import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { readStoryMotion, inspectDirectiveArguments } from "@world-studio/story-language";
import { createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { BUILTIN_MOTION_PRESETS, motionApplication, motionPreviewProject, exportMotionPreset, importMotionPreset, writeMotionPresets, readMotionPresets, validateMotionPreset, type MotionPreset } from "./motion-presets";

function fixture(){const p=createProjectTemplate("方向与幅度","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId;
 const project={...p,assets:{...p.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 y=80 scale=0.9 motion=float motionLoop=true motionOffsetX=8 motionOffsetY=-10 motionRotation=2 motionScale=1.01"},{id:"line",kind:"narration",textId:"words",text:"她转身回应。"},{id:"next",kind:"narration",textId:"next_words",text:"下一句"},{id:"end",kind:"end",endingName:"完成"}]}}};
 return {project,sceneId,session:createStudioSessionFromCanonical(project)};}
const shapes=BUILTIN_MOTION_PRESETS.filter(p=>p.motion.shape);
it.each(shapes)("applies, previews, saves and compiles $name with original geometry and a scoped restore",preset=>{
 const s=fixture(),rows=s.session.project.scenes[0]!.statements;let serial=0;
 const ops=motionApplication(rows,"line",preset,"main",prefix=>`${prefix}_${++serial}`,s.sceneId,{scope:"line"}),edited=reduceStudioSession(s.session,{type:"p0-batch",commandId:"shape",operations:ops});
 expect(reduceStudioSession(edited,{type:"undo"}).project).toEqual(s.session.project);
 const out=edited.project.scenes[0]!.statements,cue=out.find(row=>row.id.startsWith("motion_cue_"))!,reset=out.find(row=>row.id.startsWith("motion_reset_"))!;
 if(cue.kind !== "direction" || reset.kind !== "direction")throw Error("motion directions expected");
 const parsed=inspectDirectiveArguments(cue.summary).parameters;
 expect(parsed).toMatchObject({x:"25",y:"80",scale:"0.9"});expect(readStoryMotion("show","show",parsed)).toEqual(preset.motion);
 expect(inspectDirectiveArguments(reset.summary).parameters).toMatchObject({motionOffsetX:"8",motionOffsetY:"-10",motionRotation:"2",motionScale:"1.01"});
 expect(compileProject(motionPreviewProject(s.project,rows,"line",ops,"character","main")!).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
 expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);
 expect(readMotionPresets(loadProject(saveProject(writeMotionPresets(s.project,[preset]))))).toEqual([preset]);
});
it("rejects malformed or executable nested custom values and clears all shape fields on stop",()=>{
 const preset=shapes[0]!;
 for(const shape of [{...preset.motion.shape!,x:NaN},{...preset.motion.shape!,scale:2},{...preset.motion.shape!,css:"bad"},{x:0,y:0,rotation:0},{...preset.motion.shape!,x:"3"}])expect(validateMotionPreset({...preset,motion:{...preset.motion,shape}})).toBe(false);
 const invalidNested:MotionPreset={name:"坏组合",target:"character",motion:{kind:"none",duration:700,strength:1,easing:"linear",repeat:1,composition:{sequence:"together",idleDelay:0,reactionDelay:0,entrance:{...preset.motion,shape:{x:NaN,y:0,rotation:0,scale:1}}}}};
 expect(validateMotionPreset(invalidNested)).toBe(false);
 const s=fixture(),rows=s.session.project.scenes[0]!.statements,stop=BUILTIN_MOTION_PRESETS.find(p=>p.name === "停止人物动效")!;
 const edited=reduceStudioSession(s.session,{type:"p0-batch",commandId:"stop",operations:motionApplication(rows,"show",stop,"main",prefix=>`${prefix}_stop`,s.sceneId)});
 const row=edited.project.scenes[0]!.statements[0]!;expect(row.kind === "direction"?row.summary:"").not.toMatch(/motion(?:Offset|Rotation|Scale)/u);
});
