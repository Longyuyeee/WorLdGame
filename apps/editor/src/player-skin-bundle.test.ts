import {defaultWebPlayerScreens} from '@world-studio/project-domain';
import { captureWebReadingGroup } from "@world-studio/project-domain";
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { applyWebAssetSources, applyWebCredits, applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, exportProjectBinaryZip, importProjectBinaryZip, readWebAssetSources, readWebCredits, readWebPlayerAppearance, webPlayerSkinPreset } from "@world-studio/project-domain";
import { createBlobDigest, inspectUntrustedMedia, type BlobDigest } from "@world-studio/project-persistence";
import { mediaInspectionToJson } from "./media-inspection-client";
import { applySkinImportPlan, defaultSkinChoices, exportSkinBundle, exportSkinBundleWithCombination, prepareSkinImport, readSkinBundle, type SkinAssetChoice } from "./player-skin-bundle";
import { skinTakeBundleKey, type SkinComboRecipe } from "./skin-recipe-format";
import { defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkinImages, defaultWebPlayerSkinTemplate, webPlayerSkinReferences } from "@world-studio/project-domain";
import { exportPlayerSkinPreset, importPlayerSkinPreset } from "./player-skin-preset";
import { exportReadingTextPresetBundle, prepareReadingTextPresetImport, readReadingTextPresetBundle, readingBatchBundlePresetCandidates, readingBatchRecipeImportNames, readingBundleRequiredPresets, readingTextPresetImportNames } from "./reading-text-preset-bundle";
import { captureReadingBatchRecipe, readReadingBatchRecipes, resolveReadingBatchRecipe, writeReadingBatchRecipes, type ReadingBatchRecipe } from "./reading-batch-recipes";
import type { ReadingTextPreset } from "./reading-text-preset";
const png = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64"));
function fixture() {
  const font = new Uint8Array(readFileSync("assets/skin-demo/letter-demo.woff2"));
  const data = [{ assetId: "cover", kind: "cg" as const, displayName: "夜色窗体", mimeType: "image/png", bytes: png }, { assetId: "font", kind: "font" as const, displayName: "回信字体", mimeType: "font/woff2", bytes: font }];
  const blobs = new Map(data.map(row => [createBlobDigest(row.bytes), row.bytes]));
  const base = createProjectTemplate("原故事", "018f08d8-71a1-7bc2-a627-2f4a843ee150");
  const assets = data.map(row => ({ assetId: row.assetId, kind: row.kind, displayName: row.displayName, source: { mimeType: row.mimeType, digest: createBlobDigest(row.bytes), byteLength: row.bytes.length }, assetIndexMetadata: { inspection: mediaInspectionToJson(inspectUntrustedMedia(row.bytes, row.mimeType, row.kind)) } }));
  let project = { ...base, assets: { ...base.assets, assets } };
  const skin = webPlayerSkinPreset("letter"), appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, titleTagline: "不要带到另一部作品", coverAssetId: "cover", skin: { ...skin, reading: { ...skin.reading, windowAssetId: "cover" }, fonts: { ...skin.fonts, body: "asset:font" as const } } };
  project = applyWebPlayerAppearance(project, appearance) as typeof project;
  project = applyWebCredits(project, { schemaVersion: 1, studio: "原团队不会复制", website: "", copyright: "", entries: [], acknowledgements: "公开字体许可说明" }) as typeof project;
  project = applyWebAssetSources(project, { schemaVersion: 1, records: [{ assetId: "font", digest: createBlobDigest(font), sourceKind: "third-party", source: "字体来源", permission: "documented", evidence: "PRIVATE_EVIDENCE_FIXTURE", reviewedBy: "TEST_REVIEWER", reviewedOn: "2026-10-17", credit: "公开字体许可说明" }] }) as typeof project;
  return { project, appearance, reader: { read: async (id: BlobDigest) => blobs.get(id) ?? null } };
}
const target = () => createProjectTemplate("新的故事", "018f08d8-71a1-7bc2-a627-2f4a843ee151");

it("imports selected body presets into the library without changing the target reading appearance", async () => {
  const source = fixture();
  const presets: ReadingTextPreset[] = [
    { id: "readingfx_combined", name: "夜信", kind: "text", value: {
      reveal: { effect: "instant", interval: 40, duration: 200, phrases: [
        { id: "revealphrase_font", enabled: true, match: "all", parts: [{ text: "月光", value: { font: "asset:font", fontScale: 125 } }] },
      ] },
      textMotion: { effect: "shake", amplitude: 4, period: 1400, stagger: 80 },
    } },
    { id: "readingfx_motion", name: "轻颤", kind: "text", value: { textMotion: { effect: "shake", amplitude: 4, period: 1400, stagger: 80 } } },
  ];
  const bytes = await exportReadingTextPresetBundle(source.project, presets, source.reader);
  const bundle = await readReadingTextPresetBundle(bytes);
  expect(bundle.presets).toEqual(presets);
  expect(bundle.recipes).toEqual([]);
  expect(bundle.assets.map(asset => asset.assetId)).toEqual(["font"]);
  expect(bundle.records[0]).toMatchObject({ credit: "公开字体许可说明", evidence: "" });
  const existing: ReadingTextPreset = { ...presets[1]!, name: "夜信" };
  const skin = { ...webPlayerSkinPreset("letter"), readingObjects: { text: { reveal: { effect: "rise" as const, interval: 80, duration: 400 } } }, readingEffectPresets: [existing] };
  const project = applyWebPlayerAppearance(target(), { ...DEFAULT_WEB_PLAYER_APPEARANCE, titleTagline: "保留我的主菜单", skin });
  const names = readingTextPresetImportNames(presets, [existing]);
  expect(names).toMatchObject({ readingfx_combined: "夜信（2）", readingfx_motion: "轻颤" });
  await expect(prepareReadingTextPresetImport(bundle, project, { readingfx_combined: "夜信" }, {}, null)).rejects.toThrow("已使用");

  const motion = await prepareReadingTextPresetImport(bundle, project, { readingfx_motion: "轻颤" }, {}, null);
  expect(motion.inputs).toEqual([]);
  expect(motion.presets[0]).toMatchObject({ name: "轻颤", value: presets[1]!.value });
  expect(motion.presets[0]!.id).not.toBe(existing.id);
  const imported = await prepareReadingTextPresetImport(bundle, project, { readingfx_combined: "新夜信" }, defaultSkinChoices(bundle, project), null);
  expect(imported.inputs).toHaveLength(1);
  expect(imported.presets[0]?.value.reveal?.phrases?.[0]?.parts[0]?.value?.font).toBe(`asset:${imported.inputs[0]!.assetId}`);
  expect(imported.appearance.titleTagline).toBe("保留我的主菜单");
  expect(imported.appearance.skin?.readingObjects).toEqual(skin.readingObjects);
  expect(imported.appearance.skin?.readingEffectPresets).toEqual([existing, ...imported.presets]);
  expect(imported.previewProject.scripts).toEqual(project.scripts);

  const fallback = await prepareReadingTextPresetImport(bundle, target(), { readingfx_combined: "夜信" }, { font: { mode: "fallback" } }, null);
  expect(fallback.inputs).toHaveLength(0);
  expect(fallback.appearance.skin?.libraryOnly).toBe("native");
  expect(fallback.presets[0]?.value.reveal?.phrases?.[0]?.parts[0]?.value?.font).toBe("sans");
  const skinBytes = await exportSkinBundle(source.project, source.appearance, "完整皮肤", source.reader, "", false);
  await expect(readReadingTextPresetBundle(skinBytes)).rejects.toThrow("正文效果预设包");
  await expect(readSkinBundle(bytes)).rejects.toThrow("skin.json");
});

