import { expect, it } from "vitest";
import { defaultWebPageLayout, defaultWebPlayerLayout, isWebLayoutComponent, isWebPlayerLayout, nextWebLayoutComponentId, WEB_LAYOUT_COMPONENT_LIMIT, type WebLayoutComponent } from "./web-player-layout";
import { isWebLayoutImageStates, resolveWebLayoutImage, webLayoutImageStateVariableIds, type WebLayoutImageStates } from "./web-layout-image-states";
import { remapWebLayoutComponentResources, webLayoutComponentImageReferences } from "./web-layout-component-resources";
const states: WebLayoutImageStates = { effect: "fade", durationMs: 240, rules: [{ id: "image_1", name: "已解锁", assetId: "open", text: "线索已获得", when: { match: "all", rules: [{ variableId: "flag", operator: "eq", value: true }] } }, { id: "image_2", name: "高好感", assetId: "gold", text: "心意已相通", when: { match: "all", rules: [{ variableId: "score", operator: "gte", value: 50 }] } }] };
const row: WebLayoutComponent = { id: "layout_1", kind: "image", text: "待发现", assetId: "locked", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, imageStates: states };
it("strictly validates bounded image-only states and rejects conflicting fields and duplicate IDs", () => {
  expect(isWebLayoutImageStates(states)).toBe(true); expect(isWebLayoutComponent(row, "title")).toBe(true);
  for (const patch of [{ effect: "script" }, { durationMs: -1 }, { durationMs: 2001 }, { durationMs: NaN }, { rules: [] }, { rules: Array(9).fill(states.rules[0]) }, { rules: [states.rules[0], states.rules[0]] }, { code: "bad" }, { rules: [{ ...states.rules[0], text: "" }] }, { rules: [{ ...states.rules[0], assetId: "http://bad" }] }, { rules: [{ ...states.rules[0], when: { match: "all", rules: [] } }] }]) expect(isWebLayoutImageStates({ ...states, ...patch })).toBe(false);
  expect(isWebLayoutComponent({ ...row, kind: "text", assetId: "" }, "title")).toBe(false);
});
it("uses ordered first-match semantics and an explicit fallback for unavailable conditions before a match", () => {
  expect(resolveWebLayoutImage(row, { flag: false, score: 10 })).toMatchObject({ assetId: "locked", stateId: "", invalid: false });
  expect(resolveWebLayoutImage(row, { flag: true, score: 80 })).toMatchObject({ assetId: "open", stateId: "image_1" });
  expect(resolveWebLayoutImage({ ...row, imageStates: { ...states, rules: [...states.rules].reverse() } }, { flag: true, score: 80 })).toMatchObject({ assetId: "gold" });
  expect(resolveWebLayoutImage(row, { score: 80 })).toMatchObject({ assetId: "locked", invalid: true });
  expect(resolveWebLayoutImage(row, { flag: "true", score: 80 })).toMatchObject({ assetId: "locked", invalid: true });
  expect(webLayoutImageStateVariableIds(states)).toEqual(["flag", "score"]);
});
it("collects and remaps every state image without changing conditions or fallbacks", () => {
  expect(webLayoutComponentImageReferences(row)).toEqual(["locked", "open", "gold"]);
  const mapped = remapWebLayoutComponentResources(row, id => `target_${id}`);
  expect(mapped.imageStates!.rules.map(row => row.assetId)).toEqual(["target_open", "target_gold"]); expect(mapped.imageStates!.rules[0]!.when).toEqual(states.rules[0]!.when); expect(mapped.assetId).toBe("target_locked");
  expect(remapWebLayoutComponentResources(row, () => "").imageStates!.rules[0]!.assetId).toBe("");
});
it("allows 24 unique objects, reuses gaps, and rejects a 25th without changing existing IDs", () => {
  const rows = Array.from({ length: WEB_LAYOUT_COMPONENT_LIMIT }, (_, i) => ({ ...row, id: `layout_${i + 1}` })), layout = defaultWebPlayerLayout();
  expect(isWebPlayerLayout({ ...layout, title: { ...layout.title, components: rows } })).toBe(true); expect(nextWebLayoutComponentId(rows)).toBeNull();
  expect(nextWebLayoutComponentId(rows.filter(row => row.id !== "layout_7"))).toBe("layout_7"); expect(isWebPlayerLayout({ ...layout, title: { ...layout.title, components: [...rows, { ...row, id: "layout_25" }] } })).toBe(false);
});
