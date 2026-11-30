import { expect, it } from 'vitest';
import { dragMouthMark, insertMouthMark, replaceMouthMark } from './portrait-mouth-timeline';

it('keeps dragged intervals and handles inside adjacent intervals and supported lengths', () => {
  const marks = [{ at: 100, duration: 180 }, { at: 420, duration: 200 }, { at: 900, duration: 100 }];
  expect(dragMouthMark(marks, 1, 'move', -900, 4000)).toEqual({ at: 280, duration: 200 });
  expect(dragMouthMark(marks, 1, 'move', 900, 4000)).toEqual({ at: 700, duration: 200 });
  expect(dragMouthMark(marks, 1, 'start', 800, 4000)).toEqual({ at: 580, duration: 40 });
  expect(dragMouthMark(marks, 1, 'end', 800, 4000)).toEqual({ at: 420, duration: 480 });
  expect(dragMouthMark(marks, 2, 'end', 800, 1050)).toEqual({ at: 900, duration: 150 });
});

it('inserts in order on a free playhead and rejects overlap or malformed precision edits', () => {
  const marks = [{ at: 100, duration: 180 }, { at: 420, duration: 200 }];
  expect(insertMouthMark(marks, 280, 4000)).toEqual({ index: 1, marks: [marks[0], { at: 280, duration: 140 }, marks[1]] });
  expect(insertMouthMark(marks, 200, 4000)).toBeNull();
  expect(insertMouthMark(marks, 3950, 4000)?.marks.at(-1)).toEqual({ at: 3950, duration: 50 });
  expect(insertMouthMark(marks, 3990, 4000)).toBeNull();
  expect(replaceMouthMark(marks, 1, 279, 560)).toBeNull();
  expect(replaceMouthMark(marks, 1, 600, 600)).toBeNull();
  expect(replaceMouthMark(marks, 1, 480, 700)).toEqual([marks[0], { at: 480, duration: 220 }]);
});