it("moves a batch recipe and its precise parameter picks with remapped presets and verified fonts", async () => {
  const source = fixture();
  const presets: ReadingTextPreset[] = [
    { id: "readingfx_reveal_recipe", name: "夜信", kind: "text", value: {
      reveal: { effect: "fade", interval: 95, duration: 390, phrases: [
        { id: "revealphrase_font", enabled: true, match: "all", parts: [{ text: "月光", value: { font: "asset:font" } }] },
      ] },
    } },
    { id: "readingfx_motion_recipe", name: "轻颤", kind: "text", value: {
      textMotion: { effect: "shake", amplitude: 4, period: 1400, stagger: 80 },
    } },
  ];
  const recipe: ReadingBatchRecipe = {
    id: "rbr_night", name: "港口夜景", sources: { reveal: presets[0]!.id, textMotion: presets[1]!.id },
    operations: { textMotion: "replace" }, textParameters: { reveal: ["interval"] },
  };
  await expect(exportReadingTextPresetBundle(source.project, [presets[1]!], source.reader, { recipes: [recipe] })).rejects.toThrow("不完整");
  const bundle = await readReadingTextPresetBundle(await exportReadingTextPresetBundle(source.project, presets, source.reader, { recipes: [recipe] }));
  expect(bundle.recipes).toEqual([recipe]);

  const sameName = { ...recipe, sources: { textMotion: presets[1]!.id }, textParameters: {} };
  const project = writeReadingBatchRecipes(target(), [sameName]);
  const names = readingBatchRecipeImportNames(bundle.recipes, readReadingBatchRecipes(project));
  expect(names).toEqual({ rbr_night: "港口夜景（2）" });
  const fonts = defaultSkinChoices(bundle, project);
  await expect(prepareReadingTextPresetImport(bundle, project, { readingfx_motion_recipe: "轻颤" }, fonts, null, { recipeNames: names }))
    .rejects.toThrow("不完整");
  const onlyPreset = await prepareReadingTextPresetImport(bundle, project, { readingfx_motion_recipe: "轻颤" }, fonts, null);
  expect(onlyPreset.recipes).toEqual([]);
  expect(readReadingBatchRecipes(onlyPreset.previewProject)).toEqual([sameName]);

  const plan = await prepareReadingTextPresetImport(bundle, project, { readingfx_reveal_recipe: "回信", readingfx_motion_recipe: "远岸轻颤" },
    fonts, null, { recipeNames: names });
  expect(plan.inputs).toHaveLength(1);
  expect(plan.presets[0]?.value.reveal?.phrases?.[0]?.parts[0]?.value?.font).toBe(`asset:${plan.inputs[0]!.assetId}`);
  const [imported] = plan.recipes;
  expect(imported).toMatchObject({
    name: "港口夜景（2）", sources: { reveal: plan.presets[0]?.id, textMotion: plan.presets[1]?.id },
    operations: recipe.operations, textParameters: recipe.textParameters,
  });
  expect(imported!.id).not.toBe(recipe.id);
  expect(resolveReadingBatchRecipe(plan.presets, imported!)).toMatchObject({ skipped: [], textParameters: { reveal: ["interval"] } });
  const withAssets = { ...project, assets: plan.previewProject.assets };
  expect(readReadingBatchRecipes(applySkinImportPlan(withAssets, plan))).toEqual([sameName, imported]);
  const changed = writeReadingBatchRecipes(withAssets, [{ ...sameName, name: "作者刚刚改名" }]);
  expect(() => applySkinImportPlan(changed, plan)).toThrow("方案库已变化");
});

it("can bind a batch recipe to compatible existing presets without importing their package fonts or adding duplicates", async () => {
  const source = fixture();
  const reveal: ReadingTextPreset = { id: "readingfx_package_reveal", name: "来信", kind: "text", value: {
    reveal: { effect: "fade", interval: 95, duration: 390, phrases: [
      { id: "revealphrase_font", enabled: true, match: "all", parts: [{ text: "月光", value: { font: "asset:font" } }] },
    ] },
  } };
  const motion: ReadingTextPreset = { id: "readingfx_package_motion", name: "轻颤", kind: "text", value: {
    textMotion: { effect: "shake", amplitude: 4, period: 1400, stagger: 80 },
  } };
  const recipe: ReadingBatchRecipe = {
    id: "rbr_package", name: "夜景旁白", sources: { reveal: reveal.id, textMotion: motion.id },
    operations: { textMotion: "replace" }, textParameters: { reveal: ["interval"] },
  };
  const bundle = await readReadingTextPresetBundle(await exportReadingTextPresetBundle(
    source.project, [reveal, motion], source.reader, { recipes: [recipe] },
  ));
  const existingReveal: ReadingTextPreset = { id: "readingfx_local_reveal", name: "本作出字", kind: "text", value: {
    reveal: { effect: "rise", interval: 57, duration: 400 },
  } };
  const instant: ReadingTextPreset = { id: "readingfx_local_instant", name: "立即", kind: "text", value: {
    reveal: { effect: "instant", interval: 40, duration: 220 },
  } };
  const existingMotion: ReadingTextPreset = { ...motion, id: "readingfx_local_motion", name: "本作轻颤" };
  const library = [instant, existingReveal, existingMotion];
  const appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...webPlayerSkinPreset("letter"), readingEffectPresets: library } };
  const project = applyWebPlayerAppearance(target(), appearance);
  const recipeNames = { [recipe.id]: recipe.name };
  expect(bundle.assets).toHaveLength(1);
  expect(readingBatchBundlePresetCandidates(library, reveal.id, [recipe])).toEqual([existingReveal]);
  await expect(prepareReadingTextPresetImport(bundle, project, { [motion.id]: motion.name }, {}, null, {
    recipeNames, reuse: { [reveal.id]: instant.id },
  })).rejects.toThrow("不再满足方案");

  const mixed = await prepareReadingTextPresetImport(bundle, project, { [motion.id]: "包内轻颤" }, {}, null, {
    recipeNames, reuse: { [reveal.id]: existingReveal.id },
  });
  expect(mixed.inputs).toEqual([]);
  expect(mixed.presets).toHaveLength(1);
  expect(mixed.recipes[0]?.sources).toEqual({ reveal: existingReveal.id, textMotion: mixed.presets[0]!.id });

  const local = await prepareReadingTextPresetImport(bundle, project, {}, {}, null, {
    recipeNames, reuse: { [reveal.id]: existingReveal.id, [motion.id]: existingMotion.id },
  });
  expect(local.inputs).toEqual([]);
  expect(local.presets).toEqual([]);
  expect(local.reusedPresets).toEqual([existingReveal, existingMotion]);
  const next = applySkinImportPlan(project, local);
  expect(next.assets).toEqual(project.assets);
  expect(readWebPlayerAppearance(next)).toEqual(readWebPlayerAppearance(project));
  expect(readReadingBatchRecipes(next)).toEqual(local.recipes);
  expect(resolveReadingBatchRecipe(library, local.recipes[0]!)).toMatchObject({
    text: { reveal: { interval: 57 }, textMotion: existingMotion.value.textMotion }, textParameters: { reveal: ["interval"] },
  });
});

