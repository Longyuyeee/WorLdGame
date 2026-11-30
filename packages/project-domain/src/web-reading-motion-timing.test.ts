import { expect, it } from "vitest";
import { applyWebPlayerAppearance, applyWebReadingObjectParts, captureWebReadingGroup, createProjectTemplate, defaultWebLayoutMotionCue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_MOTION_TIMING, isWebReadingObject, isWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject } from "./index";
it("round trips native semantic timing through ordinary projects and saved reading resources",()=>{
 const object={motion:{emphasis:{...defaultWebLayoutMotionCue("emphasis","glow"),loop:true}},motionTiming:{...DEFAULT_WEB_READING_MOTION_TIMING,when:"page-read" as const,replay:"line" as const}};
 const skin={...defaultWebPlayerSkin(),readingObjects:{dialogue:object,name:object,indicator:object},readingObjectPresets:[{id:"reading_timing",name:"读完提示",target:"indicator" as const,object}]};
 const withGroup={...skin,readingGroupPresets:[captureWebReadingGroup(skin,"readinggroup_timing","阅读演出")]};
 expect(isWebPlayerSkin(withGroup)).toBe(true);const project=applyWebPlayerAppearance(createProjectTemplate("阅读演出","018f08d8-71a1-7bc2-a627-2f4a843ee583"),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:withGroup});
 expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(withGroup);
 expect(applyWebReadingObjectParts({},{motionTiming:object.motionTiming},["motion"]).motionTiming).toEqual(object.motionTiming);
});
it("strictly rejects unsupported targets, enum values, missing and extra timing fields while keeping old objects valid",()=>{
 expect(isWebReadingObject({motion:{}},"dialogue")).toBe(true);
 for(const target of ["dialogue","name","indicator"] as const)expect(isWebReadingObject({motionTiming:DEFAULT_WEB_READING_MOTION_TIMING},target)).toBe(true);
 for(const target of ["text","choice","choicePrompt","choiceNumber"] as const)expect(isWebReadingObject({motionTiming:DEFAULT_WEB_READING_MOTION_TIMING},target)).toBe(false);
 for(const invalid of [{...DEFAULT_WEB_READING_MOTION_TIMING,when:"click"},{...DEFAULT_WEB_READING_MOTION_TIMING,replay:"forever"},{...DEFAULT_WEB_READING_MOTION_TIMING,stop:"click"},{...DEFAULT_WEB_READING_MOTION_TIMING,retrigger:"toggle"},{...DEFAULT_WEB_READING_MOTION_TIMING,delay:20},{when:"appear"}])expect(isWebReadingObject({motionTiming:invalid},"name")).toBe(false);
});
