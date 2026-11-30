import { expect, it } from "vitest";
import { applyWebPlayerAppearance, captureWebReadingGroup, createProjectTemplate, defaultWebLayoutMotionCue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_CHOICE_MOTION_TIMING, isWebReadingObject, loadProject, readWebPlayerAppearance, saveProject } from "./index";
it("keeps choice state rules in ordinary objects, named styles and groups independently of visual motion",()=>{
 const object={choiceMotionTiming:DEFAULT_WEB_CHOICE_MOTION_TIMING,motion:{emphasis:{...defaultWebLayoutMotionCue("emphasis","glow"),loop:true}}},skin={...defaultWebPlayerSkin(),readingObjects:{choiceNumber:object,choicePrompt:object},readingObjectPresets:[{id:"reading_choice",name:"焦点编号",target:"choiceNumber" as const,object}]};
 const grouped={...skin,readingGroupPresets:[captureWebReadingGroup(skin,"readinggroup_choice","分支状态")]},project=applyWebPlayerAppearance(createProjectTemplate("分支状态","018f08d8-71a1-7bc2-a627-2f4a843ee590"),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:grouped});expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(grouped);
 expect(isWebReadingObject({choiceMotionTiming:DEFAULT_WEB_CHOICE_MOTION_TIMING},"choiceNumber")).toBe(true);
});
it("rejects misplaced, incomplete, unknown or invalid choice state policy fields while leaving old decorations valid",()=>{
 for(const target of ["choicePrompt","choiceNumber"] as const)expect(isWebReadingObject({choiceMotionTiming:DEFAULT_WEB_CHOICE_MOTION_TIMING},target)).toBe(true);
 for(const target of ["dialogue","name","indicator","text","choice"] as const)expect(isWebReadingObject({choiceMotionTiming:DEFAULT_WEB_CHOICE_MOTION_TIMING},target)).toBe(false);
 for(const invalid of [{...DEFAULT_WEB_CHOICE_MOTION_TIMING,when:"click"},{...DEFAULT_WEB_CHOICE_MOTION_TIMING,replay:"line"},{...DEFAULT_WEB_CHOICE_MOTION_TIMING,stop:"click"},{...DEFAULT_WEB_CHOICE_MOTION_TIMING,retrigger:"toggle"},{...DEFAULT_WEB_CHOICE_MOTION_TIMING,extra:true},{when:"hover"}])expect(isWebReadingObject({choiceMotionTiming:invalid},"choiceNumber")).toBe(false);
 expect(isWebReadingObject({motion:{}},"choicePrompt")).toBe(true);
});
