import type { StoryStatement } from "@world-studio/story-core";
import { createProjectService, executeProjectBatch, type CanonicalProject, type ProjectCommand } from "@world-studio/project-domain";
import { choiceAvailabilityProblem, type P0BatchOperation } from "@world-studio/story-language";
import { activeSourceSession, extendStudioSessionScenes, reduceStudioSession, type StudioAction, type StudioSession } from "./studio-session";
import { projectCanonicalWithStory } from "./canonical-project-adapter";

export type ChoiceStatement = Extract<StoryStatement, { readonly kind: "choice" }>;
export interface ChoiceDraft { readonly prompt: string; readonly options: ChoiceStatement["options"]; }
export interface BranchSceneDraft { readonly id: string; readonly title: string; readonly chapterId: string; }
export const choiceDraft = (statement: ChoiceStatement): ChoiceDraft => ({ prompt: statement.prompt, options: statement.options.map(option => ({ ...option })) });

export function referencedBranchScenes(draft: ChoiceDraft, staged: readonly BranchSceneDraft[]): readonly BranchSceneDraft[] {
  return staged.filter(scene => draft.options.some(option => option.targetSceneId === scene.id));
}

export function prepareBranchWithScenes(project: CanonicalProject, session: StudioSession, scenes: readonly BranchSceneDraft[], action: Extract<StudioAction, { type: "p0-batch" }>, createCommandId: () => string, createEntityId: (prefix: string) => string) {
  const service = createProjectService(project);
  const result = executeProjectBatch(service, scenes.flatMap((scene): ProjectCommand[] => [
    { kind: "scene.create", commandId: createCommandId(), expectedRevision: service.revision, sceneId: scene.id, chapterId: scene.chapterId, title: scene.title },
    { kind: "statement.insert", commandId: createCommandId(), expectedRevision: service.revision, sceneId: scene.id, statement: { id: createEntityId("stmt"), kind: "end", endingName: "未命名结局" } },
  ]));
  if (!result.ok) throw new Error(result.error.message);
  const extended = extendStudioSessionScenes(session, result.state.project, scenes.map(scene => scene.id));
  const next = reduceStudioSession(extended, action);
  if (next.notice.tone === "error" || activeSourceSession(next).revision === activeSourceSession(session).revision)
    throw new Error(next.notice.detail);
  return { session: next, project: projectCanonicalWithStory(result.state.project, next.project) };
}

function validateChoiceDraft(id: string, draft: ChoiceDraft, sceneIds: readonly string[]): void {
  if (!draft.prompt.trim() || draft.options.length === 0 || draft.options.some(option => !option.label.trim() || !sceneIds.includes(option.targetSceneId))) throw new Error("请填写选择提示、选项文字，并为每个选项选择已有场景。");
  const ids = draft.options.map(option => option.id);
  for (const option of draft.options) { const problem = choiceAvailabilityProblem(option); if (problem) throw Error(problem); }
  if (new Set(ids).size !== ids.length || ids.includes(id)) throw new Error("选项标识重复，请重新添加该选项。");
}

function insertChoiceOption(option: ChoiceDraft["options"][number], afterId: string): P0BatchOperation {
  return {
    kind: "insert",
    afterId,
    node: {
      kind: "choice-option",
      id: option.id,
      labelRaw: JSON.stringify(option.label.trim()),
      targetLabel: option.targetSceneId,
      ...(option.visibleWhen === undefined ? {} : { visibleWhen: option.visibleWhen }),
      ...(option.enabledWhen === undefined ? {} : { enabledWhen: option.enabledWhen }),
      ...(option.disabledReason === undefined ? {} : { disabledReason: option.disabledReason }),
      trailingMetadata: "",
    },
  };
}

export function choiceInsertOperations(id: string, afterId: string, draft: ChoiceDraft, sceneIds: readonly string[], replacedEndingId?: string): readonly P0BatchOperation[] {
  validateChoiceDraft(id, draft, sceneIds);
  return [
    { kind: "insert", afterId, node: { kind: "choice", id, promptRaw: JSON.stringify(draft.prompt.trim()), trailingMetadata: "" } },
    ...draft.options.map((option, index) => insertChoiceOption(option, draft.options[index - 1]?.id ?? id)),
    ...(replacedEndingId ? [{ kind: "delete" as const, statementId: replacedEndingId }] : []),
  ];
}

/** One source transaction; surviving option IDs and their source metadata remain intact. */
export function choiceEditOperations(statement: ChoiceStatement, draft: ChoiceDraft, sceneIds: readonly string[]): readonly P0BatchOperation[] {
  validateChoiceDraft(statement.id, draft, sceneIds);
  const ids = draft.options.map(option => option.id);
  const existing = new Set(statement.options.map(option => option.id));
  const operations: P0BatchOperation[] = [{ kind: "update", statementId: statement.id, patch: { promptRaw: JSON.stringify(draft.prompt.trim()) } }];
  // Insert replacements before deleting old children, so the parser never sees an empty choice.
  let anchor = statement.id;
  for (const option of draft.options) {
    if (existing.has(option.id)) {
      operations.push({ kind: "update", statementId: option.id, patch: { labelRaw: JSON.stringify(option.label.trim()), targetLabel: option.targetSceneId, visibleWhen: option.visibleWhen, enabledWhen: option.enabledWhen, disabledReason: option.disabledReason } });
      operations.push({ kind: "move", statementId: option.id, afterId: anchor });
    } else operations.push(insertChoiceOption(option, anchor));
    anchor = option.id;
  }
  for (const option of statement.options) if (!ids.includes(option.id)) operations.push({ kind: "delete", statementId: option.id });
  return operations;
}
