import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {arrangementActors} from "./character-arrangement";
import {writeCharacterArrangementLocks} from "./character-arrangement-locks";
import {extractCharacterMotionFragment} from "./character-motion-fragments";
import {groupActorRecipe,groupPerformanceApplication,groupPerformancePreview,groupPerformanceRules,validGroupActorEffect,type CharacterGroupPerformance,type GroupActorEffects} from "./character-group-performance";
import {BUILTIN_MOTION_PRESETS,selectedObjectMotion} from "./motion-presets";
import {createStudioSessionFromCanonical,reduceStudioSession} from "./studio-session";
import {commitGroupEdit,findGroupEdit,groupEditBaselines,groupEditSignature} from "./character-group-editing";
import {DEFAULT_CAST_REUSE,exportGroupCasts,importGroupCasts,reuseGroupCast,snapshotGroupCast,validGroupCast,type GroupCastDraft} from "./character-group-cast";
import {editGroupTimingTrack} from "./group-timing-track-edit";
import {DEFAULT_GROUP_TIMING} from "./character-group-timing";
const source=BUILTIN_MOTION_PRESETS.find(p=>p.name==="悬浮登场与惊讶")!.motion,other=BUILTIN_MOTION_PRESETS.find(p=>p.name==="呼吸中的轻轻点头")!.motion;
const fragment=extractCharacterMotionFragment({...other,composition:{...other.composition!,reaction:{...other.composition!.reaction!,duration:900}}},"reaction","柔和回应");
const recipe:CharacterGroupPerformance={name:"各自回应",source,rules:groupPerformanceRules(source),scope:"line"};
const effects:GroupActorEffects={b:{source:other,sourceName:"呼吸中的轻轻点头",rules:{...groupPerformanceRules(other),reaction:{mode:"replace",content:"all",parts:[],fragment}}}};
function fixture(){const p=createProjectTemplate("各人动作","018f08d8-71a1-7bc2-a627-2f4a843ee155"),id=p.manifest.entrySceneId,project=writeCharacterArrangementLocks({...p,assets:{...p.assets,assets:[{assetId:"art",kind:"character"}]},scripts:{[id]:{schemaVersion:1,sceneId:id,statements:[...["a","b","c"].map((slot,i)=>({id:`show_${slot}`,kind:"direction",command:"show",summary:`action=show asset=art slot=${slot} x=${20+i*30} y=80 z=${30-i*10} rotation=${i*5} motion=sway motionDuration=3000ms motionLoop=true motionReaction=shake motionReactionDuration=600ms motionReactionRepeat=2`})),{id:"line",kind:"narration",textId:"words",text:"每个人都不同。"},{id:"end",kind:"end",endingName:"完成"}]}}},[{sceneId:id,slot:"a",assetId:"art"}]),session=createStudioSessionFromCanonical(project),rows=session.project.scenes[0]!.statements;let serial=0;return {project,id,rows,session,create:(p:string)=>`${p}_${++serial}`};}
it("combines independent sources and fragments before timing, keeps geometry, and compiles one silent native preview",()=>{
 const f=fixture(),plan=groupPerformanceApplication(f.project,f.rows,"line",f.id,["b","c"],recipe,{},f.create,{b:{offset:100,speed:150,phases:{reaction:{speed:200}}}},[],effects);
 expect(plan.results[0]!.motion).toMatchObject({kind:"breathe",duration:1600,composition:{reaction:{kind:"nod",duration:450,repeat:2}}});expect(plan.results[1]!.motion).toMatchObject({kind:"float",duration:2400,composition:{reaction:{kind:"shake",duration:250}}});
 expect(JSON.stringify(plan.operations)).not.toContain("slot=a");expect(JSON.stringify(plan.operations)).toContain("x=50 y=80");expect(JSON.stringify(plan.operations)).toContain("rotation=5");expect(compileProject(groupPerformancePreview(f.project,"line",plan.rows,["b","c"])!).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
 expect(()=>groupPerformanceApplication(f.project,f.rows,"line",f.id,["a"],recipe,{},f.create,{},[],effects)).toThrow("锁定");
 const timing=editGroupTimingTrack(plan.results[0]!.timingSource!,DEFAULT_GROUP_TIMING,{offset:100,speed:150,phases:{reaction:{speed:200}}},"idle",{kind:"duration",value:1200});expect(timing.timing.phases?.idle?.speed).toBe(200);expect(plan.results[0]!.timingSource!.motion.duration).toBe(2400);
});
it("borrows only reaction rhythm against each actor's own phase, leaving its action appearance intact",()=>{
 const f=fixture(),own={c:{rules:{reaction:{mode:"replace" as const,content:"rhythm" as const,parts:[],fragment}}}},plan=groupPerformanceApplication(f.project,f.rows,"line",f.id,["c"],recipe,{},f.create,{},[],own);
 expect(plan.results[0]!.motion.composition?.reaction).toMatchObject({kind:"shake",duration:900,repeat:2});expect(recipe.source.composition?.reaction?.duration).toBe(250);expect(fragment.motion.composition?.reaction?.kind).toBe("nod");
});
it("saves original personal sources with the adopted cue, reopens without rebaking, and keeps atomic rejection and undo",()=>{
 const f=fixture(),slots=["b","c"],actors=groupEditBaselines(f.project,f.rows,"line",slots),plan=groupPerformanceApplication(f.project,f.rows,"line",f.id,slots,recipe,{},f.create,{},actors,effects),edit={version:1 as const,sceneId:f.id,statementId:"line",recipe,actors,overrides:{},timing:{},effects,signature:groupEditSignature(f.project,plan.rows,"line",actors)},adopted=commitGroupEdit(f.project,f.session,{type:"p0-batch",commandId:"personal",operations:plan.operations,selectedStatementId:"line",groupPerformanceEdit:edit});
 expect(reduceStudioSession(adopted.session,{type:"undo"}).project).toEqual(f.session.project);
 const p=loadProject(saveProject(adopted.project)),rows=createStudioSessionFromCanonical(p).project.scenes[0]!.statements,restored=findGroupEdit(p,rows,f.id,"line")!;expect(restored.effects).toEqual(effects);
 const again=groupPerformanceApplication(p,rows,"line",f.id,slots,restored.recipe,restored.overrides,f.create,restored.timing,restored.actors,restored.effects);expect(again.results[0]!.motion).toEqual(plan.results[0]!.motion);expect(selectedObjectMotion(rows,"line","character","b")?.composition?.reaction?.duration).toBe(900);
 expect(()=>commitGroupEdit(f.project,f.session,{type:"p0-batch",commandId:"bad",operations:plan.operations,selectedStatementId:"line",groupPerformanceEdit:{...edit,effects:{missing:effects.b!}}})).toThrow("无效");expect(f.session.project.scenes[0]!.statements).toEqual(f.rows);
});
it("round trips role sources through a file and remaps them, or borrows only one phase while preserving unchecked sources",()=>{
 const f=fixture(),draft:GroupCastDraft={recipe,slots:["b","c"],overrides:{},timing:{},effects},preset=snapshotGroupCast("异步回应",draft,{b:"应答",c:"旁观"}),portable=importGroupCasts(exportGroupCasts([preset]))[0]!,mapping={role_1:{slot:"c",assetId:"art"},role_2:{slot:"b",assetId:"art"}},actors=arrangementActors(f.project,f.rows,"line"),current:GroupCastDraft={recipe,slots:["b","c"],overrides:{},timing:{},effects:{c:{source,sourceName:"当前独立悬浮",rules:{idle:{mode:"cancel",content:"all",parts:[]}}}}};
 const full=reuseGroupCast(portable,mapping,actors,["a"],DEFAULT_CAST_REUSE,current);expect(full.effects?.c).toEqual(effects.b);expect(full.effects?.b).toBeUndefined();
 const partial=reuseGroupCast(portable,mapping,actors,["a"],{...DEFAULT_CAST_REUSE,effects:false,commonTiming:false,scope:false,order:false,personalTiming:false,phaseRules:false,phaseTiming:false,phases:["reaction"]},current);expect(partial.effects?.c?.source).toBe(source);expect(partial.effects?.c?.rules?.idle).toEqual(current.effects!.c!.rules!.idle);expect(partial.effects?.c?.rules?.reaction?.fragment).toEqual(fragment);
 const kept=reuseGroupCast(portable,mapping,actors,["a"],{...DEFAULT_CAST_REUSE,personalEffects:false},current);expect(kept.effects).toEqual(current.effects);expect(groupActorRecipe(partial.recipe,partial.effects?.c).rules.reaction.fragment?.motion.composition?.reaction?.kind).toBe("nod");
});
it("strictly validates optional sources and phase snapshots while retaining legacy records and inheritance",()=>{
 const f=fixture(),legacy=snapshotGroupCast("旧方案",{recipe,slots:["b"],overrides:{},timing:{}},{b:"人物"});expect(validGroupCast(legacy)).toBe(true);
 for(const bad of [{source:other,assetId:"art"},{sourceName:"悬浮"},{source:{...other,duration:NaN}},{rules:{reaction:{mode:"replace",content:"parts",parts:[]}}},{rules:{idle:{mode:"replace",content:"all",parts:[],fragment}}}])expect(validGroupActorEffect(bad,recipe)).toBe(false);
 expect(validGroupCast({...legacy,roles:[{...legacy.roles[0],effects:{source:other,unexpected:1}}]})).toBe(false);
 const current:GroupCastDraft={recipe,slots:["b"],overrides:{},timing:{},effects:{b:effects.b!}},mapping={role_1:{slot:"b",assetId:"art"}},actors=arrangementActors(f.project,f.rows,"line");expect(reuseGroupCast(legacy,mapping,actors,[],DEFAULT_CAST_REUSE,current).effects).toBeUndefined();
 const partial=reuseGroupCast(legacy,mapping,actors,[],{...DEFAULT_CAST_REUSE,phases:["reaction"]},current);expect(partial.effects?.b?.source).toBe(other);expect(partial.effects?.b?.rules?.reaction?.fragment?.motion.composition?.reaction?.kind).toBe("shake");
});
