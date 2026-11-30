import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject,type CanonicalProject} from "@world-studio/project-domain";
import {readStoryMotion,STORY_MOTION_PHASES} from "@world-studio/story-language";
import {createStudioSessionFromCanonical,reduceStudioSession,activeSourceSession} from "./studio-session";
import {groupPerformanceApplication,groupPerformanceRules,type CharacterGroupPerformance} from "./character-group-performance";
import {commitGroupEdit,findGroupEdit,groupEditBaselines,groupEditSignature,readGroupEdits,writeGroupEdit,type CharacterGroupEdit} from "./character-group-editing";
const source=readStoryMotion("show","show",{motion:"float",motionDuration:"2400ms",motionLoop:"true",motionReaction:"nod",motionReactionDuration:"900ms",motionReactionDelay:"200ms"})!;
const recipe:CharacterGroupPerformance={name:"共同反应",source,rules:groupPerformanceRules(source),scope:"line",timing:{speed:125,stagger:200,phases:STORY_MOTION_PHASES}};
function fixture(){const p=createProjectTemplate("接着编排","018f08d8-71a1-7bc2-a627-2f4a843ee155"),id=p.manifest.entrySceneId;const project:CanonicalProject={...p,assets:{...p.assets,assets:[{assetId:"art",kind:"character"}]},scripts:{[id]:{schemaVersion:1,sceneId:id,statements:[...["a","b"].map((slot,i)=>({id:`show_${slot}`,kind:"direction",command:"show",summary:`action=show asset=art slot=${slot} x=${20+i*50} y=80 z=${i} motion=breathe motionDuration=3000ms motionLoop=true`})),{id:"line",kind:"narration",textId:"words",text:"回应。"},{id:"end",kind:"end",endingName:"完成"}]}}};let n=0;return {project,id,session:createStudioSessionFromCanonical(project),create:(s:string)=>`${s}_${++n}`};}
function prepare(f:ReturnType<typeof fixture>,project=f.project,session=f.session,previous?:CharacterGroupEdit){
 const rows=session.project.scenes[0]!.statements,slots=previous?.actors.map(a=>a.slot) ?? ["b","a"],timing=previous?.timing ?? {b:{offset:100,speed:150,phases:{reaction:{speed:200,offset:50}}}},overrides=previous?.overrides ?? {a:{reaction:"keep" as const}},actors=groupEditBaselines(project,rows,"line",slots,previous?.actors),r=previous?.recipe ?? recipe,plan=groupPerformanceApplication(project,rows,"line",f.id,slots,r,overrides,f.create,timing,actors);
 const edit:CharacterGroupEdit={version:1,sceneId:f.id,statementId:"line",recipe:r,actors,overrides,timing,signature:groupEditSignature(project,plan.rows,"line",actors)};
 return {plan,edit,action:{type:"p0-batch" as const,commandId:f.create("cmd"),operations:plan.operations,selectedStatementId:"line",groupPerformanceEdit:edit}};
}
it("saves the exact source recipe, ordered identities, phase rules and personal timing and reapplies without scaling twice",()=>{
 const f=fixture(),first=prepare(f),adopted=commitGroupEdit(f.project,f.session,first.action),loaded=loadProject(saveProject(adopted.project)),session=createStudioSessionFromCanonical(loaded),restored=findGroupEdit(loaded,session.project.scenes[0]!.statements,f.id,"line")!;
 expect(restored).toEqual(first.edit);expect(restored.actors.map(a=>a.slot)).toEqual(["b","a"]);expect(restored.recipe.source.duration).toBe(2400);expect(restored.timing.b).toMatchObject({speed:150,phases:{reaction:{speed:200}}});
 const again=prepare(f,loaded,session,restored);expect(again.plan.results).toEqual(first.plan.results);expect(again.plan.rows).toEqual(session.project.scenes[0]!.statements);expect(again.plan.operations.every(op=>op.kind==="update")).toBe(true);
 const changed=prepare(f,loaded,session,{...restored,timing:{...restored.timing,b:{...restored.timing.b!,phases:{reaction:{speed:300,offset:70}}}}});expect(changed.plan.results[0]!.motion.duration).toBe(1600);expect(changed.plan.results[0]!.motion.composition?.reaction?.duration).toBe(300);expect(changed.plan.results[1]).toEqual(first.plan.results[1]);
});
it("recovers the matching recipe after source undo and redo, while unrelated UI data survives",()=>{
 const f=fixture(),first=prepare(f),a=commitGroupEdit({...f.project,ui:{...f.project.ui,preservedFields:{unrelated:{color:"gold"}}}},f.session,first.action),second=prepare(f,a.project,a.session,{...first.edit,recipe:{...recipe,timing:{...recipe.timing!,speed:200}}}),b=commitGroupEdit(a.project,a.session,second.action),undo=reduceStudioSession(b.session,{type:"undo"}),redo=reduceStudioSession(undo,{type:"redo"});
 expect(findGroupEdit(b.project,undo.project.scenes[0]!.statements,f.id,"line")).toEqual(first.edit);expect(findGroupEdit(b.project,redo.project.scenes[0]!.statements,f.id,"line")).toEqual(second.edit);expect(b.project.ui.preservedFields?.unrelated).toEqual({color:"gold"});expect(readGroupEdits(b.project)).toHaveLength(2);
 expect(findGroupEdit(b.project,f.session.project.scenes[0]!.statements,f.id,"line")).toBeUndefined();
});
it("does not restore stale recipes over manual motion or changed identities, but accepts text and geometry edits",()=>{
 const f=fixture(),first=prepare(f),a=commitGroupEdit(f.project,f.session,first.action),rows=a.session.project.scenes[0]!.statements;
 const change=(fn:(v:typeof rows[number])=>typeof rows[number])=>findGroupEdit(a.project,rows.map(fn),f.id,"line");
 expect(change(r=>r.kind==="narration"?{...r,text:"新对白。"}:r)).toEqual(first.edit);
 expect(change(r=>r.kind==="direction"?{...r,summary:r.summary.replace(/x=\d+/u,"x=33")}:r)).toEqual(first.edit);
 expect(change(r=>r.id.startsWith("motion_cue_") && r.kind==="direction"?{...r,summary:r.summary.replace("motionDuration=1600ms","motionDuration=1700ms")}:r)).toBeUndefined();
 expect(change(r=>r.kind==="direction"?{...r,summary:r.summary.replace("asset=art","asset=other")}:r)).toBeUndefined();
});
it("rejects metadata or source errors before either half of the transaction is applied",()=>{
 const f=fixture(),first=prepare(f),before=activeSourceSession(f.session).committedSource;
 expect(()=>commitGroupEdit(f.project,f.session,{...first.action,groupPerformanceEdit:{...first.edit,timing:{b:{offset:0,phases:{reaction:{speed:NaN}}}}}})).toThrow(/参数无效/);
 expect(()=>commitGroupEdit(f.project,f.session,{...first.action,operations:[{kind:"delete",statementId:"missing"}]})).toThrow();
 expect(()=>commitGroupEdit(f.project,f.session,{...first.action,groupPerformanceEdit:{...first.edit,signature:"stale"}})).toThrow(/不一致/);
 expect(activeSourceSession(f.session).committedSource).toBe(before);expect(readGroupEdits(f.project)).toEqual([]);
 const a=commitGroupEdit(f.project,f.session,first.action);expect(()=>readGroupEdits({...a.project,ui:{...a.project.ui,preservedFields:{...a.project.ui.preservedFields,characterGroupEdits:[{...first.edit,version:2}] as never}}})).toThrow(/无效/);
 expect(readGroupEdits(writeGroupEdit(a.project,first.edit))).toHaveLength(1);
});
it("uses the original local rhythm for shape-only copies on every re-edit",()=>{
 const f=fixture(),first=prepare(f),shape={...first.edit.recipe,rules:{...first.edit.recipe.rules,idle:{...first.edit.recipe.rules.idle,content:"shape" as const}}},draft=prepare(f,f.project,f.session,{...first.edit,recipe:shape}),a=commitGroupEdit(f.project,f.session,draft.action),restored=findGroupEdit(a.project,a.session.project.scenes[0]!.statements,f.id,"line")!,again=prepare(f,a.project,a.session,restored);
 expect(draft.plan.results[0]!.motion.duration).toBe(2000);expect(again.plan.results).toEqual(draft.plan.results);expect(again.plan.rows).toEqual(a.session.project.scenes[0]!.statements);
});
it("can return every phase to its pre-batch baseline when re-editing an existing performance",()=>{
 const f=fixture(),first=prepare(f),a=commitGroupEdit(f.project,f.session,first.action),restored={...first.edit,recipe:{...recipe,rules:groupPerformanceRules(),scope:"keep" as const},overrides:{}},back=prepare(f,a.project,a.session,restored);
 expect(back.plan.operations.length).toBeGreaterThan(0);expect(back.plan.results.every(r=>r.changed)).toBe(true);expect(back.plan.results.map(r=>[r.effective.kind,r.effective.duration])).toEqual([["breathe",3000],["breathe",3000]]);expect(back.plan.results.every(r=>Object.values(r.motion.phaseModes!).every(m=>m==="keep"))).toBe(true);
 const applied=commitGroupEdit(a.project,a.session,back.action);expect(findGroupEdit(applied.project,applied.session.project.scenes[0]!.statements,f.id,"line")?.recipe.rules).toEqual(groupPerformanceRules());
});
