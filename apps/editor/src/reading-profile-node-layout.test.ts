import { expect, it } from "vitest";
import { editReadingProfileNodes as edit, type ReadingProfileNodeAlignment } from "./reading-profile-node-edit";
import { selectReadingProfileNodesInBox as select } from "./reading-profile-node-selection";

const profile = [{ at: 0, weight: 80 }, { at: 200, weight: 100 }, { at: 400, weight: 120 }, { at: 650, weight: 160 }, { at: 1000, weight: 90 }];
it("aligns by position, average or extrema while preserving unselected points and source", () => {
  const before = structuredClone(profile);
  for (const [reference, weight] of Object.entries({ first: 100, last: 160, average: 127, minimum: 100, maximum: 160 })) {
    const result = edit(profile, [650, 200, 400], { kind: "align", reference: reference as ReadingProfileNodeAlignment });
    expect(result.profile).toEqual([profile[0], { at: 200, weight }, { at: 400, weight }, { at: 650, weight }, profile[4]]);
    expect(result.selected).toEqual([200, 400, 650]); expect(result.changes.map(change => change.after?.weight)).toEqual([weight, weight, weight]);
  }
  expect(profile).toEqual(before); expect(edit(profile, [0, 1000], { kind: "align", reference: "average" }).profile.filter(point => [0, 1000].includes(point.at)).map(point => point.weight)).toEqual([85, 85]);
});
it("distributes selected positions with preserved weights, stable identities and explicit rounding", () => {
  const result = edit(profile, [650, 200, 400], { kind: "distribute" });
  expect(result.profile).toEqual([profile[0], profile[1], { at: 425, weight: 120 }, profile[3], profile[4]]);
  expect(result.selected).toEqual([200, 425, 650]); expect(result.changes.map(change => [change.before.at, change.after?.at])).toEqual([[200, 200], [400, 425], [650, 650]]);
  expect(edit(profile, [200, 400, 650], { kind: "distribute", range: { from: 100, to: 700 } }).profile).toEqual([profile[0], { at: 100, weight: 100 }, { at: 400, weight: 120 }, { at: 700, weight: 160 }, profile[4]]);
  expect(edit(profile, profile.map(point => point.at), { kind: "distribute" }).selected).toEqual([0, 250, 500, 750, 1000]);
  expect(edit(profile, [200, 650], { kind: "distribute" }).changed).toBe(false);
  expect(edit(profile, [200, 400, 650], { kind: "distribute", range: { from: 100, to: 105 } }).selected).toEqual([100, 103, 105]);
});
it("ramps weights by actual relative positions and keeps selected anchors and other nodes", () => {
  expect(edit(profile, [200, 400, 650], { kind: "ramp" }).profile).toEqual([profile[0], profile[1], { at: 400, weight: 127 }, profile[3], profile[4]]);
  expect(edit(profile, profile.map(point => point.at), { kind: "ramp" }).profile.map(point => point.weight)).toEqual([80, 82, 84, 87, 90]);
  const descending = [{ at: 0, weight: 180 }, { at: 250, weight: 100 }, { at: 750, weight: 200 }, { at: 1000, weight: 60 }];
  expect(edit(descending, descending.map(point => point.at), { kind: "ramp" }).profile.map(point => point.weight)).toEqual([180, 150, 90, 60]);
});
it("rejects invalid references, fixed endpoint moves, collisions, crossing and insufficient spacing atomically", () => {
  const before = structuredClone(profile);
  for (const kind of ["align", "distribute", "ramp"] as const) expect(() => edit(profile, [200], kind === "align" ? { kind, reference: "first" } : { kind })).toThrow(/至少/u);
  expect(() => edit(profile, [200, 400], { kind: "align", reference: "unknown" as ReadingProfileNodeAlignment })).toThrow(/参照/u);
  for (const range of [{ from: 100, to: 101 }, { from: -1, to: 700 }, { from: 100, to: 1001 }, { from: 100.1, to: 700 }, { from: NaN, to: 700 }, { from: 700, to: 100 }]) expect(() => edit(profile, [200, 400, 650], { kind: "distribute", range })).toThrow(/范围/u);
  expect(() => edit(profile, [0, 200, 400], { kind: "distribute", range: { from: 100, to: 500 } })).toThrow(/首尾/u);
  expect(() => edit(profile, [400, 650, 1000], { kind: "distribute", range: { from: 500, to: 900 } })).toThrow(/首尾/u);
  for (const from of [400, 450]) expect(() => edit(profile, [200, 650], { kind: "distribute", range: { from, to: 700 } })).toThrow(/未选节点/u);
  expect(() => edit(profile, [200, 401], { kind: "distribute" })).toThrow(/选择/u); expect(profile).toEqual(before);
});
it("selects node centres in either drag direction with two dimensional and inclusive boundaries", () => {
  const from = { at: 150, weight: 90 }, to = { at: 700, weight: 180 };
  expect(select(profile, { from, to })).toEqual([200, 400, 650]); expect(select(profile, { from: to, to: from })).toEqual([200, 400, 650]);
  expect(select(profile, { from: { at: 200, weight: 100 }, to: { at: 400, weight: 120 } })).toEqual([200, 400]);
  expect(select(profile, { from: { at: -100, weight: 300 }, to: { at: 1100, weight: 0 } })).toEqual(profile.map(point => point.at));
  expect(select(profile, { from: { at: 100, weight: 150 }, to: { at: 500, weight: 180 } })).toEqual([]);
});
it("unions additive boxes, filters stale keys and handles empty or invalid rectangles without mutation", () => {
  const before = structuredClone(profile), box = { from: { at: 150, weight: 90 }, to: { at: 500, weight: 130 } };
  expect(select(profile, box, [1000, 123], true)).toEqual([200, 400, 1000]);
  expect(select(profile, box, [0], false)).toEqual([200, 400]);
  expect(select(profile, { from: { at: NaN, weight: 100 }, to: box.to }, [0, 123], true)).toEqual([0]);
  expect(select(profile, { from: { at: 1100, weight: 100 }, to: { at: 1200, weight: 150 } }, [0], true)).toEqual([0]); expect(profile).toEqual(before);
});
