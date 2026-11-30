import type {StoryMotionEnvelopePoint,StoryMotionShape} from "@world-studio/story-language";
export function characterPoseFrameTemplate(kind:"respond"|"hop",unit:StoryMotionShape["unit"]):readonly StoryMotionEnvelopePoint[] {
  const k=unit && unit !== "px"?.15:1,xy=(n:number)=>Number((n*k).toFixed(2)),neutral={x:0,y:0,rotation:0,scale:1};
  const poses=kind === "respond"?[{x:xy(-6),y:xy(1),rotation:-2,scale:.98},{x:xy(18),y:0,rotation:6,scale:1.03},{x:xy(4),y:xy(-2),rotation:1,scale:1}]:[{x:0,y:xy(5),rotation:-2,scale:.96},{x:xy(2),y:xy(-18),rotation:3,scale:1.03},{x:0,y:xy(3),rotation:-1,scale:1.02}];
  return [{at:0,value:0,easing:"ease-in-out",pose:neutral},...poses.map((pose,i)=>({at:[20,50,75][i]!,value:[-.25,1,.2][i]!,easing:"ease-in-out" as const,pose})),{at:100,value:0,easing:"ease-in-out",pose:neutral}];
}
