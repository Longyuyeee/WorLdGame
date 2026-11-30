import type { RecentProject, RecentProjectStore } from "@world-studio/project-domain";
import type { BrowserDirectoryHandle } from "./browser-project-workspace";

export const RECENT_PROJECTS_KEY = "world-studio:recent-projects:v1";
const RECENT_KEY = RECENT_PROJECTS_KEY;
const DB_NAME = "world-studio-project-references";
const HANDLE_STORE = "directory-handles";

export type ProjectLibraryEntry = RecentProject & { readonly archivedAtMs?: number };
export function projectEntryIsArchived(item: RecentProject): boolean { return 'archivedAtMs' in item && typeof item.archivedAtMs === 'number'; }
const plainEntry = ({ archivedAtMs: _archived, ...item }: ProjectLibraryEntry): RecentProject => item;
function validEntry(item: unknown): item is ProjectLibraryEntry {
  if (!item || typeof item !== 'object') return false;
  const row = item as Partial<ProjectLibraryEntry>, ref = row.reference;
  return typeof row.projectId === 'string' && typeof row.title === 'string' && Number.isSafeInteger(row.lastOpenedAtMs) && Number(row.lastOpenedAtMs) >= 0 && !!ref && typeof ref.referenceId === 'string' && typeof ref.displayLocation === 'string' && typeof ref.permissionKey === 'string' && ['windows-directory', 'web-file-system', 'web-opfs', 'web-indexeddb', 'memory-test'].includes(ref.hostKind) && (row.archivedAtMs === undefined || Number.isSafeInteger(row.archivedAtMs) && row.archivedAtMs >= 0);
}
export class BrowserRecentProjectStore implements RecentProjectStore {
  constructor(private readonly storage: Pick<Storage, "getItem" | "setItem"> = localStorage) {}
  private read(strict = false): readonly ProjectLibraryEntry[] {
    const source = this.storage.getItem(RECENT_KEY);
    if (source === null) return [];
    try {
      const value: unknown = JSON.parse(source);
      if (!Array.isArray(value) || !value.every(validEntry) || new Set(value.map(row => row.reference.referenceId)).size !== value.length) throw Error('invalid metadata');
      return value;
    } catch { if (strict) throw Error('项目入口记录无法读取，暂未修改列表。请保留本机数据并从原工程 ZIP 恢复。'); return []; }
  }
  async load(): Promise<readonly RecentProject[]> { return this.read().filter(item => !projectEntryIsArchived(item)).map(plainEntry); }
  async loadAll(): Promise<readonly ProjectLibraryEntry[]> { return this.read(); }
  async loadLibrary() { const all = this.read(); return { recent: all.filter(item => !projectEntryIsArchived(item)).map(plainEntry), archived: all.filter(projectEntryIsArchived) }; }
  async save(items: readonly RecentProject[]): Promise<void> {
    const stored = this.read(true), seen = new Set<string>();
    const unique = items.filter(item => { const id = item.reference.referenceId; if (seen.has(id)) return false; seen.add(id); return true; });
    const active = unique.slice(0, 20).map(plainEntry);
    const activeIds = new Set(active.map(item => item.reference.referenceId));
    const retained = new Set(activeIds);
    const archived = [...unique.slice(20), ...stored].filter(item => { const id = item.reference.referenceId; if (retained.has(id)) return false; retained.add(id); return true; }).map(item => ({ ...item, archivedAtMs: 'archivedAtMs' in item && typeof item.archivedAtMs === 'number' ? item.archivedAtMs : Date.now() }));
    // One metadata write: quota/errors cannot leave the entry in neither list.
    this.storage.setItem(RECENT_KEY, JSON.stringify([...active, ...archived]));
  }
  async archive(referenceId: string): Promise<void> {
    const stored = this.read(true);
    if (!stored.some(item => item.reference.referenceId === referenceId)) throw Error('这个入口已不在项目列表中，请刷新后重试。');
    this.storage.setItem(RECENT_KEY, JSON.stringify(stored.map(item => item.reference.referenceId === referenceId ? { ...item, archivedAtMs: item.archivedAtMs ?? Date.now() } : item)));
  }
  async restore(referenceId: string): Promise<void> {
    const stored = this.read(true), item = stored.find(row => row.reference.referenceId === referenceId);
    if (!item) throw Error('归档入口已变化，请刷新后重试。');
    await this.save([plainEntry(item), ...stored.filter(row => !projectEntryIsArchived(row) && row.reference.referenceId !== referenceId).map(plainEntry)]);
  }
}

function openRegistry(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(HANDLE_STORE)) request.result.createObjectStore(HANDLE_STORE); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Unable to open project reference registry"));
  });
}
export async function saveDirectoryHandle(referenceId: string, handle: BrowserDirectoryHandle, factory: IDBFactory = indexedDB): Promise<void> {
  const db = await openRegistry(factory);
  try { await new Promise<void>((resolve, reject) => { const tx = db.transaction(HANDLE_STORE, "readwrite"); tx.objectStore(HANDLE_STORE).put(handle, referenceId); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error ?? new Error("Unable to save directory permission handle")); }); }
  finally { db.close(); }
}
export async function loadDirectoryHandle(referenceId: string, factory: IDBFactory = indexedDB): Promise<BrowserDirectoryHandle | null> {
  const db = await openRegistry(factory);
  try { return await new Promise((resolve, reject) => { const request = db.transaction(HANDLE_STORE).objectStore(HANDLE_STORE).get(referenceId); request.onsuccess = () => resolve((request.result as BrowserDirectoryHandle | undefined) ?? null); request.onerror = () => reject(request.error ?? new Error("Unable to load directory permission handle")); }); }
  finally { db.close(); }
}
