import { expect, it } from "vitest";
import {
  advancePlayerCore,
  applyPlayerCoreItemUseV1,
  backPlayerCore,
  createPlayerCore,
  createPlayerCoreSessionSaveV1,
  loadPlayerCoreSessionSaveV1,
  selectPlayerCoreChoice,
  startPlayerCore,
} from "@world-studio/player-core";
import { compileProject } from "@world-studio/project-compiler";
import {
  DEFAULT_WEB_PLAYER_APPEARANCE,
  appendItemArchiveHistory,
  applyWebPlayerAppearance,
  defaultWebPlayerLayout,
  defaultSharedItemInspectionBoard,
  defaultSharedItemWipeBoard,
  sharedItemWipeWindow,
  sharedItemWipeStageList,
  sharedItemWipeTraceBeforeClear,
  exportProjectBinaryZip,
  feedbackAfterItemUse,
  formatItemSourceFeedback,
  defaultItemDurability,
  itemDurabilityVariableId,
  selectedItemDurability,
  sharedItemDurability,
  importProjectBinaryZip,
  defaultWebPlayerSkin,
  createProjectService,
  createProjectTemplate,
  createCharacterEntity,
  createVariableEntity,
  executeProjectBatch,
  loadProject,
  itemCommandProblem,
  isItemBookAppearance,
  isItemFeedbackLook,
  isItemFeedbackStageCue,
  isSharedItemInspectionLayout,
  isSharedItemInspection,
  sharedItemWipeProgress,
  sharedItemWipeTargetCells,
  isSharedItemInspectionBox,
  type ItemFeedbackStage,
  itemCommandRoutesForTarget,
  type ItemCommand,
  readItemArchiveHistory,
  readSharedInventory,
  resolveItemBookAppearance,
  saveProject,
  sharedItemCandidates,
  sharedItemArchiveDetail,
  sharedItemArchiveRows,
  sharedItemCaseOrigin,
  sharedItemHolding,
  setSharedItemSeries,
  sourceCycleReceipt,
  undoProject,
  type CanonicalProject,
  type ProjectCommand,
  type SharedInventory,
  type ItemSource,
} from "@world-studio/project-domain";
import {
  advanceRuntimeHistoryV1,
  backRuntimeHistoryV1,
  createRuntimeHistorySessionV1,
  createRuntimeSchedulerSessionV1,
  createRuntimeSaveV1,
  createRuntimeState,
  loadRuntimeSaveV1,
  runRuntime,
  scheduleRuntimeBatchV1,
  type RuntimeStateV1,
} from "@world-studio/runtime";
import { sharedInventoryCommands } from "./SharedInventoryDialog";
import { planInventoryStart } from "./custom-inventory-edit";
import { caseExample } from "./interactive-case";
import { caseCommands } from "./interactive-case-update";
import { adoptCaseCommandMigration, inspectCaseCommandMigration } from "./case-command-migration";
import { buildTestimonyChapter, initialTestimony } from "./testimony-chapter";
import {
  exportItemCommandPackage,
  newReference,
  prepareItemCommandImport,
  readItemCommandPackage,
  referenceKey,
  withImportedRuleVariables,
} from "./item-command-package";
import { rehearsalAnchors } from "./item-command-authoring";
import { prepareItemRehearsal, rehearseItemCommand } from "./item-command-rehearsal";
import {
  exportPortableItemCommand,
  readPortableItemCommand,
  preparePortableItemCommand,
  ruleAcquisitionAnchors,
  ruleArtEntity,
  ruleWithoutDependencies,
} from "./item-command-portability";
import { createBlobDigest } from "@world-studio/project-persistence";
import { buildTrustedLazyEditIndex } from "./trusted-lazy-edit-index";

