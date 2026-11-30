import { expect, it } from "vitest";
import { createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin } from "@world-studio/project-domain";
import { branchAuthoringFixture } from "./branch-authoring-fixture";
import { choiceSelectionKey } from "./choice-customization";
import type { SkinBundle } from "./player-skin-bundle";
import { defaultReadingTake, type SkinReadingTarget } from "./skin-reading-transfer";
import { captureScopedSkinRecipe, KEEP_SCOPED_RECIPE_TARGET, readScopedSkinRecipes, restoreScopedSkinRecipe, scopedRecipeSelection, writeScopedSkinRecipes } from "./skin-scoped-recipes";
import type { SkinNativeTarget } from "./skin-native-object-transfer";

it("retains option exceptions by name across works and requires an explicit match for duplicate names", () => {
  const project = branchAuthoringFixture(), skin = defaultWebPlayerSkin();
  const bundle: SkinBundle = { name: "渡口", appearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin }, assets: [], blobs: new Map(), records: [], publicCredits: "" };
  const choices: SkinReadingTarget = { type: "choice", objects: [
    { target: "choice", scope: { sceneId: "entry", choiceId: "choice", optionId: "option_a" }, label: "1. 留在车站" },
    { target: "choice", scope: { sceneId: "entry", choiceId: "choice", optionId: "option_b" }, label: "2. 乘车出发" },
  ] };
  const [first, second] = choices.objects;
  const settings = { ...defaultReadingTake, sourceId: "reading_1", excluded: ["style.radius"] };
  const recipe = captureScopedSkinRecipe("retry", "雾港按钮", "bundle", project, skin, choices, {
    sourceId: "", activeLayer: "", selections: {
      [choiceSelectionKey(first!)]: settings, [choiceSelectionKey(second!)]: { ...defaultReadingTake, keep: true },
    }, choices: {}, includeCredits: false,
  }, []);
  let saved = "";
  writeScopedSkinRecipes({ setItem: (_key, value) => { saved = value; } }, [recipe]);
  const [stored] = readScopedSkinRecipes({ getItem: () => saved });
  const crossProject = { ...project, manifest: createProjectTemplate("另一部作品", "distinct-project").manifest };
  const reversed: SkinReadingTarget = { ...choices, objects: [{ ...second!, label: "1. 乘车出发" }, { ...first!, label: "2. 留在车站" }] };
  const matches = restoreScopedSkinRecipe(stored!, bundle, crossProject, skin, reversed).matches;
  expect(matches.map(row => row.suggested?.settings)).toEqual([{ ...defaultReadingTake, keep: true }, settings]);
  const entry = crossProject.scripts.entry!;
  const renamed = { ...crossProject, scripts: { ...crossProject.scripts, entry: { ...entry, statements: entry.statements.map(row =>
    row.kind === "choice" && Array.isArray(row.options) ? { ...row, options: row.options.map(option => ({ ...option as object, label: "留在车站" })) } : row,
  ) } } };
  const ambiguous = restoreScopedSkinRecipe(stored!, bundle, renamed, skin, choices).matches;
  expect(ambiguous.every(row => !row.suggested)).toBe(true);
  expect(scopedRecipeSelection(ambiguous[0]!, choiceSelectionKey(first!))).toEqual(settings);
  expect(scopedRecipeSelection(ambiguous[1]!, KEEP_SCOPED_RECIPE_TARGET).keep).toBe(true);
});

it("matches common page objects across works and leaves ambiguous collection entries for review", () => {
  const project = branchAuthoringFixture(), skin = defaultWebPlayerSkin();
  const bundle: SkinBundle = { name: "结局风格", appearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin }, assets: [], blobs: new Map(), records: [], publicCredits: "" };
  const original: SkinNativeTarget = { type: "native", surface: "endings", objects: [
    { id: "return", label: "返回游戏", part: "return" },
    { id: "ending_entry", label: "结局卡片 · 留在车站", part: "card" },
    { id: "ending_locked", label: "结局记录卡片", part: "card" },
  ] };
  const recipe = captureScopedSkinRecipe("ending-layout", "收藏样式", "bundle", project, skin, original,
    { sourceId: "", activeLayer: "", selections: {}, choices: {}, includeCredits: false }, []);
  const otherProject = { ...project, manifest: { ...project.manifest, projectId: "another-work" } };
  const target: SkinNativeTarget = { ...original, objects: [
    { id: "return", label: "回到故事", part: "return" },
    { id: "ending_entry", label: "结局卡片 · 下一站", part: "card" },
    { id: "ending_other", label: "结局卡片 · 留在车站", part: "card" },
    { id: "ending_locked", label: "结局记录卡片", part: "card" },
  ] };
  expect(restoreScopedSkinRecipe(recipe, bundle, otherProject, skin, target).matches.map(row => row.suggested?.id))
    .toEqual(["return", undefined, "ending_entry", undefined]);
  expect(restoreScopedSkinRecipe(recipe, bundle, project, skin, original).matches.map(row => row.suggested?.id))
    .toEqual(["return", "ending_entry", "ending_locked"]);
});
