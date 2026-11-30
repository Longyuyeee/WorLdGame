/// <reference types="node" />
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  applyWebPlayerAppearance, createProjectTemplate, createWebCustomPage, DEFAULT_WEB_PLAYER_APPEARANCE,
  defaultWebLayoutContainerSettings, defaultWebLayoutMotionCue, defaultWebPlayerLayout, defaultWebPlayerScreens, defaultWebPlayerSkin, defaultWebPlayerSkinImages,
  readWebPlayerAppearance, WEB_ADDITIONAL_LAYOUT_LABELS, type WebLayoutComponent, type WebPlayerSkin,
} from "@world-studio/project-domain";
import { createBlobDigest, type BlobDigest } from "@world-studio/project-persistence";
import { defaultSkinChoices, exportSkinBundle, readSkinBundle } from "./player-skin-bundle";
import { buildSkinPageCandidate, buildSkinStyleCandidate, prepareSkinPageImport, skinReviewPages, SKIP_SKIN_PAGE_OBJECT, type SkinPageSelection } from "./skin-page-transfer";
import { captureSkinTakeRecipe, readSkinTakeRecipes, restoreSkinTakeRecipe, skinTakeBundleKey, writeSkinTakeRecipes } from "./skin-take-recipes";
import { REVIEW_SKIN_PAGE_MAPPING } from "./skin-transfer-style";
import { buildSkinLayerCandidate, captureSkinLayerRevision, restoreSkinLayerRevision, skinLayerTargetKey } from "./skin-layer-transfer";
import { currentSkinAppearance } from "./skin-page-transfer";

const png = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64"));
const icon = new Uint8Array(readFileSync("assets/rain-story/letter-icon.png"));
const asset = (assetId: string, bytes: Uint8Array, width: number) => ({
  assetId, kind: "cg", displayName: assetId, source: { digest: createBlobDigest(bytes), mimeType: "image/png", byteLength: bytes.length },
  assetIndexMetadata: { inspection: { status: "pass", width, height: width } },
});

