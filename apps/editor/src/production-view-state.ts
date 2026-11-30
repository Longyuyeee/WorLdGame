import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

export interface ProductionEntryView {
  readonly selectedId: string | null;
  readonly query: string;
  readonly group: string;
  readonly limit: number;
}
export const DEFAULT_PRODUCTION_ENTRY_VIEW: ProductionEntryView = { selectedId: null, query: '', group: '', limit: 20 };
export interface ProductionTaskView {
  readonly task: 'text' | 'voice' | 'visual' | 'exchange';
  readonly targetLocale: string;
  readonly mediaLocale: string;
}
const DEFAULT_TASK_VIEW: ProductionTaskView = { task: 'text', targetLocale: '', mediaLocale: '' };
const record = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown, max: number): string => typeof value === 'string' && value.length <= max ? value : '';
function read<T>(key: string, fallback: T, parse: (value: unknown) => T): T {
  try { const value = localStorage.getItem(key); return value && value.length <= 16_384 ? parse(JSON.parse(value)) : fallback; } catch { return fallback; }
}
// These are local navigation preferences, never project data, drafts or review proof.
function useStoredView<T>(projectId: string, scope: string, fallback: T, parse: (value: unknown) => T): [T, Dispatch<SetStateAction<T>>] {
  const key = `world-studio:production-view:${JSON.stringify([projectId, scope])}`;
  const [stored, setStored] = useState(() => ({ key, value: read(key, fallback, parse) }));
  let value = stored.value;
  if (stored.key !== key) { value = read(key, fallback, parse); setStored({ key, value }); }
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Navigation still works if browser storage is unavailable. */ } }, [key, value]);
  const update: Dispatch<SetStateAction<T>> = action => setStored(previous => {
    const current = previous.key === key ? previous.value : read(key, fallback, parse);
    return { key, value: typeof action === 'function' ? (action as (value: T) => T)(current) : action };
  });
  return [value, update];
}
export function useProductionEntryView(projectId: string, scope: string): [ProductionEntryView, Dispatch<SetStateAction<ProductionEntryView>>] {
  return useStoredView(projectId, scope, DEFAULT_PRODUCTION_ENTRY_VIEW, value => {
    const row = record(value);
    return { selectedId: text(row.selectedId, 512) || null, query: text(row.query, 160), group: text(row.group, 80), limit: typeof row.limit === 'number' && Number.isInteger(row.limit) && row.limit >= 20 && row.limit <= 5000 ? row.limit : 20 };
  });
}
export function useProductionTaskView(projectId: string): [ProductionTaskView, Dispatch<SetStateAction<ProductionTaskView>>] {
  return useStoredView(projectId, 'localization-tasks', DEFAULT_TASK_VIEW, value => {
    const row = record(value);
    return { task: row.task === 'voice' || row.task === 'visual' || row.task === 'exchange' ? row.task : 'text', targetLocale: text(row.targetLocale, 80), mediaLocale: text(row.mediaLocale, 80) };
  });
}
