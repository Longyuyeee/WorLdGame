import { expect, it } from "vitest";
import {
  applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerScreens,
  defaultWebPlayerSkin, resolveWebChoiceOptionLook, webReadingLinePerformance, type WebLayoutComponent,
} from "@world-studio/project-domain";
import { branchAuthoringFixture } from "./branch-authoring-fixture";
import { choiceSelectionKey } from "./choice-customization";
import type { SkinAssetChoice, SkinBundle } from "./player-skin-bundle";
import { buildSkinComboCandidate, readSkinComboRecipes, saveSkinComboRecipe, type SkinComboGroup } from "./skin-combo-transfer";
import type { SkinLayerSelection } from "./skin-layer-transfer";
import { currentSkinAppearance } from "./skin-page-transfer";
import { captureScopedSkinRecipe } from "./skin-scoped-recipes";
import type { SkinScopedTarget } from "./skin-scoped-transfer";
import { skinComboLocations, skinComboLocationTarget, suggestedSkinComboLocation } from "./skin-combo-locate";

function fixture() {
  const font = { assetId: "archive_font", kind: "font" as const, displayName: "档案字体", source: { digest: "sha256:fixture", byteLength: 1, mimeType: "font/woff2" } };
  const base = branchAuthoringFixture(), layout = defaultWebPlayerLayout();
  const title: WebLayoutComponent = { id: "layout_title_line", kind: "text", action: "preferences", assetId: "", fit: "contain",
    desktop: { anchor: "middle-left", x: 0, y: 0, width: 24, height: 16 }, mobile: null,
    name: "序幕文字", text: "沿着旧路出发", appearance: { normal: { color: "#3e5564", radius: 9 } } };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: {
    ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...layout.title, enabled: true, components: [title] } },
  } });
  const bundle: SkinBundle = { name: "档案风格", blobs: new Map(), records: [], publicCredits: "", assets: [font], appearance: {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(),
      layout: { ...layout, title: { ...layout.title, enabled: true, components: [{ ...title, text: "来源标题", appearance: { normal: { color: "#ac5758", radius: 23 } } }] } },
      readingObjects: { dialogue: { appearance: { normal: { background: "#173a42" } } }, choice: { appearance: { normal: { radius: 14 } } } },
      screens: { ...defaultWebPlayerScreens(), objects: {
        history: { heading: { part: "text", label: "历史标题", common: { normal: { font: "asset:archive_font" } } } },
        preferences: { heading: { part: "text", label: "设置标题", common: { normal: { font: "asset:archive_font" } } } },
      } },
    },
  } };
  const make = (id: string, target: SkinScopedTarget, selections: Record<string, SkinLayerSelection>, assets: readonly string[] = [], choice: SkinAssetChoice = { mode: "package" }): SkinComboGroup => {
    const options = { sourceId: "pageId" in target ? "title" : "", selections, activeLayer: "", choices: { [font.assetId]: choice }, includeCredits: false };
    return { recipe: captureScopedSkinRecipe(id, id, "bundle", project, currentSkinAppearance(project).skin, target, options, bundle.assets.filter(asset => assets.includes(asset.assetId))),
      review: { target, options, assetIds: assets } };
  };
  const field = (sourceId = "", excluded: readonly string[] = []): SkinLayerSelection => ({ sourceId, excluded, keep: false, device: "both" });
  const cue = { sceneId: "entry", textId: "intro_text" };
  const option = { target: "choice" as const, scope: { sceneId: "entry", choiceId: "choice", optionId: "option_a" }, label: "留在车站" };
  const titleGroup = make("标题", { pageId: "title", layers: [{ id: title.id, kind: "component" }] }, { [title.id]: field(title.id, ["radius"]) });
  const lineGroup = make("对白", { type: "line", scope: cue, objects: [{ target: "dialogue", label: "窗体" }] }, { dialogue: field() });
  const branchGroup = make("分支", { type: "choice", objects: [option] }, { [choiceSelectionKey(option)]: field() });
  const system = (surface: "history" | "preferences", choice?: SkinAssetChoice) => make(surface, { type: "native", surface, objects: [{ id: "heading", part: "text", label: "标题" }] },
    { heading: field("object:heading") }, [font.assetId], choice);
  return { project, bundle, titleGroup, lineGroup, branchGroup, system, cue, option };
}

it("combines title, line, branch and system edits on one base with shared references and skipped groups", () => {
  const { project, bundle, titleGroup, lineGroup, branchGroup, system, cue, option } = fixture();
  const groups = [titleGroup, lineGroup, branchGroup, system("history"), system("preferences"), { recipe: { ...branchGroup.recipe, id: "跳过" }, skipped: true }];
  const { candidate, count } = buildSkinComboCandidate(bundle, project, groups);
  const skin = candidate.appearance.skin, font = `asset:${candidate.aliases.get("archive_font")}`;
  expect(count).toBe(5);
  expect(candidate.assets.map(asset => asset.assetId)).toEqual(["archive_font"]);
  expect(skin.layout?.title.components[0]).toMatchObject({ text: "沿着旧路出发", appearance: { normal: { color: "#ac5758", radius: 9 } } });
  expect(webReadingLinePerformance(skin, cue)?.value.looks?.dialogue?.normal?.background).toBe("#173a42");
  expect(resolveWebChoiceOptionLook(skin.readingObjects?.choice, option.scope)?.appearance?.normal?.radius).toBe(14);
  expect(skin.screens?.objects?.history?.heading?.common?.normal?.font).toBe(font);
  expect(skin.screens?.objects?.preferences?.heading?.common?.normal?.font).toBe(font);
  let stored: string | null = null;
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; } };
  const recipe = { id: "combo", name: "两站", bundleKey: "bundle", groups: groups.map(group => group.recipe) };
  saveSkinComboRecipe(storage, recipe);
  expect(readSkinComboRecipes(storage)).toEqual([recipe]);
});

it("points to unresolved groups, overlapping destinations and incompatible asset choices", () => {
  const { project, bundle, titleGroup, system } = fixture();
  expect(() => buildSkinComboCandidate(bundle, project, [{ recipe: titleGroup.recipe }])).toThrow(/逐组确认/u);
  expect(() => buildSkinComboCandidate(bundle, project, [titleGroup, titleGroup])).toThrow(/同一个对象/u);
  expect(() => buildSkinComboCandidate(bundle, project, [system("history"), system("preferences", { mode: "fallback" })])).toThrow(/档案字体.*不同来源/u);
});

it("locates original lines by identity and requires a choice when another work has duplicate dialogue", () => {
  const { project, bundle, lineGroup, branchGroup } = fixture();
  const rows = skinComboLocations(bundle, project, lineGroup.recipe);
  const own = suggestedSkinComboLocation(rows, lineGroup.recipe, project.manifest.projectId);
  expect(own).toMatchObject({ sceneId: "entry", id: "intro_text" });
  const duplicate = { ...own!, sceneId: "other", id: "duplicate" };
  expect(suggestedSkinComboLocation([...rows, duplicate], lineGroup.recipe, "another-work")).toBeUndefined();
  expect(suggestedSkinComboLocation([...rows, { ...duplicate, sceneName: "另一场景" }], lineGroup.recipe, "another-work")).toEqual(own);
  const branch = skinComboLocations(bundle, project, branchGroup.recipe)[0]!;
  expect(skinComboLocationTarget(project, branchGroup.recipe, branch)).toMatchObject({ type: "choice", objects: [
    { label: "留在车站", scope: { optionId: "option_a" } }, { label: "乘车出发", scope: { optionId: "option_b" } },
  ] });
});