async function fixture() {
  const base = createProjectTemplate("来源短篇", "page-transfer-source");
  const skin = defaultWebPlayerSkin("paper", "rose"), layout = defaultWebPlayerLayout();
  const info = createWebCustomPage("page_archive", "广播档案", "info");
  const archive = { ...info, background: "#253956", backgroundAssetId: "cover", headerMode: "compact" as const, layout: {
    ...info.layout,
    components: info.layout.components.map(row => row.id === "layout_1" ? { ...row,
      motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise") } } : row),
    containers: [{
      id: "container_source", name: "资料区", enabled: true,
      members: [{ id: "layout_1", width: null, height: null, align: "inherit" as const }],
      desktop: defaultWebLayoutContainerSettings(), mobile: null,
    }],
  } };
  const extra = { ...createWebCustomPage("page_unused", "额外来源"), backgroundAssetId: "spare" };
  const button: WebLayoutComponent = {
    ...info.layout.components[2]!, id: "layout_link", name: "来源按钮", text: "查看档案", action: "preferences",
    navigation: { kind: "page", pageId: archive.id },
  };
  const source = { ...base, assets: { ...base.assets, assets: [asset("cover", icon, 512), asset("spare", png, 1)] } };
  const appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, coverAssetId: "cover", skin: {
    ...skin, title: { ...skin.title, fontSize: 57, startLabel: "来源开始" },
    layout: { ...layout, title: { ...layout.title, enabled: true, components: [button] }, pages: [archive, extra] },
    readingViewportRules: [{
      id: "viewport_short", name: "横屏", range: { minWidth: null, maxWidth: null, minHeight: null, maxHeight: 460 },
      patch: { "layout.primary.height": 51, "choice.layout": "columns" },
    }],
  } };
  const blobs = new Map([[createBlobDigest(icon), icon], [createBlobDigest(png), png]]);
  const reader = { read: async (digest: BlobDigest) => blobs.get(digest) ?? null };
  const bundle = await readSkinBundle(await exportSkinBundle(source, appearance, "多页", reader, "来源公开鸣谢", false));

  const targetBase = createProjectTemplate("自己的故事", "page-transfer-target");
  const destination = createWebCustomPage("page_target", "岛屿资料", "info");
  const untouched = { ...createWebCustomPage("page_keep", "目标旧档案"), backgroundAssetId: "cover" };
  const targetButton = { ...button, id: "layout_target_link", text: "目标原按钮", navigation: { kind: "page" as const, pageId: untouched.id } };
  const target = applyWebPlayerAppearance({ ...targetBase, assets: { ...targetBase.assets, assets: [asset("cover", png, 1)] } }, {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, titleTagline: "保留目标简介",
    skin: { ...defaultWebPlayerSkin(), layout: {
      ...layout, title: { ...layout.title, enabled: true, components: [targetButton] },
      pages: [destination, untouched],
    } },
  });
  const selections: readonly SkinPageSelection[] = [
    { sourceId: "title", targetId: "title", scopes: ["appearance"], objects: { layout_link: targetButton.id }, routes: { layout_link: "page:page_target" } },
    { sourceId: "reading", targetId: "reading", scopes: ["viewport"], objects: {}, routes: {} },
    { sourceId: "page_archive", targetId: destination.id, scopes: ["layout", "appearance", "motion"],
      objects: { layout_1: "layout_1", layout_2: SKIP_SKIN_PAGE_OBJECT, layout_3: SKIP_SKIN_PAGE_OBJECT }, routes: {} },
  ];
  return { target, bundle, destination, untouched, selections, reader };
}

it("takes global typography, colors and motion without pulling in page assets or replacing locally authored pages", async () => {
  const { target, bundle, reader } = await fixture();
  const before = currentSkinAppearance(target);
  const source = bundle.appearance;
  const candidate = buildSkinStyleCandidate(bundle, target);
  expect(candidate.assets).toEqual([]);
  const plan = await prepareSkinPageImport(bundle, target, candidate, defaultSkinChoices(bundle, target), reader, false);
  expect(plan.appearance).toEqual({
    ...before, theme: source.theme, accent: source.accent,
    skin: { ...before.skin, colors: source.skin.colors, fonts: source.skin.fonts, motion: source.skin.motion },
  });
  expect(plan.previewProject.assets).toEqual(target.assets);
  expect(plan.previewProject.scripts).toEqual(target.scripts);

  const library = applyWebPlayerAppearance(target, {
    ...before, skin: { ...defaultWebPlayerSkin(), libraryOnly: "native" },
  });
  const activated = buildSkinStyleCandidate(bundle, library);
  expect(activated.appearance.skin).not.toHaveProperty("libraryOnly");
  expect(activated.appearance.skin.colors).toEqual(source.skin.colors);
});

it("compares uniquely named custom pages across works and shows unmatched sides even where local IDs collide", async () => {
  const { target, bundle } = await fixture();
  const current = currentSkinAppearance(target).skin;
  const next = bundle.appearance.skin;
  const matchingPage = { ...next.layout!.pages![0]!, name: current.layout!.pages![0]!.name };
  const collidingPage = { ...next.layout!.pages![1]!, id: current.layout!.pages![1]!.id };
  const pairs = skinReviewPages(current, { ...next, layout: { ...next.layout!, pages: [matchingPage, collidingPage] } });
  expect(pairs.find(page => page.id === matchingPage.id)).toMatchObject({
    before: { id: current.layout!.pages![0]!.id }, after: { id: matchingPage.id },
  });
  expect(pairs.find(page => page.id === collidingPage.id)?.before).toBeUndefined();
  expect(pairs.find(page => page.id === `before:${collidingPage.id}`)?.after).toBeUndefined();
});

it("takes exact selected layers with individual field choices and retains inherited phone settings on a desktop-only take", async () => {
  const { target, bundle, destination, untouched } = await fixture();
  const current = readWebPlayerAppearance(target)!;
  const desktop = { ...defaultWebLayoutContainerSettings(), gap: 82 };
  const ownContainer = {
    id: "container_own", name: "本地容器", enabled: true, desktop, mobile: null,
    members: [{ id: "layout_2", width: null, height: null, align: "inherit" as const }],
  };
  const ownPage = { ...destination, backgroundAssetId: "cover", layout: { ...destination.layout, containers: [ownContainer] } };
  const project = applyWebPlayerAppearance(target, {
    ...current, skin: { ...current.skin!, layout: { ...current.skin!.layout!, pages: [ownPage, untouched] } },
  });
  const selected = { pageId: ownPage.id, layers: [
    { kind: "component" as const, id: "layout_1" }, { kind: "component" as const, id: "layout_2" },
    { kind: "container" as const, id: ownContainer.id },
  ] };
  const overrides = {
    layout_1: { sourceId: "layout_1", keep: false, excluded: ["radius"], device: "both" as const },
    layout_2: { sourceId: "", keep: true, excluded: [], device: "both" as const },
    container_own: { sourceId: "container_source", keep: false, excluded: ["inset", "overflow", "decoration"], device: "desktop" as const },
  };
  const result = buildSkinLayerCandidate(bundle, project, selected, "page_archive", overrides);
  const page = result.appearance.skin.layout!.pages![0]!;
  expect(result.count).toBe(2);
  expect(result.assets).toEqual([]);
  expect(page.backgroundAssetId).toBe("cover");
  expect(page.headerMode).toBe(ownPage.headerMode);
  expect(page.layout.components[0]).toMatchObject({ text: ownPage.layout.components[0]!.text, motion: { entrance: { preset: "rise" } } });
  expect(page.layout.components.slice(1)).toEqual(ownPage.layout.components.slice(1));
  expect(page.layout.containers?.[0]).toMatchObject({ members: ownContainer.members, desktop: { gap: defaultWebLayoutContainerSettings().gap }, mobile: desktop });
  expect(() => buildSkinLayerCandidate(bundle, project, selected, "page_archive", { ...overrides, layout_2: { ...overrides.layout_2, keep: false } })).toThrow(/选一个来源/u);
});

it("revises a take from the pre-import values, and refuses to undo a newer edit to the same settings", async () => {
  const { target, bundle, destination } = await fixture();
  const before = currentSkinAppearance(target);
  const selected = { pageId: destination.id, layers: [
    { kind: "component" as const, id: "layout_1" }, { kind: "component" as const, id: "layout_2" },
  ] };
  const options = {
    layout_1: { sourceId: "layout_1", keep: false, excluded: [], device: "both" as const },
    layout_2: { sourceId: "", keep: true, excluded: [], device: "both" as const },
  };
  const take = buildSkinLayerCandidate(bundle, target, selected, "page_archive", options);
  const applied = applyWebPlayerAppearance(target, take.appearance);
  const latest = currentSkinAppearance(applied);
  const revision = captureSkinLayerRevision(before, latest, selected);
  expect(revision.edits).toHaveLength(1);
  expect(skinLayerTargetKey(selected)).toBe(skinLayerTargetKey({ ...selected, layers: [...selected.layers].reverse() }));
  const changedOptions = { ...options, layout_1: { ...options.layout_1, keep: true } };
  const corrected = buildSkinLayerCandidate(bundle, applied, selected, "page_archive", changedOptions, revision);
  expect(corrected.appearance.skin.layout).toEqual(before.skin.layout);
  const pages = latest.skin.layout!.pages!.map(page => page.id !== destination.id ? page : {
    ...page, layout: { ...page.layout, components: page.layout.components.map(row => row.id === "layout_1"
      ? { ...row, text: "后来编辑的文字" } : row) },
  });
  const edited = { ...latest, skin: { ...latest.skin, layout: { ...latest.skin.layout!, pages } } };
  const undone = restoreSkinLayerRevision(edited, revision);
  const heading = undone.skin.layout!.pages!.find(page => page.id === destination.id)!.layout.components[0]!;
  expect(heading.text).toBe("后来编辑的文字");
  expect(heading.motion).toEqual(destination.layout.components[0]!.motion);
  expect(() => restoreSkinLayerRevision(undone, revision)).toThrow(/后来已修改/u);
});

it("takes three chosen pages atomically with only their assets and preserves target content even when asset IDs collide", async () => {
  const { target, bundle, destination, untouched, selections, reader } = await fixture();
  const candidate = buildSkinPageCandidate(bundle, target, selections);
  expect(candidate.assets.map(asset => asset.assetId)).toEqual(["cover"]);
  const plan = await prepareSkinPageImport(bundle, target, candidate, defaultSkinChoices(bundle, target), reader, true);
  const appearance = plan.appearance, skin = appearance.skin!, layout = skin.layout!, before = readWebPlayerAppearance(target)!;
  expect(plan.inputs).toHaveLength(1);
  expect(appearance.coverAssetId).not.toBe("cover");
  expect(layout.pages![0]!.backgroundAssetId).toBe(appearance.coverAssetId);
  expect(layout.pages![1]).toEqual(untouched);
  expect(plan.previewProject.assets.assets.find(row => row.assetId === "cover")).toEqual(target.assets.assets[0]);
  expect(plan.previewProject.scripts).toEqual(target.scripts);
  expect(plan.previewProject.variables).toEqual(target.variables);
  expect(appearance.titleTagline).toBe("保留目标简介");
  expect(skin.title).toMatchObject({ fontSize: 57, startLabel: before.skin!.title.startLabel });
  expect(skin.colors).toEqual(before.skin!.colors);
  expect(layout.title.components[0]).toMatchObject({ text: "目标原按钮", action: "preferences", navigation: { kind: "page", pageId: "page_target" } });
  expect(layout.pages![0]!.name).toBe(destination.name);
  expect(layout.pages![0]!.headerMode).toBe("compact");
  expect(layout.pages![0]!.layout.components[1]).toEqual(destination.layout.components[1]);
  expect(layout.pages![0]!.layout.components[0]!.motion?.entrance?.preset).toBe("rise");
  expect(layout.pages![0]!.layout.containers?.[0]?.members[0]?.id).toBe("layout_1");
  expect(skin.readingViewportRules?.[0]?.patch["layout.primary.height"]).toBe(51);
});

it("requires the target page, component and explicitly chosen route to remain valid", async () => {
  const { target, bundle, selections } = await fixture();
  const page = selections[2]!;
  expect(() => buildSkinPageCandidate(bundle, target, [{ ...page, targetId: "" }])).toThrow("目标页");
  expect(() => buildSkinPageCandidate(bundle, target, [{ ...page, objects: {} }])).toThrow("同类目标组件");
  expect(() => buildSkinPageCandidate(bundle, target, [page, { ...page }])).toThrow("只能使用一次");
  expect(() => buildSkinPageCandidate(bundle, target, [{ ...selections[0]!, routes: { layout_link: "page:missing" } }])).toThrow("目标页已变化");
  const onlyRules = buildSkinPageCandidate(bundle, target, [selections[1]!]);
  expect(onlyRules.assets).toHaveLength(0);
  expect(onlyRules.appearance.skin.layout).toEqual(readWebPlayerAppearance(target)!.skin!.layout);
});

it("keeps target cover, component fields and navigation, importing no assets for excluded fields", async () => {
  const { target, bundle, selections } = await fixture();
  const sourceLayout = bundle.appearance.skin.layout!;
  const title = sourceLayout.title;
  const source = { ...bundle, appearance: { ...bundle.appearance, skin: { ...bundle.appearance.skin, layout: {
    ...sourceLayout, title: { ...title, components: title.components.map(row => ({
      ...row, appearance: { normal: { background: "#337766", radius: 38, imageAssetId: "spare" } },
    })) },
  } } } };
  const candidate = buildSkinPageCandidate(source, target, [{
    ...selections[0]!, keepBackground: true, routes: {}, styleExclusions: { layout_link: ["radius", "imageAssetId"] },
  }]);
  const original = readWebPlayerAppearance(target)!;
  const button = original.skin!.layout!.title.components[0]!;
  expect(candidate.assets).toEqual([]);
  expect(candidate.appearance.coverAssetId).toBe(original.coverAssetId);
  expect(candidate.appearance.skin.layout!.title.components[0]).toEqual({
    ...button, appearance: { normal: { ...button.appearance!.normal, background: "#337766" } },
  });
});

it("reuses the checked scope, retains skips and asks before reusing work-specific mappings", async () => {
  const { target, bundle, selections, destination } = await fixture();
  const skin = readWebPlayerAppearance(target)!.skin!;
  const recipe = captureSkinTakeRecipe("plan", "资料页配方", skinTakeBundleKey(bundle), bundle, target, skin, selections.map((row,index) =>
    index===2 ? {...row,keepBackground:true,styleExclusions:{layout_1:["radius"]}} : row), bundle.assets,
    { cover: {mode:"existing",assetId:"cover"}, spare: {mode:"file",bytes:png,mimeType:"image/png",name:"私有替换文件"} }, false);
  let stored = "";
  writeSkinTakeRecipes({setItem: (_key,value)=>{stored=value;}}, [recipe]);
  expect(stored).not.toContain("私有替换文件");
  const saved = readSkinTakeRecipes({getItem:()=>stored})[0]!;
  expect(saved).toEqual(recipe);
  const same = restoreSkinTakeRecipe(saved,bundle,target,skin);
  expect(same.selections[0]!.routes).toEqual(selections[0]!.routes);
  expect(same.choices.cover).toEqual({mode:"existing",assetId:"cover"});
  expect(same.choices.spare).toBeUndefined();

  const other = createProjectTemplate("另一个工程", "recipe-portable-destination");
  const differentId = {...destination,id:"page_new",name:"另一个资料页",layout:{...destination.layout,components:[
    ...destination.layout.components,{...destination.layout.components[0]!,id:"layout_duplicate"},
  ]}};
  const otherSkin = {...skin,layout:{...skin.layout!,pages:[differentId]}};
  const reused = restoreSkinTakeRecipe(saved,bundle,other,otherSkin,differentId.id);
  expect(reused.selections[0]!.routes).toEqual({layout_link:REVIEW_SKIN_PAGE_MAPPING});
  expect(reused.selections[2]).toMatchObject({
    targetId:"page_new",keepBackground:true,objects:{layout_2:SKIP_SKIN_PAGE_OBJECT,layout_3:SKIP_SKIN_PAGE_OBJECT},
    styleExclusions:{layout_1:["radius"]},
  });
  expect(reused.selections[2]!.objects.layout_1).toBeUndefined();
  expect(reused.choices.cover).toBeUndefined();
  expect(reused.firstPendingPage).toBe("title");
  expect(reused.pending).toBe(4);
});

it("applies selected native pages and fields, keeping target content and skipped catalog chrome", async () => {
  const { target, bundle, reader } = await fixture();
  const scope = (id: string, scopes: SkinPageSelection["scopes"]): SkinPageSelection =>
    ({ sourceId: id, targetId: id, scopes, objects: {}, routes: {} });
  const screens = defaultWebPlayerScreens(), images = defaultWebPlayerSkinImages();
  const source: WebPlayerSkin = {
    ...bundle.appearance.skin,
    images: { ...images, backgrounds: { ...images.backgrounds,
      menu: { assetId: "cover", fit: "cover", opacity: 85 }, additional: { assetId: "spare", fit: "cover", opacity: 85 },
    } },
    screens: { ...screens, panels: { ...screens.panels, menu: { ...screens.panels.menu, width: 560, radius: 14 } },
      nativeObjectCustomization: { preserveBuiltinPanels: true, defaultLayoutSurfaces: ["menu","credits","gallery"] },
      objects: {
        menu: { heading: { part:"text", label:"菜单标题", common:{ normal:{ color:"#ff2255" } }, content:{ mode:"custom", text:"来源菜单" } } },
        credits: { heading: { part:"text", label:"制作名单标题", common:{ normal:{ color:"#ff2255", font:"serif" } } } },
        gallery: { gallery_cover: { part:"card", label:"来源 CG", common:{ normal:{ imageAssetId:"spare", radius:15 } } } },
      },
    },
    buttonLooks: { saveScopes: { "manual:confirm": { appearance:{ normal:{ radius:29 } } } } },
  };
  const appearance = readWebPlayerAppearance(target)!;
  const original = applyWebPlayerAppearance(target, { ...appearance, skin: { ...appearance.skin!, screens: {
    ...screens, nativeObjectCustomization: { preserveBuiltinPanels:true, defaultLayoutSurfaces:["menu","credits"] },
    objects: {
      menu: { heading:{ part:"text", label:"目标标题", content:{ prefix:"目标 " } } },
      credits: { heading:{ part:"text", label:"目标名单", common:{ normal:{ color:"#229966", font:"sans" } } } },
    },
  } } });
  const sourceBundle = { ...bundle, appearance: { ...bundle.appearance, skin: source } };
  const candidate = buildSkinPageCandidate(sourceBundle, original, [
    scope("menu",["appearance"]),scope("credits",["fonts"]),scope("save",["appearance"]),
    scope("gallery",["appearance"]),scope("additional",["appearance"]),
  ]);
  expect(candidate.assets.map(row=>row.assetId)).toEqual(["cover"]);
  const applied = await prepareSkinPageImport(sourceBundle, original, candidate, defaultSkinChoices(sourceBundle, original), reader, false);
  expect(applied.appearance.skin?.screens?.panels.menu).toMatchObject({ width:760, radius:14 });
  expect(applied.appearance.skin?.screens?.objects?.menu?.heading).toMatchObject({
    label:"目标标题",common:{normal:{color:"#ff2255"}},content:{prefix:"目标 "},
  });
  expect(applied.appearance.skin?.screens?.objects?.credits?.heading?.common?.normal).toEqual({ color:"#229966",font:"serif" });
  expect(applied.appearance.skin?.screens?.objects?.gallery).toBeUndefined();
  expect(applied.appearance.skin?.buttonLooks?.saveScopes?.["manual:confirm"]?.appearance?.normal?.radius).toBe(29);
  expect(applied.appearance.skin?.images?.backgrounds.additional.assetId).toBe("");
  expect(applied.previewProject.scripts).toEqual(original.scripts);
  const allCatalogs=buildSkinPageCandidate(sourceBundle, original, Object.keys(WEB_ADDITIONAL_LAYOUT_LABELS).map(id=>scope(id,["appearance"])));
  expect(allCatalogs.assets.map(row=>row.assetId)).toEqual(["spare"]);
});
