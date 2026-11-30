import type {StoryMotionEnvelopePoint} from "@world-studio/story-language";
export const CHARACTER_REACTION_ENVELOPES=[
  {name:"蓄力后回应",values:[[0,0],[15,-.25],[35,-.25],[55,1],[72,.85],[100,0]]},
  {name:"短促回弹",values:[[0,0],[20,1],[45,-.4],[66,.25],[100,0]]},
  {name:"停住再归位",values:[[0,0],[30,1],[65,1],[100,0]]},
] as const;
export const characterReactionEnvelopeTemplate=(index:number):readonly StoryMotionEnvelopePoint[]=>CHARACTER_REACTION_ENVELOPES[index]!.values.map(([at,value])=>({at,value,easing:"ease-in-out"}));