it("carries a device-only batch recipe through a portable bundle with the fonts and bindings for both devices", async () => {
  const source = fixture();
  const desktop: ReadingTextPreset = { id: "readingfx_desktop", name: "桌面快读", kind: "text",
    value: { reveal: { effect: "rise", interval: 33, duration: 300 } } };
  const mobile: ReadingTextPreset = { id: "readingfx_mobile", name: "手机慢读", kind: "text", value: {
    reveal: { effect: "fade", interval: 135, duration: 400, phrases: [
      { id: "revealphrase_font", enabled: true, match: "all", parts: [{ text: "月光", value: { font: "asset:font" } }] },
    ] },
  } };
  const recipe: ReadingBatchRecipe = {
    id: "rbr_two_devices", name: "分端出字", sources: {}, operations: {}, textParameters: {},
    devices: {
      desktop: { sources: { reveal: desktop.id }, operations: {}, textParameters: { reveal: ["interval"] } },
      mobile: { sources: { reveal: mobile.id }, operations: { reveal: "replace" }, textParameters: {} },
    },
  };
  expect(readingBundleRequiredPresets([recipe])).toEqual(new Set([desktop.id, mobile.id]));
  await expect(exportReadingTextPresetBundle(source.project, [desktop], source.reader, { recipes: [recipe] })).rejects.toThrow("不完整");
  const bytes = await exportReadingTextPresetBundle(source.project, [desktop, mobile], source.reader, { recipes: [recipe] });
  const files = importProjectBinaryZip(bytes);
  const descriptor = JSON.parse(new TextDecoder().decode(files["reading-batch-recipes.json"]));
  expect(descriptor.version).toBe(2);
  const bundle = await readReadingTextPresetBundle(bytes);
  expect(bundle.recipes).toEqual([recipe]);
  files["reading-batch-recipes.json"] = new TextEncoder().encode(JSON.stringify({ ...descriptor, version: 1 }));
  await expect(readReadingTextPresetBundle(exportProjectBinaryZip(files))).rejects.toThrow("格式无效");

  const existing: ReadingTextPreset = { id: "readingfx_local_desktop", name: "本作桌面速度", kind: "text",
    value: { reveal: { effect: "fade", interval: 42, duration: 300 } } };
  const instant: ReadingTextPreset = { ...existing, id: "readingfx_local_instant", value: {
    reveal: { effect: "instant", interval: 40, duration: 300 },
  } };
  const project = applyWebPlayerAppearance(target(), { ...DEFAULT_WEB_PLAYER_APPEARANCE,
    skin: { ...webPlayerSkinPreset("letter"), readingEffectPresets: [existing, instant] } });
  expect(readingBatchBundlePresetCandidates([existing, instant], desktop.id, [recipe])).toEqual([existing]);
  const plan = await prepareReadingTextPresetImport(bundle, project, { [mobile.id]: "目标手机字体" },
    defaultSkinChoices(bundle, project), null, { recipeNames: { [recipe.id]: recipe.name }, reuse: { [desktop.id]: existing.id } });
  expect(plan.inputs).toHaveLength(1);
  const [imported] = plan.recipes;
  expect(imported?.devices?.desktop?.sources).toEqual({ reveal: existing.id });
  expect(imported?.devices?.mobile?.sources).toEqual({ reveal: plan.presets[0]!.id });
  const resolved = resolveReadingBatchRecipe([...plan.presets, existing], imported!);
  expect(resolved).toMatchObject({
    issues: [], hasEffects: true, deviceTextParameters: { "desktop:text:reveal": ["interval"] },
  });
  expect(resolved.text).toBeUndefined();
  expect(resolved.deviceEdits).toEqual([
    { device: "desktop", part: "text:reveal", value: existing.value.reveal },
    { device: "mobile", part: "text:reveal", value: plan.presets[0]!.value.reveal },
  ]);
  expect(plan.presets[0]?.value.reveal?.phrases?.[0]?.parts[0]?.value?.font).toBe(`asset:${plan.inputs[0]!.assetId}`);
  expect(captureReadingBatchRecipe({}, { operations: {}, textParameters: {} }, {
    layers: imported!.devices!,
    edits: resolved.deviceEdits.filter(edit => edit.device === "desktop"),
    fields: resolved.deviceTextParameters,
  })).toEqual({ sources: {}, operations: {}, textParameters: {},
    devices: { desktop: imported!.devices!.desktop } });
});

