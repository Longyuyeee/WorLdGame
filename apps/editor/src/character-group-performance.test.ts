import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject, type CanonicalProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { inspectDirectiveArguments, resolveStoryMotionHandoff, storyMotionParameters, type StoryMotion } from "@world-studio/story-language";
import { activeSourceSession, createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { groupActorMotion, groupPerformanceApplication, groupPerformancePreview, groupPerformanceRules, readGroupPerformances, validateGroupPerformance, writeGroupPerformances, type CharacterGroupPerformance } from "./character-group-performance";
import { BUILTIN_MOTION_PRESETS } from "./motion-presets";
import { extractCharacterMotionFragment } from "./character-motion-fragments";
import { writeCharacterArrangementLocks } from "./character-arrangement-locks";
const preset=(name:string)=>BUILTIN_MOTION_PRESETS.find(p=>p.name === name)!.motion;
const recipe=(source=preset("呼吸中的轻轻点头")):CharacterGroupPerformance=>({name:"多人回应",source,rules:groupPerformanceRules(source),scope:"keep"});
export function groupFixture():CanonicalProject {
 const p=createProjectTemplate("共同演出","018f08d8-71a1-7bc2-a627-2f4a843ee155"),sceneId=p.manifest.entrySceneId;
 return {...p,assets:{...p.assets,assets:[{assetId:"art",kind:"character",displayName:"小夏"}]},scripts:{[sceneId]:{schemaVersion:1,sceneId,statements:[
  {id:"show_a",kind:"direction",command:"show",summary:"action=show asset=art slot=a x=23.4567 y=82 scale=0.8 rotation=8 anchorX=0.4 anchorY=0.9 z=10 motion=breathe motionDuration=2400ms motionLoop=true"},
  {id:"show_b",kind:"direction",command:"show",summary:"action=show asset=art slot=b x=70 y=78 scale=0.6 rotation=-3 z=20 motion=float motionDuration=3000ms motionLoop=true"},
  {id:"show_c",kind:"direction",command:"show",summary:"action=show asset=art slot=c x=50 y=90 z=30 motion=none"},
  {id:"before",kind:"narration",textId:"before_words",text:"原来的表现。"},
  {id:"line",kind:"narration",textId:"words",text:"一起回应。"},{id:"next",kind:"narration",textId:"next_words",text:"下一句。"},{id:"end",kind:"end",endingName:"完成"}
 ]}}};
}
function context(p=groupFixture()){const session=createStudioSessionFromCanonical(p);let serial=0;return {p,session,rows:session.project.scenes[0]!.statements,sceneId:p.manifest.entrySceneId,id:(prefix:string)=>`${prefix}_${++serial}`};}
it("commits two native cues as one undoable transaction, preserves geometry and re-edits without duplicates",()=>{
 const c=context(),plan=groupPerformanceApplication(c.p,c.rows,"line",c.sceneId,["a","b"],recipe(),{},c.id),edited=reduceStudioSession(c.session,{type:"p0-batch",commandId:"group",operations:plan.operations});
 expect(activeSourceSession(edited).revision).toBe(1);expect(edited.project.scenes[0]!.statements).toEqual(plan.rows);expect(plan.operations).toHaveLength(2);
 const a=plan.operations[0]!;if(a.kind !== "insert" || a.node.kind !== "directive")throw Error("cue");expect(inspectDirectiveArguments(a.node.argumentsRaw).parameters).toMatchObject({asset:"art",slot:"a",x:"23.4567",y:"82",scale:"0.8",rotation:"8",anchorX:"0.4",anchorY:"0.9",z:"10",motionHandoff:"phases"});
 expect(plan.rows.find(r=>r.id === "show_c")).toBe(c.rows.find(r=>r.id === "show_c"));expect(reduceStudioSession(edited,{type:"undo"}).project).toEqual(c.session.project);expect(reduceStudioSession(reduceStudioSession(edited,{type:"undo"}),{type:"redo"}).project).toEqual(edited.project);
 const again=groupPerformanceApplication(c.p,plan.rows,"line",c.sceneId,["b","a"],recipe(),{},c.id);expect(again.operations.map(o=>o.kind)).toEqual(["update","update"]);expect(again.rows).toHaveLength(plan.rows.length);
 const preview=groupPerformancePreview(c.p,"line",plan.rows,["a","b"])!;expect(preview.scripts[c.sceneId]!.statements.filter(s=>s.id === "group_preview_before")).toHaveLength(1);expect(preview.scripts[c.sceneId]!.statements.some(s=>s.command === "audio")).toBe(false);expect(compileProject(preview).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
});
it("copies rhythm per actor without replacing their own motion kind, pose or untouched phases",()=>{
 const c=context(),p=recipe(preset("持续呼吸")),rhythm={...p,rules:{...p.rules,idle:{...p.rules.idle,content:"rhythm" as const}}};
 const plan=groupPerformanceApplication(c.p,c.rows,"line",c.sceneId,["a","b"],rhythm,{},c.id);
 expect(plan.results.map(r=>[r.effective.kind,r.effective.duration])).toEqual([["breathe",2400],["float",2400]]);expect(plan.results.every(r=>r.motion.phaseModes?.reaction === "keep")).toBe(true);
 const shape={x:6,y:0,rotation:-4,scale:1.1},old={...preset("持续呼吸"),shape},parts={...p,rules:{...p.rules,idle:{...p.rules.idle,content:"parts" as const,parts:["playback" as const]}}};expect(groupActorMotion(old,undefined,parts).shape).toEqual(shape);
});
it("honors personal keep/cancel overrides, preserves an existing line phase and its clock",()=>{
 const source=preset("轻步登场与呼吸"),p=recipe(),own:StoryMotion={...source,composition:{...source.composition!,reaction:{kind:"shake",duration:350,strength:1,easing:"linear",repeat:2}},portraitFade:250};
 const next=groupActorMotion(own,undefined,p,{idle:"keep",reaction:"cancel"});expect(next).toMatchObject({kind:"breathe",duration:2400,portraitFade:250,phaseModes:{entrance:"replace",idle:"replace",reaction:"cancel",exit:"cancel"},composition:{sequence:"after-entry",entrance:source.composition!.entrance}});expect(resolveStoryMotionHandoff(own,next).composition?.reaction).toBeUndefined();
 const c=context(),plan=groupPerformanceApplication(c.p,c.rows,"line",c.sceneId,["a","b"],p,{b:{idle:"keep",reaction:"keep"}},c.id);expect(plan.operations).toHaveLength(1);expect(plan.results[1]).toMatchObject({slot:"b",changed:false,effective:{kind:"float",duration:3000}});
});
it("builds line restorations for all actors in the same virtual order and preserves independent scope",()=>{
 const c=context(),p={...recipe(),scope:"line" as const},first=groupPerformanceApplication(c.p,c.rows,"line",c.sceneId,["a","b"],p,{},c.id),edited=reduceStudioSession(c.session,{type:"p0-batch",commandId:"line",operations:first.operations});expect(edited.project.scenes[0]!.statements).toEqual(first.rows);expect(first.operations).toHaveLength(4);
 const preview=groupPerformancePreview(c.p,"line",first.rows,["a","b"])!;expect(preview.scripts[c.sceneId]!.statements.filter(r=>String(r.id).startsWith("motion_reset_"))).toHaveLength(2);expect(compileProject(preview).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
 const next=groupPerformanceApplication(c.p,first.rows,"line",c.sceneId,["b","a"],recipe(),{},c.id);expect(next.operations.map(o=>o.kind)).toEqual(["update","update"]);
 const hold=groupPerformanceApplication(c.p,first.rows,"line",c.sceneId,["a"],{...recipe(),scope:"hold"},{},c.id);expect(hold.operations.map(o=>o.kind)).toEqual(["update","delete"]);expect(hold.rows.filter(r=>r.id.startsWith("motion_reset_"))).toHaveLength(1);
});
it("uses a saved phase fragment snapshot and protects exit anchors when cancelling its reference",()=>{
 const source=preset("点头告别后淡出"),fragment=extractCharacterMotionFragment(source,"reaction","我的回应"),p=recipe(source),withFragment={...p,rules:{...p.rules,reaction:{...p.rules.reaction,fragment}}};
 const next=groupActorMotion({...preset("持续呼吸"),handoff:"keep"},preset("持续呼吸"),withFragment,{idle:"cancel",reaction:"cancel"});expect(next.phaseModes).toMatchObject({idle:"cancel",reaction:"cancel",exit:"replace"});expect(next.composition?.exitAfter).toBe("at-time");
 expect(groupActorMotion(preset("持续呼吸"),undefined,withFragment).composition?.reaction).toEqual(fragment.motion.composition!.reaction);
 const preserved=groupActorMotion(source,undefined,{...p,rules:{...groupPerformanceRules(),reaction:{...p.rules.reaction,mode:"cancel"}}});expect(preserved.composition?.exitAfter).toBe("at-time");
});
it("rejects incompatible actors, locked members and malformed choices before returning an authoring batch",()=>{
 const c=context(),p=recipe(preset("持续呼吸")),partial={...p,rules:{...p.rules,idle:{...p.rules.idle,content:"rhythm" as const}}};
 expect(()=>groupPerformanceApplication(c.p,c.rows,"line",c.sceneId,["a","c"],partial,{},c.id)).toThrow(/小夏 · c.*目标阶段/);
 const locked=writeCharacterArrangementLocks(c.p,[{sceneId:c.sceneId,slot:"a",assetId:"art"}]);expect(()=>groupPerformanceApplication(locked,c.rows,"line",c.sceneId,["a"],p,{},c.id)).toThrow(/锁定/);
 for(const slots of [["a","a"],["missing"],[]])expect(()=>groupPerformanceApplication(c.p,c.rows,"line",c.sceneId,slots,p,{},c.id)).toThrow();
 const part={...p,rules:{...p.rules,idle:{...p.rules.idle,content:"parts" as const,parts:[]}}};expect(validateGroupPerformance(part)).toBe(false);
});
it("round trips actor-independent recipes through project files without changing other libraries or scripts",()=>{
 const c=context(),fragment=extractCharacterMotionFragment(preset("呼吸中的轻轻点头"),"reaction","轻轻回应"),p=recipe(),withFragment={...p,rules:{...p.rules,reaction:{...p.rules.reaction,fragment}}};
 const saved=writeGroupPerformances(c.p,[withFragment]);expect(readGroupPerformances(loadProject(saveProject(saved)))).toEqual([withFragment]);expect(saved.scripts).toBe(c.p.scripts);expect(JSON.stringify(readGroupPerformances(saved))).not.toContain('"slot"');
 for(const bad of [{...p,code:"bad"},{...p,name:" "},{...p,scope:"unknown"},{...p,rules:{...p.rules,idle:{...p.rules.idle,parts:["bad"]}}},{...p,rules:{...p.rules,idle:{...p.rules.idle,fragment}}}])expect(validateGroupPerformance(bad)).toBe(false);
 expect(()=>writeGroupPerformances(c.p,[p,p])).toThrow();expect(()=>readGroupPerformances({...c.p,ui:{...c.p.ui,preservedFields:{characterGroupPerformances:[{}]}}})).toThrow();
});
it("keeps a no-op selection empty and carries native phase parameter identity",()=>{
 const c=context(),p={...recipe(),rules:groupPerformanceRules()};expect(groupPerformanceApplication(c.p,c.rows,"line",c.sceneId,["a","b"],p,{},c.id).operations).toEqual([]);
 expect(Object.values(groupPerformanceRules(preset("停止人物动效"))).map(r=>r.mode)).toEqual(["cancel","cancel","cancel","cancel"]);
 const next=groupActorMotion({...preset("持续呼吸"),handoff:"keep"},preset("持续呼吸"),recipe());expect(storyMotionParameters(next)).toMatchObject({motionHandoff:"phases",motionEnterMode:"keep",motionIdleMode:"replace",motionReactionMode:"replace",motionExitMode:"keep"});
});
