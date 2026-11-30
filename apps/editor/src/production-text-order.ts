import type { CanonicalProject } from '@world-studio/project-domain';

/** UI order follows scenes and steps; stable exchange keys keep their existing meaning. */
export function productionTextPositions(project: CanonicalProject): ReadonlyMap<string, { order: number; sceneTitle: string }> {
  const positions = new Map<string, { order: number; sceneTitle: string }>();
  for (const scene of project.scenes) for (const statement of project.scripts[scene.id]?.statements ?? []) {
    const keys = [statement.id, statement.textId, ...(Array.isArray(statement.options) ? statement.options.map(option => option && typeof option === 'object' && !Array.isArray(option) ? option.id : undefined) : [])];
    for (const key of keys) if (typeof key === 'string' && !positions.has(key)) positions.set(key, { order: positions.size, sceneTitle: scene.title });
  }
  return positions;
}
