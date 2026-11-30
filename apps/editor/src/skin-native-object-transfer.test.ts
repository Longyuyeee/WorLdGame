import { expect, it } from "vitest";
import { applyWebPlayerAppearance, defaultWebPlayerScreens, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE } from "@world-studio/project-domain";
import { branchAuthoringFixture } from "./branch-authoring-fixture";
import type { SkinBundle } from "./player-skin-bundle";
import { buildSkinNativeCandidate, captureSkinNativeRevision, defaultSkinNativeSelection, restoreSkinNativeRevision, type SkinNativeTarget } from "./skin-native-object-transfer";
import { currentSkinAppearance } from "./skin-page-transfer";

const pack: SkinBundle = {
  name: "雨夜", blobs: new Map(), assets: [], publicCredits: "", records: [],
  appearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), screens: {
    ...defaultWebPlayerScreens(), objects: { history: {
      heading: { part: "text", label: "剧情历史标题", common: { normal: { color: "#42a987", fontSize: 22 } }, mobile: { normal: { fontSize: 18 } } },
      return: { part: "return", label: "关闭剧情历史", common: { hover: { color: "#db664a" } } },
    } }, objectStyles: [{ id: "save_pill", name: "胶囊按钮", part: "button", common: { normal: { radius: 14, background: "#3e4373" } } }],
  } } },
};

it("applies a single history field, preserves the built-in player, and restores the original object set", () => {
  const project = branchAuthoringFixture(), original = currentSkinAppearance(project);
  const target: SkinNativeTarget = { type: "native", surface: "history", objects: [
    { id: "heading", part: "text", label: "剧情历史标题" }, { id: "return", part: "return", label: "关闭剧情历史" },
  ] };
  const pick = (index: number) => defaultSkinNativeSelection(pack.appearance.skin, target.surface, target.objects[index]!);
  const candidate = buildSkinNativeCandidate(pack, project, target, {
    heading: { ...pick(0), device: "desktop", excluded: ["common.normal.fontSize"] }, return: { ...pick(1), keep: true },
  });
  const written = applyWebPlayerAppearance(project, candidate.appearance);
  const applied = currentSkinAppearance(written).skin;
  expect(applied.libraryOnly).toBe("native");
  expect(applied.screens?.nativeObjectCustomization).toEqual({ defaultLayoutSurfaces: ["history"], preserveBuiltinPanels: true });
  expect(applied.screens?.objects?.history).toEqual({ heading: { part: "text", label: "剧情历史标题", common: { normal: { color: "#42a987" } } } });
  const revision = captureSkinNativeRevision(original.skin, applied, target);
  const revised = buildSkinNativeCandidate(pack, written, target, { heading: { ...pick(0), device: "mobile" }, return: { ...pick(1), keep: true } }, revision);
  expect(revised.appearance.skin.screens?.objects?.history?.heading).toEqual({ part: "text", label: "剧情历史标题", mobile: { normal: { fontSize: 18 } } });
  expect(() => restoreSkinNativeRevision(revised.appearance.skin, revision)).toThrow(/后来已修改/u);
  expect(restoreSkinNativeRevision(applied, revision).screens).toBeUndefined();
});

it("applies a save preset to one control and preserves its text, geometry and the other page's styling", () => {
  const project = branchAuthoringFixture(), initial = currentSkinAppearance(project);
  const original = { ...initial, skin: { ...initial.skin, screens: { ...defaultWebPlayerScreens(), objects: {
    history: pack.appearance.skin.screens!.objects!.history!,
    save: { tab_quick: { part: "button" as const, label: "快速标签", layout: { minHeight: 45 }, content: { mode: "custom" as const, text: "快捷栏" }, common: { normal: { radius: 5 }, hover: { color: "#342133" } } } },
  } } } };
  const written = applyWebPlayerAppearance(project, original);
  const target: SkinNativeTarget = { type: "native", surface: "save", objects: [{ id: "tab_quick", part: "button", label: "快速标签" }] };
  const candidate = buildSkinNativeCandidate(pack, written, target, { tab_quick: { sourceId: "style:save_pill", keep: false, device: "both", excluded: ["common.normal.radius"] } });
  const applied = currentSkinAppearance(applyWebPlayerAppearance(written, candidate.appearance)).skin;
  expect(applied.screens?.objects?.history).toEqual(original.skin.screens.objects.history);
  expect(applied.screens?.objects?.save?.tab_quick).toEqual({ ...original.skin.screens.objects.save.tab_quick,
    common: { normal: { radius: 5, background: "#3e4373" }, hover: { color: "#342133" } },
  });
  const revision = captureSkinNativeRevision(original.skin, applied, target);
  expect(restoreSkinNativeRevision(applied, revision).screens).toEqual(original.skin.screens);
});
