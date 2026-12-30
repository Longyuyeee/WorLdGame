import { expect, it } from "vitest";
import { defaultWebLayoutSizingRules, defaultWebLayoutContainerSettings, isWebLayoutComponent, isWebLayoutViewportRules, resolveWebLayoutViewport, WEB_LAYOUT_COMPONENT_LIMIT, type WebLayoutViewportRule } from "./index";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, isWebPlayerSkin, loadProject, readWebPlayerAppearance, remapWebPlayerSkinReferences, saveProject, webLayoutViewportDevice, webPlayerSkinImageReferences } from "./index";
it("uses the existing inclusive responsive boundaries for system surfaces and width only for custom pages", () => {
  expect(webLayoutViewportDevice(800, 481)).toBe("mobile");
  expect(webLayoutViewportDevice(801, 480)).toBe("mobile");
  expect(webLayoutViewportDevice(801, 481)).toBe("desktop");
  expect(webLayoutViewportDevice(801, 480, true)).toBe("desktop");
  expect(webLayoutViewportDevice(800, 481, true)).toBe("mobile");
});
const component = { id: "layout_1", kind: "button" as const, text: "读取回信", assetId: "", fit: "contain" as const, action: "load" as const, desktop: defaultWebPlayerLayout().title.desktop.primary, mobile: null };
it("persists contextual choices as one option per branch without changing the button's normal action", () => {
  const target = { sceneId: "arrival", choiceId: "where_to_go", optionId: "visit_hall" };
  const bound = { ...component, choiceBindings: [target, { ...target, sceneId: "departure" }], choiceBindingsOnly: true };
  expect(isWebLayoutComponent(bound, "reading")).toBe(true);
  expect(isWebLayoutComponent({ ...bound, kind: "text" }, "reading")).toBe(false);
  expect(isWebLayoutComponent({ ...bound, choiceBindings: [target, { ...target, optionId: "visit_office" }] }, "reading")).toBe(false);
  const layout = defaultWebPlayerLayout();
  const skin = { ...defaultWebPlayerSkin(), layout: { ...layout, reading: { ...layout.reading, enabled: true, components: [bound] } } };
  const project = applyWebPlayerAppearance(createProjectTemplate("新工程", "88888888-7777-4000-8000-111111111111"),
    { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))?.skin?.layout?.reading.components).toEqual([bound]);
});
it("round trips location menu actions in the reading layout", () => {
  const layout = defaultWebPlayerLayout();
  const buttons = [
    { ...component, action: "caseMove", text: "台区路线" },
    { ...component, id: "layout_2", action: "caseTalk", text: "问问沈岚" },
  ] as const;
  for (const button of buttons) {
    expect(isWebLayoutComponent(button, "reading")).toBe(true);
    expect(isWebLayoutComponent(button, "title")).toBe(false);
  }
  const skin = { ...defaultWebPlayerSkin(), layout: { ...layout, reading: { ...layout.reading, enabled: true, components: buttons } } };
  const project = applyWebPlayerAppearance(createProjectTemplate("调查操作", "88888888-7777-4000-8000-111111111111"),
    { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))?.skin?.layout?.reading.components).toEqual(buttons);
});
it("applies excerpt wrapping only within the authored viewport range", () => {
  const desktop = { ...defaultWebLayoutSizingRules(), textFlow: { wrap: "nowrap", overflow: "ellipsis", maxLines: 1 } } as const;
  const rule = {
    id: "viewport_excerpt", name: "窄屏摘录",
    range: { minWidth: null, maxWidth: 600, minHeight: null, maxHeight: null },
    patch: { textWrap: "wrap", textOverflow: "expand", maxLines: 2 },
  };
  const page = {
    ...defaultWebPlayerLayout().title, enabled: true,
    components: [{ ...component, kind: "text" as const, sizing: { desktop, mobile: null }, viewportRules: [rule] }],
  };
  expect(isWebLayoutViewportRules([rule], "text")).toBe(true);
  expect(resolveWebLayoutViewport(page, { width: 600, height: 740 }, true).components[0]?.sizing?.mobile?.textFlow)
    .toEqual({ wrap: "wrap", overflow: "expand", maxLines: 2 });
  expect(resolveWebLayoutViewport(page, { width: 601, height: 740 }, true)).toBe(page);
  expect(page.components[0]?.sizing.desktop.textFlow).toBe(desktop.textFlow);
});
it("projects limit removal and overflow while hiding whole nested subtrees before member visibility", () => {
  const range = { minWidth: null, maxWidth: 960, minHeight: null, maxHeight: null };
  const rule = (patch: WebLayoutViewportRule["patch"]): WebLayoutViewportRule => ({ id: "viewport_narrow", name: "窄屏", range, patch });
  const base = defaultWebLayoutSizingRules();
  const desktop = { ...base, minHeight: 64, maxHeight: 200 };
  const mobile = { ...desktop, maxHeight: 100 };
  expect(isWebLayoutViewportRules([rule({ minHeight: 120 })], "button", [desktop, mobile])).toBe(false);
  expect(isWebLayoutViewportRules([rule({ minHeight: 120, maxHeight: null })], "button", [desktop, mobile])).toBe(true);
  expect(isWebLayoutViewportRules([rule({ maxHeight: 32 })], "button")).toBe(false);
  expect(isWebLayoutViewportRules([rule({ textOverflow: "scroll" })], "button")).toBe(false);
  const child = {
    id: "container_inner", name: "内层", enabled: true,
    members: [{ id: component.id, width: null, height: null, align: "inherit" as const }],
    desktop: { ...defaultWebLayoutContainerSettings(), overflowAxes: { x: "scroll" as const, y: "clip" as const } }, mobile: null,
    viewportRules: [rule({ overflow: "scroll-y", maxHeight: 144 })],
  };
  const page = {
    ...defaultWebPlayerLayout().title, enabled: true,
    components: [{ ...component, hidden: true, sizing: { desktop, mobile }, viewportRules: [rule({ visibility: "show", maxHeight: null, textOverflow: "ellipsis", maxLines: 1 })] }],
    containers: [child],
  };
  const size = { width: 900, height: 600 };
  const projected = resolveWebLayoutViewport(page, size, false);
  expect(projected.components[0]).toMatchObject({ hidden: false, sizing: { desktop: {
    maxHeight: null, minHeight: 64, textFlow: { wrap: "wrap", overflow: "ellipsis", maxLines: 1 },
  } } });
  expect(projected.containers![0]!.desktop).toMatchObject({ limits: { maxHeight: 144 }, overflowAxes: { x: "clip", y: "scroll" } });
  const outer = { ...child, id: "container_outer", name: "外层", members: [{ ...child.members[0]!, id: child.id }], viewportRules: [rule({ visibility: "hide" })] };
  const nested = { ...page, containers: [child, outer] };
  const hidden = resolveWebLayoutViewport(nested, size, false);
  expect(hidden.containers?.every(row => !row.enabled)).toBe(true);
  expect(hidden.components[0]!.hidden).toBe(true);
  expect(resolveWebLayoutViewport(nested, { width: 961, height: 600 }, false)).toBe(nested);
});
it("keeps the first matching viewport patch, inherits the rest and roundtrips without mutating authored settings", () => {
  const range = { minWidth: 700, maxWidth: 1000, minHeight: null, maxHeight: 700 };
  const rule: WebLayoutViewportRule = { id: "viewport_1", name: "宽屏内", range, patch: { widthMode: "fill" } };
  const lower = { ...rule, id: "viewport_2", patch: { widthMode: "content", heightMode: "content" } };
  expect(isWebLayoutViewportRules([rule, lower], "button")).toBe(true);
  expect(isWebLayoutViewportRules([rule, rule], "button")).toBe(false);
  expect(isWebLayoutViewportRules([{ ...rule, range: { ...range, minWidth: 1001 } }], "button")).toBe(false);
  expect(isWebLayoutViewportRules([{ ...rule, patch: { active: false } }], "container")).toBe(false);
  expect(isWebLayoutViewportRules([lower], "image")).toBe(false);
  const base = defaultWebPlayerLayout(), settings = defaultWebLayoutSizingRules();
  const page = {
    ...base.title, enabled: true,
    components: [{ ...component, sizing: { desktop: settings, mobile: { ...settings, minHeight: 48 } }, viewportRules: [rule, lower] }],
    containers: [{
      id: "container_frame", name: "布局框", enabled: true, members: [{ id: component.id, width: null, height: null, align: "inherit" as const }],
      desktop: defaultWebLayoutContainerSettings(), mobile: null, viewportRules: [{ ...rule, patch: { direction: "row", gap: 6 } }],
    }],
  };
  const matched = resolveWebLayoutViewport(page, { width: 700, height: 700 }, true);
  expect(matched.components[0]!.sizing!.mobile).toMatchObject({ widthMode: "fill", heightMode: "box", minHeight: 48 });
  expect(matched.containers![0]!.mobile).toMatchObject({ direction: "row", gap: 6, paddingLeft: 16 });
  expect(resolveWebLayoutViewport(page, { width: 700, height: 701 }, true)).toBe(page);
  expect(page.components[0]!.sizing.desktop).toBe(settings);
  expect(page.containers[0]!.mobile).toBeNull();
  const project = applyWebPlayerAppearance(createProjectTemplate("Viewport rules", "viewport-rules-author"), {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...base, title: page } },
  });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!.layout!.title).toEqual(page);
});
it("roundtrips optional bounded layouts without changing story or legacy defaults", () => {
  const project = createProjectTemplate("Layout", "018f08d8-71a1-7bc2-a627-2f4a843ee162"), layout = defaultWebPlayerLayout();
  expect(defaultWebPlayerSkin()).not.toHaveProperty("layout");
  const skin = { ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...layout.title, enabled: true, components: [component] } } };
  const changed = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
  expect(readWebPlayerAppearance(loadProject(saveProject(changed)))?.skin).toEqual(skin); expect(changed.scripts).toEqual(project.scripts);
});
it("rejects arbitrary code, wrong-screen actions, duplicate IDs, unknown fields and unbounded geometry", () => {
  const base = defaultWebPlayerLayout(), skin = (componentValue: unknown) => ({ ...defaultWebPlayerSkin(), layout: { ...base, title: { ...base.title, components: [componentValue] } } });
  for (const bad of [{ ...component, action: "javascript:alert(1)" }, { ...component, action: "save" }, { ...component, onclick: "alert(1)" }, { ...component, desktop: { ...component.desktop, x: Infinity } }, { ...component, desktop: { ...component.desktop, width: 101 } }, { ...component, mobile: { ...component.desktop, height: 0 } }, { ...component, text: "" }]) expect(isWebPlayerSkin(skin(bad))).toBe(false);
  expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), layout: { ...base, title: { ...base.title, components: [component, component] } } })).toBe(false);
  expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), layout: { ...base, title: { ...base.title, components: Array.from({ length: WEB_LAYOUT_COMPONENT_LIMIT + 1 }, (_, i) => ({ ...component, id: `layout_${i}` })) } } })).toBe(false);
});
it("uses the same image-reference/remapping authority for new layout assets", () => {
  const layout = defaultWebPlayerLayout(), skin = { ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...layout.title, components: [{ ...component, kind: "image" as const, assetId: "picture" }] } } };
  expect(webPlayerSkinImageReferences(skin)).toEqual(["picture"]);
  expect(remapWebPlayerSkinReferences(skin, () => "mapped").layout?.title.components[0]?.assetId).toBe("mapped");
  expect(remapWebPlayerSkinReferences(skin, () => "").layout?.title.components[0]?.assetId).toBe("");
});
it("preserves optional device visibility across save/remap while rejecting unrecognized visibility fields", () => {
  const base = defaultWebPlayerLayout(), project = createProjectTemplate("Visibility", "018f08d8-71a1-7bc2-a627-2f4a843ee165");
  for (const visibility of [undefined, "all", "desktop", "mobile"] as const) {
    const row = { ...component, kind: "image" as const, assetId: "picture", ...(visibility ? { visibility } : {}) };
    const skin = { ...defaultWebPlayerSkin(), layout: { ...base, title: { ...base.title, components: [row] } } };
    expect(isWebPlayerSkin(skin)).toBe(true);
    const changed = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, layout: { ...skin.layout, title: { ...skin.layout.title, components: [{ ...row, assetId: "" }] } } } });
    expect(readWebPlayerAppearance(loadProject(saveProject(changed)))?.skin?.layout?.title.components[0]?.visibility).toBe(visibility);
    expect(remapWebPlayerSkinReferences(skin, () => "remapped").layout?.title.components[0]).toMatchObject({ assetId: "remapped", ...(visibility ? { visibility } : {}) });
    expect(webPlayerSkinImageReferences(skin)).toContain("picture");
  }
  for (const visibility of [null, true, "none", 1, {}]) expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), layout: { ...base, title: { ...base.title, components: [{ ...component, visibility }] } } })).toBe(false);
});

