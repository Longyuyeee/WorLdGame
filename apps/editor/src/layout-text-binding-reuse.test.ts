import { expect, it } from "vitest";
import { createProjectTemplate, defaultWebLayoutTextBinding, defaultWebPageLayout, importProjectBinaryZip, readWebPlayerAppearance, type WebLayoutComponent } from "@world-studio/project-domain";
import { defaultComponentChoices, exportComponentBundle, prepareComponentImport, readComponentBundle } from "./layout-component-bundle";
import { layoutVariableReferences, prepareLayoutInteractionReuse } from "./layout-interaction-reuse";
const source = createProjectTemplate("来源", "binding-bundle-source"), target = createProjectTemplate("目标", "binding-bundle-target");
const row: WebLayoutComponent = { id: "layout_1", name: "好感标签", kind: "button", text: "好感未知", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, textBinding: { ...defaultWebLayoutTextBinding("score", "number"), prefix: "好感：" }, conditions: { selected: { match: "all", rules: [{ variableId: "score", operator: "gte", value: 50 }] } }, interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 5 }] } };
it("transfers the minimal typed reference once and maps text, conditions and actions to an existing target variable", async () => {
  const project = { ...source, variables: { ...source.variables, variables: [{ id: "score", name: "好感度", type: "number", defaultValue: 999, scope: "story" }] } }, destination = { ...target, variables: { ...target.variables, variables: [{ id: "trust", name: "信赖值", type: "number", defaultValue: 3, scope: "story" }] } };
  const bytes = await exportComponentBundle(project, row, "title", "好感标签", null, ""), files = importProjectBinaryZip(bytes), descriptor = JSON.parse(new TextDecoder().decode(files["component.json"]!));
  expect(Object.keys(files)).toEqual(["component.json"]); expect(descriptor.variableReferences).toEqual([{ id: "score", name: "好感度", type: "number" }]); expect(JSON.stringify(descriptor)).not.toContain("defaultValue");
  const bundle = await readComponentBundle(bytes), options = { name: bundle.name, sameName: "copy" as const, insert: false, surface: "title" as const };
  await expect(prepareComponentImport(bundle, destination, defaultComponentChoices(bundle, destination), null, options)).rejects.toThrow("选择当前作品");
  const plan = await prepareComponentImport(bundle, destination, defaultComponentChoices(bundle, destination), null, { ...options, variableMapping: { score: "trust" } }), component = readWebPlayerAppearance(plan.previewProject)!.skin!.componentTemplates![0]!.component;
  expect(component.textBinding).toEqual({ ...row.textBinding, variableId: "trust" }); expect(component.conditions!.selected!.rules[0]!.variableId).toBe("trust"); expect(component.interaction!.operations[0]!.variableId).toBe("trust"); expect(plan.previewProject.variables).toEqual(destination.variables); expect(plan.previewProject.scripts).toEqual(destination.scripts);
  const fallback = await prepareComponentImport(bundle, destination, defaultComponentChoices(bundle, destination), null, { ...options, variableMode: "discard" }), literal = readWebPlayerAppearance(fallback.previewProject)!.skin!.componentTemplates![0]!.component;
  expect(literal.textBinding).toBeUndefined(); expect(literal.conditions).toBeUndefined(); expect(literal.interaction).toBeUndefined(); expect(literal.text).toBe(row.text);
});
it("does not carry source text references into partial condition/action reuse and preserves target binding", () => {
  const component = { ...row, textBinding: defaultWebLayoutTextBinding("sourceName", "string") }, destination = { ...row, textBinding: defaultWebLayoutTextBinding("targetName", "string") }, variables = [{ id: "trust", name: "信赖", type: "number", defaultValue: 0 }];
  const result = prepareLayoutInteractionReuse(component, destination, "title", variables, { conditions: ["selected"], actions: true, actionMode: "replace", then: "none" }, { score: "trust" });
  expect(result.textBinding).toEqual(destination.textBinding); expect(result.conditions!.selected!.rules[0]!.variableId).toBe("trust"); expect(() => layoutVariableReferences({ ...row, textBinding: defaultWebLayoutTextBinding("score", "boolean") })).toThrow("不同类型");
});
