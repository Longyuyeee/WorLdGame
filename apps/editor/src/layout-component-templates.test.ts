import { expect, it } from "vitest";
import { defaultWebPageLayout, isWebLayoutComponent, isWebLayoutComponentTemplates } from "@world-studio/project-domain";
import { applyLayoutTemplateStyle, BUILTIN_LAYOUT_TEMPLATES, insertLayoutTemplate, renameLayoutTemplate, saveLayoutTemplate } from "./layout-component-templates";

it("captures independent named snapshots, copies duplicate names and explicitly overwrites without changing placed instances", () => {
  const source = { ...BUILTIN_LAYOUT_TEMPLATES[0]!.component, hidden: true, locked: true, visibility: "mobile" as const };
  const first = saveLayoutTemplate([], "title", source, "夜色", "copy");
  expect(first.template.component).toMatchObject({ hidden: false, locked: false, visibility: "all" });
  const inserted = insertLayoutTemplate(defaultWebPageLayout("title"), "title", first.template);
  const copy = saveLayoutTemplate(first.library, "title", source, "夜色", "copy"); expect(copy.template.name).toBe("夜色 · 副本");
  const next = saveLayoutTemplate(copy.library, "title", { ...source, text: "新文案" }, "夜色", "replace");
  expect(next.library).toHaveLength(2); expect(next.template.id).toBe(first.template.id); expect(next.template.component.text).toBe("新文案");
  expect(inserted.page.components[0]?.text).toBe(source.text); expect(inserted.page.components[0]?.appearance).not.toBe(first.template.component.appearance);
  expect(isWebLayoutComponentTemplates(next.library)).toBe(true);
});
it("requires an explicit supported button action on another page and adapts inert text/image metadata safely", () => {
  const button = { ...BUILTIN_LAYOUT_TEMPLATES[0]!, component: { ...BUILTIN_LAYOUT_TEMPLATES[0]!.component, action: "start" as const } }, page = defaultWebPageLayout("reading");
  expect(() => insertLayoutTemplate(page, "reading", button)).toThrow("选择");
  const inserted = insertLayoutTemplate(page, "reading", button, "menu"); expect(inserted.page.enabled).toBe(true); expect(inserted.page.components[0]).toMatchObject({ action: "menu", name: button.name });
  expect(() => insertLayoutTemplate(page, "save", button, "start")).toThrow("选择");
  const text = insertLayoutTemplate(defaultWebPageLayout("save"), "save", BUILTIN_LAYOUT_TEMPLATES[2]!); expect(text.page.components[0]?.action).toBe("resume");
  expect(isWebLayoutComponent(text.page.components[0], "save")).toBe(true); expect(page.components).toHaveLength(0);
});
it("applies only styles to a matching component, retaining content, action, geometry, visibility and locks", () => {
  const row = { ...BUILTIN_LAYOUT_TEMPLATES[0]!.component, id: "layout_1", name: "菜单", text: "故事中的菜单", action: "menu" as const, locked: true, visibility: "mobile" as const };
  const page = { ...defaultWebPageLayout("reading"), components: [row] };
  const next = applyLayoutTemplateStyle(page, row.id, BUILTIN_LAYOUT_TEMPLATES[1]!);
  expect(next.components[0]).toEqual({ ...row, appearance: BUILTIN_LAYOUT_TEMPLATES[1]!.component.appearance }); expect(next.components[0]?.appearance).not.toBe(BUILTIN_LAYOUT_TEMPLATES[1]!.component.appearance);
  expect(() => applyLayoutTemplateStyle(page, row.id, BUILTIN_LAYOUT_TEMPLATES[2]!)).toThrow("同类型");
  const plainTemplate = { ...BUILTIN_LAYOUT_TEMPLATES[0]!, component: { ...row } }; delete plainTemplate.component.appearance;
  const plain = applyLayoutTemplateStyle(page, row.id, plainTemplate);
  expect(plain.components[0]).not.toHaveProperty("appearance");
});
it("bounds page and library capacity, permits overwriting a full library and rejects ambiguous renames or invalid snapshots", () => {
  const source = BUILTIN_LAYOUT_TEMPLATES[0]!.component;
  const library = Array.from({ length: 24 }, (_, n) => ({ ...BUILTIN_LAYOUT_TEMPLATES[0]!, id: `component_${n}`, name: `模板${n}` }));
  expect(() => saveLayoutTemplate(library, "title", source, "新模板", "copy")).toThrow("24");
  expect(saveLayoutTemplate(library, "title", source, "模板0", "replace").library).toHaveLength(24);
  expect(() => renameLayoutTemplate(library, library[0]!.id, "模板1")).toThrow("同名");
  expect(() => saveLayoutTemplate([], "title", { ...source, text: "" }, "名称", "copy")).toThrow("修正");
  expect(() => insertLayoutTemplate({ ...defaultWebPageLayout("title"), components: Array(24).fill(source) }, "title", BUILTIN_LAYOUT_TEMPLATES[0]!)).toThrow("24个");
});
