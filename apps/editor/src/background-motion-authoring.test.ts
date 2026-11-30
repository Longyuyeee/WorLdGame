import { expect,it } from "vitest";
import { DEFAULT_BACKGROUND_APPEARANCE as look, DEFAULT_BACKGROUND_APPEARANCE_MOTION as base, DEFAULT_BACKGROUND_EFFECT as effect, backgroundAppearanceAt, backgroundAppearanceMotionDuration, backgroundAppearanceMotionError, backgroundAppearanceMotionEqual, backgroundEffectParameters, readBackgroundEffect, validBackgroundAppearanceMotion } from "@world-studio/story-core";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { parseStory, insertDirectiveAfter } from "@world-studio/story-language";
import { createPlayerCore,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1 } from "@world-studio/player-core";
import { backgroundMotionForm,backgroundMotionValue,backgroundMotionStarter } from "./background-motion-authoring";
import { backgroundApplication,backgroundContext,reuseBackground,readBackgroundPresets,writeBackgroundPresets } from "./background-authoring";
import { createStudioSessionFromCanonical,reduceStudioSession } from "./studio-session";
import { projectCanonicalWithStory } from "./canonical-project-adapter";
const motion={...base,enabled:true,source:"custom" as const,from:{...look,x:5,scale:1.12,brightness:120,blur:10},composition:{enabled:true,duration:4000,delay:0,easing:"linear" as const},color:{enabled:true,duration:2000,delay:1000,easing:"linear" as const}}, target={...look,x:15,scale:1.4,brightness:65,blur:2};
it("samples separate composition/color timing, honors delays, zero durations, disabled channels and inherited starts",()=>{
  expect(backgroundAppearanceMotionDuration(motion)).toBe(4000);expect(backgroundAppearanceAt(motion,look,target,2000)).toMatchObject({x:10,scale:1.26,brightness:92.5,blur:6});
  expect(backgroundAppearanceAt(motion,look,target,500)).toMatchObject({brightness:120,blur:10});expect(backgroundAppearanceAt(motion,look,target,4000)).toEqual(target);
  expect(backgroundAppearanceAt({...motion,color:{...motion.color,enabled:false}},look,target,0)).toMatchObject({x:5,brightness:65});
  expect(backgroundAppearanceAt({...motion,composition:{...motion.composition,duration:0,delay:100}},look,target,100).x).toBe(15);
  expect(backgroundAppearanceAt({...motion,enabled:false},look,target,0)).toEqual(target);
  expect(backgroundAppearanceAt({...motion,source:"current"},{...look,x:1},target,0).x).toBe(1);
  expect(backgroundAppearanceAt({...motion,from:{...motion.from,fit:"contain"}},look,{...target,fit:"cover"},0).fit).toBe("cover");
});
it("validates motion scripts and persisted shapes, retains disabled drafts and rejects invalid timings",()=>{
  const value={...effect,appearance:target,appearanceMotion:motion}, parameters=backgroundEffectParameters(value);
  expect(readBackgroundEffect(parameters)).toEqual(value);expect(validBackgroundAppearanceMotion(motion)).toBe(true);expect(readBackgroundEffect({asset:"day"}).appearanceMotion).toBeUndefined();
  const source='scene "背景" @id(bg_scene)\nend "完成" @id(bg_end)';expect(insertDirectiveAfter(source,parseStory(source),{afterId:"bg_scene",statementId:"cue",command:"background",parameters:{asset:"day",...parameters}}).ok).toBe(true);
  for(const p of [{backgroundCompositionDuration:"30001ms"},{backgroundColorDelay:"-1ms"},{backgroundCompositionDuration:"2"},{backgroundColorEasing:"bounce"},{backgroundMotionEnabled:"yes"},{backgroundFromScale:"0"},{backgroundMotionEnabled:"true",backgroundCompositionEnabled:"false",backgroundColorEnabled:"false"}])expect(backgroundAppearanceMotionError(p)).toBeTruthy();
  expect(validBackgroundAppearanceMotion({...motion,extra:1})).toBe(false);expect(validBackgroundAppearanceMotion({...motion,color:{...motion.color,duration:NaN}})).toBe(false);
  expect(backgroundAppearanceMotionEqual(motion,{color:motion.color,from:motion.from,source:motion.source,enabled:motion.enabled,composition:motion.composition})).toBe(true);
  expect(readBackgroundEffect(backgroundEffectParameters({...value,appearanceMotion:{...motion,enabled:false}})).appearanceMotion?.from).toEqual(motion.from);
  expect(validBackgroundAppearanceMotion(backgroundMotionValue({...backgroundMotionForm(motion),color:{...backgroundMotionForm(motion).color,duration:""}}))).toBe(false);
});
function fixture(){const p=createProjectTemplate("背景变化","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId;return {...p,assets:{...p.assets,assets:[{assetId:"day",kind:"background"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[{id:"bg",kind:"direction",command:"background",summary:"asset=day"},{id:"line",kind:"narration",textId:"words",text:"缓缓推近"},{id:"end",kind:"end",endingName:"完成"}]}}};}
it("applies one undoable cue, compiles playback data and reopens motion schemes without changing target artwork",()=>{
  const p=fixture(),session=createStudioSessionFromCanonical(p),scene=session.project.scenes[0]!,value={assetId:"day",effect:{...effect,appearance:target,appearanceMotion:motion}};
  const changed=reduceStudioSession(session,{type:"p0-batch",commandId:"motion",operations:backgroundApplication(p,scene.statements,"line",scene.id,value,()=>"background_cue_motion")});expect(changed.notice.tone).not.toBe("error");
  const saved=loadProject(saveProject(projectCanonicalWithStory(p,changed.project)));expect(compileProject(saved).diagnostics.filter(d=>d.severity==="error")).toEqual([]);expect(backgroundContext(changed.project.scenes[0]!.statements,"line")!.settings).toEqual(value);
  const state=dispatchPlayerCoreIntentV1(createPlayerCore(saved),saved,{kind:"primary"});expect(createPlayerCoreSnapshotV1(state).effects.active.find(e=>e.kind.startsWith("background."))?.payload).toMatchObject({backgroundMotionEnabled:"true",backgroundColorDelay:"1000ms"});
  expect(reduceStudioSession(changed,{type:"undo"}).project).toEqual(session.project);const scheme={name:"慢推入夜",background:value};expect(readBackgroundPresets(loadProject(saveProject(writeBackgroundPresets(saved,[scheme]))))).toEqual([scheme]);
});
it("borrows start/timing/channel schedules independently and keeps motion when borrowing a transition",()=>{
  const p=fixture(),current={assetId:"day",effect:{...effect,kind:"wipe" as const,appearance:target,appearanceMotion:{...motion,source:"current" as const,composition:{...motion.composition,duration:8000},color:{...motion.color,enabled:false}}}},scheme={name:"另一段变化",background:{assetId:"missing",effect:{...effect,appearanceMotion:motion}}};
  expect(reuseBackground(p,current,scheme,"motion").effect.appearance).toEqual(target);
  const onlyColor=reuseBackground(p,current,scheme,"motionColor");expect(onlyColor.effect.appearanceMotion?.color).toEqual(motion.color);expect(onlyColor.effect.appearanceMotion?.source).toBe("current");expect(onlyColor.effect.appearanceMotion?.composition.duration).toBe(8000);
  expect(reuseBackground(p,current,scheme,"motionTiming").effect.appearanceMotion?.color.enabled).toBe(false);
  const onlyStart=reuseBackground(p,current,scheme,"motionStart");expect(onlyStart.effect.appearanceMotion?.source).toBe("custom");expect(onlyStart.effect.appearanceMotion?.composition.duration).toBe(8000);
  expect(reuseBackground(p,current,scheme,"effect").effect.appearanceMotion).toEqual(current.effect.appearanceMotion);
  for(const id of ["push","pan","night","focus","memory"] as const)expect(validBackgroundAppearanceMotion(backgroundMotionStarter(id,target))).toBe(true);
});
