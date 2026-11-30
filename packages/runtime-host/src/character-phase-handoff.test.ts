import { expect,it } from "vitest";
import type { RuntimeEffectIntentV1 } from "@world-studio/runtime";
import { readStoryMotion } from "@world-studio/story-core";
import { mergeCharacterPresentationEffectV1 } from "./character-handoff";
import { createRuntimePresentationHostSnapshotV1, rehydrateRuntimePresentationHostV1 } from "./host";
const cue=(effectId:string,payload:RuntimeEffectIntentV1["payload"]):RuntimeEffectIntentV1=>({effectId,executionId:"run",originatingRevision:1,logicalSequence:0,descriptorId:effectId,channel:"show.main",kind:"show.show",payload:{action:"show",asset:"actor",slot:"main",...payload},policy:"pure",awaitMode:"detached",cancellationScope:"scene",replayKey:effectId,compensation:null});
const first=cue("first",{motion:"breathe",motionLoop:"true",motionEnter:"rise-in",motionEnterDuration:"800ms",motionIdleDelay:"100ms",motionReaction:"nod",motionReactionDuration:"500ms",motionReactionRepeat:"2",motionReactionDelay:"150ms",motionReaction2:"shake",motionReaction2Duration:"250ms",motionReaction2Repeat:"2",motionReaction2Delay:"200ms",motionExit:"fade-out",motionExitAfter:"after-reaction",motionExitDelay:"300ms"});
const modes={motion:"none",motionHandoff:"phases",motionEnterMode:"keep",motionIdleMode:"keep",motionReactionMode:"keep",motionExitMode:"keep"};
it("replaces only idle while carrying all other origins and absolute delays",()=>{
 const result=mergeCharacterPresentationEffectV1(first,cue("idle",{...modes,motion:"sway",motionLoop:"true",motionIdleMode:"replace",motionIdleDelay:"100ms"}));
 expect(result.payload).toMatchObject({motion:"sway",motionOrigin:"first",motionIdleOrigin:"idle",motionReactionOrigin:"first",motionExitOrigin:"first",motionIdleStartDelay:100,motionReactionStartDelay:950,motionExitStartDelay:2950});
 expect(readStoryMotion("show","show",result.payload)?.composition?.reactionTail).toHaveLength(1);expect(result.payload.motionHandoff).toBeUndefined();
});
it("cancels entry and exit without restarting retained idle or reactions, including a checkpoint",()=>{
 const result=mergeCharacterPresentationEffectV1(first,cue("cancel",{...modes,motionEnterMode:"cancel",motionExitMode:"cancel"}));
 expect(result.payload).toMatchObject({motionIdleOrigin:"first",motionReactionOrigin:"first",motionIdleStartDelay:900,motionReactionStartDelay:950});
 expect(result.payload.motionEnter).toBeUndefined();expect(result.payload.motionExit).toBeUndefined();
 expect(createRuntimePresentationHostSnapshotV1(rehydrateRuntimePresentationHostV1([result],"save")).snapshot.activeChannels[0]!.effect).toEqual(result);
});
it("times new phases from this operation and waits only for a newly replaced entrance",()=>{
 const payload={...modes,motion:"float",motionIdleMode:"replace",motionIdleDelay:"100ms",motionEnter:"rise-in",motionEnterDuration:"700ms",motionSequence:"after-entry",motionReactionMode:"replace",motionReaction:"nod",motionReactionDelay:"250ms"};
 expect(mergeCharacterPresentationEffectV1(first,cue("replace",{...payload,motionEnterMode:"replace"})).payload).toMatchObject({motionIdleStartDelay:800,motionReactionStartDelay:950,motionOrigin:"replace"});
 expect(mergeCharacterPresentationEffectV1(first,cue("keep",payload)).payload).toMatchObject({motionIdleStartDelay:100,motionReactionStartDelay:250,motionOrigin:"first"});
});
it("anchors a new exit to a kept reaction clock and preserves the original plan through later keeps",()=>{
 const result=mergeCharacterPresentationEffectV1(first,cue("exit",{...modes,motionExitMode:"replace",motionExit:"slide-out",motionExitAfter:"after-reaction",motionExitDelay:"300ms"}));
 expect(result.payload).toMatchObject({motionExitOrigin:"exit",motionExitStartDelay:2950,motionExitSyncPhase:"reaction",motionExitSyncOrigin:"first"});
 const kept=mergeCharacterPresentationEffectV1(result,cue("expression",{motion:"none",motionHandoff:"keep"}));
 expect(kept.payload).toMatchObject({motionExitOrigin:"exit",motionExitStartDelay:2950,motionExitSyncPhase:"reaction",motionExitSyncOrigin:"first",motionIdleStartDelay:900});
 const newer=mergeCharacterPresentationEffectV1(result,cue("new-reaction",{...modes,motionReactionMode:"replace",motionReaction:"pulse",motionReactionDuration:"500ms",motionReactionDelay:"100ms"}));
 expect(newer.payload).toMatchObject({motionReactionOrigin:"new-reaction",motionExitOrigin:"exit",motionExitStartDelay:2950,motionExitSyncOrigin:"first"});
});
it("resolves absent phases safely and explicit cancellation clears the reaction tail",()=>{
 expect(mergeCharacterPresentationEffectV1(undefined,cue("empty",modes)).payload.motion).toBe("none");
 const result=mergeCharacterPresentationEffectV1(first,cue("stop",{...modes,motionReactionMode:"cancel"}));
 expect(result.payload.motionReaction).toBeUndefined();expect(result.payload.motionReaction2).toBeUndefined();expect(result.payload.motionExitStartDelay).toBe(2950);
});