function apply(project: CanonicalProject, commands: readonly Record<string, unknown>[]) {
  const result = executeProjectBatch(
    createProjectService(project),
    commands.map((c, i) => ({ ...c, commandId: "cmd_" + i, expectedRevision: 0 })) as ProjectCommand[],
  );
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function compiled(project: CanonicalProject) {
  const result = compileProject(project);
  if (!result.ok) throw Error(JSON.stringify(result.diagnostics));
  return result.artifacts.story;
}
function start(story: ReturnType<typeof compiled>, initialVariables: Record<string, number | boolean> = {}) {
  const result = createRuntimeState(story, {
    buildId: "build_items",
    executionId: "author",
    initialVariables,
  });
  if (!result.ok) throw Error(JSON.stringify(result.diagnostics));
  return result.state;
}
function choose(state: RuntimeStateV1, optionId: string) {
  const choice = state.pendingChoice!;
  return {
    schemaVersion: 1 as const,
    kind: "choiceSelected" as const,
    inputId: "pick_" + state.stateRevision,
    executionId: state.executionId,
    expectedStateRevision: state.stateRevision,
    logicalSequence: choice.logicalSequence,
    requestId: choice.requestId,
    instructionId: choice.instructionId,
    optionId,
  };
}
it("restores source receipts with the story and only grants the selected accessible option up to its limit", () => {
  const template = createProjectTemplate("补给", "shareditems"),
    end = template.manifest.entrySceneId;
  const scene = "scene_supply";
  const blank = apply(template, [
    {
      kind: "scene.create",
      sceneId: scene,
      chapterId: template.chapters[0]!.id,
      title: "取物",
      makeEntry: true,
    },
  ]).project;
  const project: CanonicalProject = {
    ...blank,
    scripts: {
      ...blank.scripts,
      [scene]: {
        ...blank.scripts[scene]!,
        statements: [
          { kind: "narration", id: "give", textId: "give_text", text: "值班员把钥匙递过来。" },
          {
            kind: "choice",
            id: "desk",
            prompt: "检查哪里？",
            options: [
              { id: "drawer", label: "打开抽屉", targetSceneId: scene },
              { id: "pass", label: "离开", targetSceneId: end },
              {
                id: "locked",
                label: "上锁的柜门",
                targetSceneId: scene,
                enabledWhen: "false",
                disabledReason: "锁住了",
              },
            ],
          },
        ],
      },
    },
  };
  const key = {
    id: "item_key",
    stock: "stock_item_key",
    name: "钥匙",
    image: "",
    detail: "",
    limit: 1,
    discoveryId: "seen_key",
  };
  const medicine = {
    ...key,
    id: "item_medicine",
    stock: "stock_item_medicine",
    name: "药瓶",
    limit: 3,
    discoveryId: "seen_medicine",
  };
  const config: SharedInventory = {
    version: 1,
    menu: true,
    items: [key, medicine],
    sources: [
      { id: "line_key", scene, step: "give", option: "", item: key.id, amount: 1, once: true, feedback: { granted: { message: "取得钥匙" } } },
      {
        id: "drawer_medicine",
        scene,
        step: "desk",
        option: "drawer",
        item: medicine.id,
        amount: 2,
        once: false,
        feedback: { granted: { message: "找到了补给" } },
      },
      {
        id: "locked_medicine",
        scene,
        step: "desk",
        option: "locked",
        item: medicine.id,
        amount: 1,
        once: true,
      },
    ],
  };
  const configured = apply(project, sharedInventoryCommands(project, config));
  expect(undoProject(configured).project).toEqual(project);
  const stored = loadProject(saveProject(configured.project));
  if (stored.mode !== "editable") throw Error();
  expect(readSharedInventory(stored)).toEqual(config);
  const story = compiled(stored),
    first = createRuntimeHistorySessionV1(story, start(story)),
    line = advanceRuntimeHistoryV1(story, first.session);
  expect(line.state.variables).toMatchObject({
    stock_item_key: 1,
    seen_key: true,
    receipt_line_key: true,
    stock_item_medicine: 0,
  });
  expect(line.itemSourceFeedback).toEqual({ sourceId: "line_key", status: "granted", granted: 1, holding: 1 });
  expect(backRuntimeHistoryV1(story, line.session).state.variables).toMatchObject({
    stock_item_key: 0,
    seen_key: false,
    receipt_line_key: false,
  });
  const opened = runRuntime(story, line.state).state;
  const locked = runRuntime(story, opened, { input: choose(opened, "locked") });
  expect(locked.state.variables).toEqual(opened.variables);
  expect(locked.itemSourceFeedback).toBeUndefined();
  expect(runRuntime(story, opened, { input: choose(opened, "pass") }).state.variables).toEqual(
    opened.variables,
  );
  const taken = runRuntime(story, opened, { input: choose(opened, "drawer") });
  expect(taken.diagnostics).toEqual([]);
  expect(taken.state.variables).toMatchObject({ stock_item_medicine: 2, seen_medicine: true });
  expect(taken.itemSourceFeedback).toEqual({ sourceId: "drawer_medicine", status: "granted", granted: 2, holding: 2 });
  expect(runRuntime(story, taken.state, { input: choose(opened, "drawer") }).itemSourceFeedback).toBeUndefined();
  const waiting = runRuntime(story, taken.state).state;
  const save = createRuntimeSaveV1(story, waiting);
  if (!save.ok) throw Error();
  const reload = loadRuntimeSaveV1(story, save.serialized, { expectedBuildId: "build_items" });
  if (!reload.ok) throw Error();
  const capped = runRuntime(story, reload.state, { input: choose(reload.state, "drawer") });
  expect(capped.state.variables.stock_item_medicine).toBe(3);
  expect(capped.itemSourceFeedback?.granted).toBe(1);
  const used = runRuntime(
    story,
    start(story, { seen_key: true, receipt_line_key: true, stock_item_key: 0 }),
  ).state;
  expect(sharedItemHolding(key, used.variables)).toMatchObject({ quantity: 0, discovered: true });
});
it("adopts the original case stock and preserves a verified record when entering the case again", () => {
  const blank = createProjectTemplate("末班交接", "itemcase"),
    recipe = caseExample();
  const withCase = apply(blank, caseCommands(blank, "night", recipe, true).commands).project;
  const record = sharedItemCandidates(withCase).find((i) => i.clue === "record")!;
  const config: SharedInventory = {
    version: 1,
    menu: true,
    items: [{ ...record, discoveryId: "seen_record" }],
    sources: [],
  };
  const story = compiled(apply(withCase, sharedInventoryCommands(withCase, config)).project);
  expect(sharedItemCaseOrigin(withCase, record)?.option).toContain("_find_record");
  const legacy = compiled(withCase);
  expect(runRuntime(legacy, start(legacy, { [record.stock]: 2 })).state.variables[record.stock]).toBe(0);
  const after = runRuntime(story, start(story, { [record.stock]: 2 }));
  expect(after.diagnostics).toEqual([]);
  expect(sharedItemHolding(config.items[0]!, after.state.variables)).toEqual({
    quantity: 1,
    verified: true,
    discovered: true,
  });
});

it("adopts an existing bag by stock variable, keeping the old page actions and authored opening quantity", () => {
  const template = createProjectTemplate("补给背包", "legacybag");
  const bag = planInventoryStart(
    template,
    { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: defaultWebPlayerSkin() },
    { name: "行囊", count: 2, entry: "reading" },
  );
  const original = bag.preview,
    row = bag.appearance.skin.layout!.pages![0]!.lists![0]!.items[0]!;
  const item = sharedItemCandidates(original).find((i) => i.stock === row.inventory!.quantityVariableId)!;
  const config: SharedInventory = {
    version: 1,
    menu: false,
    readingButton: bag.appearance.skin.layout!.reading.components.at(-1)!.id,
    items: [{ ...item, discoveryId: "seen_supply" }],
    sources: [],
  };
  const adopted = apply(original, sharedInventoryCommands(original, config)).project;
  expect(adopted.ui).toEqual(original.ui);
  const story = compiled(adopted),
    initial = start(story);
  expect(sharedItemHolding(config.items[0]!, initial.variables)).toEqual({
    quantity: 2,
    verified: false,
    discovered: true,
  });
  expect(adopted.variables.variables.filter((v) => v.id === item.stock)).toHaveLength(1);
});

function dockFixture(empty: ItemCommand["empty"] = "disable") {
  const blank = createProjectTemplate("渡口", "dockcommand");
  const end = blank.manifest.entrySceneId;
  const points = apply(
    blank,
    ["dock", "inspect"].map((sceneId) => ({
      kind: "scene.create",
      sceneId,
      chapterId: blank.chapters[0]!.id,
      title: sceneId,
      makeEntry: sceneId === "dock",
    })),
  ).project;
  const project: CanonicalProject = {
    ...points,
    scripts: {
      ...points.scripts,
      dock: {
        ...points.scripts.dock!,
        statements: [
          {
            id: "dock_choice",
            kind: "choice",
            prompt: "登船吗？",
            options: [
              { id: "board", label: "交票上船", targetSceneId: end },
              { id: "stay", label: "再等一班", targetSceneId: "dock" },
            ],
          },
        ],
      },
      inspect: {
        ...points.scripts.inspect!,
        statements: [
          { id: "pass_read", kind: "narration", textId: "pass_text", text: "检票员看了看通行证。" },
          { id: "pass_end", kind: "end", endingName: "通行" },
        ],
      },
    },
  };
  const items = ["ticket", "pass"].map((id) => ({
    id,
    stock: "stock_item_" + id,
    discoveryId: "seen_" + id,
    name: id,
    image: "",
    detail: "",
    limit: 3,
  }));
  const cmd: ItemCommand = {
    id: "board_cmd",
    label: "交票上船",
    mode: "submit",
    trigger: "option",
    empty,
    origins: [{ sceneId: "dock", stepId: "dock_choice", optionId: "board" }],
    routes: [
      { itemId: "ticket", targetSceneId: "", consume: true },
      { itemId: "pass", targetSceneId: "inspect", consume: false },
    ],
  };
  const config: SharedInventory = { version: 1, menu: true, items, sources: [], commands: [cmd] };
  return {
    project,
    config,
    cmd,
    end,
    story: compiled(apply(project, sharedInventoryCommands(project, config)).project),
  };
}

it("records acquisition, verification and handover with the original, and restores them with the same history position", () => {
  const fixture = dockFixture();
  const project = apply(fixture.project, [
    { kind: "variable.create", variable: createVariableEntity("stock_item_ticket", "维修记录", "number", 0, "story") },
    { kind: "variable.create", variable: createVariableEntity("case_clock", "案发时间", "number", 18, "story") },
  ]).project;
  const record = { ...fixture.config.items[0]!, name: "维修记录", limit: 1, caseKey: "archive_case", clue: "record",
    detail: "尚未核实。", verifiedDetail: "留存了已核实的签字。", archive: { status: "原件已归档" } };
  const optional = { ...fixture.config.items[1]!, archive: { history: false, hidden: true } };
  const command = { ...fixture.cmd, archiveNote: "档案员签收了原件。" };
  const source: ItemSource = { id: "grant_record", scene: "dock", step: "", option: "", item: record.id,
    amount: 1, once: true, archiveNote: "值班员取出了维修记录。" };
  const prepared = apply(project, sharedInventoryCommands(project, { ...fixture.config, items: [record, optional],
    commands: [command], sources: [source], archiveClockId: "case_clock",
    book: { archiveMode: "released", archiveCategoryFilter: true, archiveHistory: "all", archiveTimeFormat: "{时间} 时" } })).project;
  const saved = loadProject(saveProject(prepared));
  const inventory = readSharedInventory(saved);
  expect(inventory.archiveClockId).toBe("case_clock");
  const archived = inventory.items[0]!;
  expect(archived.archivedVerificationId).toBeTruthy();
  const journal = archived.archiveHistoryId!;
  expect(journal).toBeTruthy();
  expect(inventory.items[1]?.archiveHistoryId).toBeUndefined();
  const story = compiled(saved);
  const initial = start(story, { stock_item_pass: 1 });
  const acquired = advanceRuntimeHistoryV1(story, createRuntimeHistorySessionV1(story, initial).session);
  const current = acquired.state;
  const before = advanceRuntimeHistoryV1(story, acquired.session, { input: { schemaVersion: 1, kind: "variablesChanged",
    executionId: current.executionId, inputId: "verify_original", logicalSequence: current.nextInputSequence,
    expectedStateRevision: current.stateRevision, instructionId: current.pendingChoice!.instructionId,
    updates: [{ variableId: "case_clock", value: 20 }, { variableId: archived.stock, value: 2 }] } });
  expect(before.diagnostics).toEqual([]);
  expect(sharedItemArchiveRows(inventory.items, before.state.variables, "released")).toEqual([]);
  expect(sharedItemArchiveRows(inventory.items, before.state.variables, "discovered")).toEqual([archived]);
  const after = advanceRuntimeHistoryV1(story, before.session, { input: { ...choose(before.state, "board"), itemId: "ticket" } });
  expect(after.diagnostics).toEqual([]);
  expect(sharedItemHolding(archived, after.state.variables)).toEqual({ discovered: true, quantity: 0, verified: false });
  expect(sharedItemArchiveRows(inventory.items, after.state.variables, "released")).toEqual([archived]);
  expect(sharedItemArchiveDetail(archived, after.state.variables)).toEqual({ verified: true, detail: "留存了已核实的签字。" });
  expect(readItemArchiveHistory(after.state.variables[journal])).toEqual([
    { order: 3, kind: "removed", quantity: 1, note: "档案员签收了原件。", time: 20 },
    { order: 2, kind: "verified", time: 18 },
    { order: 1, kind: "acquired", quantity: 1, note: "值班员取出了维修记录。", time: 18 },
  ]);
  const savedState = createRuntimeSaveV1(story, after.state);
  if (!savedState.ok) throw Error(JSON.stringify(savedState.diagnostics));
  const restored = loadRuntimeSaveV1(story, savedState.serialized, { expectedBuildId: "build_items" });
  if (!restored.ok) throw Error(JSON.stringify(restored.diagnostics));
  expect(sharedItemArchiveDetail(archived, restored.state.variables).verified).toBe(true);
  expect(restored.state.variables[journal]).toEqual(after.state.variables[journal]);
  const backed = backRuntimeHistoryV1(story, after.session).state;
  expect(sharedItemArchiveRows(inventory.items, backed.variables, "released")).toEqual([]);
  expect(sharedItemHolding(archived, backed.variables).verified).toBe(true);
  expect(readItemArchiveHistory(backed.variables[journal]).map((row) => row.kind)).toEqual(["verified", "acquired"]);
  expect(sharedItemArchiveRows(inventory.items, start(story).variables, "discovered")).toEqual([]);
  const bundle = readItemCommandPackage(JSON.stringify(exportItemCommandPackage(saved, inventory, command)));
  expect(bundle.command.archiveNote).toBe(command.archiveNote);
  expect(bundle.references.find((row) => row.kind === "item" && row.id === record.id)).toMatchObject({ archive: record.archive });
  const missingClock = apply(saved, sharedInventoryCommands(saved, { ...inventory, archiveClockId: "deleted_clock" })).project;
  expect(compiled(missingClock).variableLifecycle?.itemArchiveClockId).toBeUndefined();
});

it("keeps recent acquisitions and removals even after repeated non-consuming submissions", () => {
  const acquired = appendItemArchiveHistory("", { kind: "acquired", quantity: 2 });
  let records = acquired;
  for (let index = 1; index <= 6; index++) records = appendItemArchiveHistory(records, { kind: "kept", note: `第 ${index} 次查验` });
  records = appendItemArchiveHistory(records, { kind: "removed", quantity: 1 });
  const history = readItemArchiveHistory(records);
  expect(history.map((entry) => entry.kind)).toEqual(["removed", "kept", "kept", "kept", "kept", "acquired"]);
  expect(history.map((entry) => entry.order)).toEqual([8, 7, 6, 5, 4, 1]);
});

it("uses the same conditional restock policy after revisiting a capacity-blocked source and importing it", async () => {
  const fixture = dockFixture();
  const project = apply(fixture.project, [
    { kind: "variable.create", variable: createVariableEntity("shift_number", "交班日", "number", 1, "story") },
    { kind: "variable.create", variable: createVariableEntity("shift_ready", "交接完成", "boolean", false, "story") },
  ]).project;
  const source: ItemSource = { id: "grant_cycle", scene: "dock", step: "", option: "", item: "ticket", amount: 2, once: false,
    archiveNote: "每班从补给柜取用。",
    rules: { cycleVariableId: "shift_number", capacity: "all", conditions: [{ variableId: "shift_ready", compare: "eq", value: true }] },
    feedback: {
      condition: { message: "先完成交接。" },
      granted: { message: "领取{道具}×{发放数量}，当前有{持有数量}件。", stage: { name: "发放", cues: [
        { id: "push_camera", command: "camera", at: 0, parameters: { action: "move", zoom: "1.1" } },
      ] } },
      capacity: { message: "等腾出空间再领。" },
      claimed: { message: "当班已经领取。" },
    } };
  const inventory = { ...fixture.config, sources: [source] };
  const savedProject = loadProject(saveProject(apply(project, sharedInventoryCommands(project, inventory)).project));
  const story = compiled(savedProject);
  const receipt = sourceCycleReceipt(source);
  const first = runRuntime(story, start(story, { stock_item_ticket: 2 }));
  expect(first.itemSourceFeedback).toEqual({ sourceId: source.id, status: "condition", granted: 0, holding: 2 });
  const player = startPlayerCore(createPlayerCore(savedProject), savedProject);
  expect(player.itemSourceFeedback?.status).toBe("condition");
  const playerSave = createPlayerCoreSessionSaveV1(player);
  if (!playerSave.ok) throw Error(JSON.stringify(playerSave.diagnostics));
  const playerLoad = loadPlayerCoreSessionSaveV1(player, playerSave.serialized);
  if (!playerLoad.ok) throw Error(JSON.stringify(playerLoad.diagnostics));
  expect(playerLoad.state.itemSourceFeedback).toBeUndefined();
  let state = first.state;
  const supply = () => [state.variables.stock_item_ticket, state.variables[receipt]];
  const change = (updates: Record<string, number | boolean>) => {
    const result = runRuntime(story, state, { input: { schemaVersion: 1, kind: "variablesChanged", inputId: `change_${state.stateRevision}`,
      executionId: state.executionId, expectedStateRevision: state.stateRevision, logicalSequence: state.nextInputSequence,
      instructionId: state.pendingChoice!.instructionId, updates: Object.entries(updates).map(([variableId, value]) => ({ variableId, value })) } });
    expect(result.diagnostics).toEqual([]);
    state = result.state;
  };
  const revisit = () => {
    const result = runRuntime(story, state, { input: choose(state, "stay") });
    expect(result.diagnostics).toEqual([]);
    state = result.state;
    return result.itemSourceFeedback;
  };
  change({ stock_item_ticket: 1 });
  expect(revisit()?.status).toBe("condition");
  expect(supply()).toEqual([1, ""]);
  change({ shift_ready: true, stock_item_ticket: 2 });
  expect(revisit()).toEqual({ sourceId: source.id, status: "capacity", granted: 0, holding: 2 });
  expect(supply()).toEqual([2, ""]);
  change({ stock_item_ticket: 1 });
  const issued = revisit()!;
  expect(issued).toEqual({ sourceId: source.id, status: "granted", granted: 2, holding: 3 });
  expect(formatItemSourceFeedback(source.feedback!.granted!, "船票", issued).message).toBe("领取船票×2，当前有3件。");
  expect(supply()).toEqual([3, "1"]);
  const save = createRuntimeSaveV1(story, state);
  if (!save.ok) throw Error(JSON.stringify(save.diagnostics));
  expect(save.serialized).not.toContain("itemSourceFeedback");
  const load = loadRuntimeSaveV1(story, save.serialized, { expectedBuildId: "build_items" });
  if (!load.ok) throw Error(JSON.stringify(load.diagnostics));
  state = load.state;
  change({ stock_item_ticket: 0 });
  expect(revisit()?.status).toBe("claimed");
  expect(supply()).toEqual([0, "1"]);
  change({ shift_number: 2 });
  revisit();
  expect(supply()).toEqual([2, "2"]);

  const portable = await readPortableItemCommand(await exportPortableItemCommand(savedProject, inventory, fixture.cmd, null));
  const target = apply(fixture.project, [
    { kind: "variable.create", variable: createVariableEntity("delivery_week", "领件周", "number", 4, "story") },
    { kind: "variable.create", variable: createVariableEntity("may_collect", "可以领件", "boolean", true, "story") },
  ]).project;
  const entry = ruleAcquisitionAnchors(target).find((row) => row.sceneId === "dock" && !row.stepId)!;
  const origin = rehearsalAnchors(target).find((row) => row.optionId === "board")!;
  const choices = { "item:ticket": newReference, "item:pass": newReference, "scene:inspect": "inspect", ["choice:" + origin.key]: origin.key,
    "variable:shift_number": "delivery_week", "variable:shift_ready": "may_collect" };
  const empty: SharedInventory = { version: 1, items: [], sources: [], menu: true };
  const dependencies = { art: {}, buttons: {}, sources: { 0: { anchor: entry.key, amount: 2, once: false } } };
  let serial = 0;
  const fresh = (prefix: string) => prefix + ++serial;
  expect(() => preparePortableItemCommand(portable, target, empty, { ...choices, "variable:shift_ready": "" }, dependencies, fresh))
    .toThrow(/交接完成/);
  const adopted = preparePortableItemCommand(portable, target, empty, choices, dependencies, fresh);
  const imported = adopted.config.sources[0]!;
  expect(imported.rules).toEqual({ cycleVariableId: "delivery_week", capacity: "all", conditions: [{ variableId: "may_collect", compare: "eq", value: true }] });
  expect(imported.feedback).toEqual(source.feedback);
  expect(imported.archiveNote).toEqual(source.archiveNote);
  const importedStory = compiled(apply(target, sharedInventoryCommands(target, adopted.config)).project);
  const initial = runRuntime(importedStory, start(importedStory)).state;
  expect(initial.variables[sourceCycleReceipt(imported)]).toBe("4");
  expect(initial.variables[adopted.config.items.find((item) => item.id === imported.item)!.stock]).toBe(2);

  // A small scheduler batch may apply an entry reward before reaching a story boundary.
  const dock = savedProject.scripts.dock!;
  const delayed = { ...savedProject, scripts: { ...savedProject.scripts, dock: { ...dock, statements: [
    { id: "prepare_dock", kind: "set", variable: "shift_number", expression: "shift_number" }, ...dock.statements,
  ] } } };
  const delayedStory = compiled(delayed);
  const history = createRuntimeHistorySessionV1(delayedStory, start(delayedStory, { shift_ready: true }));
  const scheduler = createRuntimeSchedulerSessionV1(delayedStory, history.session);
  if (!scheduler.ok) throw Error(JSON.stringify(scheduler.diagnostics));
  const policy = { schemaVersion: 1, mode: "auto", speed: "normal", skipActivation: null, stopInstructionIds: [],
    unavailableEffectDescriptorIds: [], instantInstructionBudget: 1,
    autoTiming: { baseDelayMilliseconds: 0, millisecondsPerReadableUnit: 0, readableUnits: 0, voiceDurationMilliseconds: 0,
      voiceTailMilliseconds: 0 } } as const;
  const partial = scheduleRuntimeBatchV1(delayedStory, scheduler.session, policy);
  expect(partial.stopReason).toBe("budget");
  expect(partial.itemSourceFeedback).toBeUndefined();
  const settled = scheduleRuntimeBatchV1(delayedStory, partial.session, policy);
  expect(settled.itemSourceFeedback).toEqual({ sourceId: source.id, status: "granted", granted: 2, holding: 2 });
  expect(JSON.stringify(settled.session.history)).not.toContain("itemSourceFeedback");
  expect(scheduleRuntimeBatchV1(delayedStory, settled.session, policy).itemSourceFeedback).toBeUndefined();
});

it("validates a held item before consuming it and resolves each item's authored response exactly once", () => {
  const { story, end } = dockFixture();
  const initial = createRuntimeHistorySessionV1(
    story,
    start(story, { stock_item_ticket: 2, stock_item_pass: 1 }),
  );
  const dock = advanceRuntimeHistoryV1(story, initial.session);
  const choice = choose(dock.state, "board");
  for (const input of [
    choice,
    { ...choice, itemId: "unknown" },
    { ...choose(dock.state, "stay"), itemId: "ticket" },
  ]) {
    const rejected = runRuntime(story, dock.state, { input });
    expect(rejected.diagnostics.length).toBeGreaterThan(0);
    expect(rejected.state).toEqual(dock.state);
  }
  function roundTrip(state: RuntimeStateV1) {
    const saved = createRuntimeSaveV1(story, state);
    if (!saved.ok) throw Error(JSON.stringify(saved.diagnostics));
    const restored = loadRuntimeSaveV1(story, saved.serialized, { expectedBuildId: "build_items" });
    if (!restored.ok) throw Error(JSON.stringify(restored.diagnostics));
    return restored.state;
  }
  const input = { ...choice, itemId: "ticket" };
  const before = roundTrip(dock.state);
  const board = advanceRuntimeHistoryV1(story, dock.session, { input });
  expect(board.diagnostics).toEqual([]);
  expect(board.state.cursor.sceneId).toBe(end);
  expect(board.state.variables.stock_item_ticket).toBe(1);
  const after = roundTrip(board.state);
  expect(runRuntime(story, after, { input }).state.variables.stock_item_ticket).toBe(1);
  const restored = backRuntimeHistoryV1(story, board.session).state;
  expect(restored.variables).toEqual(dock.state.variables);
  expect(restored.pendingChoice).toEqual(dock.state.pendingChoice);
  const show = runRuntime(story, before, { input: { ...choice, itemId: "pass" } });
  expect(show.diagnostics).toEqual([]);
  expect(show.state.cursor.sceneId).toBe("inspect");
  expect(show.state.variables).toEqual(dock.state.variables);
});

it("honors an author's empty-stock policy and rejects conflicting button assignments", () => {
  for (const empty of ["open", "disable", "hide"] as const) {
    const { story, cmd, config, project } = dockFixture(empty);
    const dock = runRuntime(story, start(story)).state;
    const options = dock.pendingChoice!.options;
    const board = options.find((o) => o.optionId === "board");
    if (empty === "hide") expect(board).toBeUndefined();
    else expect(!!board?.disabled).toBe(empty === "disable");
    const rejected = runRuntime(story, dock, { input: { ...choose(dock, "board"), itemId: "ticket" } });
    expect(rejected.diagnostics.length).toBeGreaterThan(0);
    expect(rejected.state.variables).toEqual(dock.variables);
    expect(runRuntime(story, dock, { input: choose(dock, "stay") }).diagnostics).toEqual([]);
    if (empty === "open") {
      const menu: ItemCommand = { ...cmd, trigger: "menu" };
      expect(itemCommandProblem(project, config.items, [menu, { ...menu, id: "other" }])).toContain(
        "同一个剧情选项",
      );
      expect(
        itemCommandProblem(project, config.items, [
          menu,
          { ...menu, id: "other", origins: [{ ...menu.origins[0]!, optionId: "stay" }] },
        ]),
      ).toContain("同一处剧情的阅读菜单");
    }
  }
});

it("can rewind a hand-in and choose a different item on the same button, then save the new branch", () => {
  const { project, config } = dockFixture();
  const draft = apply(project, sharedInventoryCommands(project, config)).project;
  const stocked = {
    ...draft,
    variables: {
      ...draft.variables,
      variables: draft.variables.variables.map((v) =>
        v.id === "stock_item_ticket" || v.id === "stock_item_pass" ? { ...v, defaultValue: 1 } : v,
      ),
    },
  };
  const dock = startPlayerCore(createPlayerCore(stocked), stocked);
  const ticket = selectPlayerCoreChoice(dock, "board", "ticket");
  expect(ticket.runtimeState?.variables.stock_item_ticket).toBe(0);
  const rewound = backPlayerCore(ticket);
  expect(rewound.runtimeState?.variables.stock_item_ticket).toBe(1);
  const shown = selectPlayerCoreChoice(rewound, "board", "pass");
  expect(shown.status).toBe("presenting");
  expect(shown.runtimeState?.cursor.sceneId).toBe("inspect");
  expect(shown.runtimeState?.variables.stock_item_pass).toBe(1);
  expect(createPlayerCoreSessionSaveV1(shown).ok).toBe(true);
});

it("reveals character dossiers by story state and compiles a non-consuming presentation for an explicit dossier", () => {
  const { project, config, cmd } = dockFixture();
  const profile = { id: "profile_shen", stock: "stock_profile_shen", name: "沈岚", image: "", detail: "值守夜班。",
    limit: 1, categoryIds: ["crew"], profile: { role: "值班员", startsVisible: true } };
  const items = [...config.items, profile];
  const routes = [{ itemId: profile.id, targetSceneId: "inspect", consume: false }];
  const command = { ...cmd, routes };
  const categories = [{ id: "crew", name: "人员" }];
  const inventory = { ...config, categories, items, commands: [command] };
  const installed = apply(project, sharedInventoryCommands(project, inventory)).project;
  const reopened = loadProject(saveProject(installed));
  expect(readSharedInventory(reopened).items.at(-1)).toEqual(profile);
  expect(reopened.variables.variables.find(row => row.id === profile.stock)?.defaultValue).toBe(1);
  expect(sharedItemArchiveRows(items, { [profile.stock]: 1 }, "discovered")).toEqual([]);
  expect(itemCommandProblem(project, items, [{ ...command, routes: [{ ...routes[0]!, consume: true }] }], categories)).toMatch(/关闭消耗/);
  expect(itemCommandRoutesForTarget({ ...command, routes: [{ itemId: "", categoryId: "crew", targetSceneId: "", consume: false }] }, items).size).toBe(0);
  const story = compiled(reopened);
  const before = runRuntime(story, start(story, { [profile.stock]: 1 })).state;
  const after = runRuntime(story, before, { input: { ...choose(before, "board"), itemId: profile.id } });
  expect(after.diagnostics).toEqual([]);
  expect(after.state.cursor.sceneId).toBe("inspect");
  expect(after.state.variables[profile.stock]).toBe(1);
  const hidden = { ...inventory, items: [...config.items, { ...profile, profile: { ...profile.profile, startsVisible: false } }] };
  const amended = apply(reopened, sharedInventoryCommands(reopened, hidden)).project;
  expect(amended.variables.variables.find(row => row.id === profile.stock)?.defaultValue).toBe(0);
});

it("uses a series rule to submit one named piece and carries the grouping to a new project", () => {
  const { project: draft, config, cmd } = dockFixture();
  const project = apply(draft, [
    { kind: "variable.create", variable: createVariableEntity("read_ticket_date", "已看见日期章", "boolean", false, "story") },
    { kind: "variable.create", variable: createVariableEntity("ticket_examined", "已对照船票", "boolean", false, "story") },
  ]).project;
  const series = { id: "ferry_tickets", name: "渡口船票" };
  const inspection = [{ id: "spot_1", x: 41, y: 23.5, label: "日期章", detail: "只能在今晚使用。", discoveryFlag: "read_ticket_date" }];
  const inspectionViews = [{ id: "view_reverse", label: "背面", image: "",
    points: [{ ...inspection[0]!, label: "背面日期", visibleAfterFlag: "ticket_examined" }] }];
  const items = config.items.map((item, index) => setSharedItemSeries({ ...item, limit: 1,
    name: index === 0 ? "蓝印票 · 01" : "红印票 · 02", ...(index === 0 ? { inspection, inspectionViews, inspectionZoom: 3 as const } : {}) }, series.id));
  expect(setSharedItemSeries(items[0]!, undefined)).toMatchObject({ categoryIds: [series.id] });
  expect(setSharedItemSeries(items[0]!, undefined).seriesId).toBeUndefined();
  const grouped: ItemCommand = { ...cmd, routes: [{ itemId: "", categoryId: series.id, targetSceneId: "", consume: true }] };
  const installed = apply(project, sharedInventoryCommands(project, { ...config, items, categories: [series], commands: [grouped],
    book: { archiveMode: "released", archiveHistory: "changes" } })).project;
  const reopened = loadProject(saveProject(installed));
  const inventory = readSharedInventory(reopened);
  expect(inventory.items[0]?.inspection).toEqual(inspection);
  expect(inventory.items[0]?.inspectionViews).toEqual(inspectionViews);
  expect(inventory.items[0]?.inspectionZoom).toBe(3);
  expect(inventory.items[1]?.inspectionZoom).toBeUndefined();
  expect(inventory.items.map((item) => item.seriesId)).toEqual([series.id, series.id]);
  expect([...itemCommandRoutesForTarget(grouped, inventory.items).keys()]).toEqual(["ticket", "pass"]);
  const story = compiled(reopened);
  const before = runRuntime(story, start(story, { stock_item_ticket: 1, stock_item_pass: 1 })).state;
  const after = runRuntime(story, before, { input: { ...choose(before, "board"), itemId: "pass" } });
  expect(after.diagnostics).toEqual([]);
  expect(after.state.variables).toMatchObject({ stock_item_ticket: 1, stock_item_pass: 0 });
  expect(sharedItemArchiveRows(inventory.items, after.state.variables, "released").map((item) => item.id)).toEqual(["pass"]);
  expect(readItemArchiveHistory(after.state.variables[inventory.items[0]!.archiveHistoryId!])).toEqual([]);
  expect(readItemArchiveHistory(after.state.variables[inventory.items[1]!.archiveHistoryId!])[0]?.kind).toBe("removed");

  const bundle = readItemCommandPackage(JSON.stringify(exportItemCommandPackage(reopened, inventory, grouped)));
  const anchor = rehearsalAnchors(project).find((row) => row.optionId === "board")!;
  let serial = 0;
  const empty = { version: 1 as const, items: [], sources: [], menu: true };
  const mappings = { ["choice:" + anchor.key]: anchor.key, ["category:" + series.id]: newReference,
    "item:ticket": newReference, "item:pass": newReference, "variable:read_ticket_date": newReference };
  const nextId = (prefix: string) => prefix + ++serial;
  expect(() => prepareItemCommandImport(bundle, project, empty, mappings, nextId)).toThrow("已对照船票");
  const importedDraft = prepareItemCommandImport(bundle, project, empty,
    { ...mappings, "variable:ticket_examined": newReference }, nextId);
  const imported = importedDraft.config;
  expect(imported.categories?.[0]?.name).toBe(series.name);
  expect(imported.items.find(item => item.name === "蓝印票 · 01")?.inspection)
    .toEqual([{ ...inspection[0], discoveryFlag: importedDraft.variables[0]?.id }]);
  expect(imported.items.find(item => item.name === "蓝印票 · 01")?.inspectionZoom).toBe(3);
  expect(imported.items[0]?.inspectionViews).toEqual([{ ...inspectionViews[0],
    points: [{ ...inspectionViews[0]!.points[0], discoveryFlag: importedDraft.variables[0]?.id,
      visibleAfterFlag: importedDraft.variables[1]?.id }] }]);
  expect(imported.items.map((item) => item.seriesId)).toEqual([imported.categories?.[0]?.id, imported.categories?.[0]?.id]);
  expect(new Set(imported.items.map((item) => item.stock)).size).toBe(2);

  const exact = exportItemCommandPackage(reopened, inventory, { ...grouped, routes: [cmd.routes[0]!] });
  expect(exact.references.some((ref) => ref.kind === "category" && ref.id === series.id)).toBe(true);
  expect(exact.references.filter((ref) => ref.kind === "item").map((ref) => ref.id)).toEqual(["ticket"]);
});

it("includes a checkpoint's tool and success switch when a rule carries its inspected item to another work", () => {
  const { project: draft, config, cmd } = dockFixture();
  const variableId = "date_revealed";
  const project = apply(draft, [{
    kind: "variable.create", variable: createVariableEntity(variableId, "已发现日期", "boolean", false, "story"),
  }]).project;
  const region = { column: 10, row: 4, width: 2, height: 2, showOutline: false, missHint: "试试另一侧。" };
  const trace = { region: { ...region, width: 1, height: 1 }, instruction: "找出末尾的 07。" };
  const desktop = defaultSharedItemWipeBoard("desktop");
  const boards = { desktop, mobile: defaultSharedItemWipeBoard("mobile") };
  const traceBoard = defaultSharedItemWipeBoard("desktop", "trace");
  const recordBoard = { ...defaultSharedItemWipeBoard("mobile", "record"), enabled: false };
  const phaseBoards = { trace: { desktop: traceBoard }, record: { mobile: recordBoard } };
  const wipe = { threshold: 65, cover: "#716454", mark: "渡船 07", instruction: "擦去印章上的薄蜡。", region, trace, boards, phaseBoards };
  expect(sharedItemWipeWindow(wipe, "wipe", "desktop")).toBe(desktop);
  expect(sharedItemWipeWindow(wipe, "trace", "desktop")).toBe(traceBoard);
  expect(sharedItemWipeWindow(wipe, "trace", "mobile")).toBe(boards.mobile);
  expect(sharedItemWipeWindow(wipe, "record", "mobile")).toBe(recordBoard);
  const tool = { itemId: "pass", consume: true, pendingDetail: "需要一件道具。", mismatch: "没有反应。", wipe };
  const point = { id: "spot_1", label: "日期", detail: "今晚有效。", x: 41, y: 23, discoveryFlag: variableId, tool };
  expect(isSharedItemInspection([{ ...point, discoveryFlag: undefined }])).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, threshold: 95 } } }])).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, cover: "transparent" } } }])).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, region: { ...region, width: 3 } } } }])).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, trace: { ...trace, instruction: "" } } } }])).toBe(false);
  const secondTrace = { label: "舷印", region: { ...trace.region, column: trace.region.column - 1 } };
  const multiTrace = { ...trace, label: "票号", order: "sequence", additional: [secondTrace] };
  const validTrace = (candidate: unknown) => isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, trace: candidate } } }]);
  expect(validTrace(multiTrace)).toBe(true);
  expect(validTrace({ ...multiTrace, order: "any" })).toBe(true);
  expect(validTrace({ ...multiTrace, order: "random" })).toBe(false);
  expect(validTrace({ ...multiTrace, additional: [{ ...secondTrace, region: trace.region }] })).toBe(false);
  expect(validTrace({ ...multiTrace, additional: [{ ...secondTrace, label: " 票号 " }] })).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, boards: { desktop: {
    ...desktop, positions: { ...desktop.positions, primary: desktop.positions.picture },
  } } } } }])).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, phaseBoards: { invalid: { desktop } } } } }])).toBe(false);
  const customTraceBoard = { ...traceBoard, positions: { ...traceBoard.positions,
    back: { x: 72, y: 5, width: 18, height: 10 } }, overlays: ["back"] };
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe,
    phaseBoards: { trace: { desktop: customTraceBoard } }, phaseHeadings: { trace: { title: "核对维修批次", hideContext: true } },
  } } }])).toBe(true);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe,
    phaseHeadings: { trace: { title: "  " } },
  } } }])).toBe(false);
  const preparation = { threshold: 75, instruction: "铺展显影片。" };
  expect(sharedItemWipeStageList({ trace, preparation })).toEqual(["apply", "wipe", "trace", "record"]);
  expect(sharedItemWipeStageList({ trace, preparation, traceFirst: true })).toEqual(["trace", "apply", "wipe", "record"]);
  expect(sharedItemWipeStageList({ trace, traceFirst: true })).toEqual(["trace", "wipe", "record"]);
  expect(sharedItemWipeStageList({ traceFirst: true })).toEqual(["wipe", "record"]);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, traceFirst: "before" } } }])).toBe(false);
  const operationOrder = ["apply", "trace", "wipe"] as const;
  expect(sharedItemWipeStageList({ trace, preparation, operationOrder: [...operationOrder] })).toEqual([...operationOrder, "record"]);
  expect(sharedItemWipeTraceBeforeClear({ trace, preparation, operationOrder: [...operationOrder] })).toBe(true);
  expect(sharedItemWipeTraceBeforeClear({ trace, operationOrder: ["trace"] })).toBe(false);
  const validFlow = (order: unknown, settings = { trace, preparation }, traceMiss: unknown = "return") =>
    isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, ...settings, operationOrder: order, traceMiss } } }]);
  expect(validFlow(operationOrder)).toBe(true);
  expect(validFlow(["apply"])).toBe(true);
  expect(validFlow(["trace"])).toBe(true);
  for (const invalid of [[], ["wipe", "apply"], ["trace", "trace"], ["record"]]) expect(validFlow(invalid)).toBe(false);
  expect(validFlow(["trace"], { trace, preparation }, "unknown")).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, preparation, clearBatch: 3,
    phaseBoards: { apply: { desktop } } } } }])).toBe(true);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, preparation: { ...preparation, threshold: 0 } } } }])).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, clearBatch: 73 } } }])).toBe(false);
  const clearMicrophone = { threshold: 7, holdMs: 320 };
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, clearBatch: 3, clearMicrophone } } }])).toBe(true);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, clearMicrophone } } }])).toBe(false);
  expect(isSharedItemInspection([{ ...point, tool: { ...tool, wipe: { ...wipe, clearBatch: 3,
    clearMicrophone: { ...clearMicrophone, holdMs: 50 } } } }])).toBe(false);
  const target = sharedItemWipeTargetCells(region);
  expect(target).toEqual([58, 59, 70, 71]);
  expect(sharedItemWipeProgress(new Set([0, 1, 58]), target)).toBe(25);
  expect(sharedItemWipeProgress(new Set([0, 1]), target)).toBe(0);
  expect(sharedItemWipeProgress(new Set([0, 1]), sharedItemWipeTargetCells())).toBe(2);
  const inventory = { ...config, items: [{ ...config.items[0]!, inspection: [point] }, config.items[1]!] };
  const inspectTicket = { ...cmd, routes: cmd.routes.filter(route => route.itemId === "ticket") };
  const bundle = readItemCommandPackage(JSON.stringify(exportItemCommandPackage(project, inventory, inspectTicket)));
  expect(bundle.references).toContainEqual(expect.objectContaining({ kind: "item", id: "pass", required: true }));
  const anchor = rehearsalAnchors(project).find(row => row.optionId === "board")!;
  const mappings = { ["choice:" + anchor.key]: anchor.key, "item:ticket": newReference, "item:pass": newReference };
  const empty = { version: 1 as const, items: [], sources: [], menu: true };
  let serial = 0;
  const nextId = (prefix: string) => prefix + ++serial;
  expect(() => prepareItemCommandImport(bundle, project, empty, mappings, nextId)).toThrow("已发现日期");
  const imported = prepareItemCommandImport(bundle, project, empty, { ...mappings, ["variable:" + variableId]: newReference }, nextId);
  const newTool = imported.config.items.find(item => item.name === "pass");
  const newPoint = imported.config.items.find(item => item.name === "ticket")?.inspection?.[0];
  expect(newTool?.id).toBeTruthy();
  expect(newPoint).toEqual({ ...point, discoveryFlag: imported.variables[0]?.id, tool: { ...tool, itemId: newTool?.id } });
});

