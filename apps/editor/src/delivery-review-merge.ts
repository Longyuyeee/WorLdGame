import { NOTE_LIMIT, readPlaytestNotes, writePlaytestNotes, type PlaytestNote } from './playtest-notes';

export interface DeliveryReviewRow {
  readonly incoming: PlaytestNote;
  readonly current: PlaytestNote | undefined;
  readonly kind: 'new' | 'same' | 'conflict';
}
export interface DeliveryReviewChoice { readonly signature: string; readonly keep: 'local' | 'incoming'; }
export type DeliveryReviewChoices = Readonly<Record<string, DeliveryReviewChoice>>;
export const deliveryReviewSignature = (row: DeliveryReviewRow): string => JSON.stringify([row.current, row.incoming]);
export function deliveryReviewRows(raw: string, projectId: string, current: readonly PlaytestNote[]): readonly DeliveryReviewRow[] {
  const byId = new Map(current.map(note => [note.id, note]));
  return readPlaytestNotes(raw, projectId).map(incoming => {
    const local = byId.get(incoming.id);
    return { incoming, current: local, kind: !local ? 'new' : JSON.stringify(local) === JSON.stringify(incoming) ? 'same' : 'conflict' };
  });
}
export function unresolvedDeliveryReviews(rows: readonly DeliveryReviewRow[], choices: DeliveryReviewChoices): number {
  return rows.filter(row => row.kind === 'conflict' && choices[row.incoming.id]?.signature !== deliveryReviewSignature(row)).length;
}
/** Every conflicting record requires a choice against both exact displayed versions. */
export function resolveDeliveryReviews(projectId: string, current: readonly PlaytestNote[], rows: readonly DeliveryReviewRow[], choices: DeliveryReviewChoices): readonly PlaytestNote[] {
  if (unresolvedDeliveryReviews(rows, choices)) throw Error('请逐条选择不同版本的校订记录。');
  const merged = new Map(current.map(note => [note.id, note]));
  for (const row of rows) if (row.kind === 'new' || row.kind === 'conflict' && choices[row.incoming.id]?.keep === 'incoming') merged.set(row.incoming.id, row.incoming);
  if (merged.size > NOTE_LIMIT) throw Error(`合并后超过 ${NOTE_LIMIT} 条校订记录，请先导出归档。`);
  const result = [...merged.values()];
  writePlaytestNotes(projectId, result);
  return result;
}
