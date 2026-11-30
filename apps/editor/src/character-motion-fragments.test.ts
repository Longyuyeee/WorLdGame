import { expect,it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { readStoryMotion, storyMotionParameters, storyMotionReactionSteps } from "@world-studio/story-language";
import { applyCharacterMotionFragment, exportCharacterMotionFragment, extractCharacterMotionFragment, importCharacterMotionFragment, readCharacterMotionFragments, validateCharacterMotionFragment, writeCharacterMotionFragments } from "./character-motion-fragments";
import { beginCharacterPhaseEditing, setCharacterPhaseMode } from "./character-motion-phases";
import { validateMotionPreset } from "./motion-presets";
const full=readStoryMotion("show","show",{motion:"float",motionDuration:"2400ms",motionLoop:"true",motionOffsetX:"10",motionOffsetY:"-12",motionRotation:"1",motionScale:"1.008",motionEnter:"rise-in",motionEnterDuration:"800ms",motionIdleDelay:"100ms",motionReaction:"nod",motionReactionDuration:"500ms",motionReactionRepeat:"2",motionReactionDelay:"150ms",motionReaction2:"shake",motionReaction2Duration:"250ms",motionReaction2Delay:"200ms",motionReaction3:"pulse",motionReaction3Duration:"600ms",motionReaction3Delay:"350ms",motionExit:"slide-out",motionExitAfter:"after-reaction",motionExitDelay:"300ms",motionExitDirection:"left",motionExitDistance:"96"})!;
const project=()=>createProjectTemplate("动作片段","018f08d8-71a1-7bc2-a627-2f4a843ee150");
it("extracts each phase independently and preserves its own timing without carrying other phases",()=>{
 const fragments=(["entrance","idle","reaction","exit"] as const).map(phase=>extractCharacterMotionFragment(full,phase,phase));
 expect(fragments.every(validateCharacterMotionFragment)).toBe(true);
 expect(fragments[0]!.motion.composition?.reaction).toBeUndefined();expect(fragments[1]).toMatchObject({delay:100,motion:{kind:"float",loop:true}});expect(fragments[1]!.motion.composition).toBeUndefined();
 expect(fragments[2]).toMatchObject({delay:150});expect(storyMotionReactionSteps(fragments[2]!.motion).map(step=>step.delay)).toEqual([0,200,350]);
 expect(fragments[3]).toMatchObject({exitAfter:"after-reaction",delay:300,motion:{kind:"none",composition:{exit:{direction:"left",distance:96},exitAfter:"at-time"}}});
});
it("saves a selected reaction without its previous gap and round-trips a standalone cross-project fragment",()=>{
 const part=extractCharacterMotionFragment(full,"reaction","一个轻颤",1);
 expect(storyMotionReactionSteps(part.motion)).toHaveLength(1);expect(part.delay).toBe(0);expect(part.motion.composition?.reaction?.kind).toBe("shake");
 expect(importCharacterMotionFragment(exportCharacterMotionFragment(part))).toEqual(part);
 const saved=loadProject(saveProject(writeCharacterMotionFragments(project(),[part])));
 expect(readCharacterMotionFragments(saved)).toEqual([part]);expect(saved.scripts).toEqual(project().scripts);
});
it("applies one stage while keeping unrelated actual phases, and preserves explicit local phase choices",()=>{
 const fragment=extractCharacterMotionFragment(full,"idle","浮动"),plain=readStoryMotion("show","show",{motion:"nod"})!;
 const first=applyCharacterMotionFragment(plain,fragment,"all","replace",full);
 expect(first.phaseModes).toEqual({entrance:"keep",idle:"replace",reaction:"keep",exit:"keep"});expect(first.kind).toBe("float");expect(first.composition?.idleDelay).toBe(100);
 const draft=setCharacterPhaseMode(beginCharacterPhaseEditing(full),"entrance","cancel",full),result=applyCharacterMotionFragment(draft,fragment,"all","replace",full);
 expect(result.phaseModes?.entrance).toBe("cancel");expect(result.phaseModes?.reaction).toBe("replace");expect(validateMotionPreset({name:"结果",target:"character",motion:result})).toBe(true);
});
it("copies only pose into a chosen reaction without changing type, rhythm, order or positional gaps",()=>{
 const source=readStoryMotion("show","show",{motion:"shake",motionDuration:"300ms",motionRepeat:"3",motionOffsetX:"-18",motionOffsetY:"0",motionRotation:"-2",motionScale:"1"})!,part=extractCharacterMotionFragment(source,"reaction","向左回应");
 const saved=JSON.stringify([full,part]),result=applyCharacterMotionFragment(full,part,"shape",0);
 expect(result.composition?.reaction).toMatchObject({kind:"nod",duration:500,repeat:2,shape:{x:-18,y:0,rotation:-2,scale:1}});expect(result.composition?.reactionTail).toEqual(full.composition!.reactionTail);expect(result.composition?.reactionDelay).toBe(150);expect(JSON.stringify([full,part])).toBe(saved);
});
it("copies only group rhythm by matching positions while keeping each target pose and kind",()=>{
 const source={...full,composition:{...full.composition!,reaction:{...full.composition!.reaction!,duration:800,repeat:3},reactionTail:full.composition!.reactionTail!.map(step=>({...step,delay:100}))}};
 const result=applyCharacterMotionFragment(full,extractCharacterMotionFragment(source,"reaction","慢回应"),"rhythm");
 expect(result.composition?.reaction).toMatchObject({kind:"nod",duration:800,repeat:3});expect(result.composition?.reactionTail!.map(step=>step.delay)).toEqual([100,100]);expect(result.shape).toEqual(full.shape);expect(result.composition?.entrance).toEqual(full.composition!.entrance);
});
it("appends single or grouped reactions, replaces a position, and refuses over-capacity or mismatched partial reuse",()=>{
 const one=extractCharacterMotionFragment(full,"reaction","强调",2),appended=applyCharacterMotionFragment(full,one,"all","append");
 expect(storyMotionReactionSteps(appended)).toHaveLength(4);expect(appended.composition?.reactionTail?.at(-1)?.delay).toBe(200);
 const replaced=applyCharacterMotionFragment(full,one,"all",1);expect(storyMotionReactionSteps(replaced).map(step=>step.clip.kind)).toEqual(["nod","pulse","pulse"]);expect(replaced.composition?.reactionTail?.[0]?.delay).toBe(200);
 const six=applyCharacterMotionFragment(full,extractCharacterMotionFragment(full,"reaction","整组"),"all","append");expect(storyMotionReactionSteps(six)).toHaveLength(6);
 expect(()=>applyCharacterMotionFragment(six,one,"all","append")).toThrow("六段");expect(()=>applyCharacterMotionFragment(full,one,"shape")).toThrow("段数");expect(()=>applyCharacterMotionFragment(full,one,"rhythm","append")).toThrow("全部参数");
});
it("retains target idle pose when importing rhythm, and preserves exit anchors outside a standalone fragment",()=>{
 const slow=readStoryMotion("show","show",{motion:"breathe",motionDuration:"4000ms",motionRepeat:"3"})!;
 const result=applyCharacterMotionFragment(full,extractCharacterMotionFragment(slow,"idle","缓慢"),"rhythm");expect(result).toMatchObject({kind:"float",duration:4000,repeat:3,loop:false,shape:full.shape});
 const exit=applyCharacterMotionFragment(full,extractCharacterMotionFragment(full,"exit","告别"));expect(exit.composition).toMatchObject({exitAfter:"after-reaction",exitDelay:300,exit:{direction:"left",distance:96}});
});
it("repairs exit references when cancelling a phase, and rejects empty or invalid fragment libraries",()=>{
 const cancelled=setCharacterPhaseMode(beginCharacterPhaseEditing(full),"reaction","cancel",full);expect(cancelled.composition?.exitAfter).toBe("at-time");
 const invalid={...beginCharacterPhaseEditing(full),composition:{...full.composition!,reaction:{...full.composition!.reaction!,duration:NaN}}};
 expect(validateMotionPreset({name:"取消空值",target:"character",motion:setCharacterPhaseMode(invalid,"reaction","cancel",full)})).toBe(true);
 expect(validateMotionPreset({name:"保留空值",target:"character",motion:setCharacterPhaseMode(invalid,"reaction","keep",full)})).toBe(true);
 const part=extractCharacterMotionFragment(full,"reaction","片段",0);
 for(const broken of [{...part,script:"bad"},{...part,delay:NaN},{...part,phase:"camera"},{...part,motion:{...part.motion,phaseModes:{}}}])expect(validateCharacterMotionFragment(broken)).toBe(false);
 expect(()=>writeCharacterMotionFragments(project(),[part,part])).toThrow();expect(()=>writeCharacterMotionFragments(project(),Array.from({length:65},(_,i)=>({...part,name:String(i)})))).toThrow();
 expect(()=>importCharacterMotionFragment(JSON.stringify({format:"world-character-motion-fragment",schemaVersion:1,fragment:{...part,delay:Infinity}}))).toThrow();expect(()=>extractCharacterMotionFragment({kind:"none",duration:700,strength:1,easing:"linear",repeat:1},"idle","空白")).toThrow();
 expect(readStoryMotion("show","show",storyMotionParameters(cancelled))).toEqual(cancelled);
});
