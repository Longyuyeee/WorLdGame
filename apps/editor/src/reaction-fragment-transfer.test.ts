import {expect,it} from "vitest";
import {readStoryMotion,storyMotionReactionSteps,storyMotionTimings} from "@world-studio/story-language";
import {selectReactionFragment,transferReactionFragment,type ReactionFragmentTransfer} from "./reaction-fragment-transfer";
import {extractCharacterMotionFragment} from "./character-motion-fragments";
import {reactionTimelineSchedule} from "./character-reaction-timeline";
import {setCharacterReactionSteps} from "./character-reaction-sequence";
const motion=readStoryMotion("show","show",{motion:"float",motionDuration:"2400ms",motionLoop:"true",motionEnter:"fade-in",motionEnterDuration:"400ms",motionEnterDelay:"100ms",motionSequence:"after-entry",motionReaction:"nod",motionReactionDuration:"400ms",motionReactionRepeat:"2",motionReactionDelay:"150ms",motionReaction2:"pulse",motionReaction2Duration:"600ms",motionReaction2Delay:"300ms",motionExit:"fade-out",motionExitDuration:"700ms",motionExitAfter:"after-reaction",motionExitDelay:"100ms"})!;
const raw=readStoryMotion("show","show",{motion:"none",motionReaction:"shake",motionReactionDuration:"300ms",motionReactionRepeat:"3",motionReactionOffsetX:"20",motionReactionOffsetY:"-4",motionReactionRotation:"12",motionReactionScale:"1.2",motionReactionPivotX:"25",motionReactionPivotY:"75",motionReactionPath:"bezier",motionReactionControl1X:"6",motionReactionControl1Y:"-8",motionReactionControl2X:"12",motionReactionControl2Y:"-6",motionReaction2:"nod",motionReaction2Duration:"500ms",motionReaction2Delay:"120ms",motionReaction3:"pulse",motionReaction3Duration:"600ms",motionReaction3Delay:"230ms"})!;
const fragment=extractCharacterMotionFragment(raw,"reaction","自定回应"),base:ReactionFragmentTransfer={sources:[0],mode:"insert",at:1,remove:1,before:200,after:350,gaps:"source",gap:50,targets:[1],content:"all",parts:[]};
it("picks arbitrary source clips in order without including skipped playback or leaking library references",()=>{
 const before=structuredClone(fragment),picked=selectReactionFragment(fragment,[2,0],"选段"),steps=storyMotionReactionSteps(picked.motion);
 expect(steps.map(s=>[s.clip.kind,s.delay])).toEqual([["shake",0],["pulse",230]]);expect(picked.delay).toBe(0);expect(steps[0]!.clip.shape).not.toBe(storyMotionReactionSteps(fragment.motion)[0]!.clip.shape);expect(fragment).toEqual(before);
 expect(()=>selectReactionFragment(fragment,[1,1])).toThrow();expect(()=>selectReactionFragment(fragment,[NaN])).toThrow();expect(()=>selectReactionFragment(fragment,[])).toThrow();
});
it("inserts several clips with explicit joins, preserves source internal gaps, other phases and the target's phase anchor",()=>{
 const before=structuredClone(motion),result=transferReactionFragment(motion,fragment,{...base,sources:[0,2]}),steps=storyMotionReactionSteps(result.motion);
 expect(result.index).toBe(1);expect(steps.map(s=>[s.clip.kind,s.delay])).toEqual([["nod",0],["shake",200],["pulse",230],["pulse",350]]);
 expect(reactionTimelineSchedule(result.motion).map(s=>s.start)).toEqual([650,1650,2780,3730]);expect(result.motion.composition!.reactionDelay).toBe(150);expect(result.motion.composition!.entrance).toEqual(motion.composition!.entrance);expect(result.motion.composition!.exit).toEqual(motion.composition!.exit);expect(result.motion.kind).toBe("float");expect(storyMotionTimings(result.motion).exit).toBe(4430);expect(motion).toEqual(before);
});
it("prepends at the existing phase reference, replaces a range with a different count, and optionally sets uniform internal gaps",()=>{
 const prepend=transferReactionFragment(motion,{...fragment,delay:4000},{...base,at:0,before:180,sources:[1,2],gaps:"custom",gap:80}).motion;
 expect(prepend.composition!.reactionDelay).toBe(180);expect(reactionTimelineSchedule(prepend)[0]!.start).toBe(680);expect(storyMotionReactionSteps(prepend).map(s=>s.delay)).toEqual([0,80,350,300]);
 const replaced=transferReactionFragment(motion,fragment,{...base,mode:"replace",at:0,remove:2,before:150,sources:[0,1,2]}).motion;
 expect(storyMotionReactionSteps(replaced).map(s=>s.clip.kind)).toEqual(["shake","nod","pulse"]);expect(replaced.composition!.exitAfter).toBe("after-reaction");
});
it("borrows one source into multiple targets or maps a picked sequence, preserving target type, waits and unselected dimensions",()=>{
 const rotation=transferReactionFragment(motion,fragment,{...base,mode:"borrow",targets:[0,1],content:"parts",parts:["rotation","pivot"]}).motion;
 const clips=storyMotionReactionSteps(rotation);expect(clips.map(s=>[s.clip.kind,s.clip.duration,s.delay])).toEqual([["nod",400,0],["pulse",600,300]]);expect(clips[0]!.clip.shape).toMatchObject({x:0,y:3,rotation:12,pivotX:25,pivotY:75});expect(rotation.composition!.reactionDelay).toBe(150);
 const mapped=transferReactionFragment(motion,fragment,{...base,mode:"borrow",sources:[0,2],targets:[1,0]}).motion;expect(storyMotionReactionSteps(mapped).map(s=>s.clip.kind)).toEqual(["shake","pulse"]);expect(storyMotionReactionSteps(mapped)[1]!.delay).toBe(300);
 expect(()=>transferReactionFragment(motion,fragment,{...base,mode:"borrow",sources:[0,1],targets:[1]})).toThrow("段数须相同");expect(()=>transferReactionFragment(motion,fragment,{...base,mode:"borrow",content:"parts",parts:[]})).toThrow();expect(()=>transferReactionFragment(motion,fragment,{...base,mode:"borrow",content:"parts",parts:["path-timing"]})).toThrow("目标没有路径");
});
it("rejects invalid joins, stale targets, six-clip overflow and a sequence beyond 120 seconds atomically",()=>{
 const before=structuredClone(motion);
 for(const patch of [{before:NaN},{before:-1},{after:5001},{at:7},{mode:"replace" as const,remove:3},{mode:"borrow" as const,targets:[9]},{sources:[0,1,2,2]}])expect(()=>transferReactionFragment(motion,fragment,{...base,...patch})).toThrow();
 const six=setCharacterReactionSteps(motion,Array.from({length:6},()=>storyMotionReactionSteps(motion)[0]!));expect(()=>transferReactionFragment(six,fragment,base)).toThrow("超过6段");
 const long=setCharacterReactionSteps(motion,Array.from({length:3},()=>({clip:{kind:"nod",duration:5000,strength:1,easing:"linear",repeat:8} as const,delay:0})));expect(()=>transferReactionFragment(long,fragment,base)).toThrow("120秒");expect(motion).toEqual(before);
});
