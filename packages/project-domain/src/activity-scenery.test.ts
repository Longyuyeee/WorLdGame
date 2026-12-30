import { describe, expect, it } from "vitest";
import { currentActivityScenery, sceneryProblem, type ActivityScenery } from "./activity-board";
import { createProjectTemplate } from "./project-lifecycle";

const calendar = { startDate: "2026-04-30", day: "day", hour: "hour" };
const day: ActivityScenery = { name: "日间", background: "platform", start: 6, end: 18 };

describe("calendar scenery", () => {
  it("matches the first eligible image set and leaves gaps to the default art", () => {
    const shift: ActivityScenery = { ...day, portrait: "clerk", when: {
      match: "all", rules: [{ variableId: "signed", operator: "eq", value: true }]
    }};
    const rules = [shift, day];
    expect(currentActivityScenery(rules, calendar, { hour: 6, signed: false })).toBe(day);
    expect(currentActivityScenery(rules, calendar, { hour: 17, signed: true })).toBe(shift);
    expect(currentActivityScenery(rules, calendar, { hour: 18, signed: true })).toBeUndefined();
    expect(currentActivityScenery(rules, calendar, {})).toBeUndefined();
    expect(currentActivityScenery(rules, undefined, { hour: 6 })).toBeUndefined();
  });

  it("keeps Thursday's night shift through midnight and the change of month", () => {
    const late = { ...day, start: 22, end: 6, weekdays: [4] };
    const at = (day: number, hour: number) => currentActivityScenery([late], calendar, { day, hour });
    expect(at(0, 1)).toBeUndefined();
    expect(at(0, 22)).toBe(late);
    expect(at(1, 1)).toBe(late);
    expect(at(1, 6)).toBeUndefined();
    expect(at(1, 22)).toBeUndefined();
  });

  it("rejects missing images, invalid hours and actors covering map pins", () => {
    const base = createProjectTemplate("日程", "018f08d8-71a1-7bc2-a627-2f4a843ee583");
    const project = { ...base, variables: { ...base.variables, variables: [
      { id: "hour", name: "时", type: "number" as const, scope: "story" as const, defaultValue: 6 }
    ] } };
    expect(sceneryProblem(project, [day], calendar)).toContain("图片素材");
    expect(sceneryProblem(project, [{ ...day, start: 18 }], calendar)).toContain("起止时间");
    expect(sceneryProblem(project, [{ ...day, portrait: "clerk" }], calendar, true)).toContain("地图");
  });
});
