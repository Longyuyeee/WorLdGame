import { expect, it } from "vitest";
import { applyChoiceInterjection, readChoiceInterjection } from "./choice-interjection";
import { createProjectTemplate } from "./project-lifecycle";
import { loadProject, saveProject } from "./index";

function setup() {
  const base = createProjectTemplate("证人反应", "018f08d8-71a1-7bc2-a627-2f4a843ee583");
  const sceneId = base.manifest.entrySceneId;
  const script = base.scripts[sceneId];
  if (!script) throw new Error("模板缺少开场剧本");
  const statement = { kind: "choice", id: "testimony", prompt: "当时是什么时间？", options: [
    { id: "press", label: "追问", targetSceneId: sceneId },
    { id: "leave", label: "返回", targetSceneId: sceneId },
  ] };
  const project = { ...base, scripts: { ...base.scripts, [sceneId]: { ...script, statements: [statement] } } };
  return { project, press: { sceneId, choiceId: statement.id, optionId: "press" } };
}

const cue = { text: "等一下！", durationMs: 950, accent: "#be343c" };

it("round-trips independent option cues and removes the last empty binding", () => {
  const { project, press } = setup();
  const leave = { ...press, optionId: "leave" };
  const other = { ...cue, text: "再见！" };
  const edited = applyChoiceInterjection(applyChoiceInterjection(project, press, cue), leave, other);
  const reopened = loadProject(saveProject(edited));
  expect(readChoiceInterjection(project, press)).toBeUndefined();
  expect(readChoiceInterjection(reopened, press)).toEqual(cue);
  const removed = applyChoiceInterjection(reopened, press);
  expect(readChoiceInterjection(removed, press)).toBeUndefined();
  expect(readChoiceInterjection(removed, leave)).toEqual(other);
  expect(applyChoiceInterjection(removed, leave).scripts[press.sceneId]?.preservedFields?.choiceInterjections).toBeUndefined();
});

it("rejects a missing option or invalid timing without modifying the script", () => {
  const { project, press } = setup();
  expect(() => applyChoiceInterjection(project, { ...press, optionId: "absent" }, cue)).toThrow();
  expect(() => applyChoiceInterjection(project, press, { ...cue, durationMs: 0 })).toThrow();
  expect(readChoiceInterjection(project, press)).toBeUndefined();
});