function giveOpeningStock(project: CanonicalProject, stockId: string, quantity: number) {
  return {
    ...project,
    variables: {
      ...project.variables,
      variables: project.variables.variables.map((variable) =>
        variable.id === stockId ? { ...variable, defaultValue: quantity } : variable,
      ),
    },
  };
}

it("uses the selected piece's own durability for wear, empty fallback, repair and reacquisition", () => {
  const fixture = dockFixture();
  const { config, cmd } = fixture;
  const dock = fixture.project.scripts.dock!;
  const choice = dock.statements[0]!;
  const project: CanonicalProject = { ...fixture.project, scripts: { ...fixture.project.scripts,
    dock: { ...dock, statements: [{ ...choice, options: [...(Array.isArray(choice.options) ? choice.options : []),
      { id: "leave_tools", label: "完成巡检", targetSceneId: fixture.end }] }] } } };
  const items = config.items.map((item, index) => ({ ...setSharedItemSeries(item, "tools"), limit: 1,
    durability: { ...defaultItemDurability, label: "电量", maximum: index ? 2 : 3, initial: index ? 1 : 2,
      resetOnAcquire: index === 0 } }));
  const route = { itemId: "", categoryId: "tools", targetSceneId: "", consume: false };
  const fallback = { conditions: [], effects: [], consume: false, destination: "stay" as const, targetSceneId: "", feedback: "电量不足" };
  const inspect: ItemCommand = { ...cmd, routes: [{ ...route, outcomes: [
    { ...fallback, conditions: [{ variableId: selectedItemDurability, compare: "gte", value: 1 }],
      effects: [{ kind: "durability", amount: -1 }], feedback: "照亮刻印" }, fallback,
  ] }] };
  const charge: ItemCommand = { ...cmd, id: "charge_tools", origins: [{ ...cmd.origins[0]!, optionId: "stay" }],
    routes: [{ ...route, outcomes: [{ ...fallback, effects: [{ kind: "durability", amount: 4 }], feedback: "已经充电" }] }] };
  const editable = apply(project, sharedInventoryCommands(project, { ...config, items, categories: [{ id: "tools", name: "工具" }],
    commands: [inspect, charge], book: { archiveMode: "discovered", archiveHistory: "changes" } })).project;
  const savedProject = loadProject(saveProject(editable));
  const initialized = giveOpeningStock(giveOpeningStock(savedProject, items[0]!.stock, 1), items[1]!.stock, 1);
  let player = startPlayerCore(createPlayerCore(initialized), initialized);
  expect(player.status, JSON.stringify(player.diagnostics)).toBe("waiting-choice");
  const points = () => items.map((item) => sharedItemDurability(item, player.runtimeState!.variables)?.value);
  const use = (command: ItemCommand, itemId: string) => {
    const result = applyPlayerCoreItemUseV1(player, { commandId: command.id, itemId, optionId: command.origins[0]!.optionId })!;
    player = result.state;
    return result.feedback;
  };
  const journal = readSharedInventory(initialized).items[1]!.archiveHistoryId!;
  expect(points()).toEqual([2, 1]);
  expect(use(inspect, "pass")).toBe("照亮刻印");
  expect(points()).toEqual([2, 0]);
  expect(use(inspect, "pass")).toBe("电量不足");
  expect(points()).toEqual([2, 0]);
  expect(use(charge, "pass")).toBe("已经充电");
  expect(points()).toEqual([2, 2]);
  expect(readItemArchiveHistory(player.runtimeState!.variables[journal]).slice(0, 2).map(({ kind, durability }) => ({ kind, durability }))).toEqual([
    { kind: "restored", durability: { before: 0, after: 2 } }, { kind: "worn", durability: { before: 1, after: 0 } },
  ]);
  const save = createPlayerCoreSessionSaveV1(player);
  if (!save.ok) throw Error(JSON.stringify(save.diagnostics));
  const loaded = loadPlayerCoreSessionSaveV1(player, save.serialized);
  if (!loaded.ok) throw Error(JSON.stringify(loaded.diagnostics));
  player = loaded.state;
  expect(points()).toEqual([2, 2]);
  expect(use(inspect, "ticket")).toBe("照亮刻印");
  expect(points()).toEqual([1, 2]);
  const program = compiled(initialized);
  let state = player.runtimeState!;
  const setStock = (item: typeof items[number], value: number) => {
    const result = runRuntime(program, state, { input: { schemaVersion: 1, kind: "variablesChanged", inputId: `stock_${state.stateRevision}`,
      executionId: state.executionId, logicalSequence: state.nextInputSequence, expectedStateRevision: state.stateRevision,
      instructionId: state.pendingChoice!.instructionId, updates: [{ variableId: item.stock, value }] } });
    expect(result.diagnostics).toEqual([]);
    state = result.state;
  };
  setStock(items[1]!, 0);
  setStock(items[1]!, 1);
  expect(state.variables[itemDurabilityVariableId(items[1]!.stock)]).toBe(2);
  setStock(items[0]!, 0);
  setStock(items[0]!, 1);
  expect(state.variables[itemDurabilityVariableId(items[0]!.stock)]).toBe(2);

  const inventory = readSharedInventory(initialized);
  const bundle = readItemCommandPackage(JSON.stringify(exportItemCommandPackage(initialized, inventory, inspect)));
  const anchor = rehearsalAnchors(project).find((row) => row.optionId === "board")!;
  expect(bundle.references.some((row) => row.id === selectedItemDurability)).toBe(false);
  let serial = 0;
  const imported = prepareItemCommandImport(bundle, project, { version: 1, items: [], sources: [], menu: true },
    { ["choice:" + anchor.key]: anchor.key, "category:tools": newReference, "item:ticket": newReference, "item:pass": newReference },
    (prefix) => prefix + ++serial);
  expect(imported.command.routes[0]?.outcomes?.[0]?.conditions[0]?.variableId).toBe(selectedItemDurability);
  expect(imported.config.items[1]?.durability?.initial).toBe(1);
});

