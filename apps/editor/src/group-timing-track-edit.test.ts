import {expect,it} from "vitest";
import {readStoryMotion,STORY_MOTION_PHASES} from "@world-studio/story-language";
import {applyGroupPerformanceTiming,DEFAULT_GROUP_TIMING,groupTimingTracks} from "./character-group-timing";
import {editGroupTimingTrack,type GroupTimingSource} from "./group-timing-track-edit";
const modes={entrance:"replace",idle:"replace",reaction:"replace",exit:"replace"} as const;
const motion={...readStoryMotion("show","show",{motion:"breathe",motionDuration:"2000ms",motionRepeat:"2",motionEnter:"rise-in",motionEnterDuration:"600ms",motionEnterDelay:"100ms",motionSequence:"after-entry",motionIdleDelay:"50ms",motionReaction:"nod",motionReactionDuration:"600ms",motionReactionRepeat:"2",motionReactionDelay:"200ms",motionReaction2:"shake",motionReaction2Duration:"300ms",motionReaction2Repeat:"2",motionReaction2Delay:"150ms",motionExit:"fade-out",motionExitDuration:"700ms",motionExitAfter:"after-reaction",motionExitDelay:"250ms"})!,handoff:"phases" as const,phaseModes:modes};
const source:GroupTimingSource={motion,modes,rank:0},shared={...DEFAULT_GROUP_TIMING,phases:STORY_MOTION_PHASES};
it("moves an entrance with its dependent starts, or freezes the other starts when explicitly requested",()=>{
 const next=editGroupTimingTrack(source,shared,undefined,"entrance",{kind:"start",value:300});
 expect(next.tracks.map(t=>t.start)).toEqual([300,950,1100,3300]);expect(next.timing.phases).toEqual({entrance:{offset:200},idle:{offset:200},reaction:{offset:200},exit:{offset:200}});
 const alone=editGroupTimingTrack(source,shared,undefined,"entrance",{kind:"start",value:125,follow:false});expect(alone.tracks.map(t=>t.start)).toEqual([125,750,900,3100]);expect(alone.timing.phases).toEqual({entrance:{offset:25}});
 expect(()=>editGroupTimingTrack(source,shared,undefined,"entrance",{kind:"start",value:300,follow:false})).toThrow("持续表现调整后等待");
});
it("resizes from the original source, scales reaction clips and gaps, and retains all other personal settings",()=>{
 const personal={offset:100,speed:100,phases:{reaction:{offset:80},idle:{speed:125}}};
 const first=editGroupTimingTrack(source,shared,personal,"reaction",{kind:"duration",value:975});expect(first.timing).toEqual({...personal,phases:{...personal.phases,reaction:{offset:80,speed:200}}});expect(first.actual).toBe(975);
 const native=applyGroupPerformanceTiming(motion,modes,shared,0,first.timing);expect(native.composition?.reactionTail?.[0]).toMatchObject({clip:{duration:150},delay:75});expect(native.composition?.reaction?.duration).toBe(300);
 const second=editGroupTimingTrack(source,shared,first.timing,"reaction",{kind:"duration",value:1950});expect(second.timing.phases?.reaction?.speed).toBe(100);expect(second.timing.phases?.idle).toEqual({speed:125});expect(motion.composition?.reaction?.duration).toBe(600);
});
it("resizes repeated idle duration as a whole and looping idle as one period, with native rounding",()=>{
 const repeated=editGroupTimingTrack(source,shared,undefined,"idle",{kind:"duration",value:2000});expect(repeated.timing.phases?.idle?.speed).toBe(200);
 const loop={...source,motion:{...motion,loop:true}},next=editGroupTimingTrack(loop,shared,undefined,"idle",{kind:"duration",value:1500});expect(next.actual).toBe(1504);expect(next.timing.phases?.idle?.speed).toBe(133);expect(next.tracks.find(t=>t.phase==="idle")?.loop).toBe(true);
});
it("blocks inactive phases and invalid endpoints without mutating their source draft",()=>{
 const personal={offset:0,phases:{reaction:{offset:80,speed:200}}},before=JSON.stringify(personal);
 for(const value of [-1,0,100000,NaN])expect(()=>editGroupTimingTrack(source,shared,personal,"reaction",{kind:"duration",value})).toThrow();
 expect(()=>editGroupTimingTrack({...source,modes:{...modes,reaction:"keep"}},shared,personal,"reaction",{kind:"start",value:500})).toThrow("不能拖动");
 expect(()=>editGroupTimingTrack(source,{...shared,phases:["idle"]},personal,"reaction",{kind:"start",value:500})).toThrow("不能拖动");expect(JSON.stringify(personal)).toBe(before);
});
it("scales entry duration and lets later native references follow the new duration without changing phase offsets",()=>{
 const next=editGroupTimingTrack(source,shared,undefined,"entrance",{kind:"duration",value:300});expect(next.tracks.map(t=>t.start)).toEqual([100,450,600,2800]);expect(next.timing).toEqual({offset:0,phases:{entrance:{speed:200}}});
 expect(groupTimingTracks(applyGroupPerformanceTiming(motion,modes,shared,0,next.timing),modes)).toEqual(next.tracks);
});
