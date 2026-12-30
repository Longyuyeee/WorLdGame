import { compileProject } from "@world-studio/project-compiler";
import {
  createProjectService,
  executeProjectBatch,
  type CanonicalProject,
  type ItemCommand,
  type ProjectCommand,
  type SharedInventory,
} from "@world-studio/project-domain";
import {
  createRuntimeState,
  previewRuntimeItemUseV1,
  runRuntime,
  type RuntimeScalar,
} from "@world-studio/runtime";
import { sharedInventoryCommands } from "./SharedInventoryDialog";
import type { RehearsalAnchor } from "./item-command-authoring";

export function prepareItemRehearsal(project: CanonicalProject, config: SharedInventory, command: ItemCommand) {
  // Other commands can be the sources of existing item events in this project.
  const commands = [...(config.commands ?? []).filter(row => row.id !== command.id), command];
  const edits = sharedInventoryCommands(project, { ...config, commands }).map((edit, index) => ({
    ...edit,
    commandId: "item_rehearsal_" + index,
    expectedRevision: 0,
  })) as ProjectCommand[];
  const draft = executeProjectBatch(createProjectService(project), edits);
  if (!draft.ok) throw Error(draft.error.message);
  const result = compileProject(draft.state.project);
  if (!result.ok)
    throw Error(
      result.diagnostics.find((issue) => issue.severity === "error")?.message ?? "当前命令无法试演。",
    );
  return result.artifacts.story;
}
export function rehearseItemCommand(
  program: ReturnType<typeof prepareItemRehearsal>,
  anchor: RehearsalAnchor,
  commandId: string,
  itemId: string,
  targetId: string | undefined,
  values: Record<string, RuntimeScalar>,
) {
  const started = createRuntimeState(program, {
    buildId: "rehearsal",
    executionId: "item_rehearsal",
    initialVariables: values,
  });
  const instructions = program.scenes.find((scene) => scene.sceneId === anchor.sceneId)?.instructions;
  const index = instructions?.findIndex((instruction) => instruction.instructionId === anchor.stepId) ?? -1;
  if (!started.ok || index < 0) throw Error("试演找不到这个剧情入口。");
  const cursor = { sceneId: anchor.sceneId, instructionIndex: anchor.optionId ? index : index + 1 };
  const seeded = { ...started.state, cursor };
  const atBoundary = anchor.optionId ? runRuntime(program, seeded).state : seeded;
  const {plan,problem} = previewRuntimeItemUseV1(program, atBoundary, {
    commandId,
    itemId,
    ...(targetId ? { targetId } : {}),
    ...(anchor.optionId ? { optionId: anchor.optionId } : {}),
  });
  const option = atBoundary.pendingChoice?.options.find((row) => row.optionId === anchor.optionId);
  return {
    plan, problem,
    before: atBoundary.variables,
    unavailable: anchor.optionId
      ? option?.disabled
        ? (option.disabledReason ?? "当前选项已禁用。")
        : !option
          ? "当前选项按剧情条件隐藏。"
          : ""
      : "",
  };
}