it("re-evaluates a healing outcome on the current line, caps health and restores the settled inventory from a save", () => {
  const { project, config, end } = dockFixture();
  const draft = apply(project, [
    { kind: "variable.create", variable: createVariableEntity("hp", "生命", "number", 100, "story") },
  ]).project;
  const started: CanonicalProject = {
    ...draft,
    manifest: { ...draft.manifest, entrySceneId: end },
    scripts: {
      ...draft.scripts,
      [end]: {
        ...draft.scripts[end]!,
        statements: [
          { id: "first_aid", kind: "narration", textId: "first_aid_text", text: "准备出发。" },
          { id: "injury", kind: "set", variable: "hp", expression: "82" },
          { id: "injured", kind: "narration", textId: "injured_text", text: "手臂擦伤了。" },
          { id: "shelter", kind: "end", endingName: "休息" },
        ],
      },
    },
  };
  const heal: ItemCommand = {
    id: "healing",
    label: "使用药瓶",
    mode: "submit",
    trigger: "menu",
    origins: [],
    lines: [
      { sceneId: end, stepId: "first_aid" },
      { sceneId: end, stepId: "injured" },
    ],
    routes: [
      {
        itemId: "ticket",
        targetSceneId: "",
        consume: false,
        outcomes: [
          {
            conditions: [{ variableId: "hp", compare: "lt", value: 100 }],
            effects: [{ kind: "add", variableId: "hp", value: 30, max: 100 }],
            consume: true,
            destination: "stay",
            targetSceneId: "",
            feedback: "伤口已处理",
          },
          {
            conditions: [],
            effects: [],
            consume: false,
            destination: "stay",
            targetSceneId: "",
            feedback: "生命已满",
          },
        ],
      },
    ],
  };
  const installed = apply(started, sharedInventoryCommands(started, { ...config, commands: [heal] })).project;
  const final = giveOpeningStock(installed, "stock_item_ticket", 2);
  const player = startPlayerCore(createPlayerCore(final), final);
  const use = { commandId: heal.id, itemId: "ticket" };
  const full = applyPlayerCoreItemUseV1(player, use)!;
  expect(full.feedback).toBe("生命已满");
  expect(full.state.runtimeState?.variables).toMatchObject({ hp: 100, stock_item_ticket: 2 });
  const injured = advancePlayerCore(full.state);
  expect(injured.runtimeState?.variables.hp).toBe(82);
  const patched = applyPlayerCoreItemUseV1(injured, use)!;
  expect(patched.state.currentEvent).toEqual(injured.currentEvent);
  expect(patched.state.runtimeState?.variables).toMatchObject({ hp: 100, stock_item_ticket: 1 });
  const logged = patched.state.historySession!.entries.at(-1)!.input!;
  expect(runRuntime(compiled(final), patched.state.runtimeState!, { input: logged }).state).toEqual(
    patched.state.runtimeState,
  );
  const saved = createPlayerCoreSessionSaveV1(patched.state);
  if (!saved.ok) throw Error(JSON.stringify(saved.diagnostics));
  const loaded = loadPlayerCoreSessionSaveV1(createPlayerCore(final), saved.serialized);
  if (!loaded.ok) throw Error(JSON.stringify(loaded.diagnostics));
  expect(loaded.state.currentEvent).toEqual(injured.currentEvent);
  expect(loaded.state.runtimeState?.variables).toMatchObject({ hp: 100, stock_item_ticket: 1 });
});

