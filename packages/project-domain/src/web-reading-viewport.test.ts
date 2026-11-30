import { expect, it } from "vitest";
import {
  applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin,
  isWebReadingViewportRules, loadProject, matchingWebLayoutViewportRule, readWebPlayerAppearance,
  resolveWebReadingDeviceSkin, resolveWebReadingViewportLayout, resolveWebReadingViewportSkin, saveProject,
  type WebLayoutComponent, type WebLayoutViewportRule, type WebPlayerSkin,
} from "./index";

const narrow: WebLayoutViewportRule = {
  id: "viewport_narrow", name: "窄屏", range: { minWidth: null, maxWidth: 620, minHeight: null, maxHeight: null },
  patch: { "dialogue.padding": 9, "text.fontSize": 26, "choice.layout": "vertical", "toolbar.gap": 0 },
};
const short: WebLayoutViewportRule = {
  id: "viewport_short", name: "低高度", range: { minWidth: null, maxWidth: null, minHeight: null, maxHeight: 460 },
  patch: { "name.background": "#164241", "choice.layout": "columns" },
};

it("uses the first matching inclusive rule, preserving device fields, other choice states and the saved base", () => {
  const skin: WebPlayerSkin = {
    ...defaultWebPlayerSkin(),
    readingViewportRules: [narrow, short],
    readingDevices: { mobile: { "text:appearance": { fontSize: 19, color: "#badfd7" } } },
    readingObjects: { choice: { appearance: { normal: { radius: 12 }, hover: { background: "#245654" } } } },
  };
  const project = applyWebPlayerAppearance(createProjectTemplate("阅读画幅", "reading-viewport"), {
    ...DEFAULT_WEB_PLAYER_APPEARANCE, skin,
  });
  const restored = readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!;
  expect(restored).toEqual(skin);
  const base = resolveWebReadingDeviceSkin(restored, "mobile");
  const match = matchingWebLayoutViewportRule(restored.readingViewportRules, { width: 620, height: 460 });
  const effective = resolveWebReadingViewportSkin(base, match);
  expect(match).toEqual(narrow);
  expect(effective.readingObjects?.text?.appearance?.normal).toEqual({ fontSize: 26, color: "#badfd7" });
  expect(effective.readingObjects?.choice).toEqual(skin.readingObjects?.choice);
  expect(effective.reading.choiceLayout).toBe("vertical");
  expect(base.readingObjects?.text?.appearance?.normal?.fontSize).toBe(19);
  expect(matchingWebLayoutViewportRule(restored.readingViewportRules, { width: 621, height: 460 })).toEqual(short);
  expect(resolveWebReadingViewportSkin(base, matchingWebLayoutViewportRule(restored.readingViewportRules, { width: 621, height: 461 }))).toBe(base);
});

it("rejects unsupported controls, malformed values, overlapping bounds within a rule, and duplicate rule identifiers", () => {
  expect(isWebReadingViewportRules([narrow, short])).toBe(true);
  expect(isWebReadingViewportRules([narrow, narrow])).toBe(false);
  expect(isWebReadingViewportRules([{ ...narrow, range: { ...narrow.range, minWidth: 621 } }])).toBe(false);
  for (const patch of [{}, { "toolbar.visibility": "hide" }, { "text.fontSize": 49 }, { "name.color": "blue" },
    { "text.font": "asset:../font" }, { "choice.layout": "grid" }, { "toolbar.gap": null },
    { "layout.primary.height": 91 }, { "layout.secondary.x": -51 }, { "layout.primary.anchor": "center" }, { "layout.inset": 0 }]) {
    expect(isWebReadingViewportRules([{ ...narrow, patch }])).toBe(false);
  }
});

it("round-trips sparse geometry, respects the effective pair and leaves inactive components inactive", () => {
  const layout = defaultWebPlayerLayout();
  const button: WebLayoutComponent = {
    id: "layout_extra", kind: "button", action: "menu", text: "更多", assetId: "", fit: "contain",
    desktop: layout.reading.desktop.secondary, mobile: null,
  };
  const geometry: WebLayoutViewportRule = { ...short, patch: {
    ...short.patch, "layout.inset": 12, "layout.primary.height": 48, "layout.secondary.anchor": "top-left", "layout.secondary.x": 0,
  } };
  const skin: WebPlayerSkin = {
    ...defaultWebPlayerSkin(), layout: { ...layout, reading: { ...layout.reading, components: [button] } },
    readingViewportRules: [geometry],
  };
  const project = applyWebPlayerAppearance(createProjectTemplate("区域", "reading-viewport-layout"), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
  const reopened = readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!;
  expect(reopened.readingViewportRules).toEqual([geometry]);
  expect(resolveWebReadingViewportLayout(reopened, undefined)).toBe(reopened.layout!.reading);
  expect(resolveWebReadingViewportLayout(reopened, short)).toBe(reopened.layout!.reading);
  const activated = resolveWebReadingViewportLayout(reopened, geometry)!;
  expect(activated).toMatchObject({ enabled: true, inset: 12, components: [], mobile: { primary: { height: 48 }, secondary: { anchor: "top-left", x: 0 } } });
  expect(reopened.layout!.reading.components).toEqual([button]);

  const effective: WebPlayerSkin = {
    ...skin, layout: { ...skin.layout!, reading: {
      ...skin.layout!.reading, enabled: true,
      mobile: { ...layout.reading.desktop, primary: { ...layout.reading.desktop.primary, width: 82, y: -2 } },
    } },
  };
  const projected = resolveWebReadingViewportLayout(effective, geometry)!;
  expect(projected.mobile?.primary).toMatchObject({ width: 82, y: -2, height: 48 });
  expect(projected.components).toEqual([button]);
  expect(effective.layout!.reading.mobile?.primary.height).toBe(40);
});
