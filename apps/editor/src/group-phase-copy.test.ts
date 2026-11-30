import {expect,it} from "vitest";
import {createProjectTemplate} from "@world-studio/project-domain";
import {extractCharacterMotionFragment} from "./character-motion-fragments";
import {BUILTIN_MOTION_PRESETS,selectedObjectMotion} from "./motion-presets";
import {createStudioSessionFromCanonical} from "./studio-session";
import {groupPerformanceApplication,groupPerformanceRules} from "./character-group-performance";
import {exportGroupCasts,importGroupCasts,type CharacterGroupCast} from "./character-group-cast";
import {castPlanDraft,castPlanWithDraft,copyGroupPhases,DEFAULT_PHASE_COPY,rolePhaseCopyActors,scenePhaseCopyActors} from "./group-phase-copy";
const breathe=BUILTIN_MOTION_PRESETS.find(p=>p.name==="呼吸中的轻轻点头")!.motion,float=BUILTIN_MOTION_PRESETS.find(p=>p.name==="悬浮登场与惊讶")!.motion;
function plan():CharacterGroupCast {return {version:1,name:"两种回应",recipe:{name:"共同悬浮",source:float,rules:groupPerformanceRules(float),scope:"keep",timing:{speed:125,stagger:100,phases:["entrance","idle","reaction","exit"]}},roles:[{key:"a",label:"点头的人",effects:{source:breathe,rules:{...groupPerformanceRules(breathe),reaction:{mode:"replace",content:"all",parts:[],fragment:extractCharacterMotionFragment({...breathe,composition:{...breathe.composition!,reaction:{...breathe.composition!.reaction!,duration:900},reactionDelay:80}},"reaction","点头900")}}},timing:{offset:40,speed:200,phases:{reaction:{offset:30}}}},{key:"b",label:"惊讶的人",timing:{offset:60,speed:175,phases:{idle:{speed:150,offset:20},reaction:{offset:70}}}}]};}
function native(draft:ReturnType<typeof castPlanDraft>){const p=createProjectTemplate("阶段复制","018f08d8-71a1-7bc2-a627-2f4a843ee155"),id=p.manifest.entrySceneId,project={...p,assets:{...p.assets,assets:[{assetId:"art",kind:"character"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[...["a","b"].map((slot,i)=>({id:`show_${slot}`,kind:"direction",command:"show",summary:`asset=art action=show slot=${slot} x=${20+i*50} y=80 z=${i*10} motion=none`})),{id:"line",kind:"narration",textId:"words",text:"一起回应。"},{id:"end",kind:"end",endingName:"完成"}]}}},rows=createStudioSessionFromCanonical(project).project.scenes[0]!.statements;let serial=0;return {project,rows,result:groupPerformanceApplication(project,rows,"line",id,draft.slots,draft.recipe,draft.overrides,p=>`${p}_${++serial}`,draft.timing,[],draft.effects)};}
it("copies raw reaction parameters to another actor without rescaling twice or changing other stages and identities",()=>{
 const original=plan(),draft=castPlanDraft(original),copied=copyGroupPhases(draft,rolePhaseCopyActors(original),"a",["b"],DEFAULT_PHASE_COPY);expect(copied.issues).toEqual([]);expect(copied.changed).toBe(true);const next=copied.value!,saved=castPlanWithDraft(original,next);
 expect(saved.roles[0]).toEqual(original.roles[0]);expect(next.recipe).toBe(draft.recipe);expect(next.timing).toEqual(draft.timing);expect(next.effects!.b!.source).toBeUndefined();expect(next.effects!.b!.rules!.reaction!.fragment!.motion.composition!.reaction!.duration).toBe(900);
 const before=native(draft),after=native(next);expect(after.result.results[0]!.effective).toEqual(before.result.results[0]!.effective);expect(after.result.results[1]!.effective.duration).toBe(before.result.results[1]!.effective.duration);expect(after.result.results[1]!.effective.composition!.reaction).toMatchObject({kind:"nod",duration:514,repeat:2});expect(JSON.stringify(after.result.operations)).toContain("asset=art slot=b");expect(importGroupCasts(exportGroupCasts([saved]))[0]).toEqual(saved);
});
it("borrows only rhythm, preserves target kind and delay for shape/parts, and optionally pins effective phase speed",()=>{
 const original=plan(),draft=castPlanDraft(original),actors=rolePhaseCopyActors(original),rhythm=copyGroupPhases(draft,actors,"a",["b"],{...DEFAULT_PHASE_COPY,content:"rhythm",phaseTiming:true}).value!;
 expect(rhythm.timing.b).toMatchObject({offset:60,speed:175,phases:{idle:{speed:150,offset:20},reaction:{speed:200,offset:30}}});const output=native(rhythm).result.results[1]!.effective;expect(output.composition!.reaction).toMatchObject({kind:"shake",duration:450,repeat:2});expect(rhythm.effects!.b!.rules!.reaction!.fragment!.delay).toBe(80);
 const shape=copyGroupPhases(draft,actors,"a",["b"],{...DEFAULT_PHASE_COPY,content:"shape"}).value!,parts=copyGroupPhases(draft,actors,"a",["b"],{...DEFAULT_PHASE_COPY,content:"parts",parts:["rotation"]}).value!;
 for(const value of [shape,parts]){const f=value.effects!.b!.rules!.reaction!.fragment!;expect(f.motion.composition!.reaction).toMatchObject({kind:"shake",duration:250,repeat:3});expect(f.delay).toBe(150);}
});
it("copies cancellation or keep policies without requiring action data and leaves all other phase flags intact",()=>{
 const seed=plan(),original:CharacterGroupCast={...seed,roles:[{...seed.roles[0]!,overrides:{reaction:"cancel"}},seed.roles[1]!]};const draft=castPlanDraft(original),result=copyGroupPhases(draft,rolePhaseCopyActors(original),"a",["b"],{...DEFAULT_PHASE_COPY,mode:"source"});expect(result.issues).toEqual([]);expect(result.value!.overrides.b!.reaction).toBe("cancel");expect(result.value!.effects).toEqual(draft.effects);
 expect(copyGroupPhases(draft,rolePhaseCopyActors(original),"a",["b"],DEFAULT_PHASE_COPY).issues.join()).toContain("没有动作");
});
it("uses 100 percent and zero stage offset when the source stage is kept or excluded from timing",()=>{
 const original=plan(),draft=castPlanDraft(original),actors=rolePhaseCopyActors(original),options={...DEFAULT_PHASE_COPY,content:"none" as const,mode:"target" as const,phaseTiming:true};
 const kept=copyGroupPhases(draft,actors.map(a=>a.slot==="a"?{...a,modes:{...a.modes,reaction:"keep"}}:a),"a",["b"],options).value!;expect(kept.timing.b!.phases!.reaction).toEqual({speed:100,offset:0});
 const excluded=copyGroupPhases({...draft,recipe:{...draft.recipe,timing:{...draft.recipe.timing!,phases:["idle"]}}},actors,"a",["b"],options).value!;expect(excluded.timing.b!.phases!.reaction).toEqual({speed:100,offset:0});
});
it("rejects all targets atomically on one incompatible phase, self selection, stale identity or locks",()=>{
 const original=plan(),draft=castPlanDraft(original),actors=rolePhaseCopyActors(original),missing={...actors[1]!,slot:"c",label:"没有反应",fragments:{}},before=structuredClone(draft);
 const failed=copyGroupPhases({...draft,slots:[...draft.slots,"c"]},[...actors,missing],"a",["b","c"],{...DEFAULT_PHASE_COPY,content:"rhythm"});expect(failed.value).toBeNull();expect(failed.issues.join()).toContain("没有反应");expect(draft).toEqual(before);
 expect(copyGroupPhases(draft,actors,"a",["a"],DEFAULT_PHASE_COPY).value).toBeNull();expect(copyGroupPhases(draft,[actors[0]!,{...actors[1]!,locked:true}],"a",["b"],DEFAULT_PHASE_COPY).value).toBeNull();expect(copyGroupPhases(draft,actors,"gone",["b"],DEFAULT_PHASE_COPY).value).toBeNull();
});
it("preserves exit anchor and delay in partial copies and diagnoses unresolved role definitions",()=>{
 const original=plan(),draft=castPlanDraft(original),actors=rolePhaseCopyActors(original),exit=(delay:number,after:"after-reaction"|"at-time")=>({name:"退场",phase:"exit" as const,motion:{kind:"none" as const,duration:700,strength:1,easing:"ease-in-out" as const,repeat:1,composition:{sequence:"together" as const,idleDelay:0,reactionDelay:0,exit:{kind:"slide-out" as const,duration:700,strength:1,easing:"ease-in-out" as const,repeat:1,direction:"right" as const,distance:40,scale:.8},exitAfter:"at-time" as const,exitDelay:0}},delay,exitAfter:after});
 const contexts=actors.map((a,i)=>({...a,fragments:{...a.fragments,exit:exit(i?350:80,i?"after-reaction":"at-time")}})),result=copyGroupPhases(draft,contexts,"a",["b"],{...DEFAULT_PHASE_COPY,phases:["exit"],content:"parts",parts:["scale"]});expect(result.issues).toEqual([]);expect(result.value!.effects!.b!.rules!.exit!.fragment).toMatchObject({delay:350,exitAfter:"after-reaction"});
 const unresolved={...original,roles:original.roles.map((r,i)=>i?r:{...r,effects:{...r.effects,rules:{reaction:{...r.effects!.rules!.reaction!,content:"rhythm" as const}}}})};expect(copyGroupPhases(castPlanDraft(unresolved),rolePhaseCopyActors(unresolved),"a",["b"],DEFAULT_PHASE_COPY).issues.join()).toContain("对应场景");
});
it("resolves a scene actor's partial rules before timing rather than copying the baked preview",()=>{
 const original=plan(),draft=castPlanDraft(original),base=native(draft),partial={...draft,effects:{...draft.effects,a:{...draft.effects!.a,rules:{...draft.effects!.a!.rules,reaction:{...draft.effects!.a!.rules!.reaction!,content:"rhythm" as const}}}}};
 // Supply a real native baseline with an existing reaction for rhythm-only authoring.
 const rows=base.result.rows,people=[{slot:"a",label:"来源",assetId:"art"},{slot:"b",label:"目标",assetId:"art"}],contexts=scenePhaseCopyActors(rows,"line",partial,people,[],[]);
 expect(contexts[0]!.fragments.reaction!.motion.composition!.reaction).toMatchObject({kind:"nod",duration:900});const copied=copyGroupPhases(partial,contexts,"a",["b"],DEFAULT_PHASE_COPY);expect(copied.value).not.toBeNull();expect(copied.value!.effects!.b!.rules!.reaction!.fragment!.motion.composition!.reaction!.duration).not.toBe(selectedObjectMotion(rows,"line","character","a")!.composition!.reaction!.duration);
});