it("can reject a conditional exchange in place and atomically replace an accepted ticket with a pass and a flag", () => {
  const { project, config, cmd } = dockFixture();
  const draft = apply(project, [
    {
      kind: "variable.create",
      variable: createVariableEntity("verified", "审核通过", "boolean", false, "story"),
    },
    { kind: "variable.create", variable: createVariableEntity("issued", "已换证", "boolean", false, "story") },
    { kind: "variable.create", variable: createVariableEntity("exchange_clock", "换证时段", "string", "第一班", "story") },
  ]).project;
  const exchange: ItemCommand = {
    ...cmd,
    routes: [
      {
        ...cmd.routes[0]!,
        outcomes: [
          {
            conditions: [{ variableId: "verified", compare: "eq", value: true }],
            effects: [
              { kind: "set", variableId: "exchange_clock", value: "柜台关闭" },
              { kind: "grant", itemId: "pass", amount: 1 },
              { kind: "set", variableId: "issued", value: true },
            ],
            consume: true,
            destination: "scene",
            targetSceneId: "inspect",
            feedback: "换证成功",
          },
          {
            conditions: [],
            effects: [],
            consume: false,
            destination: "stay",
            targetSceneId: "",
            feedback: "待审核",
          },
        ],
      },
      cmd.routes[1]!,
    ],
  };
  const installed = apply(draft, sharedInventoryCommands(draft, { ...config, commands: [exchange], archiveClockId: "exchange_clock",
    book: { archiveMode: "discovered", archiveHistory: "changes" } })).project;
  const stocked = giveOpeningStock(installed, "stock_item_ticket", 1);
  const use = { commandId: exchange.id, itemId: "ticket", optionId: "board" };
  const rejected = applyPlayerCoreItemUseV1(startPlayerCore(createPlayerCore(stocked), stocked), use)!;
  expect(rejected.stays).toBe(true);
  expect(rejected.state.runtimeState?.variables).toMatchObject({
    stock_item_ticket: 1,
    stock_item_pass: 0,
    issued: false,
  });
  const reviewed = {
    ...stocked,
    variables: {
      ...stocked.variables,
      variables: stocked.variables.variables.map((v) =>
        v.id === "verified" ? { ...v, defaultValue: true } : v,
      ),
    },
  };
  const accepted = applyPlayerCoreItemUseV1(startPlayerCore(createPlayerCore(reviewed), reviewed), use)!;
  expect(accepted.stays).toBe(false);
  expect(accepted.state.runtimeState?.cursor.sceneId).toBe("inspect");
  const selected = selectPlayerCoreChoice(
    startPlayerCore(createPlayerCore(reviewed), reviewed),
    "board",
    "ticket",
  );
  expect(selected.runtimeState?.cursor.sceneId).toBe("inspect");
  expect(accepted.state.runtimeState?.variables).toMatchObject({
    stock_item_ticket: 0,
    stock_item_pass: 1,
    seen_pass: true,
    issued: true,
    exchange_clock: "柜台关闭",
  });
  const [ticket, pass] = readSharedInventory(installed).items;
  expect(readItemArchiveHistory(accepted.state.runtimeState?.variables[ticket!.archiveHistoryId!])).toEqual([
    { kind: "removed", quantity: 1, order: 1, time: "第一班" },
  ]);
  expect(readItemArchiveHistory(accepted.state.runtimeState?.variables[pass!.archiveHistoryId!])).toEqual([
    { kind: "acquired", quantity: 1, order: 1, time: "第一班" },
  ]);
});

