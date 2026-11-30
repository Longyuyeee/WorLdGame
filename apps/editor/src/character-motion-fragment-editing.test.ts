import { expect,it } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import { readStoryMotion,storyMotionParameters,storyMotionReactionSteps } from "@world-studio/story-language";
import { applyCharacterMotionFragment,extractCharacterMotionFragment,readCharacterMotionFragments,validateCharacterMotionFragment,writeCharacterMotionFragments } from "./character-motion-fragments";
import { characterFragmentChanges,characterFragmentEditingMotion,characterFragmentEqual,characterFragmentPreview,editCharacterMotionFragment } from "./character-motion-fragment-editing";
import { validateMotionPreset } from "./motion-presets";
const full=readStoryMotion("show","show",{motion:"float",motionDuration:"2400ms",motionLoop:"true",motionEnter:"rise-in",motionEnterDuration:"800ms",motionIdleDelay:"100ms",motionReaction:"nod",motionReactionDuration:"500ms",motionReactionRepeat:"2",motionReactionDelay:"150ms",motionReaction2:"shake",motionReaction2Duration:"250ms",motionReaction2Delay:"200ms",motionExit:"slide-out",motionExitAfter:"after-reaction",motionExitDelay:"300ms",motionExitDirection:"left",motionExitDistance:"96"})!;
it("edits all four portable fragment types without losing their own timing or exit reference",()=>{
 for(const phase of ["entrance","idle","reaction","exit"] as const){
  const original=extractCharacterMotionFragment(full,phase,phase),editing=characterFragmentEditingMotion(original);
  expect(editCharacterMotionFragment(original,editing)).toEqual(original);
  const next=editCharacterMotionFragment(original,phase === "idle"?{...editing,duration:4100}:{...editing,composition:{...editing.composition!,...(phase === "entrance"?{entrance:{...editing.composition!.entrance!,duration:950}}:phase === "reaction"?{reaction:{...editing.composition!.reaction!,duration:650}}:{exit:{...editing.composition!.exit!,distance:144}})}});
  expect(validateCharacterMotionFragment(next)).toBe(true);expect(characterFragmentEqual(original,next)).toBe(false);
  const p=createProjectTemplate("片段编辑","018f08d8-71a1-7bc2-a627-2f4a843ee150"),saved=loadProject(saveProject(writeCharacterMotionFragments(p,[next])));
  expect(readCharacterMotionFragments(saved)).toEqual([next]);expect(saved.scripts).toEqual(p.scripts);
  if(phase === "exit"){expect(next.exitAfter).toBe("after-reaction");expect(next.motion.composition?.exitAfter).toBe("at-time");}
 }
});
it("keeps incomplete drafts editable while refusing to save or apply them",()=>{
 const fragment=extractCharacterMotionFragment(full,"reaction","回应"),m=characterFragmentEditingMotion(fragment);
 const incomplete=editCharacterMotionFragment(fragment,{...m,composition:{...m.composition!,reactionDelay:NaN,reaction:{...m.composition!.reaction!,duration:NaN}}});
 expect(incomplete.delay).toBeNaN();expect(incomplete.motion.composition?.reaction?.duration).toBeNaN();expect(validateCharacterMotionFragment(incomplete)).toBe(false);
 expect(()=>applyCharacterMotionFragment(full,incomplete)).toThrow("片段参数无效");expect(validateCharacterMotionFragment(fragment)).toBe(true);
});
it("previews only the chosen fragment with a compilable motion, including delayed idle and dependent exits",()=>{
 for(const phase of ["entrance","idle","reaction","exit"] as const){
  const fragment=extractCharacterMotionFragment(full,phase,phase),before=JSON.stringify(fragment),preview=characterFragmentPreview(fragment);
  expect(validateMotionPreset({name:"独立预览",target:"character",motion:preview})).toBe(true);
  expect(readStoryMotion("show","show",storyMotionParameters(preview))).toEqual(preview);
  if(phase === "idle"){expect(preview.phaseModes).toEqual({entrance:"cancel",idle:"replace",reaction:"cancel",exit:"cancel"});expect(preview.composition?.idleDelay).toBe(100);}
  if(phase === "exit")expect(preview.composition).toMatchObject({exitAfter:"at-time",exitDelay:300});
  expect(JSON.stringify(fragment)).toBe(before);
 }
 const group=extractCharacterMotionFragment(full,"reaction","整组"),single=characterFragmentPreview(group,1);
 expect(storyMotionReactionSteps(single)).toHaveLength(1);expect(single.composition?.reaction?.kind).toBe("shake");expect(single.composition?.reactionDelay).toBe(0);
 expect(()=>characterFragmentPreview(group,8)).toThrow("不存在");
});
it("shows readable changes for timing, pose, added steps and restored parameters regardless of key order",()=>{
 const original=extractCharacterMotionFragment(full,"reaction","回应"),m=characterFragmentEditingMotion(original),draft=editCharacterMotionFragment(original,{...m,composition:{...m.composition!,reaction:{...m.composition!.reaction!,duration:750,shape:{x:-20,y:-5,rotation:-8,scale:1.02}},reactionTail:[...m.composition!.reactionTail!,{clip:{kind:"pulse",duration:800,strength:1,easing:"linear",repeat:1},delay:450}]}});
 const changes=characterFragmentChanges(original,draft);
 expect(changes).toContainEqual({label:"第1段节奏",before:"500ms × 2 · 缓入缓出",after:"750ms × 2 · 缓入缓出"});
 expect(changes.find(c=>c.label === "第1段方向与幅度")?.after).toContain("横移-20px");expect(changes.find(c=>c.label === "第3段效果")?.before).toBe("无");
 expect(characterFragmentChanges(original,original)).toEqual([]);expect(characterFragmentEqual(original,{delay:original.delay,phase:original.phase,motion:original.motion,name:original.name})).toBe(true);
});
it("controls the append seam independently and retains every internal source gap and the destination start",()=>{
 const fragment=extractCharacterMotionFragment(full,"reaction","整组"),unchanged=JSON.stringify([full,fragment]);
 for(const gap of [0,650,5000]){
  const result=applyCharacterMotionFragment(full,fragment,"all","append",undefined,gap);
  expect(storyMotionReactionSteps(result).map(step=>step.delay)).toEqual([0,200,gap,200]);expect(result.composition?.reactionDelay).toBe(150);
 }
 for(const gap of [NaN,-1,5001,1.2])expect(()=>applyCharacterMotionFragment(full,fragment,"all","append",undefined,gap)).toThrow("间隔");
 expect(JSON.stringify([full,fragment])).toBe(unchanged);
});