it("roundtrips named, hidden and locked components with independent button states", () => {
  const project = createProjectTemplate("自己的界面", "018f08d8-71a1-7bc2-a627-2f4a843ee167"), layout = defaultWebPlayerLayout();
  const row = { ...component, name: "主入口", hidden: true, locked: true, appearance: { normal: { background: "#123456", color: "#ffffff", radius: 16, fontSize: 20 }, hover: { background: "#345678" }, pressed: { opacity: 80 }, disabled: { opacity: 35 } } };
  const skin = { ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...layout.title, enabled: true, components: [row] } } };
  const saved = loadProject(saveProject(applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })));
  expect(readWebPlayerAppearance(saved)?.skin).toEqual(skin);
  expect(saved.scripts).toEqual(project.scripts);
  expect(remapWebPlayerSkinReferences(skin, () => "unused").layout?.title.components[0]).toEqual(row);
});

it("rejects malformed editor metadata, unsupported states and unbounded or executable component styles", () => {
  const base = defaultWebPlayerLayout();
  const valid = (row: unknown) => isWebPlayerSkin({ ...defaultWebPlayerSkin(), layout: { ...base, title: { ...base.title, components: [row] } } });
  for (const bad of [{ name: " " }, { name: "长".repeat(61) }, { hidden: "true" }, { locked: 1 }, { appearance: null }, { appearance: { unknownState: {} } }, { appearance: { normal: { background: "url(evil)" } } }, { appearance: { normal: { opacity: 101 } } }, { appearance: { hover: { fontSize: 0 } } }, { appearance: { normal: { position: "fixed" } } }]) expect(valid({ ...component, ...bad })).toBe(false);
  expect(valid({ ...component, appearance: { selected: { background: "#f0ca68" } } })).toBe(true);
  expect(valid({ ...component, kind: "text", appearance: { hover: { color: "#ffffff" } } })).toBe(false);
  expect(valid({ ...component, appearance: { normal: { align: ["left"] } } })).toBe(false);
  expect(valid({ ...component, appearance: { normal: { background: "transparent", borderWidth: 0 } } })).toBe(true);
});
