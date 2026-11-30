import { withoutWebSaveCompatibility } from '@world-studio/project-domain';
import type { ImportedStudioArchive } from './project-archive-import-protocol';
import { ASSET_INDEX_STORE_NAME, PROJECT_FILE_STORE_NAME, indexedDbRequestResult, indexedDbTransactionDone, openWorldStudioDatabase, writerLeaseKey } from './indexeddb-project-store';
import { readPlaytestNotes, writePlaytestNotes } from './playtest-notes';
import { readPlaytestProgress, writePlaytestProgress } from './playtest-progress';

export const IMPORT_OWNER_PATH = 'coordination/import-owner';
/** Include forgotten projects and in-flight imports, not just the 20 recent cards. */
export async function hasProjectImportState(factory: IDBFactory, projectId: string, ignoreLease = false): Promise<boolean> {
  const database = await openWorldStudioDatabase(factory);
  try {
    const transaction = database.transaction([PROJECT_FILE_STORE_NAME, ASSET_INDEX_STORE_NAME], 'readonly');
    const files = transaction.objectStore(PROJECT_FILE_STORE_NAME);
    const prefix = `${projectId}/`;
    const keys = await indexedDbRequestResult(files.getAllKeys(IDBKeyRange.bound(prefix, `${prefix}\uffff`)));
    const assets = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).count(projectId));
    const lease = ignoreLease ? 0 : await indexedDbRequestResult(files.count(writerLeaseKey(projectId)));
    await indexedDbTransactionDone(transaction);
    return assets > 0 || keys.length > 0 || lease > 0;
  } finally { database.close(); }
}

export function importedCopyTitle(title: string, existingTitles: readonly string[]): string {
  const stem = title.slice(0, 80);
  for (let i = 1; ; i++) { const candidate = `${stem}（备份副本${i === 1 ? '' : ` ${i}`}）`; if (!existingTitles.includes(candidate)) return candidate; }
}

/** Preserve all local references/media and historical review hashes; only fork identity. */
export function forkImportedProject(imported: ImportedStudioArchive, projectId: string, title: string): ImportedStudioArchive {
  const name = title.trim();
  if (!/^project_[a-z0-9_]{8,100}$/u.test(projectId) || projectId === imported.project.manifest.projectId || !name || name.length > 100) throw Error('副本名称需要1–100个字符，并使用独立工程标识。');
  const oldId = imported.project.manifest.projectId;
  const project = withoutWebSaveCompatibility({ ...imported.project, manifest: { ...imported.project.manifest, projectId, title: name } });
  return { ...imported, project,
    reviewNotes: imported.reviewNotes === null ? null : writePlaytestNotes(projectId, readPlaytestNotes(imported.reviewNotes, oldId)),
    playtestProgress: imported.playtestProgress === null ? null : writePlaytestProgress(projectId, readPlaytestProgress(imported.playtestProgress, oldId))
  };
}