it("filters categories by chosen target and settles only the selected target's exact or category rule", () => {
  const { project, config, cmd } = dockFixture();
  const categories = [
    { id: "credential", name: "通行凭证" },
    { id: "letter", name: "手写信" },
  ];
  const items = config.items.map((row) => ({
    ...row,
    categoryIds: row.id === "ticket" ? ["credential", "letter"] : ["credential"],
  }));
  const inspect = { itemId: "", categoryId: "credential", targetSceneId: "inspect", consume: false };
  const submit = { itemId: "", categoryId: "letter", targetSceneId: "", consume: true };
  const command: ItemCommand = {
    ...cmd,
    targets: [
      { id: "clerk", label: "登记员", routes: [inspect, submit] },
      {
        id: "driver",
        label: "船长",
        inherit: false,
        routes: [submit, inspect, { itemId: "pass", targetSceneId: "inspect", consume: true }],
      },
      { id: "porter", label: "搬运工", inherit: false, routes: [submit] },
    ],
  };
  expect(itemCommandRoutesForTarget(command, items, "clerk").get("ticket")).toEqual(inspect);
  expect(itemCommandRoutesForTarget(command, items, "driver").get("ticket")).toEqual(submit);
  expect(itemCommandRoutesForTarget(command, items, "driver").get("pass")?.consume).toBe(true);
  expect(itemCommandRoutesForTarget(command, items, "porter").has("pass")).toBe(false);
  expect(itemCommandRoutesForTarget(command, items).size).toBe(0);
  const installed = apply(
    project,
    sharedInventoryCommands(project, { ...config, categories, items, commands: [command] }),
  ).project;
  const savedProject = loadProject(saveProject(installed));
  if (savedProject.mode !== "editable") throw Error("project");
  expect(readSharedInventory(savedProject).categories).toEqual(categories);
  const stocked = giveOpeningStock(
    giveOpeningStock(savedProject, "stock_item_ticket", 2),
    "stock_item_pass",
    1,
  );
  const start = startPlayerCore(createPlayerCore(stocked), stocked);
  const use = { commandId: command.id, itemId: "ticket", optionId: "board" };
  expect(applyPlayerCoreItemUseV1(start, use)).toBeNull();
  expect(selectPlayerCoreChoice(start, "board", "ticket")).toBe(start);
  expect(applyPlayerCoreItemUseV1(start, { ...use, targetId: "invented" })).toBeNull();
  expect(applyPlayerCoreItemUseV1(start, { ...use, itemId: "pass", targetId: "porter" })).toBeNull();
  const shown = applyPlayerCoreItemUseV1(start, { ...use, targetId: "clerk" })!;
  expect(shown.state.runtimeState?.cursor.sceneId).toBe("inspect");
  expect(shown.state.runtimeState?.variables.stock_item_ticket).toBe(2);
  const spent = selectPlayerCoreChoice(start, "board", "ticket", "driver");
  expect(spent.status).toBe("ended");
  expect(spent.runtimeState?.variables.stock_item_ticket).toBe(1);
  expect(
    spent.historySession?.entries.find((entry) => entry.input?.kind === "variablesChanged")?.input,
  ).toMatchObject({ itemUse: { ...use, targetId: "driver" } });
});

it("transfers a targeted category rule with new dependencies and rehearses the mapped option through runtime", () => {
  const { project, config, cmd } = dockFixture();
  const from = apply(project, [
    {
      kind: "character.create",
      character: createCharacterEntity("old_guard", "原检票员", "#555555", [], "normal"),
    },
    {
      kind: "variable.create",
      variable: createVariableEntity("checked_before", "已经核对", "boolean", false, "story"),
    },
  ]).project;
  const category = { id: "supplies", name: "补给" };
  const typed: SharedInventory = {
    ...config,
    categories: [category],
    items: config.items.map((item) => (item.id === "ticket" ? { ...item, categoryIds: [category.id] } : item)),
  };
  const command: ItemCommand = {
    ...cmd,
    routes: [],
    targets: [
      {
        id: "guard",
        label: "原检票员",
        characterId: "old_guard",
        routes: [
          {
            itemId: "",
            categoryId: "supplies",
            targetSceneId: "",
            consume: false,
            outcomes: [
              {
                conditions: [{ variableId: "checked_before", compare: "eq", value: true }],
                effects: [{ kind: "grant", itemId: "pass", amount: 1 }],
                consume: true,
                destination: "scene",
                targetSceneId: "inspect",
                feedback: "已收货",
              },
              {
                conditions: [],
                effects: [],
                consume: false,
                destination: "stay",
                targetSceneId: "",
                feedback: "还未核对",
              },
            ],
          },
        ],
      },
    ],
  };
  const bundle = readItemCommandPackage(JSON.stringify(exportItemCommandPackage(from, typed, command)));
  expect(bundle.references.find((row) => row.id === "ticket")).toMatchObject({ kind: "item", required: false });
  const to = apply(project, [
    {
      kind: "character.create",
      character: createCharacterEntity("local_guard", "驿站管事", "#555555", [], "normal"),
    },
    {
      kind: "variable.create",
      variable: createVariableEntity("wrong_type", "同名错误类型", "number", 0, "story"),
    },
  ]).project;
  const blank: SharedInventory = { version: 1, items: [], sources: [], menu: true };
  const choice = rehearsalAnchors(to).find((row) => row.optionId === "board")!;
  const choices = Object.fromEntries(
    bundle.references.map((ref) => [
      referenceKey(ref),
      ref.kind === "choice"
        ? choice.key
        : ref.kind === "scene"
          ? "inspect"
          : ref.kind === "character"
            ? "local_guard"
            : newReference,
    ]),
  );
  let sequence = 0;
  const fresh = (prefix: string) => prefix + "import_" + ++sequence;
  expect(() =>
    prepareItemCommandImport(bundle, to, blank, { ...choices, "variable:checked_before": "wrong_type" }, fresh),
  ).toThrow(/对应/);
  const plan = prepareItemCommandImport(bundle, to, blank, choices, fresh);
  expect(plan.command.targets?.[0]).toMatchObject({ characterId: "local_guard", label: "驿站管事" });
  const draft = withImportedRuleVariables(to, plan.variables);
  const story = prepareItemRehearsal(draft, plan.config, plan.command);
  const item = plan.config.items.find((row) => row.name === "ticket")!;
  const reward = plan.config.items.find((row) => row.name === "pass")!;
  const variable = String(plan.variables[0]!.id);
  const denied = rehearseItemCommand(story, choice, plan.command.id, item.id, "guard", {
    [item.stock]: 1,
    [variable]: false,
  });
  expect(denied.plan).toMatchObject({ consume: false, target: null, feedback: "还未核对" });
  const accepted = rehearseItemCommand(story, choice, plan.command.id, item.id, "guard", {
    [item.stock]: 1,
    [variable]: true,
  });
  expect(accepted.plan).toMatchObject({ consume: true, target: "inspect", feedback: "已收货" });
  expect(accepted.plan?.variables).toMatchObject({ [item.stock]: 0, [reward.stock]: 1 });
  expect(
    rehearseItemCommand(story, choice, plan.command.id, item.id, "guard", { [item.stock]: 0 }).plan,
  ).toBeNull();
  expect(readSharedInventory(to)).toEqual({ version: 1, items: [], sources: [], menu: false });
});

it("previews edited case entries and detail flows without rewriting their authored scripts or returning to duplicate stock", () => {
  const blank = createProjectTemplate("旧调查章", "modern-migration-test");
  const authored = apply(blank, caseCommands(blank, "migration", caseExample(), true).commands).project;
  const config: SharedInventory = { version: 1, items: [], sources: [], menu: true };
  const clean = inspectCaseCommandMigration(authored, config, "chapter_play_migration");
  expect(clean.entries.some((row) => row.status === "ready")).toBe(true);
  const first = clean.entries[0]!.origin!;
  const script = authored.scripts[first.sceneId]!;
  const edited = {
    ...authored,
    scripts: {
      ...authored.scripts,
      [first.sceneId]: {
        ...script,
        statements: script.statements.map((step) =>
          step.id !== first.stepId || !Array.isArray(step.options)
            ? step
            : {
                ...step,
                options: step.options.map((row) =>
                  row && typeof row === "object" && "id" in row && row.id === first.optionId
                    ? { ...row, targetSceneId: blank.manifest.entrySceneId }
                    : row,
                ),
              },
        ),
      },
    },
  };
  const detailId = "scene_play_migration_detail_record";
  const detail = edited.scripts[detailId]!;
  const handwritten = {
    ...edited,
    scripts: {
      ...edited.scripts,
      [detailId]: {
        ...detail,
        statements: [
          { id: "note", kind: "narration", textId: "note_text", text: "旧证物上有一段旁白。" },
          ...detail.statements,
        ],
      },
    },
  };
  const review = inspectCaseCommandMigration(handwritten, config, "chapter_play_migration");
  expect(review.entries.find((row) => row.origin?.optionId === first.optionId)).toMatchObject({
    status: "keep",
  });
  const record = review.evidence.find((row) => row.item.clue === "record")!;
  expect(record.status).toBe("review");
  let serial = 0;
  const next = adoptCaseCommandMigration(
    review,
    config,
    { entries: review.entries.map((row) => row.id), evidence: [record.id], trigger: "option" },
    () => String(++serial),
  );
  expect(next.command.origins.some((origin) => origin.optionId === first.optionId)).toBe(false);
  const applied = apply(
    handwritten,
    sharedInventoryCommands(handwritten, {
      ...config,
      items: next.items,
      sources: next.sources,
      commands: [next.command],
    }),
  );
  expect(applied.project.scripts).toEqual(handwritten.scripts);
  expect(next.items[0]?.stock).toBe(record.item.stock);
  expect(
    inspectCaseCommandMigration(
      applied.project,
      readSharedInventory(applied.project),
      "chapter_play_migration",
    ).evidence.find((row) => row.id === record.id)?.existing?.id,
  ).toBe(next.items[0]?.id);
  expect(undoProject(applied).project).toEqual(handwritten);
});

it("migrates a single-round chapter using scene entry grants and its original success and mistake paths", () => {
  const blank = createProjectTemplate("旧单轮章", "legacy-case-migration");
  const chapterId = "chapter_case_old";
  const legacy = apply(
    blank,
    buildTestimonyChapter(initialTestimony(true), [blank.manifest.entrySceneId], "old").commands,
  ).project;
  const config: SharedInventory = { version: 1, items: [], sources: [], menu: true };
  const preview = inspectCaseCommandMigration(legacy, config, chapterId);
  expect(preview.legacy).toBe(true);
  expect(preview.evidence.map((row) => row.status)).toEqual(["ready", "ready"]);
  const draft = adoptCaseCommandMigration(
    preview,
    config,
    {
      entries: preview.entries.map((row) => row.id),
      evidence: preview.evidence.map((row) => row.id),
      trigger: "menu",
    },
    () => "migrated",
  );
  expect(draft.sources).toHaveLength(2);
  const existing = { ...config, items: [draft.items[0]!], sources: [{ ...draft.sources[0]!, once: false }] };
  const existingPreview = inspectCaseCommandMigration(legacy, existing, chapterId);
  expect(existingPreview.evidence[0]?.sourceLabel).toBe("沿用原开场来源 · 每次进入");
  expect(
    adoptCaseCommandMigration(
      existingPreview,
      existing,
      {
        entries: preview.entries.map((row) => row.id),
        evidence: preview.evidence.map((row) => row.id),
        trigger: "menu",
      },
      () => "reused",
    ).sources,
  ).toEqual([existing.sources[0], draft.sources[1]]);
  const migrated = apply(
    legacy,
    sharedInventoryCommands(legacy, {
      ...config,
      items: draft.items,
      sources: draft.sources,
      commands: [draft.command],
    }),
  ).project;
  expect(migrated.scripts).toEqual(legacy.scripts);
  const ready = startPlayerCore(createPlayerCore(migrated), migrated);
  const [record, receipt] = draft.items;
  expect(ready.runtimeState?.variables).toMatchObject({
    [record!.stock]: 1,
    [receipt!.stock]: 1,
    receipt_case_entry_old_1: true,
  });
  const first = draft.command.origins[0]!;
  const wrong = selectPlayerCoreChoice(ready, first.optionId, receipt!.id);
  expect(wrong.runtimeState?.variables.var_case_old_chances).toBe(2);
  expect(wrong.currentEvent).toMatchObject({ kind: "choice" });
  const resume = wrong.runtimeState?.pendingChoice?.options.find((row) => !row.disabled)!;
  const back = selectPlayerCoreChoice(wrong, resume.optionId);
  const next = back.runtimeState?.pendingChoice?.options.find((row) => row.label === "下一句证词")!;
  const second = selectPlayerCoreChoice(back, next.optionId);
  const right = selectPlayerCoreChoice(second, draft.command.origins[1]!.optionId, record!.id);
  expect(right.runtimeState?.cursor.sceneId).toBe("scene_case_old_success");
  expect(right.runtimeState?.variables[record!.stock]).toBe(1);
});

