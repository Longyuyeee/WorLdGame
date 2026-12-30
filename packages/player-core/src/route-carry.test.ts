import { describe, expect, it } from "vitest";
import { createVariableEntity, defaultItemDurability, itemDurabilityVariableId, loadProject, migrateS0Project, type SharedInventory } from "@world-studio/project-domain";
import { backPlayerCoreToHistoryEntryV1, createPlayerCore, createPlayerCoreSessionSaveV1, loadPlayerCoreSessionSaveV1, returnPlayerCoreToRouteEntryV1, selectPlayerCoreChoice, startPlayerCore } from "./player-core";

const keyDurability = itemDurabilityVariableId("stock_key");

function scenario(carryAcrossRoutes: boolean) {
  const base = loadProject(migrateS0Project({ schemaVersion: 0, id: "carry_tide", title: "潮汐", entrySceneId: "pier", characters: [], scenes: [
    { id: "pier", title: "栈桥", statements: [{ id: "fork", kind: "choice", prompt: "去哪里？", options: [
      { id: "go_lower", label: "走下栈桥", targetSceneId: "lower" },
      { id: "go_lamp", label: "开启灯塔", targetSceneId: "lamp", visibleWhen: "stock_key > 0" }
    ] }] },
    { id: "lower", title: "下层", statements: [
      { id: "mark", kind: "set", variable: "story_mark", expression: "true" },
      { id: "wear_key", kind: "set", variable: keyDurability, expression: "1" },
      { id: "find_key", kind: "narration", textId: "key_text", text: "找到钥匙" },
      { id: "lower_end", kind: "end", endingName: "关闭栈桥" },
    ] },
    { id: "lamp", title: "灯塔", statements: [
      { id: "use_key", kind: "set", variable: "stock_key", expression: "0" },
      { id: "open_lamp", kind: "narration", textId: "lamp_text", text: "开启灯塔" },
      { id: "lamp_end", kind: "end", endingName: "雾散" },
    ] },
  ] }).files);
  const inventory: SharedInventory = { version: 1, menu: true, items: [
    { id: "key", stock: "stock_key", name: "潮位钥匙", detail: "", image: "", limit: 1, carryAcrossRoutes, durability: defaultItemDurability },
    { id: "oil", stock: "stock_oil", name: "临时灯油", detail: "", image: "", limit: 2 },
  ], sources: [
    { id: "at_lower", item: "key", scene: "lower", step: "", option: "", amount: 1, once: true },
    { id: "oil_lower", item: "oil", scene: "lower", step: "", option: "", amount: 1, once: false },
  ] };
  const project = { ...base, variables: { ...base.variables, preservedFields: { sharedInventory: inventory }, variables: [
    createVariableEntity("stock_key", "持有钥匙", "number", 0, "story"),
    createVariableEntity(keyDurability, "钥匙耐久", "number", -1, "story"),
    createVariableEntity("stock_oil", "持有灯油", "number", 0, "story"),
    createVariableEntity("receipt_at_lower", "领过钥匙", "boolean", false, "story"),
    createVariableEntity("story_mark", "看见潮水", "boolean", false, "story"),
  ] } };
  const initial = startPlayerCore(createPlayerCore(project), project);
  const forkId = initial.historySession!.entries.at(-1)!.entryId;
  return { project, initial, forkId, lower: selectPlayerCoreChoice(initial, "go_lower") };
}

describe("route map item persistence", () => {
  it("only retains opt-in state, refreshes the choice immediately, and preserves the carried state after saving", () => {
    const { project, forkId, lower } = scenario(true);
    expect(lower.runtimeState?.variables).toMatchObject({ stock_key: 1, stock_oil: 1, receipt_at_lower: true, story_mark: true });
    expect(backPlayerCoreToHistoryEntryV1(lower, forkId).runtimeState?.variables).toMatchObject({
      stock_key: 0, stock_oil: 0, receipt_at_lower: false, story_mark: false,
    });
    const backed = returnPlayerCoreToRouteEntryV1(lower, forkId);
    expect(backed.status).toBe("waiting-choice");
    expect(backed.runtimeState?.variables).toMatchObject({ stock_key: 1, stock_oil: 0, receipt_at_lower: true, story_mark: false });
    expect(backed.runtimeState?.variables[keyDurability]).toBe(1);
    expect(backed.runtimeState?.pendingChoice?.options.map(row => row.optionId)).toContain("go_lamp");
    expect(backed.historySession?.archives).toHaveLength(1);
    const saved = createPlayerCoreSessionSaveV1(backed);
    if (!saved.ok) throw Error(JSON.stringify(saved.diagnostics));
    const reopened = loadPlayerCoreSessionSaveV1(startPlayerCore(createPlayerCore(project), project), saved.serialized);
    if (!reopened.ok) throw Error(JSON.stringify(reopened.diagnostics));
    const spent = selectPlayerCoreChoice(reopened.state, "go_lamp");
    const backAgain = returnPlayerCoreToRouteEntryV1(spent, backed.historySession!.entries[backed.historySession!.cursor - 2]!.entryId);
    expect(backAgain.runtimeState?.variables).toMatchObject({ stock_key: 0, receipt_at_lower: true });
    expect(backAgain.runtimeState?.pendingChoice?.options.map(row => row.optionId)).not.toContain("go_lamp");
    const reentered = selectPlayerCoreChoice(backAgain, "go_lower");
    expect(reentered.status).toBe("presenting");
    expect(reentered.runtimeState?.variables).toMatchObject({ stock_key: 0, stock_oil: 1, receipt_at_lower: true });
    const repeatFork = reentered.historySession!.entries.find(entry => entry.event?.kind === "choice")!;
    const repeated = selectPlayerCoreChoice(returnPlayerCoreToRouteEntryV1(reentered, repeatFork.entryId), "go_lower");
    expect(repeated.status).toBe("presenting");
    expect(repeated.runtimeState?.variables).toMatchObject({ stock_key: 0, receipt_at_lower: true });
  });

  it("preserves normal history behavior when no item opts in", () => {
    const { forkId, lower } = scenario(false);
    expect(returnPlayerCoreToRouteEntryV1(lower, forkId)).toEqual(backPlayerCoreToHistoryEntryV1(lower, forkId));
  });
});
