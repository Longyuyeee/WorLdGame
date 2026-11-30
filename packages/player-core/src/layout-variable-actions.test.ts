import { expect, it } from "vitest";
import { createProjectTemplate, type CanonicalProject, type WebLayoutInteraction } from "@world-studio/project-domain";
import { advancePlayerCore, applyPlayerCoreLayoutVariablesV1, backPlayerCore, createPlayerCore, createPlayerCoreSessionSaveV1, createPlayerCoreSnapshotV1, loadPlayerCoreSessionSaveV1, selectPlayerCoreChoice, startPlayerCore } from "./player-core";
import { runRuntime, validateRuntimeInputStructureV1, validateRuntimeHistorySessionV1 } from "@world-studio/runtime";

function fixture(): CanonicalProject {
  const base = createProjectTemplate("变量动作", "layout-variable-core"), id = base.manifest.entrySceneId;
  return { ...base, chapters: base.chapters.map((chapter, i) => i === 0 ? { ...chapter, scenePaths: [...chapter.scenePaths, "scenes/finish.json"] } : chapter), scenes: [...base.scenes, { ...base.scenes[0]!, id: "finish", title: "结局", scriptPath: "scripts/finish.json", layoutPath: "layouts/finish.json" }], layouts: { ...base.layouts, finish: { schemaVersion: 1, sceneId: "finish", nodes: [] } }, variables: { schemaVersion: 1, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 0, scope: "story" }, { id: "flag", name: "已解锁", type: "boolean", defaultValue: false, scope: "story" }, { id: "route", name: "路线", type: "string", defaultValue: "月光", scope: "story" }] }, scripts: { [id]: { ...base.scripts[id]!, statements: [{ id: "one", kind: "narration", textId: "text_one", text: "当前段落" }, { id: "choice", kind: "choice", prompt: "继续吗", options: [{ id: "again", label: "继续", targetSceneId: id }, { id: "finish", label: "结束", targetSceneId: "finish" }] }] }, finish: { schemaVersion: 1, sceneId: "finish", statements: [{ id: "end", kind: "end", endingName: "完成" }] } } };
}
const interaction: WebLayoutInteraction = { then: "none", operations: [{ variableId: "score", operation: "add", value: 5 }, { variableId: "flag", operation: "toggle" }, { variableId: "route", operation: "set", value: "晨光" }] };
it("commits a group at the current line, saves and reloads it without advancing or adding duplicate reading rows", () => {
  const project = fixture(), source = startPlayerCore(createPlayerCore(project), project), applied = applyPlayerCoreLayoutVariablesV1(source, interaction, project.variables.variables);
  expect(source.status, JSON.stringify(source.diagnostics)).toBe("presenting"); expect(applied.ok).toBe(true); if (!applied.ok) throw Error(applied.message);
  const state = applied.state;
  expect(state.currentEvent).toEqual(source.currentEvent); expect(state.runtimeState!.cursor).toEqual(source.runtimeState!.cursor); expect(state.runtimeState!.variables).toEqual({ score: 5, flag: true, route: "晨光" });
  expect(state.historySession!.entries.at(-1)).toMatchObject({ event: null, executedInstructions: 0, input: { kind: "variablesChanged" } }); expect(validateRuntimeHistorySessionV1(state.artifacts!.story, state.historySession!)).toEqual([]);
  const saved = createPlayerCoreSessionSaveV1(state); expect(saved.ok).toBe(true); if (!saved.ok) throw Error("save");
  const restored = loadPlayerCoreSessionSaveV1(createPlayerCore(project), saved.serialized); expect(restored.ok).toBe(true); if (!restored.ok) throw Error(JSON.stringify(restored.diagnostics));
  expect(restored.state.runtimeState!.variables).toEqual(state.runtimeState!.variables); expect(restored.state.currentEvent).toEqual(source.currentEvent); expect(createPlayerCoreSnapshotV1(restored.state).presentation).toMatchObject({ kind: "narration", text: "当前段落" });
  expect(startPlayerCore(createPlayerCore(project), project).runtimeState!.variables.score).toBe(0);
});
it("accepts an interaction at a choice and refreshes its token so choosing and save/reopen still work", () => {
  const project = fixture(), choice = advancePlayerCore(startPlayerCore(createPlayerCore(project), project)); expect(choice.status).toBe("waiting-choice");
  const changed = applyPlayerCoreLayoutVariablesV1(choice, interaction, project.variables.variables); if (!changed.ok) throw Error(changed.message);
  expect(changed.state.runtimeState!.pendingChoice!.expectedStateRevision).toBe(changed.state.runtimeState!.stateRevision);
  const saved = createPlayerCoreSessionSaveV1(changed.state); if (!saved.ok) throw Error("save"); const loaded = loadPlayerCoreSessionSaveV1(createPlayerCore(project), saved.serialized); if (!loaded.ok) throw Error(JSON.stringify(loaded.diagnostics));
  expect(loaded.state.status).toBe("waiting-choice"); const selected = selectPlayerCoreChoice(loaded.state, "again"); expect(selected.status).toBe("presenting"); expect(selected.runtimeState!.variables.score).toBe(5); expect(selected.diagnostics).toEqual([]);
});
it("backtracks variable changes and creates a fresh branch on a new click", () => {
  const project = fixture(), source = startPlayerCore(createPlayerCore(project), project), changed = applyPlayerCoreLayoutVariablesV1(source, interaction, project.variables.variables); if (!changed.ok) throw Error(changed.message);
  const back = backPlayerCore(changed.state); expect(back.runtimeState!.variables.score).toBe(0); expect(back.currentEvent).toEqual(source.currentEvent);
  const branched = applyPlayerCoreLayoutVariablesV1(back, interaction, project.variables.variables); if (!branched.ok) throw Error(branched.message);
  expect(branched.state.runtimeState!.variables.score).toBe(5); expect(branched.state.historySession!.archives).toHaveLength(1); expect(validateRuntimeHistorySessionV1(branched.state.artifacts!.story, branched.state.historySession!)).toEqual([]);
});
it("rejects missing variables and overflow atomically and rejects actions before story start", () => {
  const project = fixture(), title = createPlayerCore(project), source = startPlayerCore(title, project);
  expect(applyPlayerCoreLayoutVariablesV1(title, interaction, project.variables.variables).ok).toBe(false);
  const invalid: WebLayoutInteraction = { then: "action", operations: [...interaction.operations, { variableId: "removed", operation: "toggle" }] };
  expect(applyPlayerCoreLayoutVariablesV1(source, invalid, project.variables.variables).ok).toBe(false); expect(source.runtimeState!.variables).toEqual({ score: 0, flag: false, route: "月光" });
  expect(applyPlayerCoreLayoutVariablesV1(source, { then: "none", operations: [{ variableId: "score", operation: "add", value: Number.MAX_SAFE_INTEGER }, { variableId: "score", operation: "add", value: 1 }] }, project.variables.variables).ok).toBe(false);
});
it("deduplicates receipts and rejects stale, malformed or wrong-type Runtime interaction inputs", () => {
  const project = fixture(), source = startPlayerCore(createPlayerCore(project), project), applied = applyPlayerCoreLayoutVariablesV1(source, interaction, project.variables.variables); if (!applied.ok) throw Error(applied.message);
  const input = applied.state.runtimeState!.inputReceipts.at(-1)!.input; expect(validateRuntimeInputStructureV1(input)).toBe(true);
  expect(runRuntime(source.artifacts!.story, applied.state.runtimeState!, { input }).state).toEqual(applied.state.runtimeState);
  const stale = { ...input, inputId: "different" }; expect(runRuntime(source.artifacts!.story, applied.state.runtimeState!, { input: stale }).diagnostics[0]!.code).toBe("RUNTIME_INPUT_STALE");
  const wrong = { ...input, inputId: "wrong", updates: [{ variableId: "score", value: true }] };
  expect(runRuntime(source.artifacts!.story, source.runtimeState!, { input: wrong }).diagnostics[0]!.code).toBe("RUNTIME_INPUT_MISMATCH");
  for (const invalid of [{ ...input, extra: true }, { ...input, updates: [] }, { ...input, updates: [{ variableId: "score", value: 1.5 }] }]) expect(validateRuntimeInputStructureV1(invalid)).toBe(false);
});
