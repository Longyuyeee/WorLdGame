import type { ExternalPortraitPerformance } from '@world-studio/project-domain';

export type ModelActionField = 'idle' | 'entry' | 'skin' | 'expression';
export type ModelActionPreview = 'isolated' | 'candidate' | 'original';
export interface ModelActionOption { readonly id: string; readonly label: string }

export function modelActionPerformance(original: ExternalPortraitPerformance, field: ModelActionField, value: string, preview: ModelActionPreview) {
  if (preview === 'original') return original;
  if (preview === 'candidate') return { ...original, [field]: value };
  return { ...original, idle: '', entry: '', [field]: value };
}

export function filterModelActions(options: readonly ModelActionOption[], query: string) {
  const normalize = (value: string) => value.normalize('NFKC').toLowerCase();
  const terms = normalize(query).trim().split(/\s+/u).filter(Boolean);
  return terms.length ? options.filter(option => {
    const text = normalize(`${option.label} ${option.id}`);
    return terms.every(term => text.includes(term));
  }) : options;
}