it("round-trips a portable item command without writing the source script, duplicating rewards or overwriting the target button", async () => {
  const { project, config, cmd } = dockFixture();
  const png = Uint8Array.from(
    atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=="),
    (value) => value.charCodeAt(0),
  );
  const digest = createBlobDigest(png);
  const sourceAsset = {
    assetId: "ticket_art",
    kind: "cg",
    displayName: "船票图样",
    source: { digest, byteLength: png.byteLength, mimeType: "image/png" },
    assetIndexMetadata: { inspection: { status: "pass", width: 1, height: 1 } },
  };
  const layout = defaultWebPlayerLayout();
  const appearance = (id: string, text: string, itemCommandIds: string[]) => ({
    ...DEFAULT_WEB_PLAYER_APPEARANCE,
    skin: {
      ...defaultWebPlayerSkin(),
      layout: {
        ...layout,
        reading: {
          ...layout.reading,
          enabled: true,
          components: [
            {
              id,
              text,
              itemCommandIds,
              kind: "button" as const,
              action: "menu" as const,
              assetId: "",
              fit: "contain" as const,
              desktop: { anchor: "top-left" as const, x: 0, y: 0, width: 20, height: 10 },
              mobile: null,
              ...(itemCommandIds.length
                ? {
                    appearance: { normal: { background: "#173652", imageAssetId: "ticket_art" } },
                    conditions: {
                      visible: {
                        match: "all" as const,
                        rules: [{ variableId: "gate_open", operator: "eq" as const, value: true }],
                      },
                    },
                    interaction: {
                      then: "none" as const,
                      operations: [{ variableId: "gate_open", operation: "toggle" as const }],
                    },
                  }
                : {}),
            },
          ],
        },
      },
    },
  });
  const source = applyWebPlayerAppearance(
    {
      ...project,
      assets: { ...project.assets, assets: [sourceAsset] },
      variables: {
        ...project.variables,
        variables: [createVariableEntity("gate_open", "闸门打开", "boolean", true, "story")],
      },
    },
    appearance("layout_source_button", "交票按钮", [cmd.id]),
  );
  const standard = defaultSharedItemInspectionBoard("desktop");
  const previous = { ...standard.positions.previous!, y: 51 };
  const desktop = { ...standard, positions: { ...standard.positions, previous }, overlays: ["previous"] };
  const boards = { desktop, mobile: defaultSharedItemInspectionBoard("mobile") };
  expect(isSharedItemInspectionLayout({ boards })).toBe(true);
  expect(isSharedItemInspectionLayout({ boards: { desktop: { ...standard, positions: desktop.positions } } })).toBe(false);
  expect(isSharedItemInspectionLayout({ boards: { desktop: { ...desktop, overlays: ["previous", "previous"] } } })).toBe(false);
  expect(isSharedItemInspectionLayout({ boards: { desktop: { ...desktop, overlays: ["previous", "next"],
    positions: { ...desktop.positions, next: previous } } } })).toBe(false);
  expect(isSharedItemInspectionLayout({ boards: { desktop: { ...boards.desktop,
    positions: { ...boards.desktop.positions, record: standard.positions.picture } } } })).toBe(false);
  const wipe = { threshold: 65, cover: "#716454", mark: "印章 07", instruction: "擦去薄蜡。",
    frame: "classic" as const, overlayMark: false, coverImage: sourceAsset.assetId, revealImage: sourceAsset.assetId,
    initialImage: sourceAsset.assetId, preparation: { threshold: 75, instruction: "铺展显影片。" }, clearBatch: 3,
    phaseHeadings: { trace: { title: "核对维修批次", hideContext: true } },
    traceFirst: true,
    operationOrder: ["apply", "trace", "wipe"] as ("apply" | "trace" | "wipe")[],
    traceMiss: "return" as const,
    clearMicrophone: { threshold: 7, holdMs: 320 },
    trace: { order: "sequence" as const, label: "印章", instruction: "先确认印章，再检查批号。",
      region: { column: 4, row: 3, width: 1, height: 1, showOutline: false, missHint: "先核对印章。" },
      additional: [{ label: "批号", region: { column: 7, row: 4, width: 1, height: 1, showOutline: true, missHint: "再核对批号。" } }] },
    buttonLooks: { record: { primary: { label: "归档批次", iconAssetId: sourceAsset.assetId,
      textures: { normal: sourceAsset.assetId, disabled: sourceAsset.assetId } } } } };
  const inspectionViews = [{ id: "view_reverse", label: "背面", image: sourceAsset.assetId,
    points: [{ id: "spot_1", label: "印章", detail: "背面有印章。", x: 50, y: 60, discoveryFlag: "gate_open",
      tool: { itemId: "pass", consume: false, pendingDetail: "印章封住了。", mismatch: "没有效果。", wipe } }] }];
  const inspectionBox = { height: 78, depth: 66, color: "#8f6843", faces: { right: "view_reverse" } };
  expect(isSharedItemInspectionBox(inspectionBox, inspectionViews)).toBe(true);
  expect(isSharedItemInspectionBox({ ...inspectionBox, depth: 24 }, inspectionViews)).toBe(false);
  expect(isSharedItemInspectionBox({ ...inspectionBox, faces: { bottom: "removed_view" } }, inspectionViews)).toBe(false);
  expect(isSharedItemInspectionBox({ ...inspectionBox, faces: { ...inspectionBox.faces, left: "view_reverse" } }, inspectionViews)).toBe(false);
  const bundled = {
    ...config,
    items: config.items.map(item => item.id === "ticket" ? { ...item, image: sourceAsset.assetId, carryAcrossRoutes: true,
      inspectionMode: "box" as const, inspectionBox,
      inspectionLayout: { desktop: "notes-left" as const, mobile: "notes-top" as const, zoomTools: "below" as const,
        controls: { desktop: { previous: "left" as const, next: "right" as const, record: "picture" as const },
          mobile: { next: "right" as const } }, boards },
      inspectionViews,
    } : item),
    sources: [
      { id: "first", item: "ticket", scene: "inspect", step: "pass_read", option: "", amount: 1, once: true },
      { id: "second", item: "ticket", scene: "inspect", step: "", option: "", amount: 2, once: true },
    ],
  };
  const zip = await exportPortableItemCommand(source, bundled, cmd, { read: async () => png });
  const archive = importProjectBinaryZip(zip);
  const altered = Object.keys(archive).find((name) => name.startsWith("images/"))!;
  await expect(
    readPortableItemCommand(exportProjectBinaryZip({ ...archive, [altered]: new Uint8Array([1]) })),
  ).rejects.toThrow(/缺失或已变化/);
  const bundle = await readPortableItemCommand(zip);
  expect(bundle.art["ticket/view_reverse"]).toBe(digest);
  expect(bundle.art["ticket/view_reverse/spot_1/coverImage"]).toBe(digest);
  expect(bundle.art["ticket/view_reverse/spot_1/revealImage"]).toBe(digest);
  expect(bundle.art["ticket/view_reverse/spot_1/initialImage"]).toBe(digest);
  expect(bundle.art["ticket/view_reverse/spot_1/button:record:primary:disabled"]).toBe(digest);
  expect(bundle.art["ticket/view_reverse/spot_1/button:record:primary:icon"]).toBe(digest);
  const ticketRule = bundle.rule.references.find(row => row.kind === "item" && row.id === "ticket");
  expect(ticketRule).not.toHaveProperty("inspectionViews.0.points.0.tool.wipe.coverImage");
  expect(ticketRule).toHaveProperty("inspectionViews.0.points.0.tool.wipe.trace", wipe.trace);
  expect(ticketRule).toHaveProperty("inspectionViews.0.points.0.tool.wipe.phaseHeadings", wipe.phaseHeadings);
  expect(ticketRule).toHaveProperty("inspectionViews.0.points.0.tool.wipe.traceFirst", true);
  expect(ticketRule).toHaveProperty("inspectionViews.0.points.0.tool.wipe.operationOrder", wipe.operationOrder);
  expect(ticketRule).toHaveProperty("inspectionViews.0.points.0.tool.wipe.traceMiss", wipe.traceMiss);
  expect(ticketRule).toHaveProperty("inspectionViews.0.points.0.tool.wipe.clearMicrophone", wipe.clearMicrophone);
  expect(ticketRule).toHaveProperty("inspectionViews.0.points.0.tool.wipe.buttonLooks.record.primary", { label: "归档批次" });
  const target = applyWebPlayerAppearance(
    {
      ...project,
      variables: {
        ...project.variables,
        variables: [createVariableEntity("can_board", "可以登船", "boolean", true, "story")],
      },
    },
    appearance("layout_local_button", "登船柜台", []),
  );
  const choice = rehearsalAnchors(target).find((row) => row.optionId === "board")!;
  const choices = {
    "item:ticket": newReference,
    "item:pass": newReference,
    "scene:inspect": "inspect",
    "variable:gate_open": "can_board",
    ["choice:" + choice.key]: choice.key,
  };
  const sourceKey = ruleAcquisitionAnchors(target).find((row) => row.sceneId === "dock" && !row.stepId)!.key;
  const empty: SharedInventory = { version: 1, items: [], sources: [], menu: true };
  let serial = 0;
  const fresh = (prefix: string) => prefix + ++serial;
  const importPlan = preparePortableItemCommand(
    bundle,
    target,
    empty,
    choices,
    {
      art: {},
      buttons: { layout_source_button: "layout_local_button" },
      sources: {
        0: { anchor: sourceKey, amount: 1, once: true },
        1: { anchor: sourceKey, amount: 2, once: false },
      },
    },
    fresh,
  );
  expect(importPlan).toMatchObject({ importedSources: 1, reusedSources: 1, boundButtons: 1 });
  expect(importPlan.resources).toHaveLength(1);
  const importedImage = importPlan.resources[0]!.input.assetId;
  expect(importPlan.config.items.find(item => item.name === bundled.items[0]?.name)).toMatchObject({
    inspectionMode: "box", inspectionBox,
    inspectionLayout: { desktop: "notes-left", mobile: "notes-top", zoomTools: "below",
      controls: { desktop: { previous: "left", next: "right", record: "picture" }, mobile: { next: "right" } }, boards },
    inspectionViews: [{ id: "view_reverse", image: importPlan.resources[0]!.input.assetId, points: [{
      label: "印章", tool: { wipe: { ...wipe, coverImage: importedImage, revealImage: importedImage, initialImage: importedImage,
        buttonLooks: { record: { primary: { label: "归档批次", iconAssetId: importedImage,
          textures: { normal: importedImage, disabled: importedImage } } } } } },
    }] }],
  });
  const button = importPlan.appearance!.skin!.layout!.reading.components[0]!;
  expect(button).toMatchObject({
    id: "layout_local_button",
    text: "登船柜台",
    itemCommandIds: [importPlan.command.id],
  });
  const state = apply(target, [
    {
      kind: "project.item-command-presentation",
      appearance: importPlan.appearance,
      assets: importPlan.resources.map(ruleArtEntity),
      records: importPlan.resources.map((row) => row.record),
    },
    ...sharedInventoryCommands(target, importPlan.config),
  ]);
  expect(() => buildTrustedLazyEditIndex(state.project, "a".repeat(64))).not.toThrow();
  expect(loadProject(saveProject(state.project)).scripts).toEqual(target.scripts);
  expect(undoProject(state).project).toEqual(target);
  const ready = startPlayerCore(createPlayerCore(state.project), state.project);
  const ticket = importPlan.config.items.find((item) => item.name === "ticket")!;
  expect(ticket.carryAcrossRoutes).toBe(true);
  expect(ready.runtimeState?.variables[ticket.stock]).toBe(1);
  const legacy = preparePortableItemCommand(
    ruleWithoutDependencies(bundle.rule),
    target,
    empty,
    choices,
    { art: {}, buttons: {}, sources: {} },
    fresh,
  );
  expect(legacy).toMatchObject({ importedSources: 0, boundButtons: 0, resources: [] });
  const staged = preparePortableItemCommand(
    bundle,
    target,
    empty,
    choices,
    {
      art: {},
      sources: {},
      buttons: { layout_source_button: ":place" },
      placements: {
        layout_source_button: {
          text: "打开检票夹",
          position: "top-right",
          device: "desktop",
          keepConditions: true,
          variables: { gate_open: "can_board" },
        },
      },
    },
    fresh,
  );
  expect(staged.resources).toHaveLength(1);
  expect(staged.previewButton).toMatchObject({
    text: "打开检票夹",
    itemCommandOnly: true,
    visibility: "desktop",
    desktop: { anchor: "top-right", x: 0, y: 0 },
    appearance: { normal: { background: "#173652", imageAssetId: staged.resources[0]!.input.assetId } },
    conditions: { visible: { rules: [{ variableId: "can_board", value: true }] } },
  });
  expect(staged.previewButton).not.toHaveProperty("interaction");
  expect(staged.appearance?.skin?.layout?.reading.components[0]?.text).toBe("登船柜台");
  const original = JSON.parse(new TextDecoder().decode(archive["rule.json"]!));
  const olderZip = exportProjectBinaryZip({
    ...archive,
    "rule.json": new TextEncoder().encode(
      JSON.stringify({
        ...original,
        version: 1,
        buttonAssets: undefined,
        buttons: original.buttons.map(({ id, name }: { id: string; name: string }) => ({ id, name })),
      }),
    ),
  });
  const older = await readPortableItemCommand(olderZip);
  expect(older.buttons[0]?.look).toBeUndefined();
  expect(
    preparePortableItemCommand(
      older,
      target,
      empty,
      choices,
      {
        art: {},
        sources: {},
        buttons: { layout_source_button: "layout_local_button" },
      },
      fresh,
    ).boundButtons,
  ).toBe(1);
});

