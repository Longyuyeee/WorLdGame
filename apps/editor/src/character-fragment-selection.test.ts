import { expect,it } from "vitest";
import { readStoryMotion,storyMotionParameters,storyMotionReactionSteps } from "@world-studio/story-language";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import { applyCharacterFragmentSelection } from "./character-fragment-selection";
import { extractCharacterMotionFragment,readCharacterMotionFragments,writeCharacterMotionFragments } from "./character-motion-fragments";
import { BUILTIN_MOTION_PRESETS } from "./motion-presets";
const target=readStoryMotion("show","show",{motion:"breathe",motionLoop:"true",motionDuration:"2800ms",motionEnter:"rise-in",motionEnterDuration:"800ms",motionReaction:"nod",motionReactionDuration:"900ms",motionReactionRepeat:"2",motionReactionOffsetX:"6",motionReactionOffsetY:"-2",motionReactionRotation:"-6",motionReactionScale:"1.02",motionReaction2:"shake",motionReaction2Delay:"200ms",motionReaction3:"pulse",motionReaction3Delay:"350ms",motionReactionDelay:"150ms",motionExit:"slide-out",motionExitAfter:"after-reaction",motionExitDelay:"700ms",motionExitScale:"0.7"})!;
const source=readStoryMotion("show","show",{motion:"shake",motionDuration:"400ms",motionRepeat:"3",motionOffsetX:"-18",motionOffsetY:"4",motionRotation:"12",motionScale:"1.2",motionUnit:"stage",motionPivotX:"35",motionPivotY:"80"})!;
const single=extractCharacterMotionFragment(source,"reaction","向右回应");
it("broadcasts selected rotation and scale to nonadjacent reactions while preserving every other part and input",()=>{
 const before=JSON.stringify([target,single]),result=applyCharacterFragmentSelection(target,single,{parts:["rotation","scale"],targets:[2,0]});
 const old=storyMotionReactionSteps(target),next=storyMotionReactionSteps(result);
 expect(next[0]).toMatchObject({delay:0,clip:{kind:"nod",duration:900,repeat:2,shape:{x:6,y:-2,rotation:12,scale:1.2}}});expect(next[1]).toEqual(old[1]);expect(next[2]!.delay).toBe(350);expect(next[2]!.clip.kind).toBe("pulse");expect(next[2]!.clip.shape).toMatchObject({rotation:12,scale:1.2});
 expect(result.composition?.reactionDelay).toBe(150);expect(result.composition?.exit).toEqual(target.composition?.exit);expect(result.phaseModes).toEqual({entrance:"keep",idle:"keep",reaction:"replace",exit:"keep"});expect(JSON.stringify([target,single])).toBe(before);
 expect(readStoryMotion("show","show",storyMotionParameters(result))).toEqual(result);
});
it("maps a group in target order, supports choosing one source step, and rejects missing or ambiguous positions atomically",()=>{
 const group=extractCharacterMotionFragment(target,"reaction","三段"),two=extractCharacterMotionFragment({...target,composition:{...target.composition!,reactionTail:target.composition!.reactionTail!.slice(0,1)}},"reaction","两段");
 const result=applyCharacterFragmentSelection(target,two,{parts:["playback"],targets:[2,0]});expect(storyMotionReactionSteps(result)[2]!.clip.duration).toBe(storyMotionReactionSteps(two.motion)[1]!.clip.duration);
 expect(storyMotionReactionSteps(applyCharacterFragmentSelection(target,group,{parts:["rotation"],sourceStep:0,targets:[1,2]}))[2]!.clip.shape?.rotation).toBe(-6);
 for(const selection of [{parts:[]},{parts:["invalid"]},{parts:["scale"],targets:[]},{parts:["scale"],targets:[0,0]},{parts:["scale"],targets:[9]},{parts:["scale"],sourceStep:9},{parts:["scale"],targets:[0,1]}])expect(()=>applyCharacterFragmentSelection(target,group,selection as never)).toThrow();
});
it("keeps inherited phase choices, looping, schedule and portrait details when borrowing only playback",()=>{
 const inherited={...target,handoff:"phases" as const,portraitFade:450,phaseModes:{entrance:"cancel" as const,idle:"keep" as const,reaction:"cancel" as const,exit:"keep" as const}},fragment=extractCharacterMotionFragment(source,"reaction","来源"),idle=extractCharacterMotionFragment({...source,kind:"float"},"idle","浮动");
 const result=applyCharacterFragmentSelection(inherited,idle,{parts:["playback"]},target);
 expect(result).toMatchObject({kind:"breathe",duration:400,repeat:3,loop:true,portraitFade:450,phaseModes:{entrance:"cancel",idle:"replace",reaction:"cancel",exit:"keep"}});expect(result.composition?.idleDelay).toBe(target.composition?.idleDelay ?? 0);
 expect(()=>applyCharacterFragmentSelection(inherited,fragment,{parts:["scale"]},target)).toThrow("没有动作");
});
it("copies units and geometry with local path timing, and requires explicit timing replacement for different segment counts",()=>{
 const preset=BUILTIN_MOTION_PRESETS.find(p=>p.name === "绕行停留再浮动")!;expect(preset).toBeDefined();
 const from=extractCharacterMotionFragment(preset.motion,"idle","路径"),a=from.motion.shape!,path=a.path!,local={...preset.motion,duration:3000,shape:{...a,x:10,rotation:8,scale:1.1,path:{...path,time:5,hold:2,via:path.via!.map(n=>({...n,time:4,hold:3}))}}};
 const geometry=applyCharacterFragmentSelection(local,from,{parts:["position"]});expect(geometry.shape).toMatchObject({x:a.x,rotation:8,scale:1.1,path:{time:5,hold:2,via:[{time:4,hold:3}]}});expect(geometry.duration).toBe(3000);
 const {via:_via,...one}=path,short={...local,shape:{...local.shape,path:one}};
 expect(()=>applyCharacterFragmentSelection(short,from,{parts:["position"]})).toThrow("段数不同");expect(()=>applyCharacterFragmentSelection(short,from,{parts:["path-timing"]})).toThrow("段数不同");
 expect(applyCharacterFragmentSelection(short,from,{parts:["position","path-timing"]}).shape?.path).toEqual(path);
 const {path:_path,...plain}=local.shape,noPath={...local,shape:plain};
 const created=applyCharacterFragmentSelection(noPath,from,{parts:["position"]});expect(created.shape?.path).toMatchObject({time:1,hold:0,via:[{time:1,hold:0,easing:"linear"}]});
});
it("can clear a source's absent pivot or path explicitly and refuses path timing without a route",()=>{
 const local={...target,shape:{x:10,y:4,rotation:3,scale:1.03,pivotX:20,pivotY:30,path:{control1X:2,control1Y:4,control2X:6,control2Y:8}}},plain=extractCharacterMotionFragment({...source,kind:"float",shape:{x:2,y:-4,rotation:1,scale:1.01}},"idle","普通");
 const result=applyCharacterFragmentSelection(local,plain,{parts:["pivot","position"]});expect(result.shape).toEqual({x:2,y:-4,rotation:3,scale:1.03});expect(local.shape.pivotX).toBe(20);
 expect(()=>applyCharacterFragmentSelection(local,plain,{parts:["path-timing"]})).toThrow("来源没有路径");
});
it("reuses exit center, scale and timing independently, preserving type, trajectory and anchor, then saves the result",()=>{
 const exit=target.composition!.exit!,from=extractCharacterMotionFragment({...target,composition:{...target.composition!,exit:{...exit,duration:1800,scale:.5,pivotX:30,pivotY:90},exitDelay:100}},"exit","告别"),result=applyCharacterFragmentSelection(target,from,{parts:["scale","pivot","playback"]});
 expect(result.composition).toMatchObject({exitAfter:"after-reaction",exitDelay:700,exit:{...exit,duration:1800,scale:.5,pivotX:30,pivotY:90}});expect(()=>applyCharacterFragmentSelection(target,from,{parts:["rotation"]})).toThrow("旋转");
 const saved=extractCharacterMotionFragment(result,"exit","我的告别"),project=createProjectTemplate("演出", "018f08d8-71a1-7bc2-a627-2f4a843ee150");expect(readCharacterMotionFragments(loadProject(saveProject(writeCharacterMotionFragments(project,[saved]))))).toEqual([saved]);
});
it("handles entrance amplitudes and exit trajectory units without borrowing their type or timing",()=>{
 const entrance=extractCharacterMotionFragment({...source,kind:"rise-in",repeat:1},"entrance","入场角度"),result=applyCharacterFragmentSelection(target,entrance,{parts:["rotation","scale"]});
 expect(result.composition?.entrance).toMatchObject({kind:"rise-in",duration:800,shape:{x:0,y:20,rotation:12,scale:1.2}});expect(result.composition?.entrance?.shape?.unit).toBeUndefined();
 const exit=target.composition!.exit!,fragment=extractCharacterMotionFragment({...target,composition:{...target.composition!,exit:{...exit,direction:"left",distance:18,strength:1.5,unit:"stage",scale:.4,pivotX:20,pivotY:40}}},"exit","左移"),moved=applyCharacterFragmentSelection(target,fragment,{parts:["position"]});
 expect(moved.composition).toMatchObject({exitDelay:700,exitAfter:"after-reaction",exit:{kind:"slide-out",direction:"left",distance:18,strength:1.5,unit:"stage",scale:.7,duration:exit.duration}});expect(moved.composition?.exit?.pivotX).toBeUndefined();
});
