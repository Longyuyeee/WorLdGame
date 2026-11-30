import { storyMotionPathSegments,type StoryMotionClip,type StoryMotionExitPath } from "@world-studio/story-language";
import { editCharacterPathLeg } from "./character-path-route";
export const PATH_EASING_LABELS={linear:"线性进度",accelerate:"逐渐加速",decelerate:"逐渐减速",smooth:"柔和启停"} as const;
/** The first traversal only: later reverse/mirrored passes follow the clip's existing keyframes. */
export function characterPathPassFraction(kind:StoryMotionClip["kind"]):number {return kind === "sway"?.25:kind === "shake"?.2:kind === "nod"?.45:kind === "rise-in" || kind === "fade-in" || kind === "fade-out"?1:.5;}
export function characterPathMilliseconds(path:StoryMotionExitPath,duration:number,fraction=1) {
  const parts=storyMotionPathSegments(path),total=parts.reduce((sum,p)=>sum+p.time+p.hold,0);
  return parts.map(p=>({move:p.time/total*duration*fraction,hold:p.hold/total*duration*fraction}));
}
/** Rebase all shares to milliseconds/100. Geometry, tangent locks and segment easing are retained. */
export function setCharacterPathMilliseconds(path:StoryMotionExitPath,duration:number,fraction:number,index:number,move:number,hold:number):{path:StoryMotionExitPath;duration:number} {
  const times=characterPathMilliseconds(path,duration,fraction);
  if(!times[index] || ![move,hold].every(Number.isInteger) || move<1 || hold<0)throw Error("移动至少1毫秒，停留至少0毫秒，请填写整数。");
  const rounded=times.map((t,i)=>i === index?{move,hold}:{move:Math.max(1,Math.round(t.move)),hold:Math.max(0,Math.round(t.hold))});
  const total=rounded.reduce((sum,p)=>sum+p.move+p.hold,0),nextDuration=Math.round(total/fraction);
  if(!Number.isFinite(nextDuration) || nextDuration<100 || nextDuration>5000)throw Error("调整后单次阶段总时长需在100–5000毫秒内；请缩短用时或先调整其他段。");
  let result=path;
  rounded.forEach((t,i)=>{result=editCharacterPathLeg(result,i,{time:t.move/100,hold:t.hold/100});});
  return {path:result,duration:nextDuration};
}