it("requires a new preview when a checked story scope changes", () => {
  const project = target();
  const sceneId = project.manifest.entrySceneId;
  const script = project.scripts[sceneId]!;
  const plan = {
    appearance: DEFAULT_WEB_PLAYER_APPEARANCE, records: [], publicCredits: "",
    baseReadingScenes: { [sceneId]: JSON.stringify(script) },
  };

  expect(applySkinImportPlan(project, plan).scripts).toBe(project.scripts);
  const edited = { ...project, scripts: { ...project.scripts, [sceneId]: { ...script, statements: [] } } };
  expect(() => applySkinImportPlan(edited, plan)).toThrow("取用对象所在的场景已有变化");
});
it("moves a combination with its original verified resources and only public attribution", async () => {
  const f = fixture();
  const original = await readSkinBundle(await exportSkinBundle(f.project, f.appearance, "原风格", f.reader, "公开鸣谢", true));
  const bundleKey = skinTakeBundleKey(original);
  const recipe: SkinComboRecipe = { id: "shared", name: "工作室组合", bundleKey, groups: [{
    id: "line", name: "开场对白", bundleKey, targetProjectId: "original", kind: "line", context: "", sourceId: "", includeCredits: true,
    location: { id: "first", label: "等一封信", sceneId: "entry", sceneName: "港口" },
    assets: [{ sourceId: "font", mode: "manual" }],
    targets: [{ id: "dialogue", label: "对白窗体", role: "dialogue", settings: { sourceId: "", keep: false, excluded: ["style.radius"], device: "both" } }],
  }] };
  const restored = await readSkinBundle(await exportSkinBundleWithCombination(original, recipe));
  expect(restored.combinations).toEqual([recipe]);
  expect(skinTakeBundleKey(restored)).toBe(bundleKey);
  expect(restored.assets).toEqual(original.assets);
  expect(restored.blobs).toEqual(original.blobs);
  expect(restored.publicCredits).toBe("公开鸣谢");
  expect(restored.records.find(row => row.assetId === "font")).toMatchObject({ credit: "公开字体许可说明", evidence: "", reviewedBy: "" });
  await expect(exportSkinBundleWithCombination(original, { ...recipe, bundleKey: "different-bundle" })).rejects.toThrow(/与风格包来源不一致/u);
});
it("carries a font used only by a reading viewport rule and remaps it when applied in another project", async () => {
  const f = fixture(), skin = f.appearance.skin;
  const appearance = { ...f.appearance, coverAssetId: "", skin: {
    ...skin, reading: { ...skin.reading, windowAssetId: "" }, fonts: { ...skin.fonts, body: "sans" as const },
    readingViewportRules: [{
      id: "viewport_phone", name: "手机字体", range: { minWidth: null, maxWidth: 620, minHeight: null, maxHeight: null },
      patch: { "name.font": "asset:font", "toolbar.gap": 8, "layout.primary.height": 48 },
    }],
  } };
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "画幅样式", f.reader, "", false));
  expect(bundle.assets.map(asset => asset.assetId)).toEqual(["font"]);
  const project = target();
  const plan = await prepareSkinImport(bundle, project, defaultSkinChoices(bundle, project), null);
  const rule = plan.appearance.skin!.readingViewportRules![0]!;
  expect(rule.patch["name.font"]).toMatch(/^asset:skin_/u);
  expect(rule.patch["toolbar.gap"]).toBe(8);
  expect(rule.patch["layout.primary.height"]).toBe(48);
  expect(rule.range).toEqual(appearance.skin.readingViewportRules[0]!.range);
});
it('transports native content-only labels and icon resources through presets, portable remapping and missing-asset fallbacks',async()=>{
 const f=fixture(),screens={...defaultWebPlayerScreens(),objectStyles:[{id:'native_content',name:'图文按钮',part:'button' as const,common:{normal:{font:'asset:font' as const}},content:{mode:'custom' as const,text:'启程',prefix:'前往 ',iconAssetId:'cover',iconOnly:true,iconSize:28},mobileContent:{mode:'native' as const,iconAssetId:''}}]},appearance={...f.appearance,coverAssetId:'',skin:{...f.appearance.skin,reading:{...f.appearance.skin.reading,windowAssetId:''},fonts:{...f.appearance.skin.fonts,body:'sans' as const},screens}};
 expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project,appearance,'内容'),f.project,appearance).appearance.skin!.screens!.objectStyles).toEqual(screens.objectStyles);const bundle=await readSkinBundle(await exportSkinBundle(f.project,appearance,'内容',f.reader,'',false)),plan=await prepareSkinImport(bundle,target(),defaultSkinChoices(bundle,target()),null),style=plan.appearance.skin!.screens!.objectStyles![0]!;expect(plan.inputs).toHaveLength(2);expect(style.content).toMatchObject({text:'启程',prefix:'前往 ',iconOnly:true,iconSize:28});expect(style.content!.iconAssetId).toBeTruthy();expect(style.content!.iconAssetId).not.toBe('cover');expect(style.mobileContent).toEqual({mode:'native',iconAssetId:''});const fallback=await prepareSkinImport(bundle,target(),{cover:{mode:'fallback'},font:{mode:'fallback'}},null);expect(fallback.inputs).toHaveLength(0);expect(fallback.appearance.skin!.screens!.objectStyles![0]!.content).toMatchObject({iconAssetId:'',text:'启程',iconOnly:true});
});
it('carries unplaced native object styles with real font/image resources, portable remapping and explicit fallbacks',async()=>{
 const f=fixture(),screens={...defaultWebPlayerScreens(),objectStyles:[{id:'native_style_1',name:'信纸卡片',part:'card' as const,common:{normal:{imageAssetId:'cover',font:'asset:font' as const,frame:{enabled:true,top:0,right:0,bottom:0,left:0}},hover:{background:'#aabbcc'}},mobile:{normal:{fontSize:18}},layout:{gap:16,marginBlock:6,columnGap:22,paddingTop:18,marginLeft:-4,direction:'column' as const,textWrap:'wrap' as const,order:-3,visibility:'hidden' as const},mobileLayout:{gap:10,rowGap:7,paddingTop:6,direction:'row' as const,order:2,visibility:'visible' as const}}]},appearance={...f.appearance,coverAssetId:'',skin:{...f.appearance.skin,reading:{...f.appearance.skin.reading,windowAssetId:''},fonts:{...f.appearance.skin.fonts,body:'sans' as const},screens}};
 expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project,appearance,'原生样式'),f.project,appearance).appearance.skin?.screens?.objectStyles).toEqual(screens.objectStyles);
 const bundle=await readSkinBundle(await exportSkinBundle(f.project,appearance,'原生样式',f.reader,'',false)),plan=await prepareSkinImport(bundle,target(),defaultSkinChoices(bundle,target()),null),style=plan.appearance.skin!.screens!.objectStyles![0]!;
 expect(plan.inputs).toHaveLength(2);expect(style.common!.normal!.font).toMatch(/^asset:/u);expect(style.common!.normal!.font).not.toBe('asset:font');expect(style.common!.normal!.imageAssetId).toBeTruthy();expect(style.common!.normal!.imageAssetId).not.toBe('cover');expect(style.layout).toEqual(screens.objectStyles[0]!.layout);expect(style.mobileLayout).toEqual(screens.objectStyles[0]!.mobileLayout);
 const fallback=await prepareSkinImport(bundle,target(),{cover:{mode:'fallback'},font:{mode:'fallback'}},null);expect(fallback.inputs).toHaveLength(0);expect(fallback.appearance.skin!.screens!.objectStyles![0]!.common!.normal).toMatchObject({font:'inherit',imageAssetId:''});
});
it("carries native reading styles and unplaced reading presets through configuration and portable resource mapping", async () => {
  const f = fixture(), object = { appearance: { normal: { font: "asset:font" as const, imageAssetId: "cover" }, pressed: { imageAssetId: "" } }, entrance: "rise" as const, duration: 650, distance: 36, stagger: { enabled: true, delay: 160, order: "reverse" as const }, typography: { stroke: { width: .8, color: "#112233" } } };
  const appearance = { ...f.appearance, coverAssetId: "", skin: { ...f.appearance.skin, fonts: { ...f.appearance.skin.fonts, body: "sans" as const }, reading: { ...f.appearance.skin.reading, windowAssetId: "" }, readingObjects: { choice: object, text: { appearance: { normal: { font: "asset:font" as const } }, reveal: { effect: "fade" as const, interval: 60, duration: 300 }, typography: { shadow: { x: 0, y: 2, blur: 8, color: "#123456", opacity: 70 } } } }, readingObjectPresets: [{ id: "reading_saved", name: "我的选项", target: "choice" as const, object: structuredClone(object) }] } };
  expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project, appearance, "阅读对象"), f.project, appearance).appearance.skin?.readingObjects?.choice).toEqual(object);
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "阅读对象", f.reader, "", false)), plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  expect(plan.appearance.skin?.readingObjects?.text).toMatchObject({ reveal: { effect: "fade", interval: 60, duration: 300 }, typography: { shadow: { blur: 8 } }, appearance: { normal: { font: expect.stringMatching(/^asset:/u) } } });
  expect(plan.appearance.skin?.readingObjects?.choice?.stagger).toEqual({ enabled: true, delay: 160, order: "reverse" });
  expect(plan.inputs).toHaveLength(2); expect(plan.appearance.skin?.readingObjects?.choice).toMatchObject({ entrance: "rise", duration: 650, distance: 36, appearance: { normal: { font: expect.stringMatching(/^asset:/u), imageAssetId: expect.any(String) } } });
  expect(plan.appearance.skin?.readingObjectPresets?.[0]?.object).toEqual(plan.appearance.skin?.readingObjects?.choice); expect(plan.previewProject.scripts).toEqual(target().scripts);
  const fallback = await prepareSkinImport(bundle, target(), { cover: { mode: "fallback" }, font: { mode: "fallback" } }, null);
  expect(fallback.inputs).toHaveLength(0); expect(fallback.appearance.skin?.readingObjectPresets?.[0]?.object.appearance?.normal).toMatchObject({ font: "sans", imageAssetId: "" });
});
it("maps fonts and all state textures stored only in component templates through bundles and explicit fallbacks", async () => {
  const f = fixture(), template = { id: "component_1", name: "字体与底图", surface: "title" as const, component: { id: "layout_1", kind: "button" as const, text: "开始", action: "start" as const, assetId: "", fit: "contain" as const, desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { font: "asset:font" as const, imageAssetId: "cover", frame: { enabled: true, top: 0, right: 0, bottom: 0, left: 0 } }, hover: { imageAssetId: "cover" }, pressed: { imageAssetId: "" } } } };
  const appearance = { ...f.appearance, coverAssetId: "", skin: { ...f.appearance.skin, fonts: { ...f.appearance.skin.fonts, body: "sans" as const }, reading: { ...f.appearance.skin.reading, windowAssetId: "" }, componentTemplates: [template] } };
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "组件素材", f.reader, "", false)), plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  expect(plan.inputs).toHaveLength(2); expect(plan.appearance.skin?.componentTemplates?.[0]?.component.appearance?.normal?.font).toMatch(/^asset:/u);
  const fallback = await prepareSkinImport(bundle, target(), { cover: { mode: "fallback" }, font: { mode: "fallback" } }, null);
  expect(fallback.inputs).toHaveLength(0); expect(fallback.appearance.skin?.componentTemplates?.[0]?.component.appearance).toMatchObject({ normal: { font: "sans", imageAssetId: "" }, hover: { imageAssetId: "" }, pressed: { imageAssetId: "" } });
});
it("carries unplaced component-template images through configuration, portable files and explicit image fallback", async () => {
  const f = fixture(), base = defaultWebPlayerLayout().title;
  const template = { id: "component_1", name: "可复用图片", surface: "title" as const, component: { id: "layout_1", kind: "image" as const, text: "模板中的图片", action: "preferences" as const, assetId: "cover", fit: "contain" as const, desktop: base.desktop.primary, mobile: null, appearance: { normal: { radius: 18 } } } };
  const appearance = { ...f.appearance, coverAssetId: "", skin: { ...f.appearance.skin, reading: { ...f.appearance.skin.reading, windowAssetId: "" }, componentTemplates: [template] } };
  const config = exportPlayerSkinPreset(f.project, appearance, "模板库");
  expect(importPlayerSkinPreset(config, f.project, appearance).appearance.skin?.componentTemplates?.[0]).toEqual(template);
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "模板库", f.reader, "", false));
  const plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  expect(plan.appearance.skin?.componentTemplates?.[0]?.component).toMatchObject({ assetId: expect.any(String), appearance: { normal: { radius: 18 } } }); expect(plan.inputs).toHaveLength(2);
  const fallback = await prepareSkinImport(bundle, target(), { ...defaultSkinChoices(bundle, target()), cover: { mode: "fallback" } }, null);
  expect(fallback.appearance.skin?.componentTemplates?.[0]?.component.assetId).toBe(""); expect(fallback.inputs).toHaveLength(1); expect(fallback.previewProject.scripts).toEqual(target().scripts);
});
it("carries image-only component references and bounded action layouts through a portable bundle and explicit fallback", async () => {
  const f = fixture(), layout = defaultWebPlayerLayout(), appearance = { ...f.appearance, coverAssetId: "", skin: { ...f.appearance.skin, reading: { ...f.appearance.skin.reading, windowAssetId: "" }, layout: { ...layout, title: { ...layout.title, enabled: true, components: [{ id: "layout_image", kind: "image" as const, text: "Layout image", action: "preferences" as const, assetId: "cover", fit: "contain" as const, desktop: layout.title.desktop.primary, mobile: null }] } } } };
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "布局", f.reader, "", false));
  const plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  expect(plan.appearance.skin?.layout?.title.components[0]?.assetId).toBeTruthy(); expect(plan.inputs).toHaveLength(2);
  const fallback = await prepareSkinImport(bundle, target(), { ...defaultSkinChoices(bundle, target()), cover: { mode: "fallback" } }, null);
  expect(fallback.appearance.skin?.layout?.title.components[0]?.assetId).toBe(""); expect(fallback.inputs).toHaveLength(1); expect(fallback.previewProject.scripts).toEqual(target().scripts);
});
it("requires explicit portrait-role mapping, prunes unused portrait-only files and never copies characters", async () => {
  const f = fixture(), template = defaultWebPlayerSkinTemplate(), project = { ...f.project, characters: { ...f.project.characters, characters: [{ id: "source_hero", displayName: "同名" }] } };
  const appearance = { ...f.appearance, coverAssetId: "", skin: { ...f.appearance.skin, reading: { ...f.appearance.skin.reading, windowAssetId: "" }, template: { ...template, portrait: { ...template.portrait, enabled: true, bindings: [{ characterId: "source_hero", characterName: "同名", assetId: "cover" }] } } } };
  const b = await readSkinBundle(await exportSkinBundle(project, appearance, "角色模板", f.reader, "", false));
  const p = { ...target(), characters: { schemaVersion: 1 as const, characters: [{ id: "target_hero", displayName: "同名" }] } }, choices = defaultSkinChoices(b, p);
  await expect(prepareSkinImport(b, p, choices, null)).rejects.toThrow("明确选择");
  const plan = await prepareSkinImport(b, p, choices, null, undefined, { source_hero: "target_hero" });
  expect(plan.previewProject.characters).toEqual(p.characters); expect(plan.previewProject.scripts).toEqual(p.scripts);
  expect(plan.appearance.skin?.template?.portrait.bindings[0]).toMatchObject({ characterId: "target_hero" }); expect(plan.inputs).toHaveLength(2);
  const skipped = await prepareSkinImport(b, p, choices, null, undefined, { source_hero: "" }); expect(skipped.inputs).toHaveLength(1); expect(skipped.appearance.skin?.template?.portrait.bindings).toEqual([]);
  const fallback = await prepareSkinImport(b, p, { ...choices, cover: { mode: "fallback" } }, null); expect(fallback.inputs).toHaveLength(1); expect(fallback.appearance.skin?.template?.portrait.bindings).toEqual([]);
  await expect(prepareSkinImport(b, p, choices, null, undefined, { source_hero: "unknown" })).rejects.toThrow("角色已变化");
  const templateWithTwo = { ...b.appearance.skin.template!, portrait: { ...b.appearance.skin.template!.portrait, bindings: [...b.appearance.skin.template!.portrait.bindings, { characterId: "source_two", characterName: "第二人", assetId: "cover" }] } };
  await expect(prepareSkinImport({ ...b, appearance: { ...b.appearance, skin: { ...b.appearance.skin, template: templateWithTwo } } }, p, choices, null, undefined, { source_hero: "target_hero", source_two: "target_hero" })).rejects.toThrow("同一角色");
});
it("retains hidden-device assets and visibility during portable bundle reuse", async () => {
  const f = fixture(), layout = defaultWebPlayerLayout();
  const appearance = { ...f.appearance, skin: { ...f.appearance.skin, layout: { ...layout, title: { ...layout.title, enabled: true, components: [{ id: "layout_device", kind: "image" as const, text: "Desktop image", action: "preferences" as const, assetId: "cover", fit: "contain" as const, visibility: "desktop" as const, desktop: layout.title.desktop.primary, mobile: null }] } } } };
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "Visibility", f.reader, "", false));
  const plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  expect(plan.appearance.skin?.layout?.title.components[0]).toMatchObject({ visibility: "desktop", assetId: expect.any(String) }); expect(plan.inputs).toHaveLength(2); expect(plan.previewProject.scripts).toEqual(target().scripts);
});
it("carries image bytes referenced only by optional panels and remaps every page without copying plot", async () => {
  const f = fixture(), layout = defaultWebPlayerLayout();
  const component = { id: "layout_panel", kind: "image" as const, text: "Panel art", action: "resume" as const, assetId: "cover", fit: "contain" as const, visibility: "desktop" as const, desktop: defaultWebPageLayout("menu").desktop.primary, mobile: null };
  const appearance = { ...f.appearance, coverAssetId: "", skin: { ...f.appearance.skin, reading: { ...f.appearance.skin.reading, windowAssetId: "" }, layout: { ...layout, ...Object.fromEntries((["menu", "save", "history", "preferences", "credits", "ending", "additional", "gallery", "music", "replay", "endings"] as const).map(surface => [surface, { ...defaultWebPageLayout(surface), enabled: true, components: [component] }])) } } };
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "Panels", f.reader, "", false));
  const plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  for (const surface of ["menu", "save", "history", "preferences", "credits", "ending", "additional", "gallery", "music", "replay", "endings"] as const) expect(plan.appearance.skin?.layout?.[surface]?.components[0]).toMatchObject({ visibility: "desktop", assetId: expect.any(String) });
  expect(plan.inputs).toHaveLength(2); expect(plan.previewProject.scripts).toEqual(target().scripts);
  const fallback = await prepareSkinImport(bundle, target(), { ...defaultSkinChoices(bundle, target()), cover: { mode: "fallback" } }, null);
  for (const surface of ["menu", "save", "history", "preferences", "credits", "ending", "additional", "gallery", "music", "replay", "endings"] as const) expect(fallback.appearance.skin?.layout?.[surface]?.components[0]?.assetId).toBe("");
  expect(fallback.inputs).toHaveLength(1);
});
it("carries more than eight independent image references through JSON, ZIP, remapping and missing-image fallback", async () => {
  const f = fixture(), empty = defaultWebPlayerSkinImages(), extra = Array.from({ length: 13 }, (_, i) => ({ ...f.project.assets.assets[0]!, assetId: `image_${i}` }));
  const images = { backgrounds: Object.fromEntries(Object.entries(empty.backgrounds).map(([surface, row], i) => [surface, { ...row, assetId: `image_${i}` }])) as typeof empty.backgrounds, buttons: { normal: "image_9", hover: "image_10", pressed: "image_11", disabled: "image_12" } };
  const project = { ...f.project, assets: { ...f.project.assets, assets: [...f.project.assets.assets, ...extra] } }, appearance = { ...f.appearance, skin: { ...f.appearance.skin, images } };
  const text = exportPlayerSkinPreset(project, appearance, "全页模板"), missing = importPlayerSkinPreset(text, target(), DEFAULT_WEB_PLAYER_APPEARANCE);
  expect(missing.missing).toHaveLength(15); expect(missing.appearance.skin?.images?.buttons.pressed).toMatch(/^missing_skin_/u);
  const bytes = await exportSkinBundle(project, appearance, "全页模板", f.reader, "", false), b = await readSkinBundle(bytes);
  expect(b.assets).toHaveLength(15); expect(b.blobs.size).toBe(2);
  const p = target(), plan = await prepareSkinImport(b, p, defaultSkinChoices(b, p), null);
  expect(plan.inputs).toHaveLength(2); expect(webPlayerSkinReferences(plan.appearance.skin!)).toHaveLength(2);
  expect(plan.appearance.skin?.images?.backgrounds.save.assetId).toBe(plan.appearance.skin?.images?.buttons.normal);
  const remapped = importPlayerSkinPreset(text, plan.previewProject, DEFAULT_WEB_PLAYER_APPEARANCE); expect(remapped.missing).toEqual([]);
  expect(remapped.appearance.skin?.images).toEqual(plan.appearance.skin?.images);
  const choices = { ...defaultSkinChoices(b, p), image_11: { mode: "fallback" } as const };
  const fallback = await prepareSkinImport(b, p, choices, null); expect(fallback.appearance.skin?.images?.buttons.pressed).toBe(""); expect(fallback.appearance.skin?.images?.buttons.normal).not.toBe("");
});
async function bundle(privateSources = false) { const f = fixture(); return readSkinBundle(await exportSkinBundle(f.project, f.appearance, "来信皮肤", f.reader, "公开字体许可说明", privateSources)); }
it('rejects JSON asset kinds disguised as single element arrays before preparing any import', async () => {
  const f = fixture(), bytes = await exportSkinBundle(f.project, f.appearance, '类型校验', f.reader, '', false);
  for (const invalid of [['cg'], ['font'], { toString: 'cg' }]) {
    const files = importProjectBinaryZip(bytes), descriptor = JSON.parse(new TextDecoder().decode(files['skin.json']));
    descriptor.assets[0].kind = invalid; files['skin.json'] = new TextEncoder().encode(JSON.stringify(descriptor));
    await expect(readSkinBundle(exportProjectBinaryZip(files))).rejects.toThrow();
  }
  expect(f.project.assets.assets.map(row => row.kind)).toEqual(['cg', 'font']);
});
it("round-trips only referenced bytes, preserves the target plot/title, and keeps provenance private and pending", async () => {
  const b = await bundle(true), p = target(), plan = await prepareSkinImport(b, p, defaultSkinChoices(b, p), null);
  expect(plan.inputs).toHaveLength(2); expect(plan.previewProject.scripts).toEqual(p.scripts); expect(plan.previewProject.manifest.title).toBe("新的故事");
  expect(readWebPlayerAppearance(plan.previewProject)?.titleTagline).toBe("");
  expect(readWebCredits(plan.previewProject).studio).toBe(""); expect(readWebCredits(plan.previewProject).acknowledgements).toBe("公开字体许可说明");
  expect(readWebAssetSources(plan.previewProject).records.find(row => row.evidence)).toMatchObject({ permission: "pending", evidence: "PRIVATE_EVIDENCE_FIXTURE" });
  expect(plan.mappings.get("cover")).not.toBe("cover");
  expect(await plan.reader.read(plan.inputs[0]!.bytes ? createBlobDigest(plan.inputs[0]!.bytes) : "invalid" as BlobDigest)).toBeTruthy();
  expect(p.assets.assets).toHaveLength(0);
});
it("excludes internal evidence/reviewer data by default and verifies every exported source", async () => {
  const b = await bundle(); expect(JSON.stringify(b.records)).not.toContain("PRIVATE_EVIDENCE"); expect(JSON.stringify(b.records)).not.toContain("TEST_REVIEWER");
  const f = fixture(); await expect(exportSkinBundle(f.project, f.appearance, "bad", { read: async () => null }, "", false)).rejects.toThrow("缺失或损坏");
});
it("never treats a colliding ID as the same file and reuses exact content across IDs", async () => {
  const b = await bundle(), p = target();
  const f = fixture(), existing = { ...f.project.assets.assets[1]!, assetId: "renamed_font" };
  const collision = { ...f.project.assets.assets[0]!, assetId: "font" };
  const project = { ...p, assets: { ...p.assets, assets: [existing, collision] } };
  const choices = defaultSkinChoices(b, project); expect(choices.font).toEqual({ mode: "existing", assetId: "renamed_font" });
  const plan = await prepareSkinImport(b, project, choices, f.reader); expect(plan.mappings.get("font")).toBe("renamed_font");
  expect(plan.inputs).toHaveLength(0); expect(plan.previewProject.assets.assets).toEqual(project.assets.assets);
});
it("repairs missing members with a chosen file or explicit readable fallback without mutating the project", async () => {
  const f = fixture(), bytes = await exportSkinBundle(f.project, f.appearance, "missing", f.reader, "", false), files = importProjectBinaryZip(bytes);
  for (const key of Object.keys(files)) if (key.startsWith("blobs/")) delete files[key];
  const b = await readSkinBundle(exportProjectBinaryZip(files)), p = target();
  await expect(prepareSkinImport(b, p, defaultSkinChoices(b, p), null)).rejects.toThrow("请为");
  const fallback = Object.fromEntries(b.assets.map(a => [a.assetId, { mode: "fallback" } as const]));
  const plan = await prepareSkinImport(b, p, fallback, null); expect(plan.inputs).toHaveLength(0); expect(readWebPlayerAppearance(plan.previewProject)?.skin?.fonts.body).toBe("sans");
  const repaired: Record<string, SkinAssetChoice> = { ...fallback, cover: { mode: "file", bytes: png, mimeType: "image/png", name: "repair.png" } };
  expect((await prepareSkinImport(b, p, repaired, null)).inputs).toHaveLength(1); expect(p.assets.assets).toHaveLength(0);
});
it("rejects undeclared, corrupt, oversized or executable bundle data before any publication", async () => {
  const f = fixture(), bytes = await exportSkinBundle(f.project, f.appearance, "test", f.reader, "", false);
  let files = importProjectBinaryZip(bytes); files["payload.js"] = new Uint8Array([1]); await expect(readSkinBundle(exportProjectBinaryZip(files))).rejects.toThrow("未声明");
  files = importProjectBinaryZip(bytes); const blob = Object.keys(files).find(key => key.startsWith("blobs/"))!; files[blob]![0] = files[blob]![0]! ^ 1; await expect(readSkinBundle(exportProjectBinaryZip(files))).rejects.toThrow("摘要");
  files = importProjectBinaryZip(bytes); const descriptor = JSON.parse(new TextDecoder().decode(files["skin.json"])); descriptor.script = "alert(1)"; files["skin.json"] = new TextEncoder().encode(JSON.stringify(descriptor)); await expect(readSkinBundle(exportProjectBinaryZip(files))).rejects.toThrow("格式");
});
it("validates credits and cancellation before committing and does not overwrite existing source records", async () => {
  const b = await bundle(true), p = target(), controller = new AbortController(); controller.abort();
  await expect(prepareSkinImport(b, p, defaultSkinChoices(b, p), null, controller.signal)).rejects.toThrow();
  const plan = await prepareSkinImport(b, p, defaultSkinChoices(b, p), null), current = plan.previewProject;
  expect(readWebCredits(applySkinImportPlan(current, plan)).acknowledgements).toBe("公开字体许可说明");
  const full = applyWebCredits(current, { ...readWebCredits(current), acknowledgements: "x".repeat(12000) });
  expect(() => applySkinImportPlan(full, plan)).toThrow("12000");
});

