import { expect, it } from "vitest";
import { applyWebPlayerAppearance, applyWebReadingObjectParts, captureWebReadingGroup, createProjectTemplate, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, isWebPlayerSkin, isWebReadingObject, loadProject, readWebPlayerAppearance, saveProject, type WebReadingObjectTarget } from "./index";

const motion = { entrance: cue("entrance", "rise"), emphasis: { ...cue("emphasis", "float"), loop: true }, exit: cue("exit", "sink") };
it("persists native phase objects, empty explicit motion, named styles and groups in the ordinary project", () => {
  const skin = { ...defaultWebPlayerSkin(), readingObjects: { dialogue: { entrance: "scale" as const, motion }, name: { motion: {} }, indicator: { motion } }, readingObjectPresets: [{ id: "reading_phases", name: "窗体进退", target: "dialogue" as const, object: { motion } }] };
  const project = applyWebPlayerAppearance(createProjectTemplate("原生阶段", "018f08d8-71a1-7bc2-a627-2f4a843ee576"), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(skin);
  expect(captureWebReadingGroup(skin, "readinggroup_native", "全套").objects.dialogue!.motion).toEqual(motion);
  expect(applyWebReadingObjectParts({ entrance: "fade", motion: {} }, { motion }, ["motion"])).toEqual({ motion });
  expect(applyWebReadingObjectParts({ motion }, {}, ["motion"], true)).toEqual({ motion });
});
it("rejects misplaced phases, button or variable policies, extra fields and overlong compositions", () => {
  for (const target of ["dialogue", "name", "indicator", "choicePrompt", "choiceNumber"] as const) expect(isWebReadingObject({ motion }, target)).toBe(true);
  for (const target of ["text", "choice"] as WebReadingObjectTarget[]) expect(isWebReadingObject({ motion }, target)).toBe(false);
  for (const invalid of [
    { hover: cue("hover", "lift") }, { emphasis: { ...motion.emphasis, trigger: "condition", condition: { target: "visible", mode: "each", initial: true } } },
    { emphasis: { ...motion.emphasis, trigger: "click" } }, { emphasis: { ...motion.emphasis, stopOn: "none" } },
    { exit: { ...motion.exit, delay: 5000 } }, { entrance: { ...motion.entrance, surprise: true } },
    { emphasis: { ...motion.emphasis, duration: NaN } }, { emphasis: { ...motion.emphasis, duration: 3000, repeats: 3, loop: false } }
  ]) expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), readingObjects: { name: { motion: invalid } } })).toBe(false);
});
it("round trips choice decoration phases and independent number sequencing without permitting reading-only policies",()=>{
  const number={motion,stagger:{enabled:true,delay:140,order:"reverse" as const}},skin={...defaultWebPlayerSkin(),readingObjects:{choicePrompt:{motion},choiceNumber:number},readingObjectPresets:[{id:"reading_number",name:"编号进退",target:"choiceNumber" as const,object:number}]};
  const grouped={...skin,readingGroupPresets:[captureWebReadingGroup(skin,"readinggroup_choices","分支装饰")]};
  const project=applyWebPlayerAppearance(createProjectTemplate("分支演出","018f08d8-71a1-7bc2-a627-2f4a843ee578"),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:grouped});
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(grouped);
  expect(isWebReadingObject({...number,stagger:{...number.stagger,delay:241}},"choiceNumber")).toBe(false);
  for(const target of ["choicePrompt","choiceNumber"] as const)expect(isWebReadingObject({motion,motionTiming:{when:"text-ready",replay:"line",stop:"unmatch",retrigger:"restart"}},target)).toBe(false);
});
