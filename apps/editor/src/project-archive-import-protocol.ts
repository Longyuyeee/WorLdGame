import type { importStudioProjectArchive } from './web-delivery-bundle';
import type { RecentProject } from '@world-studio/project-domain';

export type ProjectImportPhase = 'reading' | 'checking' | 'choosing' | 'writing' | 'compiling' | 'opening';
export interface ProjectImportConflict { readonly title: string; readonly existing: RecentProject | undefined; readonly suggestedTitle: string; readonly context?: 'archive' | 'directory' | 'legacy'; readonly sourceLocation?: string; readonly existingArchived?: boolean; }
export type ProjectImportChoice = { readonly kind: 'copy'; readonly title: string } | { readonly kind: 'open' } | { readonly kind: 'cancel' };
export interface ProjectArchiveImportOptions {
  readonly signal?: AbortSignal;
  readonly onProgress?: (phase: ProjectImportPhase) => void;
  readonly onConflict?: (conflict: ProjectImportConflict) => Promise<ProjectImportChoice>;
}
export type ImportedStudioArchive = ReturnType<typeof importStudioProjectArchive>;
export const MAX_PROJECT_ARCHIVE_BYTES = 520 * 1024 * 1024;