it("imports resources stored only in a reading group while preserving native page appearance", async()=>{
 const f=fixture(),base=webPlayerSkinPreset("letter"),authored={...base,template:{...defaultWebPlayerSkinTemplate(),name:{...defaultWebPlayerSkinTemplate().name,backgroundAssetId:"cover"}},reading:{...base.reading,windowAssetId:"cover"},readingObjects:{text:{appearance:{normal:{font:"asset:font" as const}}}}},group=captureWebReadingGroup(authored,"readinggroup_test","来信组合"),appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...base,libraryOnly:"native" as const,readingGroupPresets:[group]}};
 const bundle=await readSkinBundle(await exportSkinBundle(f.project,appearance,"对话组合",f.reader,"",false)),plan=await prepareSkinImport(bundle,target(),defaultSkinChoices(bundle,target()),null);
 expect(plan.inputs).toHaveLength(2);expect(plan.appearance.skin?.libraryOnly).toBe("native");expect(plan.appearance.skin?.readingObjects).toBeUndefined();const row=plan.appearance.skin?.readingGroupPresets?.[0];expect(row?.objects.text?.appearance?.normal?.font).toMatch(/^asset:skin_/u);expect(row?.reading.windowAssetId).toMatch(/^skin_/u);expect(row?.template.name.backgroundAssetId).toBe(row?.reading.windowAssetId);
 const imported=importPlayerSkinPreset(exportPlayerSkinPreset(f.project,appearance,"组合"),f.project,DEFAULT_WEB_PLAYER_APPEARANCE);expect(imported.appearance.skin?.readingGroupPresets).toEqual([group]);
});

