import { WEB_CHOICE_OPTION_OVERRIDE_LIMIT, webChoiceOptionScopeKey, type CanonicalProject, type WebChoiceOptionScope, type WebChoiceOptionStateOverride } from "@world-studio/project-domain";

export interface ChoiceEffectBranch { readonly sceneId: string; readonly choiceId: string; readonly title: string; readonly prompt: string; readonly options: readonly { readonly id: string; readonly label: string }[]; }
export function choiceEffectBranches(project: CanonicalProject | null): readonly ChoiceEffectBranch[] {
  return project?.scenes.flatMap(scene => (project.scripts[scene.id]?.statements ?? []).flatMap(statement => statement.kind === "choice" && typeof statement.id === "string" && Array.isArray(statement.options) ? [{ sceneId: scene.id, choiceId: statement.id, title: scene.title, prompt: String(statement.prompt ?? "分支"), options: statement.options.flatMap(raw => raw && typeof raw === "object" && !Array.isArray(raw) && typeof raw.id === "string" ? [{ id: raw.id, label: String(raw.label ?? "选项") }] : []) }] : [])) ?? [];
}
export const choiceEffectBranchKey = (branch: Pick<ChoiceEffectBranch, "sceneId" | "choiceId">) => JSON.stringify([branch.sceneId, branch.choiceId]);
export const readingChoiceSignature = (project: CanonicalProject) => JSON.stringify(choiceEffectBranches(project));
export function replaceChoiceOptionOverride(rows: readonly WebChoiceOptionStateOverride[] | undefined, scope: WebChoiceOptionScope, next: WebChoiceOptionStateOverride | undefined): readonly WebChoiceOptionStateOverride[] {
  const key = webChoiceOptionScopeKey(scope), before = rows ?? [], existing = before.some(row => webChoiceOptionScopeKey(row) === key);
  const keep = next && (Object.keys(next.states).length > 0 || next.enabled !== undefined || next.priority !== undefined);
  if (!keep) return before.filter(row => webChoiceOptionScopeKey(row) !== key);
  if (!existing && before.length >= WEB_CHOICE_OPTION_OVERRIDE_LIMIT) throw Error(`最多保留${WEB_CHOICE_OPTION_OVERRIDE_LIMIT}项局部覆盖，请先恢复不再需要的选项。`);
  return existing ? before.map(row => webChoiceOptionScopeKey(row) === key ? structuredClone(next) : row) : [...before, structuredClone(next)];
}
