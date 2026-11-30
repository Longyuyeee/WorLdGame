import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject,type CanonicalProject} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {createPlayerCore,createPlayerCoreSessionSaveV1,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1,loadPlayerCoreSessionSaveV1} from "@world-studio/player-core";
import {readStoryMotion,storyMotionError,storyMotionParameters,storyMotionReactionSchedule,storyMotionTimings,STORY_MOTION_PHASES} from "@world-studio/story-language";
import {derivePlayerStagePresentationV1} from "../../player-shell/src/player-presentation-adapter";
import {storyMotionStyle} from "../../player-shell/src/story-motion-style";
import {applyGroupPerformanceTiming,DEFAULT_GROUP_TIMING,groupTimingTracks,validGroupActorTiming,validGroupTiming} from "./character-group-timing";
import {groupPerformanceApplication,groupPerformancePreview,groupPerformanceRules,readGroupPerformances,writeGroupPerformances,type CharacterGroupPerformance} from "./character-group-performance";
import {activeSourceSession,createStudioSessionFromCanonical,reduceStudioSession} from "./studio-session";
import {extractCharacterMotionFragment,applyCharacterMotionFragment} from "./character-motion-fragments";
import {characterFragmentEditingMotion,editCharacterMotionFragment} from "./character-motion-fragment-editing";
const source=readStoryMotion("show","show",{motion:"breathe",motionDuration:"2000ms",motionRepeat:"2",motionEnter:"rise-in",motionEnterDuration:"600ms",motionEnterDelay:"100ms",motionSequence:"after-entry",motionIdleDelay:"50ms",motionReaction:"nod",motionReactionDuration:"600ms",motionReactionRepeat:"2",motionReactionDelay:"200ms",motionReaction2:"shake",motionReaction2Duration:"300ms",motionReaction2Repeat:"2",motionReaction2Delay:"150ms",motionExit:"fade-out",motionExitDuration:"700ms",motionExitAfter:"after-reaction",motionExitDelay:"250ms"})!;
const recipe:CharacterGroupPerformance={name:"错峰回应",source,rules:groupPerformanceRules(source),scope:"keep",timing:{speed:200,stagger:300,phases:STORY_MOTION_PHASES}};
function fixture(){const p=createProjectTemplate("错峰演出","018f08d8-71a1-7bc2-a627-2f4a843ee155"),id=p.manifest.entrySceneId;const project:CanonicalProject={...p,assets:{...p.assets,assets:[{assetId:"art",kind:"character"}]},scripts:{[id]:{schemaVersion:1,sceneId:id,statements:[...["a","b","c"].map((slot,i)=>({id:`show_${slot}`,kind:"direction",command:"show",summary:`action=show asset=art slot=${slot} x=${20+i*30} y=80 z=${i} motion=none`})),{id:"before",kind:"narration",textId:"before_words",text:"之前。"},{id:"line",kind:"narration",textId:"words",text:"回应。"},{id:"end",kind:"end",endingName:"完成"}]}}};const session=createStudioSessionFromCanonical(project);let n=0;return {project,id,session,rows:session.project.scenes[0]!.statements,create:(p:string)=>`${p}_${++n}`};}
it("round trips native entry delay, rejects invalid syntax and carries it in portable entrance fragments",()=>{
 expect(readStoryMotion("show","show",storyMotionParameters(source))).toEqual(source);expect(storyMotionTimings(source)).toMatchObject({entrance:100,idle:750,reaction:900,exit:3100});
 for(const delay of ["-1ms","5001ms","1.5ms","NaNms"])expect(storyMotionError("show","show",{motion:"none",motionEnter:"rise-in",motionEnterDelay:delay})).toBeTruthy();expect(storyMotionError("show","show",{motion:"none",motionEnterDelay:"0ms"})).toBeTruthy();
 const fragment=extractCharacterMotionFragment(source,"entrance","慢半拍入场");expect(fragment.delay).toBe(100);expect(fragment.motion.composition?.entranceDelay).toBeUndefined();expect(editCharacterMotionFragment(fragment,characterFragmentEditingMotion(fragment))).toEqual(fragment);expect(applyCharacterMotionFragment(source,fragment).composition?.entranceDelay).toBe(100);
});
it("offsets dependent stages only once, scales all reaction clips and gaps, and shows the same schedule",()=>{
 const modes=Object.fromEntries(STORY_MOTION_PHASES.map(p=>[p,"replace"])) as Record<typeof STORY_MOTION_PHASES[number],"replace">,m={...source,handoff:"phases" as const,phaseModes:modes};
 const first=applyGroupPerformanceTiming(m,modes,recipe.timing!,0),second=applyGroupPerformanceTiming(m,modes,recipe.timing!,1);
 expect(storyMotionTimings(first)).toEqual({entrance:100,idle:450,reaction:600,exit:1825});expect(storyMotionTimings(second)).toEqual({entrance:400,idle:750,reaction:900,exit:2125});
 expect(second.composition).toMatchObject({entrance:{duration:300},entranceDelay:400,idleDelay:50,reactionDelay:200,reactionTail:[{clip:{duration:150},delay:75}],exitDelay:250,exit:{duration:350}});expect(storyMotionReactionSchedule(second).map(s=>[s.start,s.end])).toEqual([[900,1500],[1575,1875]]);
 expect(groupTimingTracks(second,modes).map(t=>[t.phase,t.start,t.duration])).toEqual([["entrance",400,300],["idle",750,2000],["reaction",900,975],["exit",2125,350]]);
});
it("retains unchosen phases, supports a personal speed and negative offset, and rejects out of range results",()=>{
 const f=fixture(),allKeep=Object.fromEntries(STORY_MOTION_PHASES.map(p=>[p,"keep"])) as Record<typeof STORY_MOTION_PHASES[number],"keep">;
 const plan=groupPerformanceApplication(f.project,f.rows,"line",f.id,["a","c","b"],recipe,{c:allKeep},f.create,{b:{offset:-50,speed:100}});
 expect(plan.results.map(r=>r.rank)).toEqual([0,undefined,1]);expect(plan.results[2]!.motion.composition).toMatchObject({entranceDelay:350,entrance:{duration:600},reactionTail:[{delay:150}]});expect(plan.results[1]!.changed).toBe(false);
 expect(()=>groupPerformanceApplication(f.project,f.rows,"line",f.id,["a"],recipe,{},f.create,{a:{offset:-101}})).toThrow(/a.*等待/);
 expect(()=>groupPerformanceApplication(f.project,f.rows,"line",f.id,["a"],recipe,{},f.create,{a:{offset:0,speed:25}})).toThrow(/a.*时长/);
 const m=plan.results[0]!.motion,only={...recipe.timing!,speed:100,phases:["reaction" as const]},changed=applyGroupPerformanceTiming(m,{...allKeep,reaction:"replace"},only,1);expect(changed.duration).toBe(m.duration);expect(changed.composition?.entrance).toBe(m.composition?.entrance);
});
it("runs one authoring batch through compiler, host, player styles, save/load and source undo with the same delays",()=>{
 const f=fixture(),p=writeGroupPerformances(f.project,[recipe]),plan=groupPerformanceApplication(p,f.rows,"line",f.id,["a","b"],recipe,{},f.create),session=reduceStudioSession(f.session,{type:"p0-batch",commandId:"timing",operations:plan.operations});
 expect(activeSourceSession(session).revision).toBe(1);expect(reduceStudioSession(session,{type:"undo"}).project).toEqual(f.session.project);expect(session.project.scenes[0]!.statements).toEqual(plan.rows);
 const preview=groupPerformancePreview(p,"line",plan.rows,["a","b"])!;expect(compileProject(preview).diagnostics.filter(d=>d.severity === "error")).toEqual([]);expect(readGroupPerformances(loadProject(saveProject(p)))).toEqual([recipe]);
 let core=dispatchPlayerCoreIntentV1(createPlayerCore(preview),preview,{kind:"primary"});core=dispatchPlayerCoreIntentV1(core,preview,{kind:"primary"});
 const media=[{assetId:"art",displayName:"人物",mimeType:"image/png",url:"data:image/png;base64,AA=="}],characters=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters,b=characters.find(c=>c.slot === "b")!;
 expect(b).toMatchObject({entranceStartDelay:400,idleStartDelay:750,reactionStartDelay:900,exitStartDelay:2125});const style=storyMotionStyle(b.motion,b.reactionStartDelay,b.exitStartDelay,b.idleStartDelay,b.entranceStartDelay);expect(style.animationDelay).toBe("400ms, 750ms, 900ms, 2125ms");expect(style.animationDuration).toBe("300ms, 1000ms, 975ms, 350ms");
 const save=createPlayerCoreSessionSaveV1(core);if(!save.ok)throw Error("save");const restored=loadPlayerCoreSessionSaveV1(createPlayerCore(preview),save.serialized);if(!restored.ok)throw Error("load");expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(restored.state),media).characters).toEqual(characters);
});
it("validates optional reusable timing without changing old recipes or binding personal actor data",()=>{
 for(const bad of [{...DEFAULT_GROUP_TIMING,speed:0},{...DEFAULT_GROUP_TIMING,stagger:2001},{...DEFAULT_GROUP_TIMING,phases:["idle","idle"]},{...DEFAULT_GROUP_TIMING,extra:true}])expect(validGroupTiming(bad)).toBe(false);
 for(const bad of [{offset:NaN},{offset:5001},{offset:0,speed:401},{offset:0,slot:"a"}])expect(validGroupActorTiming(bad)).toBe(false);
 const f=fixture(),{timing:_timing,...old}=recipe;expect(readGroupPerformances(loadProject(saveProject(writeGroupPerformances(f.project,[old]))))).toEqual([old]);expect(validGroupTiming({...DEFAULT_GROUP_TIMING,phases:[]})).toBe(true);
 const own=applyGroupPerformanceTiming(source,{entrance:"keep",idle:"keep",reaction:"keep",exit:"keep"},recipe.timing!,1);expect(own).toBe(source);
});
it("keeps a delayed entrance clock while cancelling another phase and schedules exit against the retained entry",()=>{
 const f=fixture(),plan=groupPerformanceApplication(f.project,f.rows,"line",f.id,["a","b"],recipe,{},f.create),base=groupPerformancePreview(f.project,"line",plan.rows,["a","b"])!,script=base.scripts[f.id]!;
 const project={...base,scripts:{[f.id]:{...script,statements:[...script.statements.slice(0,-1),{id:"new_exit",kind:"direction",command:"show",summary:"action=show asset=art slot=b motion=none motionHandoff=phases motionEnterMode=keep motionIdleMode=keep motionReactionMode=cancel motionExitMode=replace motionExit=fade-out motionExitAfter=after-entry motionExitDelay=50ms"},{id:"last_line",kind:"narration",textId:"last_words",text:"入场之后离开。"},script.statements.at(-1)!]}}};
 const media=[{assetId:"art",displayName:"人物",mimeType:"image/png",url:"data:image/png;base64,AA=="}];let core=dispatchPlayerCoreIntentV1(createPlayerCore(project),project,{kind:"primary"});core=dispatchPlayerCoreIntentV1(core,project,{kind:"primary"});const before=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters.find(c=>c.slot === "b")!;core=dispatchPlayerCoreIntentV1(core,project,{kind:"primary"});const next=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core),media).characters.find(c=>c.slot === "b")!;
 expect(next).toMatchObject({entranceStartDelay:400,idleStartDelay:750,exitStartDelay:750,exitSyncPhase:"entrance",exitSyncOrigin:before.motionKey,motionKey:before.motionKey,motionIdleKey:before.motionIdleKey});expect(next.motion?.composition?.reaction).toBeUndefined();expect(storyMotionStyle(next.motion,next.reactionStartDelay,next.exitStartDelay,next.idleStartDelay,next.entranceStartDelay).animationDelay).toBe("400ms, 750ms, 750ms");
});
it("overrides speed per phase, adds phase offsets once and follows each actual exit dependency",()=>{
 const f=fixture(),plan=groupPerformanceApplication(f.project,f.rows,"line",f.id,["a","b"],recipe,{},f.create,{b:{offset:100,phases:{entrance:{speed:100,offset:50},reaction:{speed:150,offset:200}}}}),b=plan.results[1]!.motion;
 expect(b.composition).toMatchObject({entranceDelay:550,entrance:{duration:600},idleDelay:0,reaction:{duration:400},reactionTail:[{clip:{duration:200},delay:100}],reactionDelay:350,exitDelay:50,exit:{duration:350}});expect(b.duration).toBe(1000);expect(storyMotionTimings(b)).toEqual({entrance:550,idle:1150,reaction:1500,exit:2850});
 expect(()=>groupPerformanceApplication(f.project,f.rows,"line",f.id,["a"],recipe,{},f.create,{a:{offset:0,phases:{entrance:{offset:200}}}})).toThrow(/a.*持续表现.*等待/);
 const skipped={...recipe,timing:{...recipe.timing!,phases:["idle" as const]}},base=groupPerformanceApplication(f.project,f.rows,"line",f.id,["a"],skipped,{},f.create),untouched=groupPerformanceApplication(f.project,f.rows,"line",f.id,["a"],skipped,{},f.create,{a:{offset:0,phases:{reaction:{offset:5000,speed:25}}}});expect(untouched.results).toEqual(base.results);
 for(const phases of [{wrong:{speed:100}},{reaction:{speed:24}},{idle:{offset:NaN}},{exit:{offset:5001}},{reaction:{stagger:1}},[]])expect(validGroupActorTiming({offset:0,phases})).toBe(false);
});