it("carries independent body and keyword effects through portable skins without activating native pages",async()=>{
 const f=fixture(),skin=webPlayerSkinPreset("letter"),appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,libraryOnly:"native" as const,readingEffectPresets:[{id:"readingfx_body",name:"来信",kind:"text" as const,value:{reveal:{effect:"rise" as const,interval:70,duration:300}}},{id:"readingfx_word",name:"辉光",kind:"emphasis" as const,value:{bold:true,underline:false,motion:{effect:"glow" as const,amplitude:4,period:1800,stagger:80}}}]}};
 const bundle=await readSkinBundle(await exportSkinBundle(f.project,appearance,"文字效果",f.reader,"",false)),plan=await prepareSkinImport(bundle,target(),defaultSkinChoices(bundle,target()),null);expect(plan.inputs).toHaveLength(0);expect(plan.appearance.skin?.readingEffectPresets).toEqual(appearance.skin.readingEffectPresets);expect(plan.appearance.skin?.libraryOnly).toBe("native");expect(plan.appearance.skin?.readingObjects).toBeUndefined();expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project,appearance,"效果"),f.project,DEFAULT_WEB_PLAYER_APPEARANCE).appearance.skin?.readingEffectPresets).toEqual(appearance.skin.readingEffectPresets);
});
it("carries local phrase and fragment fonts through portable skins and explicit resource fallback", async () => {
  const f = fixture(), base = webPlayerSkinPreset("letter"), reveal = { effect: "instant" as const, interval: 40, duration: 200, phrases: [{ id: "revealphrase_font", enabled: true, match: "all" as const, parts: [{ text: "月光", value: { font: "asset:font" as const, fontScale: 125, stroke: null } }] }] }, appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...base, readingObjects: { text: { reveal } }, readingEffectPresets: [{ id: "readingfx_part", name: "局部字体", kind: "part" as const, value: { font: "asset:font" as const, shadow: null } }, { id: "readingfx_body", name: "正文局部", kind: "text" as const, value: { reveal } }] } };
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "局部字体", f.reader, "", false)), plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  expect(plan.inputs).toHaveLength(1); const skin = plan.appearance.skin!, id = webPlayerSkinReferences(skin)[0]!; expect(id).toMatch(/^skin_/u); expect(skin.readingObjects!.text!.reveal!.phrases![0]!.parts[0]!.value!.font).toBe(`asset:${id}`); expect(skin.readingEffectPresets![0]!.value.font).toBe(`asset:${id}`);
  expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project, appearance, "字体"), f.project, DEFAULT_WEB_PLAYER_APPEARANCE).appearance.skin).toEqual(appearance.skin);
  const fallback = await prepareSkinImport(bundle, target(), { font: { mode: "fallback" } }, null); expect(fallback.inputs).toHaveLength(0); expect(webPlayerSkinReferences(fallback.appearance.skin!)).toEqual([]); expect(fallback.appearance.skin!.readingEffectPresets![0]!.value.font).toBe("sans");
});

