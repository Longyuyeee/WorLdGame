import { expect, it } from "vitest";
import { readStoryMotion } from "@world-studio/story-core";
import type { RuntimeEffectIntentV1 } from "@world-studio/runtime";
import { consumeRuntimePresentationEffectsV1, createRuntimePresentationHostStateV1, rehydrateRuntimePresentationHostV1, createRuntimePresentationHostSnapshotV1 } from "./host";
import { mergeCharacterPresentationEffectV1 } from "./character-handoff";
function cue(id:string,payload:RuntimeEffectIntentV1["payload"]):RuntimeEffectIntentV1{return {effectId:id,executionId:"run",originatingRevision:1,logicalSequence:0,descriptorId:id,channel:"show.main",kind:"show.show",payload,policy:"pure",awaitMode:"detached",cancellationScope:"scene",replayKey:id,compensation:null};}
const first=cue("first",{action:"show",asset:"actor",slot:"main",motion:"breathe",motionDuration:"2400ms",motionLoop:"true",motionEnter:"rise-in",motionEnterDuration:"800ms",motionIdleDelay:"100ms",motionReaction:"shake",motionReactionRepeat:"2"});
it("resolves keep from the actual preceding route and leaves input effects immutable",()=>{
  const next=cue("expression",{action:"show",asset:"smile",slot:"main",motion:"none",motionHandoff:"keep",portraitFade:"400ms"});
  const saved=JSON.stringify([first,next]),state=consumeRuntimePresentationEffectsV1(createRuntimePresentationHostStateV1(),[first,next]);
  const result=state.activeByChannel["show.main"]!;
  expect(result.payload).toMatchObject({asset:"smile",motion:"breathe",motionEnter:"rise-in",motionOrigin:"first",motionIdleOrigin:"first",motionReactionOrigin:"first",portraitFade:"400ms",motionResolved:true});
  expect(JSON.stringify([first,next])).toBe(saved);
  const other=cue("other_route",{action:"show",asset:"other",slot:"main",motion:"sway",motionLoop:"true"});
  expect(mergeCharacterPresentationEffectV1(other,next).payload).toMatchObject({motion:"sway",motionOrigin:"other_route"});
});
it("updates only the reaction and retains the original entrance and idle origins through another keep",()=>{
  const reaction=cue("reaction",{action:"show",asset:"smile",slot:"main",motion:"none",motionHandoff:"reaction",motionReaction:"nod",motionReactionDuration:"600ms",motionReactionRepeat:"2",motionReactionDelay:"250ms"});
  const updated=mergeCharacterPresentationEffectV1(first,reaction);
  expect(updated.payload).toMatchObject({motion:"breathe",motionEnter:"rise-in",motionOrigin:"first",motionIdleOrigin:"first",motionReactionOrigin:"reaction",motionReactionStartDelay:250});
  expect(readStoryMotion("show","show",updated.payload)).toMatchObject({kind:"breathe",loop:true,composition:{reaction:{kind:"nod",duration:600,repeat:2}}});
  const kept=mergeCharacterPresentationEffectV1(updated,cue("again",{action:"show",asset:"actor",motion:"none",motionHandoff:"keep"}));
  expect(kept.payload).toMatchObject({motionReactionOrigin:"reaction",motionReactionStartDelay:250});
  const restored=rehydrateRuntimePresentationHostV1([kept],"checkpoint");
  expect(createRuntimePresentationHostSnapshotV1(restored).snapshot.activeChannels[0]!.effect).toEqual(kept);
  expect(mergeCharacterPresentationEffectV1(first,kept)).toBe(kept);
});
it("uses still art when no active performance can be kept, and explicit stop clears continuity",()=>{
  const next=cue("expression",{action:"show",asset:"smile",motion:"none",motionHandoff:"keep"});
  expect(mergeCharacterPresentationEffectV1(undefined,next).payload.motion).toBe("none");
  const hidden={...first,kind:"show.hide"};
  expect(mergeCharacterPresentationEffectV1(hidden,next).payload.motion).toBe("none");
  const stop=cue("stop",{action:"show",asset:"smile",motion:"none"});
  expect(mergeCharacterPresentationEffectV1(first,stop)).toBe(stop);
  expect(mergeCharacterPresentationEffectV1(stop,next).payload.motion).toBe("none");
});
it("keeps an inherited exit at its original time when updating a reaction, and assigns a new origin to a new exit",()=>{
 const source=cue("planned",{...first.payload,motionReactionDuration:"500ms",motionExit:"fade-out",motionExitDuration:"700ms",motionExitAfter:"after-reaction",motionExitDelay:"200ms"});
 const reaction=cue("response",{action:"show",asset:"actor",motion:"nod",motionDuration:"300ms",motionRepeat:"3",motionHandoff:"reaction"});
 const inherited=mergeCharacterPresentationEffectV1(source,reaction);
 expect(inherited.payload).toMatchObject({motionExitOrigin:"planned",motionExitStartDelay:2000,motionReactionOrigin:"response",motionReactionStartDelay:0});
 const requested=cue("new_plan",{action:"show",asset:"actor",motion:"none",motionHandoff:"reaction",motionReaction:"nod",motionReactionDuration:"500ms",motionReactionRepeat:"2",motionReactionDelay:"150ms",motionExit:"slide-out",motionExitAfter:"after-reaction",motionExitDelay:"300ms"});
 expect(mergeCharacterPresentationEffectV1(inherited,requested).payload).toMatchObject({motionOrigin:"planned",motionIdleOrigin:"planned",motionExitOrigin:"new_plan",motionExitStartDelay:1450});
 const kept=mergeCharacterPresentationEffectV1(inherited,cue("keep",{action:"show",asset:"smile",motion:"none",motionHandoff:"keep"}));
 expect(kept.payload).toMatchObject({motionExitOrigin:"planned",motionExitStartDelay:2000});
});

it("retains the portrait orientation while moving a slot and honors an explicit turn or a replacement", () => {
  const mirrored = cue("turn", { action: "show", slot: "main", asset: "actor", facing: "mirror" });
  const move = { ...cue("move", { action: "move", slot: "main", asset: "actor", x: 72 }), kind: "show.move" };
  const moved = mergeCharacterPresentationEffectV1(mirrored, move);
  expect(moved.payload.facing).toBe("mirror");
  const turned = mergeCharacterPresentationEffectV1(moved, { ...move, payload: { ...move.payload, facing: "original" } });
  expect(turned.payload.facing).toBe("original");
  expect(mergeCharacterPresentationEffectV1(mirrored, cue("new", { action: "show", slot: "main", asset: "other" })).payload.facing).toBeUndefined();
});
