import type { AdditionalContentCatalogKind } from '@world-studio/project-compiler';

export type ProductionLocation =
  | { readonly section: 'collections'; readonly catalog: AdditionalContentCatalogKind; readonly entryId: string }
  | { readonly section: 'localization'; readonly locale: string; readonly binding: 'voice' | 'visual'; readonly entryId: string };

export function productionLocationKey(location: ProductionLocation): string {
  return location.section === 'collections'
    ? JSON.stringify([location.section, location.catalog, location.entryId])
    : JSON.stringify([location.section, location.locale, location.binding, location.entryId]);
}
