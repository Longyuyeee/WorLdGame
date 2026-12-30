/// <reference types="node" />
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMeter, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, exportProjectBinaryZip, importProjectBinaryZip, isWebPlayerSkin, readWebPlayerAppearance, type CanonicalProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { createBlobDigest, inspectUntrustedMedia, type BlobDigest } from "@world-studio/project-persistence";
import { mediaInspectionToJson } from "./media-inspection-client";
import { defaultComponentChoices, exportComponentBundle, prepareComponentImport, readComponentBundle } from "./layout-component-bundle";
import type { SkinAssetChoice } from "./player-skin-bundle";
const png = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64"));
const row: WebLayoutComponent = { id: "layout_1", name: "阅读按钮", kind: "button", text: "打开阅读菜单", action: "menu", assetId: "", fit: "contain", desktop: { anchor: "middle-center", x: 0, y: 0, width: 30, height: 12 }, mobile: null, appearance: { normal: { font: "asset:font", imageAssetId: "art", frame: { enabled: true, top: 0, right: 0, bottom: 0, left: 0 } }, selected: { imageAssetId: "hover_art" }, hover: { imageAssetId: "hover_art" }, disabled: { imageAssetId: "" } }, interaction: { then: "none", operations: [{ variableId: "affection", operation: "add", value: 5 }] }, conditions: { selected: { match: "all", rules: [{ variableId: "affection", operator: "gte", value: 50 }] } }, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise"), emphasis: { ...defaultWebLayoutMotionCue("emphasis", "float"), loop: true, trigger: "condition", condition: { target: "selected", mode: "each", initial: false }, stopOn: "unmatch", retrigger: "ignore", mode: "parallel", effectId: "effect_1", effectName: "上下浮动", effectEnabled: true, effects: [{ id: "effect_2", name: "柔光装饰", enabled: true, ...defaultWebLayoutMotionCue("emphasis", "glow") }, { id: "effect_3", name: "自定旋转", enabled: true, ...defaultWebLayoutMotionCue("emphasis", "custom"), finish: "hold", custom: { path: "once", tracks: { rotate: { from: 0, to: 8 } } } }] }, hover: defaultWebLayoutMotionCue("hover", "lift"), click: { ...defaultWebLayoutMotionCue("click", "press"), retrigger: "ignore" }, exit: defaultWebLayoutMotionCue("exit", "shrink") } };
function fixture() {
  const font = new Uint8Array(readFileSync("assets/skin-demo/letter-demo.woff2")), base = createProjectTemplate("源作品不复制", "018f08d8-71a1-7bc2-a627-2f4a843ee450");
  const files = [{ assetId: "font", bytes: font, kind: "font" as const, mimeType: "font/woff2" }, ...["art", "hover_art", "unrelated"].map(assetId => ({ assetId, bytes: png, kind: "cg" as const, mimeType: "image/png" }))];
  const blobs = new Map(files.map(file => [createBlobDigest(file.bytes), file.bytes]));
  const assets = files.map(file => ({ assetId: file.assetId, displayName: file.assetId, kind: file.kind, source: { digest: createBlobDigest(file.bytes), byteLength: file.bytes.byteLength, mimeType: file.mimeType }, assetIndexMetadata: { inspection: mediaInspectionToJson(inspectUntrustedMedia(file.bytes, file.mimeType, file.kind)) } }));
  const project: CanonicalProject = { ...base, assets: { ...base.assets, assets }, variables: { ...base.variables, variables: [{ id: "affection", name: "好感度", type: "number", defaultValue: 10, scope: "story" }] } };
  return { project, reader: { read: async (id: BlobDigest) => blobs.get(id) ?? null } };
}
function target() {
  const base = createProjectTemplate("目标故事", "018f08d8-71a1-7bc2-a627-2f4a843ee451"), skin = defaultWebPlayerSkin();
  const existing = { ...row, name: "已有入口", action: "start" as const }; delete existing.appearance; delete existing.motion;
  return applyWebPlayerAppearance({ ...base, variables: { ...base.variables, variables: [{ id: "affection", name: "好感度", type: "number", defaultValue: 20, scope: "story" }] } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, titleTagline: "保留的简介", skin: { ...skin, colors: { ...skin.colors, accent: "#123456" }, layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [existing] } } } });
}
async function bundle() { const f = fixture(); return readComponentBundle(await exportComponentBundle(f.project, row, "reading", "可复用按钮", f.reader, "所选字体许可")); }
it("packs meter artwork by role and remaps it with the meter's numeric binding", async () => {
  const { project, reader } = fixture();
  const meter = { ...defaultWebLayoutMeter("affection", "attempts"),
    artwork: { trackAssetId: "art", fillAssetId: "hover_art", lowAssetId: "", fit: "cover" as const } };
  const component: WebLayoutComponent = { id: row.id, kind: "meter", name: "余量", text: "余量", assetId: "", action: "menu", fit: "contain",
    desktop: row.desktop, mobile: null, meter };
  const packed = await readComponentBundle(await exportComponentBundle(project, component, "reading", "余量", reader, ""));
  expect(packed.assets.map(asset => asset.assetId).sort()).toEqual(["art", "hover_art"]);
  const destination = target();
  const imported = await prepareComponentImport(packed, destination, defaultComponentChoices(packed, destination), null,
    { name: "余量", sameName: "copy", insert: false, surface: "reading" });
  expect(readWebPlayerAppearance(imported.previewProject)!.skin!.componentTemplates![0]?.component.meter).toEqual({
    ...meter, artwork: { ...meter.artwork, trackAssetId: imported.mappings.get("art"), fillAssetId: imported.mappings.get("hover_art") },
  });
});
it("exports one component with explicit font/state art and motion while excluding other game settings and assets", async () => {
  const f = fixture(), bytes = await exportComponentBundle(f.project, row, "reading", "可复用按钮", f.reader, "所选字体许可"), files = importProjectBinaryZip(bytes), data = JSON.parse(new TextDecoder().decode(files["component.json"]!));
  expect(Object.keys(files)).toHaveLength(3); expect(files).not.toHaveProperty("skin.json"); expect(data.assets.map((item: { assetId: string }) => item.assetId).sort()).toEqual(["art", "font", "hover_art"]);
  expect(data.template.component.motion).toEqual(row.motion); expect(data.template.component.conditions).toEqual(row.conditions); expect(data.template.component.interaction).toEqual(row.interaction); expect(data).not.toHaveProperty("configuration"); expect(JSON.stringify(data)).not.toContain("源作品不复制");
  const loaded = await readComponentBundle(bytes); expect(loaded.template.component.appearance).toEqual(row.appearance); expect(loaded.publicCredits).toBe("所选字体许可");
});
it("imports only into the library, marks new fonts as component-only and keeps story/global appearance unchanged", async () => {
  const b = await bundle(), p = target(), appearance = readWebPlayerAppearance(p)!;
  const plan = await prepareComponentImport(b, p, defaultComponentChoices(b, p), null, { name: "可复用按钮", sameName: "copy", insert: false, surface: "title" });
  expect(readWebPlayerAppearance(plan.previewProject)!.skin!.componentTemplates![0]!.component.conditions).toEqual(row.conditions); expect(plan.previewProject.variables).toEqual(p.variables); expect(plan.inputs).toHaveLength(2); expect(plan.placedId).toBeUndefined(); expect(plan.previewProject.scripts).toEqual(p.scripts); expect(plan.previewProject.settings).toEqual(p.settings);
  const skin = readWebPlayerAppearance(plan.previewProject)!.skin!, { componentTemplates, ...unchanged } = skin; expect(unchanged).toEqual(appearance.skin);
  expect(componentTemplates![0]!.component.action).toBe("menu"); expect(plan.mappings.get("art")).toBe(plan.mappings.get("hover_art"));
  expect(plan.inputs.find(item => item.kind === "font")!.preservedFields).toMatchObject({ fontScope: "component" }); expect(plan.componentPreviewProject.scripts).not.toEqual(p.scripts);
  expect(p.assets.assets).toHaveLength(0); expect(plan.baseAssets).toBe(JSON.stringify(p.assets));
});
it("requires the new page's action and inserts independently while preserving existing objects", async () => {
  const b = await bundle(), p = target(), choices = defaultComponentChoices(b, p), options = { name: "可复用按钮", sameName: "copy" as const, insert: true, surface: "title" as const };
  await expect(prepareComponentImport(b, p, choices, null, options)).rejects.toThrow("选择插入后的动作");
  const plan = await prepareComponentImport(b, p, choices, null, { ...options, action: "start" }), skin = readWebPlayerAppearance(plan.previewProject)!.skin!;
  expect(skin.layout!.title.components).toHaveLength(2); expect(skin.layout!.title.components[0]).toEqual(readWebPlayerAppearance(p)!.skin!.layout!.title.components[0]); expect(skin.layout!.title.components[1]!.action).toBe("start");
  expect(skin.layout!.title.components[1]!.motion).toEqual(row.motion); expect(skin.layout!.title.components[1]!.interaction).toEqual(row.interaction); expect(skin.componentTemplates![0]!.component.action).toBe("menu"); expect(plan.placedId).not.toBe(row.id);
  const next = await prepareComponentImport(b, plan.previewProject, defaultComponentChoices(b, plan.previewProject), plan.reader, { ...options, insert: false });
  expect(next.inputs).toHaveLength(0); expect(next.templateName).toBe("可复用按钮 · 副本"); expect(readWebPlayerAppearance(next.previewProject)!.skin!.layout).toEqual(skin.layout);
  const replaced = await prepareComponentImport(b, next.previewProject, defaultComponentChoices(b, next.previewProject), next.reader, { ...options, insert: false, sameName: "replace" }); expect(readWebPlayerAppearance(replaced.previewProject)!.skin!.componentTemplates).toHaveLength(2);
});
it("repairs missing package members by explicit fallback without changing labels, motion or existing content", async () => {
  const f = fixture(), files = importProjectBinaryZip(await exportComponentBundle(f.project, row, "reading", "缺图按钮", f.reader, "")); for (const path of Object.keys(files)) if (path.startsWith("blobs/")) delete files[path];
  const b = await readComponentBundle(exportProjectBinaryZip(files)), p = target();
  await expect(prepareComponentImport(b, p, {}, null, { name: b.name, sameName: "copy", insert: false, surface: "title" })).rejects.toThrow("选择包内文件");
  const choices = Object.fromEntries(b.assets.map(asset => [asset.assetId, { mode: "fallback" } as const])) as Record<string, SkinAssetChoice>;
  const plan = await prepareComponentImport(b, p, choices, null, { name: b.name, sameName: "copy", insert: false, surface: "title" }), imported = readWebPlayerAppearance(plan.previewProject)!.skin!.componentTemplates![0]!.component;
  expect(plan.inputs).toHaveLength(0); expect(imported.text).toBe(row.text); expect(imported.motion).toEqual(row.motion); expect(imported.appearance!.normal).toMatchObject({ font: "sans", imageAssetId: "" }); expect(imported.appearance!.hover!.imageAssetId).toBe("");
});
it("rejects corrupt/unrelated data and a font declared as an image before making an import plan", async () => {
  const f = fixture(), original = importProjectBinaryZip(await exportComponentBundle(f.project, row, "reading", "组件", f.reader, ""));
  await expect(readComponentBundle(exportProjectBinaryZip({ ...original, "payload.js": new Uint8Array([1]) }))).rejects.toThrow("未声明");
  const broken = structuredClone(original), key = Object.keys(broken).find(path => path.startsWith("blobs/"))!; broken[key]![0] = broken[key]![0]! ^ 1; await expect(readComponentBundle(exportProjectBinaryZip(broken))).rejects.toThrow("摘要");
  const changed = structuredClone(original), data = JSON.parse(new TextDecoder().decode(changed["component.json"]!)); const font = data.assets.find((item: { assetId: string }) => item.assetId === "font"); font.kind = "cg"; font.source.mimeType = "image/png"; changed["component.json"] = new TextEncoder().encode(JSON.stringify(data));
  await expect(readComponentBundle(exportProjectBinaryZip(changed))).rejects.toThrow("用途不匹配");
  const stop = new AbortController(); stop.abort(); await expect(readComponentBundle(exportProjectBinaryZip(original), stop.signal)).rejects.toThrow();
});
it("stores a first library without activating an authored skin and activates it only on insertion", async () => {
  const b = await bundle(), p = createProjectTemplate("原生默认界面", "018f08d8-71a1-7bc2-a627-2f4a843ee454"), options = { name: b.name, sameName: "copy" as const, insert: false, surface: "title" as const, variableMode: "discard" as const };
  const saved = await prepareComponentImport(b, p, defaultComponentChoices(b, p), null, options), skin = readWebPlayerAppearance(saved.previewProject)!.skin!;
  expect(skin.libraryOnly).toBe("native"); expect(skin.layout).toBeUndefined(); expect(readWebPlayerAppearance(saved.componentPreviewProject)!.skin!.libraryOnly).toBeUndefined(); expect(isWebPlayerSkin({ ...skin, libraryOnly: false })).toBe(false); expect(isWebPlayerSkin({ ...skin, layout: defaultWebPlayerLayout() })).toBe(false);
  const inserted = await prepareComponentImport(b, saved.previewProject, defaultComponentChoices(b, saved.previewProject), saved.reader, { ...options, insert: true, action: "preferences" }); expect(readWebPlayerAppearance(inserted.previewProject)!.skin!.libraryOnly).toBeUndefined(); expect(readWebPlayerAppearance(inserted.previewProject)!.skin!.layout!.title.components).toHaveLength(1);
});
it("maps named typed references into another work without changing its variable definitions", async () => {
  const b = await bundle(), original = target(), p = { ...original, variables: { ...original.variables, variables: [{ id: "destination_score", name: "好感度", type: "number", defaultValue: 37, scope: "story" }] } };
  expect(b.variableReferences).toEqual([{ id: "affection", name: "好感度", type: "number" }]);
  const plan = await prepareComponentImport(b, p, defaultComponentChoices(b, p), null, { name: b.name, sameName: "copy", insert: false, surface: "title" });
  const component = readWebPlayerAppearance(plan.previewProject)!.skin!.componentTemplates![0]!.component;
  expect(component.conditions?.selected?.rules[0]!.variableId).toBe("destination_score"); expect(component.interaction?.operations[0]!.variableId).toBe("destination_score"); expect(component.motion).toEqual(row.motion); expect(plan.previewProject.variables).toEqual(p.variables);
  await expect(prepareComponentImport(b, p, defaultComponentChoices(b, p), null, { name: b.name, sameName: "copy", insert: false, surface: "title", variableMapping: {} })).rejects.toThrow("选择当前作品的数值变量");
});
it("supports old packages without reference labels and requires mapping or explicit static import", async () => {
  const f = fixture(), files = importProjectBinaryZip(await exportComponentBundle(f.project, row, "reading", "旧组件", f.reader, "")), descriptor = JSON.parse(new TextDecoder().decode(files["component.json"]!)); delete descriptor.variableReferences; files["component.json"] = new TextEncoder().encode(JSON.stringify(descriptor));
  const b = await readComponentBundle(exportProjectBinaryZip(files)), p = createProjectTemplate("没有变量", "018f08d8-71a1-7bc2-a627-2f4a843ee456"), options = { name: b.name, sameName: "copy" as const, insert: false, surface: "title" as const };
  expect(b.variableReferences).toEqual([{ id: "affection", name: "affection", type: "number" }]);
  await expect(prepareComponentImport(b, p, defaultComponentChoices(b, p), null, options)).rejects.toThrow("选择当前作品");
  const plan = await prepareComponentImport(b, p, defaultComponentChoices(b, p), null, { ...options, variableMode: "discard" }), component = readWebPlayerAppearance(plan.previewProject)!.skin!.componentTemplates![0]!.component;
  expect(component.conditions).toBeUndefined(); expect(component.interaction).toBeUndefined(); expect(component.motion?.emphasis).toBeUndefined(); expect(component.motion?.entrance).toEqual(row.motion!.entrance); expect(component.text).toBe(row.text); expect(plan.previewProject.variables).toEqual(p.variables);
});
it("rejects forged, duplicate, extra and incomplete reference metadata", async () => {
  const f = fixture(), files = importProjectBinaryZip(await exportComponentBundle(f.project, row, "reading", "检查引用", f.reader, "")), descriptor = JSON.parse(new TextDecoder().decode(files["component.json"]!));
  for (const variableReferences of [[], [{ id: "affection", name: "好感度", type: "boolean" }], [...descriptor.variableReferences, ...descriptor.variableReferences], [{ ...descriptor.variableReferences[0], defaultValue: 5 }], [{ id: "unrelated", name: "其他", type: "number" }]]) {
    const changed = { ...files, "component.json": new TextEncoder().encode(JSON.stringify({ ...descriptor, variableReferences })) };
    await expect(readComponentBundle(exportProjectBinaryZip(changed))).rejects.toThrow("变量引用说明");
  }
});

it.each(["readingLog", "routeMap"] as const)("keeps %s when moving a menu button to another project's reading page", async action => {
  const { project, reader } = fixture();
  const component: WebLayoutComponent = { id: row.id, kind: "button", text: "回看", action,
    assetId: "", fit: "contain", desktop: row.desktop, mobile: null };
  const packed = await readComponentBundle(await exportComponentBundle(project, component, "menu", "回看", reader, ""));
  const destination = target();
  const imported = await prepareComponentImport(packed, destination, defaultComponentChoices(packed, destination), null,
    { name: "回看", sameName: "copy", insert: true, surface: "reading" });
  const reading = readWebPlayerAppearance(imported.previewProject)!.skin!.layout!.reading;
  expect(reading.components.some(button => button.action === action && button.text === "回看")).toBe(true);
});
