import { expect,it } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { inspectDirectiveArguments, readStoryMotion, storyMotionReactionSteps } from "@world-studio/story-language";
import { createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { BUILTIN_MOTION_PRESETS,exportMotionPreset,importMotionPreset,motionApplication,motionPreviewProject,readMotionPresets,writeMotionPresets,validateMotionPreset } from "./motion-presets";
import { characterReactionPreview,moveCharacterReaction,setCharacterReactionSteps } from "./character-reaction-sequence";

const sequences=BUILTIN_MOTION_PRESETS.filter(p=>p.motion.composition?.reactionTail?.length);
function fixture(){const base=createProjectTemplate("连续回应","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=base.manifest.entrySceneId;
 const project={...base,assets:{...base.assets,assets:[{assetId:"actor",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:"show",kind:"direction",command:"show",summary:"action=show asset=actor slot=main x=25 scale=0.9 motion=breathe motionLoop=true motionReaction=nod motionReaction2=pulse motionReaction2Delay=120ms"},{id:"line",kind:"narration",textId:"words",text:"她想了一会儿，然后回应。"},{id:"next",kind:"narration",textId:"next_words",text:"下一句"},{id:"end",kind:"end",endingName:"结束"}]}}};
 return {project,sceneId,session:createStudioSessionFromCanonical(project)};}
it.each(sequences)("applies, compiles, restores and reuses $name as a complete performance",preset=>{
 const s=fixture(),rows=s.session.project.scenes[0]!.statements;let serial=0;
 const ops=motionApplication(rows,"line",preset,"main",prefix=>`${prefix}_${++serial}`,s.sceneId,{scope:"line"});
 const changed=reduceStudioSession(s.session,{type:"p0-batch",commandId:"queue",operations:ops});expect(reduceStudioSession(changed,{type:"undo"}).project).toEqual(s.session.project);
 const out=changed.project.scenes[0]!.statements,cue=out.find(row=>row.id.startsWith("motion_cue_"))!,reset=out.find(row=>row.id.startsWith("motion_reset_"))!;
 if(cue.kind !== "direction" || reset.kind !== "direction")throw Error("directions expected");
 expect(readStoryMotion("show","show",inspectDirectiveArguments(cue.summary).parameters)).toEqual(preset.motion);expect(reset.summary).toContain("motionReaction2=pulse");
 expect(compileProject(motionPreviewProject(s.project,rows,"line",ops,"character","main")!).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
 expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);expect(readMotionPresets(loadProject(saveProject(writeMotionPresets(s.project,[preset]))))).toEqual([preset]);
});
it("reorders clips while retaining gap positions and previews one item without changing the saved sequence",()=>{
 const original=sequences[2]!.motion,steps=storyMotionReactionSteps(original),moved=moveCharacterReaction(original,0,1);
 expect(storyMotionReactionSteps(moved).map(step=>step.clip)).toEqual([steps[1]!.clip,steps[0]!.clip,steps[2]!.clip]);
 expect(storyMotionReactionSteps(moved).map(step=>step.delay)).toEqual(steps.map(step=>step.delay));
 const removed=setCharacterReactionSteps(moved,storyMotionReactionSteps(moved).slice(1));expect(removed.composition?.reaction).toEqual(steps[0]!.clip);
 const preview=characterReactionPreview(sequences[1]!.motion,1,sequences[0]!.motion);
 expect(preview.kind).toBe("none");expect(preview.loop).toBeUndefined();expect(preview.shape).toBeUndefined();expect(preview.composition).toEqual({reaction:sequences[1]!.motion.composition!.reactionTail![0]!.clip,sequence:"together",idleDelay:0,reactionDelay:0});
 expect(preview.handoff).toBeUndefined();expect(original.composition?.reactionTail).toHaveLength(2);
});
it("rejects invalid queue objects and removes every sequence field when stopping",()=>{
 const preset=sequences[0]!,c=preset.motion.composition!,step=c.reactionTail![0]!;
 for(const tail of [[],Array(6).fill(step),[{...step,delay:NaN}],[{...step,script:"bad"}],[{...step,clip:{...step.clip,loop:true}}],[{...step,clip:{...step.clip,kind:"rise-in"}}]])expect(validateMotionPreset({...preset,motion:{...preset.motion,composition:{...c,reactionTail:tail}}})).toBe(false);
 const s=fixture(),rows=s.session.project.scenes[0]!.statements,stop=BUILTIN_MOTION_PRESETS.find(p=>p.name === "停止人物动效")!;
 const changed=reduceStudioSession(s.session,{type:"p0-batch",commandId:"stop",operations:motionApplication(rows,"show",stop,"main",prefix=>prefix,s.sceneId)});
 const row=changed.project.scenes[0]!.statements[0]!;expect(row.kind === "direction"?row.summary:"").not.toContain("motionReaction");
});
