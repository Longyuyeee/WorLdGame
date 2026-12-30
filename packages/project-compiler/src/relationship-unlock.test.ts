import { describe, expect, it } from "vitest";
import {
  createProjectTemplate, journalUnlockTargets, relationshipUnlocks,
  type CanonicalProject, type JsonObject, type ScriptDocument,
} from "@world-studio/project-domain";
import { addRelationshipScripts, authoredChoiceCondition } from "./contact-shift-scripts";

const initial = createProjectTemplate("人物", "018f08d8-71a1-7bc2-9827-2f4a843ee583");
const sceneId = initial.scenes[0]!.id;
const story = { id: "story", label: "聊聊", visibleWhen: "taken == 0" };
const leave = { id: "leave", label: "离开" };

function fixture(minimum = 2, unlocks = ["story"], exit: JsonObject = leave, topic: JsonObject = story): CanonicalProject {
  const relation = {
    person: "staff", label: "信任", variableId: "score",
    stages: [
      { minimum: 0, name: "初识", hint: "" },
      { minimum, name: "搭档", hint: "", unlocks: unlocks.map(optionId => ({ sceneId, choiceId: "receipt", optionId })) },
    ],
  };
  const script = {
    ...initial.scripts[sceneId]!,
    statements: [{ kind: "choice", id: "receipt", prompt: "下班了", options: [topic, exit] }],
    preservedFields: { activityBoards: {
      map: { layout: "map", contacts: { a: { name: "站务员", shift: { person: "staff" } } }, relationships: [relation] },
      receipt: { layout: "journal", back: "leave" },
    } },
  };
  return {
    ...initial, scripts: { ...initial.scripts, [sceneId]: script },
    variables: { ...initial.variables, variables: [{ id: "score", type: "number" }] },
  };
}

describe("手记的关系门槛", () => {
  it.each([2, 3])("按阶段数值 %i 生成条件，保留原有的一次性限制与源工程", minimum => {
    const project = fixture(minimum);
    const scripts = new Map<string, ScriptDocument>();
    addRelationshipScripts(project, scripts);
    const options = scripts.get(sceneId)!.statements[0]!.options as JsonObject[];
    expect(options[0]!.visibleWhen).toBe(`(taken == 0) && (score >= ${minimum})`);
    expect(authoredChoiceCondition(options[0]!, "visibleWhen")).toBe("taken == 0");
    expect(options[1]).toEqual(leave);
    expect(story.visibleWhen).toBe("taken == 0");
    expect(project.scripts[sceneId]!.statements[0]!.options).toEqual([story, leave]);
  });
  it("列出候选项时，使用当前绑定保护最后一个普通出口", () => {
    const project = fixture(2, ["story"], { id: "map", label: "返回地图" }, { id: "story", label: "聊天" });
    const targets = journalUnlockTargets(project);
    expect(targets.map(t => t.canUnlock)).toEqual([true, true]);
    expect(journalUnlockTargets(project, [targets[0]!.link]).map(t => t.canUnlock)).toEqual([true, false]);
    expect(() => relationshipUnlocks(project)).not.toThrow();
  });
  it("保护返回入口，拒绝失效、冲突或会锁死手记的绑定", () => {
    expect(journalUnlockTargets(fixture()).map(t => t.canUnlock)).toEqual([true, false]);
    expect(() => relationshipUnlocks(fixture(2, ["lost"]))).toThrow("不存在");
    expect(() => relationshipUnlocks(fixture(2, ["story", "story"]))).toThrow("重复绑定");
    expect(() => relationshipUnlocks(fixture(2, ["leave"]))).toThrow("返回按钮");
    expect(() => relationshipUnlocks(fixture(2, ["story"], { ...leave, enabledWhen: "score > 1" }))).toThrow("无条件");
  });
});
