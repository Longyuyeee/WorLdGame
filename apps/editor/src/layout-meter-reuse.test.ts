import { expect, it } from "vitest";
import { createProjectTemplate, defaultWebLayoutMeter, defaultWebPageLayout, importProjectBinaryZip, readWebPlayerAppearance, type WebLayoutComponent } from "@world-studio/project-domain";
import { defaultComponentChoices, exportComponentBundle, prepareComponentImport, readComponentBundle } from "./layout-component-bundle";
import { applyLayoutTemplateStyle, saveLayoutTemplate } from "./layout-component-templates";
import { prepareLayoutInteractionReuse } from "./layout-interaction-reuse";
const source = createProjectTemplate("来源", "meter-package-source"), target = createProjectTemplate("目标", "meter-package-target"), row: WebLayoutComponent = { id: "layout_1", name: "好感进度", kind: "meter", text: "数值未知", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, layer: "foreground", meter: defaultWebLayoutMeter("score"), conditions: { visible: { match: "all", rules: [{ variableId: "score", operator: "gte", value: 0 }] } } };
it("transfers one numeric reference, maps meter and condition together, and explicitly discards variable content without invalidating the meter", async () => {
  const project = { ...source, variables: { ...source.variables, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 90, scope: "story" }] } }, destination = { ...target, variables: { ...target.variables, variables: [{ id: "trust", name: "信赖值", type: "number", defaultValue: 3, scope: "story" }] } };
  const bytes = await exportComponentBundle(project, row, "title", "好感进度", null, ""), files = importProjectBinaryZip(bytes), descriptor = JSON.parse(new TextDecoder().decode(files["component.json"]!));
  expect(Object.keys(files)).toEqual(["component.json"]); expect(descriptor.variableReferences).toEqual([{ id: "score", name: "好感度", type: "number" }]); expect(JSON.stringify(descriptor)).not.toContain("defaultValue");
  const bundle = await readComponentBundle(bytes), options = { name: bundle.name, sameName: "copy" as const, insert: false, surface: "title" as const };
  await expect(prepareComponentImport(bundle, destination, defaultComponentChoices(bundle, destination), null, options)).rejects.toThrow("选择当前作品");
  const plan = await prepareComponentImport(bundle, destination, defaultComponentChoices(bundle, destination), null, { ...options, variableMapping: { score: "trust" } }), component = readWebPlayerAppearance(plan.previewProject)!.skin!.componentTemplates![0]!.component;
  expect(component.meter).toEqual({ ...row.meter, variableId: "trust" }); expect(component.conditions!.visible!.rules[0]!.variableId).toBe("trust"); expect(plan.previewProject.variables).toEqual(destination.variables); expect(plan.previewProject.scripts).toEqual(destination.scripts);
  const fallback = await prepareComponentImport(bundle, destination, defaultComponentChoices(bundle, destination), null, { ...options, variableMode: "discard" }), literal = readWebPlayerAppearance(fallback.previewProject)!.skin!.componentTemplates![0]!.component;
  expect(literal.meter).toEqual({ ...row.meter, variableId: "" }); expect(literal.conditions).toBeUndefined(); expect(literal.text).toBe(row.text); expect(literal.kind).toBe("meter");
});
it("reuses style and visible rules independently while preserving the target meter variable, range and label", () => {
  const destination = { ...row, meter: { ...defaultWebLayoutMeter("trust", "clues"), min: 1, max: 8, prefix: "我的线索 " } }, template = saveLayoutTemplate([], "title", row, "粉色进度", "copy").template;
  const styled = applyLayoutTemplateStyle({ ...defaultWebPageLayout("title"), components: [destination] }, destination.id, template).components[0]!;
  expect(styled.meter).toEqual({ ...destination.meter, fill: row.meter!.fill, track: row.meter!.track, borderColor: row.meter!.borderColor, borderWidth: row.meter!.borderWidth, radius: row.meter!.radius });
  const reused = prepareLayoutInteractionReuse(row, destination, "title", [{ id: "actual", type: "number", defaultValue: 0 }], { conditions: ["visible"], actions: false, actionMode: "replace", then: "none" }, { score: "actual" });
  expect(reused.meter).toEqual(destination.meter); expect(reused.conditions!.visible!.rules[0]!.variableId).toBe("actual");
});
