import { expect, it } from 'vitest';
import { deliveryReviewRows, deliveryReviewSignature, resolveDeliveryReviews, unresolvedDeliveryReviews } from './delivery-review-merge';
import { writePlaytestNotes } from './playtest-notes';
import { reviewTaskNotes, reviewTaskProject } from './playtest-review-task-fixture';

const projectId = reviewTaskProject().manifest.projectId;
it('previews new, duplicate and conflicting notes and requires each displayed version choice', () => {
  const [first, second] = reviewTaskNotes(), local = { ...first!, text: '本机改过的意见', updatedAt: first!.updatedAt + 1 };
  const raw = writePlaytestNotes(projectId, [first!, second!, { ...second!, id: 'new' }]);
  const rows = deliveryReviewRows(raw, projectId, [local, second!]);
  expect(rows.map(row => row.kind)).toEqual(['conflict', 'same', 'new']);
  expect(unresolvedDeliveryReviews(rows, {})).toBe(1);
  expect(() => resolveDeliveryReviews(projectId, [local, second!], rows, {})).toThrow(/逐条选择/);
  const signature = deliveryReviewSignature(rows[0]!);
  const kept = resolveDeliveryReviews(projectId, [local, second!], rows, { [first!.id]: { signature, keep: 'local' } });
  expect(kept).toHaveLength(3); expect(kept[0]).toEqual(local);
  const incoming = resolveDeliveryReviews(projectId, [local, second!], rows, { [first!.id]: { signature, keep: 'incoming' } });
  expect(incoming[0]).toEqual(first); // Status and checked hash are not promoted.
  const changedRows = deliveryReviewRows(raw, projectId, [{ ...local, text: '其他窗口再次修改' }, second!]);
  expect(unresolvedDeliveryReviews(changedRows, { [first!.id]: { signature, keep: 'incoming' } })).toBe(1);
});
it('rejects foreign files and validates the final combined record limit without changing either input', () => {
  const first = reviewTaskNotes()[0]!, current = Array.from({ length: 200 }, (_, i) => ({ ...first, id: `local_${i}` }));
  const raw = writePlaytestNotes(projectId, [first]);
  expect(() => deliveryReviewRows(raw, 'foreign', [])).toThrow(/工程标识/);
  const snapshot = JSON.stringify(current), rows = deliveryReviewRows(raw, projectId, current);
  expect(() => resolveDeliveryReviews(projectId, current, rows, {})).toThrow(/200/);
  expect(JSON.stringify(current)).toBe(snapshot);
});
