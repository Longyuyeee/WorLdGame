import { expect, it } from 'vitest';
import { compileProject } from '@world-studio/project-compiler';
import { createProjectService, createProjectTemplate, executeProjectBatch, undoProject, type ProjectServiceState } from '@world-studio/project-domain';
import { buildTestimonyChapter, initialTestimony, testimonyProblem, type TestimonyDraft } from './testimony-chapter';

const original = createProjectTemplate('原作', '53e041ab-5a88-4aa8-a1b0-486b19296f53');

function add(state: ProjectServiceState, draft: TestimonyDraft, key: string) {
  const chapter = buildTestimonyChapter(draft, state.project.scenes.map(scene => scene.id), key);
  const result = executeProjectBatch(state, chapter.commands.map((cmd, i) => ({
    ...cmd, expectedRevision: state.revision, commandId: 'command_' + key + '_' + i,
  })));
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

it('can connect two independent chapters to an existing story and undo each entire addition', () => {
  const draft = { ...initialTestimony(false), successScene: original.manifest.entrySceneId, chances: 0 };
  const first = add(createProjectService(original), draft, 'one');
  expect(first.project.manifest.entrySceneId).toBe(original.manifest.entrySceneId);
  expect(first.project.scripts[original.manifest.entrySceneId]).toEqual(original.scripts[original.manifest.entrySceneId]);
  expect(first.project.variables.variables).toHaveLength(1);
  const second = add(first, { ...draft, makeEntry: true, chances: 1 }, 'two');
  expect(second.project.manifest.entrySceneId).not.toBe(original.manifest.entrySceneId);
  expect(compileProject(second.project).ok).toBe(true);
  expect(undoProject(second).project).toEqual(first.project);
  expect(undoProject(first).project).toEqual(original);
});

it('keeps references through evidence renaming and rejects an unreachable solution before applying', () => {
  const draft = initialTestimony(true);
  draft.evidence[0]!.name = '修理记录';
  expect(testimonyProblem(draft, [])).toBeNull();
  expect(testimonyProblem({ ...draft, evidence: draft.evidence.slice(1) }, [])).toMatch(/移除的证物/);
  expect(() => buildTestimonyChapter({ ...draft, lines: [draft.lines[0]!] }, [], 'case')).toThrow(/至少/);
});