it("keeps project book defaults and command overrides independent across save, rule reuse and item use", () => {
  const { project, config, cmd } = dockFixture();
  const book = {
    desktop: "right" as const,
    items: "list" as const,
    showPrompt: false,
    words: { title: "渡口行囊", emptyCommand: "袋里没有车票。" },
  };
  const command = {
    ...cmd,
    book: { mobile: "rail" as const, items: "tiles" as const, showSelection: true, showAllHeldForSubmit: true,
      archiveTimeFormat: "第{时间}站", showArchiveTime: false,
      words: { title: "验票窗口", consume: "验票后扣一张", selectedItem: "待验车票", readOnlyItem: "非车票资料" } },
  };
  const source: SharedInventory = {
    ...config,
    book,
    commands: [command],
    sources: [{ id: "at_dock", item: "ticket", scene: "dock", step: "", option: "", amount: 2, once: true }],
  };
  const applied = apply(project, sharedInventoryCommands(project, source)).project;
  const reopened = loadProject(saveProject(applied));
  const inventory = readSharedInventory(reopened);
  expect(resolveItemBookAppearance(inventory.book, inventory.commands?.[0]?.book)).toMatchObject({
    desktop: "right",
    mobile: "rail",
    items: "tiles",
    showSelection: true,
    showAllHeldForSubmit: true,
    showPrompt: false,
    words: { title: "验票窗口", emptyCommand: "袋里没有车票。", consume: "验票后扣一张", selectedItem: "待验车票", readOnlyItem: "非车票资料" },
  });
  expect(resolveItemBookAppearance(inventory.book)).toMatchObject({
    items: "list",
    showSelection: false,
    showAllHeldForSubmit: false,
    words: { title: "渡口行囊" },
  });
  expect(resolveItemBookAppearance()).toMatchObject({ items: "inherit", showSelection: false });
  expect(isItemBookAppearance({ items: "compact" })).toBe(false);
  expect(isItemBookAppearance({ showSelection: "true" })).toBe(false);
  expect(isItemBookAppearance({ showAllHeldForSubmit: "true" })).toBe(false);
  expect(isItemBookAppearance({ surface: "url(a.png)" })).toBe(false);
  expect(isItemBookAppearance({ words: { unknown: "其他字段" } })).toBe(false);
  expect(isItemBookAppearance({ listWidth: 51 })).toBe(false);
  expect(isItemBookAppearance({ archiveTimeFormat: "恒定日期" })).toBe(false);

  const player = startPlayerCore(createPlayerCore(reopened), reopened);
  expect(player.runtimeState?.variables.stock_item_ticket).toBe(2);
  expect(selectPlayerCoreChoice(player, "board", "ticket").runtimeState?.variables.stock_item_ticket).toBe(1);

  const bundle = readItemCommandPackage(JSON.stringify(exportItemCommandPackage(reopened, inventory, command)));
  const anchor = rehearsalAnchors(project).find((row) => row.optionId === "board")!;
  const choices: Record<string, string> = {
    "item:ticket": newReference,
    "item:pass": newReference,
    "scene:inspect": "inspect",
    ["choice:" + anchor.key]: anchor.key,
  };
  const other: SharedInventory = { version: 1, items: [], sources: [], menu: true, book: { desktop: "stack" } };
  let serial = 0;
  const imported = prepareItemCommandImport(
    bundle,
    project,
    other,
    choices,
    (prefix) => prefix + String(++serial),
  );
  expect(imported.config.book).toEqual(other.book);
  expect(imported.command.book).toEqual(command.book);
  expect(resolveItemBookAppearance(imported.config.book, imported.command.book).desktop).toBe("stack");
});

it("carries the result look and stage through repeat settlements and maps optional scene and stage assets in rule packs", () => {
  const { project, config, cmd, end } = dockFixture();
  const look = {
    tone: "success" as const,
    motion: "rise" as const,
    position: "top" as const,
    durationMs: 1200,
    title: "车票已验证",
  };
  const response = { sceneId: end, message: "欢迎登船。", look: { ...look, title: "已启航" } };
  const stage: ItemFeedbackStage = { name: "验票成功", cues: [
    { id: "push_camera", command: "camera", at: 0, parameters: { action: "move", zoom: "1.15" } },
    { id: "play_chime", command: "audio", at: 200, parameters: { action: "play", bus: "ui", asset: "bell", clipFrom: "10ms", clipTo: "600ms" } },
  ] };
  const [camera, sound] = stage.cues;
  expect(isItemFeedbackStageCue({ ...camera, onReply: { line: 2, when: "line" } })).toBe(true);
  expect(isItemFeedbackStageCue({ ...camera, onReply: { line: 2, when: "waiting" } })).toBe(false);
  expect(isItemFeedbackStageCue({ ...camera, at: 200, onReply: { line: 2, when: "line" } })).toBe(false);
  expect(isItemFeedbackStageCue(sound)).toBe(true);
  expect(isItemFeedbackStageCue({ ...sound, parameters: { ...sound?.parameters, bus: "bgm" } })).toBe(false);
  expect(isItemFeedbackStageCue({ ...sound, parameters: { ...sound?.parameters, clipTo: "1ms" } })).toBe(false);
  const command: ItemCommand = {
    ...cmd,
    sceneFeedback: [response],
    routes: cmd.routes.map((route) =>
      route.itemId === "ticket"
        ? {
            ...route,
            outcomes: [
              {
                conditions: [],
                effects: [],
                consume: true,
                destination: "stay",
                targetSceneId: "",
                feedback: "",
                feedbackLook: look,
                feedbackStage: stage,
              },
            ],
          }
        : route,
    ),
  };
  const source = {
    ...config,
    commands: [command],
    sources: [
      { id: "grant_ticket", item: "ticket", scene: "dock", step: "", option: "", amount: 2, once: true },
    ],
  };
  const active = apply(project, sharedInventoryCommands(project, source)).project;
  const reopened = loadProject(saveProject(active));
  const ready = startPlayerCore(createPlayerCore(reopened), reopened);
  const use = { commandId: command.id, optionId: "board", itemId: "ticket" };
  const first = applyPlayerCoreItemUseV1(ready, use);
  expect(first?.feedbackLook).toEqual(look);
  expect(first?.feedbackStage).toEqual(stage);
  expect(first?.state.runtimeState?.variables.stock_item_ticket).toBe(1);
  const second = applyPlayerCoreItemUseV1(first!.state, use);
  expect(second?.feedbackLook).toEqual(look);
  expect(second?.feedbackStage).toEqual(stage);
  expect(second?.state.runtimeState?.variables.stock_item_ticket).toBe(0);
  expect(applyPlayerCoreItemUseV1(second!.state, use)).toBeNull();
  expect(feedbackAfterItemUse({ message: "", look }, [response], end)).toEqual({ message: "", look });
  expect(feedbackAfterItemUse(undefined, [response], end)).toEqual(response);
  expect(feedbackAfterItemUse(undefined, [response], "dock")).toBeNull();
  expect(feedbackAfterItemUse({ message: "", stage }, [response], end)).toEqual({ message: "", stage });
  expect(isItemFeedbackLook({ ...look, durationMs: 10 })).toBe(false);
  expect(isItemFeedbackLook({ ...look, durationMs: 1200, acknowledgement: true })).toBe(false);
  expect(isItemFeedbackLook({ ...look, durationMs: 0, acknowledgement: true, dismissLabel: "回到本句" })).toBe(true);

  const sourceProject = { ...reopened, assets: { ...reopened.assets, assets: [
    { assetId: "bell", kind: "audio", displayName: "验票铃" },
  ] } };
  const bundle = readItemCommandPackage(JSON.stringify(exportItemCommandPackage(sourceProject, source, command)));
  expect(bundle.references.find((ref) => ref.kind === "stage-asset")).toEqual({ kind: "stage-asset", id: "bell", type: "audio", name: "验票铃" });
  expect(bundle.references.find((ref) => ref.kind === "scene" && ref.id === end)).toMatchObject({
    required: false,
  });
  const anchor = rehearsalAnchors(project).find((row) => row.optionId === "board")!;
  const choices = {
    "item:ticket": newReference,
    "item:pass": newReference,
    "scene:inspect": "inspect",
    ["choice:" + anchor.key]: anchor.key,
  };
  const target: SharedInventory = { version: 1, items: [], sources: [], menu: false };
  let number = 0;
  const fresh = (prefix: string) => prefix + ++number;
  const skipped = prepareItemCommandImport(bundle, project, target, choices, fresh);
  expect(skipped.unboundFeedback).toBe(1);
  expect(skipped.command.sceneFeedback).toEqual([]);
  expect(skipped.unboundStageCues).toBe(1);
  expect(skipped.command.routes[0]?.outcomes?.[0]?.feedbackStage?.cues).toEqual([camera]);
  const destination = { ...project, assets: { ...project.assets, assets: [
    { assetId: "ticket_chime", kind: "audio", displayName: "提示音" },
  ] } };
  const mapped = prepareItemCommandImport(
    bundle,
    destination,
    target,
    { ...choices, ["scene:" + end]: end, "stage-asset:bell": "ticket_chime" },
    fresh,
  );
  expect(mapped.command.sceneFeedback).toEqual([response]);
  expect(mapped.command.routes[0]?.outcomes?.[0]?.feedbackLook).toEqual(look);
  expect(mapped.command.routes[0]?.outcomes?.[0]?.feedbackStage?.cues[1]?.parameters.asset).toBe("ticket_chime");
  expect(mapped.unboundStageCues).toBe(0);
});