it("carries fonts used only by text compositions through bundles, configuration and explicit fallback", async () => {
  const f = fixture(), appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...webPlayerSkinPreset("letter"), libraryOnly: "native" as const, readingEffectPresets: [{ id: "readingfx_combo", name: "双组字体", kind: "composition" as const, value: { version: 1 as const, groups: [{ offset: 900, style: { font: "asset:font" as const, shadow: null, duration: 800 } }, { offset: 0, style: { fontScale: 125 } }] } }] } };
  const bundle = await readSkinBundle(await exportSkinBundle(f.project, appearance, "文字组合", f.reader, "", false)), plan = await prepareSkinImport(bundle, target(), defaultSkinChoices(bundle, target()), null);
  expect(plan.inputs).toHaveLength(1); const source = plan.appearance.skin!.readingEffectPresets![0]!; expect(source.kind).toBe("composition"); if (source.kind !== "composition") throw Error("composition missing"); expect(source.value.groups[0]!.style.font).toMatch(/^asset:skin_/u); expect(source.value.groups[1]!.offset).toBe(0); expect(plan.appearance.skin!.readingObjects).toBeUndefined(); expect(plan.appearance.skin!.libraryOnly).toBe("native");
  expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project, appearance, "组合"), f.project, DEFAULT_WEB_PLAYER_APPEARANCE).appearance.skin).toEqual(appearance.skin);
  const fallback = await prepareSkinImport(bundle, target(), { font: { mode: "fallback" } }, null), restored = fallback.appearance.skin!.readingEffectPresets![0]!; expect(webPlayerSkinReferences(fallback.appearance.skin!)).toEqual([]); expect(restored.kind === "composition" && restored.value.groups[0]!.style.font).toBe("sans"); expect(appearance.skin.readingEffectPresets[0]!.value.groups[0]!.style.font).toBe("asset:font");
});

