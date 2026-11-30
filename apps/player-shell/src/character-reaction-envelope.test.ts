import {expect,it} from "vitest";
import type {StoryMotion} from "@world-studio/story-core";
import {characterMotionRender} from "./character-motion-space";
import {characterReactionKeyframes,characterReactionSequenceName} from "./character-reaction-sequence";
import {storyMotionStyle} from "./story-motion-style";
const clip:StoryMotion={kind:"nod",duration:1000,repeat:2,strength:1,easing:"linear",shape:{x:20,y:-10,rotation:8,scale:1.1,envelope:[{at:0,value:0,easing:"ease-in"},{at:20,value:-.25,easing:"linear"},{at:40,value:-.25,easing:"ease-out"},{at:60,value:1,easing:"ease-in-out"},{at:100,value:0,easing:"linear"}]}};
it("renders a single custom reaction through the native finite sequence track with signed peaks, holds and per-segment easing",()=>{
  const motion=characterMotionRender(clip)!,style=storyMotionStyle(motion),css=characterReactionKeyframes(clip)!;
  expect(style.animationName).toBe(characterReactionSequenceName(clip));expect(style.animationDuration).toBe("2000ms");expect(style.animationIterationCount).toBe("1");expect(style.animationTimingFunction).toBe("linear");
  expect(css).toContain("10%{--story-react-x:-5px;--story-react-y:2.5px;--story-react-rotate:-2deg;--story-react-scale:0.975;");expect(css).toContain("--story-react-edit-progress:-0.25;animation-timing-function:ease-out;");expect(css).toContain("30%{--story-react-x:20px");expect(css).toContain("100%{--story-react-x:0px;--story-react-y:0px;--story-react-rotate:0deg;--story-react-scale:1;");
});
it("drives signed Bezier progress for a single reaction as well as later sequences without losing pivots or phase gaps",()=>{
  const m={...clip,shape:{...clip.shape!,unit:"stage" as const,pivotX:35,pivotY:85,path:{control1X:4,control1Y:-20,control2X:16,control2Y:-20}}},rendered=characterMotionRender(m)!,css=characterReactionKeyframes(rendered)!,style=storyMotionStyle(rendered) as Record<string,unknown>;
  expect(css).toContain("10%{--story-react-path-0:-0.25;");expect(style["--story-react-x"]).toContain("var(--story-react-path-0)");expect(css).toContain("--story-react-pivot-x:calc(");
  const combined={kind:"none" as const,duration:700,repeat:1,strength:1,easing:"linear" as const,composition:{reaction:{...clip,repeat:1},reactionTail:[{clip:{...m,repeat:1},delay:200}],sequence:"together" as const,idleDelay:0,reactionDelay:300}};
  expect(storyMotionStyle(combined).animationDuration).toBe("2200ms");expect(storyMotionStyle(combined).animationDelay).toBe("300ms");expect(characterReactionKeyframes(combined)).toContain("--story-react-path-1:-0.25;");
});

it("plays independent poses instead of multiplying the old peak, and blends free coordinates alongside another clip's path",()=>{
 const free={...clip,repeat:1,shape:{...clip.shape!,envelope:clip.shape!.envelope!.map((p,i)=>({...p,pose:i===0 || i===4?{x:0,y:0,rotation:0,scale:1}:{x:10+i,y:-4,rotation:-12,scale:.94}}))}};
 expect(characterReactionKeyframes(free)).toContain("20%{--story-react-x:11px;--story-react-y:-4px;--story-react-rotate:-12deg;--story-react-scale:0.94;");
 const combo={kind:"none" as const,duration:700,strength:1,easing:"linear" as const,repeat:1,composition:{reaction:free,reactionTail:[{clip:{...clip,repeat:1,shape:{...clip.shape!,path:{control1X:2,control1Y:-8,control2X:10,control2Y:-8}}},delay:200}],sequence:"together" as const,idleDelay:0,reactionDelay:0}},css=characterReactionKeyframes(combo)!;
 expect(css).toContain("--story-react-path-0:0;--story-react-path-1:0;--story-react-free-x:11px;--story-react-free-y:-4px;");expect(css).toContain("--story-react-path-1:-0.25;");expect((storyMotionStyle(combo) as Record<string,unknown>)["--story-react-x"]).toContain("var(--story-react-free-x, 0px)");
});
