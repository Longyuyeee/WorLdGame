import type { CanonicalProject, JsonObject } from "./types";

export type ForegroundPoint = { x: number; y: number };
export type ForegroundRegion = readonly ForegroundPoint[];

function isPoint(value: unknown): value is ForegroundPoint {
  if (!value || typeof value !== "object") return false;
  const { x, y } = value as ForegroundPoint;
  return Number.isFinite(x) && x >= 0 && x <= 100 && Number.isFinite(y) && y >= 0 && y <= 100;
}

export function validForegroundRegion(value: unknown): value is ForegroundRegion {
  if (!Array.isArray(value) || value.length < 3 || !value.every(isPoint)) return false;
  const a = value[0]!;
  const b = value.find(p => p.x !== a.x || p.y !== a.y);
  return !!b && value.some(p => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) > 0.000001);
}

function settings(project: CanonicalProject): JsonObject {
  const raw = project.ui.preservedFields?.backgroundForegrounds;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw as JsonObject : {};
}

export function readBackgroundForeground(project: CanonicalProject, assetId: string): readonly ForegroundRegion[] {
  const all = settings(project);
  const rows = Object.hasOwn(all, assetId) ? all[assetId] : undefined;
  return Array.isArray(rows) ? (rows as unknown[]).filter(validForegroundRegion) : [];
}

export function writeBackgroundForeground(project: CanonicalProject, assetId: string, regions: readonly ForegroundRegion[]): CanonicalProject {
  if (!project.assets.assets.some(row => (row.assetId ?? row.id) === assetId)) throw Error("找不到这张背景。");
  if (!regions.every(validForegroundRegion)) throw Error("每个区域至少需要三个不在同一直线上的顶点。");
  const { [assetId]: previous, ...others } = settings(project);
  const entries = regions.length ? { ...others, [assetId]: regions.map(points => points.map(({ x, y }) => ({ x, y }))) } : others;
  const { backgroundForegrounds, ...fields } = project.ui.preservedFields ?? {};
  return { ...project, ui: { ...project.ui, preservedFields: Object.keys(entries).length ? { ...fields, backgroundForegrounds: entries } : fields } };
}