it('transports state-only icons and variable bindings with the complete native content family',async()=>{
 const f=fixture(),binding={type:'boolean' as const,variableId:'source_flag',prefix:'',suffix:'',trueText:'已收录',falseText:'未收录'},screens={...defaultWebPlayerScreens(),objectStyles:[{id:'native_states',name:'四态按钮',part:'button' as const,content:{mode:'custom' as const,text:'启程',states:{confirm:{mode:'variable' as const,text:'待确认',textBinding:binding,iconAssetId:'cover'},load:{text:'继续旅途'}}},mobileContent:{states:{confirm:{mode:'native' as const,iconAssetId:''}}}}]},appearance={...f.appearance,coverAssetId:'',skin:{...f.appearance.skin,reading:{...f.appearance.skin.reading,windowAssetId:''},fonts:{...f.appearance.skin.fonts,body:'sans' as const},screens}};
 expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project,appearance,'四态'),f.project,appearance).appearance.skin!.screens!.objectStyles).toEqual(screens.objectStyles);const bundle=await readSkinBundle(await exportSkinBundle(f.project,appearance,'四态',f.reader,'',false)),plan=await prepareSkinImport(bundle,target(),defaultSkinChoices(bundle,target()),null),style=plan.appearance.skin!.screens!.objectStyles![0]!;expect(plan.inputs).toHaveLength(1);expect(style.content!.states!.confirm!.iconAssetId).toMatch(/^skin_/u);expect(style.content!.states!.confirm!.textBinding).toEqual(binding);expect(style.content!.states!.load).toEqual({text:'继续旅途'});expect(style.mobileContent).toEqual(screens.objectStyles[0]!.mobileContent);const fallback=await prepareSkinImport(bundle,target(),{cover:{mode:'fallback'}},null);expect(fallback.inputs).toHaveLength(0);expect(fallback.appearance.skin!.screens!.objectStyles![0]!.content!.states!.confirm).toMatchObject({iconAssetId:'',text:'待确认',textBinding:binding});
});

it('transports complete native object groups with state icons, fonts, parent keys and explicit missing-resource fallbacks',async()=>{
 const f=fixture(),group={id:'native_group_1',name:'手札整组',surface:'save' as const,members:[{key:'member_1',label:'卡片',role:'卡片',part:'card' as const,common:{normal:{font:'asset:font' as const,imageAssetId:'cover'}}},{key:'member_2',label:'按钮',role:'按钮',part:'button' as const,parentKey:'member_1',content:{states:{confirm:{iconAssetId:'cover',mode:'variable' as const,text:'待确认',textBinding:{type:'boolean' as const,variableId:'source_flag',prefix:'',suffix:'',trueText:'确认',falseText:'未读'}}}},mobileContent:{mode:'native' as const}}]},screens={...defaultWebPlayerScreens(),objectGroups:[group]},appearance={...f.appearance,coverAssetId:'',skin:{...f.appearance.skin,reading:{...f.appearance.skin.reading,windowAssetId:''},fonts:{...f.appearance.skin.fonts,body:'sans' as const},screens}};
 expect(importPlayerSkinPreset(exportPlayerSkinPreset(f.project,appearance,'组合'),f.project,appearance).appearance.skin!.screens!.objectGroups).toEqual([group]);const bundle=await readSkinBundle(await exportSkinBundle(f.project,appearance,'组合',f.reader,'',false)),plan=await prepareSkinImport(bundle,target(),defaultSkinChoices(bundle,target()),null),copied=plan.appearance.skin!.screens!.objectGroups![0]!;expect(plan.inputs).toHaveLength(2);expect(copied.members[0]!.common!.normal!.font).toMatch(/^asset:skin_/u);expect(copied.members[1]!.content!.states!.confirm!.iconAssetId).toBe(copied.members[0]!.common!.normal!.imageAssetId);expect(copied.members[1]!.parentKey).toBe('member_1');expect(copied.members[1]!.content!.states!.confirm!.textBinding!.variableId).toBe('source_flag');const fallback=await prepareSkinImport(bundle,target(),{cover:{mode:'fallback'},font:{mode:'fallback'}},null);expect(fallback.inputs).toHaveLength(0);expect(fallback.appearance.skin!.screens!.objectGroups![0]!.members[0]!.common!.normal).toMatchObject({font:'inherit',imageAssetId:''});expect(fallback.appearance.skin!.screens!.objectGroups![0]!.members[1]!.content!.states!.confirm).toMatchObject({iconAssetId:'',text:'待确认'});
});

it('carries images and fonts referenced only by a free-component group through the existing skin bundle',async()=>{
 const f=fixture(),component={id:'layout_1',kind:'button' as const,text:'打开手札',assetId:'',action:'preferences' as const,fit:'contain' as const,desktop:{anchor:'top-left' as const,x:0,y:0,width:30,height:12},mobile:null,appearance:{normal:{font:'asset:font' as const,imageAssetId:'cover'}}},group={id:'component_group_1',name:'素材组合',surface:'title' as const,components:[component]},appearance={...f.appearance,coverAssetId:'',skin:{...f.appearance.skin,reading:{...f.appearance.skin.reading,windowAssetId:''},fonts:{...f.appearance.skin.fonts,body:'sans' as const},componentGroups:[group]}};
 const bytes=await exportSkinBundle(f.project,appearance,'完整组合素材',f.reader,'',false),bundle=await readSkinBundle(bytes),p=target(),plan=await prepareSkinImport(bundle,p,defaultSkinChoices(bundle,p),null),imported=readWebPlayerAppearance(plan.previewProject)!.skin!.componentGroups![0]!;
 expect(plan.inputs).toHaveLength(2);expect(imported.name).toBe(group.name);expect(imported.components[0]!.appearance!.normal!.font).toBe('asset:'+plan.mappings.get('font'));expect(imported.components[0]!.appearance!.normal!.imageAssetId).toBe(plan.mappings.get('cover'));expect(plan.previewProject.scripts).toEqual(p.scripts);expect(plan.previewProject.variables).toEqual(p.variables);expect(group.components[0]!.appearance.normal.font).toBe('asset:font');
});
